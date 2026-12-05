import React, { useState } from 'react';
import { LogIn, LogOut, Menu, Search, User, X } from 'lucide-react';
import { useAuth } from '../i18n/AuthContext';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';
import { LotusLogo } from './LotusLogo';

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
  const { lang, setLang } = useSiteLanguage();
  const { user, logout } = useAuth();
  const t = UI_STRINGS[lang];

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
          <span className={`brand-wordmark ${lang === 'hi' ? 'devanagari-text' : ''}`}>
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

          {/* Top-right site language toggle (English / Hindi) */}
          <div className="lang-toggle" role="group" aria-label="Site language">
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`lang-toggle-btn ${lang === 'en' ? 'lang-toggle-btn--active' : ''}`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`lang-toggle-btn devanagari-text ${
                lang === 'hi' ? 'lang-toggle-btn--active' : ''
              }`}
            >
              हिन्दी
            </button>
          </div>

          {user ? (
            <div className="header-auth-group">
              <button
                type="button"
                className="header-auth-btn"
                onClick={() => handleNavClick('auth')}
                title={user.email}
              >
                <User size={14} />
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
