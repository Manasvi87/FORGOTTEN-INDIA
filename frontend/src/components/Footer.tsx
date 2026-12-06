import React, { useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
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
  const [openSection, setOpenSection] = useState<string | null>(null);
  const t = UI_STRINGS[lang];
  const d = t.footerDirectory;

  const openText = (id: string) => {
    if (onOpenCollection) {
      onOpenCollection(id);
    } else {
      onNavigate('texts');
    }
  };

  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  return (
    <footer className={`site-footer ${lang === 'hi' ? 'devanagari-text' : ''}`}>
      {/* Directory Section (Home page only) */}
      {showDirectory && (
        <div className="footer-directory-band">
          <div className="footer-directory-grid">
            {/* Column 1: Identity & Devanagari quick links */}
            <div className="footer-dir-col footer-dir-col--brand">
              <p className="footer-dir-meta">{d.col1Title}</p>
              <p className="footer-dir-meta footer-dir-sub">{d.col1Sub}</p>
              <ul className="footer-dir-list footer-dir-devlist devanagari-text">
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
            <div
              className={`footer-dir-col footer-dir-accordion ${
                openSection === 'about' ? 'footer-dir-accordion--open' : ''
              }`}
            >
              <h3 className="footer-dir-heading footer-dir-heading--desktop">{d.col2Heading}</h3>
              <button
                type="button"
                className="footer-dir-accordion-trigger"
                aria-expanded={openSection === 'about'}
                onClick={() => toggleSection('about')}
              >
                <span>{d.col2Heading}</span>
                <ChevronDown size={16} className="footer-dir-chevron" />
              </button>
              <ul className="footer-dir-list footer-dir-collapsible">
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
            <div
              className={`footer-dir-col footer-dir-accordion ${
                openSection === 'texts' ? 'footer-dir-accordion--open' : ''
              }`}
            >
              <h3 className="footer-dir-heading footer-dir-heading--desktop">{d.col3Heading}</h3>
              <button
                type="button"
                className="footer-dir-accordion-trigger"
                aria-expanded={openSection === 'texts'}
                onClick={() => toggleSection('texts')}
              >
                <span>{d.col3Heading}</span>
                <ChevronDown size={16} className="footer-dir-chevron" />
              </button>
              <ul className="footer-dir-list footer-dir-collapsible">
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
            <div
              className={`footer-dir-col footer-dir-accordion ${
                openSection === 'community' ? 'footer-dir-accordion--open' : ''
              }`}
            >
              <h3 className="footer-dir-heading footer-dir-heading--desktop">{d.col4Heading}</h3>
              <button
                type="button"
                className="footer-dir-accordion-trigger"
                aria-expanded={openSection === 'community'}
                onClick={() => toggleSection('community')}
              >
                <span>{d.col4Heading}</span>
                <ChevronDown size={16} className="footer-dir-chevron" />
              </button>
              <div className="footer-dir-collapsible">
                <ul className="footer-dir-list" style={{ marginBottom: 14 }}>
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
            </div>

            {/* Column 5: Standards & Geeta Press Attribution */}
            <div
              className={`footer-dir-col footer-dir-accordion ${
                openSection === 'sources' ? 'footer-dir-accordion--open' : ''
              }`}
            >
              <h3 className="footer-dir-heading footer-dir-heading--desktop">{d.col5Heading}</h3>
              <button
                type="button"
                className="footer-dir-accordion-trigger"
                aria-expanded={openSection === 'sources'}
                onClick={() => toggleSection('sources')}
              >
                <span>{d.col5Heading}</span>
                <ChevronDown size={16} className="footer-dir-chevron" />
              </button>
              <div className="footer-dir-collapsible">
                <ul className="footer-dir-list" style={{ marginBottom: 14 }}>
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
                    <span className="footer-dir-meta" style={{ fontWeight: 600, color: 'var(--plum)' }}>
                      {d.col5GeetaPressNote}
                    </span>
                  </li>
                  <li>
                    <span className="footer-dir-meta">{d.col5LicenseNote}</span>
                  </li>
                </ul>
              </div>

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
          <span className="footer-brand-sep">•</span>
          <span className="footer-tagline-text">{t.footerTagline}</span>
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
        </div>

        <div className="footer-source-strip">{t.footerSourceNote}</div>
      </div>
    </footer>
  );
};
