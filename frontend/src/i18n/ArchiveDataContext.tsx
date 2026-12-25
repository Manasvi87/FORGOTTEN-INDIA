import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { DidYouKnowFactDto, RegionalTraditionDto, archiveApi } from '../api/client';
import { ShlokaOfDay } from '../data/guideAndDebates';
import { TextCollection } from '../data/texts';
import { TraditionEntry } from '../data/traditions';
import { SiteLanguage, useSiteLanguage } from './LanguageContext';

export type ArchiveFetchStatus = 'idle' | 'loading' | 'ready' | 'error';

interface ArchiveLangSlice {
  texts: TextCollection[] | null;
  textsStatus: ArchiveFetchStatus;
  traditions: TraditionEntry[] | null;
  traditionsStatus: ArchiveFetchStatus;
  regionalTraditions: RegionalTraditionDto[] | null;
  regionalStatus: ArchiveFetchStatus;
  didYouKnow: DidYouKnowFactDto[] | null;
  didYouKnowStatus: ArchiveFetchStatus;
  shlokas: ShlokaOfDay[] | null;
  shlokasStatus: ArchiveFetchStatus;
  lastSyncedAt: number | null;
}

interface ArchiveDataContextValue {
  texts: TextCollection[] | null;
  textsStatus: ArchiveFetchStatus;
  traditions: TraditionEntry[] | null;
  traditionsStatus: ArchiveFetchStatus;
  regionalTraditions: RegionalTraditionDto[] | null;
  regionalStatus: ArchiveFetchStatus;
  didYouKnow: DidYouKnowFactDto[] | null;
  didYouKnowStatus: ArchiveFetchStatus;
  shlokas: ShlokaOfDay[] | null;
  shlokasStatus: ArchiveFetchStatus;
  refreshArchive: () => void;
}

const IDLE_REVALIDATE_MS = 60_000;

const emptySlice = (): ArchiveLangSlice => ({
  texts: null,
  textsStatus: 'idle',
  traditions: null,
  traditionsStatus: 'idle',
  regionalTraditions: null,
  regionalStatus: 'idle',
  didYouKnow: null,
  didYouKnowStatus: 'idle',
  shlokas: null,
  shlokasStatus: 'idle',
  lastSyncedAt: null,
});

const ArchiveDataContext = createContext<ArchiveDataContextValue | undefined>(undefined);

