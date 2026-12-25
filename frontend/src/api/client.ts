import type { DebateThread, ShlokaOfDay } from '../data/guideAndDebates';
import type { TextCollection } from '../data/texts';
import type { TraditionEntry } from '../data/traditions';

const env = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env;
const rawBaseUrl = env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export interface ApiUser {
  id: number;
  email: string;
  full_name: string;
  phone_number: string;
  avatar_id?: string;
  date_joined: string;
  is_staff?: boolean;
  is_superuser?: boolean;
  is_banned?: boolean;
  is_suspended?: boolean;
  suspended_until?: string | null;
}

export interface AdminUserItem {
  id: number;
  full_name: string;
  email: string | null;
  phone_number: string;
  date_joined: string;
  last_login: string | null;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  is_banned: boolean;
  ban_reason: string;
  banned_at: string | null;
  is_suspended: boolean;
  suspended_until: string | null;
  suspension_reason: string;
  forgot_password_attempts: number;
}

export interface AdminUsersResponse {
  total_users: number;
  active_users: number;
  banned_users: number;
  suspended_users: number;
  users: AdminUserItem[];
}

export interface AuthTokenResponse {
  token: string;
  user: ApiUser;
}

export interface OtpRequestResponse {
  detail: string;
  channel: 'email' | 'sms';
  masked_destination: string;
  expires_in_seconds: number;
  delivery_mode: 'console' | 'smtp' | 'sms' | 'brevo' | 'resend';
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function extractErrorCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') {
    return undefined;
  }
  const code = (payload as Record<string, unknown>).code;
  if (typeof code === 'string' && code.trim()) {
    return code;
  }
  if (Array.isArray(code) && typeof code[0] === 'string' && code[0].trim()) {
    return code[0];
  }
  return undefined;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') {
    return fallback;
  }
  const data = payload as Record<string, unknown>;
  if (typeof data.detail === 'string' && data.detail.trim()) {
    return data.detail;
  }
  for (const value of Object.values(data)) {
    if (Array.isArray(value) && typeof value[0] === 'string' && value[0].trim()) {
      return value[0];
    }
    if (typeof value === 'string' && value.trim()) {
      return value;
    }
  }
  return fallback;
}

const WAKE_RETRY_DELAYS_MS = [1200, 2000, 3000, 4500, 6000, 7500, 9000];
const RETRYABLE_WAKE_STATUSES = new Set([0, 502, 503, 504]);
const inFlightWakeGets = new Map<string, Promise<unknown>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function performApiFetch<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string | null;
  }
): Promise<T> {
  const { method, body, token } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...(method === 'GET' ? { cache: 'no-store' as RequestCache } : {}),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the Forgotten India backend server. Make sure Django is running.',
      0
    );
  }

  let payload: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload, `Request failed (${response.status}).`),
      response.status,
      extractErrorCode(payload)
    );
  }

  return payload as T;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string | null;
    retryOnWake?: boolean;
  } = {}
): Promise<T> {
  const { method = 'GET', body, token, retryOnWake = false } = options;

  if (!retryOnWake) {
    return performApiFetch<T>(path, { method, body, token });
  }

  const executeWithRetries = async (): Promise<T> => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= WAKE_RETRY_DELAYS_MS.length; attempt += 1) {
      try {
        return await performApiFetch<T>(path, { method, body, token });
      } catch (err) {
        lastError = err;
        const status = err instanceof ApiError ? err.status : 0;
        const canRetry = RETRYABLE_WAKE_STATUSES.has(status) && attempt < WAKE_RETRY_DELAYS_MS.length;
        if (!canRetry) {
          throw err;
        }
        await sleep(WAKE_RETRY_DELAYS_MS[attempt]);
      }
    }
    throw lastError;
  };

  if (method !== 'GET') {
    return executeWithRetries();
  }

  const key = `${path}::${token ?? ''}`;
  const existing = inFlightWakeGets.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const runWithRetries = executeWithRetries().finally(() => {
    inFlightWakeGets.delete(key);
  });

  inFlightWakeGets.set(key, runWithRetries);
  return runWithRetries;
}

