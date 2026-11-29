import { useApp } from '../context/AppContext';
import { Calendar, Clock } from 'lucide-react';

export default function Events() {
  const { events } = useApp();
  const safeEvents = Array.isArray(events) ? events : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="portal-header">
        <div className="portal-header-left">
          <div className="portal-header-icon" style={{ background: 'rgba(16, 185, 129, 0.16)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#34d399' }}>
            <Calendar size={22} />
          </div>
          <div>
            <h3 className="portal-header-title">Upcoming Events</h3>
            <p className="portal-header-sub">Airline community events, special flights, and staff activities.</p>
          </div>
        </div>
        <span className="badge badge-approved">{safeEvents.length} Scheduled</span>
      </div>

      {safeEvents.length === 0 ? (
        <div className="portal-empty">
          <Calendar size={44} color="var(--color-text-muted)" style={{ opacity: 0.4 }} />
          <p style={{ margin: 0, fontSize: '0.95rem' }}>No events scheduled right now. Check back later!</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
          {safeEvents.map((event) => {
            const eventDate = new Date(event.date);
            return (
              <div
                key={event.id}
                className="glass-panel interactive-card"
                style={{
                  padding: '20px',
                  borderRadius: '16px',
                  borderLeft: '4px solid #10b981',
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
                  background: 'rgba(16, 185, 129, 0.12)',
                  borderRadius: '12px',
                  minWidth: '64px',
                  border: '1px solid rgba(16, 185, 129, 0.28)',
                  flexShrink: 0
                }}>
                  <div style={{ color: '#10b981', fontWeight: '800', fontSize: '1.45rem', lineHeight: '1' }}>
                    {eventDate.getDate()}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', marginTop: '4px', fontWeight: '700' }}>
                    {eventDate.toLocaleString('default', { month: 'short' })}
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '1.12rem', fontWeight: '700', color: 'var(--color-text-main)' }}>{event.title}</div>
                  {event.description && (
                    <div style={{ color: 'var(--color-text-muted)', fontSize: '0.88rem', marginTop: '6px', lineHeight: '1.5' }}>
                      {event.description}
                    </div>
                  )}
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.1)', border: '1px solid var(--color-border)' }}>
                    <Clock size={13} color="#10b981" />
                    <span>{eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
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
