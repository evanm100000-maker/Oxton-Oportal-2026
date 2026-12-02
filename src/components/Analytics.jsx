import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { BarChart2, Activity, Users, Shield, Server, FileText } from 'lucide-react';

export default function Analytics() {
  const { users, activeUsers, onlineUsers, flightLogs, reports, flights } = useApp();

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
      
      data.push({ week: `Week -${i}`, count });
    }
    return data;
  }, [reports]);
  const maxReports = Math.max(...reportsPerWeekData.map(d => d.count), 1);

  // Compute total historical allocations based on unique flight codes
  const totalAllocations = useMemo(() => {
    const codes = new Set();
    flights.forEach(f => {
      if (f.flightCode) codes.add(f.flightCode);
    });
    flightLogs.forEach(l => {
      if (l.flightCode) codes.add(l.flightCode);
    });
    return Math.max(codes.size, flights.length); // Ensure it's at least the current active count
  }, [flights, flightLogs]);

  return (
    <div style={styles.container}>
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'rgba(99, 102, 241, 0.16)',
            border: '1px solid rgba(99, 102, 241, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <BarChart2 size={22} color="#818cf8" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>Analytics</h3>
            <p style={styles.subtitle}>Staff activity, logs, and flight counts.</p>
          </div>
        </div>
      </div>

      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div style={{...styles.statIcon, background: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8'}}><Users size={22}/></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Active Staff</span>
            <strong style={styles.statValue}>{activeUsers.length}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{...styles.statIcon, background: 'rgba(16, 185, 129, 0.16)', color: '#10b981'}}><Activity size={22}/></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Online Now</span>
            <strong style={styles.statValue}>{Object.keys(onlineUsers).filter(k => onlineUsers[k]).length}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{...styles.statIcon, background: 'rgba(99, 102, 241, 0.16)', color: '#818cf8'}}><FileText size={22}/></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Flight Logs</span>
            <strong style={styles.statValue}>{flightLogs.length}</strong>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{...styles.statIcon, background: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b'}}><Server size={22}/></div>
          <div style={styles.statInfo}>
            <span style={styles.statLabel}>Total Flights</span>
            <strong style={styles.statValue}>{totalAllocations}</strong>
          </div>
        </div>
      </div>

      <div style={styles.chartsGrid}>
        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><BarChart2 size={18}/> Logs Submitted (Last 7 Days)</h4>
          <div style={styles.chartContainer}>
            {logsPerDayData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <div style={{...styles.bar, height: `${(d.count / maxLogs) * 100}%`, background: 'linear-gradient(180deg, #6366f1 0%, #38bdf8 100%)'}}></div>
                <span style={styles.barLabel}>{d.date}</span>
                <span style={styles.barValue}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={styles.chartCard}>
          <h4 style={styles.chartTitle}><Shield size={18}/> Reports Handled (Last 4 Weeks)</h4>
          <div style={styles.chartContainer}>
            {reportsPerWeekData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <div style={{...styles.bar, height: `${(d.count / maxReports) * 100}%`, background: 'linear-gradient(180deg, #f43f5e 0%, #fb7185 100%)'}}></div>
                <span style={styles.barLabel}>{d.week}</span>
                <span style={styles.barValue}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  headerText: { display: 'flex', flexDirection: 'column', gap: '2px' },
  title: { fontSize: '1.25rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0 },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: 0 },
  statIcon: { width: '42px', height: '42px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  statInfo: { display: 'flex', flexDirection: 'column' },
  statLabel: { fontSize: '0.8rem', color: 'var(--color-text-muted)' },
  statValue: { fontSize: '1.4rem', fontWeight: '800', color: 'var(--color-text-main)' },
  chartsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' },
  chartCard: { padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' },
  chartTitle: { margin: 0, fontSize: '1.05rem', fontWeight: '700', color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid var(--color-border)' },
  chartContainer: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: '190px', paddingTop: '16px', gap: '8px' },
  barWrapper: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: '38px', borderRadius: '6px 6px 0 0', minHeight: '6px', transition: 'height 0.25s ease' },
  barLabel: { fontSize: '0.78rem', color: 'var(--color-text-muted)' },
  barValue: { fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-text-main)' }
};
