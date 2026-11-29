import { useApp } from '../context/AppContext';
import { Calendar, Clock } from 'lucide-react';

export default function Meetings() {
  const { meetings } = useApp();
  const safeMeetings = Array.isArray(meetings) ? meetings : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="portal-header">
        <div className="portal-header-left">
          <div className="portal-header-icon" style={{ background: 'rgba(56, 189, 248, 0.16)', border: '1px solid rgba(56, 189, 248, 0.35)', color: '#38bdf8' }}>
            <Calendar size={22} />
          </div>
          <div>
            <h3 className="portal-header-title">Upcoming Meetings</h3>
            <p className="portal-header-sub">Scheduled staff briefings, department syncs, and reminders.</p>
          </div>
        </div>
        <span className="badge badge-admin">{safeMeetings.length} Scheduled</span>
      </div>

      {safeMeetings.length === 0 ? (
        <div className="portal-empty">
          <Calendar size={44} color="var(--color-text-muted)" style={{ opacity: 0.4 }} />
          <p style={{ margin: 0, fontSize: '0.95rem' }}>No meetings scheduled right now.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
          {safeMeetings.map((meeting) => {
            const meetingDate = new Date(meeting.date);
            return (
              <div
                key={meeting.id}
                className="glass-panel interactive-card"
                style={{
                  padding: '20px',
                  borderRadius: '16px',
                  borderLeft: '4px solid #38bdf8',
                  display: 'flex',
                  gap: '16px',
                  alignItems: 'flex-start'
                }}
              >
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px 12px',
                  background: 'rgba(56, 189, 248, 0.12)',
                  borderRadius: '12px',
                  minWidth: '64px',
                  border: '1px solid rgba(56, 189, 248, 0.28)',
                  flexShrink: 0
                }}>
                  <div style={{ color: '#38bdf8', fontWeight: '800', fontSize: '1.45rem', lineHeight: '1' }}>
                    {meetingDate.getDate()}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', marginTop: '4px', fontWeight: '700' }}>
                    {meetingDate.toLocaleString('default', { month: 'short' })}
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '1.12rem', fontWeight: '700', color: 'var(--color-text-main)' }}>{meeting.title}</div>
                  {meeting.description && (
                    <div style={{ color: 'var(--color-text-muted)', fontSize: '0.88rem', marginTop: '6px', lineHeight: '1.5' }}>
                      {meeting.description}
                    </div>
                  )}
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.1)', border: '1px solid var(--color-border)' }}>
                    <Clock size={13} color="#38bdf8" />
                    <span>{meetingDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
