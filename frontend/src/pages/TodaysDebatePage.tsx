import React, { useEffect, useState } from 'react';
import { Check, MessageSquarePlus, Plus, ThumbsUp, User } from 'lucide-react';
import { ApiError, DebateThreadDto, communityApi } from '../api/client';
import { INITIAL_DEBATE_THREADS } from '../data/guideAndDebates';
import { localizeDebateThread } from '../data/translationsHi';
import { useAuth } from '../i18n/AuthContext';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

export const TodaysDebatePage: React.FC = () => {
  const { lang } = useSiteLanguage();
  const { user, token } = useAuth();
  const t = UI_STRINGS[lang].debate;

  const [threads, setThreads] = useState<DebateThreadDto[]>(() =>
    INITIAL_DEBATE_THREADS.map((item) => localizeDebateThread(item, lang))
  );
  const [isLiveApi, setIsLiveApi] = useState(false);
  const [userVotes, setUserVotes] = useState<Record<string, string | null>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  // New Debate composer
  const [showNewForm, setShowNewForm] = useState(false);
  const [newHeading, setNewHeading] = useState('');
  const [newAuthor, setNewAuthor] = useState(user?.name ?? '');
  const [newPov, setNewPov] = useState('');
  const [newCitation, setNewCitation] = useState('');

  // Counter-POV composer per thread
  const [openCounterThreadId, setOpenCounterThreadId] = useState<string | null>(null);
  const [counterAuthor, setCounterAuthor] = useState(user?.name ?? '');
  const [counterBody, setCounterBody] = useState('');
  const [counterCitation, setCounterCitation] = useState('');

  useEffect(() => {
    let cancelled = false;
    communityApi
      .getDebates(lang, token)
      .then((res) => {
        if (cancelled || res.results.length === 0) return;
        setThreads(res.results);
        setIsLiveApi(true);
        const voteMap: Record<string, string | null> = {};
        for (const item of res.results) {
          voteMap[item.id] = item.userVote ?? null;
        }
        setUserVotes(voteMap);
      })
      .catch(() => {
        if (!cancelled) {
          setIsLiveApi(false);
          setThreads(INITIAL_DEBATE_THREADS.map((item) => localizeDebateThread(item, lang)));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lang, token]);

  const requireSignedInMessage = () =>
    setActionError(
      lang === 'hi'
        ? 'बहस शुरू करने, POV 2 लिखने या वोट करने के लिए कृपया पहले लॉगिन करें।'
        : 'Please sign in first to start a debate, post a POV 2 response, or cast a vote.'
    );

  const handlePublishThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHeading.trim() || !newPov.trim()) return;
    if (!token) {
      requireSignedInMessage();
      return;
    }

    setActionError(null);
    try {
      const created = await communityApi.createDebate(token, lang, {
        main_heading: newHeading.trim(),
        body: newPov.trim(),
        citation: newCitation.trim() || undefined,
      });
      setThreads((prev) => [created, ...prev]);
      setIsLiveApi(true);
      setUserVotes((prev) => ({ ...prev, [created.id]: created.userVote ?? 'critique' }));
      setNewHeading('');
      setNewPov('');
      setNewCitation('');
      setShowNewForm(false);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not publish debate.');
    }
  };

  const handlePostCounter = async (e: React.FormEvent, threadId: string) => {
    e.preventDefault();
    if (!counterBody.trim()) return;
    if (!token) {
      requireSignedInMessage();
      return;
    }

    setActionError(null);
    try {
      const updated = await communityApi.postCounter(token, lang, threadId, {
        body: counterBody.trim(),
        citation: counterCitation.trim() || undefined,
      });
      setThreads((prev) => prev.map((th) => (th.id === threadId ? updated : th)));
      setIsLiveApi(true);
      setCounterBody('');
      setCounterCitation('');
      setOpenCounterThreadId(null);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not post POV 2.');
    }
  };

  const toggleVote = async (threadId: string, targetId: string) => {
    if (!token) {
      requireSignedInMessage();
      return;
    }

    setActionError(null);
    try {
      const updated = await communityApi.toggleVote(token, lang, threadId, targetId);
      setThreads((prev) => prev.map((th) => (th.id === threadId ? updated : th)));
      setIsLiveApi(true);
      setUserVotes((prev) => ({ ...prev, [threadId]: updated.userVote ?? null }));
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not update vote.');
    }
  };

  return (
    <div className={lang === 'hi' ? 'devanagari-text' : ''}>
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 className="display-heading" style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.7rem)', marginBottom: 0 }}>
            {t.heading}
          </h1>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setNewAuthor(user?.name ?? '');
            setShowNewForm((prev) => !prev);
          }}
        >
          <Plus size={16} /> {showNewForm ? t.cancelBtn : t.startDebateBtn}
        </button>
      </header>

      {actionError && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            marginBottom: 16,
            fontSize: '0.88rem',
            fontWeight: 500,
            background: 'var(--ev-unsupported-bg)',
            color: 'var(--ev-unsupported)',
            border: '1px solid rgba(178, 58, 72, 0.28)',
          }}
        >
          {actionError}
        </div>
      )}

      {/* New Main Heading + Opening Critique Form */}
      {showNewForm && (
        <form
          onSubmit={handlePublishThread}
          className="paper-card"
          style={{
            padding: '24px 26px',
            marginBottom: 26,
            borderTop: '3px solid var(--plum)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <h2 className="section-heading" style={{ fontSize: '1.4rem', marginBottom: 0 }}>
            {t.formTitle}
          </h2>

          <label className="auth-field">
            <span>{t.mainHeadingLabel}</span>
            <input
              type="text"
              className="debate-input"
              value={newHeading}
              onChange={(e) => setNewHeading(e.target.value)}
              placeholder={t.mainHeadingPlaceholder}
              required
            />
          </label>

          <div className="two-col-grid">
            <label className="auth-field">
              <span>{t.authorLabel}</span>
              <input
                type="text"
                className="debate-input"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder={t.authorPlaceholder}
              />
            </label>

            <label className="auth-field">
              <span>{t.citationLabelOpt}</span>
              <input
                type="text"
                className="debate-input"
                value={newCitation}
                onChange={(e) => setNewCitation(e.target.value)}
                placeholder={t.citationPlaceholder}
              />
            </label>
          </div>

          <label className="auth-field">
            <span>{t.povLabel}</span>
            <textarea
              rows={3}
              className="debate-textarea"
              value={newPov}
              onChange={(e) => setNewPov(e.target.value)}
              placeholder={t.povPlaceholder}
              required
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn-secondary" onClick={() => setShowNewForm(false)}>
              {t.cancelBtn}
            </button>
            <button type="submit" className="btn-primary">
              {t.publishDebateBtn}
            </button>
          </div>
        </form>
      )}

      {/* Quora-style Debate Feed */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {threads.map((thread) => {
          const selectedVote = userVotes[thread.id] ?? null;

          const critiqueVotes =
            thread.critique.votes + (!isLiveApi && selectedVote === 'critique' ? 1 : 0);
          const counterVotesTotal = thread.counters.reduce(
            (sum, c) => sum + c.votes + (!isLiveApi && selectedVote === c.id ? 1 : 0),
            0
          );
          const combinedVotes = critiqueVotes + counterVotesTotal || 1;
          const critiquePct = Math.round((critiqueVotes / combinedVotes) * 100);
          const counterPct = 100 - critiquePct;

          return (
            <article key={thread.id} className="paper-card" style={{ padding: '24px 26px' }}>
              {/* Main Heading */}
              <div
                style={{
                  paddingBottom: 14,
                  marginBottom: 18,
                  borderBottom: '1px solid var(--line)',
                }}
              >
                <h2 className="section-heading" style={{ fontSize: '1.58rem', marginBottom: 10 }}>
                  {thread.mainHeading}
                </h2>

                {/* Live Community Split Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    marginBottom: 6,
                  }}
                >
                  <span style={{ color: 'var(--plum)' }}>
                    {t.critiqueSideSummary}: {critiquePct}% ({critiqueVotes} {t.votesWord})
                  </span>
                  <span style={{ color: 'var(--teal)' }}>
                    {t.counterSideSummary}: {counterPct}% ({counterVotesTotal} {t.votesWord})
                  </span>
                </div>
                <div
                  style={{
                    height: 7,
                    borderRadius: 999,
                    overflow: 'hidden',
                    display: 'flex',
                    background: 'var(--line)',
                  }}
                >
                  <div
                    style={{
                      width: `${critiquePct}%`,
                      background: 'var(--plum)',
                      transition: 'width 0.25s ease',
                    }}
                  />
                  <div
                    style={{
                      width: `${counterPct}%`,
                      background: 'var(--teal)',
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>
              </div>

              {/* Opening Critique Post */}
              <div
                style={{
                  padding: '16px 18px',
                  borderRadius: 12,
                  background: 'var(--paper)',
                  border: '1px solid var(--line)',
                  borderLeft: '3px solid var(--plum)',
                  marginBottom: 16,
                }}
              >
                <div className="claim-header" style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="saffron-tag">{t.openingCritiqueTag}</span>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <User size={13} /> {thread.critique.author}
                    </span>
                    <span className="muted-meta" style={{ fontSize: '0.78rem' }}>
                      • {thread.critique.createdAt}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleVote(thread.id, 'critique')}
                    className={`filter-chip ${selectedVote === 'critique' ? 'filter-chip--active' : ''}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    {selectedVote === 'critique' ? <Check size={13} /> : <ThumbsUp size={13} />}
                    {selectedVote === 'critique' ? t.votedLabel : t.voteCritiqueBtn} ({critiqueVotes})
                  </button>
                </div>

                <p style={{ margin: '0 0 8px', fontSize: '0.94rem', lineHeight: 1.58, color: 'var(--ink)' }}>
                  {thread.critique.body}
                </p>

                {thread.critique.citation && (
                  <div className="claim-citation">
                    <strong>{t.sourcePrefix}</strong>
                    <span>{thread.critique.citation}</span>
                  </div>
                )}
              </div>

              {/* Counter-POVs List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
                {thread.counters.length === 0 ? (
                  <p className="muted-meta" style={{ margin: 0, fontStyle: 'italic' }}>
                    {t.noCountersYet}
                  </p>
                ) : (
                  thread.counters.map((ctr) => {
                    const ctrVotes = ctr.votes + (!isLiveApi && selectedVote === ctr.id ? 1 : 0);
                    const isCtrVoted = selectedVote === ctr.id;
                    return (
                      <div
                        key={ctr.id}
                        style={{
                          padding: '15px 18px',
                          borderRadius: 12,
                          background: 'var(--teal-soft)',
                          border: '1px solid rgba(29, 110, 104, 0.24)',
                          borderLeft: '3px solid var(--teal)',
                        }}
                      >
                        <div className="claim-header" style={{ marginBottom: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span
                              className="ev-badge ev-badge--supported"
                              style={{ background: '#FFFFFF' }}
                            >
                              {t.counterTag}
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                fontSize: '0.88rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <User size={13} /> {ctr.author}
                            </span>
                            <span className="muted-meta" style={{ fontSize: '0.78rem' }}>
                              • {ctr.createdAt}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleVote(thread.id, ctr.id)}
                            className={`filter-chip ${isCtrVoted ? 'filter-chip--active' : ''}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              background: isCtrVoted ? 'var(--teal)' : '#FFFFFF',
                              borderColor: 'var(--teal)',
                              color: isCtrVoted ? '#FFFFFF' : 'var(--teal)',
                            }}
                          >
                            {isCtrVoted ? <Check size={13} /> : <ThumbsUp size={13} />}
                            {isCtrVoted ? t.votedLabel : t.voteCounterBtn} ({ctrVotes})
                          </button>
                        </div>

                        <p style={{ margin: '0 0 8px', fontSize: '0.94rem', lineHeight: 1.58, color: 'var(--ink)' }}>
                          {ctr.body}
                        </p>

                        {ctr.citation && (
                          <div className="claim-citation" style={{ borderTopColor: 'rgba(29, 110, 104, 0.2)' }}>
                            <strong>{t.sourcePrefix}</strong>
                            <span>{ctr.citation}</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Two Vote Sections: Vote POV 1 & Vote POV 2 */}
              <div
                className="two-col-grid"
                style={{ gap: 12, marginBottom: 16 }}
                role="group"
                aria-label="Vote POV 1 or POV 2"
              >
                <button
                  type="button"
                  onClick={() => toggleVote(thread.id, 'critique')}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    border:
                      selectedVote === 'critique'
                        ? '2px solid var(--plum)'
                        : '1px solid rgba(74, 29, 63, 0.25)',
                    background:
                      selectedVote === 'critique' ? 'var(--plum)' : 'var(--paper)',
                    color: selectedVote === 'critique' ? '#FFFFFF' : 'var(--plum)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    cursor: 'pointer',
                    fontWeight: 600,
                    transition: 'all 0.18s ease',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {selectedVote === 'critique' ? <Check size={16} /> : <ThumbsUp size={16} />}
                    {t.voteCritiqueBtn}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                    {critiqueVotes} {t.votesWord}
                  </span>
                </button>

                {(() => {
                  const primaryCounter = thread.counters[0];
                  const isPov2Voted = thread.counters.some((c) => selectedVote === c.id);
                  return (
                    <button
                      type="button"
                      disabled={!primaryCounter}
                      onClick={() => {
                        if (primaryCounter) {
                          void toggleVote(thread.id, primaryCounter.id);
                        }
                      }}
                      style={{
                        padding: '14px 16px',
                        borderRadius: 12,
                        border: isPov2Voted
                          ? '2px solid var(--teal)'
                          : '1px solid rgba(29, 110, 104, 0.28)',
                        background: isPov2Voted ? 'var(--teal)' : 'var(--teal-soft)',
                        color: isPov2Voted ? '#FFFFFF' : 'var(--teal)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        cursor: primaryCounter ? 'pointer' : 'not-allowed',
                        opacity: primaryCounter ? 1 : 0.65,
                        fontWeight: 600,
                        transition: 'all 0.18s ease',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        {isPov2Voted ? <Check size={16} /> : <ThumbsUp size={16} />}
                        {t.voteCounterBtn}
                      </span>
                      <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                        {counterVotesTotal} {t.votesWord}
                      </span>
                    </button>
                  );
                })()}
              </div>

              {/* Action bar to open Commit Your Own Idea form */}
              <div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setCounterAuthor(user?.name ?? '');
                    setOpenCounterThreadId((prev) => (prev === thread.id ? null : thread.id));
                  }}
                >
                  <MessageSquarePlus size={15} />
                  {openCounterThreadId === thread.id ? t.cancelBtn : t.writeCounterBtn}
                </button>

                {openCounterThreadId === thread.id && (
                  <form
                    onSubmit={(e) => handlePostCounter(e, thread.id)}
                    style={{
                      marginTop: 14,
                      padding: '16px 18px',
                      borderRadius: 12,
                      background: 'var(--paper)',
                      border: '1px solid var(--line)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div className="two-col-grid">
                      <label className="auth-field">
                        <span>{t.authorLabel}</span>
                        <input
                          type="text"
                          className="debate-input"
                          value={counterAuthor}
                          onChange={(e) => setCounterAuthor(e.target.value)}
                          placeholder={t.authorPlaceholder}
                        />
                      </label>
                      <label className="auth-field">
                        <span>{t.citationLabelOpt}</span>
                        <input
                          type="text"
                          className="debate-input"
                          value={counterCitation}
                          onChange={(e) => setCounterCitation(e.target.value)}
                          placeholder={t.citationPlaceholder}
                        />
                      </label>
                    </div>

                    <textarea
                      rows={3}
                      className="debate-textarea"
                      value={counterBody}
                      onChange={(e) => setCounterBody(e.target.value)}
                      placeholder={t.counterPlaceholder}
                      required
                    />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setOpenCounterThreadId(null)}
                      >
                        {t.cancelBtn}
                      </button>
                      <button type="submit" className="btn-primary">
                        {t.postCounterBtn}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
