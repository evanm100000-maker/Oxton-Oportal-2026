import { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { motion } from 'framer-motion';
import {
  Megaphone, AlertTriangle, Hammer, Trash2, ExternalLink, Search,
  Pin, CheckCircle2, Clock, Users, ChevronDown, ChevronUp, Shield
} from 'lucide-react';
import { renderTextWithLinks, normalizeUrl } from '../utils/linkUtils';

const escapeEmail = (email) => (email ? email.replace(/\./g, ',') : '');

function formatRelativeTime(ts, nowMs) {
  const t = new Date(ts).getTime();
  if (isNaN(t)) return '';
  const diffSec = Math.floor((nowMs - t) / 1000);
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(t).toLocaleDateString();
}

const calculateTimeLeft = (targetDate, now) => {
  if (!targetDate) return null;
  const target = new Date(targetDate);
  if (isNaN(target.getTime())) return null;
  const difference = target.getTime() - now;
  if (difference <= 0) return null;
  return {
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((difference / 1000 / 60) % 60),
    seconds: Math.floor((difference / 1000) % 60)
  };
};

const CountdownTimer = ({ targetDate }) => {
  const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(targetDate, Date.now()));

  useEffect(() => {
    if (!targetDate) return;
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(targetDate, Date.now()));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  if (!timeLeft) {
    return (
      <div className="ann-countdown-box">
        <Clock size={14} color="#10b981" />
        <span style={{ color: '#10b981', fontWeight: '700', fontSize: '0.84rem' }}>Countdown Complete</span>
      </div>
    );
  }

  const pad = (num) => String(num || 0).padStart(2, '0');

  return (
    <div className="ann-countdown-box">
      {[
        { label: 'Days', val: pad(timeLeft.days) },
        { label: 'Hrs', val: pad(timeLeft.hours) },
        { label: 'Min', val: pad(timeLeft.minutes) },
        { label: 'Sec', val: pad(timeLeft.seconds) }
      ].map(unit => (
        <div key={unit.label} className="ann-countdown-unit">
          <span className="ann-countdown-num">{unit.val}</span>
          <span className="ann-countdown-lbl">{unit.label}</span>
        </div>
      ))}
    </div>
  );
};

export default function Announcements() {
  const {
    announcements = [],
    users = [],
    deleteAnnouncement,
    togglePinAnnouncement,
    acknowledgeAnnouncement,
    currentUser
  } = useApp();

  const [typeFilter, setTypeFilter] = useState('All'); // 'All' | 'Pinned' | 'Severe' | 'Maintenance' | 'Normal'
  const [audienceFilter, setAudienceFilter] = useState('All'); // 'All' | 'Staff' | 'Passenger'
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedAckId, setExpandedAckId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const userMap = useMemo(() => {
    const m = new Map();
    (users || []).forEach(u => {
      if (u?.email) m.set(u.email.toLowerCase().trim(), u);
    });
    return m;
  }, [users]);

  const safeAnnouncements = useMemo(
    () => (Array.isArray(announcements) ? announcements.filter(Boolean) : []),
    [announcements]
  );

  const safeMyEmail = escapeEmail(currentUser?.email || '');

  const kpis = useMemo(() => {
    const pinnedCount = safeAnnouncements.filter(a => a.pinned).length;
    const priorityCount = safeAnnouncements.filter(a => a.type === 'Severe' || a.type === 'Maintenance').length;
    const unackedCount = safeAnnouncements.filter(a => !a.acknowledgedBy?.[safeMyEmail]).length;
    return {
      total: safeAnnouncements.length,
      pinnedCount,
      priorityCount,
      unackedCount
    };
  }, [safeAnnouncements, safeMyEmail]);

  const sortedAndFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return safeAnnouncements
      .filter(ann => {
        if (typeFilter === 'Pinned' && !ann.pinned) return false;
        if (['Severe', 'Maintenance', 'Normal'].includes(typeFilter) && ann.type !== typeFilter) return false;
        if (audienceFilter !== 'All' && (ann.targetAudience || 'All') !== audienceFilter) return false;
        if (!q) return true;
        const haystack = `${ann.title || ''} ${ann.subtitle || ''} ${ann.message || ''} ${ann.authorName || ''} ${ann.type || ''}`.toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime();
      });
  }, [safeAnnouncements, typeFilter, audienceFilter, searchQuery]);

  const getTypeMeta = (annType) => {
    switch (annType) {
      case 'Severe':
        return {
          Icon: AlertTriangle,
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.14)',
          border: 'rgba(239, 68, 68, 0.38)',
          accent: '#ef4444'
        };
      case 'Maintenance':
        return {
          Icon: Hammer,
          color: '#f59e0b',
          bg: 'rgba(245, 158, 11, 0.14)',
          border: 'rgba(245, 158, 11, 0.38)',
          accent: '#f59e0b'
        };
      default:
        return {
          Icon: Megaphone,
          color: '#8b5cf6',
          bg: 'rgba(139, 92, 246, 0.14)',
          border: 'rgba(139, 92, 246, 0.35)',
          accent: '#6366f1'
        };
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Header */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.24) 0%, rgba(99, 102, 241, 0.14) 100%)',
            border: '1px solid rgba(139, 92, 246, 0.4)',
            color: '#a78bfa',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Megaphone size={23} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', margin: 0, color: 'var(--color-text-main)', letterSpacing: '-0.02em' }}>
              Announcements
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              Official airline notices, operational alerts, countdowns, and staff acknowledgements.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
            <Megaphone size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.total}</div>
            <div className="alloc-kpi-label">Active Notices</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
            <Pin size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.pinnedCount}</div>
            <div className="alloc-kpi-label">Pinned Notices</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#f87171' }}>
            <AlertTriangle size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.priorityCount}</div>
            <div className="alloc-kpi-label">Severe / Maintenance</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: kpis.unackedCount > 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(16, 185, 129, 0.14)', color: kpis.unackedCount > 0 ? '#38bdf8' : '#10b981' }}>
            <CheckCircle2 size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.unackedCount}</div>
            <div className="alloc-kpi-label">Awaiting Your Ack</div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="alloc-toolbar glass-panel">
        <div className="alloc-filter-pills">
          {['All', 'Pinned', 'Severe', 'Maintenance', 'Normal'].map(pill => (
            <button
              key={pill}
              type="button"
              onClick={() => setTypeFilter(pill)}
              className={`alloc-filter-chip ${typeFilter === pill ? 'is-active' : ''}`}
            >
              {pill}
            </button>
          ))}
        </div>

        <div className="alloc-toolbar-right">
          <select
            value={audienceFilter}
            onChange={e => setAudienceFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', minWidth: '140px', padding: '7px 11px', fontSize: '0.83rem' }}
          >
            <option value="All">All Audiences</option>
            <option value="Staff">Staff Only</option>
            <option value="Passenger">Passengers</option>
          </select>

          <div className="alloc-search-wrap">
            <Search size={15} color="var(--color-text-muted)" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search notices, titles, authors..."
              className="alloc-search-input"
            />
          </div>
        </div>
      </div>

      {/* Announcements Feed */}
      {sortedAndFiltered.length === 0 ? (
        <div className="portal-empty-state">
          <Megaphone size={46} style={{ opacity: 0.35 }} />
          <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>
            No announcements match your filters
          </p>
          <span style={{ fontSize: '0.86rem' }}>
            {searchQuery || typeFilter !== 'All' || audienceFilter !== 'All'
              ? 'Try clearing your search or changing the filters above.'
              : 'Official notices published in the Admin Dashboard will appear here.'}
          </span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {sortedAndFiltered.map((ann, index) => {
            const meta = getTypeMeta(ann.type);
            const TypeIcon = meta.Icon;
            const authorUser = userMap.get((ann.authorEmail || '').toLowerCase().trim());
            const ackMap = ann.acknowledgedBy || {};
            const ackEntries = Object.values(ackMap).filter(Boolean);
            const isAcked = Boolean(ackMap[safeMyEmail]);
            const isAckOpen = expandedAckId === ann.id;
            const initials = (ann.authorName || 'A').split(' ').map(s => s.charAt(0)).join('').slice(0, 2).toUpperCase();

            return (
              <motion.article
                key={ann.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.04, 0.25) }}
                className="glass-panel ann-card-v2"
                style={{
                  borderColor: ann.pinned ? 'rgba(245, 158, 11, 0.45)' : meta.border,
                  borderLeftWidth: '4px',
                  borderLeftColor: meta.accent
                }}
              >
                {/* Header Row (no overlapping absolute badges) */}
                <div className="ann-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    {authorUser?.profilePicture ? (
                      <img
                        src={authorUser.profilePicture}
                        alt={ann.authorName}
                        style={{ width: '40px', height: '40px', borderRadius: '11px', objectFit: 'cover', flexShrink: 0 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '11px',
                          background: meta.bg,
                          border: `1px solid ${meta.border}`,
                          color: meta.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: '800',
                          fontSize: '0.85rem',
                          flexShrink: 0
                        }}
                      >
                        {initials}
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: '700', fontSize: '0.96rem', color: 'var(--color-text-main)' }}>
                          {ann.authorName || 'Administration'}
                        </span>
                        {authorUser?.siteRole && (
                          <span className="alloc-meta-pill" style={{ padding: '2px 7px', fontSize: '0.7rem' }}>
                            <Shield size={10} /> {authorUser.siteRole}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '2px' }} title={new Date(ann.timestamp).toLocaleString()}>
                        {formatRelativeTime(ann.timestamp, nowMs)} &bull; {new Date(ann.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  {/* Badges & Admin Controls */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                    {ann.pinned && (
                      <span className="alloc-meta-pill" style={{ background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.38)' }}>
                        <Pin size={11} /> Pinned
                      </span>
                    )}
                    <span className="alloc-meta-pill" style={{ background: meta.bg, color: meta.color, borderColor: meta.border }}>
                      <TypeIcon size={12} /> {ann.type || 'Normal'}
                    </span>
                    {ann.targetAudience && ann.targetAudience !== 'All' && (
                      <span className="alloc-meta-pill">
                        {ann.targetAudience}
                      </span>
                    )}
                    {currentUser?.isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => togglePinAnnouncement?.(ann.id, !ann.pinned)}
                          className="btn-secondary alloc-icon-btn"
                          style={{ color: ann.pinned ? '#fbbf24' : undefined }}
                          title={ann.pinned ? 'Unpin Announcement' : 'Pin Announcement'}
                        >
                          <Pin size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Delete this announcement?')) deleteAnnouncement(ann.id);
                          }}
                          className="btn-danger alloc-icon-btn"
                          title="Delete Announcement"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {ann.title && (
                    <h3 style={{ margin: 0, fontSize: '1.22rem', fontWeight: '800', color: 'var(--color-text-main)', letterSpacing: '-0.01em' }}>
                      {renderTextWithLinks(ann.title)}
                    </h3>
                  )}
                  {ann.subtitle && (
                    <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '600', color: meta.color }}>
                      {renderTextWithLinks(ann.subtitle)}
                    </h4>
                  )}
                  <div style={{ fontSize: '0.94rem', color: 'var(--color-text-main)', lineHeight: 1.62, whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: '4px' }}>
                    {renderTextWithLinks(ann.message)}
                  </div>
                </div>

                {ann.countdownDate && <CountdownTimer targetDate={ann.countdownDate} />}

                {/* Footer: External Link + Acknowledgement */}
                <div className="em-footer-actions">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={isAcked}
                      onClick={() => acknowledgeAnnouncement?.(ann.id)}
                      className={isAcked ? 'btn-secondary' : 'btn-primary'}
                      style={{
                        padding: '7px 13px',
                        fontSize: '0.8rem',
                        borderRadius: '8px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: isAcked ? 'rgba(16, 185, 129, 0.14)' : undefined,
                        borderColor: isAcked ? 'rgba(16, 185, 129, 0.35)' : undefined,
                        color: isAcked ? '#34d399' : undefined,
                        cursor: isAcked ? 'default' : 'pointer'
                      }}
                    >
                      <CheckCircle2 size={14} />
                      <span>{isAcked ? 'Acknowledged' : 'Acknowledge Notice'}</span>
                    </button>

                    {ann.linkUrl && (
                      <a
                        href={normalizeUrl(ann.linkUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                        style={{
                          padding: '7px 13px',
                          borderRadius: '8px',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <span>Open Link</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedAckId(isAckOpen ? null : ann.id)}
                    className="btn-secondary"
                    style={{ padding: '6px 11px', fontSize: '0.78rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Users size={13} />
                    <span>{ackEntries.length} Acknowledged</span>
                    {isAckOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>

                {isAckOpen && (
                  <div className="em-roster-drawer">
                    {ackEntries.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                        No staff acknowledgements recorded yet.
                      </span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {ackEntries.map((ack, idx) => (
                          <span key={idx} className="alloc-crew-chip is-attending">
                            {ack.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
