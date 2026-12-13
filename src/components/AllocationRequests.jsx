import { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp, getRankWeight } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import {
  Plane, Calendar, Clock, MapPin, ExternalLink, Users, Trash2, Lock, Unlock,
  Link, Check, PhoneCall, Search, HelpCircle, CheckCircle2, XCircle,
  AlertCircle, Shield, Bell, ArrowRight, FileText, Sparkles, UserCheck, Compass
} from 'lucide-react';
import { formatFlightForViewer, getFlightUtcDate, isUserOnActiveLoa } from '../utils/timeUtils';

const escapeEmail = (email) => (email ? email.replace(/\./g, ',') : '');
const unescapeEmail = (email) => (email ? email.replace(/,/g, '.') : '');

function formatRelativeCountdown(utcDate, nowMs) {
  if (!utcDate || isNaN(utcDate.getTime())) return null;
  const diffMs = utcDate.getTime() - nowMs;
  if (diffMs < -4 * 60 * 60 * 1000) return { label: 'Completed', tone: 'muted' };
  if (diffMs <= 0) return { label: 'Live / Boarding', tone: 'live' };
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days >= 1) return { label: `In ${days}d ${hours}h`, tone: 'upcoming' };
  if (hours >= 1) return { label: `In ${hours}h ${mins}m`, tone: hours <= 2 ? 'soon' : 'upcoming' };
  return { label: `In ${mins}m`, tone: 'soon' };
}

function getInitials(user) {
  if (!user) return '?';
  const f = (user.firstName || '').trim().charAt(0);
  const l = (user.lastName || '').trim().charAt(0);
  return (f + l).toUpperCase() || (user.robloxUsername || '?').charAt(0).toUpperCase();
}

