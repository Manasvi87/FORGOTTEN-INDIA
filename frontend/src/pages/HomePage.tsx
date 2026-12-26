import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Share2,
} from 'lucide-react';
import { AddOwnStorySection } from '../components/AddOwnStorySection';
import {
  DiyaIcon,
  PothiIcon,
  ScalesLotusIcon,
  TempleArchIcon,
} from '../components/CulturalIcons';
import { EvidenceBadge } from '../components/EvidenceBadge';
import { FolioCorners } from '../components/FolioCorners';
import { FriezeBorder } from '../components/FriezeBorder';
import { PageId } from '../components/Navbar';
import { SHLOKAS_OF_THE_DAY, ShlokaOfDay } from '../data/guideAndDebates';
import { TRADITIONS } from '../data/traditions';
import {
  localizeCategory,
  localizeShloka,
  localizeTradition,
} from '../data/translationsHi';
import { useArchiveData } from '../i18n/ArchiveDataContext';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onSelectTradition: (traditionId: string) => void;
}

function getLocalDayIndex(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

function formatSpotlightDate(date: Date, lang: 'en' | 'hi'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onSelectTradition }) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const {
    texts: apiTexts,
    shlokas: apiShlokas,
    traditions: apiTraditions,
    didYouKnow: apiDidYouKnow,
  } = useArchiveData();
  const [today, setToday] = useState<Date>(() => new Date());
  const [demoIndex, setDemoIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  // Roll over automatically if a tab stays open past local midnight.
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timer = window.setTimeout(() => setToday(new Date()), delay);
    return () => window.clearTimeout(timer);
  }, [today]);

  const dayIndex = getLocalDayIndex(today);
  const formattedToday = formatSpotlightDate(today, lang);

  const shlokaPool = useMemo<ShlokaOfDay[]>(() => {
    const base = apiShlokas ?? SHLOKAS_OF_THE_DAY.map((s) => localizeShloka(s, lang));
    const seen = new Set(base.map((s) => s.devanagariLine.trim()));
    const merged: ShlokaOfDay[] = [...base];

    if (apiTexts && apiTexts.length > 0) {
      const maxVerses = Math.max(...apiTexts.map((c) => c.verses.length));
      for (let vIdx = 0; vIdx < maxVerses && merged.length < 180; vIdx += 1) {
        for (const col of apiTexts) {
          const v = col.verses[vIdx];
          if (!v) continue;
          const dev = (v.devanagari || '').trim();
          if (!dev || seen.has(dev)) continue;
          seen.add(dev);
          merged.push({
            id: v.id,
            dateLabel: formattedToday,
            didYouKnow: v.versionNote || '',
            source: v.reference,
            devanagariLine: dev,
            sanskritLine: v.transliteration,
            meaning: v.lineMeaning,
            context: v.context,
          });
        }
      }
    }
    return merged;
  }, [apiShlokas, apiTexts, formattedToday, lang]);

  const dykList = apiDidYouKnow ?? [];
  const sourceTraditions = apiTraditions ?? TRADITIONS.map((item) => localizeTradition(item, lang));

  const cycleNumber = Math.floor(dayIndex / 3);
  const rawSlot = dayIndex % 3;
  const activeKind: 'shloka' | 'fact' | 'tradition' =
    rawSlot === 1 && dykList.length === 0
      ? dayIndex % 2 === 0
        ? 'shloka'
        : 'tradition'
      : rawSlot === 0
      ? 'shloka'
      : rawSlot === 1
      ? 'fact'
      : 'tradition';

  const activeShloka = shlokaPool[cycleNumber % shlokaPool.length];
  const activeDyk =
    dykList.length > 0 ? dykList[cycleNumber % dykList.length] : null;
  const activeSpotlightTradition =
    sourceTraditions[(cycleNumber + 3) % sourceTraditions.length];

  const heroTraditions = sourceTraditions.slice(0, 3);
  const safeDemoIdx = demoIndex < heroTraditions.length ? demoIndex : 0;
  const demoTradition = heroTraditions[safeDemoIdx];
  const supportedClaim =
    demoTradition.claims.find((c) => c.level === 'Supported') ?? demoTradition.claims[0];
  const debunkedClaim =
    demoTradition.claims.find((c) => c.level === 'Unsupported') ??
    demoTradition.claims[demoTradition.claims.length - 1];
  const livingTradition = sourceTraditions[0];
  const quoteText = livingTradition.livingStory.quote;
  const quoteFirstChar = quoteText.charAt(0);
  const quoteRest = quoteText.slice(1);
  const shlokaDevanagariDisplay = activeShloka.devanagariLine.endsWith('॥')
    ? activeShloka.devanagariLine
    : `${activeShloka.devanagariLine} ॥`;

  const spotlightTraditionSource =
    activeSpotlightTradition.claims[0]?.citation || activeSpotlightTradition.then.citation;
  const spotlightSourceText =
    activeKind === 'fact' && activeDyk
      ? activeDyk.source
      : activeKind === 'tradition'
      ? spotlightTraditionSource
      : activeShloka.source;

  const spotlightBadgeLabel =
    activeKind === 'fact'
      ? lang === 'hi'
        ? 'दैनिक तथ्य'
        : 'Daily Fact'
      : activeKind === 'tradition'
      ? lang === 'hi'
        ? 'दैनिक परंपरा'
        : 'Daily Tradition'
      : lang === 'hi'
      ? 'दैनिक श्लोक'
      : 'Daily Shloka';

  const handleCopyShareCard = async () => {
    const text =
      activeKind === 'fact' && activeDyk
        ? `${activeDyk.title}\n${activeDyk.fact}\n${activeDyk.detail} — ${activeDyk.source}\nvia Forgotten India`
        : activeKind === 'tradition'
        ? `${activeSpotlightTradition.title} (${activeSpotlightTradition.sanskritOrLocalTerm})\n${activeSpotlightTradition.shortSummary}\n${activeSpotlightTradition.then.summary} — ${spotlightTraditionSource}\nvia Forgotten India`
        : `${activeShloka.devanagariLine}\n${activeShloka.sanskritLine}\n"${activeShloka.meaning}" — ${activeShloka.source}\nvia Forgotten India`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      {/* BAND 1: Quiet Paper Hero with Live Tradition Demo + Adaptive-height 40px+ Shloka Card */}
      <section className="band band--hero">
        <div className="page-container">
          <div className="hero-intro-bar">
            <div>
              <span className="section-eyebrow">{t.home.eyebrow}</span>
              <h1 className="display-heading">
                {lang === 'en' ? (
                  <>
                    Know <span className="hero-highlight">the why</span> behind what we do and what
                    we read.
                  </>
                ) : (
                  <>
                    हम जो करते हैं और जो पढ़ते हैं, उसके पीछे का{' '}
                    <span className="hero-highlight">कारण</span> जानें।
                  </>
                )}
              </h1>
              <p className="lead-copy">{t.home.heroLead}</p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => onNavigate('traditions')}
              >
                {t.home.exploreTraditions} <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('texts')}
              >
                {t.home.readAncientTexts}
              </button>
            </div>
          </div>

          <div className="hero-grid">
            {/* LEFT: Live Tradition Card Preview */}
            <article className="paper-card hero-demo-card" aria-label={t.home.livePreviewTag}>
              <div className="tradition-preview-banner">
                <img
                  src="/images/hoysaleswara-carving.jpg"
                  alt="Stone frieze carving detail from Hoysaleswara Temple, Karnataka"
                  decoding="async"
                />
                <span className="saffron-tag">{t.home.livePreviewTag}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {heroTraditions.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDemoIndex(idx)}
                      style={{
                        padding: '3px 9px',
                        borderRadius: 999,
                        border:
                          idx === demoIndex
                            ? '1px solid #B8893B'
                            : '1px solid rgba(250,247,242,0.35)',
                        background:
                          idx === demoIndex ? 'rgba(250,247,242,0.95)' : 'rgba(74,29,63,0.55)',
                        color: idx === demoIndex ? '#4A1D3F' : '#FAF7F2',
                        fontSize: '0.73rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                    >
                      {idx + 1}.{' '}
                      {lang === 'en'
                        ? item.sanskritOrLocalTerm.split(' / ')[0]
                        : item.hindiTitle.split(' / ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hero-demo-body">
                <div>
                  <div className="muted-meta" style={{ fontSize: '0.79rem', fontWeight: 600 }}>
                    {localizeCategory(demoTradition.category, lang)} •{' '}
                    <span>
                      {lang === 'en' ? demoTradition.hindiTitle : demoTradition.sanskritOrLocalTerm}
                    </span>
                  </div>
                  <h2
                    className="section-heading"
                    style={{ fontSize: '1.65rem', marginTop: 4, marginBottom: 0 }}
                  >
                    {demoTradition.title}
                  </h2>
                </div>

                {/* One-line Then / Now */}
                <div className="then-now-pair">
                  <div className="then-now-mini">
                    <strong style={{ color: 'var(--plum)' }}>{t.home.thenLabel}</strong>{' '}
                    {demoTradition.then.summary}
                  </div>
                  <div className="then-now-mini">
                    <strong style={{ color: 'var(--teal)' }}>{t.home.nowLabel}</strong>{' '}
                    {demoTradition.now.summary}
                  </div>
                </div>

                {/* Per-claim Evidence Badges paired with citations */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="claim-row" style={{ padding: '10px 12px' }}>
                    <div className="claim-header">
                      <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                        {supportedClaim.claim}
                      </span>
                      <EvidenceBadge
                        level={supportedClaim.level}
                        labelOverride={supportedClaim.labelOverride}
                      />
                    </div>
                    <div className="claim-citation" style={{ borderTop: 'none', paddingTop: 0 }}>
                      <strong>{t.home.sourceLabel}</strong>
                      <span>{supportedClaim.citation}</span>
                    </div>
                  </div>

                  {debunkedClaim && debunkedClaim.id !== supportedClaim.id && (
                    <div className="claim-row" style={{ padding: '10px 12px' }}>
                      <div className="claim-header">
                        <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                          {debunkedClaim.claim}
                        </span>
                        <EvidenceBadge
                          level={debunkedClaim.level}
                          labelOverride={debunkedClaim.labelOverride}
                        />
                      </div>
                      <div className="claim-citation" style={{ borderTop: 'none', paddingTop: 0 }}>
                        <strong>{t.home.sourceLabel}</strong>
                        <span>{debunkedClaim.citation}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 'auto',
                    paddingTop: 6,
                  }}
                >
                  <button
                    type="button"
                    className="teal-link"
                    onClick={() => {
                      onSelectTradition(demoTradition.id);
                      onNavigate('traditions');
                    }}
                  >
                    {t.home.openBreakdown} <ArrowRight size={15} />
                  </button>
                  <span className="muted-meta" style={{ fontSize: '0.78rem' }}>
                    {demoTradition.claims.length} {t.home.sourcedClaimsCount}
                  </span>
                </div>
              </div>
            </article>

            {/* RIGHT: Adaptive-height Daily Rotating Spotlight (Shloka / Did You Know / Tradition) */}
            <aside
              className="plum-panel shloka-spotlight"
              aria-label={`${t.home.didYouKnow} — ${spotlightBadgeLabel}`}
            >
              <FolioCorners />
              <div className="plum-archive-layer">
                <img
                  src="/images/rigveda-manuscript.jpg"
                  alt="Devanagari Rigveda manuscript page"
                  className="plum-archive-img"
                  decoding="async"
                />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span
                    className="ev-badge"
                    style={{
                      background: 'rgba(212, 107, 30, 0.22)',
                      color: '#FAD7B4',
                      border: '1px solid rgba(212, 107, 30, 0.45)',
                    }}
                  >
                    {t.home.didYouKnow} • {formattedToday}
                  </span>

                  <span
                    className="ev-badge"
                    style={{
                      background: 'rgba(250, 247, 242, 0.1)',
                      color: '#E8CFA0',
                      border: '1px solid rgba(184, 137, 59, 0.4)',
                    }}
                  >
                    {spotlightBadgeLabel}
                  </span>
                </div>

                {activeKind === 'fact' && activeDyk ? (
                  <div style={{ marginTop: 14 }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginBottom: 10,
                        fontSize: '0.78rem',
                        color: '#E8CFA0',
                        fontWeight: 600,
                      }}
                    >
                      <span>{activeDyk.category}</span>
                      <span>•</span>
                      <span>{activeDyk.region}</span>
                    </div>
                    <h2
                      className="section-heading"
                      style={{
                        color: '#FFFFFF',
                        fontSize: 'clamp(1.4rem, 2.2vw, 1.8rem)',
                        margin: '0 0 10px',
                        lineHeight: 1.25,
                      }}
                    >
                      {activeDyk.title}
                    </h2>
                    <p
                      style={{
                        margin: '0 0 10px',
                        fontWeight: 600,
                        fontSize: '1.03rem',
                        color: '#FFFFFF',
                        lineHeight: 1.5,
                      }}
                    >
                      {activeDyk.fact}
                    </p>
                    {activeDyk.detail && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: '0.89rem',
                          color: 'rgba(250,247,242,0.84)',
                          lineHeight: 1.55,
                        }}
                      >
                        {activeDyk.detail}
                      </p>
                    )}
                  </div>
                ) : activeKind === 'tradition' ? (
                  <div style={{ marginTop: 14 }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginBottom: 10,
                        fontSize: '0.78rem',
                        color: '#E8CFA0',
                        fontWeight: 600,
                      }}
                    >
                      <span>{localizeCategory(activeSpotlightTradition.category, lang)}</span>
                      <span>•</span>
                      <span>
                        {lang === 'en'
                          ? activeSpotlightTradition.sanskritOrLocalTerm
                          : activeSpotlightTradition.hindiTitle}
                      </span>
                    </div>
                    <h2
                      className="section-heading"
                      style={{
                        color: '#FFFFFF',
                        fontSize: 'clamp(1.45rem, 2.3vw, 1.88rem)',
                        margin: '0 0 10px',
                        lineHeight: 1.25,
                      }}
                    >
                      {activeSpotlightTradition.title}
                    </h2>
                    <p
                      style={{
                        margin: '0 0 12px',
                        fontWeight: 600,
                        fontSize: '1.02rem',
                        color: '#FFFFFF',
                        lineHeight: 1.5,
                      }}
                    >
                      {activeSpotlightTradition.shortSummary}
                    </p>
                    <p
                      style={{
                        margin: '0 0 8px',
                        fontSize: '0.88rem',
                        color: 'rgba(250,247,242,0.86)',
                        lineHeight: 1.55,
                      }}
                    >
                      <strong style={{ color: '#E8CFA0' }}>{t.home.thenLabel}</strong>{' '}
                      {activeSpotlightTradition.then.summary}
                    </p>
                    <p
                      style={{
                        margin: '0 0 12px',
                        fontSize: '0.88rem',
                        color: 'rgba(250,247,242,0.86)',
                        lineHeight: 1.55,
                      }}
                    >
                      <strong style={{ color: '#FAD7B4' }}>{t.home.nowLabel}</strong>{' '}
                      {activeSpotlightTradition.now.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTradition(activeSpotlightTradition.id);
                        onNavigate('traditions');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#E8CFA0',
                        fontWeight: 600,
                        fontSize: '0.86rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        cursor: 'pointer',
                      }}
                    >
                      {t.home.openBreakdown} <ArrowRight size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Big 40px+ Devanagari Visual Anchor with Manuscript Margin Rule */}
                    <div className="verse-margin-rule notranslate" translate="no">
                      <div className="shloka-devanagari-hero" style={{ margin: '0 0 6px' }}>
                        {shlokaDevanagariDisplay}
                      </div>
                      <div className="shloka-sanskrit" style={{ margin: 0 }}>
                        {activeShloka.sanskritLine}
                      </div>
                    </div>

                    <p style={{ margin: '0 0 6px', fontWeight: 600, fontSize: '1.04rem', color: '#FFFFFF' }}>
                      “{activeShloka.meaning}”
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.88rem',
                        color: 'rgba(250,247,242,0.82)',
                        lineHeight: 1.5,
                      }}
                    >
                      {activeShloka.didYouKnow ? `${activeShloka.didYouKnow} ` : ''}
                      {activeShloka.context}
                    </p>
                  </>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingTop: 12,
                  borderTop: '1px solid rgba(184, 137, 59, 0.35)',
                }}
              >
                <span style={{ fontSize: '0.84rem', color: '#E8CFA0', fontWeight: 600 }}>
                  {t.home.sourceLabel} {spotlightSourceText}
                </span>
                <button
                  type="button"
                  onClick={handleCopyShareCard}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    background: 'rgba(250,247,242,0.12)',
                    color: 'var(--paper)',
                    border: '1px solid rgba(184,137,59,0.45)',
                    borderRadius: 999,
                    padding: '6px 13px',
                    fontSize: '0.82rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={14} /> : <Share2 size={14} />}
                  {copied ? t.home.copiedCard : t.home.shareCard}
                </button>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* BAND 2: White Band — One platform, four ways in (no subheadings, no arrows, Diya icon badge) */}
      <section className="band band--white">
        <div className="page-container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 22,
            }}
          >
            <div>
              <span className="saffron-tag" style={{ marginBottom: 8 }}>
                <DiyaIcon size={14} />
                {t.home.exploreArchiveTag}
              </span>
              <h2 className="section-heading">{t.home.fourWaysHeading}</h2>
              <p className="muted-meta" style={{ margin: 0 }}>
                {t.home.fourWaysSub}
              </p>
            </div>
            <button
              type="button"
              className="teal-link"
              onClick={() => onNavigate('ask-guide')}
            >
              {t.home.askYourLanguage}
            </button>
          </div>

          <div className="ways-grid">
            <button
              type="button"
              aria-label={t.home.wayTraditionsTitle}
              className="paper-card paper-card--interactive way-card"
              onClick={() => onNavigate('traditions')}
            >
              <div className="way-card-head">
                <div className="way-icon-wrap">
                  <DiyaIcon size={21} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', color: 'var(--ink)' }}>
                  {t.home.wayTraditionsTitle}
                </h3>
              </div>
              <div className="way-card-thumb way-card-thumb--contain">
                <img
                  src="/images/way-traditions-diya.jpg"
                  alt="Traditional Sukunda brass ritual oil lamp"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </button>

            <button
              type="button"
              aria-label={t.home.wayTextsTitle}
              className="paper-card paper-card--interactive way-card"
              onClick={() => onNavigate('texts')}
            >
              <div className="way-card-head">
                <div className="way-icon-wrap">
                  <PothiIcon size={21} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', color: 'var(--ink)' }}>
                  {t.home.wayTextsTitle}
                </h3>
              </div>
              <div className="way-card-thumb">
                <img
                  src="/images/rigveda-manuscript.jpg"
                  alt="Devanagari Rigveda manuscript page"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </button>

            <button
              type="button"
              aria-label={t.home.wayGuideTitle}
              className="paper-card paper-card--interactive way-card"
              onClick={() => onNavigate('ask-guide')}
            >
              <div className="way-card-head">
                <div className="way-icon-wrap">
                  <TempleArchIcon size={21} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', color: 'var(--ink)' }}>
                  {t.home.wayGuideTitle}
                </h3>
              </div>
              <div className="way-card-thumb">
                <img
                  src="/images/way-guide-hampi.jpg"
                  alt="Stone Chariot at Vittala Temple, Hampi"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </button>

            <button
              type="button"
              aria-label={t.home.wayDebateTitle}
              className="paper-card paper-card--interactive way-card"
              onClick={() => onNavigate('todays-debate')}
            >
              <div className="way-card-head">
                <div className="way-icon-wrap">
                  <ScalesLotusIcon size={21} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', color: 'var(--ink)' }}>
                  {t.home.wayDebateTitle}
                </h3>
              </div>
              <div className="way-card-thumb">
                <img
                  src="/images/way-debate-nalanda.jpg"
                  alt="Carved stone pillar at Nalanda Mahavihara"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* BAND 3: Full Plum Band — Living Stories with Diya badge, woodblock frieze & drop cap */}
      <section className="band band--plum" style={{ paddingTop: 10, paddingBottom: 10 }}>
        <FriezeBorder position="top" />

        <div className="plum-archive-layer plum-archive-layer--strong">
          <img
            src="/images/palm-leaf-manuscript.jpg"
            alt="Ancient Sanskrit palm-leaf manuscript in Brahmi script"
            className="plum-archive-img"
            loading="lazy"
            decoding="async"
            style={{ objectPosition: 'center 42%' }}
          />
        </div>

        <div className="page-container" style={{ paddingTop: 32, paddingBottom: 32 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 24,
            }}
          >
            <div style={{ maxWidth: '68ch' }}>
              <span
                className="ev-badge"
                style={{
                  background: 'rgba(212, 107, 30, 0.25)',
                  color: '#FAD7B4',
                  border: '1px solid rgba(212, 107, 30, 0.5)',
                  marginBottom: 12,
                }}
              >
                <DiyaIcon size={14} />
                {t.home.livingStoriesTag}
              </span>
              <h2
                className="section-heading"
                style={{
                  color: '#FFFFFF',
                  fontSize: 'clamp(1.65rem, 2.65vw, 2.2rem)',
                  marginBottom: 12,
                  lineHeight: 1.24,
                }}
              >
                {lang === 'en' ? (
                  <>
                    <span className="drop-cap">{quoteFirstChar}</span>
                    {quoteRest}”
                  </>
                ) : (
                  <>“{quoteText}”</>
                )}
              </h2>
              <p style={{ margin: 0, color: 'rgba(250,247,242,0.86)', fontSize: '0.96rem', clear: 'both' }}>
                — <strong>{livingTradition.livingStory.elderName}</strong> (
                {livingTradition.livingStory.region}) • {t.home.livingStoriesNote}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectTradition(livingTradition.id);
                onNavigate('traditions');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'var(--paper)',
                color: 'var(--plum)',
                border: '1.5px solid var(--brass)',
                borderRadius: 999,
                padding: '11px 22px',
                fontWeight: 700,
                fontSize: '0.92rem',
                cursor: 'pointer',
              }}
            >
              {t.home.readLivingStories} <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <FriezeBorder position="bottom" />
      </section>

      {/* BAND 4: Add Your Own Story (follows the starter Elder Archive story) */}
      <section className="band band--white" style={{ paddingTop: 34, paddingBottom: 38 }}>
        <div className="page-container">
          <AddOwnStorySection traditionId="all" />
        </div>
      </section>
    </div>
  );
};
