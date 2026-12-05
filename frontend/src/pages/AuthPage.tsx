import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ApiError, OtpRequestResponse } from '../api/client';
import { useAuth } from '../i18n/AuthContext';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPageProps {
  onBackHome: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onBackHome }) => {
  const {
    user,
    login,
    requestSignupOtp,
    verifySignupOtp,
    register,
    logout,
    requestOtp,
    verifyOtpReset,
  } = useAuth();
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang].auth;

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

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
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.errFillFields,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetOtpState = () => {
    setOtpDelivery(null);
    setOtpSecondsLeft(0);
    setOtpInput('');
    setNewPassword('');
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

    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      await verifyOtpReset(resetContact, otpInput, newPassword);
      setStatusMessage({ type: 'success', text: t.msgPasswordReset });
      setOtpDelivery(null);
      setOtpSecondsLeft(0);
      setOtpInput('');
      setNewPassword('');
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div className="way-icon-wrap">
                  <UserCheck size={20} />
                </div>
                <div>
                  <span className="ev-badge ev-badge--supported">{t.signedInBadge}</span>
                  <h2 className="section-heading" style={{ fontSize: '1.55rem', marginTop: 4, marginBottom: 0 }}>
                    {user.name}
                  </h2>
                </div>
              </div>

              <p className="muted-meta" style={{ marginBottom: 18 }}>
                {[user.email, user.phone].filter(Boolean).join(' • ')}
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
                        <span>{t.emailLabel}</span>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          required
                        />
                      </label>

                      <label className="auth-field">
                        <span>{t.passwordLabel}</span>
                        <input
                          type="password"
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
                        <div style={{ display: 'flex', gap: 8 }}>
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
                            style={{ flex: 1 }}
                            required
                          />
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={handleRequestSignupOtp}
                            disabled={isRequestingSignupOtp}
                            style={{ whiteSpace: 'nowrap', borderRadius: 10 }}
                          >
                            <RefreshCw size={14} />{' '}
                            {signupOtpDelivery ? t.regenerateOtpBtn : t.generateOtpBtn}
                          </button>
                        </div>
                      </label>

                      {signupOtpDelivery && (
                        <>
                          <div
                            style={{
                              padding: '12px 14px',
                              borderRadius: 10,
                              background: 'var(--saffron-soft)',
                              border: '1px solid rgba(212, 107, 30, 0.35)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                            }}
                          >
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
                            <div style={{ display: 'flex', gap: 8 }}>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={signupOtpInput}
                                onChange={(e) => setSignupOtpInput(e.target.value)}
                                placeholder="000000"
                                style={{ flex: 1 }}
                                required
                              />
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={handleVerifySignupOtp}
                                disabled={isVerifyingSignupOtp}
                                style={{ whiteSpace: 'nowrap' }}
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
                        <input
                          type="password"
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
                    <div style={{ display: 'flex', gap: 8 }}>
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
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleGenerateOtp}
                        disabled={isRequestingOtp}
                        style={{ whiteSpace: 'nowrap', borderRadius: 10 }}
                      >
                        <RefreshCw size={14} />{' '}
                        {otpDelivery && resetContact.trim() ? t.regenerateOtpBtn : t.generateOtpBtn}
                      </button>
                    </div>
                  </label>

                  {otpDelivery && resetContact.trim() && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 10,
                        background: 'var(--saffron-soft)',
                        border: '1px solid rgba(212, 107, 30, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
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

                  <label className="auth-field">
                    <span>{t.newPasswordLabel}</span>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </label>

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
