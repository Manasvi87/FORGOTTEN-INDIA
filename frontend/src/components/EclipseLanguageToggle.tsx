import React, { useEffect, useRef } from 'react';
import { SiteLanguage } from '../i18n/LanguageContext';
import { registerEclipseToggle } from './eclipseToggle';

registerEclipseToggle();

interface EclipseLanguageToggleProps {
  lang: SiteLanguage;
  onChange: (nextLang: SiteLanguage) => void;
}

/**
 * Compact English <-> Hindi Eclipse toggle (`EN` and `HI` rendered directly inside the switch).
 * Unchecked = EN (golden Surya sun visible), Checked = HI (lunar eclipse totality).
 */
export const EclipseLanguageToggle: React.FC<EclipseLanguageToggleProps> = ({ lang, onChange }) => {
  const eclipseRef = useRef<HTMLElement & { checked: boolean }>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const el = eclipseRef.current;
    if (!el) return;

    const handleEclipseChange = (event: Event) => {
      const custom = event as CustomEvent<{ checked?: boolean }>;
      const nextChecked = Boolean(custom.detail?.checked);
      onChangeRef.current(nextChecked ? 'hi' : 'en');
    };

    el.addEventListener('change', handleEclipseChange);
    return () => {
      el.removeEventListener('change', handleEclipseChange);
    };
  }, []);

  useEffect(() => {
    const el = eclipseRef.current;
    if (!el) return;
    const shouldCheck = lang === 'hi';
    if (el.checked !== shouldCheck) {
      el.checked = shouldCheck;
    }
  }, [lang]);

  return (
    <div className="lang-toggle lang-toggle--eclipse">
      {React.createElement('tg-eclipse', {
        ref: eclipseRef,
        checked: lang === 'hi' ? true : undefined,
        className: 'eclipse-switch-host',
        fill: '1.22',
        'aria-label':
          lang === 'hi' ? 'Switch site language to English' : 'Switch site language to Hindi',
      })}
    </div>
  );
};
