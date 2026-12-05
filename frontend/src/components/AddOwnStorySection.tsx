import React, { useState } from 'react';
import { CheckCircle2, Feather, Quote } from 'lucide-react';
import { ApiError } from '../api/client';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { useLivingStories } from '../i18n/LivingStoriesContext';
import { UI_STRINGS } from '../i18n/uiStrings';

interface AddOwnStorySectionProps {
  traditionId: string;
  compact?: boolean;
}

export const AddOwnStorySection: React.FC<AddOwnStorySectionProps> = ({
  traditionId,
  compact = false,
}) => {
  const { lang } = useSiteLanguage();
  const { stories, addStory } = useLivingStories();
  const t = UI_STRINGS[lang].home;

  const [elderName, setElderName] = useState('');
  const [region, setRegion] = useState('');
  const [quote, setQuote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const visibleStories =
    traditionId === 'all'
      ? stories
      : stories.filter((s) => s.traditionId === traditionId || s.traditionId === 'all');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!elderName.trim() || !region.trim() || !quote.trim()) return;
    setIsSubmitting(true);
    setNotice(null);
    try {
      const result = await addStory({
        traditionId,
        elderName,
        region,
        quote,
      });
      setElderName('');
      setRegion('');
      setQuote('');
      setNotice({
        type: 'success',
        text: result.message || t.storySuccessMsg,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof ApiError ? err.message : t.storySuccessMsg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* User-submitted stories kept alongside the starter story */}
      {visibleStories.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 14,
          }}
        >
          {visibleStories.map((item) => (
            <article
              key={item.id}
              className="paper-card"
              style={{
                padding: '16px 20px',
                borderLeft: '3px solid var(--teal)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span className="ev-badge ev-badge--supported">{t.communityStoryBadge}</span>
                <span className="muted-meta" style={{ fontSize: '0.76rem' }}>
                  {item.createdAt}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Quote size={16} color="var(--teal)" style={{ flexShrink: 0, marginTop: 3 }} />
                <div>
                  <p style={{ margin: '0 0 6px', fontSize: '0.95rem', lineHeight: 1.55, color: 'var(--ink)' }}>
                    “{item.quote}”
                  </p>
                  <span className="muted-meta" style={{ fontSize: '0.82rem' }}>
                    — <strong>{item.elderName}</strong> ({item.region})
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add your own story composer */}
      <form
        onSubmit={handleSubmit}
        className="paper-card"
        style={{
          padding: compact ? '18px 20px' : '24px 26px',
          borderTop: '2px solid var(--brass)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Feather size={17} color="var(--plum)" />
          <h3
            className="section-heading"
            style={{ fontSize: compact ? '1.18rem' : '1.42rem', margin: 0 }}
          >
            {t.addOwnStoryTitle}
          </h3>
        </div>
        <p className="muted-meta" style={{ margin: 0 }}>
          {t.addOwnStorySub}
        </p>

        {notice && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 12px',
              borderRadius: 10,
              background:
                notice.type === 'success' ? 'var(--ev-supported-bg)' : 'var(--ev-unsupported-bg)',
              color: notice.type === 'success' ? 'var(--ev-supported)' : 'var(--ev-unsupported)',
              border:
                notice.type === 'success'
                  ? '1px solid rgba(46, 125, 91, 0.28)'
                  : '1px solid rgba(178, 58, 72, 0.28)',
              fontSize: '0.86rem',
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={15} /> {notice.text}
          </div>
        )}

        <div className="two-col-grid">
          <label className="auth-field">
            <span>{t.storyElderLabel}</span>
            <input
              type="text"
              value={elderName}
              onChange={(e) => setElderName(e.target.value)}
              placeholder={t.storyElderPlaceholder}
              required
            />
          </label>

          <label className="auth-field">
            <span>{t.storyRegionLabel}</span>
            <input
              type="text"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder={t.storyRegionPlaceholder}
              required
            />
          </label>
        </div>

        <label className="auth-field">
          <span>{t.storyTextLabel}</span>
          <textarea
            rows={compact ? 2 : 3}
            className="debate-textarea"
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder={t.storyTextPlaceholder}
            required
          />
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {t.storySubmitBtn}
          </button>
        </div>
      </form>
    </div>
  );
};
