import { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import {
  Calendar, Clock, MapPin, Users, Search, CheckCircle2, Star, XCircle,
  ExternalLink, UserCheck, Sparkles, ChevronDown, ChevronUp, ShieldAlert
} from 'lucide-react';
import { renderTextWithLinks, normalizeUrl } from '../utils/linkUtils';

const escapeEmail = (email) => (email ? email.replace(/\./g, ',') : '');
const unescapeEmail = (email) => (email ? email.replace(/,/g, '.') : '');

const EVENT_CATEGORIES = ['All', 'Community', 'Training', 'Special Flight', 'Awards', 'Staff Social', 'Other'];

function getCountdownText(dateStr, nowMs) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const diff = d.getTime() - nowMs;
  if (diff < -2 * 60 * 60 * 1000) return { label: 'Completed', tone: 'muted' };
  if (diff <= 0) return { label: 'Happening Now', tone: 'live' };
  const mins = Math.floor(diff / 60000);
  const days = Math.floor(mins / 1440);
  const hrs = Math.floor((mins % 1440) / 60);
  if (days >= 1) return { label: `In ${days}d ${hrs}h`, tone: 'upcoming' };
  if (hrs >= 1) return { label: `In ${hrs}h ${mins % 60}m`, tone: 'soon' };
  return { label: `In ${mins}m`, tone: 'soon' };
}

