import React from 'react';
import { Globe2 } from 'lucide-react';
import { TRANSLATOR_LANGUAGES, useSiteLanguage } from '../i18n/LanguageContext';

export const SiteLanguageBar: React.FC = () => {
  const { lang, translateLang, setTranslateLang } = useSiteLanguage();

  return (
    <div
      className="translator-subbar notranslate"
      translate="no"
      role="region"
      aria-label={lang === 'hi' ? 'वेबसाइट भाषा चयन' : 'Website language translator'}
    >
      <div className="translator-subbar-inner">
        <span className="translator-subbar-note">
          {lang === 'hi'
            ? '17 भाषाओं में पढ़ें — संस्कृत श्लोक मूल देवनागरी में ही रहेंगे'
            : 'Read across 17 languages — Sanskrit verses stay in original Devanagari'}
        </span>

        <label className="site-lang-picker site-lang-picker--subbar">
          <Globe2 size={14} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--plum)' }} />
          <span className="site-lang-label">
            {lang === 'hi' ? 'भाषा:' : 'Translate:'}
          </span>
          <select
            className="site-lang-select site-lang-select--subbar"
            aria-label="Select Language"
            value={translateLang}
            onChange={(e) => setTranslateLang(e.target.value)}
          >
            <option value="en">Select Language (English)</option>
            {TRANSLATOR_LANGUAGES.filter((opt) => opt.code !== 'en').map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
};
