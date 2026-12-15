import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileWarning,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  UserCog,
  UserX,
  X,
} from 'lucide-react';
import {
  REPORT_CATEGORIES,
  REPORT_CATEGORY_KEYS,
  REPORT_SEVERITIES,
  REPORT_STATUSES,
  canUserViewReport,
  getSafeExternalUrl,
  isPrivateReportCategory,
  isReportConfidential,
  isUserAdmin,
  resolveReportCategory,
} from '../utils/reportUtils';
import { renderTextWithLinks } from '../utils/linkUtils';
import { PhotoUploadField, PhotoAttachmentGallery } from './PhotoAttachmentField';

const CATEGORY_ICONS = {
  player: UserX,
  staff: UserCog,
  bug: Bug,
  other: FileWarning,
};

export default function Reports() {
  const {
    reports = [],
    users = [],
    submitReport,
    addReportComment,
    updateReportStatus,
    deleteReport,
    currentUser,
  } = useApp();

  const userIsAdmin = isUserAdmin(currentUser);
  const myEmail = String(currentUser?.email || '').toLowerCase().trim();

  // Feed filters
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'myReports' | 'needsReview'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [reportCategory, setReportCategory] = useState('player');
  const [selectedStaffEmail, setSelectedStaffEmail] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [type, setType] = useState(REPORT_CATEGORIES.player.types[0]);
  const [severity, setSeverity] = useState('Medium');
  const [affectedArea, setAffectedArea] = useState('');
  const [stepsToReproduce, setStepsToReproduce] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceLink, setEvidenceLink] = useState('');
  const [evidencePhotos, setEvidencePhotos] = useState([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [visibleToAllStaff, setVisibleToAllStaff] = useState(false);

  // Per-card UI state
  const [commentText, setCommentText] = useState({});
  const [expandedReports, setExpandedReports] = useState({});
  const [resolutionTarget, setResolutionTarget] = useState(null); // { id, status }
  const [resolutionNote, setResolutionNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const staffRoster = useMemo(() => {
    return (Array.isArray(users) ? users : [])
      .filter(u => u && u.email && u.approved && u.role !== 'passenger')
      .sort((a, b) => {
        const nameA = `${a.firstName || ''} ${a.lastName || ''}`.trim() || a.robloxUsername || a.email;
        const nameB = `${b.firstName || ''} ${b.lastName || ''}`.trim() || b.robloxUsername || b.email;
        return nameA.localeCompare(nameB);
      });
  }, [users]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4500);
  };

  const resetForm = (nextCategory = 'player') => {
    const cat = REPORT_CATEGORIES[nextCategory] ? nextCategory : 'player';
    setReportCategory(cat);
    setSelectedStaffEmail('');
    setTargetInput('');
    setType(REPORT_CATEGORIES[cat].types[0]);
    setSeverity('Medium');
    setAffectedArea('');
    setStepsToReproduce('');
    setDescription('');
    setEvidenceLink('');
    setEvidencePhotos([]);
    setVisibleToAllStaff(!isPrivateReportCategory(cat));
  };

  const handleOpenModal = (initialCategory = 'player') => {
    resetForm(initialCategory);
    setIsModalOpen(true);
  };

  const handleCategoryChange = (nextCategory) => {
    setReportCategory(nextCategory);
    setType(REPORT_CATEGORIES[nextCategory].types[0]);
    setSelectedStaffEmail('');
    setTargetInput('');
    setVisibleToAllStaff(!isPrivateReportCategory(nextCategory));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const isStaff = reportCategory === 'staff';
    const isManualStaff = isStaff && selectedStaffEmail === '__manual__';
    const selectedStaffObj = isStaff && selectedStaffEmail && !isManualStaff
      ? staffRoster.find(u => u.email.toLowerCase().trim() === selectedStaffEmail.toLowerCase().trim())
      : null;

    let finalTarget = targetInput.trim();
    if (isStaff && selectedStaffObj) {
      finalTarget = `${selectedStaffObj.firstName || ''} ${selectedStaffObj.lastName || ''}`.trim() || selectedStaffObj.robloxUsername || selectedStaffObj.email;
    }

    if (!finalTarget || !description.trim()) return;

    const reportId = submitReport({
      reportCategory,
      reportedPlayer: finalTarget,
      reportedStaffEmail: selectedStaffObj ? selectedStaffObj.email : null,
      reportedStaffUsername: selectedStaffObj ? (selectedStaffObj.robloxUsername || '') : null,
      reportedStaffRole: selectedStaffObj ? (selectedStaffObj.customRole || selectedStaffObj.siteRole || 'Staff') : null,
      type,
      severity,
      affectedArea: affectedArea.trim(),
      stepsToReproduce: reportCategory === 'bug' ? stepsToReproduce.trim() : '',
      description: description.trim(),
      evidenceLink: evidenceLink.trim(),
      evidencePhotos,
      visibleToAllStaff: isPrivateReportCategory(reportCategory) ? false : visibleToAllStaff,
    });

    if (!reportId) return;

    const catLabel = REPORT_CATEGORIES[reportCategory].label;
    setIsModalOpen(false);
    resetForm('player');
    showToast(
      isPrivateReportCategory(reportCategory)
        ? `${catLabel} report submitted privately. Only you and Administrators can view it.`
        : `${catLabel} report submitted successfully.`
    );
  };

  const handleAddComment = (reportId, e) => {
    e.preventDefault();
    const text = commentText[reportId];
    if (!text || !text.trim()) return;
    addReportComment(reportId, text);
    setCommentText(prev => ({ ...prev, [reportId]: '' }));
  };

  const handleConfirmResolution = (e) => {
    e.preventDefault();
    if (!resolutionTarget) return;
    updateReportStatus(resolutionTarget.id, resolutionTarget.status, resolutionNote);
    showToast(`Report marked as ${resolutionTarget.status}.`);
    setResolutionTarget(null);
    setResolutionNote('');
  };

  const toggleExpand = (reportId) => {
    setExpandedReports(prev => ({ ...prev, [reportId]: !prev[reportId] }));
  };

  const visibleReports = useMemo(() => {
    const safeList = Array.isArray(reports) ? reports : [];
    return safeList
      .filter(r => canUserViewReport(r, currentUser))
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [reports, currentUser]);

  const myReports = useMemo(
    () => visibleReports.filter(r => String(r.reporterEmail || '').toLowerCase().trim() === myEmail),
    [visibleReports, myEmail]
  );

  const needsReviewReports = useMemo(
    () => visibleReports.filter(r => r.status === 'Pending' || r.status === 'Under Review'),
    [visibleReports]
  );

  const tabBaseReports = useMemo(() => {
    if (activeTab === 'myReports') return myReports;
    if (activeTab === 'needsReview' && userIsAdmin) return needsReviewReports;
    return visibleReports;
  }, [activeTab, myReports, needsReviewReports, visibleReports, userIsAdmin]);

  const categoryCounts = useMemo(() => {
    const counts = { all: tabBaseReports.length, player: 0, staff: 0, bug: 0, other: 0 };
    tabBaseReports.forEach(r => {
      const cat = resolveReportCategory(r);
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [tabBaseReports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabBaseReports.filter(r => {
      const cat = resolveReportCategory(r);
      if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
      if (statusFilter !== 'all' && (r.status || 'Pending') !== statusFilter) return false;
      if (severityFilter !== 'all' && (r.severity || 'Medium') !== severityFilter) return false;
      if (q) {
        const haystack = [
          r.id,
          r.reportedPlayer,
          r.reportedStaffUsername,
          r.reportedStaffEmail,
          r.reporterName,
          r.type,
          r.affectedArea,
          r.description,
          REPORT_CATEGORIES[cat]?.label,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tabBaseReports, categoryFilter, statusFilter, severityFilter, searchQuery]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Actioned':
        return <span className="badge badge-approved">Actioned</span>;
      case 'Dismissed':
        return <span className="badge badge-denied">Dismissed</span>;
      case 'Under Review':
        return (
          <span
            className="badge badge-pending"
            style={{
              color: '#60a5fa',
              borderColor: 'rgba(59,130,246,0.35)',
              background: 'rgba(59,130,246,0.15)',
            }}
          >
            Under Review
          </span>
        );
      default:
        return <span className="badge badge-pending">Pending</span>;
    }
  };

  const getSeverityBadge = (sev) => {
    const meta = REPORT_SEVERITIES.find(s => s.value === sev) || REPORT_SEVERITIES[1];
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 9px',
          borderRadius: '999px',
          fontSize: '0.73rem',
          fontWeight: '700',
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: meta.color,
          background: meta.bg,
          border: `1px solid ${meta.border}`,
        }}
      >
        {meta.label}
      </span>
    );
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    return new Date(isoStr).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const activeCategoryCfg = REPORT_CATEGORIES[reportCategory];
  const isSelectedCategoryPrivate = isPrivateReportCategory(reportCategory);

  return (
    <div style={styles.container}>
      {/* Hero Header */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={styles.heroIcon}>
            <ShieldAlert size={22} color="#60a5fa" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>Reports Center</h3>
            <p style={styles.subtitle}>
              Report staff members, in-game players, bugs, or other incidents.
            </p>
          </div>
        </div>
        <button
          onClick={() => handleOpenModal('player')}
          className="btn-primary"
          style={styles.newReportBtn}
        >
          <Plus size={18} />
          Log New Report
        </button>
      </div>

      {/* Confidentiality / Scope Banner */}
      <div style={styles.privacyBanner}>
        <Lock size={17} style={{ flexShrink: 0, color: '#60a5fa' }} />
        <span>
          <strong>Confidentiality Protected:</strong> Staff Member and In-Game Player reports are strictly private and visible <strong>only to the reporter and Administrators</strong>.
        </span>
      </div>

      {/* Quick Category Launchers & Summary */}
      <div style={styles.quickActionGrid}>
        {REPORT_CATEGORY_KEYS.map((key) => {
          const cfg = REPORT_CATEGORIES[key];
          const Icon = CATEGORY_ICONS[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleOpenModal(key)}
              className="glass-panel interactive-card"
              style={styles.quickCard}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <div
                  style={{
                    ...styles.quickCardIcon,
                    background: cfg.badgeBg,
                    border: `1px solid ${cfg.badgeBorder}`,
                    color: cfg.accentColor,
                  }}
                >
                  <Icon size={18} />
                </div>
                {cfg.alwaysPrivate ? (
                  <span style={styles.miniPrivacyTag}>
                    <Lock size={11} /> Private
                  </span>
                ) : (
                  <span style={{ ...styles.miniPrivacyTag, color: '#94a3b8', borderColor: 'var(--color-border)', background: 'rgba(148,163,184,0.08)' }}>
                    <Eye size={11} /> Staff / Private
                  </span>
                )}
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={styles.quickCardTitle}>Report {cfg.shortLabel}</div>
                <div style={styles.quickCardDesc}>{cfg.description}</div>
              </div>
            </button>
          );
        })}
      </div>

      {toastMsg && (
        <div style={styles.successAlert}>
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Tabs + Search + Filter Controls */}
      <div className="glass-panel" style={styles.controlsCard}>
        <div style={styles.controlsTopRow}>
          <div style={styles.tabHeader}>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              style={{
                ...styles.tabBtn,
                ...(activeTab === 'all' ? styles.tabBtnActive : {}),
              }}
            >
              <AlertTriangle size={15} />
              {userIsAdmin ? 'All Reports' : 'Visible Feed'} ({visibleReports.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('myReports')}
              style={{
                ...styles.tabBtn,
                ...(activeTab === 'myReports' ? styles.tabBtnActive : {}),
              }}
            >
              <Shield size={15} />
              My Reports ({myReports.length})
            </button>
            {userIsAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('needsReview')}
                style={{
                  ...styles.tabBtn,
                  ...(activeTab === 'needsReview' ? styles.tabBtnActive : {}),
                }}
              >
                <Clock size={15} />
                Needs Review ({needsReviewReports.length})
              </button>
            )}
          </div>

          <div style={styles.filterInputs}>
            <div style={styles.searchWrap}>
              <Search size={15} style={styles.searchIcon} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search target, type, details..."
                className="input-field"
                style={{ paddingLeft: '34px', height: '38px', fontSize: '0.86rem' }}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
              style={styles.compactSelect}
            >
              <option value="all">All Statuses</option>
              {REPORT_STATUSES.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="input-field"
              style={styles.compactSelect}
            >
              <option value="all">All Severities</option>
              {REPORT_SEVERITIES.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div style={styles.categoryPillsRow}>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            style={{
              ...styles.catPill,
              ...(categoryFilter === 'all' ? styles.catPillActive : {}),
            }}
          >
            All Categories ({categoryCounts.all})
          </button>
          {REPORT_CATEGORY_KEYS.map((key) => {
            const cfg = REPORT_CATEGORIES[key];
            const Icon = CATEGORY_ICONS[key];
            const active = categoryFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                style={{
                  ...styles.catPill,
                  ...(active
                    ? {
                        background: cfg.badgeBg,
                        borderColor: cfg.badgeBorder,
                        color: cfg.accentColor,
                      }
                    : {}),
                }}
              >
                <Icon size={14} />
                {cfg.label} ({categoryCounts[key] || 0})
              </button>
            );
          })}
        </div>
      </div>

      {/* Reports Feed */}
      <div style={styles.feed}>
        {filteredReports.length === 0 ? (
          <div className="glass-panel" style={styles.emptyGrid}>
            <Shield size={44} style={{ margin: '0 auto 14px auto', display: 'block', opacity: 0.28 }} />
            <p style={styles.emptyText}>No matching reports found.</p>
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', display: 'block', marginTop: '6px' }}>
              Click &ldquo;Log New Report&rdquo; above to submit a staff, player, bug, or general report.
            </span>
          </div>
        ) : (
          filteredReports.map((report) => {
            const catKey = resolveReportCategory(report);
            const catCfg = REPORT_CATEGORIES[catKey];
            const CatIcon = CATEGORY_ICONS[catKey];
            const confidential = isReportConfidential(report);
            const safeEvidence = getSafeExternalUrl(report.evidenceLink);
            const commentsList = Array.isArray(report.comments)
              ? report.comments
              : (report.comments && typeof report.comments === 'object' ? Object.values(report.comments) : []);

            return (
              <div key={report.id} style={styles.reportCard} className="glass-panel">
                {/* Card Header */}
                <div style={styles.cardHeader}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0 }}>
                    <div
                      style={{
                        ...styles.avatar,
                        background: catCfg.badgeBg,
                        border: `1px solid ${catCfg.badgeBorder}`,
                        color: catCfg.accentColor,
                      }}
                    >
                      <CatIcon size={20} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            ...styles.categoryBadge,
                            color: catCfg.accentColor,
                            background: catCfg.badgeBg,
                            borderColor: catCfg.badgeBorder,
                          }}
                        >
                          {catCfg.label}
                        </span>
                        {getSeverityBadge(report.severity || 'Medium')}
                        {getStatusBadge(report.status || 'Pending')}
                        <span
                          style={{
                            ...styles.visibilityBadge,
                            color: confidential ? '#93c5fd' : '#34d399',
                            background: confidential ? 'rgba(59, 130, 246, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                            borderColor: confidential ? 'rgba(59, 130, 246, 0.28)' : 'rgba(16, 185, 129, 0.28)',
                          }}
                          title={confidential ? 'Visible only to reporter and administrators' : 'Visible to all staff'}
                        >
                          {confidential ? <Lock size={11} /> : <Eye size={11} />}
                          {confidential ? 'Private (Reporter & Admins)' : 'Shared with Staff'}
                        </span>
                      </div>
                      <div style={styles.cardMeta}>
                        <span>Submitted by <strong style={{ color: 'var(--color-text-main)' }}>{report.reporterName || 'Staff'}</strong></span>
                        <span>&bull;</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} />
                          {formatDate(report.timestamp)}
                        </span>
                        {report.id && (
                          <>
                            <span>&bull;</span>
                            <span style={{ fontFamily: 'monospace', fontSize: '0.74rem', opacity: 0.75 }}>{report.id}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Admin Controls */}
                  {userIsAdmin && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      {report.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => updateReportStatus(report.id, 'Under Review')}
                          className="btn-secondary"
                          style={{ padding: '6px 11px', fontSize: '0.8rem' }}
                        >
                          Review
                        </button>
                      )}
                      {(report.status === 'Pending' || report.status === 'Under Review') && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setResolutionTarget({ id: report.id, status: 'Actioned' });
                              setResolutionNote(report.resolutionNote || '');
                            }}
                            className="btn-primary"
                            style={{ padding: '6px 11px', fontSize: '0.8rem' }}
                          >
                            Action
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResolutionTarget({ id: report.id, status: 'Dismissed' });
                              setResolutionNote(report.resolutionNote || '');
                            }}
                            className="btn-danger"
                            style={{ padding: '6px 11px', fontSize: '0.8rem' }}
                          >
                            Dismiss
                          </button>
                        </>
                      )}
                      {(report.status === 'Actioned' || report.status === 'Dismissed') && (
                        <button
                          type="button"
                          onClick={() => updateReportStatus(report.id, 'Under Review')}
                          className="btn-secondary"
                          style={{ padding: '6px 11px', fontSize: '0.8rem' }}
                        >
                          Re-open
                        </button>
                      )}
                      {confirmDeleteId === report.id ? (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              deleteReport(report.id);
                              setConfirmDeleteId(null);
                              showToast('Report deleted.');
                            }}
                            className="btn-danger"
                            style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(report.id)}
                          title="Delete report"
                          style={styles.iconDeleteBtn}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div style={styles.cardBody}>
                  <div style={styles.reportDetailGrid}>
                    <div style={styles.detailBox}>
                      <span style={styles.detailLabel}>{catCfg.targetLabel}</span>
                      <strong style={{ color: 'var(--color-text-main)', fontSize: '1.02rem' }}>
                        {report.reportedPlayer || 'N/A'}
                      </strong>
                      {catKey === 'staff' && (report.reportedStaffUsername || report.reportedStaffRole) && (
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                          {report.reportedStaffUsername ? `@${report.reportedStaffUsername}` : ''}
                          {report.reportedStaffUsername && report.reportedStaffRole ? ' • ' : ''}
                          {report.reportedStaffRole || ''}
                        </span>
                      )}
                    </div>

                    <div style={styles.detailBox}>
                      <span style={styles.detailLabel}>Issue Type</span>
                      <span style={{ color: 'var(--color-text-main)', fontWeight: '600', fontSize: '0.92rem' }}>
                        {report.type || 'General'}
                      </span>
                    </div>

                    {report.affectedArea && (
                      <div style={styles.detailBox}>
                        <span style={styles.detailLabel}>
                          {catKey === 'bug' ? 'Affected System' : 'Location / Context'}
                        </span>
                        <span style={{ color: 'var(--color-text-main)', fontSize: '0.9rem' }}>
                          {report.affectedArea}
                        </span>
                      </div>
                    )}

                    {safeEvidence && (
                      <div style={styles.detailBox}>
                        <span style={styles.detailLabel}>Evidence / Link</span>
                        <a
                          href={safeEvidence}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={styles.evidenceLink}
                        >
                          Open Attachment <ExternalLink size={12} />
                        </a>
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: '14px' }}>
                    <span style={styles.detailLabel}>Description / Details</span>
                    <p style={styles.descriptionText}>
                      {renderTextWithLinks(report.description)}
                    </p>
                  </div>

                  {Array.isArray(report.evidencePhotos) && report.evidencePhotos.length > 0 && (
                    <div style={{ marginTop: '14px' }}>
                      <PhotoAttachmentGallery photos={report.evidencePhotos} title="Evidence Photos" />
                    </div>
                  )}

                  {report.stepsToReproduce && (
                    <div style={styles.stepsBox}>
                      <span style={styles.detailLabel}>Steps to Reproduce</span>
                      <p style={{ ...styles.descriptionText, marginTop: '4px', fontSize: '0.88rem' }}>
                        {renderTextWithLinks(report.stepsToReproduce)}
                      </p>
                    </div>
                  )}

                  {report.resolutionNote && (
                    <div style={styles.resolutionBox}>
                      <span style={{ ...styles.detailLabel, color: '#a5b4fc' }}>
                        Admin Resolution Note {report.reviewedByName ? `(${report.reviewedByName})` : ''}
                      </span>
                      <p style={{ ...styles.descriptionText, marginTop: '4px', fontSize: '0.88rem' }}>
                        {report.resolutionNote}
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer & Comments */}
                <div style={styles.cardFooter}>
                  <button
                    type="button"
                    onClick={() => toggleExpand(report.id)}
                    style={styles.commentsToggleBtn}
                  >
                    <MessageSquare size={16} />
                    {commentsList.length} {commentsList.length === 1 ? 'Comment' : 'Comments'}
                  </button>
                  {report.reviewedByName && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                      Reviewed by {report.reviewedByName}
                    </span>
                  )}
                </div>

                {expandedReports[report.id] && (
                  <div style={styles.commentsSection}>
                    <div style={styles.commentsList}>
                      {commentsList.length === 0 ? (
                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                          No comments yet.
                        </p>
                      ) : (
                        commentsList.map((c) => (
                          <div
                            key={c.id}
                            style={{
                              ...styles.comment,
                              ...(c.isAdmin ? styles.adminComment : {}),
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', gap: '8px' }}>
                              <strong style={{ color: c.isAdmin ? '#93c5fd' : 'var(--color-text-main)', fontSize: '0.84rem' }}>
                                {c.authorName} {c.isAdmin && '(Admin)'}
                              </strong>
                              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.74rem' }}>
                                {formatDate(c.timestamp)}
                              </span>
                            </div>
                            <div style={{ color: 'var(--color-text-main)', fontSize: '0.88rem', whiteSpace: 'pre-wrap' }}>
                              {renderTextWithLinks(c.text)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={(e) => handleAddComment(report.id, e)} style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                      <input
                        type="text"
                        placeholder="Add a comment or follow-up..."
                        value={commentText[report.id] || ''}
                        onChange={(e) => setCommentText({ ...commentText, [report.id]: e.target.value })}
                        className="input-field"
                        style={{ flex: 1, height: '40px' }}
                      />
                      <button type="submit" className="btn-primary" style={{ padding: '0 16px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Send size={15} />
                        Send
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Log New Report Modal */}
      {isModalOpen &&
        createPortal(
          <div
            style={styles.overlay}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsModalOpen(false);
            }}
          >
            <div className="glass-panel" style={styles.modal}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <div>
                  <h2 style={{ fontSize: '1.35rem', margin: 0, color: 'var(--color-text-main)' }}>Log New Report</h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
                    Choose what you are reporting and provide as much detail as possible.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px' }}
                >
                  <X size={22} />
                </button>
              </div>

              <form onSubmit={handleSubmit} style={styles.form}>
                {/* Category Selector */}
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Report Category *</label>
                  <div style={styles.categorySelectorGrid}>
                    {REPORT_CATEGORY_KEYS.map((key) => {
                      const cfg = REPORT_CATEGORIES[key];
                      const Icon = CATEGORY_ICONS[key];
                      const selected = reportCategory === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleCategoryChange(key)}
                          style={{
                            ...styles.catOptionBtn,
                            borderColor: selected ? cfg.accentColor : 'var(--color-border)',
                            background: selected ? cfg.badgeBg : 'rgba(148, 163, 184, 0.05)',
                            color: selected ? cfg.accentColor : 'var(--color-text-main)',
                          }}
                        >
                          <Icon size={17} />
                          <span style={{ fontWeight: '700', fontSize: '0.86rem' }}>{cfg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Target / Subject Input */}
                {reportCategory === 'staff' ? (
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>{activeCategoryCfg.targetLabel} *</label>
                    <select
                      required
                      value={selectedStaffEmail}
                      onChange={(e) => {
                        setSelectedStaffEmail(e.target.value);
                        if (e.target.value !== '__manual__') {
                          setTargetInput('');
                        }
                      }}
                      className="input-field"
                    >
                      <option value="">Select a staff member...</option>
                      {staffRoster
                        .filter(u => u.email.toLowerCase().trim() !== myEmail)
                        .map((u) => {
                          const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;
                          const roleText = u.customRole || u.siteRole || 'Staff';
                          const rbx = u.robloxUsername ? ` (@${u.robloxUsername})` : '';
                          return (
                            <option key={u.email} value={u.email}>
                              {fullName}{rbx} — {roleText}
                            </option>
                          );
                        })}
                      <option value="__manual__">Other / Enter name manually...</option>
                    </select>
                    {selectedStaffEmail === '__manual__' && (
                      <input
                        type="text"
                        required
                        value={targetInput}
                        onChange={(e) => setTargetInput(e.target.value)}
                        className="input-field"
                        placeholder="Enter staff member name or Roblox username"
                      />
                    )}
                  </div>
                ) : (
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>{activeCategoryCfg.targetLabel} *</label>
                    <input
                      type="text"
                      required
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      className="input-field"
                      placeholder={activeCategoryCfg.targetPlaceholder}
                    />
                  </div>
                )}

                {/* Issue Type & Context */}
                <div style={styles.row}>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Type *</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      className="input-field"
                    >
                      {activeCategoryCfg.types.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>{activeCategoryCfg.contextLabel}</label>
                    <input
                      type="text"
                      value={affectedArea}
                      onChange={(e) => setAffectedArea(e.target.value)}
                      className="input-field"
                      placeholder={activeCategoryCfg.contextPlaceholder}
                    />
                  </div>
                </div>

                {/* Severity Pills */}
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Severity *</label>
                  <div style={styles.severityGrid}>
                    {REPORT_SEVERITIES.map((sev) => {
                      const active = severity === sev.value;
                      return (
                        <button
                          key={sev.value}
                          type="button"
                          onClick={() => setSeverity(sev.value)}
                          style={{
                            ...styles.severityBtn,
                            borderColor: active ? sev.color : 'var(--color-border)',
                            background: active ? sev.bg : 'rgba(148, 163, 184, 0.05)',
                          }}
                        >
                          <span style={{ fontWeight: '700', fontSize: '0.86rem', color: active ? sev.color : 'var(--color-text-main)' }}>
                            {sev.label}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                            {sev.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Description */}
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Description / Details *</label>
                  <textarea
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="input-field"
                    rows={4}
                    style={{ resize: 'vertical' }}
                    placeholder={activeCategoryCfg.descriptionPlaceholder}
                  />
                </div>

                {/* Steps to reproduce (Bug reports only) */}
                {reportCategory === 'bug' && (
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Steps to Reproduce (Optional)</label>
                    <textarea
                      value={stepsToReproduce}
                      onChange={(e) => setStepsToReproduce(e.target.value)}
                      className="input-field"
                      rows={2}
                      style={{ resize: 'vertical' }}
                      placeholder="1. Go to... 2. Click... 3. Observe..."
                    />
                  </div>
                )}

                {/* Photo Upload (Device Files) */}
                <PhotoUploadField
                  photos={evidencePhotos}
                  onChange={setEvidencePhotos}
                  folder="report_evidence"
                  maxFiles={5}
                  label="Evidence Photos / Screenshots (Optional)"
                  onUploadingChange={setIsUploadingPhotos}
                />

                {/* Optional External Reference Link */}
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>External Video / Reference Link (Optional)</label>
                  <input
                    type="text"
                    value={evidenceLink}
                    onChange={(e) => setEvidenceLink(e.target.value)}
                    className="input-field"
                    placeholder="https://... (optional clip or doc link)"
                  />
                </div>

                {/* Visibility Enforcement */}
                {isSelectedCategoryPrivate ? (
                  <div style={styles.modalPrivacyBox}>
                    <Lock size={16} style={{ flexShrink: 0, color: '#60a5fa' }} />
                    <span>
                      <strong>Private Report:</strong> {activeCategoryCfg.label} reports are automatically locked so <strong>only you and Administrators</strong> can view them.
                    </span>
                  </div>
                ) : (
                  <label style={styles.visibilityCheckboxRow}>
                    <input
                      type="checkbox"
                      checked={visibleToAllStaff}
                      onChange={(e) => setVisibleToAllStaff(e.target.checked)}
                      style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                    />
                    <span style={{ fontSize: '0.86rem', color: 'var(--color-text-main)' }}>
                      Visible to All Staff <span style={{ color: 'var(--color-text-muted)' }}>(uncheck to restrict to you and Admins only)</span>
                    </span>
                  </label>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="btn-secondary"
                    style={{ padding: '11px 22px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploadingPhotos}
                    className="btn-primary"
                    style={{ padding: '11px 22px', display: 'inline-flex', alignItems: 'center', gap: '8px', opacity: isUploadingPhotos ? 0.65 : 1 }}
                  >
                    <Send size={15} />
                    {isUploadingPhotos ? 'Uploading Photos...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Admin Resolution Note Modal */}
      {resolutionTarget &&
        createPortal(
          <div
            style={styles.overlay}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setResolutionTarget(null);
                setResolutionNote('');
              }
            }}
          >
            <div className="glass-panel" style={{ ...styles.modal, maxWidth: '460px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-text-main)' }}>
                  Mark Report as {resolutionTarget.status}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setResolutionTarget(null);
                    setResolutionNote('');
                  }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleConfirmResolution} style={styles.form}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Resolution Note (Optional)</label>
                  <textarea
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    className="input-field"
                    rows={3}
                    placeholder="Add action taken or reason for dismissal (visible to the reporter)..."
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setResolutionTarget(null);
                      setResolutionNote('');
                    }}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={resolutionTarget.status === 'Dismissed' ? 'btn-danger' : 'btn-primary'}
                  >
                    Confirm {resolutionTarget.status}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '1040px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
  },
  heroIcon: {
    width: '44px',
    height: '44px',
    borderRadius: '12px',
    background: 'rgba(59, 130, 246, 0.16)',
    border: '1px solid rgba(59, 130, 246, 0.35)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerText: { display: 'flex', flexDirection: 'column', gap: '2px' },
  title: { fontSize: '1.28rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0 },
  subtitle: { fontSize: '0.88rem', color: 'var(--color-text-muted)', margin: 0 },
  newReportBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 18px',
    borderRadius: '10px',
    fontWeight: '600',
    whiteSpace: 'nowrap',
  },
  privacyBanner: {
    background: 'rgba(59, 130, 246, 0.1)',
    border: '1px solid rgba(59, 130, 246, 0.28)',
    padding: '12px 16px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    color: 'var(--color-text-main)',
    fontSize: '0.86rem',
  },
  quickActionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '12px',
  },
  quickCard: {
    padding: '14px 16px',
    borderRadius: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    cursor: 'pointer',
    border: '1px solid var(--color-border)',
    textAlign: 'left',
  },
  quickCardIcon: {
    width: '34px',
    height: '34px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPrivacyTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '0.7rem',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '999px',
    color: '#93c5fd',
    background: 'rgba(59, 130, 246, 0.12)',
    border: '1px solid rgba(59, 130, 246, 0.25)',
  },
  quickCardTitle: {
    fontSize: '0.94rem',
    fontWeight: '700',
    color: 'var(--color-text-main)',
  },
  quickCardDesc: {
    fontSize: '0.78rem',
    color: 'var(--color-text-muted)',
    marginTop: '2px',
    lineHeight: '1.35',
  },
  controlsCard: {
    padding: '14px 16px',
    borderRadius: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  controlsTopRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
  },
  tabHeader: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },
  tabBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    padding: '8px 14px',
    borderRadius: '10px',
    border: '1px solid var(--color-border)',
    background: 'rgba(148, 163, 184, 0.06)',
    color: 'var(--color-text-muted)',
    fontSize: '0.85rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.18s ease',
  },
  tabBtnActive: {
    background: 'rgba(99, 102, 241, 0.18)',
    borderColor: 'rgba(99, 102, 241, 0.45)',
    color: 'var(--color-text-main)',
  },
  filterInputs: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    alignItems: 'center',
    flex: '1 1 320px',
    justifyContent: 'flex-end',
  },
  searchWrap: {
    position: 'relative',
    flex: '1 1 180px',
    maxWidth: '260px',
  },
  searchIcon: {
    position: 'absolute',
    left: '11px',
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--color-text-muted)',
    pointerEvents: 'none',
  },
  compactSelect: {
    width: 'auto',
    minWidth: '130px',
    height: '38px',
    padding: '6px 12px',
    fontSize: '0.84rem',
  },
  categoryPillsRow: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    paddingTop: '10px',
    borderTop: '1px solid var(--color-border)',
  },
  catPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    borderRadius: '999px',
    border: '1px solid var(--color-border)',
    background: 'transparent',
    color: 'var(--color-text-muted)',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: 'pointer',
  },
  catPillActive: {
    background: 'rgba(99, 102, 241, 0.16)',
    borderColor: 'rgba(99, 102, 241, 0.45)',
    color: 'var(--color-text-main)',
  },
  feed: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  reportCard: {
    padding: '20px',
    borderRadius: '16px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    flexWrap: 'wrap',
    borderBottom: '1px solid var(--color-border)',
    paddingBottom: '14px',
    marginBottom: '14px',
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  categoryBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '3px 9px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '0.73rem',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  visibilityBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '3px 8px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '0.72rem',
    fontWeight: '600',
  },
  cardMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap',
    color: 'var(--color-text-muted)',
    fontSize: '0.8rem',
    marginTop: '6px',
  },
  iconDeleteBtn: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.25)',
    color: '#f87171',
    borderRadius: '8px',
    padding: '6px 8px',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    marginBottom: '14px',
  },
  reportDetailGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
    gap: '14px',
    background: 'rgba(148, 163, 184, 0.06)',
    border: '1px solid var(--color-border)',
    padding: '14px',
    borderRadius: '12px',
  },
  detailBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  detailLabel: {
    color: 'var(--color-text-muted)',
    fontSize: '0.72rem',
    textTransform: 'uppercase',
    fontWeight: '700',
    letterSpacing: '0.05em',
  },
  evidenceLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    color: '#38bdf8',
    fontSize: '0.88rem',
    fontWeight: '600',
    textDecoration: 'underline',
  },
  descriptionText: {
    color: 'var(--color-text-main)',
    lineHeight: '1.6',
    margin: '6px 0 0 0',
    whiteSpace: 'pre-wrap',
    fontSize: '0.93rem',
  },
  stepsBox: {
    marginTop: '12px',
    padding: '12px 14px',
    borderRadius: '10px',
    background: 'rgba(56, 189, 248, 0.07)',
    border: '1px solid rgba(56, 189, 248, 0.22)',
  },
  resolutionBox: {
    marginTop: '12px',
    padding: '12px 14px',
    borderRadius: '10px',
    background: 'rgba(99, 102, 241, 0.08)',
    border: '1px solid rgba(99, 102, 241, 0.28)',
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '12px',
    borderTop: '1px solid var(--color-border)',
  },
  commentsToggleBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--color-text-muted)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: '600',
    padding: '4px 0',
  },
  commentsSection: {
    marginTop: '12px',
    padding: '14px',
    background: 'rgba(148, 163, 184, 0.05)',
    borderRadius: '12px',
    border: '1px solid var(--color-border)',
  },
  commentsList: {
    maxHeight: '280px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  comment: {
    background: 'rgba(148, 163, 184, 0.07)',
    border: '1px solid var(--color-border)',
    padding: '10px 12px',
    borderRadius: '8px',
  },
  adminComment: {
    background: 'rgba(59, 130, 246, 0.08)',
    borderLeft: '3px solid #3b82f6',
  },
  successAlert: {
    background: 'rgba(16, 185, 129, 0.12)',
    border: '1px solid rgba(16, 185, 129, 0.35)',
    color: '#34d399',
    padding: '12px 16px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    fontWeight: '600',
    fontSize: '0.9rem',
  },
  emptyGrid: {
    textAlign: 'center',
    padding: '54px 20px',
    borderRadius: '16px',
  },
  emptyText: {
    color: 'var(--color-text-main)',
    margin: 0,
    fontSize: '1.05rem',
    fontWeight: '600',
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(2, 6, 23, 0.75)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '20px',
  },
  modal: {
    width: '100%',
    maxWidth: '640px',
    maxHeight: '90vh',
    overflowY: 'auto',
    padding: '26px',
    borderRadius: '20px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.55)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  categorySelectorGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
    gap: '8px',
  },
  catOptionBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '10px 12px',
    borderRadius: '10px',
    border: '1px solid',
    cursor: 'pointer',
    transition: 'all 0.16s ease',
  },
  severityGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
    gap: '8px',
  },
  severityBtn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '2px',
    padding: '9px 11px',
    borderRadius: '10px',
    border: '1px solid',
    cursor: 'pointer',
    transition: 'all 0.16s ease',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '14px',
  },
  inputWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    color: 'var(--color-text-muted)',
    fontSize: '0.78rem',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  modalPrivacyBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '11px 14px',
    borderRadius: '10px',
    background: 'rgba(59, 130, 246, 0.1)',
    border: '1px solid rgba(59, 130, 246, 0.28)',
    color: 'var(--color-text-main)',
    fontSize: '0.84rem',
  },
  visibilityCheckboxRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
    padding: '8px 2px',
  },
};
