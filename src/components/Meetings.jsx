import { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp, getRankWeight } from '../context/AppContext';
import {
  Calendar, Clock, MapPin, Users, Search, CheckCircle2, HelpCircle,
  XCircle, ExternalLink, UserCheck, FileText, ChevronDown, ChevronUp,
  ShieldAlert, ClipboardList
} from 'lucide-react';
import { renderTextWithLinks, normalizeUrl } from '../utils/linkUtils';

const escapeEmail = (email) => (email ? email.replace(/\./g, ',') : '');
const unescapeEmail = (email) => (email ? email.replace(/,/g, '.') : '');

const MEETING_TYPES = [
  'All',
  'All-Staff Briefing',
  'Department Sync',
  'Leadership Review',
  'Training Debrief',
  'Safety & Conduct',
  'Other'
];

function getCountdownText(dateStr, nowMs) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const diff = d.getTime() - nowMs;
  if (diff < -2 * 60 * 60 * 1000) return { label: 'Completed', tone: 'muted' };
  if (diff <= 0) return { label: 'In Progress', tone: 'live' };
  const mins = Math.floor(diff / 60000);
  const days = Math.floor(mins / 1440);
  const hrs = Math.floor((mins % 1440) / 60);
  if (days >= 1) return { label: `In ${days}d ${hrs}h`, tone: 'upcoming' };
  if (hrs >= 1) return { label: `In ${hrs}h ${mins % 60}m`, tone: 'soon' };
  return { label: `In ${mins}m`, tone: 'soon' };
}

