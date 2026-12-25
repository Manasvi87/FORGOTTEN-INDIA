import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Globe2, LogIn, LogOut, Menu, Search, User, X } from 'lucide-react';
import { UserNotificationDto, authApi } from '../api/client';
import { useAuth } from '../i18n/AuthContext';
import { TRANSLATOR_LANGUAGES, useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';
import { EclipseLanguageToggle } from './EclipseLanguageToggle';
import { LotusLogo } from './LotusLogo';
import { SpiritualAvatar } from './SpiritualAvatar';

export type PageId =
  | 'home'
  | 'traditions'
  | 'texts'
  | 'ask-guide'
  | 'todays-debate'
  | 'search'
  | 'auth';

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const { lang, setLang, translateLang, setTranslateLang } = useSiteLanguage();
  const { user, token, logout } = useAuth();
  const t = UI_STRINGS[lang];

  const fetchNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await authApi.getNotifications(token);
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
    } catch {
      // Ignore transient network errors
    }
  }, [token]);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications, activePage]);

  useEffect(() => {
    const onRefresh = () => {
      void fetchNotifications();
    };
    window.addEventListener('fi-notifications-refresh', onRefresh);
    return () => window.removeEventListener('fi-notifications-refresh', onRefresh);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  const navItems: { id: Exclude<PageId, 'home' | 'search' | 'auth'>; label: string }[] = [
    { id: 'traditions', label: t.nav.traditions },
    { id: 'texts', label: t.nav.texts },
    { id: 'ask-guide', label: t.nav.askGuide },
    { id: 'todays-debate', label: t.nav.todaysDebate },
  ];

  const handleNavClick = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
    setMobileOpen(false);
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <button
          type="button"
          className="brand-button"
          onClick={() => handleNavClick('home')}
          aria-label="Forgotten India Home"
        >
          <LotusLogo className="brand-lotus" />
          <span className={`brand-wordmark notranslate ${lang === 'hi' ? 'devanagari-text' : ''}`} translate="no">
            {t.brandName}
          </span>
        </button>

        <nav className="primary-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`nav-link ${activePage === item.id ? 'nav-link--active' : ''} ${
                lang === 'hi' ? 'devanagari-text' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <form className="search-pill" onSubmit={handleFormSubmit} role="search">
            <Search size={15} strokeWidth={2} className="search-pill-icon" aria-hidden="true" />
            <input
              type="search"
              className="search-pill-input"
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholderLong}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </form>

          {/* Top-right site translator dropdown (English, curated Hindi, and regional/world languages) */}
          <label
            className="site-lang-picker notranslate"
            translate="no"
            title={lang === 'hi' ? 'वेबसाइट की भाषा चुनें' : 'Select language'}
          >
            <Globe2 size={14} aria-hidden="true" style={{ flexShrink: 0, color: '#E8CFA0' }} />
            <select
              className="site-lang-select"
              aria-label="Select Language"
              value={translateLang}
              onChange={(e) => setTranslateLang(e.target.value)}
            >
              <option value="en">Select Language</option>
              {TRANSLATOR_LANGUAGES.filter((opt) => opt.code !== 'en').map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>
          </label>

          {/* Top-right site language toggle (English / Hindi Eclipse switch) */}
          <EclipseLanguageToggle lang={lang} onChange={setLang} />

          {user && token && (
            <div className="notif-wrap" ref={notifWrapRef}>
              <button
                type="button"
                className="notif-bell-btn"
                aria-label={lang === 'hi' ? 'सूचनाएँ' : 'Notifications'}
                aria-expanded={notifOpen}
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) {
                    void fetchNotifications();
                  }
                }}
              >
                <Bell size={15} />
                {unreadCount > 0 && (
                  <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="notif-popover"
                  role="dialog"
                  aria-label={lang === 'hi' ? 'सूचनाएँ' : 'Notifications'}
                >
                  <div className="notif-popover-header">
                    <strong style={{ fontSize: '0.88rem', color: 'var(--plum)' }}>
                      {lang === 'hi' ? 'सूचनाएँ' : 'Notifications'}
                      {unreadCount > 0 ? ` (${unreadCount})` : ''}
                    </strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="teal-link"
                        style={{ fontSize: '0.78rem' }}
                        onClick={async () => {
                          try {
                            const res = await authApi.markNotificationRead(token);
                            setUnreadCount(res.unread_count);
                            setNotifications((prev) =>
                              prev.map((item) => ({ ...item, is_read: true }))
                            );
                          } catch {
                            // ignore
                          }
                        }}
                      >
                        <CheckCheck size={13} />
                        {lang === 'hi' ? 'सभी पढ़ा मानें' : 'Mark all read'}
                      </button>
                    )}
                  </div>

                  <div className="notif-popover-list">
                    {notifications.length === 0 ? (
                      <div
                        className="muted-meta"
                        style={{ padding: '18px 14px', fontSize: '0.84rem', textAlign: 'center' }}
                      >
                        {lang === 'hi'
                          ? 'अभी कोई सूचना नहीं है। नई सामग्री जुड़ने पर यहाँ दिखाई देगी।'
                          : 'No notifications yet. Updates appear here when new content is added.'}
                      </div>
                    ) : (
                      notifications.map((item) => {
                        const titleText = lang === 'hi' && item.title_hi ? item.title_hi : item.title;
                        const msgText =
                          lang === 'hi' && item.message_hi ? item.message_hi : item.message;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`notif-item-btn ${
                              !item.is_read ? 'notif-item-btn--unread' : ''
                            }`}
                            onClick={async () => {
                              setNotifOpen(false);
                              if (!item.is_read) {
                                try {
                                  const res = await authApi.markNotificationRead(token, item.id);
                                  setUnreadCount(res.unread_count);
                                  setNotifications((prev) =>
                                    prev.map((n) =>
                                      n.id === item.id ? { ...n, is_read: true } : n
                                    )
                                  );
                                } catch {
                                  // ignore
                                }
                              }
                              handleNavClick(item.target_page || 'home');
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
                              <span
                                style={{
                                  fontWeight: 700,
                                  fontSize: '0.84rem',
                                  color: 'var(--plum)',
                                }}
                              >
                                {titleText}
                              </span>
                              {!item.is_read && (
                                <span
                                  style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: '50%',
                                    background: 'var(--saffron)',
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                            </div>
                            <span style={{ fontSize: '0.8rem', color: 'var(--muted)', lineHeight: 1.4 }}>
                              {msgText}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="header-auth-group">
              <button
                type="button"
                className="header-auth-btn"
                onClick={() => handleNavClick('auth')}
                title={user.email || user.name}
              >
                {user.avatarId ? (
                  <SpiritualAvatar avatarId={user.avatarId} fallbackName={user.name} size={20} />
                ) : (
                  <User size={14} />
                )}
                <span className="header-auth-name">{user.name.split(' ')[0]}</span>
              </button>
              <button
                type="button"
                className="header-auth-btn header-auth-btn--logout"
                onClick={() => {
                  void logout();
                  handleNavClick('auth');
                }}
                aria-label={t.nav.logout}
                title={t.nav.logout}
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={`header-auth-btn ${activePage === 'auth' ? 'header-auth-btn--active' : ''}`}
              onClick={() => handleNavClick('auth')}
            >
              <LogIn size={14} />
              <span>{t.nav.login}</span>
            </button>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${mobileOpen ? 'mobile-drawer--open' : ''}`}>
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavClick(item.id)}
            className={`nav-link ${activePage === item.id ? 'nav-link--active' : ''} ${
              lang === 'hi' ? 'devanagari-text' : ''
            }`}
            style={{ textAlign: 'left', width: 'fit-content' }}
          >
            {item.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => handleNavClick('auth')}
          className={`nav-link ${activePage === 'auth' ? 'nav-link--active' : ''}`}
          style={{ textAlign: 'left', width: 'fit-content' }}
        >
          {user ? `${user.name} (${t.nav.logout})` : t.nav.login}
        </button>

        <label
          className="site-lang-picker site-lang-picker--mobile notranslate"
          translate="no"
        >
          <Globe2 size={15} aria-hidden="true" style={{ flexShrink: 0, color: '#E8CFA0' }} />
          <select
            className="site-lang-select"
            aria-label="Select Language"
            value={translateLang}
            onChange={(e) => {
              setTranslateLang(e.target.value);
              setMobileOpen(false);
            }}
          >
            <option value="en">Select Language (English)</option>
            {TRANSLATOR_LANGUAGES.filter((opt) => opt.code !== 'en').map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </label>

        <form className="search-pill" onSubmit={handleFormSubmit} role="search">
          <Search size={15} strokeWidth={2} className="search-pill-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-pill-input"
            placeholder={t.searchPlaceholderLong}
            aria-label={t.searchPlaceholderLong}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </form>
      </div>
    </header>
  );
};