export const authApi = {
  requestSignupOtp(email: string): Promise<OtpRequestResponse> {
    return apiRequest<OtpRequestResponse>('/api/auth/signup/otp/request/', {
      method: 'POST',
      body: { email },
    });
  },

  verifySignupOtp(input: {
    email: string;
    otp: string;
  }): Promise<{ detail: string; verification_token: string }> {
    return apiRequest<{ detail: string; verification_token: string }>(
      '/api/auth/signup/otp/verify/',
      {
        method: 'POST',
        body: input,
      }
    );
  },

  register(input: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
    verification_token: string;
  }): Promise<AuthTokenResponse> {
    return apiRequest<AuthTokenResponse>('/api/auth/register/', {
      method: 'POST',
      body: input,
    });
  },

  login(input: { email: string; password: string }): Promise<AuthTokenResponse> {
    return apiRequest<AuthTokenResponse>('/api/auth/login/', {
      method: 'POST',
      body: input,
    });
  },

  getGoogleConfig(): Promise<{ enabled: boolean; client_id: string }> {
    return apiRequest<{ enabled: boolean; client_id: string }>('/api/auth/google/config/', {
      method: 'GET',
      retryOnWake: true,
    });
  },

  googleLogin(input: {
    access_token?: string;
    credential?: string;
  }): Promise<AuthTokenResponse & { created?: boolean }> {
    return apiRequest<AuthTokenResponse & { created?: boolean }>('/api/auth/google/', {
      method: 'POST',
      body: input,
    });
  },

  me(token: string): Promise<{ user: ApiUser }> {
    return apiRequest<{ user: ApiUser }>('/api/auth/me/', {
      method: 'GET',
      token,
    });
  },

  logout(token: string): Promise<{ detail: string }> {
    return apiRequest<{ detail: string }>('/api/auth/logout/', {
      method: 'POST',
      token,
    });
  },

  deleteAccount(token: string, password: string): Promise<{ detail: string }> {
    return apiRequest<{ detail: string }>('/api/auth/me/delete/', {
      method: 'POST',
      token,
      body: { password },
    });
  },

  updateProfile(
    token: string,
    input: { full_name?: string; avatar_id?: string }
  ): Promise<{ detail: string; user: ApiUser }> {
    return apiRequest<{ detail: string; user: ApiUser }>('/api/auth/me/', {
      method: 'PATCH',
      token,
      body: input,
    });
  },

  requestEmailChangeOtp(token: string, newEmail: string): Promise<OtpRequestResponse> {
    return apiRequest<OtpRequestResponse>('/api/auth/me/email/otp/request/', {
      method: 'POST',
      token,
      body: { new_email: newEmail },
    });
  },

  verifyEmailChangeOtp(
    token: string,
    input: { new_email: string; otp: string; new_password: string; confirm_password?: string }
  ): Promise<{ detail: string; token: string; user: ApiUser }> {
    return apiRequest<{ detail: string; token: string; user: ApiUser }>('/api/auth/me/email/otp/verify/', {
      method: 'POST',
      token,
      body: input,
    });
  },

  requestPasswordChangeOtp(token: string): Promise<OtpRequestResponse> {
    return apiRequest<OtpRequestResponse>('/api/auth/me/password/otp/request/', {
      method: 'POST',
      token,
      body: {},
    });
  },

  verifyPasswordChangeOtp(
    token: string,
    input: { otp: string; new_password: string; confirm_password?: string }
  ): Promise<{ detail: string; token: string; user: ApiUser }> {
    return apiRequest<{ detail: string; token: string; user: ApiUser }>(
      '/api/auth/me/password/otp/verify/',
      {
        method: 'POST',
        token,
        body: input,
      }
    );
  },

  adminListUsers(token: string, query = ''): Promise<AdminUsersResponse> {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    return apiRequest<AdminUsersResponse>(`/api/auth/admin/users/${qs}`, {
      method: 'GET',
      token,
    });
  },

  adminBanUser(
    token: string,
    userId: number,
    reason = ''
  ): Promise<{ detail: string; user: AdminUserItem }> {
    return apiRequest<{ detail: string; user: AdminUserItem }>(
      `/api/auth/admin/users/${userId}/ban/`,
      {
        method: 'POST',
        token,
        body: { reason },
      }
    );
  },

  adminUnbanUser(
    token: string,
    userId: number
  ): Promise<{ detail: string; user: AdminUserItem }> {
    return apiRequest<{ detail: string; user: AdminUserItem }>(
      `/api/auth/admin/users/${userId}/unban/`,
      {
        method: 'POST',
        token,
      }
    );
  },

  adminSuspendUser(
    token: string,
    userId: number,
    hours = 24,
    reason = ''
  ): Promise<{ detail: string; user: AdminUserItem }> {
    return apiRequest<{ detail: string; user: AdminUserItem }>(
      `/api/auth/admin/users/${userId}/suspend/`,
      {
        method: 'POST',
        token,
        body: { hours, reason },
      }
    );
  },

  adminUnsuspendUser(
    token: string,
    userId: number
  ): Promise<{ detail: string; user: AdminUserItem }> {
    return apiRequest<{ detail: string; user: AdminUserItem }>(
      `/api/auth/admin/users/${userId}/unsuspend/`,
      {
        method: 'POST',
        token,
      }
    );
  },

  getNotifications(token: string): Promise<NotificationsResponse> {
    return apiRequest<NotificationsResponse>('/api/auth/notifications/', {
      method: 'GET',
      token,
    });
  },

  markNotificationRead(
    token: string,
    notificationId?: number
  ): Promise<{ unread_count: number }> {
    return apiRequest<{ unread_count: number }>('/api/auth/notifications/mark-read/', {
      method: 'POST',
      token,
      body: notificationId !== undefined ? { notification_id: notificationId } : {},
    });
  },

  requestOtp(contact: string): Promise<OtpRequestResponse> {
    return apiRequest<OtpRequestResponse>('/api/auth/otp/request/', {
      method: 'POST',
      body: { contact },
    });
  },

  verifyOtpReset(input: {
    contact: string;
    otp: string;
    new_password: string;
  }): Promise<{ detail: string }> {
    return apiRequest<{ detail: string }>('/api/auth/otp/verify-reset/', {
      method: 'POST',
      body: input,
    });
  },
};

