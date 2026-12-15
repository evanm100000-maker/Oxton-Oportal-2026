import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield, CheckCircle, AlertTriangle, FileText, TrendingUp, Trophy,
  Plane, Award, CheckSquare, Clock, Target
} from 'lucide-react';
import { getBadgeById, getUserHonorsList } from '../utils/honorsData';
import HonorBadgeIcon from './HonorBadgeIcon';
import { computeStaffConsequenceStats } from './ConsequenceLoggedModal';

const BADGE_TIERS = [
  { name: 'Unranked', min: 0, color: '#94a3b8' },
  { name: 'Bronze', min: 10, color: '#d97706' },
  { name: 'Silver', min: 20, color: '#cbd5e1' },
  { name: 'Gold', min: 30, color: '#fbbf24' },
  { name: 'Platinum', min: 50, color: '#e2e8f0' }
];

export default function Performance() {
  const {
    currentUser,
    users = [],
    flightLogs = [],
    flights = [],
    reports = [],
    infractions = [],
    informalSanctions = [],
    tasks = [],
    activeUsers = [],
    quotaConfig
  } = useApp();

  const [selectedEmail, setSelectedEmail] = useState(currentUser.email);
  const [historyTab, setHistoryTab] = useState('registers'); // 'registers' | 'logs' | 'tasks'

  const targetUser = useMemo(() => {
    return users.find(u => u.email === selectedEmail) || currentUser;
  }, [selectedEmail, users, currentUser]);

  const targetNormEmail = (targetUser?.email || '').toLowerCase().trim();
  const targetSafeEmail = targetNormEmail.replace(/\./g, ',');

  const userFlightLogs = useMemo(
    () => (flightLogs || []).filter(log => (log.submitterEmail || '').toLowerCase().trim() === targetNormEmail),
    [flightLogs, targetNormEmail]
  );
  const approvedFlightLogs = useMemo(
    () => userFlightLogs.filter(log => log.status === 'Approved'),
    [userFlightLogs]
  );
  const userReports = useMemo(
    () => (reports || []).filter(r => (r.reporterEmail || '').toLowerCase().trim() === targetNormEmail),
    [reports, targetNormEmail]
  );
  const userInfractions = useMemo(
    () => (infractions || []).filter(inf => (inf.staffEmail || '').toLowerCase().trim() === targetNormEmail),
    [infractions, targetNormEmail]
  );
  const userTasks = useMemo(
    () => (tasks || []).filter(t => (t.assignedToEmail || '').toLowerCase().trim() === targetNormEmail),
    [tasks, targetNormEmail]
  );
  const completedTasksCount = useMemo(
    () => userTasks.filter(t => t.status === 'Completed').length,
    [userTasks]
  );

  const consequenceStats = useMemo(
    () => computeStaffConsequenceStats(targetUser?.email, infractions, informalSanctions),
    [targetUser?.email, infractions, informalSanctions]
  );

  // Verified Flight Attendance Registers
  const registerRecords = useMemo(() => {
    if (!targetUser?.email) return [];
    const list = [];
    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[targetSafeEmail] || f.attendanceRecord?.[targetNormEmail];
      if (mark && mark !== 'Pending') {
        list.push({
          flightId: f.id,
          flightCode: f.flightCode,
          date: f.date,
          time: f.time,
          location: f.location,
          status: mark,
          isSubmitted: Boolean(f.registerSubmitted)
        });
      }
    });
    (targetUser?.attendedFlights || []).forEach(af => {
      if (!list.some(r => r.flightId === af.flightId)) {
        list.push({
          flightId: af.flightId,
          flightCode: af.flightCode,
          date: af.date,
          time: af.time,
          location: af.location,
          status: af.status,
          isSubmitted: true
        });
      }
    });
    return list;
  }, [flights, targetUser, targetSafeEmail, targetNormEmail]);

  const attendanceRate = useMemo(() => {
    const decided = registerRecords.filter(r => ['Present', 'Late', 'Absent'].includes(r.status));
    if (decided.length === 0) return null;
    const attended = decided.filter(r => r.status === 'Present' || r.status === 'Late').length;
    return Math.round((attended / decided.length) * 100);
  }, [registerRecords]);

  // Total completed flights: approved logs + Present/Late on submitted registers
  const flightsCount = useMemo(() => {
    if (!targetUser?.email) return 0;
    const flightIds = new Set();
    approvedFlightLogs.forEach(log => flightIds.add(log.flightId || log.id));
    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[targetSafeEmail] || f.attendanceRecord?.[targetNormEmail];
      if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
        flightIds.add(f.id);
      }
    });
    return flightIds.size;
  }, [approvedFlightLogs, flights, targetUser?.email, targetSafeEmail, targetNormEmail]);

  // Current flight quota progress (target: 3)
  const currentQuota = useMemo(() => {
    if (!targetUser?.email) return 0;
    const resetTime = quotaConfig?.lastResetDate ? new Date(quotaConfig.lastResetDate).getTime() : 0;

    const countSet = new Set();
    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[targetSafeEmail] || f.attendanceRecord?.[targetNormEmail];
      if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
        const t = f.registerSubmittedAt
          ? new Date(f.registerSubmittedAt).getTime()
          : (f.date ? new Date(`${f.date}T${f.time || '00:00'}`).getTime() : 0);
        if (t >= resetTime) countSet.add(f.id);
      }
    });

    approvedFlightLogs.forEach(l => {
      const t = l.timestamp ? new Date(l.timestamp).getTime() : 0;
      if (t >= resetTime) countSet.add(l.flightId || l.id);
    });

    if (targetUser.quotaFlights !== undefined && resetTime > 0 && targetUser.lastQuotaReset === quotaConfig?.lastResetDate) {
      return Number(targetUser.quotaFlights);
    }
    return countSet.size;
  }, [flights, approvedFlightLogs, targetUser, quotaConfig, targetSafeEmail, targetNormEmail]);

  // Current Badge & Next Badge progression
  const badgeProgress = useMemo(() => {
    let current = BADGE_TIERS[0];
    let next = BADGE_TIERS[1];
    for (let i = BADGE_TIERS.length - 1; i >= 0; i--) {
      if (flightsCount >= BADGE_TIERS[i].min) {
        current = BADGE_TIERS[i];
        next = BADGE_TIERS[i + 1] || null;
        break;
      }
    }
    const pct = next
      ? Math.min(100, Math.round(((flightsCount - current.min) / (next.min - current.min)) * 100))
      : 100;
    const remaining = next ? Math.max(0, next.min - flightsCount) : 0;
    return { current, next, pct, remaining };
  }, [flightsCount]);

  const targetHonors = useMemo(() => getUserHonorsList(targetUser), [targetUser]);

  // Activity graph (last 7 days: logs + reports + completed tasks)
  const activityData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);

      const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

      const logsToday = userFlightLogs.filter(l => {
        if (!l.timestamp) return false;
        const t = new Date(l.timestamp).getTime();
        return t >= startOfDay && t < endOfDay;
      }).length;

      const reportsToday = userReports.filter(r => {
        if (!r.timestamp) return false;
        const t = new Date(r.timestamp).getTime();
        return t >= startOfDay && t < endOfDay;
      }).length;

      const tasksToday = userTasks.filter(tk => {
        if (!tk.completedAt) return false;
        const t = new Date(tk.completedAt).getTime();
        return t >= startOfDay && t < endOfDay;
      }).length;

      data.push({
        date: d.toLocaleDateString('en-US', { weekday: 'short' }),
        logs: logsToday,
        reports: reportsToday,
        tasks: tasksToday,
        count: logsToday + reportsToday + tasksToday
      });
    }
    return data;
  }, [userFlightLogs, userReports, userTasks]);
  const maxActivity = Math.max(...activityData.map(d => d.count), 1);

  const quotaPct = Math.min(100, Math.round((currentQuota / 3) * 100));

  return (
    <div style={styles.container}>
      {/* Hero Header */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.24) 0%, rgba(139, 92, 246, 0.14) 100%)',
            border: '1px solid rgba(236, 72, 153, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <TrendingUp size={23} color="#ec4899" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={styles.title}>Performance &amp; Standing</h2>
              {(targetUser.customRole || targetUser.requestedRank || targetUser.siteRole) && (
                <span className="alloc-meta-pill" style={{ padding: '2px 9px', fontSize: '0.74rem' }}>
                  {targetUser.customRole || targetUser.requestedRank || targetUser.siteRole}
                </span>
              )}
            </div>
            <p style={styles.subtitle}>
              Flight quota, attendance reliability, Honors progression, tasks, and activity for {targetUser.firstName} {targetUser.lastName || ''}.
            </p>
          </div>
        </div>

        {currentUser.isAdmin && (
          <select
            className="input-field"
            style={{ width: 'auto', minWidth: '230px', padding: '9px 12px' }}
            value={selectedEmail}
            onChange={(e) => setSelectedEmail(e.target.value)}
          >
            <option value={currentUser.email}>My Performance ({currentUser.firstName})</option>
            {activeUsers.filter(u => u.email !== currentUser.email).map(u => (
              <option key={u.email} value={u.email}>
                {u.firstName} {u.lastName} (@{u.robloxUsername})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* KPI Grid (6 metrics, responsive) */}
      <div className="perf-kpi-grid">
        <div className="portal-kpi-card" style={{ borderColor: currentQuota >= 3 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.35)' }}>
          <div style={{ ...styles.cardIcon, background: currentQuota >= 3 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(56, 189, 248, 0.14)' }}>
            <Target size={20} color={currentQuota >= 3 ? '#10b981' : '#38bdf8'} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={styles.cardLabel}>Flight Quota</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
              <strong style={{ ...styles.cardValue, color: currentQuota >= 3 ? '#10b981' : '#38bdf8' }}>
                {currentQuota} / 3
              </strong>
              <span style={{ fontSize: '0.72rem', fontWeight: '700', color: currentQuota >= 3 ? '#10b981' : 'var(--color-text-muted)' }}>
                {currentQuota >= 3 ? 'Complete' : `${quotaPct}%`}
              </span>
            </div>
            <div style={{ height: '4px', borderRadius: '999px', background: 'rgba(148,163,184,0.16)', marginTop: '6px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${quotaPct}%`, background: currentQuota >= 3 ? '#10b981' : '#38bdf8' }} />
            </div>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(16, 185, 129, 0.14)' }}>
            <Plane size={20} color="#10b981" />
          </div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Completed Flights</span>
            <strong style={styles.cardValue}>{flightsCount}</strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(59, 130, 246, 0.14)' }}>
            <CheckCircle size={20} color="#60a5fa" />
          </div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Attendance Rate</span>
            <strong style={styles.cardValue}>{attendanceRate !== null ? `${attendanceRate}%` : '—'}</strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(20, 184, 166, 0.14)' }}>
            <CheckSquare size={20} color="#14b8a6" />
          </div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Tasks Completed</span>
            <strong style={styles.cardValue}>{completedTasksCount} / {userTasks.length}</strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(99, 102, 241, 0.14)' }}>
            <FileText size={20} color="#818cf8" />
          </div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Logs / Reports</span>
            <strong style={styles.cardValue}>{userFlightLogs.length} / {userReports.length}</strong>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: consequenceStats.totalPoints > 0 ? 'rgba(239, 68, 68, 0.14)' : 'rgba(16, 185, 129, 0.14)' }}>
            <Shield size={20} color={consequenceStats.totalPoints > 0 ? '#ef4444' : '#10b981'} />
          </div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Consequence Points</span>
            <strong style={{ ...styles.cardValue, color: consequenceStats.totalPoints >= 20 ? '#ef4444' : (consequenceStats.totalPoints > 0 ? '#fbbf24' : '#10b981') }}>
              {consequenceStats.totalPoints} / 35
            </strong>
          </div>
        </div>
      </div>

      {/* Main 2-Column Row: Activity + Achievements */}
      <div style={styles.mainGrid}>
        <div className="glass-panel" style={styles.section}>
          <div style={styles.sectionHeaderRow}>
            <h4 style={styles.sectionTitle}><TrendingUp size={18} color="#818cf8" /> 7-Day Activity Breakdown</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>Logs, Reports &amp; Tasks</span>
          </div>
          <div style={styles.chartContainer}>
            {activityData.map((d, i) => (
              <div
                key={i}
                style={styles.barWrapper}
                title={`${d.date}: ${d.logs} logs, ${d.reports} reports, ${d.tasks} tasks`}
              >
                <span style={styles.barValue}>{d.count}</span>
                <div style={{
                  ...styles.bar,
                  height: `${Math.max(8, (d.count / maxActivity) * 100)}%`,
                  opacity: d.count === 0 ? 0.3 : 1
                }} />
                <span style={styles.barLabel}>{d.date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={styles.section}>
          <h4 style={styles.sectionTitle}><Trophy size={18} color="#fbbf24" /> Rank Progression &amp; Honors</h4>

          <div style={styles.badgeContainer}>
            <div style={styles.badgeItem}>
              <div style={{ ...styles.badgeCircle, border: `2px solid ${badgeProgress.current.color}`, color: badgeProgress.current.color }}>
                <Trophy size={26} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ color: 'var(--color-text-main)' }}>{badgeProgress.current.name} Tier</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{flightsCount} Flights</span>
                </div>
                <div style={{ height: '6px', borderRadius: '999px', background: 'rgba(148,163,184,0.16)', overflow: 'hidden', margin: '7px 0 4px 0' }}>
                  <div style={{
                    height: '100%',
                    width: `${badgeProgress.pct}%`,
                    background: `linear-gradient(90deg, ${badgeProgress.current.color}, #38bdf8)`
                  }} />
                </div>
                <span style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                  {badgeProgress.next
                    ? `${badgeProgress.remaining} more flight${badgeProgress.remaining === 1 ? '' : 's'} to ${badgeProgress.next.name} (${badgeProgress.next.min})`
                    : 'Maximum Flight Badge tier achieved!'}
                </span>
              </div>
            </div>

            <div style={styles.badgeItem}>
              <div style={{ ...styles.badgeCircle, border: '2px solid #10b981', color: '#10b981' }}>
                <Award size={26} />
              </div>
              <div style={styles.badgeInfo}>
                <strong>Luma Honors</strong>
                <span style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
                  {targetHonors.length} Honor Badge{targetHonors.length === 1 ? '' : 's'} Awarded
                </span>
              </div>
            </div>
          </div>

          {targetHonors.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {targetHonors.map(h => {
                const b = getBadgeById(h.badgeId);
                return b ? (
                  <div
                    key={b.id}
                    title={h.note || b.shortDesc}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 10px',
                      borderRadius: '999px',
                      background: 'rgba(148,163,184,0.1)',
                      border: '1px solid var(--color-border)',
                      fontSize: '0.78rem',
                      color: 'var(--color-text-main)'
                    }}
                  >
                    <HonorBadgeIcon badge={b} size={20} />
                    <span>{b.name}</span>
                  </div>
                ) : null;
              })}
            </div>
          )}

          <div style={styles.badgeLegend}>
            <div style={styles.legendGrid}>
              <span style={{ color: '#d97706' }}>Bronze: 10</span>
              <span style={{ color: '#94a3b8' }}>Silver: 20</span>
              <span style={{ color: '#fbbf24' }}>Gold: 30</span>
              <span style={{ color: 'var(--color-text-main)' }}>Platinum: 50+</span>
            </div>
          </div>
        </div>
      </div>

      {/* History Switcher Section */}
      <div className="glass-panel" style={styles.section}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--color-border)' }}>
          <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
            <Clock size={18} color="#38bdf8" /> Activity &amp; Records
          </h4>
          <div className="portal-tab-strip">
            <button type="button" onClick={() => setHistoryTab('registers')} className={`portal-tab-btn ${historyTab === 'registers' ? 'is-active' : ''}`}>
              Flight Registers ({registerRecords.length})
            </button>
            <button type="button" onClick={() => setHistoryTab('logs')} className={`portal-tab-btn ${historyTab === 'logs' ? 'is-active' : ''}`}>
              Flight Logs ({userFlightLogs.length})
            </button>
            <button type="button" onClick={() => setHistoryTab('tasks')} className={`portal-tab-btn ${historyTab === 'tasks' ? 'is-active' : ''}`}>
              Tasks ({userTasks.length})
            </button>
          </div>
        </div>

        {historyTab === 'registers' && (
          registerRecords.length === 0 ? (
            <div style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '24px' }}>
              No flight register attendances on record yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {registerRecords.map((item, idx) => (
                <div key={idx} style={{ padding: '14px', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.05)', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--color-text-main)', fontSize: '1rem' }}>{item.flightCode}</strong>
                    <span style={{
                      padding: '3px 8px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      background: item.status === 'Present' ? 'rgba(16, 185, 129, 0.16)' : item.status === 'Late' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                      color: item.status === 'Present' ? '#10b981' : item.status === 'Late' ? '#f59e0b' : '#ef4444',
                      border: `1px solid ${item.status === 'Present' ? 'rgba(16, 185, 129, 0.4)' : item.status === 'Late' ? 'rgba(245, 158, 11, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`
                    }}>
                      {item.status}
                    </span>
                  </div>
                  <div style={{ color: 'var(--color-text-muted)', fontSize: '0.84rem', marginTop: '6px' }}>
                    {item.location} &bull; {item.date} {item.time ? `at ${item.time}` : ''}
                  </div>
                  {item.isSubmitted && (
                    <div style={{ color: '#10b981', fontSize: '0.75rem', marginTop: '6px', fontWeight: '600' }}>
                      ✓ Verified on Register
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {historyTab === 'logs' && (
          userFlightLogs.length === 0 ? (
            <div style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '24px' }}>
              No flight logs submitted yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {userFlightLogs.map(log => (
                <div key={log.id} style={{ padding: '14px', borderRadius: '12px', background: 'rgba(148, 163, 184, 0.06)', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--color-text-main)' }}>{log.flightCode || 'Flight Log'}</strong>
                    <span className={`badge ${log.status === 'Approved' ? 'badge-approved' : log.status === 'Rejected' ? 'badge-danger' : 'badge-pending'}`}>
                      {log.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                    Passengers: {log.passengers || 0} &bull; {log.timestamp ? new Date(log.timestamp).toLocaleDateString() : ''}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {historyTab === 'tasks' && (
          userTasks.length === 0 ? (
            <div style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '24px' }}>
              No tasks assigned to {targetUser.firstName} yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {userTasks.map(tk => (
                <div key={tk.id} style={{ padding: '14px', borderRadius: '12px', background: 'rgba(148, 163, 184, 0.06)', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ color: 'var(--color-text-main)' }}>{tk.title}</strong>
                    <span className={`badge ${tk.status === 'Completed' ? 'badge-approved' : 'badge-pending'}`}>
                      {tk.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '5px' }}>
                    {tk.category || 'General'} &bull; Priority: {tk.priority || 'Normal'}
                    {tk.dueDate ? ` • Due ${tk.dueDate}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {userInfractions.length > 0 && (
          <div style={{ paddingTop: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: '#f87171' }}>
            <AlertTriangle size={15} />
            <span>{userInfractions.length} logged formal consequence{userInfractions.length === 1 ? '' : 's'} on staff record.</span>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  title: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0, letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: '3px 0 0 0' },
  cardIcon: { padding: '10px', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardInfo: { display: 'flex', flexDirection: 'column' },
  cardLabel: { fontSize: '0.78rem', color: 'var(--color-text-muted)' },
  cardValue: { fontSize: '1.28rem', fontWeight: '800', color: 'var(--color-text-main)' },
  mainGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' },
  section: { padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '16px', borderRadius: '16px' },
  sectionHeaderRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', paddingBottom: '12px', borderBottom: '1px solid var(--color-border)' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.04rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  chartContainer: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '190px', paddingTop: '12px', gap: '8px' },
  barWrapper: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: '38px', background: 'linear-gradient(180deg, #6366f1 0%, #38bdf8 100%)', borderRadius: '7px 7px 0 0', minHeight: '6px', transition: 'height 0.25s ease' },
  barLabel: { fontSize: '0.76rem', color: 'var(--color-text-muted)' },
  barValue: { fontSize: '0.76rem', fontWeight: '700', color: 'var(--color-text-main)' },
  badgeContainer: { display: 'flex', flexDirection: 'column', gap: '12px' },
  badgeItem: { display: 'flex', alignItems: 'center', gap: '14px', padding: '14px', background: 'rgba(148, 163, 184, 0.06)', borderRadius: '12px', border: '1px solid var(--color-border)' },
  badgeCircle: { width: '50px', height: '50px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(148, 163, 184, 0.08)', flexShrink: 0 },
  badgeInfo: { display: 'flex', flexDirection: 'column', gap: '2px', color: 'var(--color-text-main)' },
  badgeLegend: { padding: '12px 14px', background: 'rgba(99, 102, 241, 0.06)', border: '1px solid var(--color-border)', borderRadius: '10px' },
  legendGrid: { display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', fontSize: '0.8rem', fontWeight: '700' }
};
