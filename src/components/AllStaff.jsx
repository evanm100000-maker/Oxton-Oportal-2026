import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp, canTakeAction } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import {
  Users,
  User,
  ShieldAlert,
  Award,
  FileText,
  Send,
  X,
  Trash2,
  Plane,
  Phone,
  Flag,
  Eye,
  LogOut,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { isUserOnActiveLoa, cleanStaffName } from '../utils/timeUtils';
import { HONORS_CATALOG, getBadgeById, getUserHonorsList, getUserPendingHonorPacks } from '../utils/honorsData';
import HonorBadgeIcon from './HonorBadgeIcon';
import LogConsequenceModal from './LogConsequenceModal';
import ConsequenceLoggedModal, { computeStaffConsequenceStats } from './ConsequenceLoggedModal';

const REPORT_CATEGORIES = [
  'Behaviour / Conduct Breach',
  'Bullying / Harassment',
  'Confidentiality / Leaking',
  'Safeguarding Concern',
  'Abuse of Authority',
  'Attendance / Neglect of Duty',
  'E-Safety / Impersonation',
  'Other Staff Concern',
];

const STAFF_FILTER_CHIPS = [
  'All',
  'Online',
  'Admins',
  'Ground Crew',
  'Cabin Crew',
  'Flight Deck',
  'Safety & Security',
];

export default function AllStaff() {
  const {
    users = [],
    onlineUsers = {},
    busyUsers = {},
    flightLogs = [],
    flights = [],
    currentUser,
    staffNotes = [],
    addStaffNote,
    deleteStaffNote,
    awardHonorBadge,
    revokeHonorBadge,
    submitStaffReport,
    addInfraction,
    addInformalSanction,
    informalSanctions = [],
    infractions = [],
    loaRequests = [],
    reports = [],
    kickUserSession,
    logMissedFlight,
  } = useApp();
  const { initiateCall } = useCall();

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterChip, setFilterChip] = useState('All');
  const [feedbackToast, setFeedbackToast] = useState('');
  const [renderNow] = useState(() => Date.now());

  // Admin Manage Modal
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [manageTab, setManageTab] = useState('honors');
  const [noteType, setNoteType] = useState('Performance');
  const [noteText, setNoteText] = useState('');
  const [quickBadgeId, setQuickBadgeId] = useState(HONORS_CATALOG[0]?.id || 'awesome-attender');
  const [quickBadgeNote, setQuickBadgeNote] = useState('');

  // Public Profile Modal (available to all staff)
  const [profileViewUser, setProfileViewUser] = useState(null);

  // Staff Report Modal (available to all staff)
  const [reportTarget, setReportTarget] = useState(null);
  const [reportCategory, setReportCategory] = useState(REPORT_CATEGORIES[0]);
  const [reportSeverity, setReportSeverity] = useState('Medium');
  const [reportDesc, setReportDesc] = useState('');

  // Log Consequence Modal directly from All Staff
  const [consequenceTargetEmail, setConsequenceTargetEmail] = useState('');
  const [showConsequenceModal, setShowConsequenceModal] = useState(false);
  const [loggedSummaryData, setLoggedSummaryData] = useState(null);
  const [showLoggedSummaryModal, setShowLoggedSummaryModal] = useState(false);

  // Quick informal sanction inside Discipline tab
  const [informalReason, setInformalReason] = useState('');

  const notifyToast = (msg) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(''), 4000);
  };

  const displayUsers = useMemo(
    () => (users || []).filter(u => u?.approved && u?.role !== 'passenger'),
    [users]
  );

  const onlineCount = useMemo(
    () =>
      displayUsers.filter(u => {
        const safeEmail = (u.email || '').toLowerCase().trim().replace(/\./g, ',');
        return Boolean(onlineUsers?.[safeEmail] || onlineUsers?.[(u.email || '').toLowerCase().trim()]);
      }).length,
    [displayUsers, onlineUsers]
  );

  const totalHonorsAwarded = useMemo(
    () => displayUsers.reduce((sum, u) => sum + getUserHonorsList(u).length, 0),
    [displayUsers]
  );

  const getStaffTotalCompletedFlights = (email) => {
    if (!email) return 0;
    const normEmail = email.toLowerCase().trim();
    const safeEmail = normEmail.replace(/\./g, ',');
    const flightIds = new Set();

    (flightLogs || []).forEach(log => {
      if (log.status === 'Approved' && (log.submitterEmail || '').toLowerCase().trim() === normEmail) {
        flightIds.add(log.flightId || log.id);
      }
    });

    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[safeEmail] || f.attendanceRecord?.[normEmail];
      if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
        flightIds.add(f.id);
      }
    });

    return flightIds.size;
  };

  const calculateFlightBadge = (email) => {
    const flightsCount = getStaffTotalCompletedFlights(email);
    if (flightsCount >= 50) return { label: 'Platinum', color: '#e5e7eb' };
    if (flightsCount >= 30) return { label: 'Gold', color: '#fbbf24' };
    if (flightsCount >= 20) return { label: 'Silver', color: '#9ca3af' };
    if (flightsCount >= 10) return { label: 'Bronze', color: '#b45309' };
    return null;
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return displayUsers.filter(u => {
      const roleStr = `${u.customRole || ''} ${u.requestedRank || ''} ${u.department || ''} ${u.siteRole || ''}`.toLowerCase();
      const safeEmail = (u.email || '').toLowerCase().trim().replace(/\./g, ',');
      const isOnline = Boolean(onlineUsers?.[safeEmail] || onlineUsers?.[(u.email || '').toLowerCase().trim()]);

      if (filterChip === 'Online' && !isOnline) return false;
      if (filterChip === 'Admins' && !(u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner')) return false;
      if (filterChip === 'Ground Crew' && !roleStr.includes('ground')) return false;
      if (filterChip === 'Cabin Crew' && !roleStr.includes('cabin')) return false;
      if (filterChip === 'Flight Deck' && !(roleStr.includes('flight deck') || roleStr.includes('pilot'))) return false;
      if (filterChip === 'Safety & Security' && !(roleStr.includes('safety') || roleStr.includes('security'))) return false;

      if (!q) return true;
      return `${u.firstName} ${u.lastName || ''} ${u.robloxUsername || ''} ${roleStr}`.toLowerCase().includes(q);
    });
  }, [displayUsers, searchQuery, filterChip, onlineUsers]);

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!noteText.trim() || !selectedStaff) return;
    addStaffNote(selectedStaff.email, noteType, noteText);
    setNoteText('');
    notifyToast('Private staff note added.');
  };

  const handleSubmitStaffReport = (e) => {
    e.preventDefault();
    if (!reportTarget || !reportDesc.trim()) return;
    const ticketId = submitStaffReport(reportTarget, {
      category: reportCategory,
      severity: reportSeverity,
      description: reportDesc,
    });
    if (ticketId) {
      notifyToast(`Confidential report submitted against ${reportTarget.firstName}. Management has been notified.`);
      setReportTarget(null);
      setReportDesc('');
      setReportSeverity('Medium');
    }
  };

  const handleConsequenceSubmit = (payload) => {
    const newStats = computeStaffConsequenceStats(payload.staffEmail, infractions, informalSanctions, payload.type);
    if (payload.type === 'Informal Sanction') {
      const ok = addInformalSanction({
        staffEmail: payload.staffEmail,
        reason: payload.rawMessage || payload.mainMessage,
      });
      if (!ok) return false;
    } else {
      const ok = addInfraction({
        staffEmail: payload.staffEmail,
        type: payload.type,
        category: payload.category,
        mainMessage: payload.mainMessage,
        confidentialMessage: payload.confidentialMessage,
        detentionLocation: payload.detentionLocation,
        detentionDate: payload.detentionDate,
        detentionTime: payload.detentionTime,
        suspensionDurationHours: payload.suspensionDurationHours,
        suspensionDurationLabel: payload.suspensionDurationLabel,
      });
      if (!ok) return false;
    }

    setLoggedSummaryData({
      staffName: payload.staffName,
      type: payload.type,
      pointsAdded: newStats.pointsAdded,
      previousPoints: newStats.previousPoints,
      totalPoints: newStats.totalPoints,
    });
    setShowLoggedSummaryModal(true);
    notifyToast(`Logged ${payload.type} for ${payload.staffName}.`);
    return true;
  };

  const openLogConsequenceFor = (user) => {
    setConsequenceTargetEmail(user.email);
    setShowConsequenceModal(true);
  };

  const currentStaffObj = selectedStaff ? users.find(u => u.email === selectedStaff.email) || selectedStaff : null;
  const profileModalObj = profileViewUser ? users.find(u => u.email === profileViewUser.email) || profileViewUser : null;

  return (
    <div style={styles.container}>
      {/* Hero Banner */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'rgba(139, 92, 246, 0.16)',
              border: '1px solid rgba(139, 92, 246, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Users size={22} color="#a78bfa" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>All Staff</h3>
            <p style={styles.subtitle}>
              Directory, Honors badges, voice calls, staff reporting, and management tools.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={styles.statsBadge}>
            <Users size={15} />
            <span>{displayUsers.length} Staff</span>
          </div>
          <div style={{ ...styles.statsBadge, background: 'rgba(16, 185, 129, 0.12)', borderColor: 'rgba(16, 185, 129, 0.3)', color: '#34d399' }}>
            <CheckCircle2 size={15} />
            <span>{onlineCount} Online</span>
          </div>
          <div style={{ ...styles.statsBadge, background: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(245, 158, 11, 0.3)', color: '#fbbf24' }}>
            <Award size={15} />
            <span>{totalHonorsAwarded} Honors</span>
          </div>
        </div>
      </div>

      {feedbackToast && (
        <div style={styles.toastBanner}>
          <CheckCircle2 size={16} />
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <input
            type="text"
            placeholder="Search staff by name, @username, or role..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="input-field"
            style={{ width: '100%', maxWidth: '380px' }}
          />
          {currentUser?.isAdmin && (
            <button
              type="button"
              onClick={() => {
                setConsequenceTargetEmail('');
                setShowConsequenceModal(true);
              }}
              className="btn-danger"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', fontSize: '0.84rem' }}
            >
              <ShieldAlert size={15} /> Log Consequence
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {STAFF_FILTER_CHIPS.map(chip => (
            <button
              key={chip}
              type="button"
              onClick={() => setFilterChip(chip)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: '1px solid',
                borderColor: filterChip === chip ? 'var(--color-primary)' : 'var(--color-border)',
                background: filterChip === chip ? 'var(--color-primary)' : 'rgba(148, 163, 184, 0.08)',
                color: filterChip === chip ? '#fff' : 'var(--color-text-muted)',
                fontSize: '0.79rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Staff Grid */}
      <div style={styles.grid}>
        {filteredUsers.map(user => {
          const lowerEmail = (user.email || '').toLowerCase().trim();
          const safeEmail = lowerEmail.replace(/\./g, ',');
          const presence = onlineUsers?.[safeEmail] || onlineUsers?.[lowerEmail];
          const isOnline = !!presence;
          const isIdle = presence && typeof presence === 'object' && presence.state === 'idle';
          const isBusy = Boolean(busyUsers?.[safeEmail] || busyUsers?.[lowerEmail]);
          const flightBadge = calculateFlightBadge(user.email);
          const userHonors = getUserHonorsList(user);
          const completedCount = getStaffTotalCompletedFlights(user.email);
          const isSuspended = user.suspendedUntil && new Date(user.suspendedUntil).getTime() > renderNow;
          const isOnLOA = isUserOnActiveLoa(user.email, loaRequests);
          const isSelf = lowerEmail === (currentUser?.email || '').toLowerCase().trim();
          const canManageThisUser = Boolean(currentUser?.isAdmin && canTakeAction(currentUser, user) && !isSelf);

          return (
            <div key={user.email} style={styles.card} className="glass-panel interactive-card">
              {/* Top Profile + Honors Crests beside profile */}
              <div style={styles.profileSection}>
                <div style={styles.avatarContainer}>
                  {user.profilePicture ? (
                    <img src={user.profilePicture} alt={user.robloxUsername} style={styles.avatar} />
                  ) : (
                    <div style={styles.avatarPlaceholder}>
                      <User size={24} color="#9ca3af" />
                    </div>
                  )}
                  {isOnline && (
                    <div
                      className={isBusy ? 'presence-dot-busy' : isIdle ? 'presence-dot-idle' : 'presence-dot-active'}
                      style={{
                        ...styles.onlineDot,
                        backgroundColor: isBusy ? '#f59e0b' : '#10b981',
                        boxShadow: isBusy
                          ? '0 0 8px rgba(245, 158, 11, 0.7)'
                          : isIdle
                            ? '0 0 10px rgba(16, 185, 129, 0.85)'
                            : '0 0 8px rgba(16, 185, 129, 0.6)',
                      }}
                      title={isBusy ? 'Busy (In Call)' : isIdle ? 'Away / Idle' : 'Online (Active)'}
                    />
                  )}
                </div>

                <div style={styles.userInfo}>
                  <div style={{ ...styles.nameRow, flexWrap: 'wrap' }}>
                    <strong style={styles.name}>
                      {cleanStaffName(`${user.firstName} ${user.lastName || ''}`.trim(), isOnLOA)}
                    </strong>
                    {isSuspended && (
                      <span style={{ padding: '2px 6px', borderRadius: '4px', background: 'rgba(220, 38, 38, 0.2)', border: '1px solid #dc2626', color: '#f87171', fontSize: '0.68rem', fontWeight: 'bold' }}>
                        SUSPENDED
                      </span>
                    )}
                    {isOnLOA && (
                      <span style={{ padding: '2px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: '0.68rem', fontWeight: 'bold' }}>
                        LOA
                      </span>
                    )}
                    {flightBadge && (
                      <span style={{ ...styles.rankBadge, color: flightBadge.color, borderColor: flightBadge.color }}>
                        {flightBadge.label}
                      </span>
                    )}
                  </div>
                  <span style={styles.username}>@{user.robloxUsername}</span>

                  {/* Earned Honors Badges displayed right next to profile */}
                  {userHonors.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setProfileViewUser(user)}
                      style={styles.honorsMiniStrip}
                      title={`${user.firstName} has ${userHonors.length} Honor badge(s) — click to inspect`}
                    >
                      {userHonors.slice(0, 5).map(h => {
                        const badge = getBadgeById(h.badgeId);
                        return badge ? <HonorBadgeIcon key={badge.id} badge={badge} size={23} /> : null;
                      })}
                      {userHonors.length > 5 && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                          +{userHonors.length - 5}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Compact Flight & Honors Metrics Row */}
              <div style={styles.metricsStrip}>
                <span>
                  <strong>{completedCount}</strong> Flights
                </span>
                <span>
                  Quota <strong>{Math.min(3, Number(user.quotaFlights || 0))}/3</strong>
                </span>
                <span>
                  <strong>{userHonors.length}</strong> Honors
                </span>
              </div>

              {/* Role & Actions */}
              <div style={styles.roleSection}>
                <div style={styles.roleBadges}>
                  {user.isAdmin && <span className="badge badge-admin">Admin</span>}
                  {user.customRole || user.requestedRank || user.department ? (
                    <span style={styles.customRole}>{user.customRole || user.requestedRank || user.department}</span>
                  ) : (
                    <span style={styles.defaultRole}>Staff</span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setProfileViewUser(user)}
                    style={styles.viewBtn}
                    title={`View ${user.firstName}'s profile & Honors`}
                  >
                    <Eye size={13} /> Profile
                  </button>

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => initiateCall(user)}
                      style={styles.callBtn}
                      title={`Call ${user.firstName}`}
                    >
                      <Phone size={13} /> Call
                    </button>
                  )}

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportTarget(user);
                        setReportCategory(REPORT_CATEGORIES[0]);
                        setReportSeverity('Medium');
                        setReportDesc('');
                      }}
                      style={styles.reportStaffBtn}
                      title={`Report ${user.firstName} confidentially to management`}
                    >
                      <Flag size={12} /> Report
                    </button>
                  )}

                  {canManageThisUser && (
                    <button
                      type="button"
                      onClick={() => openLogConsequenceFor(user)}
                      style={styles.consequenceQuickBtn}
                      title={`Log consequence for ${user.firstName}`}
                    >
                      <ShieldAlert size={12} /> Sanction
                    </button>
                  )}

                  {currentUser?.isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStaff(user);
                        setManageTab('honors');
                      }}
                      style={styles.manageBtn}
                    >
                      Manage
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ALL-STAFF PROFILE INSPECT MODAL (available to every staff member) */}
      {profileModalObj &&
        createPortal(
          <div style={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) setProfileViewUser(null); }}>
            <div className="glass-panel" style={styles.modalContent}>
              <div style={styles.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {profileModalObj.profilePicture ? (
                    <img src={profileModalObj.profilePicture} alt={profileModalObj.firstName} style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(148,163,184,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <User size={20} />
                    </div>
                  )}
                  <div>
                    <h3 style={styles.modalTitle}>
                      {profileModalObj.firstName} {profileModalObj.lastName}
                    </h3>
                    <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
                      @{profileModalObj.robloxUsername} &bull; {profileModalObj.customRole || profileModalObj.siteRole || 'Staff'}
                    </span>
                  </div>
                </div>
                <button type="button" onClick={() => setProfileViewUser(null)} style={styles.closeModalBtn}>
                  <X size={20} />
                </button>
              </div>

              <div style={styles.modalBody}>
                {(() => {
                  const honors = getUserHonorsList(profileModalObj);
                  const completed = getStaffTotalCompletedFlights(profileModalObj.email);
                  const flightBadge = calculateFlightBadge(profileModalObj.email);
                  const isSelf = (profileModalObj.email || '').toLowerCase().trim() === (currentUser?.email || '').toLowerCase().trim();
                  return (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                        <div style={styles.statMiniCard}>
                          <span style={styles.statMiniLabel}>Flights Completed</span>
                          <strong style={styles.statMiniVal}>{completed}</strong>
                        </div>
                        <div style={styles.statMiniCard}>
                          <span style={styles.statMiniLabel}>Flight Rank</span>
                          <strong style={{ ...styles.statMiniVal, color: flightBadge?.color || 'var(--color-text-main)' }}>
                            {flightBadge ? flightBadge.label : 'Unranked'}
                          </strong>
                        </div>
                        <div style={styles.statMiniCard}>
                          <span style={styles.statMiniLabel}>Luma Honors</span>
                          <strong style={{ ...styles.statMiniVal, color: '#10b981' }}>{honors.length}</strong>
                        </div>
                      </div>

                      <div>
                        <h4 style={{ margin: '0 0 10px 0', color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem' }}>
                          <Award size={18} color="#10b981" /> Earned Honors ({honors.length})
                        </h4>
                        {honors.length === 0 ? (
                          <div style={{ padding: '18px', borderRadius: '10px', background: 'rgba(148,163,184,0.06)', color: 'var(--color-text-muted)', fontSize: '0.86rem', textAlign: 'center' }}>
                            No Honor badges awarded yet.
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                            {honors.map(h => {
                              const badge = getBadgeById(h.badgeId);
                              if (!badge) return null;
                              return (
                                <div key={badge.id} style={styles.profileHonorItem}>
                                  <HonorBadgeIcon badge={badge} size={38} />
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--color-text-main)' }}>{badge.name}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                                      {h.note || badge.shortDesc}
                                    </div>
                                    {h.awardedAt && (
                                      <div style={{ fontSize: '0.68rem', color: '#10b981', marginTop: '2px' }}>
                                        {new Date(h.awardedAt).toLocaleDateString()}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {!isSelf && (
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid var(--color-border)' }}>
                          <button type="button" onClick={() => initiateCall(profileModalObj)} style={styles.modalCallBtn}>
                            <Phone size={14} /> Call {profileModalObj.firstName}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileViewUser(null);
                              setReportTarget(profileModalObj);
                            }}
                            style={styles.reportStaffModalBtn}
                          >
                            <Flag size={14} /> Report Staff Member
                          </button>
                          {currentUser?.isAdmin && canTakeAction(currentUser, profileModalObj) && (
                            <button
                              type="button"
                              onClick={() => {
                                setProfileViewUser(null);
                                openLogConsequenceFor(profileModalObj);
                              }}
                              className="btn-danger"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 14px', fontSize: '0.84rem' }}
                            >
                              <ShieldAlert size={14} /> Log Consequence
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* STAFF REPORT MODAL (available to ALL staff!) */}
      {reportTarget &&
        createPortal(
          <div style={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) setReportTarget(null); }}>
            <div className="glass-panel" style={{ ...styles.modalContent, maxWidth: '520px' }}>
              <div style={styles.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Flag size={20} color="#ef4444" />
                  <h3 style={styles.modalTitle}>Report Staff: {reportTarget.firstName} {reportTarget.lastName}</h3>
                </div>
                <button type="button" onClick={() => setReportTarget(null)} style={styles.closeModalBtn}>
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSubmitStaffReport} style={styles.modalBody}>
                <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.28)', fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
                  Staff reports are sent privately to Management as a confidential Support Ticket (per Anti-Bullying, Complaints &amp; Confidentiality policies). Do not discuss infractions publicly with other staff.
                </div>

                <div>
                  <label style={styles.formLabel}>Concern Category</label>
                  <select value={reportCategory} onChange={e => setReportCategory(e.target.value)} className="input-field" style={{ width: '100%' }}>
                    {REPORT_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={styles.formLabel}>Severity Level</label>
                  <select value={reportSeverity} onChange={e => setReportSeverity(e.target.value)} className="input-field" style={{ width: '100%' }}>
                    <option value="Low">Low (Minor Policy Slip)</option>
                    <option value="Medium">Medium (Conduct / Duty Issue)</option>
                    <option value="High">High (Repeated / Serious Misconduct)</option>
                    <option value="Critical">Critical (Safeguarding / Leak / Threat)</option>
                  </select>
                </div>

                <div>
                  <label style={styles.formLabel}>What happened? (Include dates, flights, or evidence details)</label>
                  <textarea
                    rows={4}
                    required
                    value={reportDesc}
                    onChange={e => setReportDesc(e.target.value)}
                    placeholder="Provide clear, factual details..."
                    className="input-field"
                    style={{ width: '100%', resize: 'vertical' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={() => setReportTarget(null)} className="btn-secondary">Cancel</button>
                  <button type="submit" className="btn-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Send size={14} /> Submit Confidential Report
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ADMIN MANAGE STAFF MODAL */}
      {currentStaffObj &&
        currentUser?.isAdmin &&
        createPortal(
          <div style={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) setSelectedStaff(null); }}>
            <div className="glass-panel" style={styles.modalContent}>
              <div style={styles.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h3 style={styles.modalTitle}>Manage Staff: {currentStaffObj.firstName} {currentStaffObj.lastName}</h3>
                  {currentStaffObj.email !== currentUser?.email && (
                    <button type="button" onClick={() => initiateCall(currentStaffObj)} style={styles.modalCallBtn} title={`Call ${currentStaffObj.firstName}`}>
                      <Phone size={14} /> Call
                    </button>
                  )}
                </div>
                <button type="button" onClick={() => setSelectedStaff(null)} style={styles.closeModalBtn}>
                  <X size={20} />
                </button>
              </div>

              <div style={styles.modalBody}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid var(--color-border)', paddingBottom: '14px' }}>
                  <button type="button" onClick={() => setManageTab('honors')} style={{ ...styles.tabBtn, background: manageTab === 'honors' ? '#2563eb' : 'transparent', color: manageTab === 'honors' ? '#fff' : '#9ca3af' }}>Honors & Notes</button>
                  <button type="button" onClick={() => setManageTab('history')} style={{ ...styles.tabBtn, background: manageTab === 'history' ? '#2563eb' : 'transparent', color: manageTab === 'history' ? '#fff' : '#9ca3af' }}>Staff History</button>
                  <button type="button" onClick={() => setManageTab('discipline')} style={{ ...styles.tabBtn, background: manageTab === 'discipline' ? '#2563eb' : 'transparent', color: manageTab === 'discipline' ? '#fff' : '#9ca3af' }}>Discipline & Actions</button>
                  <button type="button" onClick={() => setManageTab('promotion')} style={{ ...styles.tabBtn, background: manageTab === 'promotion' ? '#2563eb' : 'transparent', color: manageTab === 'promotion' ? '#fff' : '#9ca3af' }}>Promotion Checker</button>
                </div>

                {manageTab === 'honors' && (() => {
                  const staffHonors = getUserHonorsList(currentStaffObj);
                  const staffPendingPacks = getUserPendingHonorPacks(currentStaffObj);
                  return (
                    <>
                      <div style={styles.honorsAwardPanel}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-main)' }}>
                            <Award size={18} color="#10b981" /> Staff Honors ({staffHonors.length})
                            {staffPendingPacks.length > 0 && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', border: '1px solid rgba(251, 191, 36, 0.4)' }}>
                                +{staffPendingPacks.length} Unopened Pack{staffPendingPacks.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </strong>
                        </div>

                        {(staffHonors.length > 0 || staffPendingPacks.length > 0) && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                            {staffHonors.map(h => {
                              const b = getBadgeById(h.badgeId);
                              if (!b) return null;
                              return (
                                <span key={b.id} style={styles.awardedChip}>
                                  <HonorBadgeIcon badge={b} size={20} />
                                  <span>{b.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      revokeHonorBadge(currentStaffObj.email, b.id);
                                      notifyToast(`Revoked "${b.name}" from ${currentStaffObj.firstName}.`);
                                    }}
                                    style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 700, padding: '0 2px' }}
                                    title="Revoke"
                                  >
                                    &times;
                                  </button>
                                </span>
                              );
                            })}
                            {staffPendingPacks.map(p => {
                              const b = getBadgeById(p.badgeId);
                              if (!b) return null;
                              return (
                                <span
                                  key={`pack-${b.id}`}
                                  style={{
                                    ...styles.awardedChip,
                                    borderColor: 'rgba(251, 191, 36, 0.45)',
                                    background: 'rgba(245, 158, 11, 0.12)',
                                  }}
                                  title="Unopened Honor Pack waiting on user's Honors page"
                                >
                                  <HonorBadgeIcon badge={b} size={20} />
                                  <span>{b.name} (Pack Unopened)</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      revokeHonorBadge(currentStaffObj.email, b.id);
                                      notifyToast(`Revoked unopened "${b.name}" pack from ${currentStaffObj.firstName}.`);
                                    }}
                                    style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 700, padding: '0 2px' }}
                                    title="Revoke Pack"
                                  >
                                    &times;
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <select
                            value={quickBadgeId}
                            onChange={e => setQuickBadgeId(e.target.value)}
                            className="input-field"
                            style={{ flex: '1 1 180px' }}
                          >
                            {HONORS_CATALOG.map(b => (
                              <option key={b.id} value={b.id}>{b.name} ({b.category})</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Optional citation..."
                            value={quickBadgeNote}
                            onChange={e => setQuickBadgeNote(e.target.value)}
                            className="input-field"
                            style={{ flex: '1 1 160px' }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const ok = awardHonorBadge(currentStaffObj.email, quickBadgeId, quickBadgeNote);
                              if (ok) {
                                notifyToast(`Sent "${getBadgeById(quickBadgeId)?.name}" Honor Pack to ${currentStaffObj.firstName}!`);
                                setQuickBadgeNote('');
                              } else {
                                notifyToast(`${currentStaffObj.firstName} already holds that badge or has an unopened pack for it.`);
                              }
                            }}
                            className="btn-primary"
                            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                          >
                            Award Badge
                          </button>
                        </div>
                      </div>

                      <div style={styles.notesSection}>
                        <h4 style={styles.notesTitle}><FileText size={18} /> Private Staff Notes</h4>
                        <p style={styles.notesDesc}>These notes are only visible to Administrators.</p>

                        <form onSubmit={handleAddNote} style={styles.noteForm}>
                          <div style={styles.noteFormRow}>
                            <select value={noteType} onChange={e => setNoteType(e.target.value)} style={styles.noteSelect}>
                              <option value="Performance">Performance</option>
                              <option value="Behaviour">Behaviour</option>
                              <option value="Promotion Recommendation">Promotion Recommendation</option>
                              <option value="General">General</option>
                            </select>
                            <input
                              type="text"
                              required
                              value={noteText}
                              onChange={e => setNoteText(e.target.value)}
                              placeholder="Add a private note..."
                              style={styles.noteInput}
                            />
                            <button type="submit" style={styles.addNoteBtn}><Send size={16} /></button>
                          </div>
                        </form>

                        <div style={styles.notesList}>
                          {staffNotes.filter(n => n.staffEmail === currentStaffObj.email).length === 0 ? (
                            <p style={styles.emptyNotes}>No notes found for this staff member.</p>
                          ) : (
                            staffNotes
                              .filter(n => n.staffEmail === currentStaffObj.email)
                              .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                              .map(note => (
                                <div key={note.id} style={styles.noteItem}>
                                  <div style={styles.noteHeader}>
                                    <span style={styles.noteTypeBadge}>{note.type}</span>
                                    <span style={styles.noteMeta}>By {note.adminName} &bull; {new Date(note.timestamp).toLocaleDateString()}</span>
                                  </div>
                                  <p style={styles.noteTextDisplay}>{note.text}</p>
                                  <button type="button" onClick={() => deleteStaffNote(note.id)} style={styles.deleteNoteBtn}><Trash2 size={14} /></button>
                                </div>
                              ))
                          )}
                        </div>
                      </div>
                    </>
                  );
                })()}

                {manageTab === 'history' && (() => {
                  const staffReports = reports.filter(r => r.reporterEmail === currentStaffObj.email);
                  const staffInfs = infractions.filter(i => i.staffEmail === currentStaffObj.email);
                  const staffLoas = loaRequests.filter(l => l.userEmail === currentStaffObj.email);
                  const totalCompleted = getStaffTotalCompletedFlights(currentStaffObj.email);
                  const safeEmail = currentStaffObj.email.replace(/\./g, ',');

                  const registerAttendances = [];
                  (flights || []).forEach(f => {
                    const mark = f.attendanceRecord?.[safeEmail];
                    if (mark && mark !== 'Pending') {
                      registerAttendances.push({
                        flightId: f.id,
                        flightCode: f.flightCode,
                        date: f.date,
                        time: f.time,
                        location: f.location,
                        status: mark,
                        isSubmitted: f.registerSubmitted,
                      });
                    }
                  });
                  (currentStaffObj.attendedFlights || []).forEach(af => {
                    if (!registerAttendances.some(r => r.flightId === af.flightId)) {
                      registerAttendances.push({ ...af, isSubmitted: true });
                    }
                  });

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h4 style={{ color: 'var(--color-text-main)', margin: 0 }}>Summary Record for {currentStaffObj.firstName}</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                        <div className="glass-panel" style={{ padding: '12px', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
                          <h5 style={{ margin: '0 0 4px 0', color: '#60a5fa', fontSize: '0.75rem', textTransform: 'uppercase' }}>Completed Flights</h5>
                          <p style={{ margin: 0, fontSize: '1.3rem', color: 'var(--color-text-main)', fontWeight: 'bold' }}>{totalCompleted}</p>
                        </div>
                        <div className="glass-panel" style={{ padding: '12px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                          <h5 style={{ margin: '0 0 4px 0', color: '#34d399', fontSize: '0.75rem', textTransform: 'uppercase' }}>Flight Quota</h5>
                          <p style={{ margin: 0, fontSize: '1.3rem', color: '#34d399', fontWeight: 'bold' }}>{Math.min(3, Number(currentStaffObj.quotaFlights || 0))} / 3</p>
                        </div>
                        <div className="glass-panel" style={{ padding: '12px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                          <h5 style={{ margin: '0 0 4px 0', color: '#f87171', fontSize: '0.75rem', textTransform: 'uppercase' }}>Consequences</h5>
                          <p style={{ margin: 0, fontSize: '1.3rem', color: staffInfs.length > 0 ? '#ef4444' : '#10b981', fontWeight: 'bold' }}>{staffInfs.length}</p>
                        </div>
                        <div className="glass-panel" style={{ padding: '12px', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                          <h5 style={{ margin: '0 0 4px 0', color: '#fbbf24', fontSize: '0.75rem', textTransform: 'uppercase' }}>Reports / LOAs</h5>
                          <p style={{ margin: 0, fontSize: '1.3rem', color: 'var(--color-text-main)', fontWeight: 'bold' }}>{staffReports.length} / {staffLoas.length}</p>
                        </div>
                      </div>

                      <div>
                        <h5 style={{ color: 'var(--color-text-main)', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Plane size={16} color="#3b82f6" /> Flight Attendance Records ({registerAttendances.length})
                        </h5>
                        {registerAttendances.length === 0 ? (
                          <div style={{ padding: '14px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', color: '#9ca3af', fontSize: '0.86rem', textAlign: 'center' }}>
                            No flight register attendances on profile yet.
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '190px', overflowY: 'auto' }}>
                            {registerAttendances.map((rec, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(148,163,184,0.06)', borderRadius: '8px' }}>
                                <div>
                                  <span style={{ fontWeight: '700', color: 'var(--color-text-main)' }}>{rec.flightCode}</span>
                                  <span style={{ color: '#9ca3af', fontSize: '0.8rem', marginLeft: '10px' }}>{rec.location} &bull; {rec.date}</span>
                                </div>
                                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: rec.status === 'Present' ? '#34d399' : rec.status === 'Late' ? '#fbbf24' : '#f87171' }}>
                                  {rec.status} {rec.isSubmitted ? '✓' : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {manageTab === 'discipline' && (() => {
                  const stats = computeStaffConsequenceStats(currentStaffObj.email, infractions, informalSanctions);
                  const staffInfs = infractions.filter(i => (i.staffEmail || '').toLowerCase().trim() === (currentStaffObj.email || '').toLowerCase().trim());
                  const canAct = currentStaffObj.email !== currentUser?.email && canTakeAction(currentUser, currentStaffObj);
                  const lowerEmail = (currentStaffObj.email || '').toLowerCase().trim();
                  const isLoggedIn = Boolean(onlineUsers?.[lowerEmail.replace(/\./g, ',')] || onlineUsers?.[lowerEmail]);

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '14px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.09)', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                        <div>
                          <div style={{ fontSize: '0.78rem', color: '#f87171', fontWeight: 700, textTransform: 'uppercase' }}>Consequence Board Points</div>
                          <strong style={{ fontSize: '1.35rem', color: 'var(--color-text-main)' }}>{stats.totalPoints} / 35</strong>
                        </div>
                        {canAct && (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => openLogConsequenceFor(currentStaffObj)}
                              className="btn-danger"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 13px', fontSize: '0.83rem' }}
                            >
                              <ShieldAlert size={14} /> Log Formal Consequence
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Log missed flight for ${currentStaffObj.firstName}?`)) {
                                  logMissedFlight(currentStaffObj.email);
                                  notifyToast(`Logged missed flight for ${currentStaffObj.firstName}.`);
                                }
                              }}
                              className="btn-secondary"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px', fontSize: '0.83rem' }}
                            >
                              <Clock size={14} /> Missed Flight
                            </button>
                            {isLoggedIn && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Kick ${currentStaffObj.firstName} off the portal?`)) {
                                    if (kickUserSession?.(currentStaffObj.email)) {
                                      notifyToast(`Kicked ${currentStaffObj.firstName} off the portal.`);
                                    }
                                  }
                                }}
                                className="btn-secondary"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px', fontSize: '0.83rem', color: '#fb923c' }}
                              >
                                <LogOut size={14} /> Kick Off
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {canAct && (
                        <form
                          onSubmit={e => {
                            e.preventDefault();
                            if (!informalReason.trim()) return;
                            if (addInformalSanction({ staffEmail: currentStaffObj.email, reason: informalReason.trim() })) {
                              notifyToast(`Issued Informal Sanction to ${currentStaffObj.firstName}.`);
                              setInformalReason('');
                            }
                          }}
                          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
                        >
                          <input
                            type="text"
                            placeholder="Quick Informal Sanction reason..."
                            value={informalReason}
                            onChange={e => setInformalReason(e.target.value)}
                            className="input-field"
                            style={{ flex: '1 1 220px' }}
                          />
                          <button type="submit" className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <AlertTriangle size={14} /> Issue Informal Sanction
                          </button>
                        </form>
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '210px', overflowY: 'auto' }}>
                        {staffInfs.length === 0 ? (
                          <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '14px', fontSize: '0.86rem' }}>
                            Clean record — no formal consequences logged.
                          </div>
                        ) : (
                          staffInfs.slice(0, 6).map(inf => (
                            <div key={inf.id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(148,163,184,0.06)', border: '1px solid var(--color-border)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700, color: '#f87171' }}>
                                <span>{inf.type}</span>
                                <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>{new Date(inf.timestamp || inf.date).toLocaleDateString()}</span>
                              </div>
                              <div style={{ fontSize: '0.82rem', color: 'var(--color-text-main)', marginTop: '3px' }}>{inf.mainMessage}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })()}

                {manageTab === 'promotion' && (() => {
                  const approvedFlights = getStaffTotalCompletedFlights(currentStaffObj.email);
                  const infs = infractions.filter(i => i.staffEmail === currentStaffObj.email).length;
                  const honorsCount = getUserHonorsList(currentStaffObj).length;
                  const reasons = [];
                  if (approvedFlights < 10) reasons.push(`Flights: Needs 10 completed flights (has ${approvedFlights})`);
                  if (infs > 2) reasons.push(`Consequences: Must have 2 or fewer (has ${infs})`);
                  const isEligible = reasons.length === 0;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h4 style={{ color: 'var(--color-text-main)', margin: 0 }}>Promotion Eligibility Checker</h4>
                      <div
                        style={{
                          padding: '20px',
                          borderRadius: '12px',
                          background: isEligible ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                          border: isEligible ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                        }}
                      >
                        <h3 style={{ color: isEligible ? '#10b981' : '#ef4444', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {isEligible ? <Award size={24} /> : <ShieldAlert size={24} />}
                          {isEligible ? 'Eligible for promotion' : 'Not eligible for promotion'}
                        </h3>
                        <p style={{ margin: '0 0 8px 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                          Honors Earned: <strong>{honorsCount}</strong> &bull; Verified Flights: <strong>{approvedFlights}</strong>
                        </p>
                        {!isEligible && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                            <strong style={{ color: '#fca5a5', fontSize: '0.88rem' }}>Reason(s):</strong>
                            <ul style={{ margin: 0, paddingLeft: '20px', color: '#f87171', fontSize: '0.88rem' }}>
                              {reasons.map((r, i) => <li key={i}>{r}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* LOG CONSEQUENCE MODAL */}
      <LogConsequenceModal
        isOpen={showConsequenceModal}
        onClose={() => setShowConsequenceModal(false)}
        users={users}
        currentUser={currentUser}
        infractions={infractions}
        initialStaffEmail={consequenceTargetEmail}
        onSubmitConsequence={handleConsequenceSubmit}
      />

      {/* CONSEQUENCE LOGGED SUMMARY */}
      {showLoggedSummaryModal && loggedSummaryData && (
        <ConsequenceLoggedModal
          data={loggedSummaryData}
          onClose={() => {
            setShowLoggedSummaryModal(false);
            setLoggedSummaryData(null);
          }}
        />
      )}
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  headerText: { display: 'flex', flexDirection: 'column', gap: '4px' },
  title: { fontSize: '1.25rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  subtitle: { fontSize: '0.88rem', color: '#9ca3af', margin: 0 },
  statsBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    background: 'rgba(37, 99, 235, 0.1)',
    border: '1px solid rgba(37, 99, 235, 0.2)',
    padding: '7px 13px',
    borderRadius: '8px',
    color: '#93c5fd',
    fontSize: '0.84rem',
    fontWeight: '600',
  },
  toastBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '11px 16px',
    borderRadius: '10px',
    background: 'rgba(16, 185, 129, 0.15)',
    border: '1px solid rgba(16, 185, 129, 0.38)',
    color: '#34d399',
    fontSize: '0.88rem',
    fontWeight: 600,
  },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '18px' },
  card: { padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' },
  profileSection: { display: 'flex', alignItems: 'flex-start', gap: '14px' },
  avatarContainer: { position: 'relative', width: '48px', height: '48px', flexShrink: 0 },
  avatar: { width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(255,255,255,0.1)' },
  avatarPlaceholder: { width: '100%', height: '100%', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', border: '2px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  onlineDot: { position: 'absolute', bottom: '0', right: '0', width: '14px', height: '14px', border: '2px solid var(--color-bg-deep)', borderRadius: '50%' },
  userInfo: { display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, minWidth: 0 },
  nameRow: { display: 'flex', alignItems: 'center', gap: '6px' },
  name: { fontSize: '1.02rem', fontWeight: '700', color: 'var(--color-text-main)' },
  rankBadge: { padding: '2px 6px', borderRadius: '4px', border: '1px solid', fontSize: '0.68rem', fontWeight: 'bold', textTransform: 'uppercase' },
  username: { fontSize: '0.82rem', color: '#9ca3af' },
  honorsMiniStrip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    marginTop: '5px',
    padding: '3px 8px',
    borderRadius: '999px',
    background: 'rgba(148, 163, 184, 0.1)',
    border: '1px solid var(--color-border)',
    alignSelf: 'flex-start',
    cursor: 'pointer',
  },
  metricsStrip: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '7px 12px',
    borderRadius: '8px',
    background: 'rgba(148, 163, 184, 0.06)',
    border: '1px solid var(--color-border)',
    fontSize: '0.77rem',
    color: 'var(--color-text-muted)',
  },
  roleSection: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', background: 'rgba(0,0,0,0.16)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--color-border)' },
  roleBadges: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' },
  customRole: { fontSize: '0.82rem', color: '#c4b5fd', fontWeight: '600' },
  defaultRole: { fontSize: '0.82rem', color: '#9ca3af' },
  viewBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', background: 'rgba(148, 163, 184, 0.14)', color: 'var(--color-text-main)', border: '1px solid var(--color-border)', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer' },
  callBtn: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '5px 10px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.25) 100%)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.45)', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer' },
  reportStaffBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', background: 'rgba(239, 68, 68, 0.14)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer' },
  consequenceQuickBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer' },
  manageBtn: { padding: '5px 10px', background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer' },
  modalCallBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 14px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '0.84rem', fontWeight: '600', cursor: 'pointer' },
  reportStaffModalBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 14px', background: 'rgba(239, 68, 68, 0.18)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.4)', borderRadius: '8px', fontSize: '0.84rem', fontWeight: '600', cursor: 'pointer' },
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' },
  modalContent: { width: '94%', maxWidth: '640px', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  modalHeader: { padding: '18px 22px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { margin: 0, fontSize: '1.18rem', fontWeight: '700', color: 'var(--color-text-main)' },
  closeModalBtn: { background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '4px' },
  modalBody: { padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '18px', maxHeight: '74vh', overflowY: 'auto' },
  statMiniCard: { padding: '10px 12px', borderRadius: '10px', background: 'rgba(148,163,184,0.08)', border: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: '2px' },
  statMiniLabel: { fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase' },
  statMiniVal: { fontSize: '1.15rem', color: 'var(--color-text-main)', fontWeight: 800 },
  profileHonorItem: { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', borderRadius: '10px', background: 'rgba(148,163,184,0.07)', border: '1px solid var(--color-border)' },
  honorsAwardPanel: { padding: '14px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)' },
  awardedChip: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 8px', borderRadius: '999px', background: 'rgba(148,163,184,0.12)', border: '1px solid var(--color-border)', fontSize: '0.76rem', color: 'var(--color-text-main)' },
  formLabel: { display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-muted)' },
  notesSection: { display: 'flex', flexDirection: 'column', gap: '14px' },
  notesTitle: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem', margin: 0, color: 'var(--color-text-main)' },
  notesDesc: { margin: 0, fontSize: '0.86rem', color: '#9ca3af' },
  noteForm: { display: 'flex', flexDirection: 'column', gap: '8px' },
  noteFormRow: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  noteSelect: { padding: '9px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'rgba(0,0,0,0.2)', color: 'var(--color-text-main)', outline: 'none' },
  noteInput: { flex: 1, minWidth: '160px', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'rgba(0,0,0,0.2)', color: 'var(--color-text-main)', outline: 'none' },
  addNoteBtn: { padding: '0 16px', minHeight: '38px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  notesList: { display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' },
  emptyNotes: { color: '#9ca3af', fontStyle: 'italic', fontSize: '0.88rem', textAlign: 'center', padding: '16px 0' },
  noteItem: { padding: '14px', background: 'rgba(0,0,0,0.18)', borderRadius: '8px', border: '1px solid var(--color-border)', position: 'relative' },
  noteHeader: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' },
  noteTypeBadge: { padding: '2px 8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', fontSize: '0.73rem', fontWeight: 'bold', color: '#e2e8f0' },
  noteMeta: { fontSize: '0.78rem', color: '#9ca3af' },
  noteTextDisplay: { margin: 0, fontSize: '0.9rem', color: 'var(--color-text-main)', lineHeight: '1.5' },
  deleteNoteBtn: { position: 'absolute', top: '12px', right: '12px', background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px', opacity: 0.75 },
  tabBtn: { padding: '7px 14px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '0.82rem' },
};
