import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Info, Layers } from 'lucide-react';
import { archiveApi } from '../api/client';
import { FolioCorners } from '../components/FolioCorners';
import { TEXT_COLLECTIONS, TextCollection, VerseEntry } from '../data/texts';
import { localizeCollection } from '../data/translationsHi';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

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

interface TextsPageProps {
  selectedCollectionId: string;
  onSelectCollection: (id: string) => void;
}

export const TextsPage: React.FC<TextsPageProps> = ({
  selectedCollectionId,
  onSelectCollection,
}) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const [apiCollections, setApiCollections] = useState<TextCollection[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    archiveApi
      .getTexts(lang)
      .then((res) => {
        if (!cancelled && res.results.length > 0) {
          setApiCollections(res.results);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiCollections(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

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
      </header>

      {/* 8-collection selector */}
      <div className="text-collection-grid" role="tablist" aria-label="Text collections">
        {localizedCollections.map((col) => {
          const isActive = col.id === activeCollection.id;
          return (
            <button
              key={col.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`collection-pill-btn ${isActive ? 'collection-pill-btn--active' : ''}`}
              onClick={() => {
                onSelectCollection(col.id);
                setVerseIdx(0);
                setSelectedWordIndex(0);
                setOpenSectionKey(null);
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>{col.name}</div>
              <div
                style={{
                  fontSize: '0.78rem',
                  marginTop: 3,
                  color: isActive ? 'rgba(250, 247, 242, 0.78)' : 'var(--muted)',
                }}
              >
                {col.eraNote}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main reader */}
      <div className="two-col-grid" style={{ gridTemplateColumns: '0.92fr 1.25fr', alignItems: 'start' }}>
        <section className="paper-card" style={{ padding: '22px 24px' }}>
          <span className="ev-badge ev-badge--neutral" style={{ marginBottom: 10 }}>
            {activeCollection.eraNote}
          </span>
          <h2 className="section-heading" style={{ fontSize: '1.55rem' }}>
            {activeCollection.name}
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: '0.93rem', color: 'var(--muted)', lineHeight: 1.55 }}>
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
        </section>

        {/* Plum Verse Reader Card */}
        <article className="plum-panel" style={{ padding: '26px 28px' }}>
          <FolioCorners />
          <div className="plum-archive-layer">
            <img
              src="/images/rigveda-manuscript.jpg"
              alt="Devanagari Rigveda manuscript page"
              className="plum-archive-img"
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <span style={{ fontSize: '0.86rem', color: 'rgba(250,247,242,0.8)', fontWeight: 500 }}>
              {activeVerse.reference}
            </span>
          </div>

          <div className="verse-margin-rule">
            <p
              className="devanagari-text"
              style={{
                margin: lang === 'hi' ? 0 : '0 0 8px',
                fontSize: 'clamp(1.75rem, 2.5vw, 2.25rem)',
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
                fontSize: '0.76rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'rgba(250,247,242,0.68)',
                marginBottom: 8,
              }}
            >
              {t.texts.tapWordPrompt}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {activeVerse.wordMeanings.map((item, idx) => {
                const isWordActive = selectedWordIndex === idx;
                return (
                  <button
                    key={`${item.word}-${idx}`}
                    type="button"
                    onClick={() => setSelectedWordIndex(idx)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      border: isWordActive
                        ? '1px solid var(--brass)'
                        : '1px solid rgba(250,247,242,0.22)',
                      background: isWordActive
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
                }}
              >
                <strong style={{ color: '#E8CFA0' }}>
                  {activeVerse.wordMeanings[selectedWordIndex].word}:
                </strong>{' '}
                {activeVerse.wordMeanings[selectedWordIndex].meaning}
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
            <div style={{ fontSize: '0.8rem', color: '#E8CFA0', fontWeight: 600, marginBottom: 4 }}>
              {t.texts.lineMeaning}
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
