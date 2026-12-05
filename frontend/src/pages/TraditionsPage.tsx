import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, History, Quote, ShieldAlert } from 'lucide-react';
import { archiveApi } from '../api/client';
import { AddOwnStorySection } from '../components/AddOwnStorySection';
import { DiyaIcon } from '../components/CulturalIcons';
import { EvidenceBadge } from '../components/EvidenceBadge';
import { TRADITIONS, TraditionEntry } from '../data/traditions';
import { localizeCategory, localizeTradition } from '../data/translationsHi';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

interface TraditionsPageProps {
  selectedTraditionId: string;
  onSelectTradition: (id: string) => void;
}

const CATEGORIES: Array<'All' | TraditionEntry['category']> = [
  'All',
  'Daily Ritual',
  'Social Etiquette',
  'Sacred Space',
  'Festival & Vow',
];

export const TraditionsPage: React.FC<TraditionsPageProps> = ({
  selectedTraditionId,
  onSelectTradition,
}) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const [activeCategory, setActiveCategory] = useState<'All' | TraditionEntry['category']>('All');
  const [apiTraditions, setApiTraditions] = useState<TraditionEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    archiveApi
      .getTraditions(lang)
      .then((res) => {
        if (!cancelled) {
          setApiTraditions(res.results.length > 0 ? res.results : null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiTraditions(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const localizedList = useMemo(
    () => apiTraditions ?? TRADITIONS.map((item) => localizeTradition(item, lang)),
    [apiTraditions, lang]
  );

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return localizedList;
    return localizedList.filter((item) => item.category === activeCategory);
  }, [activeCategory, localizedList]);

  const current =
    filtered.find((item) => item.id === selectedTraditionId) ??
    localizedList.find((item) => item.id === selectedTraditionId) ??
    filtered[0];

  const getCategoryButtonLabel = (cat: 'All' | TraditionEntry['category']) => {
    if (cat === 'All') return t.traditions.categories.all;
    return localizeCategory(cat, lang);
  };

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      <header style={{ marginBottom: 24 }}>
        <span className="section-eyebrow">{t.traditions.eyebrow}</span>
        <h1 className="display-heading" style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.7rem)' }}>
          {t.traditions.heading}
        </h1>
        <p className="lead-copy">{t.traditions.lead}</p>

        <div className="filter-chip-row" style={{ marginTop: 18 }}>
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`filter-chip ${activeCategory === category ? 'filter-chip--active' : ''}`}
              onClick={() => {
                setActiveCategory(category);
                const firstMatch =
                  category === 'All'
                    ? localizedList[0]
                    : localizedList.find((item) => item.category === category);
                if (firstMatch) onSelectTradition(firstMatch.id);
              }}
            >
              {getCategoryButtonLabel(category)}
            </button>
          ))}
        </div>
      </header>

      <div className="traditions-layout">
        {/* Sidebar list */}
        <aside className="tradition-list" aria-label="Traditions list">
          {filtered.map((item) => {
            const active = current?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`tradition-item-btn ${active ? 'tradition-item-btn--active' : ''}`}
                onClick={() => onSelectTradition(item.id)}
              >
                <div style={{ fontWeight: 600, fontSize: '0.97rem', marginBottom: 3 }}>
                  {item.title}
                </div>
                <div className="muted-meta" style={{ fontSize: '0.8rem' }}>
                  <span>{lang === 'en' ? item.hindiTitle : item.sanskritOrLocalTerm}</span> •{' '}
                  {localizeCategory(item.category, lang)}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Detailed 4-pillar explanation */}
        {current && (
          <article className="paper-card" style={{ overflow: 'hidden' }}>
            <div className="tradition-preview-banner">
              <img
                src="/images/hoysaleswara-carving.jpg"
                alt="Stone frieze carving detail from Hoysaleswara Temple, Karnataka"
              />
              <span className="saffron-tag">{localizeCategory(current.category, lang)}</span>
              <span
                style={{
                  color: 'rgba(250, 247, 242, 0.9)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {current.sanskritOrLocalTerm}
              </span>
            </div>

            <div style={{ padding: '24px 28px 28px' }}>
              <div
                style={{
                  paddingBottom: 16,
                  borderBottom: '1px solid var(--line)',
                }}
              >
                <div className="muted-meta" style={{ fontWeight: 600, letterSpacing: '0.02em' }}>
                  <span className="devanagari-text">{current.hindiTitle}</span>
                </div>
                <h2 className="section-heading" style={{ marginTop: 4, marginBottom: 6 }}>
                  {current.title}
                </h2>
                <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.55 }}>
                  {current.shortSummary}
                </p>
              </div>

              {/* 1. Then & 2. Now */}
              <div className="two-col-grid" style={{ marginTop: 18 }}>
                <section className="pillar-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <History size={17} color="var(--plum)" />
                    <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--ink)' }}>
                      {t.traditions.thenHeading}
                    </h3>
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: '0.92rem', lineHeight: 1.55 }}>
                    {current.then.summary}
                  </p>
                  <div className="claim-citation">
                    <strong>{t.traditions.citationLabel}</strong>
                    <span>{current.then.citation}</span>
                  </div>
                </section>

                <section className="pillar-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <DiyaIcon size={18} />
                    <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--ink)' }}>
                      {t.traditions.nowHeading}
                    </h3>
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: '0.92rem', lineHeight: 1.55 }}>
                    {current.now.summary}
                  </p>
                  <div className="claim-citation">
                    <strong>{t.traditions.shiftLabel}</strong>
                    <span>{current.now.shiftNote}</span>
                  </div>
                </section>
              </div>

              {/* 3. Claim-by-claim evidence */}
              <section style={{ marginTop: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <BookMarked size={18} color="var(--plum)" />
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--ink)' }}>
                    {t.traditions.evidenceHeading}
                  </h3>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {current.claims.map((item) => (
                    <div key={item.id} className="claim-row">
                      <div className="claim-header">
                        <strong style={{ fontSize: '0.95rem', color: 'var(--ink)' }}>
                          {item.claim}
                        </strong>
                        <EvidenceBadge level={item.level} labelOverride={item.labelOverride} />
                      </div>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.55 }}>
                        {item.explanation}
                      </p>
                      <div className="claim-citation">
                        <strong>{t.traditions.citationLabel}</strong>
                        <span>{item.citation}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Myth check */}
              <section
                className="claim-row"
                style={{
                  marginTop: 20,
                  background: 'var(--ev-unsupported-bg)',
                  borderColor: 'rgba(178, 58, 72, 0.25)',
                }}
              >
                <div className="claim-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShieldAlert size={17} color="var(--ev-unsupported)" />
                    <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--ev-unsupported)' }}>
                      {t.traditions.mythCheckHeading}
                    </h3>
                  </div>
                  <EvidenceBadge level="Unsupported" labelOverride={t.evidence.debunkedClaim} />
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.93rem',
                    fontStyle: 'italic',
                    color: 'var(--ev-unsupported)',
                    fontWeight: 600,
                  }}
                >
                  {current.mythCheck.popularMyth}
                </p>
                <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.55, color: 'var(--ink)' }}>
                  {current.mythCheck.reality}
                </p>
                <div className="claim-citation" style={{ borderTopColor: 'rgba(178, 58, 72, 0.18)' }}>
                  <strong>{t.traditions.citationLabel}</strong>
                  <span>{current.mythCheck.citation}</span>
                </div>
              </section>

              {/* Living Story */}
              <section
                style={{
                  marginTop: 20,
                  padding: '16px 20px',
                  borderRadius: 12,
                  background: 'var(--paper)',
                  border: '1px solid var(--line)',
                  borderLeft: '3px solid var(--brass)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
                  <Quote size={19} color="var(--brass)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase',
                        color: 'var(--plum)',
                      }}
                    >
                      {t.traditions.livingStoryTag}
                    </span>
                    <p style={{ margin: '5px 0 5px', fontSize: '0.95rem', lineHeight: 1.55 }}>
                      {lang === 'en' ? (
                        <>
                          <span className="drop-cap drop-cap--plum">
                            {current.livingStory.quote.charAt(0)}
                          </span>
                          {current.livingStory.quote.slice(1)}”
                        </>
                      ) : (
                        <>“{current.livingStory.quote}”</>
                      )}
                    </p>
                    <span className="muted-meta" style={{ clear: 'both', display: 'block' }}>
                      — {current.livingStory.elderName}, {current.livingStory.region}
                    </span>
                  </div>
                </div>
              </section>

              <div style={{ marginTop: 18 }}>
                <AddOwnStorySection traditionId={current.id} compact />
              </div>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};
