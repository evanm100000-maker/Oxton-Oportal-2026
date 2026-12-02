import { useApp } from '../context/AppContext';
import { Calendar, Clock } from 'lucide-react';

export default function Events() {
  const { events } = useApp();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#10b981',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Calendar size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: 'var(--color-text-main)' }}>Upcoming Events</h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              {events?.length || 0} scheduled {events?.length === 1 ? 'event' : 'events'}
            </p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        {(!events || events.length === 0) ? (
          <div className="portal-empty-state" style={{ gridColumn: '1 / -1' }}>
            <Calendar size={42} style={{ opacity: 0.35 }} />
            <p style={{ margin: 0, fontWeight: '600', color: 'var(--color-text-main)' }}>No events scheduled</p>
            <span style={{ fontSize: '0.85rem' }}>Check back later for upcoming staff events.</span>
          </div>
        ) : (
          events.map((event) => (
            <div 
              key={event.id} 
              className="glass-panel interactive-card"
              style={{
                padding: '20px',
                borderRadius: '16px',
                border: '1px solid rgba(16, 185, 129, 0.32)'
              }}
            >
              <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                <div style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  padding: '10px 12px', background: 'rgba(16, 185, 129, 0.12)', borderRadius: '12px', minWidth: '66px',
                  border: '1px solid rgba(16, 185, 129, 0.25)'
                }}>
                  <div style={{ color: '#10b981', fontWeight: '800', fontSize: '1.45rem', lineHeight: '1' }}>{new Date(event.date).getDate()}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', marginTop: '4px', fontWeight: '700' }}>{new Date(event.date).toLocaleString('default', { month: 'short' })}</div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '1.12rem', fontWeight: '700', color: 'var(--color-text-main)' }}>{event.title}</div>
                  <div style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px', lineHeight: '1.5' }}>{event.description}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={14} color="#10b981" /> {new Date(event.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
