import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import { TEXT_COLLECTIONS, VerseEntry, WordGloss } from '../data/texts';
import { localizeCollection } from '../data/translationsHi';
import { useArchiveData } from '../i18n/ArchiveDataContext';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';
import {
  AudioManifest,
  AudioPlaybackTarget,
  loadAudioManifest,
  playLineMeaning,
  playVerseSanskrit,
  playWordAndMeaning,
  stopTextsAudio,
} from '../utils/textsAudio';
import {
  shouldPromptBeforeEngineDownload,
  type VagdhenuProgress,
} from '../utils/vagdhenuBrowser';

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

  useEffect(() => {
    if (openReaderSignal > 0) {
      setIsReaderOpen(true);
      setIsSidebarOpen(false);
      setVerseIdx(0);
      setSelectedWordIndex(0);
      setOpenSectionKey(null);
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
  const [openSectionKey, setOpenSectionKey] = useState<string | null>(null);
  const [audioManifest, setAudioManifest] = useState<AudioManifest | null>(null);
  const [playingTarget, setPlayingTarget] = useState<AudioPlaybackTarget>(null);
  const [verseAudioProgress, setVerseAudioProgress] = useState<VagdhenuProgress | null>(null);
  const [showMobileAudioPrompt, setShowMobileAudioPrompt] = useState(false);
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
    setVerseAudioProgress(null);
    setShowMobileAudioPrompt(false);
  }, [activeVerse?.id, lang, isReaderOpen]);

  const activeWordKey = (idx: number) => `${activeVerse.id}:${idx}`;
  const isVersePlaying = playingTarget?.kind === 'verse' && playingTarget.id === activeVerse.id;
  const isLinePlaying = playingTarget?.kind === 'line' && playingTarget.id === activeVerse.id;
  const isSelectedWordPlaying =
    selectedWordIndex !== null &&
    playingTarget?.kind === 'word' &&
    playingTarget.wordKey === activeWordKey(selectedWordIndex);

  const startVerseChant = (mode: 'auto' | 'quick' | 'vagdhenu' = 'auto') => {
    setShowMobileAudioPrompt(false);
    playVerseSanskrit(activeVerse, audioManifest, setPlayingTarget, {
      mode,
      onProgress: setVerseAudioProgress,
    });
  };

  const handleToggleVerseAudio = async () => {
    if (isVersePlaying) {
      stopTextsAudio();
      setPlayingTarget(null);
      setVerseAudioProgress(null);
      return;
    }
    if (audioManifest?.verses?.[activeVerse.id]) {
      startVerseChant('auto');
      return;
    }
    const askFirst = await shouldPromptBeforeEngineDownload();
    if (askFirst) {
      setShowMobileAudioPrompt(true);
      return;
    }
    startVerseChant('vagdhenu');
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

  const groupedSections = useMemo(() => {
    const groups: Array<{
      key: string;
      section: string;
      items: Array<{ verse: VerseEntry; index: number }>;
    }> = [];
    const indexMap = new Map<string, number>();

    if (activeCollection.id === 'valmiki-ramayana') {
      for (const kanda of RAMAYANA_KANDAS) {
        indexMap.set(kanda.key, groups.length);
        groups.push({
          key: kanda.key,
          section: lang === 'hi' ? kanda.labelHi : kanda.labelEn,
          items: [],
        });
      }
    }

    activeCollection.verses.forEach((verse, index) => {
      const rawSection = verse.section?.trim() || '';
      const matchedKey =
        activeCollection.id === 'valmiki-ramayana'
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
  }, [activeCollection, lang]);

  const activeSectionKey = useMemo(() => {
    const found = groupedSections.find((g) => g.items.some((item) => item.index === safeVerseIdx));
    return found?.key ?? groupedSections[0]?.key ?? '';
  }, [groupedSections, safeVerseIdx]);

  const resolvedOpenSectionKey =
    openSectionKey !== null &&
    (openSectionKey === '' || groupedSections.some((g) => g.key === openSectionKey))
      ? openSectionKey
      : activeSectionKey;

  const openCollectionReader = (collectionId: string) => {
    onSelectCollection(collectionId);
    setVerseIdx(0);
    setSelectedWordIndex(0);
    setOpenSectionKey(null);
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
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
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
                  {activeCollection.name}
                </div>
                <div className="muted-meta" style={{ fontSize: '0.78rem' }}>
                  {activeCollection.eraNote}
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
              <div>
                <div className="texts-sidebar-preview">
                  <img
                    src={getCollectionImage(activeCollection.id)}
                    alt={activeCollection.name}
                  />
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--muted)', lineHeight: 1.55 }}>
                  {activeCollection.description}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {groupedSections.map((group) => {
                    const hasNamedSection = Boolean(group.section);
                    const isOpen = !hasNamedSection || resolvedOpenSectionKey === group.key;

                    const verseBoxes =
                      group.items.length > 0 ? (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 8,
                          }}
                        >
                          {group.items.map(({ verse, index }) => {
                            const isSelected = index === safeVerseIdx;
                            return (
                              <button
                                key={verse.id}
                                type="button"
                                onClick={() => {
                                  setVerseIdx(index);
                                  setSelectedWordIndex(0);
                                  setOpenSectionKey(group.key);
                                  setIsSidebarOpen(false);
                                }}
                                title={verse.reference}
                                style={{
                                  minWidth: 74,
                                  padding: '8px 14px',
                                  borderRadius: 10,
                                  border: isSelected
                                    ? '1.5px solid var(--plum)'
                                    : '1px solid var(--line)',
                                  background: isSelected ? 'var(--plum)' : 'var(--surface)',
                                  color: isSelected ? '#FAF7F2' : 'var(--plum)',
                                  fontWeight: 600,
                                  fontSize: '0.9rem',
                                  textAlign: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.16s ease',
                                }}
                              >
                                {getShortVerseLabel(verse)}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)', lineHeight: 1.5 }}>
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
                          borderRadius: 12,
                          border: isOpen ? '1.5px solid var(--plum)' : '1px solid var(--line)',
                          background: isOpen ? '#FFFFFF' : 'var(--surface)',
                          overflow: 'hidden',
                          transition: 'border-color 0.16s ease, background 0.16s ease',
                        }}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => {
                            if (isOpen) {
                              setOpenSectionKey('');
                              return;
                            }
                            setOpenSectionKey(group.key);
                            if (
                              group.items.length > 0 &&
                              !group.items.some((item) => item.index === safeVerseIdx)
                            ) {
                              setVerseIdx(group.items[0].index);
                              setSelectedWordIndex(0);
                            }
                          }}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '11px 14px',
                            background: isOpen ? 'rgba(65, 29, 58, 0.05)' : 'transparent',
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
                              gap: 8,
                              fontWeight: 700,
                              fontSize: '0.94rem',
                              letterSpacing: '0.01em',
                            }}
                          >
                            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            {group.section}
                          </span>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              padding: '2px 9px',
                              borderRadius: 999,
                              background:
                                group.items.length > 0 ? 'rgba(65, 29, 58, 0.1)' : 'rgba(110, 96, 86, 0.1)',
                              color: group.items.length > 0 ? 'var(--plum)' : 'var(--muted)',
                            }}
                          >
                            {countLabel}
                          </span>
                        </button>

                        {isOpen && (
                          <div
                            style={{
                              padding: '12px 14px',
                              borderTop: '1px solid var(--line)',
                            }}
                          >
                            {verseBoxes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--muted)',
                    marginBottom: 8,
                  }}
                >
                  {lang === 'hi' ? 'अन्य प्राचीन ग्रंथ' : 'Switch ancient text'}
                </div>
                <div className="texts-sidebar-col-list" role="tablist" aria-label="Text collections">
                  {localizedCollections.map((col) => {
                    const isActive = col.id === activeCollection.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`texts-sidebar-col-btn ${
                          isActive ? 'texts-sidebar-col-btn--active' : ''
                        }`}
                        onClick={() => {
                          onSelectCollection(col.id);
                          setVerseIdx(0);
                          setSelectedWordIndex(0);
                          setOpenSectionKey(null);
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, width: '100%' }}>
                          <img
                            src={getCollectionImage(col.id)}
                            alt=""
                            className="texts-sidebar-col-thumb"
                            decoding="async"
                          />
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem', lineHeight: 1.25 }}>
                              {col.name}
                            </span>
                            <span
                              style={{
                                fontSize: '0.74rem',
                                lineHeight: 1.3,
                                color: isActive ? 'rgba(250, 247, 242, 0.8)' : 'var(--muted)',
                              }}
                            >
                              {col.eraNote}
                            </span>
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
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
              onClick={() => setIsSidebarOpen(true)}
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
            {activeCollection.verses.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label={lang === 'hi' ? 'पिछला श्लोक' : 'Previous verse'}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', minHeight: 34 }}
                  onClick={() => {
                    setVerseIdx(
                      (i) => (i - 1 + activeCollection.verses.length) % activeCollection.verses.length
                    );
                    setSelectedWordIndex(0);
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label={lang === 'hi' ? 'अगला श्लोक' : 'Next verse'}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', minHeight: 34 }}
                  onClick={() => {
                    setVerseIdx((i) => (i + 1) % activeCollection.verses.length);
                    setSelectedWordIndex(0);
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Plum Verse Reader Card */}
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
                  ? verseAudioProgress
                    ? lang === 'hi'
                      ? `तैयारी ${Math.round(verseAudioProgress.progress * 100)}% · रोकें`
                      : `Preparing ${Math.round(verseAudioProgress.progress * 100)}% · Stop`
                    : lang === 'hi'
                    ? 'रोकें'
                    : 'Stop'
                  : lang === 'hi'
                  ? 'श्लोक सुनें'
                  : 'Listen (Sanskrit)'}
              </span>
            </button>
          </div>

          {showMobileAudioPrompt && !isVersePlaying && (
            <div
              role="status"
              style={{
                marginBottom: 14,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(232, 207, 160, 0.12)',
                border: '1px solid rgba(232, 207, 160, 0.35)',
                color: '#faf7f2',
                fontSize: '0.84rem',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span style={{ flex: '1 1 220px', lineHeight: 1.45 }}>
                {lang === 'hi'
                  ? 'पहली बार शास्त्रीय संस्कृत पाठ के लिए ~237 MB वॉइस इंजन डाउनलोड होगा (सिर्फ एक बार, फिर कैश रहेगा)।'
                  : 'First-time classical Sanskrit chant downloads the Vagdhenu voice engine (~237 MB once, then offline-cached).'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="texts-audio-btn texts-audio-btn--sm"
                  onClick={() => startVerseChant('vagdhenu')}
                >
                  {lang === 'hi' ? 'डाउनलोड करके सुनें' : 'Load & Chant'}
                </button>
                <button
                  type="button"
                  className="texts-audio-btn texts-audio-btn--subtle"
                  onClick={() => startVerseChant('quick')}
                >
                  {lang === 'hi' ? 'त्वरित आवाज़' : 'Quick Voice'}
                </button>
                <button
                  type="button"
                  className="texts-audio-btn texts-audio-btn--subtle"
                  onClick={() => setShowMobileAudioPrompt(false)}
                  aria-label={lang === 'hi' ? 'बंद करें' : 'Dismiss'}
                  style={{ padding: '4px 6px' }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {isVersePlaying && verseAudioProgress && (
            <div
              role="status"
              style={{
                marginBottom: 14,
                padding: '9px 14px',
                borderRadius: 10,
                background: 'rgba(232, 207, 160, 0.1)',
                border: '1px solid rgba(232, 207, 160, 0.28)',
                color: '#f7e6c4',
                fontSize: '0.82rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginBottom: 6,
                }}
              >
                <span>
                  {lang === 'hi'
                    ? 'शास्त्रीय संस्कृत उच्चारण तैयार हो रहा है...'
                    : verseAudioProgress.message || 'Preparing classical Sanskrit chant...'}
                </span>
                <span>{Math.round(verseAudioProgress.progress * 100)}%</span>
              </div>
              <div
                style={{
                  height: 4,
                  borderRadius: 999,
                  background: 'rgba(250, 247, 242, 0.14)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${Math.max(4, Math.min(100, Math.round(verseAudioProgress.progress * 100)))}%`,
                    background: '#e8cfa0',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            </div>
          )}

          <div className="verse-margin-rule">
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
                  <strong style={{ color: '#E8CFA0' }}>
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
                    ? lang === 'hi'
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
      </div>
    </div>
  );
};
