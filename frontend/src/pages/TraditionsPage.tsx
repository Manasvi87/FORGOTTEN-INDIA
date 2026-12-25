import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, Compass, History, MapPin, Quote, ShieldAlert, Sparkles } from 'lucide-react';
import { RegionalTraditionDto } from '../api/client';
import { AddOwnStorySection } from '../components/AddOwnStorySection';
import { DiyaIcon } from '../components/CulturalIcons';
import { EvidenceBadge } from '../components/EvidenceBadge';
import { TRADITIONS, TraditionEntry } from '../data/traditions';
import { localizeCategory, localizeTradition } from '../data/translationsHi';
import { useArchiveData } from '../i18n/ArchiveDataContext';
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

type RegionalDomainFilter = 'all' | RegionalTraditionDto['domain'];

function renderFormattedInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isRegionalSlug(slug: string): boolean {
  return (
    slug.startsWith('rituals-') ||
    slug.startsWith('food-') ||
    slug.startsWith('clothing-') ||
    slug.startsWith('overview-')
  );
}

export const TraditionsPage: React.FC<TraditionsPageProps> = ({
  selectedTraditionId,
  onSelectTradition,
}) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const { traditions: apiTraditions, regionalTraditions: apiRegional } = useArchiveData();

  const [viewMode, setViewMode] = useState<'evidence' | 'regional'>(() =>
    isRegionalSlug(selectedTraditionId) ? 'regional' : 'evidence'
  );
  const [activeCategory, setActiveCategory] = useState<'All' | TraditionEntry['category']>('All');
  const [regionalDomain, setRegionalDomain] = useState<RegionalDomainFilter>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedRegionalId, setSelectedRegionalId] = useState<string>(() =>
    isRegionalSlug(selectedTraditionId) ? selectedTraditionId : ''
  );

  useEffect(() => {
    if (isRegionalSlug(selectedTraditionId)) {
      setViewMode('regional');
      setSelectedRegionalId(selectedTraditionId);
    } else if (selectedTraditionId) {
      setViewMode('evidence');
    }
  }, [selectedTraditionId]);

  const localizedList = useMemo(
    () => apiTraditions ?? TRADITIONS.map((item) => localizeTradition(item, lang)),
    [apiTraditions, lang]
  );

  const filteredEvidence = useMemo(() => {
    if (activeCategory === 'All') return localizedList;
    return localizedList.filter((item) => item.category === activeCategory);
  }, [activeCategory, localizedList]);

  const currentEvidence =
    filteredEvidence.find((item) => item.id === selectedTraditionId) ??
    localizedList.find((item) => item.id === selectedTraditionId) ??
    filteredEvidence[0];

  const regionalList = useMemo(() => apiRegional ?? [], [apiRegional]);

  const availableRegions = useMemo(() => {
    const unique = Array.from(new Set(regionalList.map((r) => r.region).filter(Boolean)));
    const sorted = unique.filter((r) => r !== 'Pan-Indian').sort((a, b) => a.localeCompare(b));
    return unique.includes('Pan-Indian') ? ['Pan-Indian', ...sorted] : sorted;
  }, [regionalList]);

  const filteredRegional = useMemo(() => {
    return regionalList.filter((item) => {
      if (regionalDomain !== 'all' && item.domain !== regionalDomain) return false;
      if (selectedRegion !== 'All' && item.region !== selectedRegion) return false;
      return true;
    });
  }, [regionalList, regionalDomain, selectedRegion]);

  const currentRegional =
    filteredRegional.find((item) => item.id === selectedRegionalId) ??
    regionalList.find((item) => item.id === selectedRegionalId) ??
    filteredRegional[0];

  const getCategoryButtonLabel = (cat: 'All' | TraditionEntry['category']) => {
    if (cat === 'All') return t.traditions.categories.all;
    return localizeCategory(cat, lang);
  };

  const getDomainLabel = (domain: RegionalDomainFilter) => {
    if (lang === 'hi') {
      if (domain === 'all') return 'सभी';
      if (domain === 'rituals') return 'रीति-रिवाज';
      if (domain === 'food') return 'पारंपरिक भोजन';
      if (domain === 'clothing') return 'पारंपरिक वेशभूषा';
      return 'सामान्य मार्गदर्शिका';
    }
    if (domain === 'all') return 'All Topics';
    if (domain === 'rituals') return 'Rituals';
    if (domain === 'food') return 'Food';
    if (domain === 'clothing') return 'Clothing';
    return 'Pan-Indian Guides';
  };

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      <header style={{ marginBottom: 24 }}>
        <span className="section-eyebrow">{t.traditions.eyebrow}</span>
        <h1 className="display-heading" style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.7rem)' }}>
          {t.traditions.heading}
        </h1>
        <p className="lead-copy">{t.traditions.lead}</p>

        {/* Primary Explorer Switcher: Evidence & Myth Checks vs 36-State Cultural Archive */}
        <div className="filter-chip-row" style={{ marginTop: 18 }}>
          <button
            type="button"
            className={`filter-chip ${viewMode === 'evidence' ? 'filter-chip--active' : ''}`}
            onClick={() => setViewMode('evidence')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <BookMarked size={14} />
            {lang === 'hi'
              ? `साक्ष्य एवं मिथक जांच (${localizedList.length})`
              : `Evidence & Myth Checks (${localizedList.length})`}
          </button>
          <button
            type="button"
            className={`filter-chip ${viewMode === 'regional' ? 'filter-chip--active' : ''}`}
            onClick={() => setViewMode('regional')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Compass size={14} />
            {lang === 'hi'
              ? `राज्य एवं केंद्रशासित परंपराएँ (${regionalList.length})`
              : `36 States & UT Archive (${regionalList.length})`}
          </button>
        </div>

        {viewMode === 'evidence' ? (
          <div className="filter-chip-row" style={{ marginTop: 12 }}>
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
        ) : (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 12,
            }}
          >
            <div className="filter-chip-row">
              {(['all', 'rituals', 'food', 'clothing', 'overview'] as RegionalDomainFilter[]).map(
                (dom) => (
                  <button
                    key={dom}
                    type="button"
                    className={`filter-chip ${regionalDomain === dom ? 'filter-chip--active' : ''}`}
                    onClick={() => setRegionalDomain(dom)}
                  >
                    {getDomainLabel(dom)}
                  </button>
                )
              )}
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.88rem',
                fontWeight: 600,
                color: 'var(--ink)',
              }}
            >
              <MapPin size={15} color="var(--plum)" />
              <span>{lang === 'hi' ? 'राज्य / क्षेत्र:' : 'State / Region:'}</span>
              <select
                aria-label="Filter by state or region"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--ink)',
                  fontSize: '0.86rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <option value="All">
                  {lang === 'hi' ? 'सभी राज्य और केंद्रशासित प्रदेश' : 'All Regions (36 States & UTs)'}
                </option>
                {availableRegions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </header>

      {viewMode === 'evidence' ? (
        <div className="traditions-layout">
          <aside className="tradition-list" aria-label="Traditions list">
            {filteredEvidence.map((item) => {
              const active = currentEvidence?.id === item.id;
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

          {currentEvidence && (
            <article className="paper-card" style={{ overflow: 'hidden' }}>
              <div className="tradition-preview-banner">
                <img
                  src="/images/hoysaleswara-carving.jpg"
                  alt="Stone frieze carving detail from Hoysaleswara Temple, Karnataka"
                />
                <span className="saffron-tag">{localizeCategory(currentEvidence.category, lang)}</span>
                <span
                  style={{
                    color: 'rgba(250, 247, 242, 0.9)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  {currentEvidence.sanskritOrLocalTerm}
                </span>
              </div>

              <div className="traditions-detail-body">
                <div
                  style={{
                    paddingBottom: 16,
                    borderBottom: '1px solid var(--line)',
                  }}
                >
                  <div className="muted-meta" style={{ fontWeight: 600, letterSpacing: '0.02em' }}>
                    <span className="devanagari-text">{currentEvidence.hindiTitle}</span>
                  </div>
                  <h2 className="section-heading" style={{ marginTop: 4, marginBottom: 6 }}>
                    {currentEvidence.title}
                  </h2>
                  <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.55 }}>
                    {currentEvidence.shortSummary}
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
                      {currentEvidence.then.summary}
                    </p>
                    <div className="claim-citation">
                      <strong>{t.traditions.citationLabel}</strong>
                      <span>{currentEvidence.then.citation}</span>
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
                      {currentEvidence.now.summary}
                    </p>
                    <div className="claim-citation">
                      <strong>{t.traditions.shiftLabel}</strong>
                      <span>{currentEvidence.now.shiftNote}</span>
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
                    {currentEvidence.claims.map((item) => (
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
                    {currentEvidence.mythCheck.popularMyth}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.55, color: 'var(--ink)' }}>
                    {currentEvidence.mythCheck.reality}
                  </p>
                  <div className="claim-citation" style={{ borderTopColor: 'rgba(178, 58, 72, 0.18)' }}>
                    <strong>{t.traditions.citationLabel}</strong>
                    <span>{currentEvidence.mythCheck.citation}</span>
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
                              {currentEvidence.livingStory.quote.charAt(0)}
                            </span>
                            {currentEvidence.livingStory.quote.slice(1)}”
                          </>
                        ) : (
                          <>“{currentEvidence.livingStory.quote}”</>
                        )}
                      </p>
                      <span className="muted-meta" style={{ clear: 'both', display: 'block' }}>
                        — {currentEvidence.livingStory.elderName}, {currentEvidence.livingStory.region}
                      </span>
                    </div>
                  </div>
                </section>

                <div style={{ marginTop: 18 }}>
                  <AddOwnStorySection traditionId={currentEvidence.id} compact />
                </div>
              </div>
            </article>
          )}
        </div>
      ) : (
        <div className="traditions-layout">
          <aside
            className="tradition-list"
            aria-label="Regional traditions list"
            style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: 4 }}
          >
            {filteredRegional.length === 0 ? (
              <div className="paper-card" style={{ padding: 16 }}>
                <span className="muted-meta">
                  {lang === 'hi'
                    ? 'डेटाबेस से क्षेत्रीय परंपराएँ लोड हो रही हैं...'
                    : 'Loading regional archive records from database...'}
                </span>
              </div>
            ) : (
              filteredRegional.map((item) => {
                const active = currentRegional?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`tradition-item-btn ${active ? 'tradition-item-btn--active' : ''}`}
                    onClick={() => setSelectedRegionalId(item.id)}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: 3 }}>
                      {item.title}
                    </div>
                    <div className="muted-meta" style={{ fontSize: '0.79rem' }}>
                      <span>{item.region}</span> • {getDomainLabel(item.domain)}
                    </div>
                  </button>
                );
              })
            )}
          </aside>

          {currentRegional && (
            <article className="paper-card" style={{ overflow: 'hidden' }}>
              <div className="tradition-preview-banner">
                <img
                  src="/images/hoysaleswara-carving.jpg"
                  alt="Stone frieze carving detail from Hoysaleswara Temple, Karnataka"
                />
                <span className="saffron-tag">{getDomainLabel(currentRegional.domain)}</span>
                <span
                  style={{
                    color: 'rgba(250, 247, 242, 0.92)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  {currentRegional.region}
                </span>
              </div>

              <div className="traditions-detail-body">
                <div style={{ paddingBottom: 16, borderBottom: '1px solid var(--line)' }}>
                  {currentRegional.alsoKnown && (
                    <div className="muted-meta" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                      {currentRegional.alsoKnown}
                    </div>
                  )}
                  <h2 className="section-heading" style={{ marginTop: 6, marginBottom: 8 }}>
                    {currentRegional.title}
                  </h2>
                  <p style={{ margin: 0, color: 'var(--ink)', lineHeight: 1.65, fontSize: '0.96rem' }}>
                    {renderFormattedInline(currentRegional.overview)}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 20 }}>
                  {currentRegional.sections.map((sec) => (
                    <section key={sec.heading} className="pillar-box">
                      <h3
                        style={{
                          margin: '0 0 8px',
                          fontSize: '1.04rem',
                          color: 'var(--plum)',
                        }}
                      >
                        {sec.heading}
                      </h3>
                      <p
                        style={{
                          margin: 0,
                          fontSize: '0.93rem',
                          lineHeight: 1.65,
                          color: 'var(--ink)',
                        }}
                      >
                        {renderFormattedInline(sec.body)}
                      </p>
                    </section>
                  ))}
                </div>

                {(currentRegional.relatedPages || currentRegional.sourceFile) && (
                  <div
                    className="claim-citation"
                    style={{
                      marginTop: 20,
                      paddingTop: 14,
                      borderTop: '1px solid var(--line)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    {currentRegional.relatedPages && (
                      <span>
                        <strong>{lang === 'hi' ? 'संबंधित विषय: ' : 'See also: '}</strong>
                        {currentRegional.relatedPages}
                      </span>
                    )}
                    <span className="muted-meta" style={{ fontSize: '0.78rem' }}>
                      DB Source: {currentRegional.sourceFile}
                    </span>
                  </div>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
