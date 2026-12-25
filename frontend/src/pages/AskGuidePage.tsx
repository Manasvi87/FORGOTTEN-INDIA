import React, { useEffect, useRef, useState } from 'react';
import { Globe2, RefreshCw, RotateCcw, Send, Sparkles } from 'lucide-react';
import { GuideChatTurn, guideApi } from '../api/client';
import { EvidenceBadge } from '../components/EvidenceBadge';
import {
  GUIDE_KNOWLEDGE_BASE,
  GuideExchange,
  GuideLanguage,
} from '../data/guideAndDebates';
import { localizeGuideExchange } from '../data/translationsHi';
import { SiteLanguage, useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

const LANGUAGES: GuideLanguage[] = [
  'English',
  'हिन्दी (Hindi)',
  'தமிழ் (Tamil)',
  'Français (Visitor)',
];

function findGuideAnswer(query: string, siteLang: SiteLanguage): GuideExchange {
  const q = query.toLowerCase();
  if (q.includes('shoe') || q.includes('temple') || q.includes('footwear') || q.includes('जूते')) {
    return GUIDE_KNOWLEDGE_BASE[0];
  }
  if (q.includes('lamp') || q.includes('diya') || q.includes('light') || q.includes('दीपक')) {
    return GUIDE_KNOWLEDGE_BASE[1];
  }
  if (q.includes('feet') || q.includes('elder') || q.includes('touch') || q.includes('पैर')) {
    return GUIDE_KNOWLEDGE_BASE[2];
  }
  if (q.includes('thread') || q.includes('kalava') || q.includes('mauli') || q.includes('कलावा')) {
    return GUIDE_KNOWLEDGE_BASE[3];
  }
  return {
    question: query,
    tradition:
      siteLang === 'hi'
        ? 'कनेक्टेड बैकएंड में मार्गदर्शक आपके प्रश्न के लिए मूल संस्कृत/क्षेत्रीय ग्रंथों और विद्वानों की समीक्षा से सटीक उत्तर खोजेगा।'
        : 'In the connected backend, the AI Guide searches primary Sanskrit/regional texts and scholar-reviewed tradition notes for your exact question.',
    today:
      siteLang === 'hi'
        ? 'इस फ्रंटएंड प्रीव्यू में मंदिर में जूते, दीपक जलाने, चरण स्पर्श या कलावा से जुड़े प्रश्न पूछकर देखें।'
        : 'In this frontend preview, try asking about temple shoes, lighting a lamp, touching elders’ feet, or tying a sacred thread—or click a starter question on the left.',
    claims: [
      {
        claim:
          siteLang === 'hi'
            ? 'फ्रंटएंड प्रीव्यू उत्तर — बैकएंड जुड़ने पर लाइव खोज सक्रिय होगी।'
            : 'Frontend preview response — waiting for backend retrieval connection.',
        level: 'Uncertain',
        labelOverride: siteLang === 'hi' ? 'प्रीव्यू मोड' : 'Preview Mode',
        citation: 'Forgotten India planned RAG + Scholar Citation index',
      },
    ],
    localizedNote: {
      English: 'Frontend preview response — ready to connect to the Forgotten India backend.',
      'हिन्दी (Hindi)': 'फ्रंटएंड प्रीव्यू उत्तर — बैकएंड जुड़ने पर हर प्रश्न का स्रोत-सहित उत्तर मिलेगा।',
      'தமிழ் (Tamil)': 'முன்னோட்டப் பதில் — பின்புலச் சேவை இணைக்கப்பட்டதும் சான்றுகளுடன் பதில் கிடைக்கும்.',
      'Français (Visitor)':
        'Aperçu frontend — prêt à être connecté au serveur Forgotten India avec sources vérifiées.',
    },
  };
}

interface GuideThreadItem extends GuideExchange {
  id: string;
  answerText?: string;
  sources?: string[];
  mode?: 'groq' | 'gemini' | 'openrouter' | 'colab' | 'archive_fallback' | 'preview';
  isLoading?: boolean;
}

function matchCuratedFallback(query: string): GuideExchange | null {
  const q = query.toLowerCase();
  if (q.includes('shoe') || q.includes('temple') || q.includes('footwear') || q.includes('जूते')) {
    return GUIDE_KNOWLEDGE_BASE[0];
  }
  if (q.includes('lamp') || q.includes('diya') || q.includes('light') || q.includes('दीपक')) {
    return GUIDE_KNOWLEDGE_BASE[1];
  }
  if (q.includes('feet') || q.includes('elder') || q.includes('touch') || q.includes('पैर')) {
    return GUIDE_KNOWLEDGE_BASE[2];
  }
  if (q.includes('thread') || q.includes('kalava') || q.includes('mauli') || q.includes('कलावा')) {
    return GUIDE_KNOWLEDGE_BASE[3];
  }
  return null;
}

export const AskGuidePage: React.FC = () => {
  const { lang, translateLang } = useSiteLanguage();
  const t = UI_STRINGS[lang];
  const [visitorLanguage, setVisitorLanguage] = useState<GuideLanguage>('English');

  useEffect(() => {
    if (translateLang === 'hi') {
      setVisitorLanguage('हिन्दी (Hindi)');
    } else if (translateLang === 'ta') {
      setVisitorLanguage('தமிழ் (Tamil)');
    } else if (translateLang === 'fr') {
      setVisitorLanguage('Français (Visitor)');
    } else if (translateLang === 'en') {
      setVisitorLanguage('English');
    }
  }, [translateLang]);
  const [inputValue, setInputValue] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [history, setHistory] = useState<GuideThreadItem[]>([]);
  const chatStreamRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = chatStreamRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [history]);

  const handleAsk = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSubmitting) return;

    const entryId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const recentTurns: GuideChatTurn[] = [];
    for (const item of history.slice(-3)) {
      if (item.isLoading) continue;
      const localized = localizeGuideExchange(item, lang);
      recentTurns.push({ role: 'user', content: localized.question });
      const assistantText =
        item.answerText || [localized.tradition, localized.today].filter(Boolean).join(' ');
      if (assistantText) {
        recentTurns.push({ role: 'assistant', content: assistantText });
      }
    }

    setHistory((prev) => [
      ...prev,
      {
        id: entryId,
        question: trimmed,
        tradition: '',
        today: '',
        claims: [],
        isLoading: true,
      },
    ]);
    setInputValue('');
    setIsSubmitting(true);

    try {
      const res = await guideApi.ask({
        question: trimmed,
        history: recentTurns,
        lang,
        visitor_language: visitorLanguage,
      });
      const curated = matchCuratedFallback(trimmed);
      const hasArchivePayload =
        Boolean(res.sources && res.sources.length > 0) ||
        Boolean(res.claims && res.claims.length > 0) ||
        Boolean(res.tradition);
      const useCuratedInstead =
        res.mode === 'archive_fallback' && !hasArchivePayload && Boolean(curated);

      setHistory((prev) =>
        prev.map((item) =>
          item.id === entryId
            ? {
                id: entryId,
                question: trimmed,
                answerText: useCuratedInstead ? undefined : res.answer || undefined,
                sources: useCuratedInstead ? [] : res.sources || [],
                mode: res.mode,
                tradition: useCuratedInstead && curated ? curated.tradition : res.tradition || '',
                today: useCuratedInstead && curated ? curated.today : res.today || '',
                claims:
                  useCuratedInstead && curated
                    ? curated.claims
                    : res.claims || [],
                localizedNote: useCuratedInstead ? curated?.localizedNote : undefined,
                isLoading: false,
              }
            : item
        )
      );
    } catch {
      const matched = findGuideAnswer(trimmed, lang);
      setHistory((prev) =>
        prev.map((item) =>
          item.id === entryId
            ? {
                ...matched,
                id: entryId,
                question: trimmed,
                mode: 'preview',
                isLoading: false,
              }
            : item
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      <header style={{ marginBottom: 24 }}>
        <span className="section-eyebrow">{t.guide.eyebrow}</span>
        <h1 className="display-heading" style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.7rem)' }}>
          {t.guide.heading}
        </h1>
        <p className="lead-copy">{t.guide.lead}</p>
      </header>

      <div className="guide-shell">
        {/* Left sidebar: independent visitor language + quick questions */}
        <aside className="paper-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Globe2 size={17} color="var(--plum)" />
            <h2 style={{ margin: 0, fontSize: '1rem', color: 'var(--ink)' }}>
              {t.guide.visitorLanguageTitle}
            </h2>
          </div>
          <p className="muted-meta" style={{ marginTop: 0, marginBottom: 12 }}>
            {t.guide.visitorLanguageSub}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 20 }}>
            {LANGUAGES.map((l) => (
              <button
                key={l}
                type="button"
                className={`filter-chip ${visitorLanguage === l ? 'filter-chip--active' : ''} ${
                  l.includes('हिन्दी') ? 'devanagari-text' : ''
                }`}
                style={{ textAlign: 'left', borderRadius: 10 }}
                onClick={() => setVisitorLanguage(l)}
              >
                {l}
              </button>
            ))}
          </div>

          <h3 style={{ margin: '0 0 10px', fontSize: '0.94rem', color: 'var(--ink)' }}>
            {t.guide.tryCommonTitle}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {GUIDE_KNOWLEDGE_BASE.map((raw) => {
              const item = localizeGuideExchange(raw, lang);
              return (
                <button
                  key={raw.question}
                  type="button"
                  onClick={() => handleAsk(item.question)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--line)',
                    background: 'var(--paper)',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    color: 'var(--ink)',
                    cursor: 'pointer',
                  }}
                >
                  {item.question}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Conversation panel */}
        <section className="paper-card" style={{ padding: '22px 24px' }}>
          <div className="chat-stream" ref={chatStreamRef}>
            {history.length === 0 && (
              <div className="chat-bubble-guide">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <Sparkles size={16} color="var(--plum)" />
                  <span
                    className={visitorLanguage.includes('हिन्दी') ? 'devanagari-text' : ''}
                    style={{ fontWeight: 700, color: 'var(--plum)', fontSize: '0.92rem' }}
                  >
                    {t.guide.guideLabel} • {visitorLanguage}
                  </span>
                </div>

                <p
                  className={lang === 'hi' || visitorLanguage.includes('हिन्दी') ? 'devanagari-text' : ''}
                  style={{
                    margin: '0 0 8px',
                    fontSize: '0.98rem',
                    fontWeight: 600,
                    color: 'var(--ink)',
                    lineHeight: 1.55,
                  }}
                >
                  {lang === 'hi' || visitorLanguage === 'हिन्दी (Hindi)'
                    ? 'नमस्ते — किसी भी भारतीय परंपरा, पर्व, क्षेत्रीय भोजन, पारंपरिक वेशभूषा या संस्कृत श्लोक के पीछे का वास्तविक इतिहास पूछें।'
                    : visitorLanguage === 'தமிழ் (Tamil)'
                    ? 'வணக்கம் — இந்திய மரபுகள், திருவிழாக்கள், பிராந்திய உணவுகள், உடைகள் மற்றும் பண்டைய நூல்களின் பின்னணியை என்னிடம் கேளுங்கள்.'
                    : visitorLanguage === 'Français (Visitor)'
                    ? 'Namaste — posez-moi vos questions sur les rituels indiens, les cuisines et tenues régionales, les fêtes ou les textes anciens.'
                    : 'Namaste — ask me the story behind any Indian ritual, festival, regional dish, traditional attire, or sacred verse.'}
                </p>

                <p
                  className={lang === 'hi' ? 'devanagari-text' : ''}
                  style={{
                    margin: '0 0 14px',
                    fontSize: '0.9rem',
                    color: 'var(--muted)',
                    lineHeight: 1.55,
                  }}
                >
                  {lang === 'hi'
                    ? 'उत्तर हमारे 15+ प्रमाणित मिथक-तथ्य अभिलेखों, सभी 36 राज्यों व केंद्र शासित प्रदेशों की सामग्री और मूल ग्रंथों पर आधारित होते हैं।'
                    : 'Grounded in our audited traditions archive, heritage records across all 36 States & Union Territories, and primary Sanskrit & regional texts.'}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {(lang === 'hi'
                    ? [
                        'तुलसी विवाह क्यों मनाया जाता है?',
                        'केरल का पारंपरिक भोजन क्या है?',
                        'राजस्थान की पारंपरिक वेशभूषा और बांधनी क्या है?',
                        'मुण्डकोपनिषद् में सत्यमेव जयते का क्या अर्थ है?',
                      ]
                    : [
                        'Why do we celebrate Tulsi Vivah?',
                        'What is the traditional cuisine of Kerala?',
                        'Tell me about traditional attire of Rajasthan',
                        'What does Satyameva Jayate mean in Mundaka Upanishad?',
                      ]
                  ).map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className={`filter-chip ${lang === 'hi' ? 'devanagari-text' : ''}`}
                      style={{ fontSize: '0.83rem', padding: '7px 12px' }}
                      onClick={() => handleAsk(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {history.map((rawExchange) => {
              const exchange = rawExchange.answerText
                ? rawExchange
                : { ...rawExchange, ...localizeGuideExchange(rawExchange, lang) };
              return (
                <React.Fragment key={rawExchange.id}>
                  <div className="chat-bubble-user">{exchange.question}</div>

                  <div className="chat-bubble-guide">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 10,
                      }}
                    >
                      <span
                        className={visitorLanguage.includes('हिन्दी') ? 'devanagari-text' : ''}
                        style={{ fontWeight: 700, color: 'var(--plum)', fontSize: '0.9rem' }}
                      >
                        {t.guide.guideLabel} • {visitorLanguage}
                      </span>
                    </div>

                    {rawExchange.isLoading ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                          fontSize: '0.92rem',
                          color: 'var(--muted)',
                        }}
                      >
                        <RefreshCw size={15} className="archive-sync-spinner" />
                        <span>
                          {lang === 'hi'
                            ? 'ग्रंथों और परंपराओं में उत्तर खोजा जा रहा है...'
                            : 'Searching primary texts and traditions...'}
                        </span>
                      </div>
                    ) : (
                      <>
                        {visitorLanguage !== 'English' && exchange.localizedNote?.[visitorLanguage] && (
                          <div
                            className={visitorLanguage.includes('हिन्दी') ? 'devanagari-text' : ''}
                            style={{
                              padding: '10px 13px',
                              borderRadius: 10,
                              background: 'var(--surface)',
                              border: '1px solid var(--line)',
                              marginBottom: 12,
                              fontSize: '0.95rem',
                              color: 'var(--ink)',
                              lineHeight: 1.55,
                            }}
                          >
                            {exchange.localizedNote[visitorLanguage]}
                          </div>
                        )}

                        {rawExchange.answerText && (!rawExchange.claims || rawExchange.claims.length === 0) && (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 10,
                              marginBottom: rawExchange.sources?.length ? 12 : 0,
                              lineHeight: 1.6,
                              fontSize: '0.95rem',
                              color: 'var(--ink)',
                            }}
                          >
                            {rawExchange.answerText
                              .split(/\n{2,}/)
                              .filter((p) => p.trim())
                              .map((paragraph, pIdx) => (
                                <p key={pIdx} style={{ margin: 0 }}>
                                  {paragraph}
                                </p>
                              ))}
                          </div>
                        )}

                        {exchange.tradition && (
                          <p style={{ margin: '0 0 8px', lineHeight: 1.55, fontSize: '0.94rem' }}>
                            <strong>{t.guide.traditionLabel}</strong> {exchange.tradition}
                          </p>
                        )}
                        {exchange.today && (
                          <p style={{ margin: '0 0 12px', lineHeight: 1.55, fontSize: '0.94rem' }}>
                            <strong>{t.guide.todayLabel}</strong> {exchange.today}
                          </p>
                        )}

                        {exchange.claims.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {exchange.claims.map((c) => (
                              <div
                                key={c.claim}
                                style={{
                                  padding: '10px 12px',
                                  borderRadius: 10,
                                  background: 'var(--surface)',
                                  border: '1px solid var(--line)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 6,
                                }}
                              >
                                <div className="claim-header">
                                  <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{c.claim}</span>
                                  <EvidenceBadge level={c.level} labelOverride={c.labelOverride} />
                                </div>
                                <div className="claim-citation" style={{ borderTop: 'none', paddingTop: 0 }}>
                                  <strong>{t.guide.citationLabel}</strong>
                                  <span>{c.citation}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {rawExchange.sources && rawExchange.sources.length > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 6,
                              marginTop: 10,
                              paddingTop: 10,
                              borderTop: '1px solid var(--line)',
                            }}
                          >
                            {rawExchange.sources.map((src) => (
                              <span key={src} className="ev-badge ev-badge--neutral">
                                {src}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk(inputValue);
            }}
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 16,
              paddingTop: 14,
              borderTop: '1px solid var(--line)',
            }}
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={t.guide.inputPlaceholder}
              aria-label={t.guide.inputPlaceholder}
              style={{
                flex: 1,
                padding: '11px 16px',
                borderRadius: 999,
                border: '1px solid var(--line)',
                background: 'var(--paper)',
                fontSize: '0.94rem',
                color: 'var(--ink)',
                outline: 'none',
              }}
            />
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {t.guide.askBtn} <Send size={15} />
            </button>
            {history.length > 0 && (
              <button
                type="button"
                className="btn-ghost"
                disabled={isSubmitting}
                onClick={() => setHistory([])}
                title={lang === 'hi' ? 'नई बातचीत शुरू करें' : 'Clear conversation'}
                aria-label={lang === 'hi' ? 'नई बातचीत शुरू करें' : 'Clear conversation'}
                style={{ padding: '10px 12px', borderRadius: 999 }}
              >
                <RotateCcw size={15} />
              </button>
            )}
          </form>
        </section>
      </div>
    </div>
  );
};
