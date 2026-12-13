import { useState, useMemo } from 'react';
import { useApp, getRankWeight } from '../context/AppContext';
import { motion } from 'framer-motion';
import {
  Calendar, ChevronLeft, ChevronRight, Plane, Calendar as CalendarIcon,
  Users, AlertTriangle, Clock, MapPin, Shield, List, Grid3X3, CalendarDays,
  ArrowUpRight, CheckCircle2, Ban
} from 'lucide-react';
import { formatFlightForViewer } from '../utils/timeUtils';

const escapeEmail = (email) => (email ? email.replace(/\./g, ',') : '');

function formatDateStr(year, month, day) {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function getDateString(dateVal) {
  if (!dateVal) return null;
  if (typeof dateVal === 'string' && dateVal.length === 10 && !dateVal.includes('T') && dateVal.includes('-')) {
    return dateVal;
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return null;
  return formatDateStr(d.getFullYear(), d.getMonth(), d.getDate());
}

export default function CalendarPage() {
  const {
    flights = [],
    events = [],
    meetings = [],
    unavailableDates = [],
    loaRequests = [],
    users = [],
    currentUser
  } = useApp();

  const now = new Date();
  const todayStr = formatDateStr(now.getFullYear(), now.getMonth(), now.getDate());

  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonthIndex, setCurrentMonthIndex] = useState(now.getMonth());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'agenda' | 'year'
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Layer visibility toggles
  const [showLayers, setShowLayers] = useState({
    flights: true,
    events: true,
    meetings: true,
    blackouts: true,
    loas: true
  });

  const isModOrAbove = Boolean(
    getRankWeight(currentUser) >= 40 ||
    currentUser?.isAdmin ||
    currentUser?.siteRole === 'Admin' ||
    currentUser?.siteRole === 'Owner' ||
    currentUser?.siteRole === 'Moderator'
  );

  const userMap = useMemo(() => {
    const m = new Map();
    (users || []).forEach(u => {
      if (u?.email) m.set(u.email.toLowerCase().trim(), u);
    });
    return m;
  }, [users]);

  const resolveName = (email) => {
    if (!email) return 'Unassigned';
    const u = userMap.get(email.toLowerCase().trim());
    return u ? `${u.firstName} ${u.lastName}` : email;
  };

  const handleNavigateToActivity = (type, item) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    url.searchParams.delete('flightId');
    url.searchParams.delete('eventId');
    url.searchParams.delete('meetingId');
    if (type === 'flight') {
      url.pathname = '/allocation-requests';
      if (item?.id) url.searchParams.set('flightId', item.id);
    } else if (type === 'event') {
      url.pathname = '/events';
      if (item?.id) url.searchParams.set('eventId', item.id);
    } else if (type === 'meeting') {
      url.pathname = '/meetings';
      if (item?.id) url.searchParams.set('meetingId', item.id);
    }
    window.history.pushState({}, '', url.toString());
    window.dispatchEvent(new Event('popstate'));
  };

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  // Build unified activity map by YYYY-MM-DD
  const activitiesByDate = useMemo(() => {
    const map = {};
    const ensureDay = (dStr) => {
      if (!map[dStr]) {
        map[dStr] = {
          flights: [],
          events: [],
          meetings: [],
          unavailable: false,
          unavailableReason: '',
          loas: []
        };
      }
      return map[dStr];
    };

    if (Array.isArray(unavailableDates)) {
      unavailableDates.forEach(ud => {
        if (!ud?.date) return;
        const day = ensureDay(ud.date);
        day.unavailable = true;
        if (ud.reason) day.unavailableReason = ud.reason;
      });
    }

    if (Array.isArray(flights)) {
      flights.forEach(f => {
        if (!f) return;
        const timing = formatFlightForViewer(f);
        const dStr = timing.dateIso || getDateString(f.date);
        if (dStr) {
          ensureDay(dStr).flights.push({ ...f, _timing: timing });
        }
      });
    }

    if (Array.isArray(events)) {
      events.forEach(e => {
        if (!e) return;
        const dStr = getDateString(e.date);
        if (dStr) {
          ensureDay(dStr).events.push(e);
        }
      });
    }

    if (Array.isArray(meetings)) {
      meetings.forEach(m => {
        if (!m) return;
        const dStr = getDateString(m.date);
        if (dStr) {
          ensureDay(dStr).meetings.push(m);
        }
      });
    }

    // Approved LOAs spanning dates in visible range
    if (Array.isArray(loaRequests)) {
      loaRequests.forEach(loa => {
        if (!loa || (loa.status !== 'Approved' && loa.status !== 'End Requested')) return;
        if (!isModOrAbove && loa.userEmail?.toLowerCase().trim() !== currentUser?.email?.toLowerCase().trim()) return;
        if (!loa.startDate || !loa.endDate) return;

        const start = new Date(`${loa.startDate}T00:00:00`);
        const end = new Date(`${loa.endDate}T00:00:00`);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) return;

        // Guard against absurd ranges (> 180 days)
        const cursor = new Date(start);
        let guard = 0;
        while (cursor <= end && guard < 180) {
          const dStr = formatDateStr(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
          ensureDay(dStr).loas.push(loa);
          cursor.setDate(cursor.getDate() + 1);
          guard++;
        }
      });
    }

    return map;
  }, [flights, events, meetings, unavailableDates, loaRequests, isModOrAbove, currentUser?.email]);

  // Month summary KPIs
  const monthStats = useMemo(() => {
    const prefix = `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}-`;
    let flightCount = 0;
    let eventCount = 0;
    let meetingCount = 0;
    let blackoutCount = 0;

    Object.entries(activitiesByDate).forEach(([dateStr, data]) => {
      if (!dateStr.startsWith(prefix)) return;
      flightCount += data.flights.length;
      eventCount += data.events.length;
      meetingCount += data.meetings.length;
      if (data.unavailable) blackoutCount += 1;
    });

    return { flightCount, eventCount, meetingCount, blackoutCount };
  }, [activitiesByDate, currentYear, currentMonthIndex]);

  // Agenda entries for Agenda View (chronological for current month or upcoming)
  const agendaEntries = useMemo(() => {
    const list = [];
    Object.entries(activitiesByDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([dateStr, data]) => {
        if (dateStr < todayStr) return;
        const visibleFlights = showLayers.flights ? data.flights : [];
        const visibleEvents = showLayers.events ? data.events : [];
        const visibleMeetings = showLayers.meetings ? data.meetings : [];
        const visibleBlackout = showLayers.blackouts && data.unavailable;
        const visibleLoas = showLayers.loas ? data.loas : [];
        if (
          visibleFlights.length === 0 &&
          visibleEvents.length === 0 &&
          visibleMeetings.length === 0 &&
          !visibleBlackout &&
          visibleLoas.length === 0
        ) return;

        list.push({
          dateStr,
          flights: visibleFlights,
          events: visibleEvents,
          meetings: visibleMeetings,
          unavailable: visibleBlackout,
          unavailableReason: data.unavailableReason,
          loas: visibleLoas
        });
      });
    return list;
  }, [activitiesByDate, todayStr, showLayers]);

  const goToday = () => {
    const t = new Date();
    setCurrentYear(t.getFullYear());
    setCurrentMonthIndex(t.getMonth());
    setSelectedDate(formatDateStr(t.getFullYear(), t.getMonth(), t.getDate()));
  };

  const stepPrev = () => {
    if (viewMode === 'year') {
      setCurrentYear(y => y - 1);
    } else if (currentMonthIndex === 0) {
      setCurrentMonthIndex(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonthIndex(m => m - 1);
    }
  };

  const stepNext = () => {
    if (viewMode === 'year') {
      setCurrentYear(y => y + 1);
    } else if (currentMonthIndex === 11) {
      setCurrentMonthIndex(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonthIndex(m => m + 1);
    }
  };

  const toggleLayer = (key) => {
    setShowLayers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getMyFlightStatus = (flight) => {
    if (!currentUser?.email) return 'Undecided';
    const safeEmail = escapeEmail(currentUser.email);
    if (flight.staffStatus?.[safeEmail]) return flight.staffStatus[safeEmail];
    if (flight.staffStatus?.[currentUser.email]) return flight.staffStatus[currentUser.email];
    if ((flight.allocatedStaff || []).includes(currentUser.email)) return 'Attending';
    return 'Undecided';
  };

  const renderMonthCard = (monthIndex, compact = false) => {
    const daysInMonth = getDaysInMonth(currentYear, monthIndex);
    const firstDay = getFirstDayOfMonth(currentYear, monthIndex);
    const cells = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push(<div key={`empty-${monthIndex}-${i}`} className={compact ? 'cal-day-empty-sm' : 'cal-day-empty'} />);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatDateStr(currentYear, monthIndex, d);
      const raw = activitiesByDate[dateStr];
      const dayFlights = showLayers.flights ? (raw?.flights || []) : [];
      const dayEvents = showLayers.events ? (raw?.events || []) : [];
      const dayMeetings = showLayers.meetings ? (raw?.meetings || []) : [];
      const dayLoas = showLayers.loas ? (raw?.loas || []) : [];
      const isUnavailable = showLayers.blackouts && raw?.unavailable;
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === selectedDate;
      const hasAny = dayFlights.length > 0 || dayEvents.length > 0 || dayMeetings.length > 0;

      if (compact) {
        cells.push(
          <button
            type="button"
            key={d}
            onClick={() => {
              setSelectedDate(dateStr);
              setCurrentMonthIndex(monthIndex);
              setViewMode('month');
            }}
            className={`cal-day-sm ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${isUnavailable ? 'is-blackout' : ''} ${hasAny ? 'has-activity' : ''}`}
            title={raw?.unavailableReason ? `Unavailable: ${raw.unavailableReason}` : dateStr}
          >
            <span>{d}</span>
            <div className="cal-dots-sm">
              {dayFlights.length > 0 && <span className="cal-dot" style={{ background: '#3b82f6' }} />}
              {dayEvents.length > 0 && <span className="cal-dot" style={{ background: '#10b981' }} />}
              {dayMeetings.length > 0 && <span className="cal-dot" style={{ background: '#8b5cf6' }} />}
              {dayLoas.length > 0 && <span className="cal-dot" style={{ background: '#f59e0b' }} />}
            </div>
          </button>
        );
      } else {
        const itemsPreview = [
          ...dayFlights.map(f => ({ id: f.id, label: f.flightCode, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.16)' })),
          ...dayEvents.map(e => ({ id: e.id, label: e.title, color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' })),
          ...dayMeetings.map(m => ({ id: m.id, label: m.title, color: '#a78bfa', bg: 'rgba(139, 92, 246, 0.18)' }))
        ];

        cells.push(
          <motion.button
            type="button"
            key={d}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setSelectedDate(dateStr)}
            className={`cal-day-cell ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${isUnavailable ? 'is-blackout' : ''} ${hasAny ? 'has-activity' : ''}`}
          >
            <div className="cal-day-cell-top">
              <span className={`cal-day-num ${isToday ? 'is-today-pill' : ''}`}>{d}</span>
              {dayLoas.length > 0 && (
                <span className="cal-loa-mini" title={`${dayLoas.length} active LOA(s)`}>
                  LOA{isModOrAbove && dayLoas.length > 1 ? ` ${dayLoas.length}` : ''}
                </span>
              )}
            </div>

            {/* Desktop Preview Pills */}
            <div className="cal-day-pills">
              {isUnavailable && (
                <span className="cal-pill-item" style={{ background: 'rgba(239, 68, 68, 0.18)', color: '#fca5a5', borderColor: 'rgba(239, 68, 68, 0.35)' }}>
                  Blackout
                </span>
              )}
              {itemsPreview.slice(0, 2).map((p, idx) => (
                <span
                  key={`${p.id}-${idx}`}
                  className="cal-pill-item"
                  style={{ background: p.bg, color: p.color, borderColor: `${p.color}44` }}
                >
                  {p.label}
                </span>
              ))}
              {itemsPreview.length > 2 && (
                <span className="cal-pill-more">+{itemsPreview.length - 2} more</span>
              )}
            </div>

            {/* Mobile Indicator Dots */}
            <div className="cal-dots-mobile">
              {dayFlights.length > 0 && <span className="cal-dot" style={{ background: '#3b82f6' }} />}
              {dayEvents.length > 0 && <span className="cal-dot" style={{ background: '#10b981' }} />}
              {dayMeetings.length > 0 && <span className="cal-dot" style={{ background: '#8b5cf6' }} />}
              {dayLoas.length > 0 && <span className="cal-dot" style={{ background: '#f59e0b' }} />}
            </div>
          </motion.button>
        );
      }
    }

    if (compact) {
      return (
        <div key={monthIndex} className="glass-panel calendar-month-card">
          <button
            type="button"
            onClick={() => {
              setCurrentMonthIndex(monthIndex);
              setViewMode('month');
            }}
            className="cal-year-month-btn"
          >
            <span>{months[monthIndex]}</span>
            <ArrowUpRight size={14} />
          </button>
          <div className="calendar-weekdays">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
              <div key={i} className="cal-weekday-label">{day}</div>
            ))}
          </div>
          <div className="calendar-days-grid">{cells}</div>
        </div>
      );
    }

    return (
      <div className="glass-panel cal-month-board">
        <div className="cal-month-weekdays">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="cal-weekday-header">{day}</div>
          ))}
        </div>
        <div className="cal-month-grid">{cells}</div>
      </div>
    );
  };

  const selectedData = selectedDate ? activitiesByDate[selectedDate] : null;
  const selectedFlights = showLayers.flights ? (selectedData?.flights || []) : [];
  const selectedEvents = showLayers.events ? (selectedData?.events || []) : [];
  const selectedMeetings = showLayers.meetings ? (selectedData?.meetings || []) : [];
  const selectedLoas = showLayers.loas ? (selectedData?.loas || []) : [];
  const selectedUnavailable = showLayers.blackouts && selectedData?.unavailable;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Bar */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(251, 191, 36, 0.12) 100%)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Calendar size={24} color="#f59e0b" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', letterSpacing: '-0.02em' }}>
              Operations Calendar
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              Unified schedule of flights, staff events, briefings, blackout dates, and LOAs.
            </p>
          </div>
        </div>

        {/* View Mode + Date Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div className="portal-tab-strip">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`portal-tab-btn ${viewMode === 'month' ? 'is-active' : ''}`}
            >
              <CalendarDays size={15} /> Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`portal-tab-btn ${viewMode === 'agenda' ? 'is-active' : ''}`}
            >
              <List size={15} /> Agenda
            </button>
            <button
              type="button"
              onClick={() => setViewMode('year')}
              className={`portal-tab-btn ${viewMode === 'year' ? 'is-active' : ''}`}
            >
              <Grid3X3 size={15} /> Year
            </button>
          </div>

          {viewMode !== 'agenda' && (
            <div className="cal-nav-pill">
              <button type="button" onClick={stepPrev} className="cal-nav-btn" title="Previous">
                <ChevronLeft size={18} />
              </button>
              <span className="cal-nav-label">
                {viewMode === 'month' ? `${months[currentMonthIndex]} ${currentYear}` : currentYear}
              </span>
              <button type="button" onClick={stepNext} className="cal-nav-btn" title="Next">
                <ChevronRight size={18} />
              </button>
              <button type="button" onClick={goToday} className="cal-today-btn">
                Today
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Month KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
            <Plane size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{monthStats.flightCount}</div>
            <div className="alloc-kpi-label">Flights in {months[currentMonthIndex]}</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
            <CalendarIcon size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{monthStats.eventCount}</div>
            <div className="alloc-kpi-label">Events in {months[currentMonthIndex]}</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
            <Users size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{monthStats.meetingCount}</div>
            <div className="alloc-kpi-label">Meetings in {months[currentMonthIndex]}</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#f87171' }}>
            <Ban size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{monthStats.blackoutCount}</div>
            <div className="alloc-kpi-label">Blackout Dates This Month</div>
          </div>
        </div>
      </div>

      {/* Interactive Layer Filter Legend */}
      <div className="cal-layer-bar glass-panel">
        <span style={{ fontSize: '0.78rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-muted)' }}>
          Layers:
        </span>
        {[
          { key: 'flights', label: 'Flights', color: '#3b82f6' },
          { key: 'events', label: 'Events', color: '#10b981' },
          { key: 'meetings', label: 'Meetings', color: '#8b5cf6' },
          { key: 'blackouts', label: 'Blackout Dates', color: '#ef4444' },
          { key: 'loas', label: isModOrAbove ? 'Staff LOAs' : 'My LOAs', color: '#f59e0b' }
        ].map(layer => {
          const active = showLayers[layer.key];
          return (
            <button
              key={layer.key}
              type="button"
              onClick={() => toggleLayer(layer.key)}
              className={`cal-layer-chip ${active ? 'is-active' : ''}`}
              style={{
                borderColor: active ? `${layer.color}66` : undefined,
                background: active ? `${layer.color}18` : undefined,
                color: active ? 'var(--color-text-main)' : 'var(--color-text-muted)'
              }}
            >
              <span className="cal-dot" style={{ width: '8px', height: '8px', background: layer.color, opacity: active ? 1 : 0.35 }} />
              <span>{layer.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== MONTH VIEW + DAY INSPECTOR ==================== */}
      {viewMode === 'month' && (
        <div className="cal-month-split">
          <div style={{ minWidth: 0 }}>
            {renderMonthCard(currentMonthIndex, false)}
          </div>

          {/* Live Day Inspector Panel */}
          <aside className="glass-panel cal-inspector">
            <div className="cal-inspector-head">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#f59e0b' }}>
                    Day Schedule
                  </span>
                  {selectedDate === todayStr && (
                    <span className="alloc-meta-pill" style={{ padding: '2px 7px', fontSize: '0.7rem', background: 'rgba(16, 185, 129, 0.16)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                      Today
                    </span>
                  )}
                </div>
                <h3 style={{ margin: '4px 0 0 0', fontSize: '1.08rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                  {selectedDate
                    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
                    : 'Select a date'}
                </h3>
              </div>
            </div>

            <div className="cal-inspector-body">
              {selectedUnavailable && (
                <div className="cal-alert-blackout">
                  <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: '700', fontSize: '0.88rem', color: '#fca5a5' }}>
                      Unavailable Blackout Date
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#fecaca', marginTop: '2px' }}>
                      {selectedData?.unavailableReason || 'Marked as unavailable for flights in Admin Dashboard.'}
                    </div>
                  </div>
                </div>
              )}

              {selectedLoas.length > 0 && (
                <div className="cal-inspector-section">
                  <div className="cal-inspector-label" style={{ color: '#fbbf24' }}>
                    <Shield size={14} /> {isModOrAbove ? `Staff on Approved LOA (${selectedLoas.length})` : 'Your Active LOA'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {selectedLoas.map((loa, i) => (
                      <div key={loa.id || i} className="cal-inspector-card" style={{ borderColor: 'rgba(245, 158, 11, 0.28)' }}>
                        <div style={{ fontWeight: '700', fontSize: '0.85rem', color: 'var(--color-text-main)' }}>
                          {loa.userName || resolveName(loa.userEmail)}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                          {loa.startDate} to {loa.endDate}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedFlights.length > 0 && (
                <div className="cal-inspector-section">
                  <div className="cal-inspector-label" style={{ color: '#60a5fa' }}>
                    <Plane size={14} /> Scheduled Flights ({selectedFlights.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedFlights.map(f => {
                      const timing = f._timing || formatFlightForViewer(f);
                      const myStatus = getMyFlightStatus(f);
                      return (
                        <button
                          type="button"
                          key={f.id}
                          onClick={() => handleNavigateToActivity('flight', f)}
                          className="cal-inspector-card is-clickable"
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: 'var(--color-text-main)', fontSize: '0.92rem' }}>{f.flightCode}</strong>
                            <span style={{ fontSize: '0.76rem', color: '#60a5fa', fontWeight: '700' }}>
                              {timing.time} {timing.timezone}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <MapPin size={12} color="#60a5fa" /> {f.location}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '3px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>Host: {resolveName(f.host)}</span>
                            <span style={{ color: myStatus === 'Attending' ? '#10b981' : (myStatus === 'Absent' ? '#f87171' : '#94a3b8'), fontWeight: '700' }}>
                              {myStatus === 'Undecided' ? 'Not Decided' : myStatus}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedEvents.length > 0 && (
                <div className="cal-inspector-section">
                  <div className="cal-inspector-label" style={{ color: '#10b981' }}>
                    <CalendarIcon size={14} /> Events ({selectedEvents.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedEvents.map(ev => (
                      <button
                        type="button"
                        key={ev.id}
                        onClick={() => handleNavigateToActivity('event', ev)}
                        className="cal-inspector-card is-clickable"
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ color: 'var(--color-text-main)', fontSize: '0.92rem' }}>{ev.title}</strong>
                          <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: '700' }}>
                            {new Date(ev.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {(ev.category || ev.location) && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                            {[ev.category, ev.location].filter(Boolean).join(' • ')}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedMeetings.length > 0 && (
                <div className="cal-inspector-section">
                  <div className="cal-inspector-label" style={{ color: '#a78bfa' }}>
                    <Users size={14} /> Meetings ({selectedMeetings.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedMeetings.map(mt => (
                      <button
                        type="button"
                        key={mt.id}
                        onClick={() => handleNavigateToActivity('meeting', mt)}
                        className="cal-inspector-card is-clickable"
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ color: 'var(--color-text-main)', fontSize: '0.92rem' }}>{mt.title}</strong>
                          <span style={{ fontSize: '0.75rem', color: '#a78bfa', fontWeight: '700' }}>
                            {new Date(mt.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {(mt.meetingType || mt.location) && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                            {[mt.meetingType, mt.location].filter(Boolean).join(' • ')}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!selectedUnavailable && selectedLoas.length === 0 && selectedFlights.length === 0 && selectedEvents.length === 0 && selectedMeetings.length === 0 && (
                <div className="portal-empty-state" style={{ padding: '28px 16px' }}>
                  <CheckCircle2 size={30} style={{ opacity: 0.35 }} />
                  <p style={{ margin: 0, fontWeight: '600', color: 'var(--color-text-main)', fontSize: '0.92rem' }}>Clear Schedule</p>
                  <span style={{ fontSize: '0.8rem' }}>No activities or blackouts recorded on this date.</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ==================== AGENDA TIMELINE VIEW ==================== */}
      {viewMode === 'agenda' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {agendaEntries.length === 0 ? (
            <div className="portal-empty-state">
              <Calendar size={44} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>No upcoming agenda items</p>
              <span style={{ fontSize: '0.86rem' }}>Toggle calendar layers above or schedule flights, events, or meetings in the Admin Dashboard.</span>
            </div>
          ) : (
            agendaEntries.map(day => (
              <div key={day.dateStr} className="glass-panel" style={{ padding: '18px 20px', borderRadius: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid var(--color-border)', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontWeight: '800', fontSize: '1.02rem', color: 'var(--color-text-main)' }}>
                      {new Date(`${day.dateStr}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                    {day.dateStr === todayStr && (
                      <span className="alloc-meta-pill" style={{ background: 'rgba(16, 185, 129, 0.16)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                        Today
                      </span>
                    )}
                  </div>
                  {day.unavailable && (
                    <span className="alloc-meta-pill alloc-pill-red">
                      <AlertTriangle size={12} /> Blackout{day.unavailableReason ? `: ${day.unavailableReason}` : ''}
                    </span>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '10px' }}>
                  {day.flights.map(f => {
                    const t = f._timing || formatFlightForViewer(f);
                    return (
                      <button key={f.id} type="button" onClick={() => handleNavigateToActivity('flight', f)} className="cal-agenda-card" style={{ borderLeftColor: '#3b82f6' }}>
                        <div className="cal-agenda-type" style={{ color: '#60a5fa' }}><Plane size={13} /> Flight • {t.time} {t.timezone}</div>
                        <div className="cal-agenda-title">{f.flightCode} — {f.location}</div>
                        <div className="cal-agenda-sub">Host: {resolveName(f.host)}</div>
                      </button>
                    );
                  })}
                  {day.events.map(ev => (
                    <button key={ev.id} type="button" onClick={() => handleNavigateToActivity('event', ev)} className="cal-agenda-card" style={{ borderLeftColor: '#10b981' }}>
                      <div className="cal-agenda-type" style={{ color: '#10b981' }}>
                        <CalendarIcon size={13} /> Event • {new Date(ev.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className="cal-agenda-title">{ev.title}</div>
                      <div className="cal-agenda-sub">{[ev.category, ev.location].filter(Boolean).join(' • ') || 'Staff Event'}</div>
                    </button>
                  ))}
                  {day.meetings.map(mt => (
                    <button key={mt.id} type="button" onClick={() => handleNavigateToActivity('meeting', mt)} className="cal-agenda-card" style={{ borderLeftColor: '#8b5cf6' }}>
                      <div className="cal-agenda-type" style={{ color: '#a78bfa' }}>
                        <Clock size={13} /> Meeting • {new Date(mt.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className="cal-agenda-title">{mt.title}</div>
                      <div className="cal-agenda-sub">{[mt.meetingType, mt.location].filter(Boolean).join(' • ') || 'Staff Briefing'}</div>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== YEAR OVERVIEW ==================== */}
      {viewMode === 'year' && (
        <div className="calendar-year-grid">
          {months.map((_, idx) => renderMonthCard(idx, true))}
        </div>
      )}
    </div>
  );
}
