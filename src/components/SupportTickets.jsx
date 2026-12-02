import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { LifeBuoy, Plus, MessageSquare, ShieldAlert, CheckCircle, Send } from 'lucide-react';

export default function SupportTickets() {
  const { currentUser, tickets, createTicket, updateTicketStatus, claimTicket, escalateTicket, closeTicket, addTicketComment } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expandedTicket, setExpandedTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const commentsEndRef = useRef(null);

  useEffect(() => {
    const scrollToBottom = () => {
      commentsEndRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    scrollToBottom();
    setTimeout(scrollToBottom, 100);
  }, [expandedTicket, tickets]);

  const myTickets = tickets.filter(t => t.authorEmail === currentUser?.email);
  const ticketsToDisplay = (currentUser?.isAdmin || currentUser?.siteRole === 'Moderator') ? tickets : myTickets;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    createTicket({ 
      title: title.trim(), 
      description: description.trim(),
      authorType: currentUser?.role === 'passenger' ? 'Passenger' : (currentUser?.isAdmin ? 'Admin' : 'Staff')
    });
    setTitle('');
    setDescription('');
    setShowForm(false);
  };

  const handleReply = (e, ticketId) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addTicketComment(ticketId, replyText);
    setReplyText('');
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'Open': return '#3b82f6';
      case 'Escalated': return '#f59e0b';
      case 'Closed': return '#10b981';
      default: return '#9ca3af';
    }
  };

  return (
    <div style={styles.container}>
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'rgba(244, 63, 94, 0.16)',
            border: '1px solid rgba(244, 63, 94, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <LifeBuoy size={22} color="#f43f5e" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>Support Tickets</h3>
            <p style={styles.subtitle}>{(currentUser?.isAdmin || currentUser?.siteRole === 'Moderator') ? 'View and reply to staff and passenger support tickets.' : 'Open a private ticket to message an admin.'}</p>
          </div>
        </div>
        <button className={showForm ? 'btn-secondary' : 'btn-primary'} style={styles.newButton} onClick={() => setShowForm(!showForm)}>
          <Plus size={17} /> {showForm ? 'Cancel' : 'New Ticket'}
        </button>
      </div>

      <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.25)', padding: '12px 16px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px', color: '#93c5fd', fontSize: '0.88rem' }}>
        <ShieldAlert size={18} style={{ flexShrink: 0 }} />
        <span><strong>Private:</strong> Only you and admins can see your tickets.</span>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="glass-panel slam-element" style={styles.form}>
          <h4 style={styles.formTitle}>New Support Ticket</h4>
          <div style={styles.formGroup}>
            <label style={styles.label}>Subject</label>
            <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="Brief summary of your issue..." />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Details</label>
            <textarea required value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" style={{ minHeight: '100px', resize: 'vertical' }} placeholder="Describe what happened or what you need help with..."></textarea>
          </div>
          <button type="submit" className="btn-primary" style={styles.submitBtn}>Submit Ticket</button>
        </form>
      )}

      <div style={styles.ticketList}>
        {ticketsToDisplay.length === 0 ? (
          <div className="portal-empty-state">
            <LifeBuoy size={42} style={{ opacity: 0.35 }} />
            <p style={{ margin: 0, fontWeight: '600', color: 'var(--color-text-main)' }}>No support tickets</p>
            <span style={{ fontSize: '0.85rem' }}>Click New Ticket above if you need help from an admin.</span>
          </div>
        ) : (
          [...ticketsToDisplay].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).map(ticket => {
            const isExpanded = expandedTicket === ticket.id;
            const statusColor = getStatusColor(ticket.status);

            return (
              <div key={ticket.id} className="glass-panel" style={{...styles.ticketCard, ...(isExpanded ? styles.ticketCardExpanded : {})}}>
                <div style={styles.ticketHeader} onClick={() => setExpandedTicket(isExpanded ? null : ticket.id)}>
                  <div style={styles.ticketTitleRow}>
                    <h4 style={styles.ticketTitle}>{ticket.title}</h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {ticket.claimedByName && (
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          background: 'rgba(99, 102, 241, 0.15)',
                          color: '#818cf8',
                          border: '1px solid rgba(99, 102, 241, 0.3)',
                          fontWeight: '600'
                        }}>
                          Assisting: {ticket.claimedByName}
                        </span>
                      )}
                      <span style={{...styles.statusBadge, borderColor: statusColor, color: statusColor}}>
                        {ticket.status}
                      </span>
                    </div>
                  </div>
                  <div style={styles.ticketMeta}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      Opened by {ticket.authorName}
                      <span style={{
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '0.7rem',
                        fontWeight: 'bold',
                        background: ticket.authorType === 'Passenger' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                        color: ticket.authorType === 'Passenger' ? '#34d399' : '#60a5fa',
                        textTransform: 'uppercase'
                      }}>
                        {ticket.authorType || 'Staff'}
                      </span>
                    </span>
                    <span> • {new Date(ticket.timestamp).toLocaleString()}</span>
                    <span> • {ticket.comments?.length || 0} replies</span>
                  </div>
                </div>

                {isExpanded && (
                  <div style={styles.ticketBody}>
                    <div style={styles.ticketDescription}>
                      <strong>Description:</strong>
                      <p style={{whiteSpace: 'pre-wrap', marginTop: '8px'}}>{ticket.description}</p>
                    </div>

                    <div style={styles.commentsSection}>
                      <h5 style={styles.commentsTitle}>Replies</h5>
                      {(ticket.comments || []).length === 0 ? (
                        <p style={styles.noComments}>No replies yet.</p>
                      ) : (
                        <div style={styles.commentsList}>
                          {(ticket.comments || []).map(comment => {
                            const isSystemComment = comment.isSystem || comment.authorEmail === 'system';
                            return (
                              <div 
                                key={comment.id} 
                                style={{
                                  ...styles.comment, 
                                  ...(isSystemComment ? {
                                    background: 'rgba(99, 102, 241, 0.12)',
                                    border: '1px solid rgba(99, 102, 241, 0.3)'
                                  } : comment.isAdmin ? styles.adminComment : {})
                                }}
                              >
                                <div style={styles.commentHeader}>
                                  <strong style={{
                                    color: isSystemComment ? '#a5b4fc' : comment.isAdmin ? '#f87171' : '#60a5fa'
                                  }}>
                                    {comment.authorName} {isSystemComment ? '(Automated)' : comment.isAdmin && '(Admin)'}
                                  </strong>
                                  <span>{new Date(comment.timestamp).toLocaleString()}</span>
                                </div>
                                <p style={styles.commentText}>{comment.text}</p>
                              </div>
                            );
                          })}
                          <div ref={commentsEndRef} />
                        </div>
                      )}

                      {ticket.status !== 'Closed' && (
                        <form onSubmit={(e) => handleReply(e, ticket.id)} style={styles.replyForm}>
                          <input 
                            type="text" 
                            value={replyText} 
                            onChange={(e) => setReplyText(e.target.value)} 
                            placeholder="Type your reply..." 
                            className="input-field"
                            style={{ flex: 1 }} 
                          />
                          <button type="submit" className="btn-primary" style={styles.replyBtn}><Send size={16} /></button>
                        </form>
                      )}
                    </div>

                    {(currentUser?.isAdmin || currentUser?.siteRole === 'Moderator') && (
                      <div style={styles.adminActions}>
                        <strong style={styles.actionLabel}>Admin Actions:</strong>
                        <div style={styles.actionButtons}>
                          {(!ticket.claimedByEmail || ticket.claimedByEmail !== currentUser.email) && ticket.status !== 'Closed' && (
                            <button onClick={() => claimTicket(ticket.id)} style={{...styles.actionBtn, color: '#818cf8', borderColor: '#818cf8'}}>Claim Ticket</button>
                          )}
                          {ticket.status !== 'Escalated' && (
                            <button onClick={() => escalateTicket(ticket.id)} style={{...styles.actionBtn, color: '#f59e0b', borderColor: '#f59e0b'}}>Escalate</button>
                          )}
                          {ticket.status !== 'Closed' && (
                            <button onClick={() => closeTicket(ticket.id)} style={{...styles.actionBtn, color: '#10b981', borderColor: '#10b981'}}>Close Ticket</button>
                          )}
                          {ticket.status === 'Closed' && (
                            <button onClick={() => updateTicketStatus(ticket.id, 'Open')} style={{...styles.actionBtn, color: '#3b82f6', borderColor: '#3b82f6'}}>Re-open</button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  headerText: { display: 'flex', flexDirection: 'column', gap: '2px' },
  title: { fontSize: '1.25rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0 },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: 0 },
  newButton: { display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: '600', cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' },
  formTitle: { fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { fontSize: '0.85rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  submitBtn: { padding: '11px 20px', borderRadius: '10px', fontWeight: '600', cursor: 'pointer', alignSelf: 'flex-start' },
  ticketList: { display: 'flex', flexDirection: 'column', gap: '14px' },
  ticketCard: { display: 'flex', flexDirection: 'column', cursor: 'pointer', transition: 'border-color 0.2s ease, background-color 0.2s ease' },
  ticketCardExpanded: { borderColor: 'rgba(99, 102, 241, 0.45)' },
  ticketHeader: { padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '8px' },
  ticketTitleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  ticketTitle: { fontSize: '1.08rem', fontWeight: '700', margin: 0, color: 'var(--color-text-main)' },
  statusBadge: { padding: '4px 10px', borderRadius: '20px', border: '1px solid', fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase' },
  ticketMeta: { color: 'var(--color-text-muted)', fontSize: '0.83rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' },
  ticketBody: { padding: '0 20px 20px 20px', display: 'flex', flexDirection: 'column', gap: '18px', cursor: 'default' },
  ticketDescription: { padding: '16px', background: 'rgba(99, 102, 241, 0.06)', border: '1px solid var(--color-border)', borderRadius: '10px', fontSize: '0.92rem', color: 'var(--color-text-main)' },
  commentsSection: { display: 'flex', flexDirection: 'column', gap: '12px' },
  commentsTitle: { fontSize: '0.98rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  noComments: { color: 'var(--color-text-muted)', fontSize: '0.88rem', fontStyle: 'italic' },
  commentsList: { display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' },
  comment: { padding: '12px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border)', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '6px' },
  adminComment: { background: 'rgba(239, 68, 68, 0.08)', borderLeft: '3px solid #ef4444' },
  commentHeader: { display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--color-text-muted)', gap: '8px', flexWrap: 'wrap' },
  commentText: { fontSize: '0.92rem', color: 'var(--color-text-main)', margin: 0, whiteSpace: 'pre-wrap' },
  replyForm: { display: 'flex', gap: '10px', marginTop: '8px' },
  replyBtn: { padding: '0 18px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  adminActions: { marginTop: '8px', paddingTop: '16px', borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' },
  actionLabel: { color: 'var(--color-text-muted)', fontSize: '0.86rem' },
  actionButtons: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  actionBtn: { padding: '6px 12px', background: 'transparent', border: '1px solid', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer' }
};
