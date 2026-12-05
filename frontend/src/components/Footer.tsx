import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';
import { PageId } from './Navbar';

interface FooterProps {
  onNavigate: (page: PageId) => void;
  onOpenCollection?: (collectionId: string) => void;
  showDirectory?: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onOpenCollection,
  showDirectory = false,
}) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const d = t.footerDirectory;

  const openText = (id: string) => {
    if (onOpenCollection) {
      onOpenCollection(id);
    } else {
      onNavigate('texts');
    }
  };

  return (
    <footer className={`site-footer ${lang === 'hi' ? 'devanagari-text' : ''}`}>
      {/* 5-Column Directory Section (Home page only) */}
      {showDirectory && (
        <div className="footer-directory-band">
        <div className="footer-directory-grid">
          {/* Column 1: Identity & Devanagari colophon */}
          <div className="footer-dir-col">
            <p className="footer-dir-meta">{d.col1Title}</p>
            <p className="footer-dir-meta" style={{ marginBottom: 16 }}>
              {d.col1Sub}
            </p>
            <ul className="footer-dir-list devanagari-text">
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('traditions')}
                >
                  {d.col1Dev1}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('texts')}
                >
                  {d.col1Dev2}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('traditions')}
                >
                  {d.col1Dev3}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: About Archive */}
          <div className="footer-dir-col">
            <h3 className="footer-dir-heading">{d.col2Heading}</h3>
            <ul className="footer-dir-list">
              <li>
                <button type="button" className="footer-dir-link" onClick={() => onNavigate('home')}>
                  {d.col2Mission}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('traditions')}
                >
                  {d.col2Methodology}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('traditions')}
                >
                  {d.col2LivingStories}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('traditions')}
                >
                  {d.col2Traditions}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Explore Texts */}
          <div className="footer-dir-col">
            <h3 className="footer-dir-heading">{d.col3Heading}</h3>
            <ul className="footer-dir-list">
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => openText('bhagavad-gita')}
                >
                  {d.col3Gita}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => openText('valmiki-ramayana')}
                >
                  {d.col3Ramayana}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => openText('upanishads')}
                >
                  {d.col3Upanishads}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => openText('rigveda')}
                >
                  {d.col3Vedas}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Community & Guide + Reader Access */}
          <div className="footer-dir-col">
            <h3 className="footer-dir-heading">{d.col4Heading}</h3>
            <ul className="footer-dir-list" style={{ marginBottom: 16 }}>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('ask-guide')}
                >
                  {d.col4Guide}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('todays-debate')}
                >
                  {d.col4Debate}
                </button>
              </li>
            </ul>

            <h3 className="footer-dir-heading">{d.col4SubHeading}</h3>
            <ul className="footer-dir-list">
              <li>
                <button type="button" className="footer-dir-link" onClick={() => onNavigate('auth')}>
                  {d.col4Login}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('search')}
                >
                  {d.col4Search}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 5: Standards & Sources + Verification Seal */}
          <div className="footer-dir-col">
            <h3 className="footer-dir-heading">{d.col5Heading}</h3>
            <ul className="footer-dir-list" style={{ marginBottom: 16 }}>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('traditions')}
                >
                  {d.col5EvidencePolicy}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onNavigate('texts')}
                >
                  {d.col5Translation}
                </button>
              </li>
              <li>
                <span className="footer-dir-meta">{d.col5LicenseNote}</span>
              </li>
            </ul>

            <div className="footer-seal-badge">
              <ShieldCheck size={17} color="#1D6E68" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--plum)' }}>
                  {d.col5BadgeTitle}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  {d.col5BadgeSub}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Bottom Copyright / Brand Strip */}
      <div className="footer-inner">
        <div className="footer-brand">
          <span className={`footer-brand-name ${lang === 'hi' ? 'devanagari-text' : ''}`}>
            {t.brandName}
          </span>
          <span>• {t.footerTagline}</span>
        </div>

        <div className="footer-links">
          <button type="button" className="footer-link-btn" onClick={() => onNavigate('traditions')}>
            {t.nav.traditions}
          </button>
          <button type="button" className="footer-link-btn" onClick={() => onNavigate('texts')}>
            {t.nav.texts}
          </button>
          <button type="button" className="footer-link-btn" onClick={() => onNavigate('ask-guide')}>
            {t.nav.askGuide}
          </button>
          <button
            type="button"
            className="footer-link-btn"
            onClick={() => onNavigate('todays-debate')}
          >
            {t.nav.todaysDebate}
          </button>
          <span style={{ opacity: 0.72 }}>{t.footerSourceNote}</span>
        </div>
      </div>
    </footer>
  );
};
