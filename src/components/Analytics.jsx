import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  BarChart2, Activity, Users, Shield, Server, FileText,
  LifeBuoy, Calendar, CheckSquare, Award, Plane
} from 'lucide-react';
import { isLoaActive } from '../utils/timeUtils';
import { getUserHonorsList } from '../utils/honorsData';

export default function Analytics() {
  const {
    users = [],
    activeUsers = [],
    onlineUsers = {},
    flightLogs = [],
    reports = [],
    flights = [],
    tickets = [],
    tasks = [],
    loaRequests = []
  } = useApp();

  // Compute logs per day (last 7 days)
  const logsPerDayData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);

      const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

      const count = flightLogs.filter(l => {
        if (!l.timestamp) return false;
        const logTime = new Date(l.timestamp).getTime();
        return logTime >= startOfDay && logTime < endOfDay;
      }).length;

      data.push({ date: d.toLocaleDateString('en-US', { weekday: 'short' }), count });
    }
    return data;
  }, [flightLogs]);
  const maxLogs = Math.max(...logsPerDayData.map(d => d.count), 1);

  // Compute reports per week (last 4 weeks)
  const reportsPerWeekData = useMemo(() => {
    const data = [];
    for (let i = 3; i >= 0; i--) {
      const start = new Date();
      start.setDate(start.getDate() - (i * 7 + 7));
      const end = new Date();
      end.setDate(end.getDate() - (i * 7));

      const count = reports.filter(r => {
        const rDate = new Date(r.timestamp);
        return rDate >= start && rDate < end;
      }).length;

      data.push({ week: i === 0 ? 'This Wk' : `${i}w ago`, count });
    }
    return data;
  }, [reports]);
  const maxReports = Math.max(...reportsPerWeekData.map(d => d.count), 1);

  // Total flights tracked
  const totalAllocations = useMemo(() => {
    const codes = new Set();
    flights.forEach(f => { if (f.flightCode) codes.add(f.flightCode); });
    flightLogs.forEach(l => { if (l.flightCode) codes.add(l.flightCode); });
    return Math.max(codes.size, flights.length);
  }, [flights, flightLogs]);

  // Department breakdown
  const departmentStats = useMemo(() => {
    const counts = {
      'Flight Deck': 0,
      'Cabin Crew': 0,
      'Ground Crew': 0,
      'Safety & Security': 0,
      'Admin / Other': 0
    };
    activeUsers.forEach(u => {
      const str = `${u.customRole || ''} ${u.requestedRank || ''} ${u.department || ''}`.toLowerCase();
      if (str.includes('flight deck') || str.includes('pilot')) counts['Flight Deck'] += 1;
      else if (str.includes('cabin')) counts['Cabin Crew'] += 1;
      else if (str.includes('ground')) counts['Ground Crew'] += 1;
      else if (str.includes('safety') || str.includes('security')) counts['Safety & Security'] += 1;
      else counts['Admin / Other'] += 1;
    });
    const total = Math.max(activeUsers.length, 1);
    return [
      { label: 'Flight Deck', count: counts['Flight Deck'], pct: Math.round((counts['Flight Deck'] / total) * 100), color: '#3b82f6' },
      { label: 'Cabin Crew', count: counts['Cabin Crew'], pct: Math.round((counts['Cabin Crew'] / total) * 100), color: '#10b981' },
      { label: 'Ground Crew', count: counts['Ground Crew'], pct: Math.round((counts['Ground Crew'] / total) * 100), color: '#f59e0b' },
      { label: 'Safety & Security', count: counts['Safety & Security'], pct: Math.round((counts['Safety & Security'] / total) * 100), color: '#ef4444' },
      { label: 'Admin / Other', count: counts['Admin / Other'], pct: Math.round((counts['Admin / Other'] / total) * 100), color: '#8b5cf6' }
    ];
  }, [activeUsers]);

  // Operational Health Metrics
  const opsMetrics = useMemo(() => {
    const approvedLogs = flightLogs.filter(l => l.status === 'Approved').length;
    const pendingLogs = flightLogs.filter(l => l.status === 'Pending').length;
    const submittedRegisters = flights.filter(f => f.registerSubmitted).length;
    const registerRate = flights.length > 0 ? Math.round((submittedRegisters / flights.length) * 100) : 0;

    const totalAttending = flights.reduce((sum, f) => {
      const set = new Set(f.allocatedStaff || []);
      Object.entries(f.staffStatus || {}).forEach(([k, v]) => {
        if (v === 'Attending') set.add(k.replace(/,/g, '.'));
        else set.delete(k.replace(/,/g, '.'));
      });
      return sum + set.size;
    }, 0);
    const avgCrew = flights.length > 0 ? (totalAttending / flights.length).toFixed(1) : '0.0';

    const openTickets = tickets.filter(t => t.status !== 'Closed').length;
    const closedTickets = tickets.filter(t => t.status === 'Closed').length;
    const ticketResolution = tickets.length > 0 ? Math.round((closedTickets / tickets.length) * 100) : 100;

    const completedTasks = tasks.filter(t => t.status === 'Completed').length;
    const taskRate = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 100;

    const activeLoasCount = (loaRequests || []).filter(r => isLoaActive(r)).length;
    const onlineCount = Object.keys(onlineUsers || {}).filter(k => Boolean(onlineUsers[k])).length;

    return {
      approvedLogs,
      pendingLogs,
      registerRate,
      avgCrew,
      openTickets,
      ticketResolution,
      completedTasks,
      taskRate,
      activeLoasCount,
      onlineCount
    };
  }, [flightLogs, flights, tickets, tasks, loaRequests, onlineUsers]);

  // Top 5 Performing Staff Leaderboard
  const topStaff = useMemo(() => {
    return (activeUsers || [])
      .map(u => {
        const normEmail = (u.email || '').toLowerCase().trim();
        const safeEmail = normEmail.replace(/\./g, ',');
        const flightIds = new Set();
        flightLogs.forEach(l => {
          if (l.status === 'Approved' && (l.submitterEmail || '').toLowerCase().trim() === normEmail) {
            flightIds.add(l.flightId || l.id);
          }
        });
        flights.forEach(f => {
          const mark = f.attendanceRecord?.[safeEmail] || f.attendanceRecord?.[normEmail];
          if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
            flightIds.add(f.id);
          }
        });
        const honorsCount = getUserHonorsList(u).length;
        return {
          user: u,
          flightsCount: flightIds.size,
          honorsCount,
          score: flightIds.size * 2 + honorsCount
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [activeUsers, flightLogs, flights]);

  return (
    <div style={styles.container}>
      {/* Hero Banner */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.24) 0%, rgba(56, 189, 248, 0.14) 100%)',
            border: '1px solid rgba(99, 102, 241, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <BarChart2 size={23} color="#818cf8" />
          </div>
          <div>
            <h2 style={styles.title}>Server &amp; Operations Analytics</h2>
            <p style={styles.subtitle}>
              Real-time staff activity, department distribution, flight throughput, and support health.
            </p>
          </div>
        </div>
      </div>

      {/* 6-Card KPI Grid */}
      <div className="perf-kpi-grid">
        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8' }}><Users size={20} /></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Active Staff</span>
            <strong style={styles.statValue}>{activeUsers.length} <span style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)', fontWeight: '600' }}>/ {users.length} total</span></strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(16, 185, 129, 0.16)', color: '#10b981' }}><Activity size={20} /></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Online Now</span>
            <strong style={styles.statValue}>{opsMetrics.onlineCount}</strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b' }}><Server size={20} /></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Total Flights</span>
            <strong style={styles.statValue}>{totalAllocations}</strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(99, 102, 241, 0.16)', color: '#818cf8' }}><FileText size={20} /></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Flight Logs</span>
            <strong style={styles.statValue}>{flightLogs.length} <span style={{ fontSize: '0.74rem', color: '#10b981' }}>({opsMetrics.approvedLogs} ok)</span></strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(244, 63, 94, 0.16)', color: '#f43f5e' }}><LifeBuoy size={20} /></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Open Tickets</span>
            <strong style={styles.statValue}>{opsMetrics.openTickets} <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>/ {tickets.length}</span></strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(139, 92, 246, 0.16)', color: '#a78bfa' }}><Calendar size={20} /></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Active LOAs</span>
            <strong style={styles.statValue}>{opsMetrics.activeLoasCount}</strong>
          </div>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div style={styles.chartsGrid}>
        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><BarChart2 size={18} color="#818cf8" /> Logs Submitted (Last 7 Days)</h4>
          <div style={styles.chartContainer}>
            {logsPerDayData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <span style={styles.barValue}>{d.count}</span>
                <div style={{
                  ...styles.bar,
                  height: `${Math.max(8, (d.count / maxLogs) * 100)}%`,
                  background: 'linear-gradient(180deg, #6366f1 0%, #38bdf8 100%)',
                  opacity: d.count === 0 ? 0.3 : 1
                }} />
                <span style={styles.barLabel}>{d.date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><Shield size={18} color="#f43f5e" /> Reports Handled (Last 4 Weeks)</h4>
          <div style={styles.chartContainer}>
            {reportsPerWeekData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <span style={styles.barValue}>{d.count}</span>
                <div style={{
                  ...styles.bar,
                  height: `${Math.max(8, (d.count / maxReports) * 100)}%`,
                  background: 'linear-gradient(180deg, #f43f5e 0%, #fb7185 100%)',
                  opacity: d.count === 0 ? 0.3 : 1
                }} />
                <span style={styles.barLabel}>{d.week}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Secondary Grid: Department Mix, Ops Health, Top Performers */}
      <div style={styles.chartsGrid}>
        {/* Department Breakdown */}
        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><Users size={18} color="#38bdf8" /> Team Composition</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {departmentStats.map(dep => (
              <div key={dep.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '4px' }}>
                  <span style={{ fontWeight: '600', color: 'var(--color-text-main)' }}>{dep.label}</span>
                  <span style={{ color: 'var(--color-text-muted)' }}>{dep.count} ({dep.pct}%)</span>
                </div>
                <div style={{ height: '7px', borderRadius: '999px', background: 'rgba(148,163,184,0.14)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${dep.pct}%`, background: dep.color, borderRadius: '999px' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Operational Health */}
        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><CheckSquare size={18} color="#10b981" /> Operations Health</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <div className="staff-metrics-box">
              <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>Register Completion</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#10b981' }}>{opsMetrics.registerRate}%</div>
            </div>
            <div className="staff-metrics-box">
              <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>Avg Crew / Flight</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#60a5fa' }}>{opsMetrics.avgCrew}</div>
            </div>
            <div className="staff-metrics-box">
              <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>Ticket Resolution</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#a78bfa' }}>{opsMetrics.ticketResolution}%</div>
            </div>
            <div className="staff-metrics-box">
              <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>Task Completion</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#14b8a6' }}>{opsMetrics.taskRate}%</div>
            </div>
          </div>

          <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '6px', borderTop: '1px solid var(--color-border)' }}>
            <span>Pending Logs: <strong style={{ color: '#fbbf24' }}>{opsMetrics.pendingLogs}</strong></span>
            <span>Completed Tasks: <strong style={{ color: 'var(--color-text-main)' }}>{opsMetrics.completedTasks} / {tasks.length}</strong></span>
          </div>
        </div>

        {/* Top Performing Staff */}
        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><Award size={18} color="#fbbf24" /> Top Contributors</h4>
          {topStaff.length === 0 ? (
            <div style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', textAlign: 'center', padding: '18px' }}>
              No contributor records yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topStaff.map((entry, idx) => (
                <div key={entry.user.email} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(148,163,184,0.06)', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span style={{ fontWeight: '800', fontSize: '0.84rem', color: idx === 0 ? '#fbbf24' : 'var(--color-text-muted)', width: '18px' }}>
                      #{idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--color-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {entry.user.firstName} {entry.user.lastName}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>@{entry.user.robloxUsername}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.78rem', fontWeight: '700', flexShrink: 0 }}>
                    <span style={{ color: '#60a5fa', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <Plane size={12} /> {entry.flightsCount}
                    </span>
                    <span style={{ color: '#fbbf24', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <Award size={12} /> {entry.honorsCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  title: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0, letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: '3px 0 0 0' },
  statIcon: { width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  statInfo: { display: 'flex', flexDirection: 'column' },
  statLabel: { fontSize: '0.78rem', color: 'var(--color-text-muted)' },
  statValue: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)' },
  chartsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px' },
  chartCard: { padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '16px', borderRadius: '16px' },
  chartTitle: { margin: 0, fontSize: '1.02rem', fontWeight: '700', color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid var(--color-border)' },
  chartContainer: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: '180px', paddingTop: '12px', gap: '8px' },
  barWrapper: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: '38px', borderRadius: '7px 7px 0 0', minHeight: '6px', transition: 'height 0.25s ease' },
  barLabel: { fontSize: '0.75rem', color: 'var(--color-text-muted)' },
  barValue: { fontSize: '0.75rem', fontWeight: '700', color: 'var(--color-text-main)' }
};