export default function Events() {
  const { events = [], users = [], currentUser, rsvpEvent } = useApp();

  const targetEventId = new URLSearchParams(window.location.search).get('eventId');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [timeView, setTimeView] = useState(() => {
    if (targetEventId) {
      const target = (events || []).find(e => e.id === targetEventId);
      if (target && new Date(target.date).getTime() < Date.now() - 2 * 60 * 60 * 1000) {
        return 'past';
      }
    }
    return 'upcoming';
  }); // 'upcoming' | 'past'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRosterId, setExpandedRosterId] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (targetEventId) {
      setTimeout(() => {
        const el = document.getElementById(`event-${targetEventId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }
  }, [targetEventId, events]);

  const userMap = useMemo(() => {
    const m = new Map();
    (users || []).forEach(u => {
      if (u?.email) m.set(u.email.toLowerCase().trim(), u);
    });
    return m;
  }, [users]);

  const resolveStaffLabel = useCallback((emailOrName) => {
    if (!emailOrName) return '';
    const u = userMap.get(emailOrName.toLowerCase().trim());
    return u ? `${u.firstName} ${u.lastName} (@${u.robloxUsername})` : emailOrName;
  }, [userMap]);

  const { upcomingEvents, pastEvents } = useMemo(() => {
    const cutoff = nowMs - 2 * 60 * 60 * 1000;
    const up = [];
    const past = [];
    (events || []).forEach(ev => {
      if (!ev) return;
      const t = new Date(ev.date).getTime();
      if (isNaN(t) || t >= cutoff) up.push(ev);
      else past.push(ev);
    });
    up.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    past.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return { upcomingEvents: up, pastEvents: past };
  }, [events, nowMs]);

  const safeMyEmail = escapeEmail(currentUser?.email || '');

  const kpis = useMemo(() => {
    const mandatoryCount = upcomingEvents.filter(e => e.mandatory).length;
    const myGoingCount = upcomingEvents.filter(e => e.rsvps?.[safeMyEmail] === 'Going').length;
    const nextEvent = upcomingEvents[0] || null;
    const nextCd = nextEvent ? getCountdownText(nextEvent.date, nowMs) : null;
    return { mandatoryCount, myGoingCount, nextEvent, nextCd };
  }, [upcomingEvents, safeMyEmail, nowMs]);

  const displayedEvents = useMemo(() => {
    const base = timeView === 'upcoming' ? upcomingEvents : pastEvents;
    const q = searchQuery.trim().toLowerCase();
    return base.filter(ev => {
      const cat = ev.category || 'Community';
      if (categoryFilter !== 'All' && cat !== categoryFilter) return false;
      if (!q) return true;
      const hostName = ev.hostName || resolveStaffLabel(ev.hostEmail);
      const haystack = `${ev.title || ''} ${ev.description || ''} ${ev.location || ''} ${cat} ${hostName} ${ev.notes || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [timeView, upcomingEvents, pastEvents, categoryFilter, searchQuery, resolveStaffLabel]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Bar */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.24) 0%, rgba(52, 211, 153, 0.12) 100%)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            color: '#10b981',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Sparkles size={23} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', margin: 0, color: 'var(--color-text-main)', letterSpacing: '-0.02em' }}>
              Upcoming Events
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              Community activities, special flights, trainings, and staff socials with live RSVPs.
            </p>
          </div>
        </div>

        <div className="portal-tab-strip">
          <button
            type="button"
            onClick={() => setTimeView('upcoming')}
            className={`portal-tab-btn ${timeView === 'upcoming' ? 'is-active' : ''}`}
          >
            Upcoming ({upcomingEvents.length})
          </button>
          <button
            type="button"
            onClick={() => setTimeView('past')}
            className={`portal-tab-btn ${timeView === 'past' ? 'is-active' : ''}`}
          >
            Past ({pastEvents.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
            <Calendar size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{upcomingEvents.length}</div>
            <div className="alloc-kpi-label">Upcoming Events</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b' }}>
            <ShieldAlert size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.mandatoryCount}</div>
            <div className="alloc-kpi-label">Mandatory Events</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
            <CheckCircle2 size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.myGoingCount}</div>
            <div className="alloc-kpi-label">You're Attending</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
            <Clock size={19} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="alloc-kpi-value" style={{ fontSize: kpis.nextEvent ? '0.96rem' : '1.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {kpis.nextEvent ? kpis.nextEvent.title : 'None'}
            </div>
            <div className="alloc-kpi-label">
              {kpis.nextCd ? kpis.nextCd.label : 'No upcoming event'}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="alloc-toolbar glass-panel">
        <div className="alloc-filter-pills">
          {EVENT_CATEGORIES.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`alloc-filter-chip ${categoryFilter === cat ? 'is-active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="alloc-search-wrap" style={{ minWidth: '240px' }}>
          <Search size={15} color="var(--color-text-muted)" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search events, location, host..."
            className="alloc-search-input"
          />
        </div>
      </div>

      {/* Events List */}
      {displayedEvents.length === 0 ? (
        <div className="portal-empty-state">
          <Calendar size={44} style={{ opacity: 0.35 }} />
          <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>
            No {timeView === 'upcoming' ? 'upcoming' : 'past'} events found
          </p>
          <span style={{ fontSize: '0.86rem' }}>
            {searchQuery || categoryFilter !== 'All'
              ? 'Try adjusting your search or category filter.'
              : 'Events scheduled in the Admin Dashboard will appear here.'}
          </span>
        </div>
      ) : (
        <div className="em-card-grid">
          {displayedEvents.map(event => {
            const eventDate = new Date(event.date);
            const validDate = !isNaN(eventDate.getTime());
            const cd = getCountdownText(event.date, nowMs);
            const category = event.category || 'Community';
            const rsvps = event.rsvps || {};
            const myRsvp = rsvps[safeMyEmail] || null;

            const goingList = [];
            const interestedList = [];
            const cantGoList = [];
            Object.entries(rsvps).forEach(([k, val]) => {
              const email = unescapeEmail(k);
              if (val === 'Going') goingList.push(email);
              else if (val === 'Interested') interestedList.push(email);
              else if (val === 'Cannot Attend') cantGoList.push(email);
            });

            const maxCap = event.maxCapacity ? Number(event.maxCapacity) : null;
            const hostText = event.hostName || (event.hostEmail ? resolveStaffLabel(event.hostEmail) : '');
            const isRosterOpen = expandedRosterId === event.id;

            return (
              <div
                id={`event-${event.id}`}
                key={event.id}
                className="glass-panel em-card"
                style={{
                  borderColor: targetEventId === event.id ? '#10b981' : 'rgba(16, 185, 129, 0.28)',
                  boxShadow: targetEventId === event.id ? '0 0 22px rgba(16, 185, 129, 0.25)' : undefined
                }}
              >
                <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                  {/* Calendar Date Stamp */}
                  <div className="em-date-badge is-event">
                    <div className="em-date-month">
                      {validDate ? eventDate.toLocaleString('default', { month: 'short' }) : 'TBD'}
                    </div>
                    <div className="em-date-day">
                      {validDate ? eventDate.getDate() : '--'}
                    </div>
                    <div className="em-date-weekday">
                      {validDate ? eventDate.toLocaleString('default', { weekday: 'short' }) : ''}
                    </div>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span className="alloc-meta-pill" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                        {category}
                      </span>
                      {event.mandatory && (
                        <span className="alloc-meta-pill alloc-pill-red">Mandatory</span>
                      )}
                      {cd && (
                        <span className={`alloc-countdown-pill tone-${cd.tone}`}>{cd.label}</span>
                      )}
                    </div>

                    <h3 style={{ margin: 0, fontSize: '1.14rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                      {event.title}
                    </h3>
                    {event.description && (
                      <p style={{ margin: '6px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                        {renderTextWithLinks(event.description)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Metadata Strip */}
                <div className="alloc-info-grid">
                  <div className="alloc-info-item">
                    <Clock size={14} color="#10b981" />
                    <span>
                      {validDate ? eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'TBD'}
                      {event.duration ? ` (${event.duration})` : ''}
                    </span>
                  </div>
                  {event.location && (
                    <div className="alloc-info-item">
                      <MapPin size={14} color="#10b981" />
                      <span>{event.location}</span>
                    </div>
                  )}
                  {hostText && (
                    <div className="alloc-info-item">
                      <UserCheck size={14} color="#34d399" />
                      <span>Host: <strong>{hostText}</strong></span>
                    </div>
                  )}
                  <div className="alloc-info-item">
                    <Users size={14} color="#10b981" />
                    <span>
                      <strong>{goingList.length}</strong> Going
                      {maxCap ? ` / ${maxCap} max` : ''}
                      {interestedList.length > 0 ? ` • ${interestedList.length} Interested` : ''}
                    </span>
                  </div>
                </div>

                {maxCap && maxCap > 0 && (
                  <div style={{ height: '5px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.16)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.min(100, Math.round((goingList.length / maxCap) * 100))}%`,
                      background: 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
                    }} />
                  </div>
                )}

                {event.notes && (
                  <div className="alloc-briefing-box" style={{ borderColor: 'rgba(16, 185, 129, 0.25)', background: 'rgba(16, 185, 129, 0.06)' }}>
                    <div style={{ fontSize: '0.73rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#34d399', marginBottom: '3px' }}>
                      Event Requirements & Notes
                    </div>
                    <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--color-text-main)', whiteSpace: 'pre-wrap' }}>
                      {renderTextWithLinks(event.notes)}
                    </p>
                  </div>
                )}

                {/* RSVP Controls + Link + Roster Toggle */}
                <div className="em-footer-actions">
                  <div className="em-rsvp-row">
                    {[
                      { status: 'Going', label: 'Going', Icon: CheckCircle2, color: '#10b981', border: '#059669' },
                      { status: 'Interested', label: 'Interested', Icon: Star, color: '#f59e0b', border: '#d97706' },
                      { status: 'Cannot Attend', label: "Can't Go", Icon: XCircle, color: '#ef4444', border: '#dc2626' }
                    ].map(btn => {
                      const active = myRsvp === btn.status;
                      const BtnIcon = btn.Icon;
                      return (
                        <button
                          key={btn.status}
                          type="button"
                          onClick={() => rsvpEvent(event.id, active ? null : btn.status)}
                          className="em-rsvp-btn"
                          style={{
                            background: active ? btn.color : undefined,
                            borderColor: active ? btn.border : undefined,
                            color: active ? '#fff' : undefined
                          }}
                        >
                          <BtnIcon size={14} />
                          <span>{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    {event.externalLink && (
                      <a
                        href={normalizeUrl(event.externalLink)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary"
                        style={{ padding: '7px 12px', fontSize: '0.8rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
                      >
                        <span>Event Link</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedRosterId(isRosterOpen ? null : event.id)}
                      className="btn-secondary"
                      style={{ padding: '7px 11px', fontSize: '0.8rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <span>Attendees ({goingList.length + interestedList.length})</span>
                      {isRosterOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                </div>

                {isRosterOpen && (
                  <div className="em-roster-drawer">
                    {goingList.length === 0 && interestedList.length === 0 && cantGoList.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>No RSVPs submitted yet.</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {goingList.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#10b981', marginBottom: '4px' }}>Going ({goingList.length})</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {goingList.map(email => (
                                <span key={email} className="alloc-crew-chip is-attending">{resolveStaffLabel(email)}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {interestedList.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#fbbf24', marginBottom: '4px' }}>Interested ({interestedList.length})</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {interestedList.map(email => (
                                <span key={email} className="alloc-crew-chip">{resolveStaffLabel(email)}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
