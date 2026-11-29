import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { User, Shield, CheckCircle, AlertTriangle, FileText, TrendingUp, Trophy, Plane, Activity } from 'lucide-react';

export default function Performance() {
  const { currentUser, users, flightLogs, flights = [], reports, infractions, activeUsers, quotaConfig } = useApp();
  const [selectedEmail, setSelectedEmail] = useState(currentUser.email);

  const targetUser = useMemo(() => {
    return users.find(u => u.email === selectedEmail) || currentUser;
  }, [selectedEmail, users, currentUser]);

  const userFlightLogs = useMemo(() => flightLogs.filter(log => log.submitterEmail === targetUser.email), [flightLogs, targetUser]);
  const approvedFlightLogs = useMemo(() => userFlightLogs.filter(log => log.status === 'Approved'), [userFlightLogs]);
  const userReports = useMemo(() => reports.filter(r => r.reporterEmail === targetUser.email), [reports, targetUser]);
  const userInfractions = useMemo(() => infractions.filter(inf => inf.staffEmail === targetUser.email), [infractions, targetUser]);

  const flightsCount = useMemo(() => {
    if (!targetUser?.email) return 0;
    const safeEmail = targetUser.email.replace(/\./g, ',');
    const flightIds = new Set();

    (approvedFlightLogs || []).forEach(log => {
      flightIds.add(log.flightId || log.id);
    });

    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[safeEmail];
      if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
        flightIds.add(f.id);
      }
    });

    return flightIds.size;
  }, [approvedFlightLogs, flights, targetUser]);

  const currentQuota = useMemo(() => {
    if (!targetUser?.email) return 0;
    const safeEmail = targetUser.email.replace(/\./g, ',');
    const resetTime = quotaConfig?.lastResetDate ? new Date(quotaConfig.lastResetDate).getTime() : 0;

    const countSet = new Set();
    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[safeEmail];
      if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
        const t = f.registerSubmittedAt ? new Date(f.registerSubmittedAt).getTime() : (f.date ? new Date(`${f.date}T${f.time || '00:00'}`).getTime() : 0);
        if (t >= resetTime) countSet.add(f.id);
      }
    });

    (approvedFlightLogs || []).forEach(l => {
      const t = l.timestamp ? new Date(l.timestamp).getTime() : 0;
      if (t >= resetTime) countSet.add(l.flightId || l.id);
    });

    if (targetUser.quotaFlights !== undefined && resetTime > 0 && targetUser.lastQuotaReset === quotaConfig?.lastResetDate) {
      return Number(targetUser.quotaFlights);
    }
    return countSet.size;
  }, [flights, approvedFlightLogs, targetUser, quotaConfig]);

  let badge = 'Unranked';
  let badgeColor = '#94a3b8';
  if (flightsCount >= 50) { badge = 'Platinum'; badgeColor = '#e2e8f0'; }
  else if (flightsCount >= 30) { badge = 'Gold'; badgeColor = '#fbbf24'; }
  else if (flightsCount >= 20) { badge = 'Silver'; badgeColor = '#9ca3af'; }
  else if (flightsCount >= 10) { badge = 'Bronze'; badgeColor = '#d97706'; }

  const sotwWins = targetUser.sotwWins || 0;

  const activityData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);

      const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

      const logsToday = userFlightLogs.filter(l => {
        if (!l.timestamp) return false;
        const logTime = new Date(l.timestamp).getTime();
        return logTime >= startOfDay && logTime < endOfDay;
      }).length;

      const reportsToday = userReports.filter(r => {
        if (!r.timestamp) return false;
        const repTime = new Date(r.timestamp).getTime();
        return repTime >= startOfDay && repTime < endOfDay;
      }).length;

      data.push({ date: d.toLocaleDateString('en-US', { weekday: 'short' }), count: logsToday + reportsToday });
    }
    return data;
  }, [userFlightLogs, userReports]);
  const maxActivity = Math.max(...activityData.map(d => d.count), 1);

  const attendanceRecords = useMemo(() => {
    const safeEmail = targetUser?.email ? targetUser.email.replace(/\./g, ',') : '';
    const list = [];
    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[safeEmail];
      if (mark && mark !== 'Pending') {
        list.push({ flightId: f.id, flightCode: f.flightCode, date: f.date, time: f.time, location: f.location, status: mark, isSubmitted: f.registerSubmitted });
      }
    });
    (targetUser?.attendedFlights || []).forEach(af => {
      if (!list.some(r => r.flightId === af.flightId)) {
        list.push({ flightId: af.flightId, flightCode: af.flightCode, date: af.date, time: af.time, location: af.location, status: af.status, isSubmitted: true });
      }
    });
    return list;
  }, [flights, targetUser]);

  return (
    <div style={styles.container}>
      <div className="portal-header">
        <div className="portal-header-left">
          <div className="portal-header-icon" style={{ background: 'rgba(236, 72, 153, 0.16)', border: '1px solid rgba(236, 72, 153, 0.35)', color: '#f472b6' }}>
            <Activity size={22} />
          </div>
          <div>
            <h3 className="portal-header-title">Performance Dashboard</h3>
            <p className="portal-header-sub">
              Viewing stats for <strong>{targetUser.firstName} {targetUser.lastName || ''}</strong> (@{targetUser.robloxUsername})
            </p>
          </div>
        </div>
        {currentUser.isAdmin && (
          <select
            className="input-field"
            style={{ width: 'auto', minWidth: '240px', padding: '9px 14px' }}
            value={selectedEmail}
            onChange={(e) => setSelectedEmail(e.target.value)}
          >
            <option value={currentUser.email}>My Performance ({currentUser.firstName})</option>
            {activeUsers.filter(u => u.email !== currentUser.email).map(u => (
              <option key={u.email} value={u.email}>{u.firstName} {u.lastName} (@{u.robloxUsername})</option>
            ))}
          </select>
        )}
      </div>

      <div className="portal-kpi-grid">
        <div className="portal-kpi-card" style={{ borderColor: currentQuota >= 3 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.35)' }}>
          <div style={{ ...styles.cardIcon, background: currentQuota >= 3 ? 'rgba(16, 185, 129, 0.16)' : 'rgba(56, 189, 248, 0.16)', color: currentQuota >= 3 ? '#10b981' : '#38bdf8' }}>
            <Plane size={20} />
          </div>
          <div>
            <div style={{ ...styles.cardValue, color: currentQuota >= 3 ? '#10b981' : '#38bdf8' }}>
              {currentQuota} / 3 {currentQuota >= 3 ? '✓' : ''}
            </div>
            <div style={styles.cardLabel}>Flight Quota</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(16, 185, 129, 0.16)', color: '#10b981' }}><CheckCircle size={20} /></div>
          <div>
            <div style={styles.cardValue}>{flightsCount}</div>
            <div style={styles.cardLabel}>Completed Flights</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(99, 102, 241, 0.16)', color: '#818cf8' }}><FileText size={20} /></div>
          <div>
            <div style={styles.cardValue}>{userFlightLogs.length}</div>
            <div style={styles.cardLabel}>Logs Submitted</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b' }}><AlertTriangle size={20} /></div>
          <div>
            <div style={styles.cardValue}>{userReports.length}</div>
            <div style={styles.cardLabel}>Reports Handled</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(239, 68, 68, 0.16)', color: '#ef4444' }}><Shield size={20} /></div>
          <div>
            <div style={styles.cardValue}>{userInfractions.length}</div>
            <div style={styles.cardLabel}>Consequences</div>
          </div>
        </div>
      </div>

      <div style={styles.mainGrid}>
        <div className="glass-panel" style={styles.section}>
          <h4 style={styles.sectionTitle}><TrendingUp size={18} color="#38bdf8" /> Activity Graph (Last 7 Days)</h4>
          <div style={styles.chartContainer}>
            {activityData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <span style={styles.barValue}>{d.count}</span>
                <div style={styles.barTrack}>
                  <div
                    style={{
                      ...styles.bar,
                      height: `${Math.max(6, (d.count / maxActivity) * 100)}%`
                    }}
                  />
                </div>
                <span style={styles.barLabel}>{d.date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={styles.section}>
          <h4 style={styles.sectionTitle}><Trophy size={18} color="#f59e0b" /> Staff Achievements</h4>

          <div style={styles.badgeContainer}>
            <div style={styles.badgeItem}>
              <div style={{ ...styles.badgeCircle, border: `2px solid ${badgeColor}`, color: badgeColor }}>
                <Trophy size={28} />
              </div>
              <div style={styles.badgeInfo}>
                <strong style={{ color: 'var(--color-text-main)', fontSize: '1.05rem' }}>{badge} Badge</strong>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>{flightsCount} Approved Flights</span>
              </div>
            </div>

            <div style={styles.badgeItem}>
              <div style={{ ...styles.badgeCircle, border: '2px solid #818cf8', color: '#818cf8' }}>
                <User size={28} />
              </div>
              <div style={styles.badgeInfo}>
                <strong style={{ color: 'var(--color-text-main)', fontSize: '1.05rem' }}>Staff of the Week</strong>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>Won {sotwWins} {sotwWins === 1 ? 'time' : 'times'}</span>
              </div>
            </div>
          </div>

          <div style={styles.badgeLegend}>
            <p style={styles.legendTitle}>Flight Badge Milestones</p>
            <div style={styles.legendGrid}>
              <span style={{ color: '#d97706' }}>Bronze: 10</span>
              <span style={{ color: '#9ca3af' }}>Silver: 20</span>
              <span style={{ color: '#fbbf24' }}>Gold: 30</span>
              <span style={{ color: 'var(--color-text-main)' }}>Platinum: 50+</span>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel" style={styles.section}>
        <h4 style={styles.sectionTitle}><Plane size={18} color="#10b981" /> Verified Flight Attendance Records ({attendanceRecords.length})</h4>

        {attendanceRecords.length === 0 ? (
          <div className="portal-empty" style={{ padding: '32px 16px' }}>
            <Plane size={34} color="var(--color-text-muted)" style={{ opacity: 0.4 }} />
            <p style={{ margin: 0, fontSize: '0.9rem' }}>No flight register attendances on record yet.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
            {attendanceRecords.map((item, idx) => (
              <div key={idx} style={styles.attendanceCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ color: 'var(--color-text-main)', fontSize: '1rem' }}>{item.flightCode}</strong>
                  <span style={{
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '0.74rem',
                    fontWeight: '700',
                    background: item.status === 'Present' ? 'rgba(16, 185, 129, 0.16)' : item.status === 'Late' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                    color: item.status === 'Present' ? '#10b981' : item.status === 'Late' ? '#f59e0b' : '#ef4444',
                    border: `1px solid ${item.status === 'Present' ? 'rgba(16, 185, 129, 0.35)' : item.status === 'Late' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`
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
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  cardIcon: { width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardLabel: { fontSize: '0.76rem', color: 'var(--color-text-muted)', marginTop: '2px' },
  cardValue: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', lineHeight: 1.1 },
  mainGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' },
  section: { padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0, paddingBottom: '12px', borderBottom: '1px solid var(--color-border)' },
  chartContainer: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '190px', gap: '10px', paddingTop: '8px' },
  barWrapper: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1, height: '100%' },
  barTrack: { flex: 1, width: '100%', maxWidth: '38px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(148, 163, 184, 0.08)', borderRadius: '8px', padding: '3px' },
  bar: { width: '100%', background: 'linear-gradient(180deg, #38bdf8 0%, #6366f1 100%)', borderRadius: '6px', transition: 'height 0.35s cubic-bezier(0.22, 1, 0.36, 1)' },
  barLabel: { fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  barValue: { fontSize: '0.78rem', fontWeight: '800', color: 'var(--color-text-main)' },
  badgeContainer: { display: 'flex', flexDirection: 'column', gap: '12px' },
  badgeItem: { display: 'flex', alignItems: 'center', gap: '16px', padding: '14px 16px', background: 'rgba(148, 163, 184, 0.06)', borderRadius: '12px', border: '1px solid var(--color-border)' },
  badgeCircle: { width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(99, 102, 241, 0.08)', flexShrink: 0 },
  badgeInfo: { display: 'flex', flexDirection: 'column', gap: '3px' },
  badgeLegend: { marginTop: 'auto', padding: '14px 16px', background: 'rgba(148, 163, 184, 0.06)', borderRadius: '12px', border: '1px solid var(--color-border)' },
  legendTitle: { fontSize: '0.82rem', fontWeight: '700', marginBottom: '8px', color: 'var(--color-text-main)', textTransform: 'uppercase', letterSpacing: '0.04em' },
  legendGrid: { display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '0.84rem', fontWeight: '700' },
  attendanceCard: { padding: '14px 16px', borderRadius: '12px', background: 'rgba(148, 163, 184, 0.06)', border: '1px solid var(--color-border)' }
};
