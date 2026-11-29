import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { BarChart2, Activity, Users, Shield, Server, FileText } from 'lucide-react';

export default function Analytics() {
  const { activeUsers, onlineUsers, flightLogs, reports, flights } = useApp();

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

      data.push({ week: i === 0 ? 'This Wk' : `-${i}w`, count });
    }
    return data;
  }, [reports]);
  const maxReports = Math.max(...reportsPerWeekData.map(d => d.count), 1);

  const totalAllocations = useMemo(() => {
    const codes = new Set();
    flights.forEach(f => {
      if (f.flightCode) codes.add(f.flightCode);
    });
    flightLogs.forEach(l => {
      if (l.flightCode) codes.add(l.flightCode);
    });
    return Math.max(codes.size, flights.length);
  }, [flights, flightLogs]);

  const onlineCount = Object.keys(onlineUsers || {}).filter(k => onlineUsers[k]).length;

  return (
    <div style={styles.container}>
      <div className="portal-header">
        <div className="portal-header-left">
          <div className="portal-header-icon" style={{ background: 'rgba(139, 92, 246, 0.16)', border: '1px solid rgba(139, 92, 246, 0.35)', color: '#a78bfa' }}>
            <BarChart2 size={22} />
          </div>
          <div>
            <h3 className="portal-header-title">System Analytics</h3>
            <p className="portal-header-sub">Live server-wide metrics, staff presence, and operational activity.</p>
          </div>
        </div>
        <span className="badge badge-approved">{onlineCount} Online Now</span>
      </div>

      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8' }}><Users size={20} /></div>
          <div>
            <div style={styles.statValue}>{activeUsers.length}</div>
            <div style={styles.statLabel}>Total Active Staff</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(16, 185, 129, 0.16)', color: '#10b981' }}><Activity size={20} /></div>
          <div>
            <div style={styles.statValue}>{onlineCount}</div>
            <div style={styles.statLabel}>Currently Online</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(99, 102, 241, 0.16)', color: '#818cf8' }}><FileText size={20} /></div>
          <div>
            <div style={styles.statValue}>{flightLogs.length}</div>
            <div style={styles.statLabel}>Total Flight Logs</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.statIcon, background: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b' }}><Server size={20} /></div>
          <div>
            <div style={styles.statValue}>{totalAllocations}</div>
            <div style={styles.statLabel}>Total Allocations</div>
          </div>
        </div>
      </div>

      <div style={styles.chartsGrid}>
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <h4 style={styles.chartTitle}><BarChart2 size={18} color="#38bdf8" /> Logs Submitted (Last 7 Days)</h4>
            <span style={styles.chartBadge}>{logsPerDayData.reduce((s, d) => s + d.count, 0)} total</span>
          </div>
          <div style={styles.chartContainer}>
            {logsPerDayData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <span style={styles.barValue}>{d.count}</span>
                <div style={styles.barTrack}>
                  <div
                    style={{
                      ...styles.bar,
                      height: `${Math.max(6, (d.count / maxLogs) * 100)}%`,
                      background: 'linear-gradient(180deg, #38bdf8 0%, #3b82f6 100%)'
                    }}
                  />
                </div>
                <span style={styles.barLabel}>{d.date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <h4 style={styles.chartTitle}><Shield size={18} color="#f59e0b" /> Reports Handled (Last 4 Weeks)</h4>
            <span style={styles.chartBadge}>{reportsPerWeekData.reduce((s, d) => s + d.count, 0)} total</span>
          </div>
          <div style={styles.chartContainer}>
            {reportsPerWeekData.map((d, i) => (
              <div key={i} style={styles.barWrapper}>
                <span style={styles.barValue}>{d.count}</span>
                <div style={styles.barTrack}>
                  <div
                    style={{
                      ...styles.bar,
                      height: `${Math.max(6, (d.count / maxReports) * 100)}%`,
                      background: 'linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%)'
                    }}
                  />
                </div>
                <span style={styles.barLabel}>{d.week}</span>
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
  statIcon: { width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  statValue: { fontSize: '1.35rem', fontWeight: '800', color: 'var(--color-text-main)', lineHeight: 1.1 },
  statLabel: { fontSize: '0.76rem', color: 'var(--color-text-muted)', marginTop: '2px' },
  chartsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' },
  chartCard: { padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' },
  chartHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', paddingBottom: '12px', borderBottom: '1px solid var(--color-border)' },
  chartTitle: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.02rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  chartBadge: { fontSize: '0.75rem', fontWeight: '700', padding: '3px 9px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.12)', color: 'var(--color-text-muted)', border: '1px solid var(--color-border)' },
  chartContainer: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '190px', gap: '10px', paddingTop: '8px' },
  barWrapper: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1, height: '100%' },
  barTrack: { flex: 1, width: '100%', maxWidth: '40px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(148, 163, 184, 0.08)', borderRadius: '8px', padding: '3px' },
  bar: { width: '100%', borderRadius: '6px', transition: 'height 0.35s cubic-bezier(0.22, 1, 0.36, 1)' },
  barLabel: { fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  barValue: { fontSize: '0.78rem', fontWeight: '800', color: 'var(--color-text-main)' }
};
