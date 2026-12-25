import React, { useEffect, useState } from 'react';
import { BookOpen, Compass, MapPin, Scale, Search, Sparkles } from 'lucide-react';
import { ArchiveSearchResponse, archiveApi } from '../api/client';
import { INITIAL_DEBATE_THREADS } from '../data/guideAndDebates';
import { TEXT_COLLECTIONS } from '../data/texts';
import { TRADITIONS } from '../data/traditions';
import {
  localizeCategory,
  localizeCollection,
  localizeDebateThread,
  localizeTradition,
} from '../data/translationsHi';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

interface SearchPageProps {
  query: string;
  onOpenTradition: (id: string) => void;
  onOpenCollection: (id: string) => void;
  onOpenDebate: () => void;
}

export const SearchPage: React.FC<SearchPageProps> = ({
  query,
  onOpenTradition,
  onOpenCollection,
  onOpenDebate,
}) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const q = query.trim().toLowerCase();
  const [apiSearch, setApiSearch] = useState<ArchiveSearchResponse | null>(null);

  useEffect(() => {
    if (!q) {
      setApiSearch(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      archiveApi
        .search(query.trim(), lang)
        .then((res) => {
          if (!cancelled) {
            setApiSearch(res);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setApiSearch(null);
          }
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, q, lang]);

  const fallbackTraditions = TRADITIONS.filter((raw) => {
    const hi = localizeTradition(raw, 'hi');
    return [
      raw.title,
      raw.hindiTitle,
      raw.sanskritOrLocalTerm,
      raw.shortSummary,
      hi.title,
      hi.shortSummary,
      ...raw.claims.map((c) => `${c.claim} ${c.citation}`),
      ...hi.claims.map((c) => `${c.claim} ${c.citation}`),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  }).map((raw) => localizeTradition(raw, lang));

  const fallbackTexts = TEXT_COLLECTIONS.filter((raw) => {
    const hi = localizeCollection(raw, 'hi');
    return [
      raw.name,
      raw.description,
      hi.name,
      hi.description,
      ...raw.verses.map(
        (v) => `${v.reference} ${v.devanagari} ${v.transliteration} ${v.lineMeaning} ${v.context}`
      ),
      ...hi.verses.map((v) => `${v.lineMeaning} ${v.context}`),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  }).map((raw) => localizeCollection(raw, lang));

  const matchingTraditions =
    apiSearch && apiSearch.traditions.length > 0 ? apiSearch.traditions : fallbackTraditions;
  const matchingTexts = apiSearch ? apiSearch.texts : fallbackTexts;

  const fallbackDebates = INITIAL_DEBATE_THREADS.map((raw) => {
    const display = localizeDebateThread(raw, lang);
    const hi = localizeDebateThread(raw, 'hi');
    return {
      id: raw.id,
      title: display.mainHeading,
      detail: display.critique.body,
      citation: display.critique.citation ?? '',
      kind: t.nav.todaysDebate,
      searchable: `${raw.mainHeading} ${raw.critique.body} ${hi.mainHeading} ${hi.critique.body}`,
    };
  }).filter((item) => item.searchable.toLowerCase().includes(q));

  const matchingDebates =
    apiSearch && apiSearch.debates
      ? apiSearch.debates.map((item) => ({
          id: item.id,
          title: item.mainHeading,
          detail: item.critique?.body ?? '',
          citation: item.critique?.citation ?? '',
          kind: t.nav.todaysDebate,
        }))
      : fallbackDebates;

  const matchingRegional = apiSearch?.regionalTraditions ?? [];
  const matchingDyk = apiSearch?.didYouKnow ?? [];

  const totalMatches =
    matchingTraditions.length +
    matchingRegional.length +
    matchingDyk.length +
    matchingTexts.length +
    matchingDebates.length;

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      <header style={{ marginBottom: 24 }}>
        <span className="section-eyebrow">
          <Search size={13} /> {t.search.eyebrow}
        </span>
        <h1 className="display-heading" style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.5rem)' }}>
          {q ? `${t.search.resultsFor} “${query.trim()}”` : t.search.defaultHeading}
        </h1>
        <p className="lead-copy">
          {lang === 'hi'
            ? q
              ? `परंपराओं, प्राचीन ग्रंथों और बहसों में ${totalMatches} परिणाम मिले।`
              : 'रीति-रिवाजों, श्लोकों और बहसों को खोजने के लिए ऊपर खोजें में टाइप करें।'
            : q
              ? `Found ${totalMatches} matching ${totalMatches === 1 ? 'entry' : 'entries'} across traditions, ancient texts, and debates.`
              : 'Type in the top search bar to filter customs, Sanskrit lines, and debates.'}
        </p>
      </header>

      {totalMatches === 0 && (
        <div className="paper-card" style={{ padding: '26px 28px' }}>
          <h2 className="section-heading" style={{ fontSize: '1.35rem' }}>
            {t.search.noMatchTitle}
          </h2>
          <p className="muted-meta" style={{ marginBottom: 0 }}>
            {t.search.noMatchHint}
          </p>
        </div>
      )}

      {matchingTraditions.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <h2
            className="section-heading"
            style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Compass size={18} /> {t.search.traditionsGroup} ({matchingTraditions.length})
          </h2>
          <div className="two-col-grid">
            {matchingTraditions.map((item) => (
              <button
                key={item.id}
                type="button"
                className="paper-card paper-card--interactive"
                style={{ padding: '18px 20px', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => onOpenTradition(item.id)}
              >
                <span className="ev-badge ev-badge--neutral" style={{ marginBottom: 8 }}>
                  {localizeCategory(item.category, lang)}
                </span>
                <div style={{ fontWeight: 600, fontSize: '1.03rem', color: 'var(--ink)' }}>
                  {item.title}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.89rem', color: 'var(--muted)' }}>
                  {item.shortSummary}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {matchingRegional.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <h2
            className="section-heading"
            style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <MapPin size={18} />{' '}
            {lang === 'hi'
              ? `राज्य एवं क्षेत्रीय परंपराएँ (${matchingRegional.length})`
              : `Regional Traditions & Food/Clothing (${matchingRegional.length})`}
          </h2>
          <div className="two-col-grid">
            {matchingRegional.map((item) => (
              <button
                key={item.id}
                type="button"
                className="paper-card paper-card--interactive"
                style={{ padding: '18px 20px', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => onOpenTradition(item.id)}
              >
                <span className="ev-badge ev-badge--neutral" style={{ marginBottom: 8 }}>
                  {item.region} • {item.domain}
                </span>
                <div style={{ fontWeight: 600, fontSize: '1.03rem', color: 'var(--ink)' }}>
                  {item.title}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.89rem', color: 'var(--muted)' }}>
                  {item.overview.replace(/\*+/g, '').slice(0, 145)}...
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {matchingDyk.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <h2
            className="section-heading"
            style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Sparkles size={18} />{' '}
            {lang === 'hi'
              ? `क्या आप जानते हैं? (${matchingDyk.length})`
              : `Did You Know? (${matchingDyk.length})`}
          </h2>
          <div className="two-col-grid">
            {matchingDyk.map((item) => (
              <div key={item.id} className="paper-card" style={{ padding: '18px 20px' }}>
                <span className="ev-badge ev-badge--neutral" style={{ marginBottom: 8 }}>
                  {item.category} • {item.region}
                </span>
                <div style={{ fontWeight: 600, fontSize: '1.02rem', color: 'var(--ink)' }}>
                  {item.title}
                </div>
                <p style={{ margin: '6px 0 6px', fontSize: '0.89rem', color: 'var(--ink)' }}>
                  {item.fact}
                </p>
                <div className="claim-citation">
                  <strong>{t.search.citationLabel}</strong>
                  <span>{item.source}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {matchingTexts.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <h2
            className="section-heading"
            style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <BookOpen size={18} /> {t.search.textsGroup} ({matchingTexts.length})
          </h2>
          <div className="two-col-grid">
            {matchingTexts.map((col) => (
              <button
                key={col.id}
                type="button"
                className="paper-card paper-card--interactive"
                style={{ padding: '18px 20px', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => onOpenCollection(col.id)}
              >
                <span className="ev-badge ev-badge--neutral" style={{ marginBottom: 8 }}>
                  {col.eraNote}
                </span>
                <div style={{ fontWeight: 600, fontSize: '1.03rem', color: 'var(--ink)' }}>
                  {col.name}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.89rem', color: 'var(--muted)' }}>
                  {col.description}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {matchingDebates.length > 0 && (
        <section>
          <h2
            className="section-heading"
            style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Scale size={18} /> {t.search.mythsDebatesGroup} ({matchingDebates.length})
          </h2>
          <div className="two-col-grid">
            {matchingDebates.map((item) => (
              <button
                key={item.id}
                type="button"
                className="paper-card paper-card--interactive"
                style={{ padding: '18px 20px', textAlign: 'left', cursor: 'pointer' }}
                onClick={onOpenDebate}
              >
                <span className="ev-badge ev-badge--neutral" style={{ marginBottom: 8 }}>
                  {item.kind}
                </span>
                <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--ink)' }}>
                  {item.title}
                </div>
                <p style={{ margin: '6px 0 8px', fontSize: '0.89rem', color: 'var(--muted)' }}>
                  {item.detail}
                </p>
                {item.citation && (
                  <div className="claim-citation">
                    <strong>{t.search.citationLabel}</strong>
                    <span>{item.citation}</span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