export interface UserNotificationDto {
  id: number;
  category: 'tradition' | 'text' | 'shloka' | 'story' | 'debate' | 'review';
  title: string;
  title_hi: string;
  message: string;
  message_hi: string;
  target_page: 'home' | 'traditions' | 'texts' | 'ask-guide' | 'todays-debate' | 'auth';
  is_read: boolean;
  created_at: string;
}

export interface NotificationsResponse {
  unread_count: number;
  notifications: UserNotificationDto[];
}

export interface CommunityStoryDto {
  id: string;
  traditionId: string;
  quote: string;
  elderName: string;
  region: string;
  submittedBy?: string | null;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
  moderatorNotes?: string;
  reviewedAt?: string | null;
}

export interface AdminStoriesResponse {
  pending_count: number;
  approved_count: number;
  rejected_count: number;
  stories: CommunityStoryDto[];
}

export interface DebateThreadDto extends DebateThread {
  userVote?: string | null;
}

export interface ArchiveSearchResponse {
  query: string;
  engine: string;
  count: number;
  traditions: TraditionEntry[];
  texts: TextCollection[];
  shlokas: ShlokaOfDay[];
  debates?: DebateThreadDto[];
}

export const archiveApi = {
  getTraditions(
    lang: 'en' | 'hi',
    category?: string
  ): Promise<{ count: number; results: TraditionEntry[] }> {
    const params = new URLSearchParams({ lang });
    if (category && category !== 'All') {
      params.set('category', category);
    }
    return apiRequest<{ count: number; results: TraditionEntry[] }>(
      `/api/traditions/?${params.toString()}`,
      { retryOnWake: true }
    );
  },

  getTradition(slug: string, lang: 'en' | 'hi'): Promise<TraditionEntry> {
    return apiRequest<TraditionEntry>(`/api/traditions/${encodeURIComponent(slug)}/?lang=${lang}`, {
      retryOnWake: true,
    });
  },

  getTexts(lang: 'en' | 'hi'): Promise<{ count: number; results: TextCollection[] }> {
    return apiRequest<{ count: number; results: TextCollection[] }>(`/api/texts/?lang=${lang}`, {
      retryOnWake: true,
    });
  },

  getShlokas(lang: 'en' | 'hi'): Promise<{ count: number; results: ShlokaOfDay[] }> {
    return apiRequest<{ count: number; results: ShlokaOfDay[] }>(`/api/shlokas/?lang=${lang}`, {
      retryOnWake: true,
    });
  },

  getDailyShloka(lang: 'en' | 'hi'): Promise<ShlokaOfDay> {
    return apiRequest<ShlokaOfDay>(`/api/shlokas/daily/?lang=${lang}`, {
      retryOnWake: true,
    });
  },

  search(query: string, lang: 'en' | 'hi'): Promise<ArchiveSearchResponse> {
    const params = new URLSearchParams({ q: query, lang });
    return apiRequest<ArchiveSearchResponse>(`/api/search/?${params.toString()}`, {
      retryOnWake: true,
    });
  },
};

