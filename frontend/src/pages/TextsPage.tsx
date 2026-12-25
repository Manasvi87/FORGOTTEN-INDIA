import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Layers,
  PanelLeft,
  RefreshCw,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FolioCorners } from '../components/FolioCorners';
import { TEXT_COLLECTIONS, TextCollection, VerseEntry, WordGloss } from '../data/texts';
import { localizeCollection } from '../data/translationsHi';
import { useArchiveData } from '../i18n/ArchiveDataContext';
import { SiteLanguage, useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';
import {
  AudioManifest,
  AudioPlaybackTarget,
  loadAudioManifest,
  playLineMeaning,
  playVerseSanskrit,
  playWordAndMeaning,
  prefetchVerseAudio,
  stopTextsAudio,
} from '../utils/textsAudio';

function getShortVerseLabel(verse: VerseEntry): string {
  if (verse.verseNumber?.trim()) {
    return verse.verseNumber.trim();
  }
  const match = verse.reference.match(/\d+(?:\.\d+)+/);
  if (match) {
    return match[0];
  }
  return verse.reference;
}

interface CanonicalSectionDef {
  key: string;
  labelEn: string;
  labelHi: string;
  aliases: string[];
}

const RAMAYANA_KANDAS: CanonicalSectionDef[] = [
  { key: 'bala', labelEn: 'Bala Kanda', labelHi: 'बालकांड', aliases: ['bala', 'बाल'] },
  { key: 'ayodhya', labelEn: 'Ayodhya Kanda', labelHi: 'अयोध्याकांड', aliases: ['ayodhya', 'अयोध्या'] },
  { key: 'aranya', labelEn: 'Aranya Kanda', labelHi: 'अरण्यकांड', aliases: ['aranya', 'अरण्य'] },
  {
    key: 'kishkindha',
    labelEn: 'Kishkindha Kanda',
    labelHi: 'किष्किंधाकांड',
    aliases: ['kishkindha', 'किष्किंधा', 'किष्किन्धा'],
  },
  { key: 'sundara', labelEn: 'Sundara Kanda', labelHi: 'सुंदरकांड', aliases: ['sundar', 'सुंदर', 'सुन्दर'] },
  { key: 'yuddha', labelEn: 'Yuddha Kanda', labelHi: 'युद्धकांड', aliases: ['yuddha', 'lanka', 'युद्ध', 'लंका'] },
  { key: 'uttara', labelEn: 'Uttara Kanda', labelHi: 'उत्तरकांड', aliases: ['uttar', 'उत्तर'] },
];

function matchRamayanaKandaKey(sectionName: string): string | null {
  const normalized = sectionName.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (!normalized) return null;
  for (const kanda of RAMAYANA_KANDAS) {
    if (kanda.aliases.some((alias) => normalized.includes(alias))) {
      return kanda.key;
    }
  }
  return null;
}

const COLLECTION_IMAGE_MAP: Record<string, string> = {
  'bhagavad-gita': '/images/texts/bhagavad-gita.jpg',
  'valmiki-ramayana': '/images/texts/valmiki-ramayana.jpg',
  upanishads: '/images/texts/upanishads.jpg',
  puranas: '/images/texts/puranas.jpg',
  rigveda: '/images/rigveda-manuscript.jpg',
  yajurveda: '/images/texts/yajurveda.jpg',
  samaveda: '/images/texts/samaveda.jpg',
  atharvaveda: '/images/texts/atharvaveda.jpg',
};

function getCollectionImage(collectionId: string): string {
  return COLLECTION_IMAGE_MAP[collectionId] ?? '/images/palm-leaf-manuscript.jpg';
}

interface GroupedSection {
  key: string;
  section: string;
  items: Array<{ verse: VerseEntry; index: number }>;
}

function groupCollectionSections(collection: TextCollection, lang: SiteLanguage): GroupedSection[] {
  const groups: GroupedSection[] = [];
  const indexMap = new Map<string, number>();

  if (collection.id === 'valmiki-ramayana') {
    for (const kanda of RAMAYANA_KANDAS) {
      indexMap.set(kanda.key, groups.length);
      groups.push({
        key: kanda.key,
        section: lang === 'hi' ? kanda.labelHi : kanda.labelEn,
        items: [],
      });
    }
  }

  collection.verses.forEach((verse, index) => {
    const rawSection = verse.section?.trim() || '';
    const matchedKey =
      collection.id === 'valmiki-ramayana'
        ? matchRamayanaKandaKey(rawSection) ?? rawSection
        : rawSection;

    const existingIdx = indexMap.get(matchedKey);
    if (existingIdx !== undefined) {
      groups[existingIdx].items.push({ verse, index });
    } else {
      indexMap.set(matchedKey, groups.length);
      groups.push({ key: matchedKey, section: rawSection, items: [{ verse, index }] });
    }
  });

  return groups;
}

interface SargaGroup {
  key: string;
  label: string;
  items: Array<{ verse: VerseEntry; index: number }>;
}

function groupSargasForSection(
  sectionKey: string,
  items: Array<{ verse: VerseEntry; index: number }>,
  lang: SiteLanguage
): SargaGroup[] {
  const sargaMap = new Map<string, SargaGroup>();
  for (const item of items) {
    const shortLabel = getShortVerseLabel(item.verse);
    const match = shortLabel.match(/^(\d+)\./);
    if (!match) {
      return [];
    }
    const sargaNum = match[1];
    const key = `${sectionKey}::sarga-${sargaNum}`;
    const existing = sargaMap.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      sargaMap.set(key, {
        key,
        label: lang === 'hi' ? `सर्ग ${sargaNum}` : `Sarga ${sargaNum}`,
        items: [item],
      });
    }
  }
  return Array.from(sargaMap.values());
}

