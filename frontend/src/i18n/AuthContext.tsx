import React, { createContext, useContext, useEffect, useState } from 'react';
import { ApiError, ApiUser, OtpRequestResponse, authApi } from '../api/client';

export interface AuthUser {
  id?: number;
  name: string;
  email: string;
  phone?: string;
  avatarId?: string;
  isStaff?: boolean;
  isSuperuser?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: (input: { accessToken?: string; credential?: string }) => Promise<AuthUser>;
  requestSignupOtp: (email: string) => Promise<OtpRequestResponse>;
  verifySignupOtp: (
    email: string,
    otp: string
  ) => Promise<{ detail: string; verification_token: string }>;
  register: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
    verificationToken: string
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  updateProfile: (input: { fullName?: string; avatarId?: string }) => Promise<AuthUser>;
  requestEmailChangeOtp: (newEmail: string) => Promise<OtpRequestResponse>;
  verifyEmailChangeOtp: (
    newEmail: string,
    otp: string,
    newPassword: string,
    confirmPassword?: string
  ) => Promise<AuthUser>;
  requestPasswordChangeOtp: () => Promise<OtpRequestResponse>;
  verifyPasswordChangeOtp: (
    otp: string,
    newPassword: string,
    confirmPassword?: string
  ) => Promise<AuthUser>;
  requestOtp: (contact: string) => Promise<OtpRequestResponse>;
  verifyOtpReset: (
    contact: string,
    otp: string,
    newPassword: string
  ) => Promise<{ detail: string }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_USER_KEY = 'forgotten-india-auth-user';
const AUTH_TOKEN_KEY = 'forgotten-india-auth-token';

function mapApiUser(apiUser: ApiUser): AuthUser {
  const email = apiUser.email || '';
  return {
    id: apiUser.id,
    name: apiUser.full_name || email.split('@')[0] || 'Reader',
    email,
    phone: apiUser.phone_number || undefined,
    avatarId: apiUser.avatar_id || '',
    isStaff: Boolean(apiUser.is_staff),
    isSuperuser: Boolean(apiUser.is_superuser),
  };
}

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function readStoredUser(): AuthUser | null {
  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return null;
    const raw = window.localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(readStoredToken);
  const [user, setUser] = useState<AuthUser | null>(readStoredUser);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(readStoredToken()));

  const persistSession = (nextToken: string | null, nextUser: AuthUser | null) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      if (nextToken && nextUser) {
        window.localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
        window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_KEY);
        window.localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    authApi
      .me(token)
      .then(({ user: apiUser }) => {
        if (!cancelled) {
          persistSession(token, mapApiUser(apiUser));
        }
      })
      .catch((err) => {
        if (!cancelled && err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          persistSession(null, null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const data = await authApi.login({ email: email.trim(), password });
    const mapped = mapApiUser(data.user);
    persistSession(data.token, mapped);
    return mapped;
  };

  const loginWithGoogle = async (input: {
    accessToken?: string;
    credential?: string;
  }): Promise<AuthUser> => {
    const data = await authApi.googleLogin({
      access_token: input.accessToken,
      credential: input.credential,
    });
    const mapped = mapApiUser(data.user);
    persistSession(data.token, mapped);
    return mapped;
  };

  const requestSignupOtp = (email: string) => authApi.requestSignupOtp(email.trim());

  const verifySignupOtp = (email: string, otp: string) =>
    authApi.verifySignupOtp({ email: email.trim(), otp: otp.trim() });

  const register = async (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
    verificationToken: string
  ): Promise<AuthUser> => {
    const data = await authApi.register({
      full_name: fullName.trim(),
      email: email.trim(),
      password,
      confirm_password: confirmPassword,
      verification_token: verificationToken,
    });
    const mapped = mapApiUser(data.user);
    persistSession(data.token, mapped);
    return mapped;
  };

  const logout = async (): Promise<void> => {
    const activeToken = token;
    persistSession(null, null);
    if (!activeToken) return;
    try {
      await authApi.logout(activeToken);
    } catch {
      // Token already cleared locally; ignore network/expired token error
    }
  };

  const deleteAccount = async (password: string): Promise<void> => {
    if (!token) {
      throw new ApiError('Please sign in first.', 401);
    }
    await authApi.deleteAccount(token, password);
    persistSession(null, null);
  };

  const updateProfile = async (input: {
    fullName?: string;
    avatarId?: string;
  }): Promise<AuthUser> => {
    if (!token) {
      throw new ApiError('Please sign in first.', 401);
    }
    const payload: { full_name?: string; avatar_id?: string } = {};
    if (input.fullName !== undefined) {
      payload.full_name = input.fullName.trim();
    }
    if (input.avatarId !== undefined) {
      payload.avatar_id = input.avatarId;
    }
    const data = await authApi.updateProfile(token, payload);
    const mapped = mapApiUser(data.user);
    persistSession(token, mapped);
    return mapped;
  };

  const requestEmailChangeOtp = (newEmail: string) => {
    if (!token) {
      return Promise.reject(new ApiError('Please sign in first.', 401));
    }
    return authApi.requestEmailChangeOtp(token, newEmail.trim());
  };

  const verifyEmailChangeOtp = async (
    newEmail: string,
    otp: string,
    newPassword: string,
    confirmPassword?: string
  ): Promise<AuthUser> => {
    if (!token) {
      throw new ApiError('Please sign in first.', 401);
    }
    const data = await authApi.verifyEmailChangeOtp(token, {
      new_email: newEmail.trim(),
      otp: otp.trim(),
      new_password: newPassword,
      confirm_password: confirmPassword,
    });
    const mapped = mapApiUser(data.user);
    persistSession(data.token || token, mapped);
    return mapped;
  };

  const requestPasswordChangeOtp = () => {
    if (!token) {
      return Promise.reject(new ApiError('Please sign in first.', 401));
    }
    return authApi.requestPasswordChangeOtp(token);
  };

  const verifyPasswordChangeOtp = async (
    otp: string,
    newPassword: string,
    confirmPassword?: string
  ): Promise<AuthUser> => {
    if (!token) {
      throw new ApiError('Please sign in first.', 401);
    }
    const data = await authApi.verifyPasswordChangeOtp(token, {
      otp: otp.trim(),
      new_password: newPassword,
      confirm_password: confirmPassword,
    });
    const mapped = mapApiUser(data.user);
    persistSession(data.token || token, mapped);
    return mapped;
  };

  const requestOtp = (contact: string) => authApi.requestOtp(contact.trim());

  const verifyOtpReset = (contact: string, otp: string, newPassword: string) =>
    authApi.verifyOtpReset({
      contact: contact.trim(),
      otp: otp.trim(),
      new_password: newPassword,
    });

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        loginWithGoogle,
        requestSignupOtp,
        verifySignupOtp,
        register,
        logout,
        deleteAccount,
        updateProfile,
        requestEmailChangeOtp,
        verifyEmailChangeOtp,
        requestPasswordChangeOtp,
        verifyPasswordChangeOtp,
        requestOtp,
        verifyOtpReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