export default function AllocationRequests() {
  const {
    flights = [],
    currentUser,
    setAllocationStatus,
    allocateStaffDirectly,
    deallocateStaffDirectly,
    removeFlight,
    users = [],
    activeUsers = [],
    loaRequests = [],
    toggleFlightLock,
    sendNotificationToUser
  } = useApp();
  const { initiateGroupCall, activeGroupCalls, joinCall } = useCall();

  const isModOrAbove = Boolean(
    getRankWeight(currentUser) >= 40 ||
    currentUser?.isAdmin ||
    currentUser?.siteRole === 'Admin' ||
    currentUser?.siteRole === 'Owner' ||
    currentUser?.siteRole === 'Moderator'
  );
  const isAdminOrAbove = Boolean(currentUser?.isAdmin || getRankWeight(currentUser) >= 60);

  const initialPage = (() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (viewParam === 'undecided' && isModOrAbove) return 'undecided';
    return 'allocations';
  })();

  const [rawActivePage, setActivePage] = useState(initialPage); // 'allocations' | 'undecided'
  const activePage = isModOrAbove ? rawActivePage : 'allocations';
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [viewMode, setViewMode] = useState('upcoming'); // 'upcoming' | 'previous'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Attending' | 'Undecided' | 'Absent' | 'Locked'
  const [directAssignEmail, setDirectAssignEmail] = useState({});
  const [selectedStatuses, setSelectedStatuses] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [absenceModal, setAbsenceModal] = useState({ show: false, flightId: null, email: null, currentSelected: null });
  const [absenceReason, setAbsenceReason] = useState('');
  const [viewReasonModal, setViewReasonModal] = useState({ show: false, email: null, reason: null });

  // Page 2 (Mods+ Not Yet Decided Tracker) states
  const [undecidedMode, setUndecidedMode] = useState('explicit'); // 'explicit' | 'all_unconfirmed'
  const [undecidedFlightFilter, setUndecidedFlightFilter] = useState('all');
  const [undecidedSearch, setUndecidedSearch] = useState('');
  const [hideOnLoa, setHideOnLoa] = useState(false);
  const [nudgedKeys, setNudgedKeys] = useState({});

  const targetFlightId = new URLSearchParams(window.location.search).get('flightId');

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (targetFlightId && activePage === 'allocations') {
      setTimeout(() => {
        const el = document.getElementById(`flight-${targetFlightId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 350);
    }
  }, [targetFlightId, flights, activePage]);

  const userLookup = useMemo(() => {
    const map = new Map();
    (users || []).forEach(u => {
      if (u?.email) map.set(u.email.toLowerCase().trim(), u);
    });
    return map;
  }, [users]);

  const getUserByEmail = useCallback((email) => {
    if (!email) return null;
    return userLookup.get(email.toLowerCase().trim()) || null;
  }, [userLookup]);

  const getStaffNameByEmail = (email) => {
    const user = getUserByEmail(email);
    if (!user) return email;
    const rolePart = user.customRole ? ` (${user.customRole})` : '';
    return `${user.firstName} ${user.lastName} (@${user.robloxUsername})${rolePart}`;
  };

  const getMyStatus = (flight, email) => {
    const safeEmail = escapeEmail(email);
    if (flight?.staffStatus) {
      if (flight.staffStatus[safeEmail]) return flight.staffStatus[safeEmail];
      if (flight.staffStatus[email]) return flight.staffStatus[email];
    }
    if ((flight?.allocatedStaff || []).includes(email)) return 'Attending';
    return 'Undecided';
  };

  const hasExplicitStatus = (flight, email) => {
    const safeEmail = escapeEmail(email);
    if (flight?.staffStatus) {
      if (flight.staffStatus[safeEmail] || flight.staffStatus[email]) return true;
    }
    if ((flight?.allocatedStaff || []).includes(email)) return true;
    return false;
  };

  const getStaffList = (flight, targetStatus) => {
    const list = [];
    if (targetStatus === 'Attending') {
      (flight.allocatedStaff || []).forEach(e => {
        if (!list.includes(e)) {
          const safeEmail = escapeEmail(e);
          const status = flight.staffStatus
            ? (flight.staffStatus[safeEmail] || flight.staffStatus[e])
            : null;
          if (status === 'Attending' || !status) {
            list.push(e);
          }
        }
      });
    }
    if (flight.staffStatus) {
      Object.keys(flight.staffStatus).forEach(k => {
        const email = unescapeEmail(k);
        const status = flight.staffStatus[k];
        if (status === targetStatus && !list.includes(email)) {
          list.push(email);
        }
      });
    }
    return list;
  };

  const todayStr = useMemo(() => {
    const today = new Date(nowMs);
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  }, [nowMs]);

  const { upcomingFlights, previousFlights } = useMemo(() => {
    const cutoff = nowMs - 4 * 60 * 60 * 1000;
    const up = [];
    const prev = [];
    (flights || []).forEach(f => {
      if (!f) return;
      const timing = formatFlightForViewer(f);
      const isUp = timing.utcDate
        ? timing.utcDate.getTime() >= cutoff
        : (f.date >= todayStr);
      if (isUp) up.push(f);
      else prev.push(f);
    });
    up.sort((a, b) => {
      const ta = getFlightUtcDate(a)?.getTime() || new Date(`${a.date}T${a.time || '00:00'}`).getTime() || 0;
      const tb = getFlightUtcDate(b)?.getTime() || new Date(`${b.date}T${b.time || '00:00'}`).getTime() || 0;
      return ta - tb;
    });
    prev.sort((a, b) => {
      const ta = getFlightUtcDate(a)?.getTime() || new Date(`${a.date}T${a.time || '00:00'}`).getTime() || 0;
      const tb = getFlightUtcDate(b)?.getTime() || new Date(`${b.date}T${b.time || '00:00'}`).getTime() || 0;
      return tb - ta;
    });
    return { upcomingFlights: up, previousFlights: prev };
  }, [flights, todayStr, nowMs]);

  // KPI computations for Page 1
  const kpiStats = useMemo(() => {
    const myAttendingCount = upcomingFlights.filter(f => getMyStatus(f, currentUser?.email) === 'Attending').length;
    const needsDecisionCount = upcomingFlights.filter(f => !f.locked && getMyStatus(f, currentUser?.email) === 'Undecided').length;
    const lockedCount = upcomingFlights.filter(f => f.locked).length;
    const nextFlight = upcomingFlights[0] || null;
    const nextTiming = nextFlight ? formatFlightForViewer(nextFlight) : null;
    const nextCountdown = nextTiming?.utcDate ? formatRelativeCountdown(nextTiming.utcDate, nowMs) : null;
    return { myAttendingCount, needsDecisionCount, lockedCount, nextFlight, nextTiming, nextCountdown };
  }, [upcomingFlights, currentUser?.email, nowMs]);

  // Filtered flights for Page 1
  const displayedFlights = useMemo(() => {
    const base = viewMode === 'upcoming' ? upcomingFlights : previousFlights;
    const q = searchQuery.trim().toLowerCase();
    return base.filter(f => {
      const myStatus = getMyStatus(f, currentUser?.email);
      if (statusFilter === 'Locked' && !f.locked) return false;
      if (statusFilter !== 'All' && statusFilter !== 'Locked' && myStatus !== statusFilter) return false;
      if (!q) return true;
      const hostUser = getUserByEmail(f.host);
      const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName} ${hostUser.robloxUsername}` : (f.host || '');
      const haystack = `${f.flightCode || ''} ${f.location || ''} ${f.flightType || ''} ${f.aircraft || ''} ${f.departureGate || ''} ${hostName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [viewMode, upcomingFlights, previousFlights, searchQuery, statusFilter, currentUser?.email, getUserByEmail]);

  // Page 2 (Mods+): Build Not Yet Decided dataset across upcoming flights
  const undecidedDataset = useMemo(() => {
    if (!isModOrAbove) return { totalExplicit: 0, totalUnconfirmed: 0, totalOnLoa: 0, perFlight: [] };

    let totalExplicit = 0;
    let totalUnconfirmed = 0;
    let totalOnLoa = 0;

    const perFlight = upcomingFlights.map(flight => {
      const explicitEmails = getStaffList(flight, 'Undecided').filter(email =>
        activeUsers.some(u => u.email?.toLowerCase() === email.toLowerCase())
      );
      const explicitSet = new Set(explicitEmails.map(e => e.toLowerCase()));

      const attendingEmails = getStaffList(flight, 'Attending').filter(email =>
        activeUsers.some(u => u.email?.toLowerCase() === email.toLowerCase())
      );
      const absentEmails = getStaffList(flight, 'Absent').filter(email =>
        activeUsers.some(u => u.email?.toLowerCase() === email.toLowerCase())
      );

      const entries = [];
      activeUsers.forEach(staff => {
        if (!staff?.email) return;
        const emailLower = staff.email.toLowerCase();
        const status = getMyStatus(flight, staff.email);
        if (status !== 'Undecided') return;

        const isExplicit = explicitSet.has(emailLower) || (hasExplicitStatus(flight, staff.email) && status === 'Undecided');
        const onLoa = isUserOnActiveLoa(staff.email, loaRequests);
        const safeEmail = escapeEmail(staff.email);
        const updatedAt = flight.staffStatusUpdatedAt?.[safeEmail] || null;

        if (isExplicit) totalExplicit += 1;
        totalUnconfirmed += 1;
        if (onLoa) totalOnLoa += 1;

        entries.push({
          staff,
          isExplicit,
          onLoa,
          updatedAt
        });
      });

      // Sort: explicit "Not yet decided" first, then alphabetical
      entries.sort((a, b) => {
        if (a.isExplicit !== b.isExplicit) return a.isExplicit ? -1 : 1;
        return `${a.staff.firstName || ''} ${a.staff.lastName || ''}`.localeCompare(`${b.staff.firstName || ''} ${b.staff.lastName || ''}`);
      });

      return {
        flight,
        timing: formatFlightForViewer(flight),
        attendingCount: attendingEmails.length,
        absentCount: absentEmails.length,
        explicitCount: entries.filter(e => e.isExplicit).length,
        entries
      };
    });

    return { totalExplicit, totalUnconfirmed, totalOnLoa, perFlight };
  }, [isModOrAbove, upcomingFlights, activeUsers, loaRequests]);

  const filteredUndecidedFlights = useMemo(() => {
    const q = undecidedSearch.trim().toLowerCase();
    return undecidedDataset.perFlight
      .filter(item => undecidedFlightFilter === 'all' || item.flight.id === undecidedFlightFilter)
      .map(item => {
        const filteredEntries = item.entries.filter(entry => {
          if (undecidedMode === 'explicit' && !entry.isExplicit) return false;
          if (hideOnLoa && entry.onLoa) return false;
          if (!q) return true;
          const s = entry.staff;
          const haystack = `${s.firstName || ''} ${s.lastName || ''} ${s.robloxUsername || ''} ${s.customRole || ''} ${s.requestedRank || ''} ${item.flight.flightCode || ''}`.toLowerCase();
          return haystack.includes(q);
        });
        return { ...item, filteredEntries };
      })
      .filter(item => item.filteredEntries.length > 0);
  }, [undecidedDataset.perFlight, undecidedFlightFilter, undecidedMode, hideOnLoa, undecidedSearch]);

  const handleCopyLink = (flightId) => {
    const url = new URL(window.location.href);
    url.pathname = '/allocation-requests';
    url.searchParams.delete('tab');
    url.searchParams.delete('view');
    url.searchParams.set('flightId', flightId);
    navigator.clipboard.writeText(url.toString());
    setCopiedId(flightId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDirectAssign = (flightId) => {
    const email = directAssignEmail[flightId];
    if (!email) return;
    allocateStaffDirectly(flightId, email);
    setDirectAssignEmail(prev => ({ ...prev, [flightId]: '' }));
  };

  const handleCallFlightAttendingStaff = (flight) => {
    const attendingEmails = getStaffList(flight, 'Attending').filter(email => activeUsers.some(user => user.email === email));
    const targetEmails = attendingEmails.filter(e => e.toLowerCase() !== (currentUser?.email || '').toLowerCase());
    if (targetEmails.length === 0) {
      alert('No other attending staff members are available on this flight to call.');
      return;
    }
    initiateGroupCall(`Flight Call • ${flight.flightCode}`, targetEmails, flight.flightCode);
  };

  const handleNudgeStaff = (flight, staff) => {
    if (!sendNotificationToUser || !staff?.email) return;
    const key = `${flight.id}_${staff.email}`;
    const timing = formatFlightForViewer(flight);
    sendNotificationToUser(
      staff.email,
      `Flight Allocation Reminder: ${flight.flightCode}`,
      `Please confirm Attending or Absent (with reason) for ${flight.flightCode} (${flight.location}) on ${timing.date} at ${timing.time} ${timing.timezone}.`,
      'warning',
      'general'
    );
    setNudgedKeys(prev => ({ ...prev, [key]: true }));
  };

  const jumpToFlightCard = (flightId) => {
    setActivePage('allocations');
    setViewMode('upcoming');
    setStatusFilter('All');
    setSearchQuery('');
    setTimeout(() => {
      const el = document.getElementById(`flight-${flightId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  };

  const statusBadgeMeta = (status) => {
    if (status === 'Attending') {
      return { label: 'Attending', color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)', Icon: CheckCircle2 };
    }
    if (status === 'Absent') {
      return { label: 'Absent', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.35)', Icon: XCircle };
    }
    return { label: 'Not Yet Decided', color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.35)', Icon: HelpCircle };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Header + Page Switcher */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.24) 0%, rgba(56, 189, 248, 0.14) 100%)',
            border: '1px solid rgba(59, 130, 246, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Plane size={24} color="#60a5fa" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', letterSpacing: '-0.02em' }}>
                {activePage === 'undecided' && isModOrAbove ? 'Not Yet Decided Roster' : 'Flight Allocations'}
              </h2>
              {isModOrAbove && activePage === 'undecided' && (
                <span style={{
                  fontSize: '0.7rem',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  padding: '3px 8px',
                  borderRadius: '999px',
                  background: 'rgba(139, 92, 246, 0.18)',
                  color: '#c4b5fd',
                  border: '1px solid rgba(139, 92, 246, 0.35)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <Shield size={11} /> Mods+ Only
                </span>
              )}
            </div>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              {activePage === 'undecided' && isModOrAbove
                ? 'Track staff who marked Not Yet Decided or still owe an allocation response across upcoming flights.'
                : 'Confirm your flight roster availability, inspect crew assignments, and join live flight servers.'}
            </p>
          </div>
        </div>

        {/* Page Switcher (Page 2 strictly visible to Mods+) */}
        <div className="portal-tab-strip">
          <button
            type="button"
            onClick={() => setActivePage('allocations')}
            className={`portal-tab-btn ${activePage === 'allocations' ? 'is-active' : ''}`}
          >
            <Plane size={15} />
            <span>Flight Allocations</span>
          </button>
          {isModOrAbove && (
            <button
              type="button"
              onClick={() => setActivePage('undecided')}
              className={`portal-tab-btn ${activePage === 'undecided' ? 'is-active' : ''}`}
            >
              <HelpCircle size={15} />
              <span>Not Yet Decided</span>
              <span style={{
                fontSize: '0.72rem',
                fontWeight: '800',
                padding: '1px 7px',
                borderRadius: '999px',
                background: undecidedDataset.totalExplicit > 0 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(148, 163, 184, 0.18)',
                color: undecidedDataset.totalExplicit > 0 ? '#fbbf24' : 'var(--color-text-muted)'
              }}>
                {undecidedDataset.totalExplicit}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== PAGE 1: FLIGHT ALLOCATIONS ==================== */}
      {activePage === 'allocations' && (
        <>
          {/* KPI Summary Strip */}
          <div className="portal-kpi-grid">
            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
                <Plane size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="alloc-kpi-value">{upcomingFlights.length}</div>
                <div className="alloc-kpi-label">
                  Upcoming Flights{kpiStats.lockedCount > 0 ? ` (${kpiStats.lockedCount} locked)` : ''}
                </div>
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
                <CheckCircle2 size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="alloc-kpi-value">{kpiStats.myAttendingCount}</div>
                <div className="alloc-kpi-label">Your Confirmed</div>
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: kpiStats.needsDecisionCount > 0 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)', color: kpiStats.needsDecisionCount > 0 ? '#f59e0b' : '#10b981' }}>
                <AlertCircle size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="alloc-kpi-value">{kpiStats.needsDecisionCount}</div>
                <div className="alloc-kpi-label">Needs Your Decision</div>
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
                <Compass size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="alloc-kpi-value" style={{ fontSize: kpiStats.nextFlight ? '1rem' : '1.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {kpiStats.nextFlight ? kpiStats.nextFlight.flightCode : 'None'}
                </div>
                <div className="alloc-kpi-label" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {kpiStats.nextCountdown ? `${kpiStats.nextCountdown.label} • ${kpiStats.nextTiming.time}` : 'No scheduled departures'}
                </div>
              </div>
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="alloc-toolbar glass-panel">
            <div className="portal-tab-strip">
              <button
                type="button"
                onClick={() => setViewMode('upcoming')}
                className={`portal-tab-btn ${viewMode === 'upcoming' ? 'is-active' : ''}`}
              >
                Upcoming ({upcomingFlights.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('previous')}
                className={`portal-tab-btn ${viewMode === 'previous' ? 'is-active' : ''}`}
              >
                Previous ({previousFlights.length})
              </button>
            </div>

            <div className="alloc-toolbar-right">
              <div className="alloc-search-wrap">
                <Search size={15} color="var(--color-text-muted)" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search flight code, route, host, aircraft..."
                  className="alloc-search-input"
                />
              </div>

              <div className="alloc-filter-pills">
                {[
                  { id: 'All', label: 'All' },
                  { id: 'Attending', label: 'Attending' },
                  { id: 'Undecided', label: 'Undecided' },
                  { id: 'Absent', label: 'Absent' },
                  { id: 'Locked', label: 'Locked' }
                ].map(pill => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStatusFilter(pill.id)}
                    className={`alloc-filter-chip ${statusFilter === pill.id ? 'is-active' : ''}`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Flight Cards Grid */}
          {displayedFlights.length === 0 ? (
            <div className="portal-empty-state">
              <Plane size={46} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)', fontSize: '1.02rem' }}>
                No {viewMode === 'upcoming' ? 'upcoming' : 'previous'} flights match your filters
              </p>
              <span style={{ fontSize: '0.86rem' }}>
                {searchQuery || statusFilter !== 'All'
                  ? 'Try clearing your search or changing the status filter.'
                  : 'New scheduled flights from the Admin Dashboard will appear here automatically.'}
              </span>
            </div>
          ) : (
            <div className="alloc-flight-grid">
              {displayedFlights.map((flight) => {
                const flightTiming = formatFlightForViewer(flight);
                const countdown = formatRelativeCountdown(flightTiming.utcDate, nowMs);
                const myStatus = getMyStatus(flight, currentUser?.email);
                const currentSelected = selectedStatuses[flight.id] !== undefined
                  ? selectedStatuses[flight.id]
                  : myStatus;
                const hasChanged = currentSelected !== myStatus;
                const myBadge = statusBadgeMeta(myStatus);
                const MyStatusIcon = myBadge.Icon;

                const hostUser = getUserByEmail(flight.host);
                const hostDisplay = hostUser
                  ? `${hostUser.firstName} ${hostUser.lastName} (@${hostUser.robloxUsername})`
                  : (flight.host || 'Unassigned');

                const attending = getStaffList(flight, 'Attending').filter(email => activeUsers.some(u => u.email === email));
                const absent = getStaffList(flight, 'Absent').filter(email => activeUsers.some(u => u.email === email));
                const targetCrew = flight.targetCrew ? Number(flight.targetCrew) : null;
                const fillPct = targetCrew && targetCrew > 0 ? Math.min(100, Math.round((attending.length / targetCrew) * 100)) : null;

                const activeFlightCall = (activeGroupCalls || []).find(c =>
                  c.flightCode && flight.flightCode &&
                  c.flightCode.trim().toLowerCase() === flight.flightCode.trim().toLowerCase()
                );

                return (
                  <div
                    id={`flight-${flight.id}`}
                    key={flight.id}
                    className="glass-panel alloc-card-v2"
                    style={{
                      border: targetFlightId === flight.id
                        ? '2px solid #3b82f6'
                        : flight.locked
                          ? '1px solid rgba(239, 68, 68, 0.28)'
                          : undefined,
                      boxShadow: targetFlightId === flight.id ? '0 0 24px rgba(59, 130, 246, 0.28)' : undefined
                    }}
                  >
                    {/* Card Header */}
                    <div className="alloc-card-top">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span className="alloc-flight-code">{flight.flightCode}</span>
                          {flight.flightType && flight.flightType !== 'Standard Passenger' && (
                            <span className="alloc-meta-pill alloc-pill-indigo">
                              <Sparkles size={11} /> {flight.flightType}
                            </span>
                          )}
                          {flight.locked && (
                            <span className="alloc-meta-pill alloc-pill-red">
                              <Lock size={11} /> Locked
                            </span>
                          )}
                          {countdown && (
                            <span className={`alloc-countdown-pill tone-${countdown.tone}`}>
                              {countdown.label}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                          <span className="alloc-meta-pill">
                            <MapPin size={12} color="#60a5fa" /> {flight.location}
                          </span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '0.75rem',
                              fontWeight: '700',
                              background: myBadge.bg,
                              color: myBadge.color,
                              border: `1px solid ${myBadge.border}`
                            }}
                          >
                            <MyStatusIcon size={12} /> {myBadge.label}
                          </span>
                        </div>
                      </div>

                      {/* Quick Action Icons */}
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(flight.id)}
                          className="btn-secondary alloc-icon-btn"
                          style={{ color: copiedId === flight.id ? '#10b981' : undefined }}
                          title="Copy Direct Link to Flight"
                        >
                          {copiedId === flight.id ? <Check size={15} /> : <Link size={15} />}
                        </button>
                        {isAdminOrAbove && (
                          <button
                            type="button"
                            onClick={() => toggleFlightLock(flight.id, !flight.locked)}
                            className="btn-secondary alloc-icon-btn"
                            style={{
                              color: flight.locked ? '#fbbf24' : '#f87171',
                              borderColor: flight.locked ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.3)'
                            }}
                            title={flight.locked ? 'Unlock Allocation' : 'Lock Allocation'}
                          >
                            {flight.locked ? <Unlock size={15} /> : <Lock size={15} />}
                          </button>
                        )}
                        {currentUser?.isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Cancel and delete flight ${flight.flightCode}?`)) {
                                removeFlight(flight.id);
                              }
                            }}
                            className="btn-danger alloc-icon-btn"
                            title="Cancel Flight"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Flight Metadata Grid */}
                    <div className="alloc-info-grid">
                      <div className="alloc-info-item">
                        <Calendar size={14} color="#60a5fa" />
                        <span>{flightTiming.date}</span>
                      </div>
                      <div className="alloc-info-item">
                        <Clock size={14} color="#60a5fa" />
                        <span>
                          {flightTiming.time} {flightTiming.timezone}
                          {flightTiming.uploaderNote && (
                            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem', marginLeft: '5px' }}>
                              ({flightTiming.uploaderNote})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="alloc-info-item">
                        <UserCheck size={14} color="#38bdf8" />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          Host: <strong>{hostDisplay}</strong>
                        </span>
                      </div>
                      {(flight.aircraft || flight.departureGate) && (
                        <div className="alloc-info-item">
                          <Plane size={14} color="#a78bfa" />
                          <span>
                            {[flight.aircraft, flight.departureGate].filter(Boolean).join(' • ')}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Briefing Notes (if set in Admin Dashboard) */}
                    {flight.briefingNotes && (
                      <div className="alloc-briefing-box">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#93c5fd', marginBottom: '4px' }}>
                          <FileText size={12} /> Flight Briefing Notes
                        </div>
                        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-text-main)', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                          {flight.briefingNotes}
                        </p>
                      </div>
                    )}

                    {/* Crew Allocation Panel (Attending & Absent only — Not Yet Decided is strictly on Page 2 for Mods+) */}
                    <div className="alloc-crew-box">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.86rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
                          <Users size={15} color="#38bdf8" />
                          <span>Crew Allocation</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.78rem', fontWeight: '600' }}>
                          <span style={{ color: '#10b981' }}>
                            {attending.length}{targetCrew ? ` / ${targetCrew}` : ''} Attending
                          </span>
                          {absent.length > 0 && (
                            <span style={{ color: '#f87171' }}>{absent.length} Absent</span>
                          )}
                        </div>
                      </div>

                      {fillPct !== null && (
                        <div style={{ height: '6px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.16)', overflow: 'hidden', marginBottom: '12px' }}>
                          <div style={{
                            height: '100%',
                            width: `${fillPct}%`,
                            borderRadius: '999px',
                            background: fillPct >= 100
                              ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
                              : 'linear-gradient(90deg, #3b82f6 0%, #38bdf8 100%)',
                            transition: 'width 0.3s ease'
                          }} />
                        </div>
                      )}

                      {attending.length === 0 && absent.length === 0 ? (
                        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                          No attending or absent crew responses yet.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          {attending.length > 0 && (
                            <div>
                              <div className="alloc-crew-sublabel" style={{ color: '#10b981' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                                Attending ({attending.length})
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {attending.map(email => {
                                  const mark = flight.attendanceRecord?.[escapeEmail(email)];
                                  const markDisplay = mark && mark !== 'Pending' ? ` • ${mark}` : '';
                                  return (
                                    <div key={`att-${email}`} className="alloc-crew-chip is-attending">
                                      <span>{getStaffNameByEmail(email)}{markDisplay}</span>
                                      {currentUser?.isAdmin && !flight.locked && (
                                        <button
                                          type="button"
                                          onClick={() => deallocateStaffDirectly(flight.id, email)}
                                          className="alloc-chip-remove"
                                          title="Deallocate Staff"
                                        >
                                          ✕
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {absent.length > 0 && (
                            <div>
                              <div className="alloc-crew-sublabel" style={{ color: '#f87171' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444' }} />
                                Absent ({absent.length})
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {absent.map(email => {
                                  const mark = flight.attendanceRecord?.[escapeEmail(email)];
                                  const markDisplay = mark && mark !== 'Pending' ? ` • ${mark}` : '';
                                  return (
                                    <button
                                      type="button"
                                      key={`abs-${email}`}
                                      className="alloc-crew-chip is-absent"
                                      onClick={() => {
                                        const reason = flight.absenceReasons ? flight.absenceReasons[escapeEmail(email)] : null;
                                        setViewReasonModal({ show: true, email, reason });
                                      }}
                                      title="Click to view absence reason"
                                    >
                                      <span>{getStaffNameByEmail(email)}{markDisplay}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Flight Voice Call Actions */}
                    {activeFlightCall ? (
                      <button
                        type="button"
                        onClick={() => joinCall(activeFlightCall)}
                        className="alloc-call-btn is-live"
                      >
                        <PhoneCall size={16} />
                        <span>
                          Join Flight Call ({activeFlightCall.members ? (Array.isArray(activeFlightCall.members) ? activeFlightCall.members.length : Object.keys(activeFlightCall.members).length) : 1} in call)
                        </span>
                      </button>
                    ) : isModOrAbove ? (
                      <button
                        type="button"
                        onClick={() => handleCallFlightAttendingStaff(flight)}
                        className="alloc-call-btn"
                        title="Call all staff who marked Attending (Moderator and above)"
                      >
                        <PhoneCall size={15} />
                        <span>Call Attending Staff ({attending.length})</span>
                      </button>
                    ) : null}

                    {/* RSVP Selection & Launch Server */}
                    <div className="alloc-action-container">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1.4, minWidth: 0 }}>
                        <div
                          className="alloc-rsvp-group"
                          style={{ opacity: flight.locked ? 0.5 : 1, pointerEvents: flight.locked ? 'none' : 'auto' }}
                        >
                          {[
                            { value: 'Attending', label: 'Attending', activeBg: '#10b981', activeBorder: '#059669' },
                            { value: 'Undecided', label: 'Not Yet Decided', activeBg: '#3b82f6', activeBorder: '#2563eb' },
                            { value: 'Absent', label: 'Absent', activeBg: '#ef4444', activeBorder: '#dc2626' }
                          ].map(opt => {
                            const isSelected = currentSelected === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setSelectedStatuses(prev => ({ ...prev, [flight.id]: opt.value }))}
                                className="alloc-rsvp-btn"
                                style={{
                                  background: isSelected ? opt.activeBg : undefined,
                                  color: isSelected ? '#ffffff' : undefined,
                                  borderColor: isSelected ? opt.activeBorder : undefined,
                                  fontWeight: isSelected ? '700' : '600'
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          disabled={!hasChanged || flight.locked}
                          onClick={() => {
                            if (currentSelected === 'Absent') {
                              setAbsenceModal({ show: true, flightId: flight.id, email: currentUser.email, currentSelected });
                            } else {
                              setAllocationStatus(flight.id, currentUser.email, currentSelected);
                              setSelectedStatuses(prev => {
                                const updated = { ...prev };
                                delete updated[flight.id];
                                return updated;
                              });
                            }
                          }}
                          className="alloc-confirm-btn"
                          style={{
                            opacity: hasChanged && !flight.locked ? 1 : 0.48,
                            cursor: hasChanged && !flight.locked ? 'pointer' : 'not-allowed',
                            background: hasChanged && !flight.locked ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : undefined,
                            color: hasChanged && !flight.locked ? '#ffffff' : undefined,
                            borderColor: hasChanged && !flight.locked ? '#059669' : undefined
                          }}
                        >
                          {flight.locked ? 'Allocation Locked' : (hasChanged ? 'Confirm Selection' : 'Current Status Saved')}
                        </button>
                      </div>

                      <a
                        href={flight.serverLink || '#'}
                        target={flight.serverLink ? '_blank' : undefined}
                        rel="noreferrer"
                        onClick={e => { if (!flight.serverLink) e.preventDefault(); }}
                        className="btn-secondary alloc-launch-btn"
                        style={{ opacity: flight.serverLink ? 1 : 0.45 }}
                      >
                        <span>Launch Server</span>
                        <ExternalLink size={14} />
                      </a>
                    </div>

                    {/* Admin Direct Staff Assignment */}
                    {currentUser?.isAdmin && !flight.locked && (
                      <div className="alloc-admin-assign">
                        <label style={{ fontSize: '0.78rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                          Directly Assign Staff (Admin)
                        </label>
                        <div className="alloc-assign-row">
                          <select
                            value={directAssignEmail[flight.id] || ''}
                            onChange={(e) => setDirectAssignEmail(prev => ({ ...prev, [flight.id]: e.target.value }))}
                            className="input-field"
                            style={{ flex: 1, padding: '8px 12px', fontSize: '0.84rem' }}
                          >
                            <option value="">Select staff member...</option>
                            {activeUsers.map(staff => (
                              <option key={staff.email} value={staff.email}>
                                {staff.firstName} {staff.lastName} (@{staff.robloxUsername}){staff.customRole ? ` — ${staff.customRole}` : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDirectAssign(flight.id)}
                            className="btn-success"
                            style={{ padding: '0 16px', borderRadius: '8px', fontSize: '0.84rem' }}
                          >
                            Assign
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ==================== PAGE 2: NOT YET DECIDED (MODS+ ONLY) ==================== */}
      {activePage === 'undecided' && isModOrAbove && (
        <>
          <div className="portal-kpi-grid">
            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
                <HelpCircle size={19} />
              </div>
              <div>
                <div className="alloc-kpi-value">{undecidedDataset.totalExplicit}</div>
                <div className="alloc-kpi-label">Marked "Not Yet Decided"</div>
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
                <Users size={19} />
              </div>
              <div>
                <div className="alloc-kpi-value">{undecidedDataset.totalUnconfirmed}</div>
                <div className="alloc-kpi-label">Total Unconfirmed Slots</div>
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
                <Calendar size={19} />
              </div>
              <div>
                <div className="alloc-kpi-value">{undecidedDataset.totalOnLoa}</div>
                <div className="alloc-kpi-label">On Active LOA</div>
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
                <Plane size={19} />
              </div>
              <div>
                <div className="alloc-kpi-value">{upcomingFlights.length}</div>
                <div className="alloc-kpi-label">Upcoming Flights</div>
              </div>
            </div>
          </div>

          {/* Mods+ Controls */}
          <div className="alloc-toolbar glass-panel">
            <div className="portal-tab-strip">
              <button
                type="button"
                onClick={() => setUndecidedMode('explicit')}
                className={`portal-tab-btn ${undecidedMode === 'explicit' ? 'is-active' : ''}`}
              >
                Marked Not Yet Decided ({undecidedDataset.totalExplicit})
              </button>
              <button
                type="button"
                onClick={() => setUndecidedMode('all_unconfirmed')}
                className={`portal-tab-btn ${undecidedMode === 'all_unconfirmed' ? 'is-active' : ''}`}
              >
                All Unconfirmed ({undecidedDataset.totalUnconfirmed})
              </button>
            </div>

            <div className="alloc-toolbar-right">
              <select
                value={undecidedFlightFilter}
                onChange={e => setUndecidedFlightFilter(e.target.value)}
                className="input-field"
                style={{ width: 'auto', minWidth: '185px', padding: '8px 12px', fontSize: '0.84rem' }}
              >
                <option value="all">All Upcoming Flights ({upcomingFlights.length})</option>
                {upcomingFlights.map(f => (
                  <option key={f.id} value={f.id}>
                    {f.flightCode} — {f.location}
                  </option>
                ))}
              </select>

              <div className="alloc-search-wrap">
                <Search size={15} color="var(--color-text-muted)" />
                <input
                  type="text"
                  value={undecidedSearch}
                  onChange={e => setUndecidedSearch(e.target.value)}
                  placeholder="Search staff, role, or flight..."
                  className="alloc-search-input"
                />
              </div>

              <button
                type="button"
                onClick={() => setHideOnLoa(v => !v)}
                className={`alloc-filter-chip ${hideOnLoa ? 'is-active' : ''}`}
              >
                {hideOnLoa ? 'Hiding Active LOA' : 'Hide Active LOA'}
              </button>
            </div>
          </div>

          {filteredUndecidedFlights.length === 0 ? (
            <div className="portal-empty-state">
              <CheckCircle2 size={46} color="#10b981" style={{ opacity: 0.7 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)', fontSize: '1.05rem' }}>
                {undecidedMode === 'explicit'
                  ? 'No staff are currently marked as Not Yet Decided'
                  : 'All active staff have responded'}
              </p>
              <span style={{ fontSize: '0.86rem' }}>
                {undecidedMode === 'explicit'
                  ? 'Switch to "All Unconfirmed" above if you also want to view staff who have not responded yet.'
                  : 'Great job! Every staff member has submitted an attendance decision.'}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {filteredUndecidedFlights.map(({ flight, timing, attendingCount, absentCount, filteredEntries }) => (
                <div key={flight.id} className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingBottom: '14px', borderBottom: '1px solid var(--color-border)' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                          {flight.flightCode}
                        </span>
                        <span className="alloc-meta-pill">
                          <MapPin size={12} color="#60a5fa" /> {flight.location}
                        </span>
                        <span className="alloc-meta-pill">
                          <Calendar size={12} color="#60a5fa" /> {timing.date} • {timing.time} {timing.timezone}
                        </span>
                        {flight.locked && (
                          <span className="alloc-meta-pill alloc-pill-red">
                            <Lock size={11} /> Locked
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '14px', fontSize: '0.8rem', marginTop: '6px', color: 'var(--color-text-muted)' }}>
                        <span style={{ color: '#10b981', fontWeight: '600' }}>{attendingCount} Attending</span>
                        <span style={{ color: '#fbbf24', fontWeight: '600' }}>{filteredEntries.length} Showing Undecided</span>
                        <span style={{ color: '#f87171', fontWeight: '600' }}>{absentCount} Absent</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => jumpToFlightCard(flight.id)}
                      className="btn-secondary"
                      style={{ padding: '7px 12px', fontSize: '0.8rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <span>Open Flight Card</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="alloc-undecided-list">
                    {filteredEntries.map(({ staff, isExplicit, onLoa, updatedAt }) => {
                      const nudgeKey = `${flight.id}_${staff.email}`;
                      const wasNudged = Boolean(nudgedKeys[nudgeKey]);
                      return (
                        <div key={`${flight.id}-${staff.email}`} className="alloc-undecided-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                            {staff.profilePicture ? (
                              <img
                                src={staff.profilePicture}
                                alt=""
                                style={{ width: '36px', height: '36px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }}
                              />
                            ) : (
                              <div className="alloc-avatar-fallback">{getInitials(staff)}</div>
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: '700', fontSize: '0.92rem', color: 'var(--color-text-main)' }}>
                                  {staff.firstName} {staff.lastName}
                                </span>
                                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                                  @{staff.robloxUsername}
                                </span>
                                {(staff.customRole || staff.requestedRank) && (
                                  <span className="alloc-meta-pill" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>
                                    {staff.customRole || staff.requestedRank}
                                  </span>
                                )}
                                {onLoa && (
                                  <span className="alloc-meta-pill" style={{ fontSize: '0.72rem', padding: '2px 7px', background: 'rgba(139, 92, 246, 0.16)', color: '#c4b5fd', borderColor: 'rgba(139, 92, 246, 0.35)' }}>
                                    On Active LOA
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '3px', fontSize: '0.76rem' }}>
                                <span style={{
                                  color: isExplicit ? '#fbbf24' : '#94a3b8',
                                  fontWeight: '600'
                                }}>
                                  {isExplicit ? 'Marked "Not Yet Decided"' : 'No Response Submitted Yet'}
                                </span>
                                {updatedAt && (
                                  <span style={{ color: 'var(--color-text-muted)' }}>
                                    Updated {new Date(updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                            {sendNotificationToUser && (
                              <button
                                type="button"
                                disabled={wasNudged}
                                onClick={() => handleNudgeStaff(flight, staff)}
                                className="btn-secondary"
                                style={{
                                  padding: '6px 11px',
                                  fontSize: '0.78rem',
                                  borderRadius: '8px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  color: wasNudged ? '#10b981' : '#fbbf24',
                                  borderColor: wasNudged ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)'
                                }}
                                title="Send an in-portal reminder notification"
                              >
                                {wasNudged ? <Check size={13} /> : <Bell size={13} />}
                                <span>{wasNudged ? 'Nudged' : 'Nudge'}</span>
                              </button>
                            )}
                            {currentUser?.isAdmin && !flight.locked && (
                              <button
                                type="button"
                                onClick={() => allocateStaffDirectly(flight.id, staff.email)}
                                className="btn-success"
                                style={{ padding: '6px 11px', fontSize: '0.78rem', borderRadius: '8px' }}
                                title="Mark staff member as Attending"
                              >
                                Mark Attending
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Absence Reason Input Modal */}
      {absenceModal.show && (
        <div className="alloc-modal-backdrop">
          <div className="glass-panel alloc-modal-box">
            <h3 style={{ marginTop: 0, color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#ef4444' }}>●</span> Absence Reason
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '14px' }}>
              Please provide a reason for your absence on this flight.
            </p>
            <textarea
              value={absenceReason}
              onChange={(e) => setAbsenceReason(e.target.value)}
              placeholder="E.g., I have an exam, family commitment, or scheduled shift conflict..."
              className="input-field"
              rows={4}
              style={{ width: '100%', resize: 'vertical', marginBottom: '16px' }}
            />
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => {
                  setAbsenceModal({ show: false, flightId: null, email: null, currentSelected: null });
                  setAbsenceReason('');
                }}
                className="btn-secondary"
                style={{ padding: '8px 16px', borderRadius: '8px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!absenceReason.trim()) return alert('Please enter a reason.');
                  setAllocationStatus(absenceModal.flightId, absenceModal.email, absenceModal.currentSelected, absenceReason.trim());
                  setSelectedStatuses(prev => {
                    const updated = { ...prev };
                    delete updated[absenceModal.flightId];
                    return updated;
                  });
                  setAbsenceModal({ show: false, flightId: null, email: null, currentSelected: null });
                  setAbsenceReason('');
                }}
                className="btn-danger"
                style={{ padding: '8px 16px', borderRadius: '8px' }}
              >
                Submit Absence
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Reason Modal */}
      {viewReasonModal.show && (
        <div className="alloc-modal-backdrop" onClick={() => setViewReasonModal({ show: false, email: null, reason: null })}>
          <div className="glass-panel alloc-modal-box" onClick={e => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#ef4444' }}>●</span> Absence Reason
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '10px' }}>
              Reason given by <strong style={{ color: 'var(--color-text-main)' }}>{getStaffNameByEmail(viewReasonModal.email)}</strong>:
            </p>
            <div style={{
              background: 'rgba(148, 163, 184, 0.08)',
              border: '1px solid var(--color-border)',
              padding: '14px',
              borderRadius: '10px',
              color: 'var(--color-text-main)',
              marginBottom: '18px',
              minHeight: '60px',
              lineHeight: 1.5
            }}>
              {viewReasonModal.reason ? viewReasonModal.reason : <span style={{ fontStyle: 'italic', color: 'var(--color-text-muted)' }}>No reason provided.</span>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setViewReasonModal({ show: false, email: null, reason: null })}
                className="btn-secondary"
                style={{ padding: '8px 16px', borderRadius: '8px' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