export const ArchiveDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang } = useSiteLanguage();
  const [byLang, setByLang] = useState<Record<SiteLanguage, ArchiveLangSlice>>({
    en: emptySlice(),
    hi: emptySlice(),
  });
  const byLangRef = useRef(byLang);
  byLangRef.current = byLang;

  const syncSequenceRef = useRef<Record<SiteLanguage, number>>({ en: 0, hi: 0 });

  const syncLanguageArchive = useCallback((targetLang: SiteLanguage, options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    const seq = ++syncSequenceRef.current[targetLang];

    setByLang((prev) => {
      const current = prev[targetLang];
      if (silent && current.texts && current.traditions && current.shlokas) {
        return prev;
      }
      return {
        ...prev,
        [targetLang]: {
          ...current,
          textsStatus: current.texts ? current.textsStatus : 'loading',
          traditionsStatus: current.traditions ? current.traditionsStatus : 'loading',
          shlokasStatus: current.shlokas ? current.shlokasStatus : 'loading',
        },
      };
    });

    const textsPromise = archiveApi.getTexts(targetLang).then(
      (res) => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            texts: res.results.length > 0 ? res.results : prev[targetLang].texts,
            textsStatus: 'ready',
            lastSyncedAt: Date.now(),
          },
        }));
      },
      () => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            textsStatus: prev[targetLang].texts ? 'ready' : 'error',
          },
        }));
      }
    );

    const traditionsPromise = archiveApi.getTraditions(targetLang).then(
      (res) => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            traditions: res.results.length > 0 ? res.results : prev[targetLang].traditions,
            traditionsStatus: 'ready',
            lastSyncedAt: Date.now(),
          },
        }));
      },
      () => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            traditionsStatus: prev[targetLang].traditions ? 'ready' : 'error',
          },
        }));
      }
    );

    const shlokasPromise = archiveApi.getShlokas(targetLang).then(
      (res) => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            shlokas: res.results.length > 0 ? res.results : prev[targetLang].shlokas,
            shlokasStatus: 'ready',
            lastSyncedAt: Date.now(),
          },
        }));
      },
      () => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            shlokasStatus: prev[targetLang].shlokas ? 'ready' : 'error',
          },
        }));
      }
    );

    const regionalPromise = archiveApi.getRegionalTraditions(targetLang).then(
      (res) => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            regionalTraditions:
              res.results.length > 0 ? res.results : prev[targetLang].regionalTraditions,
            regionalStatus: 'ready',
            lastSyncedAt: Date.now(),
          },
        }));
      },
      () => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            regionalStatus: prev[targetLang].regionalTraditions ? 'ready' : 'error',
          },
        }));
      }
    );

    const dykPromise = archiveApi.getDidYouKnow(targetLang).then(
      (res) => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            didYouKnow: res.results.length > 0 ? res.results : prev[targetLang].didYouKnow,
            didYouKnowStatus: 'ready',
            lastSyncedAt: Date.now(),
          },
        }));
      },
      () => {
        if (syncSequenceRef.current[targetLang] !== seq) return;
        setByLang((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            didYouKnowStatus: prev[targetLang].didYouKnow ? 'ready' : 'error',
          },
        }));
      }
    );

    return Promise.allSettled([
      textsPromise,
      traditionsPromise,
      shlokasPromise,
      regionalPromise,
      dykPromise,
    ]);
  }, []);

  // Pre-warm live archive content at initial boot and whenever the active language changes.
  useEffect(() => {
    void syncLanguageArchive(lang);
  }, [lang, syncLanguageArchive]);

  // Revalidate cleanly when a user returns to an idle tab or wakes their device.
  useEffect(() => {
    const maybeRevalidate = () => {
      if (document.visibilityState !== 'visible') return;
      const slice = byLangRef.current[lang];
      const stale =
        slice.lastSyncedAt === null || Date.now() - slice.lastSyncedAt > IDLE_REVALIDATE_MS;
      if (stale || slice.textsStatus === 'error') {
        void syncLanguageArchive(lang, { silent: Boolean(slice.texts) });
      }
    };

    document.addEventListener('visibilitychange', maybeRevalidate);
    window.addEventListener('focus', maybeRevalidate);
    return () => {
      document.removeEventListener('visibilitychange', maybeRevalidate);
      window.removeEventListener('focus', maybeRevalidate);
    };
  }, [lang, syncLanguageArchive]);

  const refreshArchive = useCallback(() => {
    void syncLanguageArchive(lang);
  }, [lang, syncLanguageArchive]);

  const activeSlice = byLang[lang];

  return (
    <ArchiveDataContext.Provider
      value={{
        texts: activeSlice.texts,
        textsStatus: activeSlice.textsStatus,
        traditions: activeSlice.traditions,
        traditionsStatus: activeSlice.traditionsStatus,
        regionalTraditions: activeSlice.regionalTraditions,
        regionalStatus: activeSlice.regionalStatus,
        didYouKnow: activeSlice.didYouKnow,
        didYouKnowStatus: activeSlice.didYouKnowStatus,
        shlokas: activeSlice.shlokas,
        shlokasStatus: activeSlice.shlokasStatus,
        refreshArchive,
      }}
    >
      {children}
    </ArchiveDataContext.Provider>
  );
};

export function useArchiveData(): ArchiveDataContextValue {
  const ctx = useContext(ArchiveDataContext);
  if (!ctx) {
    throw new Error('useArchiveData must be used inside ArchiveDataProvider');
  }
  return ctx;
}
