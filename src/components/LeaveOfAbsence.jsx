import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Calendar, Send, Clock, CheckCircle, XCircle, AlertCircle, History,
  Filter, Trash2, ShieldCheck
} from 'lucide-react';
import { isLoaActive, computeUserLoaStats } from '../utils/timeUtils';

const LOA_CATEGORIES = [
  'Personal',
  'Academic / Exams',
  'Medical',
  'Holiday / Travel',
  'Work / Schedule',
  'Other'
];

export default function LeaveOfAbsence() {
  const {
    loaRequests = [],
    submitLoaRequest,
    requestEndLoaEarly,
    cancelLoaRequest,
    currentUser
  } = useApp();

  const [activeTab, setActiveTab] = useState('request'); // 'request' | 'active' | 'history'
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'approved' | 'denied' | 'ended'
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('Personal');
  const [coverageNotes, setCoverageNotes] = useState('');
  const [reason, setReason] = useState('');

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    if (endDate < startDate) {
      setErrorMsg('End Date must be on or after Start Date.');
      return;
    }

    setErrorMsg('');
    submitLoaRequest({
      startDate,
      endDate,
      category,
      coverageNotes: coverageNotes.trim(),
      reason: reason.trim()
    });

    setStartDate('');
    setEndDate('');
    setCategory('Personal');
    setCoverageNotes('');
    setReason('');
    setSuccessMsg('Leave of Absence request submitted! Admins have been notified.');
    setActiveTab('active');
    setTimeout(() => setSuccessMsg(''), 5000);
  };

  const handleEndEarly = (loaId) => {
    const note = window.prompt('Please enter a note explaining why you want to end your LOA early (optional):');
    if (note === null) return;
    requestEndLoaEarly(loaId, note);
    setSuccessMsg('Early end request submitted to administrators.');
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleWithdraw = (loaId) => {
    if (!window.confirm('Withdraw this pending LOA request?')) return;
    if (cancelLoaRequest?.(loaId)) {
      setSuccessMsg('Pending LOA request withdrawn.');
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  const userRequests = useMemo(() => {
    if (!currentUser?.email) return [];
    const myEmail = currentUser.email.toLowerCase().trim();
    return (loaRequests || []).filter((req) => {
      if (!req) return false;
      const email = String(req.userEmail || req.email || '').toLowerCase().trim();
      return email === myEmail;
    });
  }, [loaRequests, currentUser]);

  const activeRequests = useMemo(() => {
    return userRequests.filter(req => {
      if (req.status === 'Pending') return true;
      return isLoaActive(req);
    });
  }, [userRequests]);

  const historyRequests = useMemo(() => {
    return userRequests.filter(req => {
      if (req.status === 'Denied' || req.status === 'Ended Early' || req.status === 'Completed') return true;
      if (req.status === 'Approved' && !isLoaActive(req)) return true;
      return false;
    });
  }, [userRequests]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return historyRequests;
    if (historyFilter === 'approved') return historyRequests.filter(r => r.status === 'Approved' || r.status === 'Completed');
    if (historyFilter === 'denied') return historyRequests.filter(r => r.status === 'Denied');
    if (historyFilter === 'ended') return historyRequests.filter(r => r.status === 'Ended Early');
    return historyRequests;
  }, [historyRequests, historyFilter]);

  const calculateDayCount = (start, end) => {
    if (!start || !end) return 0;
    const s = new Date(`${start}T00:00:00`);
    const e = new Date(`${end}T00:00:00`);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return 0;
    return Math.max(1, Math.round(Math.abs(e - s) / (1000 * 60 * 60 * 24)) + 1);
  };

  const kpis = useMemo(() => {
    const currentlyOnLoa = activeRequests.some(r => isLoaActive(r));
    const pendingCount = activeRequests.filter(r => String(r.status || '').toLowerCase().trim() === 'pending').length;
    const stats = computeUserLoaStats(loaRequests, currentUser?.email);
    return {
      currentlyOnLoa,
      pendingCount,
      approvedCount: stats.approvedCount,
      pastYearCount: stats.pastYearCount,
      totalDays: stats.totalDays,
      pastYearDays: stats.pastYearDays,
    };
  }, [activeRequests, loaRequests, currentUser?.email]);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const calculateDaysLabel = (start, end) => {
    const n = calculateDayCount(start, end);
    return n > 0 ? `${n} day${n === 1 ? '' : 's'}` : null;
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Approved':
        return <CheckCircle size={15} color="#10b981" />;
      case 'Denied':
        return <XCircle size={15} color="#ef4444" />;
      case 'Ended Early':
        return <AlertCircle size={15} color="#f59e0b" />;
      default:
        return <Clock size={15} color="#f59e0b" />;
    }
  };

  const getStatusBadge = (status, endDate) => {
    let label;
    let bg = 'rgba(245, 158, 11, 0.15)';
    let color = '#f59e0b';
    let border = 'rgba(245, 158, 11, 0.35)';

    if (status === 'Approved') {
      if (endDate && endDate < todayStr) {
        label = 'Completed';
        bg = 'rgba(16, 185, 129, 0.12)';
        color = '#10b981';
        border = 'rgba(16, 185, 129, 0.3)';
      } else {
        label = 'Approved (Active)';
        bg = 'rgba(16, 185, 129, 0.18)';
        color = '#10b981';
        border = 'rgba(16, 185, 129, 0.4)';
      }
    } else if (status === 'Denied') {
      label = 'Denied';
      bg = 'rgba(239, 68, 68, 0.15)';
      color = '#ef4444';
      border = 'rgba(239, 68, 68, 0.35)';
    } else if (status === 'Ended Early') {
      label = 'Ended Early';
    } else if (status === 'End Requested') {
      label = 'End Requested';
      bg = 'rgba(245, 158, 11, 0.2)';
      color = '#fbbf24';
      border = 'rgba(245, 158, 11, 0.4)';
    } else {
      label = 'Pending Review';
    }

    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: '0.76rem',
        fontWeight: '700',
        backgroundColor: bg,
        color,
        border: `1px solid ${border}`
      }}>
        {getStatusIcon(status)}
        {label}
      </span>
    );
  };

  return (
    <div style={styles.container}>
      {/* Hero Header */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(96, 165, 250, 0.24) 0%, rgba(99, 102, 241, 0.14) 100%)',
            border: '1px solid rgba(96, 165, 250, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Calendar size={23} color="#60a5fa" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0, letterSpacing: '-0.02em' }}>
              Leave of Absence (LOA)
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--color-text-muted)', margin: '3px 0 0 0' }}>
              Submit leave requests, track admin approvals, and manage active duty status.
            </p>
          </div>
        </div>

        <div className="portal-tab-strip">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`portal-tab-btn ${activeTab === 'request' ? 'is-active' : ''}`}
          >
            <Calendar size={14} /> Submit Request
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`portal-tab-btn ${activeTab === 'active' ? 'is-active' : ''}`}
          >
            <Clock size={14} /> Active &amp; Pending ({activeRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`portal-tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
          >
            <History size={14} /> History ({historyRequests.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: kpis.currentlyOnLoa ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)', color: kpis.currentlyOnLoa ? '#fbbf24' : '#10b981' }}>
            <ShieldCheck size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value" style={{ fontSize: '1.08rem' }}>
              {kpis.currentlyOnLoa ? 'On Active LOA' : 'Active Duty'}
            </div>
            <div className="alloc-kpi-label">Current Status</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
            <Clock size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.pendingCount}</div>
            <div className="alloc-kpi-label">Pending Review</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
            <CheckCircle size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.approvedCount}</div>
            <div className="alloc-kpi-label">Approved Leaves</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
              All-time &bull; {kpis.pastYearCount} in past year
            </div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' }}>
            <Calendar size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.totalDays}</div>
            <div className="alloc-kpi-label">Total Approved Days</div>
            <div style={{ fontSize: '0.74rem', color: '#a78bfa', fontWeight: 600, marginTop: '2px' }}>
              {kpis.pastYearDays} day{kpis.pastYearDays === 1 ? '' : 's'} in past year
            </div>
          </div>
        </div>
      </div>

      {successMsg && (
        <div style={styles.successAlert}>
          <CheckCircle size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div style={styles.errorAlert}>
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: SUBMIT LOA */}
      {activeTab === 'request' && (
        <form onSubmit={handleSubmit} style={styles.form} className="glass-panel">
          <div>
            <h3 style={styles.sectionTitle}>Request Leave of Absence</h3>
            <p style={styles.subtitle}>
              Submit dates when you will be away or unable to attend flights. Approved LOAs protect your quota and mark your status automatically.
            </p>
          </div>

          <div style={styles.row}>
            <div style={styles.inputWrapper}>
              <label style={styles.label}>Start Date <span style={{ color: '#ef4444' }}>*</span></label>
              <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
            </div>
            <div style={styles.inputWrapper}>
              <label style={styles.label}>End Date (Inclusive) <span style={{ color: '#ef4444' }}>*</span></label>
              <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
            </div>
            <div style={styles.inputWrapper}>
              <label style={styles.label}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
                {LOA_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {startDate && endDate && endDate >= startDate && (
            <div className="alloc-meta-pill" style={{ width: 'fit-content', color: '#60a5fa', borderColor: 'rgba(59, 130, 246, 0.35)', background: 'rgba(59, 130, 246, 0.12)' }}>
              Total Duration: <strong>{calculateDaysLabel(startDate, endDate)}</strong>
            </div>
          )}

          <div style={styles.inputWrapper}>
            <label style={styles.label}>Detailed Reason <span style={{ color: '#ef4444' }}>*</span></label>
            <textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain clearly why you are requesting leave (e.g. exams, medical, vacation, personal commitments)..."
              className="input-field"
              style={{ resize: 'vertical' }}
              rows={4}
            />
          </div>

          <div style={styles.inputWrapper}>
            <label style={styles.label}>Duty / Flight Handover Notes (Optional)</label>
            <input
              type="text"
              value={coverageNotes}
              onChange={(e) => setCoverageNotes(e.target.value)}
              placeholder="E.g. No upcoming assigned shifts, or handed tasks to..."
              className="input-field"
            />
          </div>

          <button type="submit" className="btn-primary" style={styles.submitBtn}>
            <Send size={16} />
            <span>Submit LOA Application</span>
          </button>
        </form>
      )}

      {/* TAB 2: ACTIVE & PENDING LOAS */}
      {activeTab === 'active' && (
        <div style={styles.historyContainer}>
          {activeRequests.length === 0 ? (
            <div className="portal-empty-state">
              <Calendar size={44} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>No active or pending LOA requests</p>
              <button
                type="button"
                onClick={() => setActiveTab('request')}
                className="btn-primary"
                style={{ padding: '8px 16px', fontSize: '0.85rem', marginTop: '6px' }}
              >
                Submit New LOA
              </button>
            </div>
          ) : (
            <div style={styles.requestsList}>
              {activeRequests.map((req) => {
                const days = calculateDaysLabel(req.startDate, req.endDate);
                const isApprovedActive = req.status === 'Approved';
                const isPending = req.status === 'Pending';

                return (
                  <div key={req.id} style={styles.requestCard} className="glass-panel">
                    <div style={styles.cardHeader}>
                      <div style={styles.dateRange}>
                        <span style={styles.dateBadge}>{formatDate(req.startDate)}</span>
                        <span style={styles.connector}>to</span>
                        <span style={styles.dateBadge}>{formatDate(req.endDate)}</span>
                        {days && <span style={styles.durationBadge}>{days}</span>}
                        {req.category && (
                          <span className="alloc-meta-pill" style={{ padding: '3px 8px', fontSize: '0.73rem' }}>
                            {req.category}
                          </span>
                        )}
                      </div>
                      {getStatusBadge(req.status, req.endDate)}
                    </div>

                    <div style={styles.reasonSection}>
                      <h4 style={styles.sectionLabel}>Your Reason:</h4>
                      <p style={styles.reasonText}>{req.reason}</p>
                    </div>

                    {req.coverageNotes && (
                      <div style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
                        <strong style={{ color: 'var(--color-text-main)' }}>Coverage Notes:</strong> {req.coverageNotes}
                      </div>
                    )}

                    {req.adminComment ? (
                      <div style={{
                        ...styles.adminCommentBox,
                        borderColor: req.status === 'Approved' ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)',
                        background: req.status === 'Approved' ? 'rgba(16,185,129,0.06)' : 'rgba(245,158,11,0.06)',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                          <h4 style={{
                            ...styles.sectionLabel,
                            color: req.status === 'Approved' ? '#10b981' : '#f59e0b'
                          }}>
                            Admin Decision Reason:
                          </h4>
                          {req.reviewedByName && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              Reviewed by: <strong style={{ color: 'var(--color-text-main)' }}>{req.reviewedByName}</strong>
                            </span>
                          )}
                        </div>
                        <p style={styles.commentText}>"{req.adminComment}"</p>
                      </div>
                    ) : (
                      isPending && (
                        <div style={styles.pendingNotice}>
                          <Clock size={15} color="#f59e0b" />
                          <span>This request is awaiting review by staff administration.</span>
                        </div>
                      )
                    )}

                    <div style={styles.cardFooter}>
                      <span>Submitted on: {formatDate(req.timestamp)}</span>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {isPending && cancelLoaRequest && (
                          <button
                            type="button"
                            onClick={() => handleWithdraw(req.id)}
                            className="btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem', borderColor: 'rgba(239,68,68,0.4)', color: '#ef4444', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                          >
                            <Trash2 size={13} /> Withdraw Request
                          </button>
                        )}
                        {isApprovedActive && (
                          <button
                            type="button"
                            onClick={() => handleEndEarly(req.id)}
                            className="btn-secondary"
                            style={{ padding: '6px 14px', fontSize: '0.8rem', borderColor: 'rgba(239,68,68,0.4)', color: '#ef4444' }}
                          >
                            Request to End Early
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LOA HISTORY */}
      {activeTab === 'history' && (
        <div style={styles.historyContainer}>
          <div className="alloc-toolbar glass-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              <Filter size={15} />
              <span>Filter:</span>
            </div>
            <div className="alloc-filter-pills">
              {[
                { id: 'all', label: `All Past (${historyRequests.length})` },
                { id: 'approved', label: `Completed (${historyRequests.filter(r => r.status === 'Approved' || r.status === 'Completed').length})` },
                { id: 'denied', label: `Denied (${historyRequests.filter(r => r.status === 'Denied').length})` },
                { id: 'ended', label: `Ended Early (${historyRequests.filter(r => r.status === 'Ended Early').length})` }
              ].map(btn => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setHistoryFilter(btn.id)}
                  className={`alloc-filter-chip ${historyFilter === btn.id ? 'is-active' : ''}`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="portal-empty-state">
              <History size={44} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>No past LOA records found for this filter</p>
            </div>
          ) : (
            <div style={styles.requestsList}>
              {filteredHistory.map((req) => {
                const days = calculateDaysLabel(req.startDate, req.endDate);
                const isDenied = req.status === 'Denied';
                const isEndedEarly = req.status === 'Ended Early';

                return (
                  <div key={req.id} style={{ ...styles.requestCard, opacity: 0.96 }} className="glass-panel">
                    <div style={styles.cardHeader}>
                      <div style={styles.dateRange}>
                        <span style={styles.dateBadge}>{formatDate(req.startDate)}</span>
                        <span style={styles.connector}>to</span>
                        <span style={styles.dateBadge}>{formatDate(req.endDate)}</span>
                        {days && <span style={styles.durationBadge}>{days}</span>}
                        {req.category && (
                          <span className="alloc-meta-pill" style={{ padding: '3px 8px', fontSize: '0.73rem' }}>
                            {req.category}
                          </span>
                        )}
                      </div>
                      {getStatusBadge(req.status, req.endDate)}
                    </div>

                    <div style={styles.reasonSection}>
                      <h4 style={styles.sectionLabel}>Your Stated Reason:</h4>
                      <p style={styles.reasonText}>{req.reason || 'None specified'}</p>
                    </div>

                    <div style={{
                      ...styles.adminCommentBox,
                      borderColor: isDenied
                        ? 'rgba(239,68,68,0.35)'
                        : (isEndedEarly ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.35)'),
                      background: isDenied
                        ? 'rgba(239,68,68,0.06)'
                        : (isEndedEarly ? 'rgba(245,158,11,0.06)' : 'rgba(16,185,129,0.06)'),
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <h4 style={{
                          ...styles.sectionLabel,
                          color: isDenied ? '#ef4444' : (isEndedEarly ? '#f59e0b' : '#10b981')
                        }}>
                          Admin Decision Reason:
                        </h4>
                        {req.reviewedByName && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                            Decided by: <strong style={{ color: 'var(--color-text-main)' }}>{req.reviewedByName}</strong>
                          </span>
                        )}
                      </div>
                      <p style={styles.commentText}>
                        "{req.adminComment || (isDenied ? 'Denied without note' : 'Approved')}"
                      </p>
                      {req.reviewedAt && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                          Decision Date: {formatDate(req.reviewedAt)}
                        </span>
                      )}
                    </div>

                    <div style={styles.cardFooter}>
                      <span>Submitted on: {formatDate(req.timestamp)}</span>
                      <span>ID: {req.id}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  form: { padding: '26px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '18px' },
  sectionTitle: { fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-text-main)', margin: '0 0 4px 0' },
  subtitle: { fontSize: '0.88rem', color: 'var(--color-text-muted)', margin: 0, lineHeight: '1.45' },
  row: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' },
  inputWrapper: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.83rem', fontWeight: '600', color: 'var(--color-text-muted)' },
  submitBtn: { padding: '11px 22px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', alignSelf: 'flex-start', fontWeight: '600' },
  successAlert: { display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '10px', padding: '12px 16px', fontSize: '0.9rem', color: '#10b981', fontWeight: '600' },
  errorAlert: { display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '10px', padding: '12px 16px', fontSize: '0.9rem', color: '#ef4444', fontWeight: '600' },
  historyContainer: { display: 'flex', flexDirection: 'column', gap: '16px' },
  requestsList: { display: 'flex', flexDirection: 'column', gap: '14px' },
  requestCard: { padding: '20px 22px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '13px' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-border)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' },
  dateRange: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
  dateBadge: { background: 'rgba(148,163,184,0.1)', border: '1px solid var(--color-border)', padding: '5px 10px', borderRadius: '8px', fontSize: '0.84rem', color: 'var(--color-text-main)', fontWeight: '600' },
  durationBadge: { background: 'rgba(59, 130, 246, 0.14)', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#60a5fa', padding: '4px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '700' },
  connector: { color: 'var(--color-text-muted)', fontSize: '0.84rem' },
  reasonSection: { display: 'flex', flexDirection: 'column', gap: '4px' },
  sectionLabel: { fontSize: '0.74rem', fontWeight: '700', color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 },
  reasonText: { fontSize: '0.92rem', color: 'var(--color-text-main)', lineHeight: '1.5', margin: 0 },
  adminCommentBox: { borderLeft: '4px solid transparent', padding: '11px 14px', borderRadius: '0 10px 10px 0', display: 'flex', flexDirection: 'column', gap: '5px' },
  commentText: { fontSize: '0.9rem', color: 'var(--color-text-main)', fontStyle: 'italic', margin: 0, lineHeight: '1.45' },
  pendingNotice: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: '#f59e0b', padding: '8px 12px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.24)' },
  cardFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--color-text-muted)', borderTop: '1px solid var(--color-border)', paddingTop: '11px', flexWrap: 'wrap', gap: '8px' },
};
