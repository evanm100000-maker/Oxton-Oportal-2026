import { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  LifeBuoy, Plus, ShieldAlert, CheckCircle, Send, Search,
  Clock, AlertTriangle, UserCheck, ChevronDown, ChevronUp, X
} from 'lucide-react';
import { renderTextWithLinks } from '../utils/linkUtils';
import { PhotoUploadField, PhotoAttachmentGallery } from './PhotoAttachmentField';

const TICKET_CATEGORIES = [
  'General Help',
  'Account / Access',
  'Flight / Quota',
  'Sanction / Appeal',
  'Technical Issue',
  'Other'
];

const TICKET_FILTER_CATEGORIES = [
  ...TICKET_CATEGORIES,
  'Moderation Review',
  'Moderation Inquiry'
];

const TICKET_PRIORITIES = ['Normal', 'High', 'Urgent'];

function priorityBadgeStyle(priority) {
  if (priority === 'Urgent') return { color: '#f87171', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.4)' };
  if (priority === 'High') return { color: '#fbbf24', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.4)' };
  return { color: '#60a5fa', bg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.35)' };
}

export default function SupportTickets() {
  const {
    currentUser,
    tickets = [],
    createTicket,
    updateTicketStatus,
    claimTicket,
    escalateTicket,
    closeTicket,
    addTicketComment
  } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(TICKET_CATEGORIES[0]);
  const [priority, setPriority] = useState('Normal');
  const [description, setDescription] = useState('');
  const [ticketAttachments, setTicketAttachments] = useState([]);
  const [isUploadingTicketPhotos, setIsUploadingTicketPhotos] = useState(false);

  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Open' | 'Escalated' | 'Closed'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTicket, setExpandedTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [isUploadingReplyPhotos, setIsUploadingReplyPhotos] = useState(false);
  const commentsEndRef = useRef(null);

  const isModOrAdmin = Boolean(
    currentUser?.isAdmin ||
    currentUser?.siteRole === 'Admin' ||
    currentUser?.siteRole === 'Owner' ||
    currentUser?.siteRole === 'Moderator'
  );

  useEffect(() => {
    const scrollToBottom = () => {
      commentsEndRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    scrollToBottom();
    const timer = setTimeout(scrollToBottom, 100);
    return () => clearTimeout(timer);
  }, [expandedTicket, tickets]);

  const accessibleTickets = useMemo(() => {
    const safe = Array.isArray(tickets) ? tickets.filter(Boolean) : [];
    if (isModOrAdmin) return safe;
    const myEmail = (currentUser?.email || '').toLowerCase().trim();
    return safe.filter(t =>
      (t.authorEmail || '').toLowerCase().trim() === myEmail ||
      (t.targetStaffEmail || '').toLowerCase().trim() === myEmail
    );
  }, [tickets, isModOrAdmin, currentUser?.email]);

  const kpis = useMemo(() => {
    const open = accessibleTickets.filter(t => t.status === 'Open').length;
    const escalated = accessibleTickets.filter(t => t.status === 'Escalated').length;
    const claimed = accessibleTickets.filter(t => Boolean(t.claimedByEmail) && t.status !== 'Closed').length;
    const closed = accessibleTickets.filter(t => t.status === 'Closed').length;
    return { open, escalated, claimed, closed };
  }, [accessibleTickets]);

  const displayedTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleTickets
      .filter(t => {
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (categoryFilter !== 'All' && (t.category || 'General Help') !== categoryFilter) return false;
        if (!q) return true;
        const haystack = `${t.title || ''} ${t.description || ''} ${t.authorName || ''} ${t.category || ''} ${t.claimedByName || ''}`.toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  }, [accessibleTickets, statusFilter, categoryFilter, searchQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    const newId = createTicket({
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      attachments: ticketAttachments,
      authorType: currentUser?.role === 'passenger' ? 'Passenger' : (currentUser?.isAdmin ? 'Admin' : 'Staff')
    });
    setTitle('');
    setCategory(TICKET_CATEGORIES[0]);
    setPriority('Normal');
    setDescription('');
    setTicketAttachments([]);
    setShowForm(false);
    if (newId) setExpandedTicket(newId);
  };

  const handleReply = (e, ticketId) => {
    e.preventDefault();
    if (!replyText.trim() && replyAttachments.length === 0) return;
    addTicketComment(ticketId, replyText, replyAttachments);
    setReplyText('');
    setReplyAttachments([]);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Open': return '#3b82f6';
      case 'Escalated': return '#f59e0b';
      case 'Closed': return '#10b981';
      default: return '#94a3b8';
    }
  };

  return (
    <div style={styles.container}>
      {/* Hero Banner */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(244, 63, 94, 0.22) 0%, rgba(251, 113, 133, 0.12) 100%)',
            border: '1px solid rgba(244, 63, 94, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <LifeBuoy size={23} color="#f43f5e" />
          </div>
          <div>
            <h2 style={styles.title}>Support Tickets</h2>
            <p style={styles.subtitle}>
              {isModOrAdmin ? 'Claim, reply to, escalate, and resolve staff & passenger support tickets.' : 'Open a confidential ticket directly with administration.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          className={showForm ? 'btn-secondary' : 'btn-primary'}
          style={styles.newButton}
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          <span>{showForm ? 'Cancel' : 'New Ticket'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
            <Clock size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.open}</div>
            <div className="alloc-kpi-label">Open Tickets</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
            <AlertTriangle size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.escalated}</div>
            <div className="alloc-kpi-label">Escalated</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(99, 102, 241, 0.14)', color: '#a5b4fc' }}>
            <UserCheck size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.claimed}</div>
            <div className="alloc-kpi-label">Being Assisted</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
            <CheckCircle size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.closed}</div>
            <div className="alloc-kpi-label">Resolved / Closed</div>
          </div>
        </div>
      </div>

      <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.25)', padding: '11px 16px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px', color: '#60a5fa', fontSize: '0.86rem' }}>
        <ShieldAlert size={17} style={{ flexShrink: 0 }} />
        <span><strong>Confidential:</strong> Tickets are private between you and moderation/administration.</span>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="glass-panel slam-element" style={styles.form}>
          <h4 style={styles.formTitle}>Open Support Ticket</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Subject *</label>
              <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="Brief summary of your issue..." />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)} className="input-field">
                {TICKET_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value)} className="input-field">
                {TICKET_PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Details *</label>
            <textarea required value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" style={{ minHeight: '100px', resize: 'vertical' }} placeholder="Describe what happened or what you need help with..." />
          </div>
          <PhotoUploadField
            photos={ticketAttachments}
            onChange={setTicketAttachments}
            folder="ticket_attachments"
            maxFiles={5}
            label="Attach Photos / Screenshots (Optional)"
            onUploadingChange={setIsUploadingTicketPhotos}
          />
          <button type="submit" disabled={isUploadingTicketPhotos} className="btn-primary" style={{ ...styles.submitBtn, opacity: isUploadingTicketPhotos ? 0.65 : 1 }}>
            <Send size={15} /> {isUploadingTicketPhotos ? 'Uploading Photos...' : 'Submit Ticket'}
          </button>
        </form>
      )}

      {/* Filter & Search Toolbar */}
      <div className="alloc-toolbar glass-panel">
        <div className="alloc-filter-pills">
          {['All', 'Open', 'Escalated', 'Closed'].map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`alloc-filter-chip ${statusFilter === st ? 'is-active' : ''}`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="alloc-toolbar-right">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', minWidth: '150px', padding: '7px 11px', fontSize: '0.83rem' }}
          >
            <option value="All">All Categories</option>
            {TICKET_FILTER_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <div className="alloc-search-wrap">
            <Search size={15} color="var(--color-text-muted)" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search subject, details, author..."
              className="alloc-search-input"
            />
          </div>
        </div>
      </div>

      {/* Tickets List */}
      <div style={styles.ticketList}>
        {displayedTickets.length === 0 ? (
          <div className="portal-empty-state">
            <LifeBuoy size={42} style={{ opacity: 0.35 }} />
            <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>No support tickets match your filters</p>
            <span style={{ fontSize: '0.85rem' }}>Click New Ticket above if you need assistance from administration.</span>
          </div>
        ) : (
          displayedTickets.map(ticket => {
            const isExpanded = expandedTicket === ticket.id;
            const statusColor = getStatusColor(ticket.status);
            const pStyle = priorityBadgeStyle(ticket.priority || 'Normal');

            return (
              <div key={ticket.id} className="glass-panel" style={{ ...styles.ticketCard, ...(isExpanded ? styles.ticketCardExpanded : {}) }}>
                <div style={styles.ticketHeader} onClick={() => setExpandedTicket(isExpanded ? null : ticket.id)}>
                  <div style={styles.ticketTitleRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h4 style={styles.ticketTitle}>{ticket.title}</h4>
                      {ticket.category && (
                        <span className="alloc-meta-pill" style={{ padding: '2px 8px', fontSize: '0.72rem' }}>
                          {ticket.category}
                        </span>
                      )}
                      {ticket.priority && ticket.priority !== 'Normal' && (
                        <span className="alloc-meta-pill" style={{ background: pStyle.bg, color: pStyle.color, borderColor: pStyle.border, padding: '2px 8px', fontSize: '0.72rem' }}>
                          {ticket.priority}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {ticket.claimedByName && (
                        <span className="alloc-meta-pill" style={{ background: 'rgba(99, 102, 241, 0.14)', color: '#818cf8', borderColor: 'rgba(99, 102, 241, 0.3)', padding: '3px 9px', fontSize: '0.74rem' }}>
                          Assisting: {ticket.claimedByName}
                        </span>
                      )}
                      <span style={{ ...styles.statusBadge, borderColor: statusColor, color: statusColor }}>
                        {ticket.status}
                      </span>
                      {isExpanded ? <ChevronUp size={16} color="var(--color-text-muted)" /> : <ChevronDown size={16} color="var(--color-text-muted)" />}
                    </div>
                  </div>
                  <div style={styles.ticketMeta}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      Opened by <strong>{ticket.authorName}</strong>
                      <span className="alloc-meta-pill" style={{
                        padding: '1px 6px',
                        fontSize: '0.68rem',
                        background: ticket.authorType === 'Passenger' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(59, 130, 246, 0.16)',
                        color: ticket.authorType === 'Passenger' ? '#10b981' : '#60a5fa',
                        textTransform: 'uppercase'
                      }}>
                        {ticket.authorType || 'Staff'}
                      </span>
                      {ticket.targetStaffName && (
                        <span className="alloc-meta-pill" style={{
                          padding: '1px 7px',
                          fontSize: '0.68rem',
                          background: 'rgba(168, 85, 247, 0.14)',
                          color: '#c084fc',
                          borderColor: 'rgba(168, 85, 247, 0.35)'
                        }}>
                          Staff: {ticket.targetStaffName}
                        </span>
                      )}
                    </span>
                    <span>&bull; {new Date(ticket.timestamp).toLocaleString()}</span>
                    <span>&bull; {ticket.comments?.length || 0} replies</span>
                  </div>
                </div>

                {isExpanded && (
                  <div style={styles.ticketBody}>
                    <div style={styles.ticketDescription}>
                      <strong>Description:</strong>
                      <p style={{ whiteSpace: 'pre-wrap', marginTop: '6px', marginBottom: 0 }}>
                        {renderTextWithLinks(ticket.description)}
                      </p>
                      {Array.isArray(ticket.attachments) && ticket.attachments.length > 0 && (
                        <div style={{ marginTop: '10px' }}>
                          <PhotoAttachmentGallery photos={ticket.attachments} title="Attached Photos" />
                        </div>
                      )}
                    </div>

                    <div style={styles.commentsSection}>
                      <h5 style={styles.commentsTitle}>Replies ({ticket.comments?.length || 0})</h5>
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
                                    color: isSystemComment ? '#818cf8' : comment.isAdmin ? '#ef4444' : '#3b82f6'
                                  }}>
                                    {comment.authorName} {isSystemComment ? '(Automated)' : comment.isAdmin && '(Staff Team)'}
                                  </strong>
                                  <span>{new Date(comment.timestamp).toLocaleString()}</span>
                                </div>
                                {comment.text && <p style={styles.commentText}>{renderTextWithLinks(comment.text)}</p>}
                                {Array.isArray(comment.attachments) && comment.attachments.length > 0 && (
                                  <div style={{ marginTop: '4px' }}>
                                    <PhotoAttachmentGallery photos={comment.attachments} compact />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          <div ref={commentsEndRef} />
                        </div>
                      )}

                      {ticket.status !== 'Closed' && (
                        <form onSubmit={(e) => handleReply(e, ticket.id)} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                          <div style={{ display: 'flex', gap: '10px' }}>
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Type your reply..."
                              className="input-field"
                              style={{ flex: 1 }}
                            />
                            <button
                              type="submit"
                              disabled={isUploadingReplyPhotos || (!replyText.trim() && replyAttachments.length === 0)}
                              className="btn-primary"
                              style={{ ...styles.replyBtn, opacity: isUploadingReplyPhotos ? 0.65 : 1 }}
                            >
                              <Send size={15} />
                            </button>
                          </div>
                          <PhotoUploadField
                            photos={replyAttachments}
                            onChange={setReplyAttachments}
                            folder="ticket_attachments"
                            maxFiles={4}
                            label="Attach Photo"
                            compact
                            onUploadingChange={setIsUploadingReplyPhotos}
                          />
                        </form>
                      )}
                    </div>

                    {isModOrAdmin && (
                      <div style={styles.adminActions}>
                        <strong style={styles.actionLabel}>Admin Actions:</strong>
                        <div style={styles.actionButtons}>
                          {(!ticket.claimedByEmail || ticket.claimedByEmail !== currentUser.email) && ticket.status !== 'Closed' && (
                            <button type="button" onClick={() => claimTicket(ticket.id)} style={{ ...styles.actionBtn, color: '#818cf8', borderColor: '#818cf8' }}>Claim Ticket</button>
                          )}
                          {ticket.status !== 'Escalated' && (
                            <button type="button" onClick={() => escalateTicket(ticket.id)} style={{ ...styles.actionBtn, color: '#f59e0b', borderColor: '#f59e0b' }}>Escalate</button>
                          )}
                          {ticket.status !== 'Closed' && (
                            <button type="button" onClick={() => closeTicket(ticket.id)} style={{ ...styles.actionBtn, color: '#10b981', borderColor: '#10b981' }}>Close Ticket</button>
                          )}
                          {ticket.status === 'Closed' && (
                            <button type="button" onClick={() => updateTicketStatus(ticket.id, 'Open')} style={{ ...styles.actionBtn, color: '#3b82f6', borderColor: '#3b82f6' }}>Re-open</button>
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
  title: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0, letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: '3px 0 0 0' },
  newButton: { display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 16px', borderRadius: '10px', fontSize: '0.86rem', fontWeight: '600', cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '22px', borderRadius: '16px' },
  formTitle: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.82rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  submitBtn: { display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 20px', borderRadius: '10px', fontWeight: '600', cursor: 'pointer', alignSelf: 'flex-start' },
  ticketList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  ticketCard: { display: 'flex', flexDirection: 'column', borderRadius: '16px', transition: 'border-color 0.2s ease' },
  ticketCardExpanded: { borderColor: 'rgba(99, 102, 241, 0.45)' },
  ticketHeader: { padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '8px', cursor: 'pointer' },
  ticketTitleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  ticketTitle: { fontSize: '1.06rem', fontWeight: '700', margin: 0, color: 'var(--color-text-main)' },
  statusBadge: { padding: '3px 10px', borderRadius: '999px', border: '1px solid', fontSize: '0.73rem', fontWeight: '700', textTransform: 'uppercase' },
  ticketMeta: { color: 'var(--color-text-muted)', fontSize: '0.81rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' },
  ticketBody: { padding: '0 20px 20px 20px', display: 'flex', flexDirection: 'column', gap: '16px', cursor: 'default' },
  ticketDescription: { padding: '14px 16px', background: 'rgba(99, 102, 241, 0.06)', border: '1px solid var(--color-border)', borderRadius: '10px', fontSize: '0.9rem', color: 'var(--color-text-main)' },
  commentsSection: { display: 'flex', flexDirection: 'column', gap: '10px' },
  commentsTitle: { fontSize: '0.95rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  noComments: { color: 'var(--color-text-muted)', fontSize: '0.86rem', fontStyle: 'italic', margin: 0 },
  commentsList: { display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' },
  comment: { padding: '11px 14px', background: 'rgba(148,163,184,0.06)', border: '1px solid var(--color-border)', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '5px' },
  adminComment: { background: 'rgba(239, 68, 68, 0.08)', borderLeft: '3px solid #ef4444' },
  commentHeader: { display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--color-text-muted)', gap: '8px', flexWrap: 'wrap' },
  commentText: { fontSize: '0.9rem', color: 'var(--color-text-main)', margin: 0, whiteSpace: 'pre-wrap' },
  replyForm: { display: 'flex', gap: '10px', marginTop: '6px' },
  replyBtn: { padding: '0 16px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  adminActions: { marginTop: '4px', paddingTop: '14px', borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  actionLabel: { color: 'var(--color-text-muted)', fontSize: '0.84rem' },
  actionButtons: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  actionBtn: { padding: '6px 12px', background: 'transparent', border: '1px solid', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer' }
};
