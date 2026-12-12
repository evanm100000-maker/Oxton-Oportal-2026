import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import {
  HONORS_CATALOG,
  HONOR_CATEGORIES,
  getBadgeById,
  getUserHonorsList,
} from '../utils/honorsData';
import HonorBadgeIcon from './HonorBadgeIcon';
import {
  Home,
  ChevronRight,
  Search,
  Send,
  X,
  CheckCircle2,
  Clock,
  XCircle,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';

export default function Honors() {
  const {
    currentUser,
    honorRequests = [],
    requestHonorBadge,
    withdrawHonorRequest,
  } = useApp();

  // Sub-view modes: 'overview' (matches Image 2), 'awarded', 'requested', 'available'
  const [subView, setSubView] = useState('overview');
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [requestReason, setRequestReason] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const myEmail = (currentUser?.email || '').toLowerCase().trim();
  const currentYear = new Date().getFullYear();

  const myHonors = useMemo(() => getUserHonorsList(currentUser), [currentUser]);
  const awardedBadgeIds = useMemo(() => new Set(myHonors.map(h => h.badgeId)), [myHonors]);

  const awardedThisYearCount = useMemo(
    () =>
      myHonors.filter(h => {
        if (!h.awardedAt) return false;
        const yr = new Date(h.awardedAt).getFullYear();
        return yr === currentYear;
      }).length,
    [myHonors, currentYear]
  );

  const latestAwarded = useMemo(() => {
    if (myHonors.length === 0) return null;
    const entry = myHonors[0];
    const badge = getBadgeById(entry.badgeId);
    return badge ? { ...badge, ...entry } : null;
  }, [myHonors]);

  const myRequests = useMemo(
    () =>
      (honorRequests || [])
        .filter(r => (r.staffEmail || '').toLowerCase().trim() === myEmail)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
    [honorRequests, myEmail]
  );

  const pendingRequestBadgeIds = useMemo(
    () => new Set(myRequests.filter(r => r.status === 'Pending').map(r => r.badgeId)),
    [myRequests]
  );

  const availableBadges = useMemo(
    () => HONORS_CATALOG.filter(b => !awardedBadgeIds.has(b.id)),
    [awardedBadgeIds]
  );

  const filteredAvailableBadges = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return availableBadges.filter(b => {
      const catOk = selectedCategory === 'All' || b.category === selectedCategory;
      const textOk =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.shortDesc.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [availableBadges, searchQuery, selectedCategory]);

  const openBadgeModal = (badge, entryMeta = null) => {
    setSelectedBadge({ ...badge, entryMeta });
    setRequestReason('');
    setFeedback({ type: '', text: '' });
  };

  const handleSubmitRequest = (e) => {
    e.preventDefault();
    if (!selectedBadge) return;
    if (!requestReason.trim()) {
      setFeedback({ type: 'error', text: 'Please explain briefly how you demonstrated this badge.' });
      return;
    }
    const res = requestHonorBadge(selectedBadge.id, requestReason);
    if (res?.ok) {
      setFeedback({ type: 'success', text: `Request submitted for "${selectedBadge.name}"! Admins have been notified.` });
      setRequestReason('');
    } else {
      setFeedback({ type: 'error', text: res?.error || 'Could not submit honor request.' });
    }
  };

  const renderBreadcrumb = () => (
    <div style={styles.breadcrumbBar}>
      <button
        type="button"
        onClick={() => setSubView('overview')}
        style={styles.breadcrumbItemBtn}
        title="Honors Home"
      >
        <Home size={14} />
      </button>
      <ChevronRight size={14} style={{ opacity: 0.5 }} />
      <button
        type="button"
        onClick={() => setSubView('overview')}
        style={{
          ...styles.breadcrumbItemBtn,
          fontWeight: subView === 'overview' ? 700 : 500,
          color: subView === 'overview' ? 'var(--color-text-main)' : 'var(--color-text-muted)',
        }}
      >
        Honors
      </button>
      {subView !== 'overview' && (
        <>
          <ChevronRight size={14} style={{ opacity: 0.5 }} />
          <span style={styles.breadcrumbActive}>
            {subView === 'awarded'
              ? 'Awarded Badges'
              : subView === 'requested'
                ? 'Requested Badges'
                : 'Available Badges'}
          </span>
        </>
      )}
    </div>
  );

  const renderEmptyRequestBubble = () => (
    <div style={styles.emptyRequestedBox}>
      <svg width="112" height="92" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path
          d="M16 18 C16 11.4 21.4 6 28 6 H74 C80.6 6 86 11.4 86 18 V50 C86 56.6 80.6 62 74 62 H42 L26 76 V62 C20.4 61 16 56.2 16 50 V18 Z"
          fill="rgba(148, 163, 184, 0.25)"
        />
        <path
          d="M50 38 C50 32.5 54.5 28 60 28 H98 C103.5 28 108 32.5 108 38 V66 C108 71.5 103.5 76 98 76 H95 V88 L81 76 H60 C54.5 76 50 71.5 50 66 V38 Z"
          fill="rgba(100, 116, 139, 0.38)"
        />
        <text x="51" y="45" textAnchor="middle" fill="rgba(148, 163, 184, 0.9)" fontSize="34" fontWeight="800" fontFamily="sans-serif">
          ?
        </text>
      </svg>
      <p style={{ margin: '10px 0 0 0', fontSize: '0.86rem', color: 'var(--color-text-muted)', textAlign: 'center', lineHeight: 1.45 }}>
        You have not requested any badges at the moment.
      </p>
    </div>
  );

  return (
    <div style={styles.container}>
      <div style={styles.topTitleRow}>
        <div>
          <h2 style={styles.pageHeading}>Honors</h2>
          {renderBreadcrumb()}
        </div>
        {subView !== 'overview' && (
          <button type="button" onClick={() => setSubView('overview')} className="btn-secondary" style={styles.backBtn}>
            <ArrowLeft size={15} /> Back to Overview
          </button>
        )}
      </div>

      {/* OVERVIEW LAYOUT (matching Image 2) */}
      {subView === 'overview' && (
        <div className="glass-panel" style={styles.overviewOuterCard}>
          {/* Top Section: Your Statistics + Recently Awarded */}
          <div className="honors-top-grid" style={styles.topStatsGrid}>
            <div>
              <h4 style={styles.sectionLabel}>Your Statistics</h4>
              <div style={styles.statsCard}>
                <div style={styles.statRow}>
                  <span style={styles.statNum}>{awardedThisYearCount}</span>
                  <span style={styles.statText}>Badges awarded this year</span>
                </div>
                <div style={styles.statRow}>
                  <span style={styles.statNum}>{myHonors.length}</span>
                  <span style={styles.statText}>
                    {myHonors.length === 1 ? 'Badge awarded in total' : 'Badges awarded in total'}
                  </span>
                </div>
                <div style={styles.statRow}>
                  <span style={styles.statNum}>{availableBadges.length}</span>
                  <span style={styles.statText}>Badges available to achieve</span>
                </div>
              </div>
            </div>

            <div>
              <h4 style={styles.sectionLabel}>Recently Awarded</h4>
              {latestAwarded ? (
                <button
                  type="button"
                  onClick={() => openBadgeModal(latestAwarded, latestAwarded)}
                  style={styles.recentAwardCard}
                  title="Inspect your latest awarded Honor"
                >
                  <HonorBadgeIcon badge={latestAwarded} size={86} />
                  <span style={styles.recentAwardName}>{latestAwarded.name}</span>
                </button>
              ) : (
                <div style={styles.recentEmptyCard}>
                  <Sparkles size={28} color="#94a3b8" style={{ opacity: 0.7 }} />
                  <span style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
                    No badges awarded yet. Request one from Available Badges!
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Bottom 3 Columns: Awarded Badges | Requested Badges | Available Badges */}
          <div className="honors-three-cols" style={styles.threeColsGrid}>
            {/* Col 1: Awarded Badges */}
            <div style={styles.colWrap}>
              <button
                type="button"
                onClick={() => setSubView('awarded')}
                style={styles.colHeaderBtn}
              >
                <span>Awarded Badges</span>
                <ChevronRight size={15} />
              </button>
              <div style={styles.colBox}>
                {myHonors.length === 0 ? (
                  <div style={styles.emptyColNote}>
                    You haven&apos;t received any Honor badges yet. Browse Available Badges to request your first!
                  </div>
                ) : (
                  myHonors.slice(0, 6).map(entry => {
                    const badge = getBadgeById(entry.badgeId);
                    if (!badge) return null;
                    return (
                      <button
                        key={badge.id}
                        type="button"
                        onClick={() => openBadgeModal(badge, entry)}
                        style={styles.badgeListItem}
                      >
                        <HonorBadgeIcon badge={badge} size={38} />
                        <div style={styles.badgeListText}>
                          <strong style={styles.badgeItemTitle}>{badge.name}</strong>
                          <span style={styles.badgeItemSub}>{badge.shortDesc}</span>
                        </div>
                        <ChevronRight size={15} style={{ opacity: 0.55, flexShrink: 0 }} />
                      </button>
                    );
                  })
                )}
                {myHonors.length > 6 && (
                  <button type="button" onClick={() => setSubView('awarded')} style={styles.viewAllLinkBtn}>
                    View all {myHonors.length} awarded badges →
                  </button>
                )}
              </div>
            </div>

            {/* Col 2: Requested Badges */}
            <div style={styles.colWrap}>
              <button
                type="button"
                onClick={() => setSubView('requested')}
                style={styles.colHeaderBtn}
              >
                <span>Requested Badges</span>
                <ChevronRight size={15} />
              </button>
              <div style={styles.colBox}>
                {myRequests.length === 0 ? (
                  renderEmptyRequestBubble()
                ) : (
                  myRequests.slice(0, 5).map(req => {
                    const badge = getBadgeById(req.badgeId);
                    return (
                      <div key={req.id} style={styles.requestListItem}>
                        {badge && <HonorBadgeIcon badge={badge} size={36} muted={req.status === 'Declined'} />}
                        <div style={styles.badgeListText}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={styles.badgeItemTitle}>{badge?.name || req.badgeName}</strong>
                            <span
                              style={{
                                ...styles.statusPill,
                                color:
                                  req.status === 'Approved'
                                    ? '#10b981'
                                    : req.status === 'Declined'
                                      ? '#ef4444'
                                      : '#f59e0b',
                                borderColor:
                                  req.status === 'Approved'
                                    ? 'rgba(16,185,129,0.4)'
                                    : req.status === 'Declined'
                                      ? 'rgba(239,68,68,0.4)'
                                      : 'rgba(245,158,11,0.4)',
                                background:
                                  req.status === 'Approved'
                                    ? 'rgba(16,185,129,0.12)'
                                    : req.status === 'Declined'
                                      ? 'rgba(239,68,68,0.12)'
                                      : 'rgba(245,158,11,0.12)',
                              }}
                            >
                              {req.status}
                            </span>
                          </div>
                          <span style={styles.badgeItemSub}>
                            {req.reviewNote ? `Admin: ${req.reviewNote}` : req.reason}
                          </span>
                        </div>
                        {req.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => withdrawHonorRequest(req.id)}
                            style={styles.withdrawMiniBtn}
                            title="Withdraw Request"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Col 3: Available Badges */}
            <div style={styles.colWrap}>
              <button
                type="button"
                onClick={() => setSubView('available')}
                style={styles.colHeaderBtn}
              >
                <span>Available Badges ({availableBadges.length})</span>
                <ChevronRight size={15} />
              </button>
              <div style={styles.colBox}>
                {availableBadges.slice(0, 5).map(badge => {
                  const isPending = pendingRequestBadgeIds.has(badge.id);
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      onClick={() => openBadgeModal(badge)}
                      style={styles.badgeListItem}
                    >
                      <HonorBadgeIcon badge={badge} size={38} />
                      <div style={styles.badgeListText}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <strong style={styles.badgeItemTitle}>{badge.name}</strong>
                          {isPending && (
                            <span style={{ ...styles.statusPill, color: '#f59e0b', borderColor: 'rgba(245,158,11,0.4)', background: 'rgba(245,158,11,0.12)' }}>
                              Requested
                            </span>
                          )}
                        </div>
                        <span style={styles.badgeItemSub}>{badge.shortDesc}</span>
                      </div>
                      <ChevronRight size={15} style={{ opacity: 0.55, flexShrink: 0 }} />
                    </button>
                  );
                })}
                {availableBadges.length > 5 && (
                  <button type="button" onClick={() => setSubView('available')} style={styles.viewAllLinkBtn}>
                    Browse all {availableBadges.length} available Luma badges →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW: AWARDED BADGES */}
      {subView === 'awarded' && (
        <div className="glass-panel" style={styles.overviewOuterCard}>
          <div style={styles.subHeader}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-text-main)' }}>
              Awarded Badges ({myHonors.length})
            </h3>
          </div>
          {myHonors.length === 0 ? (
            <div style={styles.emptyColNote}>You haven&apos;t earned any Honor badges yet.</div>
          ) : (
            <div style={styles.badgeCatalogGrid}>
              {myHonors.map(entry => {
                const badge = getBadgeById(entry.badgeId);
                if (!badge) return null;
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => openBadgeModal(badge, entry)}
                    style={styles.catalogCard}
                  >
                    <div style={styles.catalogHexBox}>
                      <HonorBadgeIcon badge={badge} size={88} />
                    </div>
                    <strong style={styles.catalogTitle}>{badge.name}</strong>
                    <span style={styles.catalogItalicDesc}>{badge.shortDesc}</span>
                    {entry.awardedAt && (
                      <span style={{ fontSize: '0.72rem', color: '#10b981', marginTop: '4px', fontWeight: 600 }}>
                        Awarded {new Date(entry.awardedAt).toLocaleDateString()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW: REQUESTED BADGES */}
      {subView === 'requested' && (
        <div className="glass-panel" style={styles.overviewOuterCard}>
          <div style={styles.subHeader}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-text-main)' }}>
              My Honor Requests ({myRequests.length})
            </h3>
            <button type="button" className="btn-primary" onClick={() => setSubView('available')} style={{ padding: '8px 14px', fontSize: '0.84rem' }}>
              Request a New Badge
            </button>
          </div>
          {myRequests.length === 0 ? (
            renderEmptyRequestBubble()
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
              {myRequests.map(req => {
                const badge = getBadgeById(req.badgeId);
                return (
                  <div key={req.id} style={styles.requestFullCard}>
                    {badge && <HonorBadgeIcon badge={badge} size={48} muted={req.status === 'Declined'} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ color: 'var(--color-text-main)', fontSize: '0.96rem' }}>
                          {badge?.name || req.badgeName}
                        </strong>
                        <span
                          style={{
                            ...styles.statusPill,
                            color: req.status === 'Approved' ? '#10b981' : req.status === 'Declined' ? '#ef4444' : '#f59e0b',
                            borderColor: req.status === 'Approved' ? 'rgba(16,185,129,0.4)' : req.status === 'Declined' ? 'rgba(239,68,68,0.4)' : 'rgba(245,158,11,0.4)',
                            background: req.status === 'Approved' ? 'rgba(16,185,129,0.12)' : req.status === 'Declined' ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)',
                          }}
                        >
                          {req.status === 'Approved' ? <CheckCircle2 size={11} /> : req.status === 'Declined' ? <XCircle size={11} /> : <Clock size={11} />}
                          {req.status}
                        </span>
                      </div>
                      <p style={{ margin: '4px 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                        Your reason: {req.reason}
                      </p>
                      {req.reviewNote && (
                        <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--color-primary)' }}>
                          Reviewed by {req.reviewedByName}: {req.reviewNote}
                        </p>
                      )}
                    </div>
                    {req.status === 'Pending' && (
                      <button type="button" onClick={() => withdrawHonorRequest(req.id)} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                        Withdraw
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW: AVAILABLE BADGES (matches Image 1 card grid!) */}
      {subView === 'available' && (
        <div className="glass-panel" style={styles.overviewOuterCard}>
          <div style={styles.subHeader}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-text-main)' }}>
              Available Luma Honors ({filteredAvailableBadges.length} / {HONORS_CATALOG.length} Total Badges)
            </h3>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '340px' }}>
              <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                placeholder="Search badges by name or skill..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="input-field"
                style={{ paddingLeft: '36px', width: '100%' }}
              />
            </div>
          </div>

          <div style={styles.categoryRow}>
            {HONOR_CATEGORIES.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  ...styles.categoryPill,
                  background: selectedCategory === cat ? 'var(--color-primary)' : 'rgba(148, 163, 184, 0.1)',
                  color: selectedCategory === cat ? '#fff' : 'var(--color-text-muted)',
                  borderColor: selectedCategory === cat ? 'var(--color-primary)' : 'var(--color-border)',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={styles.badgeCatalogGrid}>
            {filteredAvailableBadges.map(badge => {
              const isPending = pendingRequestBadgeIds.has(badge.id);
              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => openBadgeModal(badge)}
                  style={styles.catalogCard}
                >
                  {/* Image-1 style crest square */}
                  <div style={styles.catalogHexBox}>
                    <HonorBadgeIcon badge={badge} size={96} muted={false} />
                  </div>
                  <strong style={styles.catalogTitle}>{badge.name}</strong>
                  <span style={styles.catalogItalicDesc}>{badge.shortDesc}</span>
                  <span style={styles.catalogCategoryTag}>
                    {isPending ? 'Pending Approval' : badge.category}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* BADGE DETAIL & REQUEST MODAL (Image 1 showcase!) */}
      {selectedBadge &&
        createPortal(
          <div style={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) setSelectedBadge(null); }}>
            <div className="glass-panel" style={styles.modalCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={styles.modalCategoryPill}>{selectedBadge.category}</span>
                <button type="button" onClick={() => setSelectedBadge(null)} style={styles.modalCloseBtn} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <div style={styles.modalShowcaseSquare}>
                <HonorBadgeIcon
                  badge={selectedBadge}
                  size={132}
                />
              </div>

              <div style={styles.modalBadgeTextBlock}>
                <h3 style={styles.modalBadgeTitle}>{selectedBadge.name}</h3>
                <p style={styles.modalBadgeItalic}>{selectedBadge.shortDesc}</p>
                <p style={styles.modalBadgeFull}>{selectedBadge.description}</p>
                <div style={styles.criteriaBox}>
                  <strong>How to earn:</strong> {selectedBadge.criteria}
                </div>
              </div>

              {awardedBadgeIds.has(selectedBadge.id) ? (
                <div style={styles.awardedBanner}>
                  <CheckCircle2 size={18} />
                  <div>
                    <strong>You have earned this Honor!</strong>
                    {selectedBadge.entryMeta?.note && (
                      <div style={{ fontSize: '0.82rem', marginTop: '2px' }}>Citation: {selectedBadge.entryMeta.note}</div>
                    )}
                  </div>
                </div>
              ) : pendingRequestBadgeIds.has(selectedBadge.id) ? (
                <div style={styles.pendingBanner}>
                  <Clock size={18} />
                  <span>Your request for this Honor badge is currently awaiting admin review.</span>
                </div>
              ) : (
                <form onSubmit={handleSubmitRequest} style={styles.requestForm}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--color-text-main)' }}>
                    Why should you receive &quot;{selectedBadge.name}&quot;?
                  </label>
                  <textarea
                    rows={3}
                    value={requestReason}
                    onChange={e => setRequestReason(e.target.value)}
                    placeholder="Mention flights, shifts, or specific examples where you demonstrated this..."
                    className="input-field"
                    style={{ width: '100%', resize: 'vertical' }}
                  />
                  {feedback.text && (
                    <div
                      style={{
                        fontSize: '0.83rem',
                        fontWeight: 600,
                        color: feedback.type === 'error' ? '#f87171' : '#34d399',
                      }}
                    >
                      {feedback.text}
                    </div>
                  )}
                  <button type="submit" className="btn-primary" style={{ borderRadius: '10px', padding: '11px 18px', width: '100%' }}>
                    <Send size={15} /> Request Badge
                  </button>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '18px' },
  topTitleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' },
  pageHeading: { margin: '0 0 8px 0', fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-text-main)' },
  breadcrumbBar: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '7px 14px',
    borderRadius: '10px',
    background: 'rgba(148, 163, 184, 0.08)',
    border: '1px solid var(--color-border)',
    fontSize: '0.84rem',
  },
  breadcrumbItemBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    background: 'transparent',
    border: 'none',
    padding: 0,
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    fontSize: '0.84rem',
  },
  breadcrumbActive: { fontWeight: 700, color: 'var(--color-text-main)' },
  backBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.84rem' },
  overviewOuterCard: { padding: '24px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '24px' },
  topStatsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '20px',
    maxWidth: '580px',
  },
  sectionLabel: { margin: '0 0 10px 0', fontSize: '0.96rem', fontWeight: 700, color: 'var(--color-text-main)' },
  statsCard: {
    background: 'rgba(148, 163, 184, 0.08)',
    border: '1px solid var(--color-border)',
    borderRadius: '14px',
    padding: '16px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    minHeight: '180px',
    justifyContent: 'center',
  },
  statRow: { display: 'flex', flexDirection: 'column', gap: '1px' },
  statNum: { fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text-main)', lineHeight: 1.15 },
  statText: { fontSize: '0.8rem', color: 'var(--color-text-muted)' },
  recentAwardCard: {
    width: '100%',
    minHeight: '180px',
    borderRadius: '14px',
    background: 'rgba(16, 185, 129, 0.14)',
    border: '1px solid rgba(16, 185, 129, 0.28)',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    cursor: 'pointer',
    transition: 'transform 0.15s ease',
  },
  recentAwardName: { fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-main)', textAlign: 'center' },
  recentEmptyCard: {
    width: '100%',
    minHeight: '180px',
    borderRadius: '14px',
    background: 'rgba(148, 163, 184, 0.08)',
    border: '1px dashed var(--color-border)',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
  },
  threeColsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '18px',
  },
  colWrap: { display: 'flex', flexDirection: 'column', gap: '10px' },
  colHeaderBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    background: 'transparent',
    border: 'none',
    padding: 0,
    color: 'var(--color-text-main)',
    fontSize: '0.96rem',
    fontWeight: 700,
    cursor: 'pointer',
    textAlign: 'left',
  },
  colBox: {
    background: 'rgba(148, 163, 184, 0.07)',
    border: '1px solid var(--color-border)',
    borderRadius: '14px',
    padding: '12px',
    minHeight: '290px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  badgeListItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    padding: '10px 10px',
    borderRadius: '10px',
    background: 'transparent',
    border: '1px solid transparent',
    cursor: 'pointer',
    textAlign: 'left',
    color: 'var(--color-text-main)',
    transition: 'background-color 0.15s ease, border-color 0.15s ease',
  },
  requestListItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px',
    borderRadius: '10px',
    background: 'rgba(255,255,255,0.02)',
    border: '1px solid var(--color-border)',
  },
  badgeListText: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' },
  badgeItemTitle: { fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  badgeItemSub: { fontSize: '0.78rem', color: 'var(--color-text-muted)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
  statusPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 7px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '0.68rem',
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  withdrawMiniBtn: {
    background: 'rgba(239, 68, 68, 0.12)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    color: '#ef4444',
    borderRadius: '6px',
    width: '26px',
    height: '26px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  },
  emptyRequestedBox: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px 16px',
  },
  emptyColNote: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px 14px',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    textAlign: 'center',
  },
  viewAllLinkBtn: {
    marginTop: 'auto',
    background: 'transparent',
    border: 'none',
    color: 'var(--color-primary)',
    fontSize: '0.82rem',
    fontWeight: 700,
    cursor: 'pointer',
    padding: '6px 4px',
    textAlign: 'left',
  },
  subHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' },
  categoryRow: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  categoryPill: {
    padding: '6px 12px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '0.79rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  badgeCatalogGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
    gap: '16px',
  },
  catalogCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    textAlign: 'left',
    padding: '14px',
    borderRadius: '14px',
    background: 'rgba(148, 163, 184, 0.06)',
    border: '1px solid var(--color-border)',
    cursor: 'pointer',
    gap: '8px',
    transition: 'transform 0.16s ease, border-color 0.16s ease',
  },
  catalogHexBox: {
    width: '100%',
    aspectRatio: '1 / 0.85',
    borderRadius: '12px',
    background: 'rgba(148, 163, 184, 0.08)',
    border: '1px solid var(--color-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
  },
  catalogTitle: { fontSize: '0.96rem', fontWeight: 700, color: 'var(--color-text-main)', marginTop: '2px' },
  catalogItalicDesc: { fontSize: '0.81rem', fontStyle: 'italic', color: 'var(--color-text-muted)', lineHeight: 1.35 },
  catalogCategoryTag: {
    fontSize: '0.7rem',
    fontWeight: 700,
    color: 'var(--color-primary)',
    marginTop: 'auto',
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  requestFullCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '14px 16px',
    borderRadius: '12px',
    background: 'rgba(148, 163, 184, 0.06)',
    border: '1px solid var(--color-border)',
    flexWrap: 'wrap',
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(2, 6, 23, 0.72)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '16px',
  },
  modalCard: {
    width: '100%',
    maxWidth: '460px',
    padding: '24px',
    borderRadius: '18px',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    maxHeight: '90vh',
    overflowY: 'auto',
  },
  modalCloseBtn: {
    background: 'rgba(148, 163, 184, 0.14)',
    border: '1px solid var(--color-border)',
    borderRadius: '8px',
    width: '32px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-text-main)',
    cursor: 'pointer',
  },
  modalShowcaseSquare: {
    width: '100%',
    padding: '20px',
    borderRadius: '14px',
    background: 'rgba(148, 163, 184, 0.08)',
    border: '1px solid var(--color-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBadgeTextBlock: { display: 'flex', flexDirection: 'column', gap: '6px' },
  modalCategoryPill: {
    alignSelf: 'flex-start',
    padding: '3px 10px',
    borderRadius: '999px',
    background: 'rgba(99, 102, 241, 0.14)',
    color: 'var(--color-primary)',
    fontSize: '0.72rem',
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  modalBadgeTitle: { margin: 0, fontSize: '1.3rem', fontWeight: 800, color: 'var(--color-text-main)' },
  modalBadgeItalic: { margin: 0, fontSize: '0.92rem', fontStyle: 'italic', color: 'var(--color-text-muted)' },
  modalBadgeFull: { margin: '4px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-main)', lineHeight: 1.5 },
  criteriaBox: {
    marginTop: '6px',
    padding: '10px 12px',
    borderRadius: '10px',
    background: 'rgba(148, 163, 184, 0.08)',
    border: '1px solid var(--color-border)',
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    lineHeight: 1.45,
  },
  awardedBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 14px',
    borderRadius: '10px',
    background: 'rgba(16, 185, 129, 0.14)',
    border: '1px solid rgba(16, 185, 129, 0.35)',
    color: '#10b981',
    fontSize: '0.86rem',
  },
  pendingBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 14px',
    borderRadius: '10px',
    background: 'rgba(245, 158, 11, 0.14)',
    border: '1px solid rgba(245, 158, 11, 0.35)',
    color: '#f59e0b',
    fontSize: '0.86rem',
  },
  requestForm: { display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' },
};
