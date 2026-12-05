import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Share2,
} from 'lucide-react';
import { archiveApi } from '../api/client';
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
import { TRADITIONS, TraditionEntry } from '../data/traditions';
import {
  localizeCategory,
  localizeShloka,
  localizeTradition,
} from '../data/translationsHi';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onSelectTradition: (traditionId: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onSelectTradition }) => {
  const { lang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const [shlokaIndex, setShlokaIndex] = useState(0);
  const [demoIndex, setDemoIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [apiShlokas, setApiShlokas] = useState<ShlokaOfDay[] | null>(null);
  const [apiTraditions, setApiTraditions] = useState<TraditionEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([archiveApi.getShlokas(lang), archiveApi.getTraditions(lang)]).then(
      ([shlokaRes, traditionRes]) => {
        if (cancelled) return;
        if (shlokaRes.status === 'fulfilled' && shlokaRes.value.results.length > 0) {
          setApiShlokas(shlokaRes.value.results);
        }
        if (traditionRes.status === 'fulfilled' && traditionRes.value.results.length > 0) {
          setApiTraditions(traditionRes.value.results);
        } else {
          setApiTraditions(null);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const shlokaList = apiShlokas ?? SHLOKAS_OF_THE_DAY.map((s) => localizeShloka(s, lang));
  const safeShlokaIdx = shlokaIndex < shlokaList.length ? shlokaIndex : 0;
  const activeShloka = shlokaList[safeShlokaIdx];

  const sourceTraditions = apiTraditions ?? TRADITIONS.map((item) => localizeTradition(item, lang));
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

  const handleCopyShareCard = async () => {
    const text = `${activeShloka.devanagariLine}\n${activeShloka.sanskritLine}\n"${activeShloka.meaning}" — ${activeShloka.source}\nvia Forgotten India`;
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
                />
                <span className="saffron-tag">{t.home.livePreviewTag}</span>
                <div style={{ display: 'flex', gap: 6 }}>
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

            {/* RIGHT: Adaptive-height Did You Know / Shloka Centrepiece */}
            <aside className="plum-panel shloka-spotlight" aria-label={activeShloka.dateLabel}>
              <FolioCorners />
              <div className="plum-archive-layer">
                <img
                  src="/images/rigveda-manuscript.jpg"
                  alt="Devanagari Rigveda manuscript page"
                  className="plum-archive-img"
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
                    {t.home.didYouKnow} • {activeShloka.dateLabel}
                  </span>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      aria-label="Previous shloka"
                      onClick={() =>
                        setShlokaIndex(
                          (i) => (i - 1 + shlokaList.length) % shlokaList.length
                        )
                      }
                      style={{
                        background: 'rgba(250,247,242,0.1)',
                        border: '1px solid rgba(184,137,59,0.45)',
                        color: 'var(--paper)',
                        borderRadius: 999,
                        width: 30,
                        height: 30,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next shloka"
                      onClick={() => setShlokaIndex((i) => (i + 1) % shlokaList.length)}
                      style={{
                        background: 'rgba(250,247,242,0.1)',
                        border: '1px solid rgba(184,137,59,0.45)',
                        color: 'var(--paper)',
                        borderRadius: 999,
                        width: 30,
                        height: 30,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>

                {/* Big 40px+ Devanagari Visual Anchor with Manuscript Margin Rule */}
                <div className="verse-margin-rule">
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
                  {activeShloka.didYouKnow} {activeShloka.context}
                </p>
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
                  {t.home.sourceLabel} {activeShloka.source}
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
                onSelectTradition(TRADITIONS[0].id);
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