interface TextsPageProps {
  selectedCollectionId: string;
  onSelectCollection: (id: string) => void;
  openReaderSignal?: number;
}

export const TextsPage: React.FC<TextsPageProps> = ({
  selectedCollectionId,
  onSelectCollection,
  openReaderSignal = 0,
}) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const { texts: apiCollections, textsStatus, refreshArchive } = useArchiveData();
  const isInitialSyncing = apiCollections === null && textsStatus !== 'error';
  const isOfflineFallback = apiCollections === null && textsStatus === 'error';
  const [isReaderOpen, setIsReaderOpen] = useState(openReaderSignal > 0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const shlokaStageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openReaderSignal > 0) {
      setIsReaderOpen(true);
      setIsSidebarOpen(false);
      setVerseIdx(0);
      setSelectedWordIndex(0);
      setOpenSectionKey(null);
      setOpenSargaKey(null);
    }
  }, [openReaderSignal]);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  const localizedCollections = useMemo(
    () => apiCollections ?? TEXT_COLLECTIONS.map((c) => localizeCollection(c, lang)),
    [apiCollections, lang]
  );
  const activeCollection =
    localizedCollections.find((c) => c.id === selectedCollectionId) ?? localizedCollections[0];

  const [verseIdx, setVerseIdx] = useState(0);
  const safeVerseIdx = verseIdx < activeCollection.verses.length ? verseIdx : 0;
  const activeVerse = activeCollection.verses[safeVerseIdx];
  const [selectedWordIndex, setSelectedWordIndex] = useState<number | null>(0);
  const [expandedCollectionId, setExpandedCollectionId] = useState<string | null>(activeCollection.id);
  const [openSectionKey, setOpenSectionKey] = useState<string | null>(null);
  const [openSargaKey, setOpenSargaKey] = useState<string | null>(null);
  const [audioManifest, setAudioManifest] = useState<AudioManifest | null>(null);
  const [playingTarget, setPlayingTarget] = useState<AudioPlaybackTarget>(null);
  const [verseAudioUnavailable, setVerseAudioUnavailable] = useState(false);
  const [wordAudioEnabled, setWordAudioEnabled] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadAudioManifest().then((manifest) => {
      if (!cancelled) {
        setAudioManifest(manifest);
      }
    });
    return () => {
      cancelled = true;
      stopTextsAudio();
    };
  }, []);

  useEffect(() => {
    stopTextsAudio();
    setPlayingTarget(null);
    setVerseAudioUnavailable(false);
  }, [activeVerse?.id, lang, isReaderOpen]);

  useEffect(() => {
    if (!isReaderOpen || !activeVerse) return;
    const timer = window.setTimeout(() => {
      prefetchVerseAudio(activeVerse, lang, audioManifest);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isReaderOpen, activeVerse, lang, audioManifest]);

  const activeWordKey = (idx: number) => `${activeVerse.id}:${idx}`;
  const isVersePlaying = playingTarget?.kind === 'verse' && playingTarget.id === activeVerse.id;
  const isVerseLoading = Boolean(isVersePlaying && playingTarget?.loading);
  const isLinePlaying = playingTarget?.kind === 'line' && playingTarget.id === activeVerse.id;
  const isLineLoading = Boolean(isLinePlaying && playingTarget?.loading);
  const isSelectedWordPlaying =
    selectedWordIndex !== null &&
    playingTarget?.kind === 'word' &&
    playingTarget.wordKey === activeWordKey(selectedWordIndex);

  const handleToggleVerseAudio = () => {
    if (isVersePlaying) {
      stopTextsAudio();
      setPlayingTarget(null);
      return;
    }
    setVerseAudioUnavailable(false);
    playVerseSanskrit(activeVerse, audioManifest, setPlayingTarget, () => {
      setVerseAudioUnavailable(true);
    });
  };

  const handleWordChipClick = (gloss: WordGloss, idx: number) => {
    setSelectedWordIndex(idx);
    if (wordAudioEnabled) {
      playWordAndMeaning(gloss, activeWordKey(idx), lang, audioManifest, setPlayingTarget);
    }
  };

  const handleToggleSelectedWordAudio = () => {
    if (selectedWordIndex === null) return;
    const gloss = activeVerse.wordMeanings[selectedWordIndex];
    if (!gloss) return;
    if (isSelectedWordPlaying) {
      stopTextsAudio();
      setPlayingTarget(null);
      return;
    }
    playWordAndMeaning(
      gloss,
      activeWordKey(selectedWordIndex),
      lang,
      audioManifest,
      setPlayingTarget
    );
  };

  const handleToggleLineAudio = () => {
    if (isLinePlaying) {
      stopTextsAudio();
      setPlayingTarget(null);
      return;
    }
    playLineMeaning(activeVerse.id, activeVerse.lineMeaning, lang, audioManifest, setPlayingTarget);
  };

  const expandedCollection = useMemo(
    () => localizedCollections.find((c) => c.id === expandedCollectionId) ?? null,
    [localizedCollections, expandedCollectionId]
  );

  const expandedSections = useMemo(
    () => (expandedCollection ? groupCollectionSections(expandedCollection, lang) : []),
    [expandedCollection, lang]
  );

  const defaultExpandedSectionKey = useMemo(() => {
    if (!expandedCollection) return '';
    if (expandedCollection.id === activeCollection.id) {
      const found = expandedSections.find((g) => g.items.some((item) => item.index === safeVerseIdx));
      if (found) return found.key;
    }
    const firstNonEmpty = expandedSections.find((g) => g.items.length > 0);
    return firstNonEmpty?.key ?? expandedSections[0]?.key ?? '';
  }, [expandedCollection, activeCollection.id, expandedSections, safeVerseIdx]);

  const resolvedOpenSectionKey =
    openSectionKey !== null &&
    (openSectionKey === '' || expandedSections.some((g) => g.key === openSectionKey))
      ? openSectionKey
      : defaultExpandedSectionKey;

  const navigateVerse = (nextIdx: number) => {
    setVerseIdx(nextIdx);
    setSelectedWordIndex(0);
    const stageTop = shlokaStageRef.current?.getBoundingClientRect().top ?? 0;
    if (stageTop < 76) {
      window.scrollBy({ top: stageTop - 88, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const total = activeCollection.verses.length;
    if (!isReaderOpen || isSidebarOpen || total <= 1) return;

    const handleArrowKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      e.preventDefault();
      const nextIdx =
        e.key === 'ArrowRight'
          ? (safeVerseIdx + 1) % total
          : (safeVerseIdx - 1 + total) % total;
      navigateVerse(nextIdx);
    };

    window.addEventListener('keydown', handleArrowKey);
    return () => window.removeEventListener('keydown', handleArrowKey);
  }, [isReaderOpen, isSidebarOpen, safeVerseIdx, activeCollection.verses.length]);

  const openCollectionReader = (collectionId: string) => {
    onSelectCollection(collectionId);
    setExpandedCollectionId(collectionId);
    setVerseIdx(0);
    setSelectedWordIndex(0);
    setOpenSectionKey(null);
    setOpenSargaKey(null);
    setIsReaderOpen(true);
    setIsSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isReaderOpen) {
    return (
      <div className={lang === 'hi' ? 'devanagari-text' : ''}>
        <header style={{ marginBottom: 24 }}>
          <span className="section-eyebrow">
            <BookOpen size={13} /> {t.texts.eyebrow}
          </span>
          <h1 className="display-heading" style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.7rem)' }}>
            {t.texts.heading}
          </h1>
          <p className="lead-copy">{t.texts.lead}</p>
          <div style={{ marginTop: 12 }}>
            <span className="ev-badge ev-badge--neutral">
              <BookOpen size={12} />{' '}
              {lang === 'hi'
                ? 'हमारी सामग्री का मुख्य स्रोत: गीता प्रेस (गोरखपुर) की पुस्तकें'
                : 'Primary Content Source: Geeta Press Books (Gorakhpur)'}
            </span>
          </div>
        </header>

        {isInitialSyncing ? (
          <div className="archive-sync-card" role="status" aria-live="polite">
            <RefreshCw
              size={22}
              className="archive-sync-spinner"
              style={{ color: 'var(--teal)', flexShrink: 0 }}
            />
            <div>
              <div style={{ fontWeight: 700, color: 'var(--plum)', fontSize: '1.05rem' }}>
                {lang === 'hi'
                  ? 'पुरालेख से नवीनतम प्राचीन ग्रंथ लोड हो रहे हैं...'
                  : 'Syncing latest Ancient Texts from archive...'}
              </div>
              <p className="muted-meta" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
                {lang === 'hi'
                  ? 'सर्वर प्रारंभ होते ही अद्यतन श्लोक स्वतः दिखाई देंगे।'
                  : 'Waking the archive server so only the latest uploaded verses are shown.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            {isOfflineFallback && (
              <div className="archive-sync-banner" role="status">
                <span>
                  {lang === 'hi'
                    ? 'लाइव पुरालेख अभी उपलब्ध नहीं है; प्रारंभिक ग्रंथ दिखाए जा रहे हैं।'
                    : 'Unable to reach live archive server; showing starter texts for now.'}
                </span>
                <button type="button" className="btn-secondary" onClick={refreshArchive}>
                  <RefreshCw size={14} />
                  {lang === 'hi' ? 'पुनः सिंक करें' : 'Retry Sync'}
                </button>
              </div>
            )}

            <div className="text-collection-grid" role="list" aria-label="Text collections">
              {localizedCollections.map((col) => {
                const verseCountLabel =
                  lang === 'hi'
                    ? `${col.verses.length} श्लोक`
                    : `${col.verses.length} ${col.verses.length === 1 ? 'verse' : 'verses'}`;
                return (
                  <button
                    key={col.id}
                    type="button"
                    role="listitem"
                    className="texts-lobby-card"
                    onClick={() => openCollectionReader(col.id)}
                  >
                    <div>
                      <div className="texts-lobby-thumb">
                        <img src={getCollectionImage(col.id)} alt={col.name} loading="lazy" />
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap',
                          marginBottom: 10,
                        }}
                      >
                        <span className="ev-badge ev-badge--neutral">{col.eraNote}</span>
                        <span className="muted-meta" style={{ fontSize: '0.76rem', fontWeight: 600 }}>
                          {verseCountLabel}
                        </span>
                      </div>
                      <h2 className="section-heading" style={{ fontSize: '1.22rem', margin: '0 0 6px' }}>
                        {col.name}
                      </h2>
                      <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)', lineHeight: 1.5 }}>
                        {col.description}
                      </p>
                    </div>

                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--teal)',
                        marginTop: 4,
                      }}
                    >
                      {lang === 'hi' ? 'ग्रंथ पढ़ें' : 'Read text'} <ArrowRight size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`${lang === 'hi' ? 'devanagari-text ' : ''}texts-reader-view`}>
      <div className="texts-reader-backdrop" aria-hidden="true">
        <img
          src={getCollectionImage(activeCollection.id)}
          alt=""
          className="texts-reader-backdrop-img"
          decoding="async"
        />
      </div>
      {/* Collapsible Sidebar Drawer containing collections, Kandas, and verse buttons */}
      {isSidebarOpen && (
        <>
          <div
            className="texts-sidebar-backdrop"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="texts-sidebar-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'hi' ? 'ग्रंथ एवं श्लोक सूची' : 'Texts and verses index'}
          >
            <div className="texts-sidebar-header">
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--plum)' }}>
                  {lang === 'hi' ? 'ग्रंथ एवं श्लोक' : 'Texts & Verses'}
                </div>
                <div className="muted-meta" style={{ fontSize: '0.78rem' }}>
                  {lang === 'hi'
                    ? 'श्लोक सूची खोलने के लिए किसी ग्रंथ पर क्लिक करें'
                    : 'Click a text to expand its verses'}
                </div>
              </div>
              <button
                type="button"
                aria-label={lang === 'hi' ? 'सूची बंद करें' : 'Close sidebar'}
                onClick={() => setIsSidebarOpen(false)}
                style={{
                  background: 'var(--paper)',
                  border: '1px solid var(--line)',
                  borderRadius: 999,
                  width: 34,
                  height: 34,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--plum)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={17} />
              </button>
            </div>

            <div className="texts-sidebar-scroll">
              <div className="texts-sidebar-col-list" aria-label="Text collections">
                {localizedCollections.map((col) => {
                  const isExpanded = col.id === expandedCollectionId;
                  const isCollectionActive = col.id === activeCollection.id;
                  const verseCountLabel =
                    lang === 'hi'
                      ? `${col.verses.length} श्लोक`
                      : `${col.verses.length} ${col.verses.length === 1 ? 'verse' : 'verses'}`;
                  const sectionsForCol = isExpanded ? expandedSections : [];
                  const useSubAccordions =
                    col.id === 'valmiki-ramayana' ||
                    (col.verses.length > 6 && sectionsForCol.some((g) => Boolean(g.section)));

                  return (
                    <div
                      key={col.id}
                      className={`texts-accordion-card ${
                        isExpanded ? 'texts-accordion-card--open' : ''
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        className={`texts-sidebar-col-btn ${
                          isExpanded || isCollectionActive ? 'texts-sidebar-col-btn--active' : ''
                        }`}
                        onClick={() => {
                          if (isExpanded) {
                            setExpandedCollectionId(null);
                          } else {
                            setExpandedCollectionId(col.id);
                            setOpenSectionKey(null);
                            setOpenSargaKey(null);
                          }
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                          <img
                            src={getCollectionImage(col.id)}
                            alt=""
                            className="texts-sidebar-col-thumb"
                            decoding="async"
                          />
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: '0.92rem', lineHeight: 1.25 }}>
                              {col.name}
                            </span>
                            <span className="texts-sidebar-col-sub">
                              {col.eraNote} • {verseCountLabel}
                            </span>
                          </span>
                        </span>
                        <span style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center' }}>
                          {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="texts-accordion-body">
                          {useSubAccordions ? (
                            sectionsForCol.map((group) => {
                              const hasNamedSection = Boolean(group.section);
                              const isSectionOpen =
                                !hasNamedSection || resolvedOpenSectionKey === group.key;

                              const sargas =
                                col.id === 'valmiki-ramayana'
                                  ? groupSargasForSection(group.key, group.items, lang)
                                  : [];
                              const useSargaAccordions = sargas.length > 1;
                              const activeSarga = isCollectionActive
                                ? sargas.find((sg) =>
                                    sg.items.some((item) => item.index === safeVerseIdx)
                                  )
                                : undefined;
                              const defaultSargaKey = activeSarga?.key ?? sargas[0]?.key ?? '';
                              const resolvedSargaKey =
                                openSargaKey !== null &&
                                (openSargaKey === '' ||
                                  sargas.some((sg) => sg.key === openSargaKey))
                                  ? openSargaKey
                                  : defaultSargaKey;

                              const renderVerseGrid = (
                                items: Array<{ verse: VerseEntry; index: number }>,
                                sargaKey: string | null = null
                              ) => (
                                <div className="texts-verse-grid">
                                  {items.map(({ verse, index }) => {
                                    const isSelected = isCollectionActive && index === safeVerseIdx;
                                    return (
                                      <button
                                        key={verse.id}
                                        type="button"
                                        onClick={() => {
                                          if (col.id !== activeCollection.id) {
                                            onSelectCollection(col.id);
                                          }
                                          setVerseIdx(index);
                                          setSelectedWordIndex(0);
                                          setOpenSectionKey(group.key);
                                          setOpenSargaKey(sargaKey);
                                          setIsSidebarOpen(false);
                                        }}
                                        title={verse.reference}
                                        className={`texts-verse-pill ${
                                          isSelected ? 'texts-verse-pill--active' : ''
                                        }`}
                                      >
                                        {getShortVerseLabel(verse)}
                                      </button>
                                    );
                                  })}
                                </div>
                              );

                              const verseBoxes =
                                group.items.length > 0 ? (
                                  useSargaAccordions ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                      {sargas.map((sarga) => {
                                        const isSargaOpen = resolvedSargaKey === sarga.key;
                                        const sargaCountLabel =
                                          lang === 'hi'
                                            ? `${sarga.items.length} श्लोक`
                                            : `${sarga.items.length}`;
                                        return (
                                          <div
                                            key={sarga.key}
                                            style={{
                                              borderRadius: 9,
                                              border: isSargaOpen
                                                ? '1px solid var(--plum)'
                                                : '1px solid var(--line)',
                                              background: isSargaOpen ? '#FFFFFF' : 'var(--surface)',
                                              overflow: 'hidden',
                                            }}
                                          >
                                            <button
                                              type="button"
                                              aria-expanded={isSargaOpen}
                                              onClick={() =>
                                                setOpenSargaKey(isSargaOpen ? '' : sarga.key)
                                              }
                                              style={{
                                                width: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 8,
                                                padding: '8px 11px',
                                                background: isSargaOpen
                                                  ? 'rgba(65, 29, 58, 0.05)'
                                                  : 'transparent',
                                                border: 'none',
                                                cursor: 'pointer',
                                                textAlign: 'left',
                                                color: 'var(--plum)',
                                              }}
                                            >
                                              <span
                                                style={{
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  gap: 6,
                                                  fontWeight: 700,
                                                  fontSize: '0.84rem',
                                                }}
                                              >
                                                {isSargaOpen ? (
                                                  <ChevronUp size={14} />
                                                ) : (
                                                  <ChevronDown size={14} />
                                                )}
                                                {sarga.label}
                                              </span>
                                              <span
                                                style={{
                                                  fontSize: '0.72rem',
                                                  fontWeight: 600,
                                                  padding: '2px 7px',
                                                  borderRadius: 999,
                                                  background: 'rgba(65, 29, 58, 0.1)',
                                                  color: 'var(--plum)',
                                                }}
                                              >
                                                {sargaCountLabel}
                                              </span>
                                            </button>
                                            {isSargaOpen && (
                                              <div
                                                style={{
                                                  padding: '9px 10px',
                                                  borderTop: '1px solid var(--line)',
                                                }}
                                              >
                                                {renderVerseGrid(sarga.items, sarga.key)}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    renderVerseGrid(group.items)
                                  )
                                ) : (
                                  <p
                                    style={{
                                      margin: 0,
                                      fontSize: '0.82rem',
                                      color: 'var(--muted)',
                                      lineHeight: 1.5,
                                    }}
                                  >
                                    {lang === 'hi'
                                      ? 'इस कांड के श्लोक जोड़े जाने पर यहाँ दिखाई देंगे।'
                                      : 'Verses for this Kanda will appear here once added.'}
                                  </p>
                                );

                              if (!hasNamedSection) {
                                return <div key={group.key || 'default-section'}>{verseBoxes}</div>;
                              }

                              const countLabel =
                                lang === 'hi'
                                  ? group.items.length === 0
                                    ? 'आगामी'
                                    : `${group.items.length} श्लोक`
                                  : group.items.length === 0
                                  ? '0'
                                  : `${group.items.length}`;

                              return (
                                <div
                                  key={group.key}
                                  style={{
                                    borderRadius: 10,
                                    border: isSectionOpen
                                      ? '1px solid var(--plum)'
                                      : '1px solid var(--line)',
                                    background: isSectionOpen ? '#FFFFFF' : 'var(--surface)',
                                    overflow: 'hidden',
                                  }}
                                >
                                  <button
                                    type="button"
                                    aria-expanded={isSectionOpen}
                                    onClick={() => {
                                      setOpenSectionKey(isSectionOpen ? '' : group.key);
                                      setOpenSargaKey(null);
                                    }}
                                    style={{
                                      width: '100%',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 10,
                                      padding: '9px 12px',
                                      background: isSectionOpen
                                        ? 'rgba(65, 29, 58, 0.05)'
                                        : 'transparent',
                                      border: 'none',
                                      cursor: 'pointer',
                                      textAlign: 'left',
                                      color: 'var(--plum)',
                                    }}
                                  >
                                    <span
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 7,
                                        fontWeight: 700,
                                        fontSize: '0.88rem',
                                      }}
                                    >
                                      {isSectionOpen ? (
                                        <ChevronUp size={15} />
                                      ) : (
                                        <ChevronDown size={15} />
                                      )}
                                      {group.section}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: '0.73rem',
                                        fontWeight: 600,
                                        padding: '2px 8px',
                                        borderRadius: 999,
                                        background:
                                          group.items.length > 0
                                            ? 'rgba(65, 29, 58, 0.1)'
                                            : 'rgba(110, 96, 86, 0.1)',
                                        color: group.items.length > 0 ? 'var(--plum)' : 'var(--muted)',
                                      }}
                                    >
                                      {countLabel}
                                    </span>
                                  </button>

                                  {isSectionOpen && (
                                    <div
                                      style={{
                                        padding: '10px 12px',
                                        borderTop: '1px solid var(--line)',
                                      }}
                                    >
                                      {verseBoxes}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          ) : (
                            <div className="texts-verse-grid">
                              {col.verses.map((verse, index) => {
                                const isSelected = isCollectionActive && index === safeVerseIdx;
                                return (
                                  <button
                                    key={verse.id}
                                    type="button"
                                    onClick={() => {
                                      if (col.id !== activeCollection.id) {
                                        onSelectCollection(col.id);
                                      }
                                      setVerseIdx(index);
                                      setSelectedWordIndex(0);
                                      setOpenSectionKey(null);
                                      setIsSidebarOpen(false);
                                    }}
                                    title={verse.reference}
                                    className={`texts-verse-pill ${
                                      isSelected ? 'texts-verse-pill--active' : ''
                                    }`}
                                  >
                                    {getShortVerseLabel(verse)}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </>
      )}

      {/* Focused Contents Reader View */}
      <div className="texts-reader-shell">
        {isInitialSyncing && (
          <div className="archive-sync-card" role="status" aria-live="polite" style={{ marginBottom: 14, padding: '14px 18px' }}>
            <RefreshCw
              size={18}
              className="archive-sync-spinner"
              style={{ color: 'var(--teal)', flexShrink: 0 }}
            />
            <span style={{ fontWeight: 600, color: 'var(--plum)', fontSize: '0.92rem' }}>
              {lang === 'hi'
                ? 'पुरालेख से नवीनतम श्लोक सिंक हो रहे हैं...'
                : 'Syncing latest verses from archive...'}
            </span>
          </div>
        )}
        {isOfflineFallback && (
          <div className="archive-sync-banner" role="status">
            <span>
              {lang === 'hi'
                ? 'लाइव पुरालेख अभी उपलब्ध नहीं है; प्रारंभिक श्लोक दिखाए जा रहे हैं।'
                : 'Unable to reach live archive server; showing starter verses for now.'}
            </span>
            <button type="button" className="btn-secondary" onClick={refreshArchive}>
              <RefreshCw size={14} />
              {lang === 'hi' ? 'पुनः सिंक करें' : 'Retry Sync'}
            </button>
          </div>
        )}
        <div className="texts-reader-bar">
          <div className="texts-reader-bar-group">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setExpandedCollectionId(activeCollection.id);
                setOpenSectionKey(null);
                setOpenSargaKey(null);
                setIsSidebarOpen(true);
              }}
              aria-expanded={isSidebarOpen}
            >
              <PanelLeft size={16} />
              {lang === 'hi' ? 'ग्रंथ एवं श्लोक' : 'Texts & Verses'}
            </button>
            <button
              type="button"
              className="teal-link"
              onClick={() => {
                setIsSidebarOpen(false);
                setIsReaderOpen(false);
              }}
              style={{ padding: '6px 8px' }}
            >
              <ArrowLeft size={15} />
              {lang === 'hi' ? 'सभी ग्रंथ' : 'All Texts'}
            </button>
          </div>

          <div className="texts-reader-bar-group">
            <span className="ev-badge ev-badge--neutral">
              {activeCollection.name} • {safeVerseIdx + 1}/{activeCollection.verses.length}
            </span>
          </div>
        </div>

        {/* Plum Verse Reader Card flanked by Previous / Next side arrow rails */}
        <div
          ref={shlokaStageRef}
          className={`texts-card-stage ${
            activeCollection.verses.length <= 1 ? 'texts-card-stage--single' : ''
          }`}
        >
          {activeCollection.verses.length > 1 && (
            <div className="texts-card-rail">
              <button
                type="button"
                className="texts-side-nav-btn"
                aria-label={lang === 'hi' ? 'पिछला श्लोक' : 'Previous verse'}
                aria-keyshortcuts="ArrowLeft"
                title={lang === 'hi' ? 'पिछला श्लोक (←)' : 'Previous verse (←)'}
                onClick={() =>
                  navigateVerse(
                    (safeVerseIdx - 1 + activeCollection.verses.length) %
                      activeCollection.verses.length
                  )
                }
              >
                <ChevronLeft size={20} />
              </button>
            </div>
          )}

          <article className="plum-panel texts-shloka-card">
          <FolioCorners />
          <div className="plum-archive-layer">
            <img
              src={getCollectionImage(activeCollection.id)}
              alt={activeCollection.name}
              className="plum-archive-img"
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 12,
            }}
          >
            <span style={{ fontSize: '0.86rem', color: 'rgba(250,247,242,0.8)', fontWeight: 500 }}>
              {activeVerse.reference}
            </span>
            <button
              type="button"
              className={`texts-audio-btn ${isVersePlaying ? 'texts-audio-btn--playing' : ''}`}
              onClick={handleToggleVerseAudio}
              aria-pressed={isVersePlaying}
              aria-label={
                isVersePlaying
                  ? lang === 'hi'
                    ? 'संस्कृत श्लोक उच्चारण रोकें'
                    : 'Stop Sanskrit shloka recitation'
                  : lang === 'hi'
                  ? 'संस्कृत श्लोक सुनें'
                  : 'Listen to Sanskrit shloka'
              }
              title={
                isVersePlaying
                  ? lang === 'hi'
                    ? 'उच्चारण रोकें'
                    : 'Stop recitation'
                  : lang === 'hi'
                  ? 'संस्कृत श्लोक सुनें'
                  : 'Listen to Sanskrit shloka'
              }
            >
              {isVersePlaying ? <Square size={12} fill="currentColor" /> : <Volume2 size={15} />}
              <span>
                {isVersePlaying
                  ? isVerseLoading
                    ? lang === 'hi'
                      ? 'लोड हो रहा है...'
                      : 'Loading...'
                    : lang === 'hi'
                    ? 'रोकें'
                    : 'Stop'
                  : lang === 'hi'
                  ? 'श्लोक सुनें'
                  : 'Listen (Sanskrit)'}
              </span>
            </button>
          </div>

          {verseAudioUnavailable && !isVersePlaying && (
            <div
              role="status"
              style={{
                marginBottom: 14,
                padding: '9px 14px',
                borderRadius: 10,
                background: 'rgba(232, 207, 160, 0.1)',
                border: '1px solid rgba(232, 207, 160, 0.28)',
                color: '#f7e6c4',
                fontSize: '0.84rem',
              }}
            >
              {lang === 'hi'
                ? 'इस श्लोक का संस्कृत उच्चारण अभी ऑडियो संग्रह में जोड़ा जा रहा है।'
                : 'Classical Sanskrit chant audio for this verse is not uploaded to object storage yet.'}
            </div>
          )}

          <div className="verse-margin-rule notranslate" translate="no">
            <p
              className="devanagari-text texts-verse-devanagari"
              style={{
                margin: lang === 'hi' ? 0 : '0 0 8px',
                lineHeight: 1.4,
                color: '#FFFFFF',
                fontWeight: 600,
              }}
            >
              {activeVerse.devanagari.trim().endsWith('॥')
                ? activeVerse.devanagari
                : `${activeVerse.devanagari} ॥`}
            </p>

            {lang !== 'hi' && activeVerse.transliteration && (
              <h2
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-serif)',
                  fontStyle: 'italic',
                  fontSize: '1.55rem',
                  lineHeight: 1.3,
                  color: '#E8CFA0',
                  fontWeight: 600,
                }}
              >
                {activeVerse.transliteration}
              </h2>
            )}
          </div>

          {/* Interactive Word Meanings */}
          <div style={{ marginBottom: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 8,
              }}
            >
              <div
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'rgba(250,247,242,0.68)',
                }}
              >
                {t.texts.tapWordPrompt}
              </div>
              <button
                type="button"
                className="texts-audio-btn texts-audio-btn--subtle"
                onClick={() => {
                  const next = !wordAudioEnabled;
                  setWordAudioEnabled(next);
                  if (!next) {
                    stopTextsAudio();
                  }
                }}
                aria-pressed={wordAudioEnabled}
                title={
                  wordAudioEnabled
                    ? lang === 'hi'
                      ? 'शब्द ध्वनि बंद करें'
                      : 'Mute word tap audio'
                    : lang === 'hi'
                    ? 'शब्द ध्वनि चालू करें'
                    : 'Enable word tap audio'
                }
              >
                {wordAudioEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                <span>
                  {wordAudioEnabled
                    ? lang === 'hi'
                      ? 'शब्द ध्वनि चालू'
                      : 'Word audio on'
                    : lang === 'hi'
                    ? 'शब्द ध्वनि बंद'
                    : 'Word audio off'}
                </span>
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {activeVerse.wordMeanings.map((item, idx) => {
                const isWordActive = selectedWordIndex === idx;
                const isWordSpeaking =
                  playingTarget?.kind === 'word' && playingTarget.wordKey === activeWordKey(idx);
                return (
                  <button
                    key={`${item.word}-${idx}`}
                    type="button"
                    className="notranslate"
                    translate="no"
                    onClick={() => handleWordChipClick(item, idx)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      border: isWordActive
                        ? '1px solid var(--brass)'
                        : '1px solid rgba(250,247,242,0.22)',
                      background: isWordSpeaking
                        ? 'rgba(212, 107, 30, 0.34)'
                        : isWordActive
                        ? 'rgba(184, 137, 59, 0.24)'
                        : 'rgba(250,247,242,0.07)',
                      color: isWordActive ? '#F5DFB5' : 'var(--paper)',
                      fontSize: '0.86rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {item.word}
                  </button>
                );
              })}
            </div>
            {selectedWordIndex !== null && activeVerse.wordMeanings[selectedWordIndex] && (
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(250,247,242,0.08)',
                  fontSize: '0.92rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <strong className="notranslate" translate="no" style={{ color: '#E8CFA0' }}>
                    {activeVerse.wordMeanings[selectedWordIndex].word}:
                  </strong>{' '}
                  {activeVerse.wordMeanings[selectedWordIndex].meaning}
                </div>
                <button
                  type="button"
                  className={`texts-audio-btn texts-audio-btn--sm ${
                    isSelectedWordPlaying ? 'texts-audio-btn--playing' : ''
                  }`}
                  onClick={handleToggleSelectedWordAudio}
                  aria-pressed={isSelectedWordPlaying}
                  aria-label={
                    isSelectedWordPlaying
                      ? lang === 'hi'
                        ? 'शब्द उच्चारण रोकें'
                        : 'Stop word pronunciation'
                      : lang === 'hi'
                      ? 'शब्द उच्चारण और अर्थ सुनें'
                      : 'Pronounce Sanskrit word and meaning'
                  }
                  title={
                    isSelectedWordPlaying
                      ? lang === 'hi'
                        ? 'रोकें'
                        : 'Stop'
                      : lang === 'hi'
                      ? 'शब्द व अर्थ सुनें'
                      : 'Listen to word & meaning'
                  }
                >
                  {isSelectedWordPlaying ? (
                    <Square size={12} fill="currentColor" />
                  ) : (
                    <Volume2 size={14} />
                  )}
                </button>
              </div>
            )}
          </div>

          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: 'rgba(250,247,242,0.06)',
              border: '1px solid rgba(184,137,59,0.28)',
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 6,
              }}
            >
              <div style={{ fontSize: '0.8rem', color: '#E8CFA0', fontWeight: 600 }}>
                {t.texts.lineMeaning}
              </div>
              <button
                type="button"
                className={`texts-audio-btn texts-audio-btn--sm ${
                  isLinePlaying ? 'texts-audio-btn--playing' : ''
                }`}
                onClick={handleToggleLineAudio}
                aria-pressed={isLinePlaying}
                aria-label={
                  isLinePlaying
                    ? lang === 'hi'
                      ? 'भावार्थ वाचन रोकें'
                      : 'Stop meaning recitation'
                    : lang === 'hi'
                    ? 'पंक्ति का अर्थ हिंदी में सुनें'
                    : 'Listen to line meaning in English'
                }
                title={
                  isLinePlaying
                    ? lang === 'hi'
                      ? 'रोकें'
                      : 'Stop'
                    : lang === 'hi'
                    ? 'हिंदी में सुनें'
                    : 'Listen in English'
                }
              >
                {isLinePlaying ? <Square size={12} fill="currentColor" /> : <Volume2 size={14} />}
                <span>
                  {isLinePlaying
                    ? isLineLoading
                      ? lang === 'hi'
                        ? 'लोड हो रहा है...'
                        : 'Loading...'
                      : lang === 'hi'
                      ? 'रोकें'
                      : 'Stop'
                    : lang === 'hi'
                    ? 'सुनें'
                    : 'Listen'}
                </span>
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '1.02rem', lineHeight: 1.55, color: '#fff' }}>
              {activeVerse.lineMeaning}
            </p>
          </div>

          {activeVerse.context?.trim() && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
                fontSize: '0.91rem',
                color: 'rgba(250,247,242,0.88)',
              }}
            >
              <Info size={16} color="#B8893B" style={{ flexShrink: 0, marginTop: 3 }} />
              <div>
                <strong>{t.texts.contextLabel}</strong> {activeVerse.context}
              </div>
            </div>
          )}

          {activeVerse.divergence && activeVerse.divergence.source.trim() && (
            <div
              style={{
                marginTop: 18,
                padding: '15px 16px',
                borderRadius: 12,
                background: 'rgba(46, 125, 91, 0.2)',
                border: '1px solid rgba(133, 212, 177, 0.34)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: '0.9rem',
                lineHeight: 1.52,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  color: '#9CE0C2',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  letterSpacing: '0.03em',
                  textTransform: 'uppercase',
                }}
              >
                <Layers size={16} />
                <span>{t.texts.divergenceHeading}</span>
                {activeVerse.divergence.note && (
                  <span style={{ color: 'rgba(250,247,242,0.82)', fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>
                    • {activeVerse.divergence.note}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'rgba(250,247,242,0.93)' }}>
                <div>
                  <strong style={{ color: '#E8CFA0' }}>{t.texts.divergenceVerseLabel}:</strong>{' '}
                  {activeVerse.divergence.verse}
                </div>
                <div>
                  <strong style={{ color: '#E8CFA0' }}>{t.texts.divergenceOtherTellingLabel}:</strong>{' '}
                  {activeVerse.divergence.otherTelling}
                </div>
                <div>
                  <strong style={{ color: '#E8CFA0' }}>{t.texts.divergenceHowDiffersLabel}:</strong>{' '}
                  {activeVerse.divergence.howItDiffers}
                </div>
                <div style={{ paddingTop: 4, borderTop: '1px solid rgba(133, 212, 177, 0.22)' }}>
                  <strong style={{ color: '#9CE0C2' }}>{t.texts.divergenceSourceLabel}:</strong>{' '}
                  {activeVerse.divergence.source}
                </div>
              </div>
            </div>
          )}
        </article>

          {activeCollection.verses.length > 1 && (
            <div className="texts-card-rail">
              <button
                type="button"
                className="texts-side-nav-btn"
                aria-label={lang === 'hi' ? 'अगला श्लोक' : 'Next verse'}
                aria-keyshortcuts="ArrowRight"
                title={lang === 'hi' ? 'अगला श्लोक (→)' : 'Next verse (→)'}
                onClick={() =>
                  navigateVerse((safeVerseIdx + 1) % activeCollection.verses.length)
                }
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
