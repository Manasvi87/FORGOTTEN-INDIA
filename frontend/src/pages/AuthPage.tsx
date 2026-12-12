import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  BookCheck,
  Check,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  SPIRITUAL_AVATARS,
  SpiritualAvatar,
} from '../components/SpiritualAvatar';
import { PasswordInput } from '../components/PasswordInput';
import {
  AdminStoriesResponse,
  AdminUserItem,
  AdminUsersResponse,
  ApiError,
  CommunityStoryDto,
  OtpRequestResponse,
  authApi,
  communityApi,
} from '../api/client';
import { useAuth } from '../i18n/AuthContext';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { useLivingStories } from '../i18n/LivingStoriesContext';
import { UI_STRINGS } from '../i18n/uiStrings';
import {
  isGoogleGsiReady,
  preloadGoogleGsi,
  requestGoogleAccessTokenPopup,
} from '../utils/googleGsi';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPageProps {
  onBackHome: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onBackHome }) => {
  const {
    user,
    token,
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
  } = useAuth();
  const { lang } = useSiteLanguage();
  const { refreshStories } = useLivingStories();
  const t = UI_STRINGS[lang].auth;

  const isAdminUser = Boolean(user?.isStaff || user?.isSuperuser);

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Edit profile state (avatar presets, rename username, OTP email change)
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showAvatarPreview, setShowAvatarPreview] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAvatarId, setEditAvatarId] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangeDelivery, setEmailChangeDelivery] = useState<OtpRequestResponse | null>(null);
  const [emailChangeOtpInput, setEmailChangeOtpInput] = useState('');
  const [emailNewPassword, setEmailNewPassword] = useState('');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [emailChangeSecondsLeft, setEmailChangeSecondsLeft] = useState(0);
  const [isSendingEmailChangeOtp, setIsSendingEmailChangeOtp] = useState(false);
  const [isVerifyingEmailChangeOtp, setIsVerifyingEmailChangeOtp] = useState(false);

  // Edit profile: dedicated Change Password (OTP-verified) toggle section
  const [showChangePasswordPanel, setShowChangePasswordPanel] = useState(false);
  const [passwordChangeDelivery, setPasswordChangeDelivery] = useState<OtpRequestResponse | null>(null);
  const [passwordChangeOtpInput, setPasswordChangeOtpInput] = useState('');
  const [passwordNewInput, setPasswordNewInput] = useState('');
  const [passwordConfirmInput, setPasswordConfirmInput] = useState('');
  const [passwordChangeSecondsLeft, setPasswordChangeSecondsLeft] = useState(0);
  const [isSendingPasswordChangeOtp, setIsSendingPasswordChangeOtp] = useState(false);
  const [isVerifyingPasswordChangeOtp, setIsVerifyingPasswordChangeOtp] = useState(false);

  // Self-service account deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Owner/admin user management state
  const [adminOverview, setAdminOverview] = useState<AdminUsersResponse | null>(null);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [moderatingUserId, setModeratingUserId] = useState<number | null>(null);

  // Owner/admin Elder Story review queue state
  const [adminStories, setAdminStories] = useState<AdminStoriesResponse | null>(null);
  const [storyFilter, setStoryFilter] = useState<'pending' | 'all'>('pending');
  const [storyReviewNotes, setStoryReviewNotes] = useState('');
  const [isLoadingStories, setIsLoadingStories] = useState(false);
  const [moderatingStoryId, setModeratingStoryId] = useState<string | null>(null);

  // Signup email OTP state
  const [signupOtpDelivery, setSignupOtpDelivery] = useState<OtpRequestResponse | null>(null);
  const [signupOtpInput, setSignupOtpInput] = useState('');
  const [signupOtpSecondsLeft, setSignupOtpSecondsLeft] = useState(0);
  const [signupVerificationToken, setSignupVerificationToken] = useState('');
  const [isRequestingSignupOtp, setIsRequestingSignupOtp] = useState(false);
  const [isVerifyingSignupOtp, setIsVerifyingSignupOtp] = useState(false);

  // Forgot password + backend OTP state
  const [resetContact, setResetContact] = useState('');
  const [otpDelivery, setOtpDelivery] = useState<OtpRequestResponse | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string>(() => {
    const env = (import.meta as ImportMeta & { env?: { VITE_GOOGLE_CLIENT_ID?: string } }).env;
    return (env?.VITE_GOOGLE_CLIENT_ID || '').trim();
  });
  const [isGooglePending, setIsGooglePending] = useState(false);
  const signupRedirectTimerRef = useRef<number | null>(null);

  const clearSignupRedirectTimer = useCallback(() => {
    if (signupRedirectTimerRef.current !== null) {
      window.clearTimeout(signupRedirectTimerRef.current);
      signupRedirectTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSignupRedirectTimer, [clearSignupRedirectTimer]);

  useEffect(() => {
    if (user) return;
    let cancelled = false;
    authApi
      .getGoogleConfig()
      .then((cfg) => {
        if (!cancelled && cfg.enabled && cfg.client_id) {
          setGoogleClientId((prev) => prev || cfg.client_id);
        }
      })
      .catch(() => {
        // Backend config endpoint optional if VITE_GOOGLE_CLIENT_ID is set
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (user || !googleClientId) return;
    void preloadGoogleGsi().catch(() => {
      // Errors surfaced when the user clicks Continue with Google
    });
  }, [user, googleClientId]);

  useEffect(() => {
    if (otpSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpSecondsLeft]);

  useEffect(() => {
    if (signupOtpSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSignupOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [signupOtpSecondsLeft]);

  useEffect(() => {
    if (emailChangeSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setEmailChangeSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [emailChangeSecondsLeft]);

  useEffect(() => {
    if (passwordChangeSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setPasswordChangeSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [passwordChangeSecondsLeft]);

  useEffect(() => {
    if (user) {
      setEditName(user.name);
      setEditAvatarId(user.avatarId || '');
    }
  }, [user]);

  useEffect(() => {
    if (!showEditProfile && !showAvatarPreview) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowEditProfile(false);
        setShowAvatarPreview(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showEditProfile, showAvatarPreview]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setStatusMessage({
        type: 'error',
        text: lang === 'hi' ? 'उपयोगकर्ता नाम खाली नहीं हो सकता।' : 'Username cannot be empty.',
      });
      return;
    }
    setIsSavingProfile(true);
    setStatusMessage(null);
    try {
      await updateProfile({ fullName: editName.trim(), avatarId: editAvatarId });
      setShowEditProfile(false);
      setStatusMessage({
        type: 'success',
        text:
          lang === 'hi'
            ? 'प्रोफ़ाइल नाम और अवतार सफलतापूर्वक अपडेट हो गए।'
            : 'Profile name and avatar updated cleanly.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to save profile.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRequestEmailChangeOtp = async () => {
    if (!newEmailInput.trim() || !newEmailInput.includes('@')) {
      setStatusMessage({ type: 'error', text: t.errEnterEmailFirst });
      return;
    }
    setIsSendingEmailChangeOtp(true);
    setStatusMessage(null);
    try {
      const delivery = await requestEmailChangeOtp(newEmailInput);
      setEmailChangeDelivery(delivery);
      setEmailChangeSecondsLeft(delivery.expires_in_seconds || 300);
      setEmailChangeOtpInput('');
      setStatusMessage({ type: 'success', text: t.msgOtpSent });
    } catch (err) {
      setEmailChangeDelivery(null);
      setEmailChangeSecondsLeft(0);
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to send OTP.',
      });
    } finally {
      setIsSendingEmailChangeOtp(false);
    }
  };

  const validateModalNewPassword = (pw: string, confirmPw: string): string | null => {
    if (pw.length < 8) {
      return lang === 'hi'
        ? 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'
        : 'New password must be at least 8 characters long.';
    }
    if (pw !== confirmPw) {
      return lang === 'hi' ? 'दोनों पासवर्ड मेल नहीं खाते।' : 'Passwords do not match.';
    }
    return null;
  };

  const handleVerifyEmailChangeOtp = async () => {
    if (!emailChangeDelivery) {
      setStatusMessage({ type: 'error', text: t.errGenerateOtpFirst });
      return;
    }
    if (emailChangeSecondsLeft <= 0) {
      setStatusMessage({ type: 'error', text: t.errOtpExpired });
      return;
    }
    if (!/^\d{6}$/.test(emailChangeOtpInput.trim())) {
      setStatusMessage({ type: 'error', text: t.errOtpMismatch });
      return;
    }
    const pwErr = validateModalNewPassword(emailNewPassword, emailConfirmPassword);
    if (pwErr) {
      setStatusMessage({ type: 'error', text: pwErr });
      return;
    }
    setIsVerifyingEmailChangeOtp(true);
    setStatusMessage(null);
    try {
      await verifyEmailChangeOtp(
        newEmailInput,
        emailChangeOtpInput,
        emailNewPassword,
        emailConfirmPassword
      );
      setEmailChangeDelivery(null);
      setEmailChangeSecondsLeft(0);
      setEmailChangeOtpInput('');
      setNewEmailInput('');
      setEmailNewPassword('');
      setEmailConfirmPassword('');
      setShowEditProfile(false);
      setStatusMessage({
        type: 'success',
        text:
          lang === 'hi'
            ? 'OTP सत्यापित! आपका ईमेल और पासवर्ड दोनों अपडेट हो गए हैं।'
            : 'Email and password verified and updated cleanly.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errOtpMismatch,
      });
    } finally {
      setIsVerifyingEmailChangeOtp(false);
    }
  };

  const handleRequestPasswordChangeOtp = async () => {
    setIsSendingPasswordChangeOtp(true);
    setStatusMessage(null);
    try {
      const delivery = await requestPasswordChangeOtp();
      setPasswordChangeDelivery(delivery);
      setPasswordChangeSecondsLeft(delivery.expires_in_seconds || 300);
      setPasswordChangeOtpInput('');
      setStatusMessage({ type: 'success', text: t.msgOtpSent });
    } catch (err) {
      setPasswordChangeDelivery(null);
      setPasswordChangeSecondsLeft(0);
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to send OTP.',
      });
    } finally {
      setIsSendingPasswordChangeOtp(false);
    }
  };

  const handleVerifyPasswordChangeOtp = async () => {
    if (!passwordChangeDelivery) {
      setStatusMessage({ type: 'error', text: t.errGenerateOtpFirst });
      return;
    }
    if (passwordChangeSecondsLeft <= 0) {
      setStatusMessage({ type: 'error', text: t.errOtpExpired });
      return;
    }
    if (!/^\d{6}$/.test(passwordChangeOtpInput.trim())) {
      setStatusMessage({ type: 'error', text: t.errOtpMismatch });
      return;
    }
    const pwErr = validateModalNewPassword(passwordNewInput, passwordConfirmInput);
    if (pwErr) {
      setStatusMessage({ type: 'error', text: pwErr });
      return;
    }
    setIsVerifyingPasswordChangeOtp(true);
    setStatusMessage(null);
    try {
      await verifyPasswordChangeOtp(
        passwordChangeOtpInput,
        passwordNewInput,
        passwordConfirmInput
      );
      setPasswordChangeDelivery(null);
      setPasswordChangeSecondsLeft(0);
      setPasswordChangeOtpInput('');
      setPasswordNewInput('');
      setPasswordConfirmInput('');
      setShowChangePasswordPanel(false);
      setShowEditProfile(false);
      setStatusMessage({
        type: 'success',
        text:
          lang === 'hi'
            ? 'OTP सत्यापित! आपका पासवर्ड सफलतापूर्वक बदल गया है।'
            : 'OTP verified and password updated cleanly.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errOtpMismatch,
      });
    } finally {
      setIsVerifyingPasswordChangeOtp(false);
    }
  };

  const loadAdminUsers = useCallback(
    async (searchTerm = adminSearch) => {
      if (!token || !isAdminUser) return;
      setIsLoadingUsers(true);
      try {
        const res = await authApi.adminListUsers(token, searchTerm);
        setAdminOverview(res);
      } catch (err) {
        setStatusMessage({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'Unable to load registered users.',
        });
      } finally {
        setIsLoadingUsers(false);
      }
    },
    [token, isAdminUser, adminSearch]
  );

  const loadAdminStories = useCallback(
    async (filterMode: 'pending' | 'all' = storyFilter) => {
      if (!token || !isAdminUser) return;
      setIsLoadingStories(true);
      try {
        const res = await communityApi.adminListStories(token, lang, filterMode);
        setAdminStories(res);
      } catch (err) {
        setStatusMessage({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'Unable to load story review queue.',
        });
      } finally {
        setIsLoadingStories(false);
      }
    },
    [token, isAdminUser, lang, storyFilter]
  );

  useEffect(() => {
    if (token && isAdminUser) {
      void loadAdminUsers('');
      void loadAdminStories(storyFilter);
    } else {
      setAdminOverview(null);
      setAdminStories(null);
    }
  }, [token, isAdminUser, loadAdminUsers, loadAdminStories, storyFilter]);

  const applyStoryDecision = async (
    story: CommunityStoryDto,
    decision: 'approve' | 'reject'
  ) => {
    if (!token) return;
    setModeratingStoryId(story.id);
    setStatusMessage(null);
    try {
      const result =
        decision === 'approve'
          ? await communityApi.adminApproveStory(token, story.id, storyReviewNotes)
          : await communityApi.adminRejectStory(token, story.id, storyReviewNotes);
      setStatusMessage({ type: 'success', text: result.detail });
      await loadAdminStories();
      await refreshStories();
      window.dispatchEvent(new Event('fi-notifications-refresh'));
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to update story status.',
      });
    } finally {
      setModeratingStoryId(null);
    }
  };

  const handleDeleteOwnAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword.trim()) {
      setStatusMessage({
        type: 'error',
        text:
          lang === 'hi'
            ? 'खाता हटाने की पुष्टि के लिए अपना पासवर्ड दर्ज करें।'
            : 'Please enter your current password to confirm account deletion.',
      });
      return;
    }
    setIsDeletingAccount(true);
    setStatusMessage(null);
    try {
      await deleteAccount(deletePassword);
      setShowDeleteConfirm(false);
      setDeletePassword('');
      setPassword('');
      setConfirmPassword('');
      setMode('login');
      setStatusMessage({
        type: 'success',
        text:
          lang === 'hi'
            ? 'आपका खाता स्थायी रूप से हटा दिया गया है।'
            : 'Your account has been permanently deleted.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to delete account.',
      });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const applyModerationAction = async (
    target: AdminUserItem,
    action: 'ban' | 'unban' | 'suspend' | 'unsuspend'
  ) => {
    if (!token) return;
    setModeratingUserId(target.id);
    setStatusMessage(null);
    try {
      let result: { detail: string; user: AdminUserItem };
      if (action === 'ban') {
        result = await authApi.adminBanUser(token, target.id, adminReason);
      } else if (action === 'unban') {
        result = await authApi.adminUnbanUser(token, target.id);
      } else if (action === 'suspend') {
        result = await authApi.adminSuspendUser(token, target.id, 24, adminReason);
      } else {
        result = await authApi.adminUnsuspendUser(token, target.id);
      }
      setStatusMessage({ type: 'success', text: result.detail });
      await loadAdminUsers();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Moderation action failed.',
      });
    } finally {
      setModeratingUserId(null);
    }
  };

  const resetSignupOtpState = () => {
    setSignupOtpDelivery(null);
    setSignupOtpInput('');
    setSignupOtpSecondsLeft(0);
    setSignupVerificationToken('');
  };

  const handleRequestSignupOtp = async () => {
    if (!email.trim() || !email.includes('@')) {
      setStatusMessage({ type: 'error', text: t.errEnterEmailFirst });
      return;
    }
    setIsRequestingSignupOtp(true);
    setStatusMessage(null);
    try {
      const response = await requestSignupOtp(email);
      setSignupOtpDelivery(response);
      setSignupOtpSecondsLeft(response.expires_in_seconds || 300);
      setSignupOtpInput('');
      setSignupVerificationToken('');
      setStatusMessage({ type: 'success', text: t.msgOtpSent });
    } catch (err) {
      setSignupOtpDelivery(null);
      setSignupOtpSecondsLeft(0);
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errEnterEmailFirst,
      });
    } finally {
      setIsRequestingSignupOtp(false);
    }
  };

  const handleVerifySignupOtp = async () => {
    if (!signupOtpDelivery) {
      setStatusMessage({ type: 'error', text: t.errGenerateOtpFirst });
      return;
    }
    if (signupOtpSecondsLeft <= 0) {
      setStatusMessage({ type: 'error', text: t.errOtpExpired });
      return;
    }
    if (!/^\d{6}$/.test(signupOtpInput.trim())) {
      setStatusMessage({ type: 'error', text: t.errOtpMismatch });
      return;
    }
    setIsVerifyingSignupOtp(true);
    setStatusMessage(null);
    try {
      const res = await verifySignupOtp(email, signupOtpInput);
      setSignupVerificationToken(res.verification_token);
      setSignupOtpSecondsLeft(0);
      setStatusMessage({ type: 'success', text: t.msgSignupVerified });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errOtpMismatch,
      });
    } finally {
      setIsVerifyingSignupOtp(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signup' && !signupVerificationToken) {
      if (signupOtpDelivery) {
        await handleVerifySignupOtp();
      } else {
        await handleRequestSignupOtp();
      }
      return;
    }

    if (
      !email.trim() ||
      !password.trim() ||
      (mode === 'signup' && (!name.trim() || !confirmPassword.trim()))
    ) {
      setStatusMessage({ type: 'error', text: t.errFillFields });
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setStatusMessage({ type: 'error', text: t.errPasswordMismatch });
      return;
    }

    clearSignupRedirectTimer();
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      if (mode === 'signup') {
        await register(name, email, password, confirmPassword, signupVerificationToken);
        resetSignupOtpState();
      } else {
        await login(email, password);
      }
      setStatusMessage({ type: 'success', text: t.msgSignedIn });
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (mode === 'login' && err instanceof ApiError && err.code === 'account_not_found') {
        const attemptedEmail = email.trim();
        setPassword('');
        setStatusMessage({
          type: 'error',
          text:
            lang === 'hi'
              ? 'इस ईमेल से आपका कोई खाता नहीं मिला। आपको नया खाता बनाने वाले पृष्ठ पर भेजा जा रहा है...'
              : "You don't have an account with this email yet. Redirecting you to Create Account...",
        });
        signupRedirectTimerRef.current = window.setTimeout(() => {
          signupRedirectTimerRef.current = null;
          resetSignupOtpState();
          if (!attemptedEmail.includes('@')) {
            setEmail('');
          }
          setMode('signup');
          setStatusMessage({
            type: 'error',
            text:
              lang === 'hi'
                ? 'इस ईमेल से कोई खाता नहीं मिला — नीचे ओटीपी से सत्यापन कर नया खाता बनाएँ।'
                : "You don't have an account with this email yet — verify it below to create one.",
          });
        }, 1600);
        return;
      }

      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errFillFields,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleContinue = async () => {
    clearSignupRedirectTimer();
    setStatusMessage(null);

    if (!googleClientId) {
      setStatusMessage({
        type: 'error',
        text:
          lang === 'hi'
            ? 'Google साइन-इन अभी कॉन्फ़िगर नहीं है (सर्वर पर GOOGLE_OAUTH_CLIENT_ID या VITE_GOOGLE_CLIENT_ID जोड़ें)।'
            : 'Google Sign-In is not configured yet. Add GOOGLE_OAUTH_CLIENT_ID (or VITE_GOOGLE_CLIENT_ID) to enable the Google popup.',
      });
      return;
    }

    const launchPopup = () => {
      setIsGooglePending(true);
      requestGoogleAccessTokenPopup(
        googleClientId,
        async (accessToken) => {
          try {
            await loginWithGoogle({ accessToken });
            resetSignupOtpState();
            setPassword('');
            setConfirmPassword('');
            setStatusMessage({ type: 'success', text: t.msgSignedIn });
          } catch (err) {
            setStatusMessage({
              type: 'error',
              text:
                err instanceof ApiError
                  ? err.message
                  : lang === 'hi'
                  ? 'Google साइन-इन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
                  : 'Could not complete Google Sign-In. Please try again.',
            });
          } finally {
            setIsGooglePending(false);
          }
        },
        (errorMsg) => {
          setIsGooglePending(false);
          setStatusMessage({ type: 'error', text: errorMsg });
        }
      );
    };

    if (isGoogleGsiReady()) {
      launchPopup();
      return;
    }

    setIsGooglePending(true);
    try {
      await preloadGoogleGsi();
      launchPopup();
    } catch {
      setIsGooglePending(false);
      setStatusMessage({
        type: 'error',
        text:
          lang === 'hi'
          ? 'Google साइन-इन स्क्रिप्ट लोड नहीं हो सकी। नेटवर्क जांचें और पुनः प्रयास करें।'
          : 'Could not load Google Sign-In. Check your connection and try again.',
      });
    }
  };

  const resetOtpState = () => {
    setOtpDelivery(null);
    setOtpSecondsLeft(0);
    setOtpInput('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  const handleGenerateOtp = async () => {
    if (!resetContact.trim()) {
      setStatusMessage({ type: 'error', text: t.errEnterContact });
      return;
    }
    setIsRequestingOtp(true);
    setStatusMessage(null);
    try {
      const response = await requestOtp(resetContact);
      setOtpDelivery(response);
      setOtpSecondsLeft(response.expires_in_seconds || 300);
      setOtpInput('');
      setStatusMessage({ type: 'success', text: t.msgOtpSent });
    } catch (err) {
      setOtpDelivery(null);
      setOtpSecondsLeft(0);
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errEnterContact,
      });
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetContact.trim()) {
      setStatusMessage({ type: 'error', text: t.errEnterContact });
      return;
    }
    if (!otpDelivery) {
      setStatusMessage({ type: 'error', text: t.errGenerateOtpFirst });
      return;
    }
    if (otpSecondsLeft <= 0) {
      setStatusMessage({ type: 'error', text: t.errOtpExpired });
      return;
    }
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setStatusMessage({ type: 'error', text: t.errOtpMismatch });
      return;
    }
    if (newPassword.trim().length < 6) {
      setStatusMessage({ type: 'error', text: t.errPasswordLength });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setStatusMessage({ type: 'error', text: t.errPasswordMismatch });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      await verifyOtpReset(resetContact, otpInput, newPassword);
      setStatusMessage({ type: 'success', text: t.msgPasswordReset });
      setOtpDelivery(null);
      setOtpSecondsLeft(0);
      setOtpInput('');
      setNewPassword('');
      setConfirmNewPassword('');
      if (resetContact.includes('@')) {
        setEmail(resetContact.trim());
      }
      setMode('login');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errOtpMismatch,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      <button
        type="button"
        className="teal-link"
        onClick={onBackHome}
        style={{ marginBottom: 18 }}
      >
        <ArrowLeft size={15} /> {t.backToArchive}
      </button>

      <div className="auth-layout">
        {/* Left Cultural Artwork & Gentle Traditional Animation */}
        <aside className="auth-cultural-panel" aria-label={t.eyebrow}>
          <div className="auth-collage-header">
            <img
              src="/images/login-heritage-collage.jpg"
              alt="Forgotten India cultural heritage collage"
            />
          </div>

          <div className="auth-cultural-body">
            <div className="auth-mandala-orbit" aria-hidden="true">
              <svg viewBox="0 0 260 260" fill="none" className="auth-orbit-svg">
                <circle
                  cx="130"
                  cy="130"
                  r="116"
                  stroke="#E8CFA0"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle cx="130" cy="130" r="88" stroke="#E8CFA0" strokeWidth="1" strokeOpacity="0.6" />
                {Array.from({ length: 12 }, (_, idx) => (
                  <path
                    key={idx}
                    d="M130 22 C125 36 125 46 130 56 C135 46 135 36 130 22 Z"
                    stroke="#E8CFA0"
                    strokeWidth="1.1"
                    transform={`rotate(${idx * 30} 130 130)`}
                  />
                ))}
              </svg>
            </div>

            <div className="auth-diya-stage" aria-hidden="true" style={{ marginBottom: 12 }}>
              <div className="auth-diya-halo" />
              <svg viewBox="0 0 120 110" fill="none" className="auth-diya-svg">
                {/* Gentle animated flame */}
                <g className="auth-diya-flame">
                  <path
                    d="M60 14 C69 27 72 37 72 44 C72 51 66.5 56 60 56 C53.5 56 48 51 48 44 C48 37 51 27 60 14 Z"
                    fill="#F4A23A"
                    fillOpacity="0.92"
                  />
                  <path
                    d="M60 25 C64.5 33 66 39 66 44 C66 48 63.3 51 60 51 C56.7 51 54 48 54 44 C54 39 55.5 33 60 25 Z"
                    fill="#FFF2C6"
                  />
                </g>
                {/* Earthen diya bowl matching midnight-navy & amber tones */}
                <path
                  d="M22 65 C30 85 45 92 60 92 C75 92 90 85 98 65 H22 Z"
                  fill="#2C3E5E"
                  stroke="#E8CFA0"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M32 73 C45 77 75 77 88 73"
                  stroke="#E8CFA0"
                  strokeWidth="1.4"
                  strokeOpacity="0.7"
                />
                <path d="M44 97 H76" stroke="#E8CFA0" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>

            <div style={{ position: 'relative', zIndex: 2 }}>
              <span
                className="ev-badge"
                style={{
                  background: 'rgba(212, 107, 30, 0.24)',
                  color: '#FAD7B4',
                  border: '1px solid rgba(212, 107, 30, 0.5)',
                  marginBottom: 10,
                }}
              >
                {t.eyebrow}
              </span>
              <h1
                className="section-heading"
                style={{ color: '#FFFFFF', fontSize: 'clamp(1.65rem, 2.5vw, 2.1rem)', marginBottom: 0 }}
              >
                {t.welcomeHeading}
              </h1>
            </div>
          </div>
        </aside>

        {/* Right Interactive Auth / Logout / OTP Card */}
        <section className="paper-card" style={{ padding: '28px 30px' }}>
          {user ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                <div className="profile-avatar-wrap">
                  <button
                    type="button"
                    className="profile-avatar-preview-btn"
                    aria-label={lang === 'hi' ? 'प्रोफ़ाइल चित्र देखें' : 'View Profile Picture'}
                    title={lang === 'hi' ? 'प्रोफ़ाइल चित्र देखें' : 'View Profile Picture'}
                    onClick={() => setShowAvatarPreview(true)}
                  >
                    <SpiritualAvatar avatarId={user.avatarId} fallbackName={user.name} size={62} />
                  </button>
                  <button
                    type="button"
                    className="profile-avatar-edit-badge"
                    aria-label={lang === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit Profile'}
                    title={lang === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit Profile'}
                    onClick={() => {
                      setEditName(user.name);
                      setEditAvatarId(user.avatarId || '');
                      setStatusMessage(null);
                      setShowEditProfile(true);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                </div>
                <div>
                  <span className="ev-badge ev-badge--supported">
                    <UserCheck size={12} /> {t.signedInBadge}
                  </span>
                  <h2 className="section-heading" style={{ fontSize: '1.55rem', marginTop: 4, marginBottom: 0 }}>
                    {user.name}
                  </h2>
                </div>
              </div>

              <p className="muted-meta" style={{ marginBottom: 18 }}>
                {[user.email, user.phone].filter(Boolean).join(' • ') ||
                  (lang === 'hi' ? 'कोई ईमेल जुड़ा नहीं है' : 'No email linked yet')}
              </p>

              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'var(--paper)',
                  border: '1px solid var(--line)',
                  marginBottom: 20,
                  fontSize: '0.92rem',
                  lineHeight: 1.55,
                }}
              >
                {t.signedInNote}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="btn-primary" onClick={onBackHome}>
                  {t.continueReading}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={async () => {
                    await logout();
                    resetOtpState();
                    resetSignupOtpState();
                    setShowEditProfile(false);
                    setShowDeleteConfirm(false);
                    setDeletePassword('');
                    setMode('login');
                    setName('');
                    setPassword('');
                    setConfirmPassword('');
                    setStatusMessage({ type: 'success', text: t.msgLoggedOut });
                  }}
                >
                  <LogOut size={15} /> {t.logoutBtn}
                </button>
              </div>

              {showAvatarPreview && (
                <div
                  className="profile-modal-backdrop"
                  onClick={() => setShowAvatarPreview(false)}
                >
                  <div
                    className="profile-modal-dialog profile-avatar-preview-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-label={lang === 'hi' ? 'प्रोफ़ाइल चित्र' : 'Profile Picture'}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="profile-modal-header">
                      <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--plum)' }}>
                        {user.name}
                      </h3>
                      <button
                        type="button"
                        aria-label={lang === 'hi' ? 'बंद करें' : 'Close'}
                        onClick={() => setShowAvatarPreview(false)}
                        style={{
                          background: 'var(--surface)',
                          border: '1px solid var(--line)',
                          borderRadius: 999,
                          width: 34,
                          height: 34,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--plum)',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={17} />
                      </button>
                    </div>
                    <div
                      style={{
                        padding: '24px 20px 26px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <SpiritualAvatar avatarId={user.avatarId} fallbackName={user.name} size={220} />
                      {(() => {
                        const preset = SPIRITUAL_AVATARS.find((item) => item.id === user.avatarId);
                        if (!preset) return null;
                        return (
                          <span style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--plum)' }}>
                            {lang === 'hi' ? preset.labelHi : preset.labelEn}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {showEditProfile && (
                <div
                  className="profile-modal-backdrop"
                  onClick={() => setShowEditProfile(false)}
                >
                  <div
                    className="profile-modal-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-label={lang === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit Profile'}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="profile-modal-header">
                      <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--plum)' }}>
                        <Sparkles size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                        {lang === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit Profile'}
                      </h3>
                      <button
                        type="button"
                        aria-label={lang === 'hi' ? 'बंद करें' : 'Close'}
                        onClick={() => setShowEditProfile(false)}
                        style={{
                          background: 'var(--surface)',
                          border: '1px solid var(--line)',
                          borderRadius: 999,
                          width: 34,
                          height: 34,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--plum)',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={17} />
                      </button>
                    </div>

                    <div className="profile-modal-body">
                      {statusMessage && (
                        <div
                          role="status"
                          style={{
                            padding: '10px 14px',
                            borderRadius: 10,
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            background:
                              statusMessage.type === 'success'
                                ? 'var(--ev-supported-bg)'
                                : 'var(--ev-unsupported-bg)',
                            color:
                              statusMessage.type === 'success'
                                ? 'var(--ev-supported)'
                                : 'var(--ev-unsupported)',
                            border:
                              statusMessage.type === 'success'
                                ? '1px solid rgba(46, 125, 91, 0.28)'
                                : '1px solid rgba(178, 58, 72, 0.28)',
                          }}
                        >
                          {statusMessage.text}
                        </div>
                      )}

                      <form
                        onSubmit={handleSaveProfile}
                        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--ink)' }}>
                            {lang === 'hi'
                              ? 'अवतार चुनें और नाम बदलें'
                              : 'Choose Avatar & Rename Username'}
                          </span>
                          <button
                            type="button"
                            className="teal-link"
                            style={{ fontSize: '0.8rem' }}
                            onClick={() => setEditAvatarId('')}
                          >
                            {lang === 'hi' ? 'डिफ़ॉल्ट अक्षर रखें' : 'Use Initial Monogram'}
                          </button>
                        </div>

                        <div className="avatar-picker-grid" role="radiogroup" aria-label="Profile avatar presets">
                          {SPIRITUAL_AVATARS.map((item) => {
                            const isSelected = editAvatarId === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                className={`avatar-choice-btn ${
                                  isSelected ? 'avatar-choice-btn--active' : ''
                                }`}
                                onClick={() => setEditAvatarId(item.id)}
                              >
                                <SpiritualAvatar avatarId={item.id} fallbackName={editName} size={52} />
                                <span style={{ fontSize: '0.78rem', fontWeight: 700, lineHeight: 1.25 }}>
                                  {lang === 'hi' ? item.labelHi : item.labelEn}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <label className="auth-field">
                          <span>{lang === 'hi' ? 'उपयोगकर्ता नाम (Full Name)' : 'Username / Full Name'}</span>
                          <div className="auth-otp-row">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder={t.namePlaceholder}
                              required
                            />
                            <button
                              type="submit"
                              className="btn-primary"
                              disabled={isSavingProfile}
                            >
                              {isSavingProfile
                                ? lang === 'hi'
                                  ? 'सहेजा जा रहा है...'
                                  : 'Saving...'
                                : lang === 'hi'
                                ? 'प्रोफ़ाइल सहेजें'
                                : 'Save Profile'}
                            </button>
                          </div>
                        </label>
                      </form>

                      <div
                        style={{
                          paddingTop: 14,
                          borderTop: '1px solid var(--line)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <h4 style={{ margin: 0, fontSize: '0.96rem', color: 'var(--plum)' }}>
                            <Mail size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                            {lang === 'hi' ? 'ईमेल बदलें' : 'Change Email'}
                          </h4>

                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ borderRadius: 10, padding: '6px 12px', fontSize: '0.82rem' }}
                            onClick={() => {
                              setShowChangePasswordPanel((prev) => !prev);
                              setStatusMessage(null);
                            }}
                          >
                            <KeyRound size={14} />{' '}
                            {lang === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}
                          </button>
                        </div>

                        <label className="auth-field">
                          <span>{lang === 'hi' ? 'नया ईमेल पता' : 'New Email Address'}</span>
                          <div className="auth-otp-row">
                            <input
                              type="email"
                              value={newEmailInput}
                              onChange={(e) => {
                                setNewEmailInput(e.target.value);
                                if (emailChangeDelivery) {
                                  setEmailChangeDelivery(null);
                                  setEmailChangeSecondsLeft(0);
                                  setEmailChangeOtpInput('');
                                  setEmailNewPassword('');
                                  setEmailConfirmPassword('');
                                }
                              }}
                              placeholder="new-email@example.com"
                            />
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={handleRequestEmailChangeOtp}
                              disabled={isSendingEmailChangeOtp}
                              style={{ borderRadius: 10 }}
                            >
                              <RefreshCw size={14} />{' '}
                              {emailChangeDelivery ? t.regenerateOtpBtn : t.generateOtpBtn}
                            </button>
                          </div>
                        </label>

                        {emailChangeDelivery && (
                          <>
                            <div className="auth-otp-banner">
                              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--saffron)' }}>
                                {t.otpDispatchedTitle} • {emailChangeDelivery.masked_destination}
                              </span>
                              <span className="ev-badge ev-badge--neutral">
                                <ShieldCheck size={13} /> {emailChangeSecondsLeft}s
                              </span>
                            </div>

                            <label className="auth-field">
                              <span>{t.enterOtpLabel}</span>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={emailChangeOtpInput}
                                onChange={(e) => setEmailChangeOtpInput(e.target.value)}
                                placeholder="000000"
                              />
                            </label>

                            <div className="two-col-grid">
                              <label className="auth-field">
                                <span>{lang === 'hi' ? 'नया पासवर्ड' : 'New Password'}</span>
                                <PasswordInput
                                  minLength={8}
                                  value={emailNewPassword}
                                  onChange={(e) => setEmailNewPassword(e.target.value)}
                                  placeholder="••••••••"
                                />
                              </label>
                              <label className="auth-field">
                                <span>
                                  {lang === 'hi' ? 'नए पासवर्ड की पुष्टि करें' : 'Confirm New Password'}
                                </span>
                                <input
                                  type="password"
                                  minLength={8}
                                  value={emailConfirmPassword}
                                  onChange={(e) => setEmailConfirmPassword(e.target.value)}
                                  placeholder="••••••••"
                                />
                              </label>
                            </div>

                            <button
                              type="button"
                              className="btn-primary"
                              style={{ alignSelf: 'flex-start' }}
                              onClick={handleVerifyEmailChangeOtp}
                              disabled={isVerifyingEmailChangeOtp}
                            >
                              {lang === 'hi'
                                ? 'सत्यापित कर ईमेल और पासवर्ड बदलें'
                                : 'Verify & Update Email & Password'}
                            </button>
                          </>
                        )}

                        {showChangePasswordPanel && (
                          <div
                            style={{
                              marginTop: 8,
                              padding: 14,
                              borderRadius: 12,
                              background: 'var(--surface)',
                              border: '1px solid var(--line)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 10,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <h4 style={{ margin: 0, fontSize: '0.94rem', color: 'var(--plum)' }}>
                                <KeyRound size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                                {lang === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}
                              </h4>
                              <button
                                type="button"
                                className="btn-secondary"
                                style={{ borderRadius: 10, padding: '6px 12px' }}
                                onClick={handleRequestPasswordChangeOtp}
                                disabled={isSendingPasswordChangeOtp || !user.email}
                              >
                                <RefreshCw size={14} />{' '}
                                {passwordChangeDelivery ? t.regenerateOtpBtn : t.generateOtpBtn}
                              </button>
                            </div>

                            <p className="muted-meta" style={{ margin: 0, fontSize: '0.8rem' }}>
                              {user.email
                                ? lang === 'hi'
                                  ? `OTP आपके पंजीकृत ईमेल (${user.email}) पर भेजा जाएगा।`
                                  : `A verification OTP will be sent to your email (${user.email}).`
                                : lang === 'hi'
                                ? 'पासवर्ड बदलने से पहले कृपया अपना ईमेल पता जोड़ें।'
                                : 'Please add an email address above before changing your password with OTP.'}
                            </p>

                            {passwordChangeDelivery && (
                              <>
                                <div className="auth-otp-banner">
                                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--saffron)' }}>
                                    {t.otpDispatchedTitle} • {passwordChangeDelivery.masked_destination}
                                  </span>
                                  <span className="ev-badge ev-badge--neutral">
                                    <ShieldCheck size={13} /> {passwordChangeSecondsLeft}s
                                  </span>
                                </div>

                                <label className="auth-field">
                                  <span>{t.enterOtpLabel}</span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={passwordChangeOtpInput}
                                    onChange={(e) => setPasswordChangeOtpInput(e.target.value)}
                                    placeholder="000000"
                                  />
                                </label>

                                <div className="two-col-grid">
                                  <label className="auth-field">
                                    <span>{lang === 'hi' ? 'नया पासवर्ड' : 'New Password'}</span>
                                    <PasswordInput
                                      minLength={8}
                                      value={passwordNewInput}
                                      onChange={(e) => setPasswordNewInput(e.target.value)}
                                      placeholder="••••••••"
                                    />
                                  </label>
                                  <label className="auth-field">
                                    <span>
                                      {lang === 'hi'
                                        ? 'नए पासवर्ड की पुष्टि करें'
                                        : 'Confirm New Password'}
                                    </span>
                                    <input
                                      type="password"
                                      minLength={8}
                                      value={passwordConfirmInput}
                                      onChange={(e) => setPasswordConfirmInput(e.target.value)}
                                      placeholder="••••••••"
                                    />
                                  </label>
                                </div>

                                <button
                                  type="button"
                                  className="btn-primary"
                                  style={{ alignSelf: 'flex-start' }}
                                  onClick={handleVerifyPasswordChangeOtp}
                                  disabled={isVerifyingPasswordChangeOtp}
                                >
                                  {lang === 'hi'
                                    ? 'सत्यापित कर पासवर्ड बदलें'
                                    : 'Verify & Update Password'}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!showEditProfile && statusMessage && (
                <div
                  role="status"
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    marginTop: 16,
                    fontSize: '0.88rem',
                    fontWeight: 500,
                    background:
                      statusMessage.type === 'success'
                        ? 'var(--ev-supported-bg)'
                        : 'var(--ev-unsupported-bg)',
                    color:
                      statusMessage.type === 'success'
                        ? 'var(--ev-supported)'
                        : 'var(--ev-unsupported)',
                    border:
                      statusMessage.type === 'success'
                        ? '1px solid rgba(46, 125, 91, 0.28)'
                        : '1px solid rgba(178, 58, 72, 0.28)',
                  }}
                >
                  {statusMessage.text}
                </div>
              )}

              {/* Owner / Admin Total User Count & Ban/Suspend Panel */}
              {isAdminUser && (
                <div
                  style={{
                    marginTop: 22,
                    paddingTop: 20,
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Users size={18} color="var(--plum)" />
                      <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--plum)' }}>
                        {lang === 'hi' ? 'प्रबंधक उपयोगकर्ता पैनल' : 'Owner User Management'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '6px 12px', minHeight: 34, fontSize: '0.82rem' }}
                      onClick={() => void loadAdminUsers()}
                      disabled={isLoadingUsers}
                    >
                      <RefreshCw size={14} /> {lang === 'hi' ? 'रीफ्रेश' : 'Refresh'}
                    </button>
                  </div>

                  {adminOverview && (
                    <>
                      <div className="admin-stats-grid">
                        <div className="admin-stat-box">
                          <div className="muted-meta" style={{ fontSize: '0.74rem' }}>
                            {lang === 'hi' ? 'कुल उपयोगकर्ता' : 'Total Users'}
                          </div>
                          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--plum)' }}>
                            {adminOverview.total_users}
                          </div>
                        </div>
                        <div className="admin-stat-box">
                          <div className="muted-meta" style={{ fontSize: '0.74rem' }}>
                            {lang === 'hi' ? 'सक्रिय' : 'Active'}
                          </div>
                          <div
                            style={{
                              fontSize: '1.35rem',
                              fontWeight: 700,
                              color: 'var(--ev-supported)',
                            }}
                          >
                            {adminOverview.active_users}
                          </div>
                        </div>
                        <div className="admin-stat-box">
                          <div className="muted-meta" style={{ fontSize: '0.74rem' }}>
                            {lang === 'hi' ? 'निलंबित' : 'Suspended'}
                          </div>
                          <div
                            style={{
                              fontSize: '1.35rem',
                              fontWeight: 700,
                              color: 'var(--ev-uncertain)',
                            }}
                          >
                            {adminOverview.suspended_users}
                          </div>
                        </div>
                        <div className="admin-stat-box">
                          <div className="muted-meta" style={{ fontSize: '0.74rem' }}>
                            {lang === 'hi' ? 'प्रतिबंधित' : 'Banned'}
                          </div>
                          <div
                            style={{
                              fontSize: '1.35rem',
                              fontWeight: 700,
                              color: 'var(--ev-unsupported)',
                            }}
                          >
                            {adminOverview.banned_users}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          marginBottom: 12,
                        }}
                      >
                        <div className="auth-otp-row">
                          <input
                            type="text"
                            className="debate-input"
                            value={adminSearch}
                            onChange={(e) => setAdminSearch(e.target.value)}
                            placeholder={
                              lang === 'hi'
                                ? 'नाम या ईमेल से खोजें...'
                                : 'Filter users by name or email...'
                            }
                          />
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ borderRadius: 10 }}
                            onClick={() => void loadAdminUsers(adminSearch)}
                            disabled={isLoadingUsers}
                          >
                            {lang === 'hi' ? 'खोजें' : 'Search'}
                          </button>
                        </div>
                        <input
                          type="text"
                          className="debate-input"
                          value={adminReason}
                          onChange={(e) => setAdminReason(e.target.value)}
                          placeholder={
                            lang === 'hi'
                              ? 'वैकल्पिक कारण (प्रतिबंध या निलंबन के लिए)'
                              : 'Optional reason for ban or 24h suspension'
                          }
                        />
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                          maxHeight: 340,
                          overflowY: 'auto',
                        }}
                      >
                        {adminOverview.users.map((item) => {
                          const isSelf = item.id === user.id;
                          const isBusy = moderatingUserId === item.id;
                          return (
                            <div key={item.id} className="admin-user-card">
                              <div className="admin-user-head">
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    style={{
                                      fontWeight: 700,
                                      fontSize: '0.94rem',
                                      color: 'var(--ink)',
                                    }}
                                  >
                                    {item.full_name}
                                    {isSelf ? (lang === 'hi' ? ' (आप)' : ' (You)') : ''}
                                  </div>
                                  <div
                                    className="muted-meta"
                                    style={{ fontSize: '0.8rem', overflowWrap: 'anywhere' }}
                                  >
                                    {item.email || '—'}
                                  </div>
                                </div>

                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                  {(item.is_staff || item.is_superuser) && (
                                    <span className="ev-badge ev-badge--neutral">Admin</span>
                                  )}
                                  {item.is_banned ? (
                                    <span className="ev-badge ev-badge--unsupported">
                                      <Ban size={12} /> {lang === 'hi' ? 'प्रतिबंधित' : 'Banned'}
                                    </span>
                                  ) : item.is_suspended ? (
                                    <span className="ev-badge ev-badge--uncertain">
                                      <Clock size={12} />{' '}
                                      {lang === 'hi' ? 'निलंबित' : 'Suspended'}
                                    </span>
                                  ) : (
                                    <span className="ev-badge ev-badge--supported">
                                      {lang === 'hi' ? 'सक्रिय' : 'Active'}
                                    </span>
                                  )}
                                  {item.forgot_password_attempts > 0 && (
                                    <span className="ev-badge ev-badge--neutral">
                                      OTP reset: {item.forgot_password_attempts}/6
                                    </span>
                                  )}
                                </div>
                              </div>

                              {(item.ban_reason || item.suspension_reason) && (
                                <div className="muted-meta" style={{ fontSize: '0.78rem' }}>
                                  {item.is_banned ? item.ban_reason : item.suspension_reason}
                                </div>
                              )}

                              {!isSelf && (
                                <div className="admin-user-actions">
                                  {item.is_suspended ? (
                                    <button
                                      type="button"
                                      className="btn-secondary"
                                      style={{ padding: '5px 12px', minHeight: 32, fontSize: '0.79rem' }}
                                      disabled={isBusy}
                                      onClick={() => void applyModerationAction(item, 'unsuspend')}
                                    >
                                      <ShieldCheck size={13} />{' '}
                                      {lang === 'hi' ? 'निलंबन हटाएँ' : 'Lift Suspension'}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn-secondary"
                                      style={{ padding: '5px 12px', minHeight: 32, fontSize: '0.79rem' }}
                                      disabled={isBusy || item.is_banned}
                                      onClick={() => void applyModerationAction(item, 'suspend')}
                                    >
                                      <Clock size={13} />{' '}
                                      {lang === 'hi' ? '24 घंटे निलंबित करें' : 'Suspend 24h'}
                                    </button>
                                  )}

                                  {item.is_banned ? (
                                    <button
                                      type="button"
                                      className="btn-secondary"
                                      style={{ padding: '5px 12px', minHeight: 32, fontSize: '0.79rem' }}
                                      disabled={isBusy}
                                      onClick={() => void applyModerationAction(item, 'unban')}
                                    >
                                      <ShieldAlert size={13} />{' '}
                                      {lang === 'hi' ? 'प्रतिबंध हटाएँ' : 'Unban'}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn-danger-outline"
                                      style={{ padding: '5px 12px', minHeight: 32, fontSize: '0.79rem' }}
                                      disabled={isBusy}
                                      onClick={() => void applyModerationAction(item, 'ban')}
                                    >
                                      <Ban size={13} /> {lang === 'hi' ? 'प्रतिबंधित करें' : 'Ban User'}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Owner / Admin Living Archive Story Review Queue */}
              {isAdminUser && (
                <div
                  style={{
                    marginTop: 22,
                    paddingTop: 20,
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <BookCheck size={18} color="var(--teal)" />
                      <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--plum)' }}>
                        {lang === 'hi' ? 'जीवंत कहानी समीक्षा कतार' : 'Living Archive Story Review'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '6px 12px', minHeight: 34, fontSize: '0.82rem' }}
                      onClick={() => void loadAdminStories()}
                      disabled={isLoadingStories}
                    >
                      <RefreshCw size={14} /> {lang === 'hi' ? 'रीफ्रेश' : 'Refresh'}
                    </button>
                  </div>

                  {adminStories && (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          marginBottom: 10,
                        }}
                      >
                        <div className="filter-chip-row">
                          <button
                            type="button"
                            className={`filter-chip ${
                              storyFilter === 'pending' ? 'filter-chip--active' : ''
                            }`}
                            onClick={() => setStoryFilter('pending')}
                          >
                            {lang === 'hi'
                              ? `लंबित (${adminStories.pending_count})`
                              : `Pending (${adminStories.pending_count})`}
                          </button>
                          <button
                            type="button"
                            className={`filter-chip ${
                              storyFilter === 'all' ? 'filter-chip--active' : ''
                            }`}
                            onClick={() => setStoryFilter('all')}
                          >
                            {lang === 'hi'
                              ? `सभी (${
                                  adminStories.pending_count +
                                  adminStories.approved_count +
                                  adminStories.rejected_count
                                })`
                              : `All (${
                                  adminStories.pending_count +
                                  adminStories.approved_count +
                                  adminStories.rejected_count
                                })`}
                          </button>
                        </div>

                        <span className="muted-meta" style={{ fontSize: '0.78rem' }}>
                          {lang === 'hi'
                            ? `स्वीकृत: ${adminStories.approved_count} • अस्वीकृत: ${adminStories.rejected_count}`
                            : `Approved: ${adminStories.approved_count} • Rejected: ${adminStories.rejected_count}`}
                        </span>
                      </div>

                      <input
                        type="text"
                        className="debate-input"
                        style={{ marginBottom: 10 }}
                        value={storyReviewNotes}
                        onChange={(e) => setStoryReviewNotes(e.target.value)}
                        placeholder={
                          lang === 'hi'
                            ? 'समीक्षा टिप्पणी (वैकल्पिक)'
                            : 'Optional review note for approval/rejection'
                        }
                      />

                      {adminStories.stories.length === 0 ? (
                        <div
                          className="muted-meta"
                          style={{
                            padding: '12px 14px',
                            borderRadius: 10,
                            background: 'var(--paper)',
                            border: '1px solid var(--line)',
                            fontSize: '0.86rem',
                          }}
                        >
                          {storyFilter === 'pending'
                            ? lang === 'hi'
                              ? 'समीक्षा के लिए कोई लंबित कहानी नहीं है।'
                              : 'No elder stories waiting for review right now.'
                            : lang === 'hi'
                            ? 'अभी तक कोई कहानी सबमिट नहीं हुई है।'
                            : 'No community stories submitted yet.'}
                        </div>
                      ) : (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 10,
                            maxHeight: 360,
                            overflowY: 'auto',
                          }}
                        >
                          {adminStories.stories.map((story) => {
                            const isBusy = moderatingStoryId === story.id;
                            return (
                              <div key={story.id} className="admin-user-card">
                                <div className="admin-user-head">
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                                      {story.elderName} •{' '}
                                      <span className="muted-meta" style={{ fontWeight: 500 }}>
                                        {story.region}
                                      </span>
                                    </div>
                                    <div className="muted-meta" style={{ fontSize: '0.78rem' }}>
                                      {lang === 'hi' ? 'प्रेषक:' : 'Submitted by:'}{' '}
                                      {story.submittedBy || 'Reader'} • {story.traditionId} •{' '}
                                      {story.createdAt}
                                    </div>
                                  </div>

                                  <span
                                    className={`ev-badge ${
                                      story.status === 'approved'
                                        ? 'ev-badge--supported'
                                        : story.status === 'rejected'
                                        ? 'ev-badge--unsupported'
                                        : 'ev-badge--uncertain'
                                    }`}
                                  >
                                    {story.status}
                                  </span>
                                </div>

                                <p
                                  style={{
                                    margin: 0,
                                    fontSize: '0.88rem',
                                    lineHeight: 1.5,
                                    color: 'var(--ink)',
                                  }}
                                >
                                  “{story.quote}”
                                </p>

                                <div className="admin-user-actions">
                                  {story.status !== 'approved' && (
                                    <button
                                      type="button"
                                      className="btn-primary"
                                      style={{ padding: '6px 13px', minHeight: 32, fontSize: '0.8rem' }}
                                      disabled={isBusy}
                                      onClick={() => void applyStoryDecision(story, 'approve')}
                                    >
                                      <Check size={14} />
                                      {lang === 'hi'
                                        ? 'स्वीकृत करें (जीवंत अभिलेख में जोड़ें)'
                                        : 'Approve → Living Archive'}
                                    </button>
                                  )}
                                  {story.status !== 'rejected' && (
                                    <button
                                      type="button"
                                      className="btn-danger-outline"
                                      style={{ padding: '6px 13px', minHeight: 32, fontSize: '0.8rem' }}
                                      disabled={isBusy}
                                      onClick={() => void applyStoryDecision(story, 'reject')}
                                    >
                                      <XCircle size={14} />
                                      {lang === 'hi' ? 'अस्वीकार करें' : 'Reject'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Self-Service Delete Account */}
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop: '1px solid var(--line)',
                }}
              >
                {!showDeleteConfirm ? (
                  <button
                    type="button"
                    className="btn-danger-outline"
                    onClick={() => {
                      setShowDeleteConfirm(true);
                      setStatusMessage(null);
                    }}
                  >
                    <Trash2 size={15} />
                    {lang === 'hi' ? 'मेरा खाता हटाएँ' : 'Delete my account'}
                  </button>
                ) : (
                  <form
                    onSubmit={handleDeleteOwnAccount}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: 'var(--ev-unsupported-bg)',
                      border: '1px solid rgba(178, 58, 72, 0.32)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.92rem',
                        color: 'var(--ev-unsupported)',
                      }}
                    >
                      {lang === 'hi'
                        ? 'क्या आप वाकई अपना खाता स्थायी रूप से हटाना चाहते हैं?'
                        : 'Permanently delete your account?'}
                    </div>
                    <p className="muted-meta" style={{ margin: 0, fontSize: '0.82rem' }}>
                      {lang === 'hi'
                        ? 'यह क्रिया पूर्ववत नहीं की जा सकती। पुष्टि के लिए अपना वर्तमान पासवर्ड दर्ज करें।'
                        : 'This removes your profile and active sessions permanently. Enter your current password to confirm.'}
                    </p>
                    <label className="auth-field">
                      <PasswordInput
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder={lang === 'hi' ? 'वर्तमान पासवर्ड' : 'Current password'}
                        required
                      />
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="submit"
                        className="btn-danger-solid"
                        disabled={isDeletingAccount}
                      >
                        <Trash2 size={14} />
                        {isDeletingAccount
                          ? lang === 'hi'
                            ? 'हटाया जा रहा है...'
                            : 'Deleting...'
                          : lang === 'hi'
                          ? 'स्थायी रूप से हटाएँ'
                          : 'Confirm Delete Account'}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          setDeletePassword('');
                        }}
                      >
                        {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div>
              {/* Mode switcher tabs (Forgot password kept only at the bottom) */}
              {mode !== 'forgot' && (
                <div className="filter-chip-row" style={{ marginBottom: 20 }}>
                  <button
                    type="button"
                    className={`filter-chip ${mode === 'login' ? 'filter-chip--active' : ''}`}
                    onClick={() => {
                      clearSignupRedirectTimer();
                      resetSignupOtpState();
                      setMode('login');
                      setStatusMessage(null);
                    }}
                  >
                    {t.tabLogin}
                  </button>
                  <button
                    type="button"
                    className={`filter-chip ${mode === 'signup' ? 'filter-chip--active' : ''}`}
                    onClick={() => {
                      clearSignupRedirectTimer();
                      resetSignupOtpState();
                      setMode('signup');
                      setStatusMessage(null);
                    }}
                  >
                    {t.tabSignup}
                  </button>
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    marginBottom: 16,
                    fontSize: '0.88rem',
                    fontWeight: 500,
                    background:
                      statusMessage.type === 'success'
                        ? 'var(--ev-supported-bg)'
                        : 'var(--ev-unsupported-bg)',
                    color:
                      statusMessage.type === 'success'
                        ? 'var(--ev-supported)'
                        : 'var(--ev-unsupported)',
                    border:
                      statusMessage.type === 'success'
                        ? '1px solid rgba(46, 125, 91, 0.28)'
                        : '1px solid rgba(178, 58, 72, 0.28)',
                  }}
                >
                  {statusMessage.text}
                </div>
              )}

              {mode !== 'forgot' ? (
                <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 className="section-heading" style={{ fontSize: '1.6rem', marginBottom: 4 }}>
                    {mode === 'login' ? t.loginHeading : t.signupHeading}
                  </h2>

                  {mode === 'login' ? (
                    <>
                      <label className="auth-field">
                        <span>
                          {lang === 'hi' ? 'ईमेल पता या पूरा नाम' : 'Email address or full name'}
                        </span>
                        <input
                          type="text"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={
                            lang === 'hi'
                              ? 'you@example.com या एडमिन नाम'
                              : 'you@example.com or admin full name'
                          }
                          required
                        />
                      </label>

                      <label className="auth-field">
                        <span>{t.passwordLabel}</span>
                        <PasswordInput
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                      </label>
                    </>
                  ) : !signupVerificationToken ? (
                    <>
                      <p className="muted-meta" style={{ marginTop: 0, marginBottom: 4 }}>
                        {t.signupStepEmailSub}
                      </p>

                      <label className="auth-field">
                        <span>{t.emailLabel}</span>
                        <div className="auth-otp-row">
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (signupOtpDelivery) {
                                resetSignupOtpState();
                              }
                            }}
                            placeholder="you@example.com"
                            required
                          />
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={handleRequestSignupOtp}
                            disabled={isRequestingSignupOtp}
                            style={{ borderRadius: 10 }}
                          >
                            <RefreshCw size={14} />{' '}
                            {signupOtpDelivery ? t.regenerateOtpBtn : t.generateOtpBtn}
                          </button>
                        </div>
                      </label>

                      {signupOtpDelivery && (
                        <>
                          <div className="auth-otp-banner">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                              <div
                                style={{
                                  fontSize: '0.82rem',
                                  fontWeight: 700,
                                  color: 'var(--saffron)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <Mail size={14} />
                                <span>
                                  {t.otpDispatchedTitle} • {t.otpSentChannelEmail}{' '}
                                  <strong>{signupOtpDelivery.masked_destination}</strong>
                                </span>
                              </div>
                              <div className="muted-meta" style={{ fontSize: '0.78rem' }}>
                                {signupOtpDelivery.delivery_mode === 'console'
                                  ? t.otpConsoleHint
                                  : lang === 'hi'
                                  ? 'कृपया अपने ईमेल इनबॉक्स या स्पैम फ़ोल्डर में 6-अंकीय कोड देखें।'
                                  : 'Check your email inbox (or spam folder) for the 6-digit verification code.'}
                              </div>
                            </div>
                            <span className="ev-badge ev-badge--neutral" style={{ flexShrink: 0 }}>
                              <ShieldCheck size={13} /> {signupOtpSecondsLeft}s
                            </span>
                          </div>

                          <label className="auth-field">
                            <span>{t.enterOtpLabel}</span>
                            <div className="auth-otp-row">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={signupOtpInput}
                                onChange={(e) => setSignupOtpInput(e.target.value)}
                                placeholder="000000"
                                required
                              />
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={handleVerifySignupOtp}
                                disabled={isVerifyingSignupOtp}
                              >
                                {t.verifyEmailBtn}
                              </button>
                            </div>
                          </label>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <div
                        style={{
                          padding: '10px 14px',
                          borderRadius: 10,
                          background: 'var(--ev-supported-bg)',
                          border: '1px solid rgba(46, 125, 91, 0.28)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          fontSize: '0.88rem',
                          color: 'var(--ev-supported)',
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CheckCircle2 size={15} />
                          {t.emailVerifiedBadge}: {email.trim()}
                        </span>
                        <button
                          type="button"
                          className="teal-link"
                          onClick={() => {
                            resetSignupOtpState();
                            setStatusMessage(null);
                          }}
                          style={{ fontSize: '0.82rem' }}
                        >
                          {t.changeEmailBtn}
                        </button>
                      </div>

                      <label className="auth-field">
                        <span>{t.nameLabel}</span>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t.namePlaceholder}
                          required
                        />
                      </label>

                      <label className="auth-field">
                        <span>{t.passwordLabel}</span>
                        <PasswordInput
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                      </label>

                      <label className="auth-field">
                        <span>{t.confirmPasswordLabel}</span>
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                      </label>
                    </>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginTop: 4,
                    }}
                  >
                    {mode === 'login' ? (
                      <button
                        type="button"
                        className="teal-link"
                        onClick={() => {
                          setResetContact(email.includes('@') ? email.trim() : '');
                          resetOtpState();
                          setMode('forgot');
                          setStatusMessage(null);
                        }}
                      >
                        <KeyRound size={14} /> {t.forgotLink}
                      </button>
                    ) : (
                      <span className="muted-meta" style={{ fontSize: '0.88rem' }}>
                        {t.alreadyAccountPrompt}{' '}
                        <button
                          type="button"
                          className="teal-link"
                          onClick={() => {
                            resetSignupOtpState();
                            setMode('login');
                            setStatusMessage(null);
                          }}
                        >
                          {t.alreadyAccountLoginLink}
                        </button>
                      </span>
                    )}

                    {(mode === 'login' || signupVerificationToken) && (
                      <button type="submit" className="btn-primary" disabled={isSubmitting}>
                        {mode === 'login' ? t.loginBtn : t.signupBtn}
                      </button>
                    )}
                  </div>

                  {(mode === 'login' || (mode === 'signup' && !signupVerificationToken)) && (
                    <div className="google-auth-section">
                      <div className="auth-or-divider" aria-hidden="true">
                        <span>{lang === 'hi' ? 'या' : 'or'}</span>
                      </div>
                      <button
                        type="button"
                        className="google-auth-btn"
                        onClick={() => void handleGoogleContinue()}
                        disabled={isSubmitting || isGooglePending}
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          style={{ flexShrink: 0 }}
                        >
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          />
                        </svg>
                        <span>
                          {isGooglePending
                            ? lang === 'hi'
                              ? 'Google से जुड़ रहा है...'
                              : 'Connecting to Google...'
                            : lang === 'hi'
                            ? 'Google के साथ जारी रखें'
                            : 'Continue with Google'}
                        </span>
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 className="section-heading" style={{ fontSize: '1.55rem', marginBottom: 2 }}>
                    {t.forgotHeading}
                  </h2>
                  <p className="muted-meta" style={{ marginTop: 0 }}>
                    {t.forgotSub}
                  </p>

                  <label className="auth-field">
                    <span>{t.emailOrPhoneLabel}</span>
                    <div className="auth-otp-row">
                      <input
                        type="email"
                        value={resetContact}
                        onChange={(e) => {
                          setResetContact(e.target.value);
                          if (otpDelivery) {
                            setOtpDelivery(null);
                            setOtpSecondsLeft(0);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleGenerateOtp}
                        disabled={isRequestingOtp}
                        style={{ borderRadius: 10 }}
                      >
                        <RefreshCw size={14} />{' '}
                        {otpDelivery && resetContact.trim() ? t.regenerateOtpBtn : t.generateOtpBtn}
                      </button>
                    </div>
                  </label>

                  {otpDelivery && resetContact.trim() && (
                    <div className="auth-otp-banner">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: 'var(--saffron)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Mail size={14} />
                          <span>
                            {t.otpDispatchedTitle} • {t.otpSentChannelEmail}{' '}
                            <strong>{otpDelivery.masked_destination}</strong>
                          </span>
                        </div>
                        <div className="muted-meta" style={{ fontSize: '0.78rem' }}>
                          {otpDelivery.delivery_mode === 'console'
                            ? t.otpConsoleHint
                            : lang === 'hi'
                            ? 'कृपया अपने ईमेल इनबॉक्स या स्पैम फ़ोल्डर में 6-अंकीय कोड देखें।'
                            : 'Check your email inbox (or spam folder) for the 6-digit verification code.'}
                        </div>
                      </div>
                      <span className="ev-badge ev-badge--neutral" style={{ flexShrink: 0 }}>
                        <ShieldCheck size={13} /> {otpSecondsLeft}s
                      </span>
                    </div>
                  )}

                  <label className="auth-field">
                    <span>{t.enterOtpLabel}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                    />
                  </label>

                  <div className="two-col-grid">
                    <label className="auth-field">
                      <span>{t.newPasswordLabel}</span>
                      <PasswordInput
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </label>

                    <label className="auth-field">
                      <span>{t.confirmPasswordLabel}</span>
                      <input
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <button
                      type="button"
                      className="teal-link"
                      onClick={() => {
                        resetOtpState();
                        setMode('login');
                        setStatusMessage(null);
                      }}
                    >
                      {t.backToLogin}
                    </button>
                    <button type="submit" className="btn-primary" disabled={isSubmitting}>
                      <CheckCircle2 size={15} /> {t.verifyResetBtn}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