export default function Meetings() {
  const { meetings = [], users = [], currentUser, rsvpMeeting } = useApp();

  const targetMeetingId = new URLSearchParams(window.location.search).get('meetingId');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [timeView, setTimeView] = useState(() => {
    if (targetMeetingId) {
      const target = (meetings || []).find(m => m.id === targetMeetingId);
      if (target && new Date(target.date).getTime() < Date.now() - 2 * 60 * 60 * 1000) {
        return 'past';
      }
    }
    return 'upcoming';
  }); // 'upcoming' | 'past'
  const [typeFilter, setTypeFilter] = useState('All');
  const [mandatoryOnly, setMandatoryOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRosterId, setExpandedRosterId] = useState(null);
  const [excuseModal, setExcuseModal] = useState({ show: false, meetingId: null, reason: '' });

  const isModOrAbove = Boolean(
    getRankWeight(currentUser) >= 40 ||
    currentUser?.isAdmin ||
    currentUser?.siteRole === 'Admin' ||
    currentUser?.siteRole === 'Owner' ||
    currentUser?.siteRole === 'Moderator'
  );

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (targetMeetingId) {
      setTimeout(() => {
        const el = document.getElementById(`meeting-${targetMeetingId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }
  }, [targetMeetingId, meetings]);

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

  const { upcomingMeetings, pastMeetings } = useMemo(() => {
    const cutoff = nowMs - 2 * 60 * 60 * 1000;
    const up = [];
    const past = [];
    (meetings || []).forEach(mt => {
      if (!mt) return;
      const t = new Date(mt.date).getTime();
      if (isNaN(t) || t >= cutoff) up.push(mt);
      else past.push(mt);
    });
    up.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    past.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return { upcomingMeetings: up, pastMeetings: past };
  }, [meetings, nowMs]);

  const safeMyEmail = escapeEmail(currentUser?.email || '');

  const kpis = useMemo(() => {
    const mandatoryCount = upcomingMeetings.filter(m => m.mandatory).length;
    const myAttending = upcomingMeetings.filter(m => m.rsvps?.[safeMyEmail] === 'Attending').length;
    const nextMeeting = upcomingMeetings[0] || null;
    const nextCd = nextMeeting ? getCountdownText(nextMeeting.date, nowMs) : null;
    return { mandatoryCount, myAttending, nextMeeting, nextCd };
  }, [upcomingMeetings, safeMyEmail, nowMs]);

  const displayedMeetings = useMemo(() => {
    const base = timeView === 'upcoming' ? upcomingMeetings : pastMeetings;
    const q = searchQuery.trim().toLowerCase();
    return base.filter(mt => {
      const mType = mt.meetingType || 'All-Staff Briefing';
      if (typeFilter !== 'All' && mType !== typeFilter) return false;
      if (mandatoryOnly && !mt.mandatory) return false;
      if (!q) return true;
      const hostName = mt.hostName || resolveStaffLabel(mt.hostEmail);
      const haystack = `${mt.title || ''} ${mt.description || ''} ${mt.agenda || ''} ${mt.location || ''} ${mt.targetAudience || ''} ${mType} ${hostName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [timeView, upcomingMeetings, pastMeetings, typeFilter, mandatoryOnly, searchQuery, resolveStaffLabel]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Bar */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.24) 0%, rgba(99, 102, 241, 0.14) 100%)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            color: '#38bdf8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Users size={23} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', margin: 0, color: 'var(--color-text-main)', letterSpacing: '-0.02em' }}>
              Meetings & Briefings
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              Staff briefings, department syncs, agendas, attendance confirmation, and meeting minutes.
            </p>
          </div>
        </div>

        <div className="portal-tab-strip">
          <button
            type="button"
            onClick={() => setTimeView('upcoming')}
            className={`portal-tab-btn ${timeView === 'upcoming' ? 'is-active' : ''}`}
          >
            Upcoming ({upcomingMeetings.length})
          </button>
          <button
            type="button"
            onClick={() => setTimeView('past')}
            className={`portal-tab-btn ${timeView === 'past' ? 'is-active' : ''}`}
          >
            Past & Minutes ({pastMeetings.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8' }}>
            <Calendar size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{upcomingMeetings.length}</div>
            <div className="alloc-kpi-label">Upcoming Meetings</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#f87171' }}>
            <ShieldAlert size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.mandatoryCount}</div>
            <div className="alloc-kpi-label">Mandatory Briefings</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
            <CheckCircle2 size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.myAttending}</div>
            <div className="alloc-kpi-label">Confirmed Attending</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
            <Clock size={19} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="alloc-kpi-value" style={{ fontSize: kpis.nextMeeting ? '0.96rem' : '1.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {kpis.nextMeeting ? kpis.nextMeeting.title : 'None'}
            </div>
            <div className="alloc-kpi-label">
              {kpis.nextCd ? kpis.nextCd.label : 'No upcoming meeting'}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="alloc-toolbar glass-panel">
        <div className="alloc-filter-pills">
          {MEETING_TYPES.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`alloc-filter-chip ${typeFilter === t ? 'is-active' : ''}`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setMandatoryOnly(v => !v)}
            className={`alloc-filter-chip ${mandatoryOnly ? 'is-active' : ''}`}
            style={mandatoryOnly ? { borderColor: 'rgba(239, 68, 68, 0.5)', color: '#fca5a5', background: 'rgba(239, 68, 68, 0.16)' } : undefined}
          >
            Mandatory Only
          </button>
        </div>

        <div className="alloc-search-wrap" style={{ minWidth: '240px' }}>
          <Search size={15} color="var(--color-text-muted)" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search meetings, agenda, chair..."
            className="alloc-search-input"
          />
        </div>
      </div>

      {/* Meetings List */}
      {displayedMeetings.length === 0 ? (
        <div className="portal-empty-state">
          <Calendar size={44} style={{ opacity: 0.35 }} />
          <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>
            No {timeView === 'upcoming' ? 'upcoming' : 'past'} meetings found
          </p>
          <span style={{ fontSize: '0.86rem' }}>
            {searchQuery || typeFilter !== 'All' || mandatoryOnly
              ? 'Try clearing your filters or search query.'
              : 'Meetings and briefings scheduled in the Admin Dashboard will appear here.'}
          </span>
        </div>
      ) : (
        <div className="em-card-grid">
          {displayedMeetings.map(meeting => {
            const meetingDate = new Date(meeting.date);
            const validDate = !isNaN(meetingDate.getTime());
            const cd = getCountdownText(meeting.date, nowMs);
            const mType = meeting.meetingType || 'All-Staff Briefing';
            const rsvps = meeting.rsvps || {};
            const myRsvp = rsvps[safeMyEmail] || null;
            const excuseReasons = meeting.excuseReasons || {};

            const attendingList = [];
            const tentativeList = [];
            const excusedList = [];
            Object.entries(rsvps).forEach(([k, val]) => {
              const email = unescapeEmail(k);
              if (val === 'Attending') attendingList.push(email);
              else if (val === 'Tentative') tentativeList.push(email);
              else if (val === 'Excused') excusedList.push({ email, reason: excuseReasons[k] || '' });
            });

            const hostText = meeting.hostName || (meeting.hostEmail ? resolveStaffLabel(meeting.hostEmail) : '');
            const isRosterOpen = expandedRosterId === meeting.id;

            return (
              <div
                id={`meeting-${meeting.id}`}
                key={meeting.id}
                className="glass-panel em-card"
                style={{
                  borderColor: targetMeetingId === meeting.id ? '#38bdf8' : 'rgba(56, 189, 248, 0.28)',
                  boxShadow: targetMeetingId === meeting.id ? '0 0 22px rgba(56, 189, 248, 0.25)' : undefined
                }}
              >
                <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                  <div className="em-date-badge is-meeting">
                    <div className="em-date-month">
                      {validDate ? meetingDate.toLocaleString('default', { month: 'short' }) : 'TBD'}
                    </div>
                    <div className="em-date-day">
                      {validDate ? meetingDate.getDate() : '--'}
                    </div>
                    <div className="em-date-weekday">
                      {validDate ? meetingDate.toLocaleString('default', { weekday: 'short' }) : ''}
                    </div>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span className="alloc-meta-pill" style={{ background: 'rgba(56, 189, 248, 0.14)', color: '#7dd3fc', borderColor: 'rgba(56, 189, 248, 0.3)' }}>
                        {mType}
                      </span>
                      {meeting.targetAudience && (
                        <span className="alloc-meta-pill">
                          {meeting.targetAudience}
                        </span>
                      )}
                      {meeting.mandatory && (
                        <span className="alloc-meta-pill alloc-pill-red">Mandatory</span>
                      )}
                      {cd && (
                        <span className={`alloc-countdown-pill tone-${cd.tone}`}>{cd.label}</span>
                      )}
                    </div>

                    <h3 style={{ margin: 0, fontSize: '1.14rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                      {meeting.title}
                    </h3>
                    {meeting.description && (
                      <p style={{ margin: '6px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                        {renderTextWithLinks(meeting.description)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="alloc-info-grid">
                  <div className="alloc-info-item">
                    <Clock size={14} color="#38bdf8" />
                    <span>
                      {validDate ? meetingDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'TBD'}
                      {meeting.duration ? ` (${meeting.duration})` : ''}
                    </span>
                  </div>
                  {meeting.location && (
                    <div className="alloc-info-item">
                      <MapPin size={14} color="#38bdf8" />
                      <span>{meeting.location}</span>
                    </div>
                  )}
                  {hostText && (
                    <div className="alloc-info-item">
                      <UserCheck size={14} color="#60a5fa" />
                      <span>Chair: <strong>{hostText}</strong></span>
                    </div>
                  )}
                  <div className="alloc-info-item">
                    <Users size={14} color="#38bdf8" />
                    <span>
                      <strong>{attendingList.length}</strong> Attending
                      {tentativeList.length > 0 ? ` • ${tentativeList.length} Tentative` : ''}
                      {excusedList.length > 0 ? ` • ${excusedList.length} Excused` : ''}
                    </span>
                  </div>
                </div>

                {/* Structured Agenda */}
                {meeting.agenda && (
                  <div className="alloc-briefing-box">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.73rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#7dd3fc', marginBottom: '4px' }}>
                      <ClipboardList size={12} /> Meeting Agenda
                    </div>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-text-main)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      {renderTextWithLinks(meeting.agenda)}
                    </p>
                  </div>
                )}

                {/* Post-Meeting Minutes */}
                {meeting.minutes && (
                  <div className="alloc-briefing-box" style={{ borderColor: 'rgba(139, 92, 246, 0.3)', background: 'rgba(139, 92, 246, 0.08)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.73rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#c4b5fd', marginBottom: '4px' }}>
                      <FileText size={12} /> Meeting Minutes & Action Items
                    </div>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-text-main)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      {renderTextWithLinks(meeting.minutes)}
                    </p>
                  </div>
                )}

                {/* RSVP Controls + Link + Roster Toggle */}
                <div className="em-footer-actions">
                  <div className="em-rsvp-row">
                    {[
                      { status: 'Attending', label: 'Attending', Icon: CheckCircle2, color: '#10b981', border: '#059669' },
                      { status: 'Tentative', label: 'Tentative', Icon: HelpCircle, color: '#3b82f6', border: '#2563eb' },
                      { status: 'Excused', label: 'Request Excuse', Icon: XCircle, color: '#ef4444', border: '#dc2626' }
                    ].map(btn => {
                      const active = myRsvp === btn.status;
                      const BtnIcon = btn.Icon;
                      return (
                        <button
                          key={btn.status}
                          type="button"
                          onClick={() => {
                            if (btn.status === 'Excused') {
                              setExcuseModal({ show: true, meetingId: meeting.id, reason: excuseReasons[safeMyEmail] || '' });
                            } else {
                              rsvpMeeting(meeting.id, active ? null : btn.status);
                            }
                          }}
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
                    {meeting.meetingLink && (
                      <a
                        href={normalizeUrl(meeting.meetingLink)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary"
                        style={{ padding: '7px 12px', fontSize: '0.8rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
                      >
                        <span>Join Link</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedRosterId(isRosterOpen ? null : meeting.id)}
                      className="btn-secondary"
                      style={{ padding: '7px 11px', fontSize: '0.8rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <span>Roster ({attendingList.length + tentativeList.length + excusedList.length})</span>
                      {isRosterOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                </div>

                {isRosterOpen && (
                  <div className="em-roster-drawer">
                    {attendingList.length === 0 && tentativeList.length === 0 && excusedList.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>No attendance responses yet.</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {attendingList.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#10b981', marginBottom: '4px' }}>Attending ({attendingList.length})</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {attendingList.map(email => (
                                <span key={email} className="alloc-crew-chip is-attending">{resolveStaffLabel(email)}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {tentativeList.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#60a5fa', marginBottom: '4px' }}>Tentative ({tentativeList.length})</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {tentativeList.map(email => (
                                <span key={email} className="alloc-crew-chip">{resolveStaffLabel(email)}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {excusedList.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#f87171', marginBottom: '4px' }}>Excused ({excusedList.length})</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {excusedList.map(item => (
                                <span key={item.email} className="alloc-crew-chip is-absent">
                                  {resolveStaffLabel(item.email)}
                                  {isModOrAbove && item.reason ? ` — "${item.reason}"` : ''}
                                </span>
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

      {/* Excuse Reason Modal */}
      {excuseModal.show && (
        <div className="alloc-modal-backdrop" onClick={() => setExcuseModal({ show: false, meetingId: null, reason: '' })}>
          <div className="glass-panel alloc-modal-box" onClick={e => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#ef4444' }}>●</span> Meeting Excuse Request
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '12px' }}>
              Provide a brief reason for missing this meeting (visible to Mods & Admins).
            </p>
            <textarea
              value={excuseModal.reason}
              onChange={e => setExcuseModal(prev => ({ ...prev, reason: e.target.value }))}
              placeholder="E.g., Work schedule, exam, timezone conflict..."
              className="input-field"
              rows={3}
              style={{ width: '100%', resize: 'vertical', marginBottom: '16px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setExcuseModal({ show: false, meetingId: null, reason: '' })}
                className="btn-secondary"
                style={{ padding: '8px 16px', borderRadius: '8px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!excuseModal.reason.trim()) return alert('Please provide an excuse reason.');
                  rsvpMeeting(excuseModal.meetingId, 'Excused', excuseModal.reason.trim());
                  setExcuseModal({ show: false, meetingId: null, reason: '' });
                }}
                className="btn-danger"
                style={{ padding: '8px 16px', borderRadius: '8px' }}
              >
                Submit Excuse
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
