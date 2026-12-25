import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type SiteLanguage = 'en' | 'hi';

export interface TranslatorLanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

export const TRANSLATOR_LANGUAGES: TranslatorLanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi (Curated)', nativeLabel: 'हिन्दी (Hindi)' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ் (Tamil)' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు (Telugu)' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা (Bengali)' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी (Marathi)' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી (Gujarati)' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം (Malayalam)' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'or', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ (Odia)' },
  { code: 'as', label: 'Assamese', nativeLabel: 'অসমীয়া (Assamese)' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو (Urdu)' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語' },
];

interface LanguageContextValue {
  lang: SiteLanguage;
  setLang: (lang: SiteLanguage) => void;
  toggleLang: () => void;
  translateLang: string;
  setTranslateLang: (code: string) => void;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_KEY = 'forgotten-india-site-lang';
const TRANSLATOR_STORAGE_KEY = 'forgotten-india-translator-lang';
const GOOGLE_TRANSLATE_SCRIPT_ID = 'fi-google-translate-script';
const GOOGLE_TRANSLATE_HOST_ID = 'google_translate_element';

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: new (
          options: {
            pageLanguage: string;
            includedLanguages?: string;
            autoDisplay?: boolean;
          },
          elementId: string
        ) => unknown;
      };
    };
    googleTranslateElementInit?: () => void;
  }
}

function clearGoogTransCookies(): void {
  const host = window.location.hostname;
  const hostParts = host.split('.');
  const domains = new Set<string>(['', host, `.${host}`]);
  if (hostParts.length >= 2) {
    const rootDomain = hostParts.slice(-2).join('.');
    domains.add(rootDomain);
    domains.add(`.${rootDomain}`);
  }
  for (const domain of domains) {
    const domainPart = domain ? `; domain=${domain}` : '';
    document.cookie = `googtrans=; path=/${domainPart}; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
}

function setGoogTransCookie(targetCode: string): void {
  clearGoogTransCookies();
  const value = `/en/${targetCode}`;
  document.cookie = `googtrans=${value}; path=/`;
  const host = window.location.hostname;
  if (host && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    document.cookie = `googtrans=${value}; path=/; domain=.${host}`;
  }
}

function ensureGoogleTranslateHost(): void {
  if (document.getElementById(GOOGLE_TRANSLATE_HOST_ID)) return;
  const div = document.createElement('div');
  div.id = GOOGLE_TRANSLATE_HOST_ID;
  div.setAttribute('aria-hidden', 'true');
  div.className = 'notranslate';
  div.setAttribute('translate', 'no');
  div.style.position = 'fixed';
  div.style.left = '-9999px';
  div.style.top = '0';
  div.style.width = '1px';
  div.style.height = '1px';
  div.style.overflow = 'hidden';
  div.style.pointerEvents = 'none';
  document.body.appendChild(div);
}

function applyGoogleTranslateCombo(targetCode: string, attempts = 0): void {
  const combo = document.querySelector<HTMLSelectElement>('.goog-te-combo');
  if (combo) {
    if (combo.value !== targetCode) {
      combo.value = targetCode;
      combo.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (attempts < 28) {
    window.setTimeout(() => applyGoogleTranslateCombo(targetCode, attempts + 1), 150);
  }
}

function loadGoogleTranslate(targetCode: string): void {
  ensureGoogleTranslateHost();
  const included = TRANSLATOR_LANGUAGES.map((item) => item.code).join(',');

  window.googleTranslateElementInit = () => {
    if (!window.google?.translate?.TranslateElement) return;
    const host = document.getElementById(GOOGLE_TRANSLATE_HOST_ID);
    if (host && host.childElementCount === 0) {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: 'en',
          includedLanguages: included,
          autoDisplay: false,
        },
        GOOGLE_TRANSLATE_HOST_ID
      );
    }
    if (targetCode !== 'en' && targetCode !== 'hi') {
      applyGoogleTranslateCombo(targetCode);
    }
  };

  if (window.google?.translate?.TranslateElement) {
    window.googleTranslateElementInit();
    return;
  }

  if (!document.getElementById(GOOGLE_TRANSLATE_SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = GOOGLE_TRANSLATE_SCRIPT_ID;
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.async = true;
    document.head.appendChild(script);
  } else {
    applyGoogleTranslateCombo(targetCode);
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [translateLang, setTranslateLangState] = useState<string>(() => {
    try {
      const savedTranslator = window.localStorage.getItem(TRANSLATOR_STORAGE_KEY);
      if (savedTranslator && TRANSLATOR_LANGUAGES.some((item) => item.code === savedTranslator)) {
        return savedTranslator;
      }
      const savedSite = window.localStorage.getItem(STORAGE_KEY);
      return savedSite === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [lang, setLangState] = useState<SiteLanguage>(() => {
    try {
      const savedTranslator = window.localStorage.getItem(TRANSLATOR_STORAGE_KEY);
      if (savedTranslator === 'hi') return 'hi';
      if (savedTranslator && savedTranslator !== 'en') return 'en';
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang =
      translateLang !== 'en' ? translateLang : lang === 'hi' ? 'hi' : 'en';
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
      window.localStorage.setItem(TRANSLATOR_STORAGE_KEY, translateLang);
    } catch {
      // ignore storage restrictions
    }
  }, [lang, translateLang]);

  useEffect(() => {
    if (translateLang !== 'en' && translateLang !== 'hi') {
      setGoogTransCookie(translateLang);
      loadGoogleTranslate(translateLang);
    } else {
      clearGoogTransCookies();
    }
  }, []);

  const setTranslateLang = useCallback((rawCode: string) => {
    const code = TRANSLATOR_LANGUAGES.some((item) => item.code === rawCode) ? rawCode : 'en';
    const wasMachineTranslated =
      document.documentElement.classList.contains('translated-ltr') ||
      document.documentElement.classList.contains('translated-rtl');

    setTranslateLangState(code);
    try {
      window.localStorage.setItem(TRANSLATOR_STORAGE_KEY, code);
    } catch {
      // ignore storage restrictions
    }

    if (code === 'en' || code === 'hi') {
      clearGoogTransCookies();
      setLangState(code);
      try {
        window.localStorage.setItem(STORAGE_KEY, code);
      } catch {
        // ignore storage restrictions
      }
      if (wasMachineTranslated) {
        // Reload cleanly when leaving Google Translate so React keeps pristine DOM nodes.
        window.location.reload();
      }
      return;
    }

    setLangState('en');
    try {
      window.localStorage.setItem(STORAGE_KEY, 'en');
    } catch {
      // ignore storage restrictions
    }
    setGoogTransCookie(code);
    loadGoogleTranslate(code);
  }, []);

  const setLang = useCallback(
    (next: SiteLanguage) => {
      setTranslateLang(next);
    },
    [setTranslateLang]
  );

  const toggleLang = useCallback(() => {
    setTranslateLang(lang === 'en' ? 'hi' : 'en');
  }, [lang, setTranslateLang]);

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, toggleLang, translateLang, setTranslateLang }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useSiteLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useSiteLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
