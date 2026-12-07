import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Shield, CheckCircle, AlertTriangle, FileText, TrendingUp, Trophy, Plane, Award } from 'lucide-react';
import { getBadgeById, getUserHonorsList } from '../utils/honorsData';
import HonorBadgeIcon from './HonorBadgeIcon';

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
  
  // Total completed flights: approved flight logs + flights verified Present/Late on submitted registers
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

  // Current flight quota progress (target: 3)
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

  // Calculate badges
  let badge = 'Unranked';
  let badgeColor = '#9ca3af'; // gray
  if (flightsCount >= 50) { badge = 'Platinum'; badgeColor = '#e5e7eb'; }
  else if (flightsCount >= 30) { badge = 'Gold'; badgeColor = '#fbbf24'; }
  else if (flightsCount >= 20) { badge = 'Silver'; badgeColor = '#9ca3af'; }
  else if (flightsCount >= 10) { badge = 'Bronze'; badgeColor = '#b45309'; }

  const targetHonors = useMemo(() => getUserHonorsList(targetUser), [targetUser]);

  // Compute a simple activity graph (last 7 days of logs + reports)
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

  return (
    <div style={styles.container}>
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'rgba(236, 72, 153, 0.16)',
            border: '1px solid rgba(236, 72, 153, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <TrendingUp size={22} color="#ec4899" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>Performance</h3>
            <p style={styles.subtitle}>Flights, badges, and activity for {targetUser.firstName}.</p>
          </div>
        </div>
        {currentUser.isAdmin && (
          <select 
            className="input-field"
            style={{ width: 'auto', minWidth: '220px', padding: '9px 12px' }} 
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
          <div style={{ ...styles.cardIcon, background: currentQuota >= 3 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(56, 189, 248, 0.14)' }}><Plane size={22} color={currentQuota >= 3 ? "#10b981" : "#38bdf8"} /></div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Flight Quota</span>
            <strong style={{ ...styles.cardValue, color: currentQuota >= 3 ? '#10b981' : '#38bdf8' }}>{currentQuota} / 3 {currentQuota >= 3 ? '✓ Full' : 'Flights'}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(16, 185, 129, 0.14)' }}><CheckCircle size={22} color="#10b981" /></div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Completed Flights</span>
            <strong style={styles.cardValue}>{flightsCount}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(99, 102, 241, 0.14)' }}><FileText size={22} color="#818cf8" /></div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Logs Submitted</span>
            <strong style={styles.cardValue}>{userFlightLogs.length}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(245, 158, 11, 0.14)' }}><AlertTriangle size={22} color="#f59e0b" /></div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Reports Handled</span>
            <strong style={styles.cardValue}>{userReports.length}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.cardIcon, background: 'rgba(239, 68, 68, 0.14)' }}><Shield size={22} color="#ef4444" /></div>
          <div style={styles.cardInfo}>
            <span style={styles.cardLabel}>Infractions</span>
            <strong style={styles.cardValue}>{userInfractions.length}</strong>
          </div>
        </div>
      </div>

      <div style={styles.mainGrid}>
        <div className="glass-panel" style={styles.section}>
          <h4 style={styles.sectionTitle}><TrendingUp size={18} /> Activity Graph (Last 7 Days)</h4>
          <div style={styles.chartContainer}>
            {activityData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <div style={{ ...styles.bar, height: `${(d.count / maxActivity) * 100}%` }}></div>
                <span style={styles.barLabel}>{d.date}</span>
                <span style={styles.barValue}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={styles.section}>
          <h4 style={styles.sectionTitle}><Trophy size={18} /> Staff Achievements</h4>
          
          <div style={styles.badgeContainer}>
            <div style={styles.badgeItem}>
              <div style={{ ...styles.badgeCircle, border: `2px solid ${badgeColor}`, color: badgeColor }}>
                <Trophy size={32} />
              </div>
              <div style={styles.badgeInfo}>
                <strong>{badge} Badge</strong>
                <span>{flightsCount} Approved Flights</span>
              </div>
            </div>
            
            <div style={styles.badgeItem}>
              <div style={{ ...styles.badgeCircle, border: '2px solid #10b981', color: '#10b981' }}>
                <Award size={32} />
              </div>
              <div style={styles.badgeInfo}>
                <strong>Luma Honors</strong>
                <span>{targetHonors.length} Badge{targetHonors.length === 1 ? '' : 's'} Awarded</span>
              </div>
            </div>
          </div>

          {targetHonors.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
              {targetHonors.slice(0, 8).map(h => {
                const b = getBadgeById(h.badgeId);
                return b ? (
                  <div key={b.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: 'rgba(148,163,184,0.1)', border: '1px solid var(--color-border)', fontSize: '0.78rem' }}>
                    <HonorBadgeIcon badge={b} size={20} />
                    <span>{b.name}</span>
                  </div>
                ) : null;
              })}
            </div>
          )}

          <div style={styles.badgeLegend}>
            <p style={styles.legendTitle}>Flight Badges Requirements:</p>
            <div style={styles.legendGrid}>
              <span style={{color: '#b45309'}}>Bronze: 10</span>
              <span style={{color: '#9ca3af'}}>Silver: 20</span>
              <span style={{color: '#fbbf24'}}>Gold: 30</span>
              <span style={{color: '#e5e7eb'}}>Platinum: 50+</span>
            </div>
          </div>
        </div>
      </div>

      {/* Flight Attendance History Section */}
      <div className="glass-panel" style={styles.section}>
        <h4 style={styles.sectionTitle}><Plane size={18} /> Verified Flight Attendance Records ({(() => {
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
          return list.length;
        })()})</h4>
        
        {(() => {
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

          if (list.length === 0) {
            return (
              <div style={{ color: '#9ca3af', textAlign: 'center', padding: '24px' }}>
                No flight register attendances on record yet.
              </div>
            );
          }

          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {list.map((item, idx) => (
                <div key={idx} style={{ padding: '14px', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.05)', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--color-text-main)', fontSize: '1rem' }}>{item.flightCode}</strong>
                    <span style={{
                      padding: '3px 8px',
                      borderRadius: '6px',
                      fontSize: '0.76rem',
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
          );
        })()}
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  headerText: { display: 'flex', flexDirection: 'column', gap: '2px' },
  title: { fontSize: '1.25rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0 },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: 0 },
  cardIcon: { padding: '10px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardInfo: { display: 'flex', flexDirection: 'column' },
  cardLabel: { fontSize: '0.8rem', color: 'var(--color-text-muted)' },
  cardValue: { fontSize: '1.35rem', fontWeight: '800', color: 'var(--color-text-main)' },
  mainGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' },
  section: { padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem', fontWeight: '700', color: 'var(--color-text-main)', paddingBottom: '12px', borderBottom: '1px solid var(--color-border)', margin: 0 },
  chartContainer: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '190px', paddingTop: '16px', gap: '8px' },
  barWrapper: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: '38px', background: 'linear-gradient(180deg, #6366f1 0%, #38bdf8 100%)', borderRadius: '6px 6px 0 0', minHeight: '6px', transition: 'height 0.25s ease' },
  barLabel: { fontSize: '0.78rem', color: 'var(--color-text-muted)' },
  barValue: { fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-text-main)' },
  badgeContainer: { display: 'flex', flexDirection: 'column', gap: '14px' },
  badgeItem: { display: 'flex', alignItems: 'center', gap: '16px', padding: '14px', background: 'rgba(99, 102, 241, 0.05)', borderRadius: '12px', border: '1px solid var(--color-border)' },
  badgeCircle: { width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(13, 21, 41, 0.25)', flexShrink: 0 },
  badgeInfo: { display: 'flex', flexDirection: 'column', gap: '2px', color: 'var(--color-text-main)' },
  badgeLegend: { marginTop: '6px', padding: '14px', background: 'rgba(99, 102, 241, 0.05)', border: '1px solid var(--color-border)', borderRadius: '10px' },
  legendTitle: { fontSize: '0.84rem', fontWeight: '600', marginBottom: '8px', color: 'var(--color-text-main)' },
  legendGrid: { display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '0.82rem', fontWeight: '700' }
};
