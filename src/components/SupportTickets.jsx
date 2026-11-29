import { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { LifeBuoy, Plus, ShieldAlert, Send, X } from 'lucide-react';

export default function SupportTickets() {
  const { currentUser, tickets, createTicket, updateTicketStatus, claimTicket, escalateTicket, closeTicket, addTicketComment } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState('All');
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

  const safeTickets = Array.isArray(tickets) ? tickets : [];
  const myTickets = safeTickets.filter(t => t.authorEmail === currentUser?.email);
  const baseTickets = (currentUser?.isAdmin || currentUser?.siteRole === 'Moderator') ? safeTickets : myTickets;
  const ticketsToDisplay = statusFilter === 'All' ? baseTickets : baseTickets.filter(t => t.status === statusFilter);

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
    switch (status) {
      case 'Open': return '#38bdf8';
      case 'Escalated': return '#f59e0b';
      case 'Closed': return '#10b981';
      default: return '#94a3b8';
    }
  };

  return (
    <div style={styles.container}>
      <div className="portal-header">
        <div className="portal-header-left">
          <div className="portal-header-icon" style={{ background: 'rgba(244, 63, 94, 0.16)', border: '1px solid rgba(244, 63, 94, 0.35)', color: '#fb7185' }}>
            <LifeBuoy size={22} />
          </div>
          <div>
            <h3 className="portal-header-title">Support Tickets</h3>
            <p className="portal-header-sub">
              {(currentUser?.isAdmin || currentUser?.siteRole === 'Moderator')
                ? 'Manage user and staff support requests and confidential inquiries.'
                : 'Open a private ticket for confidential support from administrators.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          className={showForm ? 'btn-secondary' : 'btn-primary'}
          style={{ padding: '10px 16px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          <span>{showForm ? 'Cancel' : 'New Ticket'}</span>
        </button>
      </div>

      <div className="portal-notice">
        <ShieldAlert size={18} style={{ flexShrink: 0 }} />
        <span><strong>Confidential:</strong> Tickets you create here are strictly private. Only you and Administrators can view your tickets.</span>
      </div>

      <div className="portal-tabs">
        {['All', 'Open', 'Escalated', 'Closed'].map(st => {
          const count = st === 'All' ? baseTickets.length : baseTickets.filter(t => t.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`portal-tab-btn ${statusFilter === st ? 'is-active' : ''}`}
            >
              <span>{st}</span>
              <span style={{ opacity: 0.75, fontSize: '0.76rem' }}>({count})</span>
            </button>
          );
        })}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="glass-panel" style={styles.form}>
          <h4 style={styles.formTitle}>Create Support Ticket</h4>
          <div style={styles.formGroup}>
            <label style={styles.label}>Issue Title *</label>
            <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="Brief summary of your issue..." />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Description *</label>
            <textarea required value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" style={{ minHeight: '110px', resize: 'vertical' }} placeholder="Provide as much detail as possible..." />
          </div>
          <button type="submit" className="btn-primary" style={styles.submitBtn}>
            <Send size={15} /> Submit Ticket
          </button>
        </form>
      )}

      <div style={styles.ticketList}>
        {ticketsToDisplay.length === 0 ? (
          <div className="portal-empty">
            <LifeBuoy size={44} color="var(--color-text-muted)" style={{ opacity: 0.4 }} />
            <p style={{ margin: 0, fontSize: '0.95rem' }}>No support tickets found{statusFilter !== 'All' ? ` under "${statusFilter}"` : ''}.</p>
          </div>
        ) : (
          [...ticketsToDisplay].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).map(ticket => {
            const isExpanded = expandedTicket === ticket.id;
            const statusColor = getStatusColor(ticket.status);

            return (
              <div
                key={ticket.id}
                className="glass-panel"
                style={{
                  ...styles.ticketCard,
                  borderLeft: `4px solid ${statusColor}`,
                  ...(isExpanded ? styles.ticketCardExpanded : {})
                }}
              >
                <div style={styles.ticketHeader} onClick={() => setExpandedTicket(isExpanded ? null : ticket.id)}>
                  <div style={styles.ticketTitleRow}>
                    <h4 style={styles.ticketTitle}>{ticket.title}</h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {ticket.claimedByName && (
                        <span style={styles.claimedPill}>
                          Assisting: {ticket.claimedByName}
                        </span>
                      )}
                      <span style={{ ...styles.statusBadge, borderColor: `${statusColor}55`, color: statusColor, background: `${statusColor}18` }}>
                        {ticket.status}
                      </span>
                    </div>
                  </div>
                  <div style={styles.ticketMeta}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      Opened by <strong>{ticket.authorName}</strong>
                      <span style={{
                        padding: '2px 7px',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        background: ticket.authorType === 'Passenger' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(99, 102, 241, 0.16)',
                        color: ticket.authorType === 'Passenger' ? '#34d399' : '#818cf8',
                        textTransform: 'uppercase'
                      }}>
                        {ticket.authorType || 'Staff'}
                      </span>
                    </span>
                    <span>• {new Date(ticket.timestamp).toLocaleString()}</span>
                    <span>• {ticket.comments?.length || 0} replies</span>
                  </div>
                </div>

                {isExpanded && (
                  <div style={styles.ticketBody}>
                    <div style={styles.ticketDescription}>
                      <strong style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-muted)' }}>Description</strong>
                      <p style={{ whiteSpace: 'pre-wrap', marginTop: '6px', marginBottom: 0 }}>{ticket.description}</p>
                    </div>

                    <div style={styles.commentsSection}>
                      <h5 style={styles.commentsTitle}>Replies ({(ticket.comments || []).length})</h5>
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
                                    color: isSystemComment ? '#818cf8' : comment.isAdmin ? '#f87171' : '#38bdf8'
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
                          <button type="submit" className="btn-primary" style={styles.replyBtn}>
                            <Send size={15} /> Send
                          </button>
                        </form>
                      )}
                    </div>

                    {(currentUser?.isAdmin || currentUser?.siteRole === 'Moderator') && (
                      <div style={styles.adminActions}>
                        <strong style={styles.actionLabel}>Admin Actions:</strong>
                        <div style={styles.actionButtons}>
                          {(!ticket.claimedByEmail || ticket.claimedByEmail !== currentUser.email) && ticket.status !== 'Closed' && (
                            <button type="button" onClick={() => claimTicket(ticket.id)} className="btn-secondary" style={{ ...styles.actionBtn, color: '#818cf8', borderColor: 'rgba(129, 140, 248, 0.45)' }}>Claim Ticket</button>
                          )}
                          {ticket.status !== 'Escalated' && (
                            <button type="button" onClick={() => escalateTicket(ticket.id)} className="btn-secondary" style={{ ...styles.actionBtn, color: '#f59e0b', borderColor: 'rgba(245, 158, 11, 0.45)' }}>Escalate</button>
                          )}
                          {ticket.status !== 'Closed' && (
                            <button type="button" onClick={() => closeTicket(ticket.id)} className="btn-secondary" style={{ ...styles.actionBtn, color: '#10b981', borderColor: 'rgba(16, 185, 129, 0.45)' }}>Close Ticket</button>
                          )}
                          {ticket.status === 'Closed' && (
                            <button type="button" onClick={() => updateTicketStatus(ticket.id, 'Open')} className="btn-secondary" style={{ ...styles.actionBtn, color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.45)' }}>Re-open</button>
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
  container: { display: 'flex', flexDirection: 'column', gap: '18px' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' },
  formTitle: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { fontSize: '0.85rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  submitBtn: { alignSelf: 'flex-start', padding: '10px 20px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' },
  ticketList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  ticketCard: { display: 'flex', flexDirection: 'column', cursor: 'pointer', transition: 'border-color 0.2s ease, background-color 0.2s ease' },
  ticketCardExpanded: { borderColor: 'rgba(99, 102, 241, 0.45)' },
  ticketHeader: { padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '8px' },
  ticketTitleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  ticketTitle: { fontSize: '1.05rem', fontWeight: '700', margin: 0, color: 'var(--color-text-main)' },
  claimedPill: { padding: '3px 9px', borderRadius: '999px', fontSize: '0.74rem', background: 'rgba(99, 102, 241, 0.16)', color: '#818cf8', border: '1px solid rgba(99, 102, 241, 0.35)', fontWeight: '600' },
  statusBadge: { padding: '3px 10px', borderRadius: '999px', border: '1px solid', fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase' },
  ticketMeta: { color: 'var(--color-text-muted)', fontSize: '0.82rem', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' },
  ticketBody: { padding: '0 20px 20px 20px', display: 'flex', flexDirection: 'column', gap: '16px', cursor: 'default', borderTop: '1px solid var(--color-border)', paddingTop: '16px' },
  ticketDescription: { padding: '14px 16px', background: 'rgba(148, 163, 184, 0.08)', border: '1px solid var(--color-border)', borderRadius: '10px', fontSize: '0.92rem', color: 'var(--color-text-main)' },
  commentsSection: { display: 'flex', flexDirection: 'column', gap: '12px' },
  commentsTitle: { fontSize: '0.95rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  noComments: { color: 'var(--color-text-muted)', fontSize: '0.88rem', fontStyle: 'italic', margin: 0 },
  commentsList: { display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' },
  comment: { padding: '12px 14px', background: 'rgba(148, 163, 184, 0.08)', border: '1px solid var(--color-border)', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '6px' },
  adminComment: { background: 'rgba(239, 68, 68, 0.1)', borderLeft: '3px solid #ef4444' },
  commentHeader: { display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--color-text-muted)', gap: '8px', flexWrap: 'wrap' },
  commentText: { fontSize: '0.92rem', color: 'var(--color-text-main)', margin: 0, whiteSpace: 'pre-wrap' },
  replyForm: { display: 'flex', gap: '10px', marginTop: '4px' },
  replyBtn: { padding: '0 18px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 },
  adminActions: { paddingTop: '14px', borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  actionLabel: { color: 'var(--color-text-muted)', fontSize: '0.84rem' },
  actionButtons: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  actionBtn: { padding: '6px 12px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '600' }
};