export const communityApi = {
  getStories(
    lang: 'en' | 'hi',
    traditionId?: string
  ): Promise<{ count: number; results: CommunityStoryDto[] }> {
    const params = new URLSearchParams({ lang });
    if (traditionId && traditionId !== 'all') {
      params.set('tradition_id', traditionId);
    }
    return apiRequest<{ count: number; results: CommunityStoryDto[] }>(
      `/api/stories/?${params.toString()}`,
      { retryOnWake: true }
    );
  },

  submitStory(
    token: string,
    lang: 'en' | 'hi',
    input: {
      tradition_id: string;
      elder_name: string;
      region: string;
      quote: string;
    }
  ): Promise<{ detail: string; story: CommunityStoryDto }> {
    return apiRequest<{ detail: string; story: CommunityStoryDto }>(`/api/stories/?lang=${lang}`, {
      method: 'POST',
      body: input,
      token,
    });
  },

  adminListStories(
    token: string,
    lang: 'en' | 'hi',
    statusFilter: 'all' | 'pending' | 'approved' | 'rejected' = 'all'
  ): Promise<AdminStoriesResponse> {
    return apiRequest<AdminStoriesResponse>(
      `/api/admin/stories/?lang=${lang}&status=${statusFilter}`,
      {
        method: 'GET',
        token,
      }
    );
  },

  adminApproveStory(
    token: string,
    storyId: string,
    notes = ''
  ): Promise<{ detail: string; story: CommunityStoryDto }> {
    return apiRequest<{ detail: string; story: CommunityStoryDto }>(
      `/api/admin/stories/${encodeURIComponent(storyId)}/approve/`,
      {
        method: 'POST',
        token,
        body: { notes },
      }
    );
  },

  adminRejectStory(
    token: string,
    storyId: string,
    notes = ''
  ): Promise<{ detail: string; story: CommunityStoryDto }> {
    return apiRequest<{ detail: string; story: CommunityStoryDto }>(
      `/api/admin/stories/${encodeURIComponent(storyId)}/reject/`,
      {
        method: 'POST',
        token,
        body: { notes },
      }
    );
  },

  getDebates(
    lang: 'en' | 'hi',
    token?: string | null
  ): Promise<{ count: number; results: DebateThreadDto[] }> {
    return apiRequest<{ count: number; results: DebateThreadDto[] }>(`/api/debates/?lang=${lang}`, {
      token,
    });
  },

  createDebate(
    token: string,
    lang: 'en' | 'hi',
    input: {
      main_heading: string;
      body: string;
      citation?: string;
    }
  ): Promise<DebateThreadDto> {
    return apiRequest<DebateThreadDto>(`/api/debates/?lang=${lang}`, {
      method: 'POST',
      body: input,
      token,
    });
  },

  postCounter(
    token: string,
    lang: 'en' | 'hi',
    threadSlug: string,
    input: {
      body: string;
      citation?: string;
    }
  ): Promise<DebateThreadDto> {
    return apiRequest<DebateThreadDto>(
      `/api/debates/${encodeURIComponent(threadSlug)}/counters/?lang=${lang}`,
      {
        method: 'POST',
        body: input,
        token,
      }
    );
  },

  toggleVote(
    token: string,
    lang: 'en' | 'hi',
    threadSlug: string,
    target: string
  ): Promise<DebateThreadDto> {
    return apiRequest<DebateThreadDto>(
      `/api/debates/${encodeURIComponent(threadSlug)}/vote/?lang=${lang}`,
      {
        method: 'POST',
        body: { target },
        token,
      }
    );
  },
};

export interface GuideChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface GuideAskResponse {
  question: string;
  answer: string;
  mode: 'colab' | 'archive_fallback';
  intent?: string;
  confidence?: number | null;
  sources: string[];
  colab_url?: string;
  fallback_reason?: string;
  tradition?: string;
  today?: string;
  claims?: Array<{
    claim: string;
    level: 'Supported' | 'Uncertain' | 'Unsupported';
    labelOverride?: string;
    citation: string;
  }>;
}

function formatColabSourceLabel(src: string): string {
  const cleaned = src.replace(/\\/g, '/').trim();
  if (!cleaned) return '';
  const stem = (cleaned.split('/').pop() || '').replace(/\.md$/i, '');
  return stem.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()).trim();
}

export const guideApi = {
  async ask(input: {
    question: string;
    history?: GuideChatTurn[];
    lang: 'en' | 'hi';
    visitor_language: string;
  }): Promise<GuideAskResponse> {
    const res = await apiRequest<GuideAskResponse>('/api/guide/ask/', {
      method: 'POST',
      body: input,
      retryOnWake: true,
    });
    if (res.mode === 'archive_fallback' && res.colab_url) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 32000);
      try {
        const directResp = await fetch(`${res.colab_url.replace(/\/+$/, '')}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(input),
          signal: controller.signal,
        });
        if (directResp.ok) {
          const directJson = (await directResp.json()) as {
            answer?: string;
            sources?: string[];
            intent?: string;
            confidence?: number | null;
          };
          if (directJson.answer && directJson.answer.trim()) {
            const labels = Array.from(
              new Set((directJson.sources || []).map((s) => formatColabSourceLabel(String(s))).filter(Boolean))
            );
            return {
              question: input.question,
              answer: directJson.answer.trim(),
              mode: 'colab',
              intent: directJson.intent || '',
              confidence: directJson.confidence ?? null,
              sources: labels,
              tradition: '',
              today: '',
              claims: [],
            };
          }
        }
      } catch {
        // Ignore direct CORS/timeout error and preserve Render archive fallback
      } finally {
        window.clearTimeout(timer);
      }
    }
    return res;
  },
};
