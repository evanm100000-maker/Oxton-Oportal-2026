import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp, canTakeAction, getRankWeight } from '../context/AppContext';
import FlightRegister from './FlightRegister';
import FlightQuotaProgress from './FlightQuotaProgress';
import Tasks from './Tasks';
import Analytics from './Analytics';
import ConsequenceLoggedModal, {
  computeStaffConsequenceStats,
  computeAllStaffConsequenceStatsMap,
  isC6Consequence,
  formatUpcomingSanctionTime,
} from './ConsequenceLoggedModal';
import ConsequenceBoardModal from './ConsequenceBoardModal';
import LogConsequenceModal from './LogConsequenceModal';
import AppealSection from './AppealSection';
import { PhotoUploadField, PhotoAttachmentGallery } from './PhotoAttachmentField';
import { getSharedAudioContext } from '../utils/sirenAudio';
import { 
  UserCheck, Users, Plane, Calendar, 
  Plus, Check, X, ShieldAlert, Trash2, Settings, Activity, Key, Award, FileText, MessageSquare,
  LifeBuoy, Bell, AlertOctagon, Send, Lock, Unlock, Eye, EyeOff, Clock, ClipboardList, Target, ExternalLink,
  Copy, RefreshCw, Shield, CheckCircle2, LogOut, HelpCircle, Pin, CheckSquare, BarChart2
} from 'lucide-react';
import { renderTextWithLinks, normalizeUrl } from '../utils/linkUtils';
import { getTimezoneAbbr, parseDateTimeInTimezone, formatFlightForViewer, isLoaActive, computeUserLoaStats } from '../utils/timeUtils';
import { CURRENT_APP_VERSION, normalizeVersion } from '../utils/versionUtils';
import { HONORS_CATALOG, HONOR_CATEGORIES, getBadgeById, getUserHonorsList } from '../utils/honorsData';
import HonorBadgeIcon from './HonorBadgeIcon';

const PAGE_TOGGLES_DEF = [
  // Operations & Flight Schedule
  { key: 'allocation', label: 'Allocation Requests', group: 'Operations & Schedule' },
  { key: 'calendar', label: 'Calendar Overview', group: 'Operations & Schedule' },
  { key: 'events', label: 'Upcoming Events', group: 'Operations & Schedule' },
  { key: 'meetings', label: 'Upcoming Meetings', group: 'Operations & Schedule' },
  { key: 'flightRegister', label: 'Flight Register', alias: 'logs', group: 'Operations & Schedule' },
  { key: 'flightLogs', label: 'Flight Logs Submission', group: 'Operations & Schedule' },
  { key: 'flightQuotas', label: 'Staff Flight Quotas', alias: 'flight_quotas', group: 'Operations & Schedule' },

  // Communications & Team
  { key: 'announcements', label: 'Announcements', group: 'Communications & Team' },
  { key: 'staffChat', label: 'Staff Messages / Chat', group: 'Communications & Team' },
  { key: 'ollo', label: 'Ask Ollo Assistant', group: 'Communications & Team' },
  { key: 'allStaff', label: 'All Staff Roster', group: 'Communications & Team' },
  { key: 'honors', label: 'Honors & Badges', alias: 'leaderboard', group: 'Communications & Team' },

  // Staff Duties & Workspace
  { key: 'performance', label: 'My Performance', group: 'Duties & Workspace' },
  { key: 'tasks', label: 'Tasks & Assignments', group: 'Duties & Workspace' },
  { key: 'homework', label: 'Homework / Google Classroom', alias: 'homwork', group: 'Duties & Workspace' },
  { key: 'loa', label: 'Leave of Absence (LOA)', group: 'Duties & Workspace' },
  { key: 'tickets', label: 'Support Tickets', group: 'Duties & Workspace' },
  { key: 'infractions', label: 'Staff Consequences', group: 'Duties & Workspace' },

  // Documentation & Moderation
  { key: 'documents', label: 'Documents & Manuals', group: 'Documentation & Reports' },
  { key: 'policies', label: 'Luma Airways Policies', group: 'Documentation & Reports' },
  { key: 'reports', label: 'Reports Center', group: 'Documentation & Reports' },
  { key: 'moderations', label: 'In-Game Moderations', group: 'Documentation & Reports' },

  // Administration, Overlays & Portals
  { key: 'adminPanel', label: 'Admin Dashboard', alias: 'admin', group: 'Administration & Portals' },
  { key: 'analytics', label: 'Server Analytics', group: 'Administration & Portals' },
  { key: 'passengerPortal', label: 'Passenger Portal', group: 'Administration & Portals' },
  { key: 'emergencyAlerts', label: 'Emergency Alert Broadcasts', group: 'Administration & Portals' },
  { key: 'bypassAnnouncement', label: 'Screen Takeovers (Bypass)', group: 'Administration & Portals' },
];

const KNOWN_PAGE_KEYS = new Set(PAGE_TOGGLES_DEF.flatMap(p => [p.key, p.alias].filter(Boolean)));

export default function AdminPanel() {
  const { 
    users, 
    currentUser, 
    superAdminEmail, 
    approveUser, 
    rejectUser, 
    removeUser,
    changeSiteRole,
    setCustomRole,
    unsuspendUser,
    infractions,
    addInfraction,
    deleteInfraction,
    replyToInfractionAppeal,
    updateAppealStatus,
    addFlight, 
    editFlight,
    removeFlight,
    toggleFlightLock,
    flights = [],
    flightLogs,
    approveFlightLog,
    rejectFlightLog,
    loaRequests, 
    updateLoaStatus,
    warningConfig,
    maintenanceConfig,
    setWarning,
    setMaintenance,
    auditLogs,
    passwordResets,
    approvePasswordReset,
    rejectPasswordReset,
    chatMessages,
    addChatMessage,
    events = [],
    addEvent,
    editEvent,
    deleteEvent,
    meetings = [],
    addMeeting,
    editMeeting,
    deleteMeeting,
    announcements = [],
    addAnnouncement,
    editAnnouncement,
    togglePinAnnouncement,
    deleteAnnouncement,
    setBypassAnnouncement,
    pageConfig,
    updatePageConfig,
    addInformalSanction,
    informalSanctions = [],
    deleteInformalSanction,
    logMissedFlight,
    honorRequests = [],
    approveHonorRequest,
    declineHonorRequest,
    awardHonorBadge,
    revokeHonorBadge,
    unavailableDates,
    addUnavailableDate,
    removeUnavailableDate,
    tickets = [],
    claimTicket,
    escalateTicket,
    closeTicket,
    updateTicketStatus,
    updateTicketPriority,
    addTicketComment,
    tasks = [],
    emergencyAlertConfig,
    dispatchEmergencyAlert,
    clearEmergencyAlert,
    passDetention,
    failDetention,
    rescheduleDetention,
    setBehavioralCourseAccess,
    onlineUsers = {},
    kickUserSession,
    sendNotificationToUser,
    siteVersion,
    updateRequiredVersion
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState('approvals');
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [consequencesSearchQuery, setConsequencesSearchQuery] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [approvalRankInputs, setApprovalRankInputs] = useState({});
  const [approvalSiteRoleInputs, setApprovalSiteRoleInputs] = useState({});

  const [flightCode, setFlightCode] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [serverLink, setServerLink] = useState('');
  const [host, setHost] = useState('');
  const [flightType, setFlightType] = useState('Standard Passenger');
  const [aircraft, setAircraft] = useState('');
  const [departureGate, setDepartureGate] = useState('');
  const [targetCrew, setTargetCrew] = useState('');
  const [briefingNotes, setBriefingNotes] = useState('');
  const [inspectedFlightId, setInspectedFlightId] = useState(null);
  
  const [editingFlightId, setEditingFlightId] = useState(null);

  // Announcement states
  const [editingAnnId, setEditingAnnId] = useState(null);
  const [annType, setAnnType] = useState('Normal');
  const [annTitle, setAnnTitle] = useState('');
  const [annSubtitle, setAnnSubtitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTargetAudience, setAnnTargetAudience] = useState('All');
  const [annCountdownDate, setAnnCountdownDate] = useState('');
  const [annLinkUrl, setAnnLinkUrl] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
  const [bypassTitle, setBypassTitle] = useState('');
  const [bypassMessage, setBypassMessage] = useState('');

  // Events Form State
  const [editingEventId, setEditingEventId] = useState(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventCategory, setEventCategory] = useState('Community');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDuration, setEventDuration] = useState('');
  const [eventHostEmail, setEventHostEmail] = useState('');
  const [eventMandatory, setEventMandatory] = useState(false);
  const [eventMaxCapacity, setEventMaxCapacity] = useState('');
  const [eventExternalLink, setEventExternalLink] = useState('');
  const [eventNotes, setEventNotes] = useState('');

  // Meetings Form State
  const [editingMeetingId, setEditingMeetingId] = useState(null);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingDescription, setMeetingDescription] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [meetingType, setMeetingType] = useState('All-Staff Briefing');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [meetingDuration, setMeetingDuration] = useState('');
  const [meetingHostEmail, setMeetingHostEmail] = useState('');
  const [meetingTargetAudience, setMeetingTargetAudience] = useState('All Staff');
  const [meetingMandatory, setMeetingMandatory] = useState(false);
  const [meetingLink, setMeetingLink] = useState('');
  const [meetingAgenda, setMeetingAgenda] = useState('');
  const [meetingMinutes, setMeetingMinutes] = useState('');

  const [newUnavailableDate, setNewUnavailableDate] = useState('');
  const [newUnavailableReason, setNewUnavailableReason] = useState('');

  // LOA Review comments
  const [loaComments, setLoaComments] = useState({});

  // Honors tab state
  const [honorReviewNotes, setHonorReviewNotes] = useState({});
  const [honorAwardStaffEmail, setHonorAwardStaffEmail] = useState('');
  const [honorAwardBadgeId, setHonorAwardBadgeId] = useState(HONORS_CATALOG[0]?.id || 'awesome-attender');
  const [honorAwardNote, setHonorAwardNote] = useState('');
  const [honorSearchQuery, setHonorSearchQuery] = useState('');
  const [honorCategoryFilter, setHonorCategoryFilter] = useState('All');

  // Roles state
  const [roleInputs, setRoleInputs] = useState({});

  // Infractions / Consequences state
  const [showInfractionModal, setShowInfractionModal] = useState(false);
  const [expandedInfractions, setExpandedInfractions] = useState({});

  // Consequence count summary UI modal for admin
  const [showLoggedSummaryModal, setShowLoggedSummaryModal] = useState(false);
  const [loggedSummaryData, setLoggedSummaryData] = useState(null);
  const [showConsequenceBoard, setShowConsequenceBoard] = useState(false);

  // Detention Register states
  const [detentionDateFilter, setDetentionDateFilter] = useState(() => new Date().toISOString().split('T')[0]);
  const [rescheduleModalItem, setRescheduleModalItem] = useState(null);
  const [rescheduleNewDate, setRescheduleNewDate] = useState('');
  const [rescheduleNewTime, setRescheduleNewTime] = useState('');
  const [rescheduleNewLocation, setRescheduleNewLocation] = useState('Hall');

  // Password reset state
  const [newPasswords, setNewPasswords] = useState({});
  const [tempPasswordModal, setTempPasswordModal] = useState(null);

  // System Status States
  const [warnActive, setWarnActive] = useState(warningConfig?.isActive || false);
  const [warnTitle, setWarnTitle] = useState(warningConfig?.title || '');
  const [warnMessage, setWarnMessage] = useState(warningConfig?.message || '');
  const [warnType, setWarnType] = useState(warningConfig?.type || 'info');
  const [warnCountdownEnabled, setWarnCountdownEnabled] = useState(warningConfig?.countdownEnabled || false);
  const [warnCountdownTarget, setWarnCountdownTarget] = useState(warningConfig?.countdownTarget || '');
  const [maintActive, setMaintActive] = useState(maintenanceConfig?.isActive || false);
  const [maintMessage, setMaintMessage] = useState(maintenanceConfig?.message || '');
  const [adminRequiredVersion, setAdminRequiredVersion] = useState(siteVersion || CURRENT_APP_VERSION);

  useEffect(() => {
    if (siteVersion) {
      setAdminRequiredVersion(siteVersion);
    }
  }, [siteVersion]);

  // Emergency Alert States
  const [alertHeader, setAlertHeader] = useState('Emergency Alert');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertSound, setAlertSound] = useState('standard'); // 'standard' (less severe) | 'severe' (loud siren)
  const [alertPassword, setAlertPassword] = useState('');
  const [alertPasswordError, setAlertPasswordError] = useState('');
  const [showAlertPassword, setShowAlertPassword] = useState(false);

  // Support Tickets States in Admin Panel
  const [ticketFilter, setTicketFilter] = useState('all'); // 'all' | 'unclaimed' | 'mine' | 'escalated' | 'closed'
  const [ticketSearchQuery, setTicketSearchQuery] = useState('');
  const [loaSearchQuery, setLoaSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [adminTicketReplies, setAdminTicketReplies] = useState({});
  const [adminTicketReplyPhotos, setAdminTicketReplyPhotos] = useState({});
  const [adminTicketUploading, setAdminTicketUploading] = useState({});

  // Audit modal state
  const [selectedAuditLog, setSelectedAuditLog] = useState(null);



  const displaySuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };



  const myTzAbbr = useMemo(() => getTimezoneAbbr(new Date()), []);

  const handleCreateFlight = (e) => {
    e.preventDefault();
    if (!flightCode || !date || !time || !location || !serverLink || !host) return;
    
    const uploaderTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London';
    const parsedUtc = parseDateTimeInTimezone(date, time, uploaderTimezone);
    const scheduledUtc = parsedUtc ? parsedUtc.toISOString() : new Date(`${date}T${time}`).toISOString();
    const uploaderTzAbbr = getTimezoneAbbr(parsedUtc || new Date(), uploaderTimezone);

    const flightPayload = {
      flightCode,
      date,
      time,
      location,
      serverLink,
      host,
      flightType,
      aircraft: aircraft.trim(),
      departureGate: departureGate.trim(),
      targetCrew: targetCrew ? Number(targetCrew) : null,
      briefingNotes: briefingNotes.trim(),
      scheduledUtc,
      uploaderTimezone,
      uploaderTzAbbr
    };

    if (editingFlightId) {
      editFlight(editingFlightId, flightPayload);
      displaySuccess(`Flight ${flightCode} successfully updated!`);
      setEditingFlightId(null);
    } else {
      addFlight(flightPayload);
      displaySuccess(`Flight ${flightCode} successfully scheduled!`);
    }
    setFlightCode(''); setDate(''); setTime(''); setLocation(''); setServerLink(''); setHost('');
    setFlightType('Standard Passenger'); setAircraft(''); setDepartureGate(''); setTargetCrew(''); setBriefingNotes('');
  };

  const startEditFlight = (flight) => {
    setEditingFlightId(flight.id);
    setFlightCode(flight.flightCode || '');
    setDate(flight.date || '');
    setTime(flight.time || '');
    setLocation(flight.location || '');
    setServerLink(flight.serverLink || '');
    setHost(flight.host || '');
    setFlightType(flight.flightType || 'Standard Passenger');
    setAircraft(flight.aircraft || '');
    setDepartureGate(flight.departureGate || '');
    setTargetCrew(flight.targetCrew ? String(flight.targetCrew) : '');
    setBriefingNotes(flight.briefingNotes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  const cancelEditFlight = () => {
    setEditingFlightId(null);
    setFlightCode(''); setDate(''); setTime(''); setLocation(''); setServerLink(''); setHost('');
    setFlightType('Standard Passenger'); setAircraft(''); setDepartureGate(''); setTargetCrew(''); setBriefingNotes('');
  };

  const handleLoaAction = (loaId, status) => {
    let comment = (loaComments[loaId] || '').trim();
    if (!comment) {
      const promptLabel = status === 'Approved' 
        ? 'Please enter an approval reason / note for this LOA (Required):'
        : (status === 'Denied' 
            ? 'Please enter a denial reason for this LOA (Required):' 
            : 'Please enter a reason for ending this LOA early (Required):');
      const input = window.prompt(promptLabel);
      if (input === null) return;
      comment = (input || '').trim();
      if (!comment) {
        alert(`A reason is required before an admin can mark an LOA as ${status}.`);
        return;
      }
    }
    updateLoaStatus(loaId, status, comment);
    setLoaComments(prev => ({ ...prev, [loaId]: '' }));
    displaySuccess(`LOA request status updated to ${status}.`);
  };

  const handleSetRole = (email) => {
    const role = roleInputs[email];
    if (role === undefined) return;
    setCustomRole(email, role);
    displaySuccess(`Role updated to ${role}`);
  };

  const handleAddInfraction = (payload) => {
    const newStats = computeStaffConsequenceStats(payload.staffEmail, infractions, informalSanctions, payload.type);

    if (payload.type === 'Informal Sanction') {
      const wasLogged = addInformalSanction({
        staffEmail: payload.staffEmail,
        reason: payload.rawMessage || payload.mainMessage
      });
      if (!wasLogged) return false;
    } else {
      const wasLogged = addInfraction({
        staffEmail: payload.staffEmail,
        type: payload.type,
        mainMessage: payload.mainMessage,
        confidentialMessage: payload.confidentialMessage,
        detentionDate: payload.detentionDate,
        detentionTime: payload.detentionTime,
        detentionLocation: payload.detentionLocation,
        suspensionDurationHours: payload.suspensionDurationHours,
        suspensionDurationLabel: payload.suspensionDurationLabel
      });
      if (!wasLogged) return false;
    }

    setShowInfractionModal(false);
    setLoggedSummaryData({
      targetUser: payload.targetUser,
      targetEmail: payload.staffEmail,
      loggedConsequence: payload,
      stats: newStats
    });
    setShowLoggedSummaryModal(true);
    displaySuccess('Consequence successfully logged against staff member.');
    return true;
  };

  const handleSaveSystemStatus = (e) => {
    e.preventDefault();
    setWarning(warnActive, warnTitle, warnMessage, warnType, warnCountdownEnabled, warnCountdownTarget);
    setMaintenance(maintActive, maintMessage);
    displaySuccess('System status configuration updated!');
  };

  const handleUpdateRequiredVersion = () => {
    if (!adminRequiredVersion) return;
    const clean = adminRequiredVersion.trim();
    if (updateRequiredVersion) {
      updateRequiredVersion(clean);
      displaySuccess(`Portal version requirement updated to V${clean}! Any users on older versions will be prompted to update.`);
    }
  };

  const copyToClipboard = (text, label = 'Copied to clipboard!') => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    } else {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    displaySuccess(label);
  };

  const handleApprovePassword = (reqId, email) => {
    let pwd = newPasswords[reqId]?.trim();
    if (!pwd) {
      pwd = `OXT-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    const finalPwd = approvePasswordReset(reqId, email, pwd) || pwd;
    setNewPasswords(prev => ({...prev, [reqId]: ''}));
    setTempPasswordModal({ email, password: finalPwd });
    displaySuccess(`Temporary password generated for ${email}.`);
  };

  const resetAnnouncementForm = () => {
    setEditingAnnId(null);
    setAnnTitle('');
    setAnnSubtitle('');
    setAnnMessage('');
    setAnnLinkUrl('');
    setAnnType('Normal');
    setAnnTargetAudience('All');
    setAnnCountdownDate('');
    setAnnPinned(false);
  };

  const handlePostAnnouncement = (e) => {
    e.preventDefault();
    if (!annMessage.trim()) return;
    const payload = {
      type: annType,
      title: annTitle,
      subtitle: annSubtitle,
      message: annMessage,
      targetAudience: annTargetAudience,
      countdownDate: annCountdownDate || null,
      linkUrl: annLinkUrl.trim() || '',
      pinned: annPinned
    };
    if (editingAnnId) {
      editAnnouncement(editingAnnId, payload);
      displaySuccess('Announcement updated successfully.');
    } else {
      addAnnouncement(payload);
      displaySuccess('Announcement posted successfully.');
    }
    resetAnnouncementForm();
  };

  const startEditAnnouncement = (ann) => {
    setEditingAnnId(ann.id);
    setAnnType(ann.type || 'Normal');
    setAnnTitle(ann.title || '');
    setAnnSubtitle(ann.subtitle || '');
    setAnnMessage(ann.message || '');
    setAnnTargetAudience(ann.targetAudience || 'All');
    setAnnCountdownDate(ann.countdownDate || '');
    setAnnLinkUrl(ann.linkUrl || '');
    setAnnPinned(Boolean(ann.pinned));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBypassPost = (e) => {
    e.preventDefault();
    if (!bypassMessage.trim()) return;
    if (setBypassAnnouncement) {
      setBypassAnnouncement(bypassTitle, bypassMessage);
      setBypassTitle('');
      setBypassMessage('');
      displaySuccess('Global screen takeover triggered.');
    }
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEventTitle('');
    setEventDescription('');
    setEventDate('');
    setEventCategory('Community');
    setEventLocation('');
    setEventDuration('');
    setEventHostEmail('');
    setEventMandatory(false);
    setEventMaxCapacity('');
    setEventExternalLink('');
    setEventNotes('');
  };

  const handleAddEvent = (e) => {
    e.preventDefault();
    if (!eventTitle || !eventDate) return;
    const hostUser = users.find(u => u.email === eventHostEmail);
    const payload = {
      title: eventTitle.trim(),
      description: eventDescription.trim(),
      date: eventDate,
      category: eventCategory,
      location: eventLocation.trim(),
      duration: eventDuration.trim(),
      hostEmail: eventHostEmail || '',
      hostName: hostUser ? `${hostUser.firstName} ${hostUser.lastName} (@${hostUser.robloxUsername})` : '',
      mandatory: eventMandatory,
      maxCapacity: eventMaxCapacity ? Number(eventMaxCapacity) : null,
      externalLink: eventExternalLink.trim(),
      notes: eventNotes.trim()
    };
    if (editingEventId) {
      editEvent(editingEventId, payload);
      displaySuccess('Event updated!');
    } else {
      addEvent(payload);
      displaySuccess('Event scheduled!');
    }
    resetEventForm();
  };

  const startEditEvent = (ev) => {
    setEditingEventId(ev.id);
    setEventTitle(ev.title || '');
    setEventDescription(ev.description || '');
    setEventDate(ev.date || '');
    setEventCategory(ev.category || 'Community');
    setEventLocation(ev.location || '');
    setEventDuration(ev.duration || '');
    setEventHostEmail(ev.hostEmail || '');
    setEventMandatory(Boolean(ev.mandatory));
    setEventMaxCapacity(ev.maxCapacity ? String(ev.maxCapacity) : '');
    setEventExternalLink(ev.externalLink || '');
    setEventNotes(ev.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetMeetingForm = () => {
    setEditingMeetingId(null);
    setMeetingTitle('');
    setMeetingDescription('');
    setMeetingDate('');
    setMeetingType('All-Staff Briefing');
    setMeetingLocation('');
    setMeetingDuration('');
    setMeetingHostEmail('');
    setMeetingTargetAudience('All Staff');
    setMeetingMandatory(false);
    setMeetingLink('');
    setMeetingAgenda('');
    setMeetingMinutes('');
  };

  const handleAddMeeting = (e) => {
    e.preventDefault();
    if (!meetingTitle || !meetingDate) return;
    const hostUser = users.find(u => u.email === meetingHostEmail);
    const payload = {
      title: meetingTitle.trim(),
      description: meetingDescription.trim(),
      date: meetingDate,
      meetingType,
      location: meetingLocation.trim(),
      duration: meetingDuration.trim(),
      hostEmail: meetingHostEmail || '',
      hostName: hostUser ? `${hostUser.firstName} ${hostUser.lastName} (@${hostUser.robloxUsername})` : '',
      targetAudience: meetingTargetAudience,
      mandatory: meetingMandatory,
      meetingLink: meetingLink.trim(),
      agenda: meetingAgenda.trim(),
      minutes: meetingMinutes.trim()
    };
    if (editingMeetingId) {
      editMeeting(editingMeetingId, payload);
      displaySuccess('Meeting updated!');
    } else {
      addMeeting(payload);
      displaySuccess('Meeting scheduled!');
    }
    resetMeetingForm();
  };

  const startEditMeeting = (mt) => {
    setEditingMeetingId(mt.id);
    setMeetingTitle(mt.title || '');
    setMeetingDescription(mt.description || '');
    setMeetingDate(mt.date || '');
    setMeetingType(mt.meetingType || 'All-Staff Briefing');
    setMeetingLocation(mt.location || '');
    setMeetingDuration(mt.duration || '');
    setMeetingHostEmail(mt.hostEmail || '');
    setMeetingTargetAudience(mt.targetAudience || 'All Staff');
    setMeetingMandatory(Boolean(mt.mandatory));
    setMeetingLink(mt.meetingLink || '');
    setMeetingAgenda(mt.agenda || '');
    setMeetingMinutes(mt.minutes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Emergency Alert Dispatch Handler
  const handleDispatchEmergencyAlert = (e) => {
    e.preventDefault();
    if (!alertMessage.trim()) return;

    const enteredPassword = alertPassword.trim();
    if (enteredPassword !== '2025' && enteredPassword !== 'LumaAirways2025') {
      setAlertPasswordError('Incorrect authorization password. Alert cannot be dispatched.');
      return;
    }

    // Warm up audio context directly during the admin user gesture click
    try {
      getSharedAudioContext();
    } catch {
      // ignore
    }

    setAlertPasswordError('');
    dispatchEmergencyAlert(alertHeader.trim() || 'Emergency Alert', alertMessage.trim(), alertSound);
    displaySuccess(`Emergency alert (${alertHeader}) dispatched system-wide with ${alertSound === 'severe' ? 'LOUD' : 'Standard'} alarm!`);
    setAlertMessage('');
    setAlertPassword('');
  };

  const handleClearEmergencyAlert = () => {
    clearEmergencyAlert();
    displaySuccess('Active emergency alert cleared globally.');
  };

  // Support Tickets Reply Handler
  const handleAdminTicketReply = (e, ticketId) => {
    e.preventDefault();
    const replyText = (adminTicketReplies[ticketId] || '').trim();
    const replyPhotos = Array.isArray(adminTicketReplyPhotos[ticketId]) ? adminTicketReplyPhotos[ticketId] : [];
    if (!replyText && replyPhotos.length === 0) return;
    addTicketComment(ticketId, replyText, replyPhotos);
    setAdminTicketReplies(prev => ({ ...prev, [ticketId]: '' }));
    setAdminTicketReplyPhotos(prev => ({ ...prev, [ticketId]: [] }));
    displaySuccess('Reply added to ticket.');
  };

  // Derived lists
  const pendingUsers = useMemo(() => users.filter(u => !u.approved && u.role !== 'passenger'), [users]);
  const approvedUsers = useMemo(() => users.filter(u => u.approved && u.role !== 'passenger'), [users]);
  const todayDateStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const pendingLoas = useMemo(() => (loaRequests || []).filter(req => req && req.status === 'Pending'), [loaRequests]);
  const activeLoas = useMemo(() => (loaRequests || []).filter(req => {
    if (!req) return false;
    return isLoaActive(req);
  }), [loaRequests]);
  const pastLoas = useMemo(() => (loaRequests || []).filter(req => {
    if (!req) return false;
    if (req.status === 'Denied' || req.status === 'Ended Early' || req.status === 'Completed') return true;
    if (req.status === 'Approved' && !isLoaActive(req)) return true;
    return false;
  }), [loaRequests]);
  const loaStatsByEmail = useMemo(() => {
    const map = {};
    (loaRequests || []).forEach(req => {
      const email = String(req?.userEmail || req?.email || '').toLowerCase().trim();
      if (!email || map[email]) return;
      map[email] = computeUserLoaStats(loaRequests, email);
    });
    return map;
  }, [loaRequests]);
  const pendingFlightLogs = useMemo(() => flightLogs.filter(log => log.status === 'Pending'), [flightLogs]);
  const pendingPasswords = useMemo(() => (passwordResets || []).filter(r => r.status === 'Pending'), [passwordResets]);
  const recentPasswords = useMemo(() => (passwordResets || []).filter(r => r.status === 'Approved' || r.status === 'Completed'), [passwordResets]);

  // Support Tickets list & counters
  const { openTickets, unclaimedTickets, myClaimedTickets, escalatedTickets, closedTickets } = useMemo(() => {
    const open = [], unclaimed = [], mine = [], escalated = [], closed = [];
    tickets.forEach(t => {
      if (t.status === 'Open') {
        open.push(t);
        if (!t.claimedByEmail) unclaimed.push(t);
      }
      if (t.claimedByEmail === currentUser.email && t.status !== 'Closed') mine.push(t);
      if (t.status === 'Escalated') escalated.push(t);
      if (t.status === 'Closed') closed.push(t);
    });
    return { openTickets: open, unclaimedTickets: unclaimed, myClaimedTickets: mine, escalatedTickets: escalated, closedTickets: closed };
  }, [tickets, currentUser.email]);

  const filteredTickets = useMemo(() => {
    let base = tickets;
    if (ticketFilter === 'unclaimed') base = unclaimedTickets;
    else if (ticketFilter === 'mine') base = myClaimedTickets;
    else if (ticketFilter === 'escalated') base = escalatedTickets;
    else if (ticketFilter === 'closed') base = closedTickets;
    const q = ticketSearchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(t => `${t.title || ''} ${t.description || ''} ${t.authorName || ''} ${t.category || ''} ${t.priority || ''} ${t.claimedByName || ''}`.toLowerCase().includes(q));
  }, [ticketFilter, ticketSearchQuery, tickets, unclaimedTickets, myClaimedTickets, escalatedTickets, closedTickets]);

  const groupedInfractions = useMemo(() => {
    const userMap = new Map();
    users.forEach(u => {
      if (u?.email) userMap.set(u.email.toLowerCase(), u);
    });

    const statsMap = computeAllStaffConsequenceStatsMap(infractions, informalSanctions);
    const grouped = {};
    const all = [...infractions, ...informalSanctions];
    for (let i = 0; i < all.length; i++) {
      const inf = all[i];
      if (!inf || !inf.staffEmail) continue;
      const emailKey = inf.staffEmail.toLowerCase().trim();
      if (!grouped[emailKey]) {
        const u = userMap.get(emailKey);
        grouped[emailKey] = {
          name: inf.staffName || (u ? `${u.firstName} ${u.lastName}` : inf.staffEmail),
          email: inf.staffEmail,
          items: [],
          appealCount: 0
        };
      }
      grouped[emailKey].items.push(inf);
      if (inf.appeal?.text) {
        grouped[emailKey].appealCount++;
      }
    }

    return Object.values(grouped).map(group => ({
      ...group,
      stats: statsMap.get(group.email.toLowerCase().trim()) || computeStaffConsequenceStats(group.email, [], [])
    }));
  }, [infractions, informalSanctions, users]);

  const { allDisplayToggles, togglesByGroup, toggleGroups } = useMemo(() => {
    const extraConfigKeys = Object.keys(pageConfig || {}).filter(k => !KNOWN_PAGE_KEYS.has(k));
    const all = [
      ...PAGE_TOGGLES_DEF,
      ...extraConfigKeys.map(k => ({
        key: k,
        label: k.replace(/([A-Z])/g, ' $1').trim(),
        group: 'Other Pages'
      }))
    ];
    const groups = Array.from(new Set(all.map(t => t.group)));
    const byGroup = {};
    groups.forEach(g => {
      byGroup[g] = all.filter(t => t.group === g);
    });
    return { allDisplayToggles: all, togglesByGroup: byGroup, toggleGroups: groups };
  }, [pageConfig]);

  const pendingHonorRequests = useMemo(
    () => (honorRequests || []).filter(r => r.status === 'Pending').sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
    [honorRequests]
  );

  const isSuperAdmin = currentUser.email === superAdminEmail;


  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeSubTab]);

  const navSections = [
    {
      label: 'People & Access',
      items: [
        { id: 'approvals', title: 'Approvals', desc: 'Review and approve or reject incoming staff registrations.', icon: UserCheck, color: '#6366f1', badge: pendingUsers.length, alert: pendingUsers.length > 0 },
        { id: 'staffManagement', title: 'Staff Management', desc: 'Manage staff roles, custom titles, Honors, and account standing.', icon: Users, color: '#38bdf8', badge: approvedUsers.length },
        { id: 'honors', title: 'Honors', desc: 'Accept or decline Honor requests and award Luma badges to staff.', icon: Award, color: '#10b981', badge: pendingHonorRequests.length, alert: pendingHonorRequests.length > 0 },
        { id: 'passwords', title: 'Passwords', desc: 'Issue temporary passwords for staff password reset requests.', icon: Key, color: '#f59e0b', badge: pendingPasswords.length, alert: pendingPasswords.length > 0 }
      ]
    },
    {
      label: 'Discipline',
      items: [
        { id: 'infractions', title: 'Consequences', desc: 'Log consequences, track staff records, and respond to appeals.', icon: ShieldAlert, color: '#f43f5e' },
        { id: 'detention_register', title: 'Detention Register', desc: 'Track, mark attendance, and reschedule staff detentions.', icon: Clock, color: '#f59e0b' }
      ]
    },
    {
      label: 'Flight Operations',
      items: [
        { id: 'flights', title: 'Schedule', desc: 'Create, edit, lock, and coordinate upcoming airline flights.', icon: Plane, color: '#3b82f6', badge: flights.length },
        { id: 'flight_register', title: 'Flight Register', desc: 'Review attendance registers and flight logs submitted by crew.', icon: ClipboardList, color: '#10b981', aliases: ['flight_logs'] },
        { id: 'flight_quotas', title: 'Flight Quotas', desc: 'Monitor staff flight quota progress and cycle resets.', icon: Target, color: '#8b5cf6' },
        { id: 'loas', title: 'LOAs', desc: 'Review pending, active, and completed Leave of Absence requests.', icon: Calendar, color: '#60a5fa', badge: pendingLoas.length, alert: pendingLoas.length > 0 }
      ]
    },
    {
      label: 'Comms & Support',
      items: [
        { id: 'announcements', title: 'Announcements', desc: 'Publish, pin, edit announcements, and trigger screen takeovers.', icon: MessageSquare, color: '#a855f7', badge: announcements?.length || 0 },
        { id: 'events', title: 'Events', desc: 'Schedule and manage upcoming staff events & RSVPs.', icon: Calendar, color: '#10b981', badge: events?.length || 0 },
        { id: 'meetings', title: 'Meetings', desc: 'Schedule briefings, agendas, minutes, and attendance.', icon: Calendar, color: '#38bdf8', badge: meetings?.length || 0 },
        { id: 'tickets', title: 'Support Tickets', desc: 'Claim, reply to, escalate, and close staff support tickets.', icon: LifeBuoy, color: '#f43f5e', badge: unclaimedTickets.length > 0 ? `${unclaimedTickets.length} new` : tickets.length, alert: unclaimedTickets.length > 0 },
        { id: 'tasks', title: 'Tasks', desc: 'Assign, prioritize, edit, and track staff tasks & due dates.', icon: CheckSquare, color: '#14b8a6', badge: (tasks || []).filter(t => t.status !== 'Completed').length }
      ]
    },
    {
      label: 'System',
      items: [
        { id: 'analytics', title: 'Server Analytics', desc: 'Monitor staff activity, logs, department mix, and ticket health.', icon: BarChart2, color: '#818cf8' },
        { id: 'status', title: 'System Status', desc: 'Configure banners, maintenance mode, page visibility, and version lock.', icon: Settings, color: '#06b6d4' },
        { id: 'emergencyAlert', title: 'Emergency Alert', desc: 'Send or clear a portal-wide emergency alert.', icon: AlertOctagon, color: '#ef4444', isDanger: true }
      ]
    }
  ];

  const activeNavMeta = navSections
    .flatMap(s => s.items)
    .find(item => item.id === activeSubTab || item.aliases?.includes(activeSubTab)) || navSections[0].items[0];
  const ActiveSectionIcon = activeNavMeta.icon;

  return (
    <div className="admin-shell">
      {/* Executive Command Header */}
      <div className="admin-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.25) 0%, rgba(56, 189, 248, 0.2) 100%)',
            border: '1px solid rgba(129, 140, 248, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Shield size={22} color="#818cf8" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: 'var(--color-text-main)', letterSpacing: '-0.02em' }}>
                Admin Dashboard
              </h2>
              <span className="badge badge-admin">{currentUser?.siteRole || 'Admin'}</span>
            </div>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
              {approvedUsers.length} active staff · {flights.length} scheduled flights · V{CURRENT_APP_VERSION}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {emergencyAlertConfig?.isActive && (
            <button
              type="button"
              onClick={() => setActiveSubTab('emergencyAlert')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 14px',
                borderRadius: '10px',
                border: '1px solid rgba(239, 68, 68, 0.55)',
                background: 'rgba(239, 68, 68, 0.18)',
                color: '#fca5a5',
                fontWeight: '700',
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              <AlertOctagon size={15} color="#ef4444" />
              <span>EMERGENCY LIVE</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick KPI Action Strip */}
      <div className="admin-kpi-grid">
        {[
          { tab: 'approvals', label: 'Pending Approvals', value: pendingUsers.length, icon: UserCheck, color: '#818cf8', bg: 'rgba(99, 102, 241, 0.14)' },
          { tab: 'loas', label: 'Pending LOAs', value: pendingLoas.length, icon: Calendar, color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
          { tab: 'tickets', label: 'Unclaimed Tickets', value: unclaimedTickets.length, icon: LifeBuoy, color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.14)' },
          { tab: 'passwords', label: 'Password Resets', value: pendingPasswords.length, icon: Key, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' },
          { tab: 'flights', label: 'Scheduled Flights', value: flights.length, icon: Plane, color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)' }
        ].map((kpi) => {
          const KpiIcon = kpi.icon;
          const isActive = activeSubTab === kpi.tab;
          return (
            <button
              key={kpi.tab}
              type="button"
              onClick={() => setActiveSubTab(kpi.tab)}
              className={`admin-kpi-card ${isActive ? 'is-active' : ''}`}
            >
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: kpi.bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <KpiIcon size={18} color={kpi.color} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '1.25rem', fontWeight: '800', lineHeight: 1.1, color: 'var(--color-text-main)' }}>
                  {kpi.value}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '2px' }}>
                  {kpi.label}
                </div>
              </div>
            </button>
          );
        })}
      </div>

    <div className="admin-layout" style={styles.layoutContainer}>
      {/* Categorized Sidebar Navigation */}
      <div className="admin-sidebar" style={styles.sidebar}>
        {navSections.map((section) => (
          <React.Fragment key={section.label}>
            <div className="admin-nav-group-label">{section.label}</div>
            {section.items.map((item) => {
              const NavIcon = item.icon;
              const isActive = activeSubTab === item.id || item.aliases?.includes(activeSubTab);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSubTab(item.id)}
                  className={`admin-nav-btn ${isActive ? 'is-active' : ''} ${item.isDanger ? 'is-danger' : ''}`}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <NavIcon size={16} color={item.isDanger ? (emergencyAlertConfig?.isActive ? '#ef4444' : '#f87171') : (isActive ? '#818cf8' : item.color)} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</span>
                  </span>
                  {item.isDanger && emergencyAlertConfig?.isActive ? (
                    <span style={{
                      fontSize: '0.65rem',
                      background: '#ef4444',
                      color: '#ffffff',
                      padding: '2px 6px',
                      borderRadius: '999px',
                      fontWeight: '800'
                    }}>
                      LIVE
                    </span>
                  ) : (item.badge !== undefined && item.badge !== null && (
                    <span className={`admin-nav-pill ${item.alert ? 'is-alert' : ''}`}>
                      {item.badge}
                    </span>
                  ))}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      <div className="admin-main-content" style={styles.mainContent}>
      {/* Active Section Banner */}
      <div className="admin-section-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: `${activeNavMeta.color}1f`,
            border: `1px solid ${activeNavMeta.color}40`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <ActiveSectionIcon size={18} color={activeNavMeta.color} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
              {activeNavMeta.title}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
              {activeNavMeta.desc}
            </p>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="admin-toast" role="status">
          <CheckCircle2 size={18} color="#34d399" />
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            style={{ background: 'transparent', border: 'none', color: '#a7f3d0', cursor: 'pointer', padding: '2px', display: 'flex' }}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div key={activeSubTab} className="admin-tab-stage">

      {/* Sub Tab: Approvals */}
      {activeSubTab === 'approvals' && (
<div id="section-approvals">
        <div style={styles.panelSection}>
          <h3 style={styles.panelTitle}>Pending User Registrations</h3>
          {pendingUsers.length === 0 ? (
            <div style={styles.emptyGrid}><UserCheck size={36} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No pending user accounts.</p></div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Name &amp; Rank</th>
                    <th style={styles.th}>Email</th>
                    <th style={styles.th}>Assign Rank / Role</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingUsers.map(user => {
                    const requestedRank = user.customRole || user.requestedRank || user.department || 'Staff';
                    const draftRank = approvalRankInputs[user.email] !== undefined ? approvalRankInputs[user.email] : requestedRank;
                    const draftSiteRole = approvalSiteRoleInputs[user.email] || user.siteRole || 'Staff';
                    return (
                      <tr key={user.email} style={styles.trBody}>
                        <td style={styles.td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong>{user.firstName} {user.lastName}</strong>
                            <span
                              className="badge rank-role-pill"
                              style={{ fontSize: '0.72rem' }}
                              title="Requested rank on signup"
                            >
                              {requestedRank}
                            </span>
                          </div>
                          @{user.robloxUsername}
                        </td>
                        <td style={styles.td}>{user.email}</td>
                        <td style={styles.td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <input
                              type="text"
                              value={draftRank}
                              onChange={(e) => setApprovalRankInputs(prev => ({ ...prev, [user.email]: e.target.value }))}
                              placeholder="Rank / Role"
                              className="input-field"
                              style={{ width: '150px', padding: '6px 9px', fontSize: '0.84rem' }}
                              aria-label={`Rank for ${user.firstName}`}
                            />
                            <select
                              value={draftSiteRole}
                              onChange={(e) => setApprovalSiteRoleInputs(prev => ({ ...prev, [user.email]: e.target.value }))}
                              className="input-field"
                              style={{ padding: '6px 8px', fontSize: '0.84rem' }}
                              aria-label={`Permission role for ${user.firstName}`}
                            >
                              <option value="Staff">Staff</option>
                              <option value="Moderator">Moderator</option>
                              {getRankWeight(currentUser) >= 60 && (
                                <option value="Admin">Admin</option>
                              )}
                            </select>
                          </div>
                        </td>
                        <td style={styles.td}>
                          <div style={styles.actionRow}>
                            <button
                              type="button"
                              onClick={() => {
                                approveUser(user.email, draftRank.trim() || 'Staff', draftSiteRole);
                                displaySuccess(`Approved ${user.firstName} as ${draftRank.trim() || 'Staff'} (${draftSiteRole})!`);
                              }}
                              className="btn-success"
                              style={styles.actionMiniBtn}
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button type="button" onClick={() => {rejectUser(user.email); displaySuccess('User rejected.');}} className="btn-danger" style={styles.actionMiniBtn}><X size={14} /> Reject</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      )}
      {/* Sub Tab: Infractions */}
      {activeSubTab === 'infractions' && (
<div id="section-infractions">
        <div style={styles.panelSection}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px'}}>
            <h3 style={styles.panelTitle}>Staff Consequences</h3>
            <div style={{ display: 'flex', gap: '12px', flex: 1, minWidth: '220px', maxWidth: '400px' }}>
              <input 
                type="text" 
                placeholder="Search staff..." 
                value={consequencesSearchQuery} 
                onChange={(e) => setConsequencesSearchQuery(e.target.value)} 
                className="input-field" 
                style={{ width: '100%' }} 
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShowConsequenceBoard(true)}
                style={{ padding: '10px 16px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}
              >
                <ClipboardList size={16} /> Consequence Board
              </button>
              <button type="button" className="btn-danger" onClick={() => setShowInfractionModal(true)} style={{padding: '10px 16px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap'}}>
                <ShieldAlert size={16} /> Log New Consequence
              </button>
            </div>
          </div>

          
          <div style={{ padding: '20px', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)', marginBottom: '24px' }}>
            <h3 style={{...styles.panelTitle, color: '#ef4444', marginBottom: '16px'}}>Active Suspensions</h3>
            {approvedUsers.filter(u => u.suspendedUntil && new Date(u.suspendedUntil).getTime() > Date.now()).length === 0 ? (
              <p style={{color: '#9ca3af', margin: 0}}>No staff are currently suspended.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                {approvedUsers.filter(u => u.suspendedUntil && new Date(u.suspendedUntil).getTime() > Date.now()).map(user => {
                  const latestSuspensionInf = (infractions || [])
                    .filter(inf => inf && inf.staffEmail?.toLowerCase().trim() === user.email?.toLowerCase().trim() && (inf.type?.startsWith('C5') || inf.type?.toLowerCase().includes('suspension')) && inf.appeal)
                    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))[0];
                  const latestAppeal = latestSuspensionInf?.appeal || user.suspensionAppeal;
                  return (
                  <div key={user.email} style={{ background: 'rgba(0,0,0,0.2)', padding: '14px', borderRadius: '10px', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                      <div>
                        <strong style={{ color: '#fff' }}>{user.firstName} {user.lastName}</strong>
                        <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '4px' }}>Until: {new Date(user.suspendedUntil).toLocaleString()}</div>
                      </div>
                      <button 
                        onClick={() => { unsuspendUser(user.email); displaySuccess('User unsuspended.'); }} 
                        className="btn-success" 
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                      >
                        Lift
                      </button>
                    </div>
                    {latestAppeal?.text && (
                      <AppealSection
                        appeal={latestAppeal}
                        infId={latestSuspensionInf?.id || latestSuspensionInf?._firebaseKey || null}
                        staffEmail={user.email}
                        canManage={true}
                        onReply={replyToInfractionAppeal}
                        onStatusChange={updateAppealStatus}
                        compact={true}
                      />
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {groupedInfractions.length === 0 ? (
              <p style={{padding: '20px', color: '#9ca3af', textAlign: 'center'}}>No consequences logged.</p>
            ) : (
              groupedInfractions.filter(group => `${group.name} ${group.email}`.toLowerCase().includes(consequencesSearchQuery.toLowerCase())).map(group => (
                <div key={group.email} className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
                  <div 
                    style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', cursor: 'pointer', background: 'rgba(255,255,255,0.03)', transition: 'background 0.2s' }}
                    onClick={() => setExpandedInfractions(prev => ({ ...prev, [group.email]: !prev[group.email] }))}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4 style={{ color: 'var(--color-text-main)', margin: 0, fontSize: '1.05rem', fontWeight: '700' }}>{group.name}</h4>
                        {group.stats?.totalPoints >= 35 && (
                          <span style={{ background: '#ef4444', color: '#fff', fontSize: '0.68rem', fontWeight: '800', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>
                            Terminated
                          </span>
                        )}
                        {group.appealCount > 0 && (
                          <span style={{ background: 'rgba(59, 130, 246, 0.18)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.35)', fontSize: '0.68rem', fontWeight: '700', padding: '2px 7px', borderRadius: '999px' }}>
                            {group.appealCount} Appeal{group.appealCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '0.85rem', color: '#94a3af' }}>{group.email}</span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {/* Total Consequence Points pill */}
                      <span style={{
                        background: group.stats?.totalPoints >= 30 ? 'rgba(239, 68, 68, 0.2)' : group.stats?.totalPoints >= 18 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                        color: group.stats?.totalPoints >= 30 ? '#ef4444' : group.stats?.totalPoints >= 18 ? '#f59e0b' : '#60a5fa',
                        border: `1px solid ${group.stats?.totalPoints >= 30 ? 'rgba(239, 68, 68, 0.4)' : group.stats?.totalPoints >= 18 ? 'rgba(245, 158, 11, 0.4)' : 'rgba(59, 130, 246, 0.4)'}`,
                        padding: '4px 10px',
                        borderRadius: '8px',
                        fontSize: '0.82rem',
                        fontWeight: '700'
                      }}>
                        {group.stats?.totalPoints || 0} / 35 Points
                      </span>

                      {/* C1 - C2 Warnings */}
                      <span style={{
                        background: 'rgba(59, 130, 246, 0.12)',
                        color: '#60a5fa',
                        border: '1px solid rgba(59, 130, 246, 0.25)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: '600'
                      }}>
                        {group.stats?.c1c2CombinedCount || 0} C1-2s
                      </span>

                      {/* C3 Informal */}
                      <span style={{
                        background: 'rgba(234, 179, 8, 0.12)',
                        color: '#eab308',
                        border: '1px solid rgba(234, 179, 8, 0.25)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: '600'
                      }}>
                        {group.stats?.c3Count || 0} C3s
                      </span>

                      {/* C4 Detentions */}
                      <span style={{
                        background: 'rgba(245, 158, 11, 0.12)',
                        color: '#f59e0b',
                        border: '1px solid rgba(245, 158, 11, 0.25)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: '600'
                      }}>
                        {group.stats?.c4Count || 0} C4s
                      </span>

                      {/* C5 Suspensions */}
                      <span style={{
                        background: 'rgba(239, 68, 68, 0.12)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: '600'
                      }}>
                        {group.stats?.c5Count || 0} C5s
                      </span>

                      {/* C6 Behavioral Courses */}
                      <span style={{
                        background: 'rgba(168, 85, 247, 0.12)',
                        color: '#c084fc',
                        border: '1px solid rgba(168, 85, 247, 0.28)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: '600'
                      }}>
                        {group.stats?.c6Count || 0} C6s
                      </span>
                    </div>
                  </div>
                  
                  {expandedInfractions[group.email] && (
                    <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                      <div style={styles.tableWrapper}>
                        <table style={styles.table}>
                          <thead>
                            <tr style={styles.trHead}>
                              <th style={styles.th}>Level</th>
                              <th style={styles.th}>Message & Appeal</th>
                              <th style={styles.th}>Logged By & Date</th>
                              <th style={styles.th}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.items.map(inf => {
                              const isInformal = !inf.type && inf.reason;
                              const isC6 = isC6Consequence(inf.type);
                              const isC5 = inf.type?.startsWith('C5') || inf.type?.toLowerCase().includes('suspension');
                              const isC4 = inf.type?.startsWith('C4') || inf.type?.toLowerCase().includes('detention');
                              const isC3 = isInformal || inf.type?.startsWith('C3') || inf.type?.toLowerCase().includes('informal');
                              const isC2 = inf.type?.startsWith('C2');
                              const isC1 = inf.type?.startsWith('C1');

                              const badgeBg = isC6
                                ? 'rgba(168, 85, 247, 0.18)'
                                : isC5 
                                ? 'rgba(239, 68, 68, 0.18)' 
                                : isC4 
                                ? 'rgba(245, 158, 11, 0.18)' 
                                : isC3 
                                ? 'rgba(234, 179, 8, 0.18)' 
                                : 'rgba(59, 130, 246, 0.18)';
                              const badgeColor = isC6 ? '#c084fc' : isC5 ? '#ef4444' : isC4 ? '#f59e0b' : isC3 ? '#eab308' : '#60a5fa';
                              const badgeBorder = isC6 ? 'rgba(168, 85, 247, 0.35)' : isC5 ? 'rgba(239, 68, 68, 0.35)' : isC4 ? 'rgba(245, 158, 11, 0.35)' : isC3 ? 'rgba(234, 179, 8, 0.35)' : 'rgba(59, 130, 246, 0.35)';
                              const displayType = isInformal ? 'C3 Informal Sanction' : (inf.type || 'C1 Warning');

                              return (
                              <tr key={inf.id} style={styles.trBody}>
                                <td style={styles.td}>
                                  <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '4px' }}>
                                    <span style={{
                                      ...styles.infractionBadge, 
                                      background: badgeBg, 
                                      color: badgeColor,
                                      borderColor: badgeBorder
                                    }}>
                                      {displayType}
                                    </span>
                                    {inf.isEscalation && (
                                      <span style={{ fontSize: '0.68rem', color: '#fb923c', fontWeight: '700' }}>
                                        Escalated
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td style={styles.td}>
                                  <div style={{ marginBottom: '6px', lineHeight: '1.4' }}>{isInformal ? inf.reason : inf.mainMessage}</div>
                                  {(isC4 || isC6) && (
                                    <div style={{ fontSize: '0.8rem', color: isC6 ? '#d8b4fe' : '#fcd34d', margin: '4px 0', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                      <Clock size={13} />
                                      <span>
                                        <strong>{isC6 ? 'Behavioral Course:' : 'Detention:'}</strong> {inf.detentionLocation || (isC6 ? 'Behavioral Course' : 'Hall')} &bull; {inf.detentionDate} &bull; {formatUpcomingSanctionTime(inf.detentionTime, inf.type)} (Status: {inf.detentionStatus || 'Scheduled'})
                                      </span>
                                      {isC6 && inf.detentionStatus !== 'Passed' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const nextAllowed = !inf.courseUnlocked;
                                            setBehavioralCourseAccess(inf.id || inf._firebaseKey, nextAllowed);
                                            displaySuccess(nextAllowed ? `Allowed C6 Behavioral Course access for ${group.name}.` : `Locked C6 Behavioral Course access for ${group.name}.`);
                                          }}
                                          className={inf.courseUnlocked ? 'btn-secondary' : 'btn-primary'}
                                          style={{ padding: '3px 8px', fontSize: '0.74rem', borderRadius: '6px' }}
                                        >
                                          {inf.courseUnlocked ? 'Access Allowed (Lock)' : 'Allow Access'}
                                        </button>
                                      )}
                                    </div>
                                  )}
                                  {inf.appeal && (
                                    <AppealSection
                                      appeal={inf.appeal}
                                      infId={inf.id || inf._firebaseKey}
                                      staffEmail={inf.staffEmail}
                                      canManage={true}
                                      onReply={replyToInfractionAppeal}
                                      onStatusChange={updateAppealStatus}
                                      compact={true}
                                    />
                                  )}
                                  {inf.confidentialMessage && <div style={styles.confidentialNote}>Admin note: {inf.confidentialMessage}</div>}
                                </td>
                                <td style={styles.td}>
                                  <div>{isInformal ? inf.issuedByName : (inf.issuedByName || inf.adminName || 'Admin')}</div>
                                  <div style={{ fontSize: '0.78rem', color: '#9ca3af' }}>{isInformal ? new Date(inf.timestamp).toLocaleDateString() : (inf.date || new Date(inf.timestamp || Date.now()).toLocaleDateString())}</div>
                                </td>
                                <td style={styles.td}>
                                  <button type="button" onClick={() => isInformal ? deleteInformalSanction(inf.id) : deleteInfraction(inf.id)} className="btn-danger" style={styles.actionMiniBtn}>
                                    <Trash2 size={14} /> Remove
                                  </button>
                                </td>
                              </tr>
                            )})}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      )}

      {/* Sub Tab: Detention Register */}
      {activeSubTab === 'detention_register' && (
      <div id="section-detention_register">
        <div style={styles.panelSection}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
            <div>
              <h3 style={styles.panelTitle}>Detention & Behavioral Course Register</h3>
              <p style={{ color: '#9ca3af', fontSize: '0.9rem', margin: '4px 0 0 0' }}>
                Manage scheduled C4 detentions (C4A 20 min, C4B 40 min) and C6 Behavioral Courses starting from 17:15 (5:15 PM). Pass completes the sanction on log; failing a C4 escalates to C4B or 2-day C5A suspension.
              </p>
            </div>

            {/* Next 7 Days Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Select Date:</label>
              <select
                value={detentionDateFilter}
                onChange={(e) => setDetentionDateFilter(e.target.value)}
                className="input-field"
                style={{ minWidth: '220px', padding: '10px 14px', borderRadius: '10px' }}
              >
                <option value="all">All Scheduled Detentions</option>
                {Array.from({ length: 7 }).map((_, i) => {
                  const d = new Date();
                  d.setDate(d.getDate() + i);
                  const dateStr = d.toISOString().split('T')[0];
                  const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
                  return (
                    <option key={dateStr} value={dateStr}>
                      {i === 0 ? `Today (${label})` : i === 1 ? `Tomorrow (${label})` : label}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Detention List */}
          {(() => {
            const filteredDetentions = infractions.filter(inf => {
              const isDetention = inf.type?.startsWith('C4') || isC6Consequence(inf.type) || inf.detentionStatus;
              if (!isDetention) return false;
              if (detentionDateFilter === 'all') return true;
              return inf.detentionDate === detentionDateFilter;
            });

            if (filteredDetentions.length === 0) {
              return (
                <div style={styles.emptyGrid}>
                  <Clock size={40} color="rgba(255,255,255,0.15)" />
                  <p style={styles.emptyText}>No scheduled C4 detentions or C6 courses for {new Date(detentionDateFilter).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}.</p>
                </div>
              );
            }

            return (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.trHead}>
                      <th style={styles.th}>Staff Member</th>
                      <th style={styles.th}>Sanction Level</th>
                      <th style={styles.th}>Location & Time</th>
                      <th style={styles.th}>Reason</th>
                      <th style={styles.th}>Status</th>
                      <th style={{ ...styles.th, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDetentions.map(item => {
                      const isPassed = item.detentionStatus === 'Passed';
                      const isFailed = item.detentionStatus === 'Failed';
                      const isScheduled = !isPassed && !isFailed;
                      const isC6 = isC6Consequence(item.type);
                      const isC4b = item.type?.includes('C4B') || item.type?.toLowerCase().includes('40m');
                      const resolvedTime = formatUpcomingSanctionTime(item.detentionTime, item.type);

                      return (
                        <tr key={item.id} style={styles.trBody}>
                          <td style={styles.td}>
                            <strong>{item.staffName}</strong><br />
                            <span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>{item.staffEmail}</span>
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{
                                ...styles.infractionBadge,
                                background: isC6 ? 'rgba(168, 85, 247, 0.2)' : isC4b ? 'rgba(245, 158, 11, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                                color: isC6 ? '#c084fc' : isC4b ? '#f59e0b' : '#60a5fa',
                                borderColor: isC6 ? 'rgba(168, 85, 247, 0.4)' : isC4b ? 'rgba(245, 158, 11, 0.4)' : 'rgba(59, 130, 246, 0.4)'
                              }}>
                                {isC6 ? 'C6 Course' : isC4b ? 'C4B (40m)' : 'C4A (20m)'}
                              </span>
                              {item.isEscalation && (
                                <span style={{
                                  background: 'rgba(239, 68, 68, 0.15)',
                                  color: '#ef4444',
                                  fontSize: '0.72rem',
                                  fontWeight: '700',
                                  padding: '2px 6px',
                                  borderRadius: '4px'
                                }}>
                                  Escalated
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div><strong>{item.detentionLocation || (isC6 ? 'Behavioral Course' : 'Hall')}</strong></div>
                            <span style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
                              {resolvedTime}
                            </span>
                          </td>
                          <td style={styles.td}>
                            <div style={{ maxWidth: '300px', fontSize: '0.88rem' }}>{item.mainMessage}</div>
                          </td>
                          <td style={styles.td}>
                            {isPassed && (
                              <span style={{ color: '#10b981', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Check size={14} /> {isC6 && item.courseCompleted ? 'Passed (Course Completed)' : 'Passed (Complete)'}
                              </span>
                            )}
                            {isFailed && (
                              <span style={{ color: '#ef4444', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <X size={14} /> Failed & Escalated
                              </span>
                            )}
                            {isScheduled && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <span style={{ color: isC6 ? '#c084fc' : '#f59e0b', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <Clock size={14} /> Scheduled
                                </span>
                                {isC6 && (
                                  <span style={{ fontSize: '0.72rem', fontWeight: '700', color: item.courseUnlocked ? '#34d399' : '#94a3b8' }}>
                                    {item.courseUnlocked ? 'Course Access Allowed' : 'Locked (Needs Meeting)'}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td style={{ ...styles.td, textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {isScheduled ? (
                                <>
                                  {isC6 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextAllowed = !item.courseUnlocked;
                                        setBehavioralCourseAccess(item.id || item._firebaseKey, nextAllowed);
                                        displaySuccess(nextAllowed ? `Allowed C6 Behavioral Course access for ${item.staffName}.` : `Locked C6 Behavioral Course access for ${item.staffName}.`);
                                      }}
                                      className={item.courseUnlocked ? 'btn-secondary' : 'btn-primary'}
                                      style={{
                                        ...styles.loaActionBtn,
                                        background: item.courseUnlocked ? undefined : 'linear-gradient(135deg, #a855f7, #7e22ce)'
                                      }}
                                      title={item.courseUnlocked ? 'Lock course access' : 'Allow staff member into C6 course'}
                                    >
                                      {item.courseUnlocked ? <Lock size={14} /> : <Check size={14} />}
                                      {item.courseUnlocked ? 'Lock Access' : 'Allow Access'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      passDetention(item.id);
                                      displaySuccess(`Passed ${isC6 ? 'C6 Behavioral Course' : 'detention'} for ${item.staffName}. Marked as Complete.`);
                                    }}
                                    className="btn-success"
                                    style={styles.loaActionBtn}
                                    title="Mark Passed (Complete)"
                                  >
                                    <Check size={14} /> Pass
                                  </button>
                                  {!isC6 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (window.confirm(`Fail detention for ${item.staffName}? This will escalate to ${isC4b ? '2-day C5A Suspension' : 'C4B (40m detention)'}.`)) {
                                          const res = failDetention(item.id);
                                          const escalatedTo = isC4b ? 'C5A - 2 Day Suspension' : 'C4B - 40m Detention';
                                          const updatedStats = computeStaffConsequenceStats(item.staffEmail, infractions, informalSanctions, escalatedTo);
                                          displaySuccess(`Failed detention for ${item.staffName}. Escalated to ${escalatedTo}! Consequence points: ${updatedStats.totalPoints}/35 points.`);
                                        }
                                      }}
                                      className="btn-danger"
                                      style={styles.loaActionBtn}
                                      title="Mark Failed & Escalate"
                                    >
                                      <X size={14} /> Fail
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRescheduleModalItem(item);
                                      setRescheduleNewDate(item.detentionDate || detentionDateFilter);
                                      setRescheduleNewTime(resolvedTime);
                                      setRescheduleNewLocation(item.detentionLocation || (isC6 ? 'Behavioral Course' : 'Hall'));
                                    }}
                                    className="btn-secondary"
                                    style={{ ...styles.loaActionBtn, color: 'var(--color-text-main)' }}
                                    title="Reschedule"
                                  >
                                    Reschedule
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRescheduleModalItem(item);
                                    setRescheduleNewDate(item.detentionDate || detentionDateFilter);
                                    setRescheduleNewTime(resolvedTime);
                                    setRescheduleNewLocation(item.detentionLocation || (isC6 ? 'Behavioral Course' : 'Hall'));
                                  }}
                                  className="btn-secondary"
                                  style={{ ...styles.loaActionBtn, color: 'var(--color-text-main)' }}
                                  title="Reschedule"
                                >
                                  Reschedule
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      </div>

      )}
      {/* Sub Tab: Staff Management */}
      {activeSubTab === 'staffManagement' && (
      <div id="section-staffManagement">
        <div style={styles.panelSection}>
          <h3 style={styles.panelTitle}>Staff Management</h3>
          <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
            <input 
              type="text" 
              placeholder="Search staff..." 
              value={staffSearchQuery} 
              onChange={(e) => setStaffSearchQuery(e.target.value)} 
              className="input-field" 
              style={{ width: '100%', maxWidth: '300px' }} 
            />
          </div>
          {!(currentUser?.siteRole === 'Admin' || currentUser?.siteRole === 'Owner' || currentUser?.email?.toLowerCase() === 'evanm.100000@gmail.com') && (
            <div style={styles.securityAlert}><ShieldAlert size={18} /><span>NOTE: You do not have permission to modify account roles.</span></div>
          )}
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>Staff Member</th>
                  <th style={styles.th}>Role & Permissions</th>
                  <th style={styles.th}>Honors</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {approvedUsers.filter(user => `${user.firstName} ${user.lastName} ${user.email}`.toLowerCase().includes(staffSearchQuery.toLowerCase())).map(user => {
                  const isSuspended = user.suspendedUntil && new Date(user.suspendedUntil).getTime() > Date.now();
                  const lowerUserEmail = (user.email || '').toLowerCase().trim();
                  const safeUserEmail = lowerUserEmail.replace(/\./g, ',');
                  const presence = onlineUsers?.[safeUserEmail] || onlineUsers?.[lowerUserEmail];
                  const isLoggedIn = Boolean(presence?.isOnline);
                  const isIdleSession = isLoggedIn && presence?.state === 'idle';
                  const canKickUser = isLoggedIn && lowerUserEmail !== (currentUser?.email || '').toLowerCase().trim() && canTakeAction(currentUser, user);
                  return (
                    <tr key={user.email} style={styles.trBody}>
                      <td style={styles.td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong>{user.firstName} {user.lastName}</strong>
                          {isLoggedIn && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '2px 7px',
                                borderRadius: '999px',
                                fontSize: '0.7rem',
                                fontWeight: '700',
                                background: isIdleSession ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)',
                                color: isIdleSession ? '#fbbf24' : '#34d399',
                                border: `1px solid ${isIdleSession ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                              }}
                              title={isIdleSession ? 'Logged in (Idle / Away)' : 'Currently Logged In'}
                            >
                              <span
                                style={{
                                  width: '6px',
                                  height: '6px',
                                  borderRadius: '50%',
                                  background: isIdleSession ? '#fbbf24' : '#10b981',
                                }}
                              />
                              {isIdleSession ? 'Idle' : 'Logged In'}
                            </span>
                          )}
                        </div>
                        {user.email}
                        {isSuspended && <div style={{color: '#ef4444', fontSize: '0.8rem', marginTop: '4px'}}>Suspended until: {new Date(user.suspendedUntil).toLocaleString()}</div>}
                      </td>
                      <td style={styles.td}>
                        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                          <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                            {user.siteRole === 'Owner' ? <span className="badge badge-admin" style={{background: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.5)'}}>Owner</span> : 
                             user.siteRole === 'Admin' ? <span className="badge badge-admin">Admin</span> : 
                             user.siteRole === 'Moderator' ? <span className="badge badge-admin" style={{background: 'rgba(52, 211, 153, 0.2)', color: '#34d399', border: '1px solid rgba(52, 211, 153, 0.5)'}}>Moderator</span> : 
                             <span className="badge">Staff</span>}
                            
                            <select 
                              value={user.siteRole || 'Staff'} 
                              onChange={(e) => {
                                changeSiteRole(user.email, e.target.value); 
                                displaySuccess('Role updated');
                              }}
                              className="input-field"
                              style={{padding: '4px', fontSize: '0.85rem'}}
                              disabled={!canTakeAction(currentUser, user)}
                            >
                              <option value="Staff">Staff</option>
                              <option value="Moderator">Moderator</option>
                              {getRankWeight(currentUser) >= 60 && (
                                <option value="Admin">Admin</option>
                              )}
                              {getRankWeight(currentUser) >= 80 && (
                                <option value="Owner">Owner</option>
                              )}
                            </select>
                          </div>
                          <div style={{display: 'flex', gap: '8px'}}>
                            <input type="text" placeholder={user.customRole || "Custom Role"} value={roleInputs[user.email] !== undefined ? roleInputs[user.email] : user.customRole} onChange={e => setRoleInputs({...roleInputs, [user.email]: e.target.value})} className="input-field" style={{width: '120px', padding: '6px'}} />
                            <button type="button" onClick={() => handleSetRole(user.email)} className="btn-primary" style={{padding: '6px 10px', borderRadius: '6px'}}>Save</button>
                          </div>
                        </div>
                      </td>
                      <td style={styles.td}>
                        {(() => {
                          const staffHonors = getUserHonorsList(user);
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                {staffHonors.slice(0, 4).map(h => {
                                  const badge = getBadgeById(h.badgeId);
                                  return badge ? <HonorBadgeIcon key={badge.id} badge={badge} size={24} /> : null;
                                })}
                                {staffHonors.length > 4 && (
                                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                                    +{staffHonors.length - 4}
                                  </span>
                                )}
                                {staffHonors.length === 0 && (
                                  <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>No badges</span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setHonorAwardStaffEmail(user.email);
                                  setActiveSubTab('honors');
                                }}
                                className="btn-secondary"
                                style={{ padding: '4px 9px', fontSize: '0.74rem', alignSelf: 'flex-start' }}
                              >
                                Award Badge
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                      <td style={styles.td}>
                        <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                          <button type="button" onClick={() => {
                            if (window.confirm(`Log Missed Flight for ${user.firstName}?`)) {
                              logMissedFlight(user.email);
                              displaySuccess('Missed flight logged.');
                            }
                          }} className="btn-secondary" style={{padding: '6px 10px', fontSize: '0.8rem'}}>
                            Missed Flight
                          </button>

                          {isSuspended && (
                            <button type="button" disabled={!canTakeAction(currentUser, user)} onClick={() => {unsuspendUser(user.email); displaySuccess('User unsuspended.');}} className="btn-success" style={{padding: '6px 10px', fontSize: '0.8rem', opacity: (!canTakeAction(currentUser, user)) ? 0.5 : 1}}>
                              Unsuspend
                            </button>
                          )}

                          {canKickUser && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Kick ${user.firstName} ${user.lastName || ''} off the portal? They will be logged out immediately.`)) {
                                  if (kickUserSession?.(user.email)) {
                                    displaySuccess(`Kicked ${user.firstName} off the portal.`);
                                  }
                                }
                              }}
                              className="btn-secondary"
                              title="Force logout this active session"
                              style={{
                                padding: '6px 10px',
                                fontSize: '0.8rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                color: '#fb923c',
                                borderColor: 'rgba(251, 146, 60, 0.4)',
                                background: 'rgba(251, 146, 60, 0.12)',
                              }}
                            >
                              <LogOut size={13} />
                              Kick Off
                            </button>
                          )}

                          {user.email !== currentUser.email && canTakeAction(currentUser, user) && (
                            <button type="button" onClick={() => {removeUser(user.email); displaySuccess('Staff removed.');}} className="btn-danger" style={{padding: '6px 10px', fontSize: '0.8rem'}}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      )}
      {/* Sub Tab: Flight Attendance Register */}
      {(activeSubTab === 'flight_register' || activeSubTab === 'flight_logs') && (
        <div id="section-flight-register" className="admin-section active" style={{ width: '100%' }}>
          <FlightRegister />
        </div>
      )}

      {/* Sub Tab: Staff Flight Quota Management */}
      {activeSubTab === 'flight_quotas' && (
        <div id="section-flight-quotas" className="admin-section active" style={{ width: '100%' }}>
          <FlightQuotaProgress />
        </div>
      )}

      {/* Sub Tab: Schedule Flight */}
      {activeSubTab === 'flights' && (
<div id="section-flights">
        <div style={styles.panelSection}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
            <h3 style={{ ...styles.panelTitle, margin: 0 }}>{editingFlightId ? 'Edit Flight' : 'Schedule New Flight'}</h3>
            <button
              type="button"
              onClick={() => {
                const url = new URL(window.location.href);
                url.pathname = '/allocation-requests';
                url.searchParams.set('view', 'undecided');
                window.history.pushState({}, '', url.toString());
                window.dispatchEvent(new Event('popstate'));
              }}
              className="btn-secondary"
              style={{ padding: '7px 14px', fontSize: '0.82rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.35)' }}
            >
              <HelpCircle size={15} />
              <span>Open Not Yet Decided Roster</span>
            </button>
          </div>
          <form onSubmit={handleCreateFlight} style={styles.form}>
            <div style={styles.formRow}>
              <div style={styles.inputWrapper}><label style={styles.label}>Flight Code *</label><input type="text" required value={flightCode} onChange={e=>setFlightCode(e.target.value)} className="input-field" placeholder="e.g. LA-402" /></div>
              <div style={styles.inputWrapper}><label style={styles.label}>Location / Route *</label><input type="text" required value={location} onChange={e=>setLocation(e.target.value)} className="input-field" placeholder="e.g. London Heathrow → JFK" /></div>
            </div>
            <div style={styles.formRow}>
              <div style={styles.inputWrapper}><label style={styles.label}>Date *</label><input type="date" required value={date} onChange={e=>setDate(e.target.value)} className="input-field" /></div>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Time ({myTzAbbr || 'Local'}) *</label>
                <input type="time" required value={time} onChange={e=>setTime(e.target.value)} className="input-field" />
              </div>
            </div>
            <div style={styles.formRow}>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Host *</label>
                <select required value={host} onChange={e=>setHost(e.target.value)} className="input-field">
                  <option value="">Select Host...</option>
                  {users.filter(u => u.approved).map(u => (
                    <option key={u.email} value={u.email}>{u.firstName} {u.lastName} (@{u.robloxUsername})</option>
                  ))}
                </select>
              </div>
              <div style={styles.inputWrapper}><label style={styles.label}>Roblox Server Direct Link *</label><input type="url" required value={serverLink} onChange={e=>setServerLink(e.target.value)} className="input-field" placeholder="https://www.roblox.com/..." /></div>
            </div>
            <div style={styles.formRow}>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Flight Type</label>
                <select value={flightType} onChange={e=>setFlightType(e.target.value)} className="input-field">
                  <option value="Standard Passenger">Standard Passenger</option>
                  <option value="Training Flight">Training Flight</option>
                  <option value="VIP Charter">VIP Charter</option>
                  <option value="Special Route">Special Route</option>
                </select>
              </div>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Aircraft (Optional)</label>
                <input type="text" value={aircraft} onChange={e=>setAircraft(e.target.value)} className="input-field" placeholder="e.g. Airbus A350-900" />
              </div>
            </div>
            <div style={styles.formRow}>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Gate / Terminal (Optional)</label>
                <input type="text" value={departureGate} onChange={e=>setDepartureGate(e.target.value)} className="input-field" placeholder="e.g. Terminal 5 • Gate B12" />
              </div>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Target Crew Size (Optional)</label>
                <input type="number" min="1" max="50" value={targetCrew} onChange={e=>setTargetCrew(e.target.value)} className="input-field" placeholder="e.g. 6" />
              </div>
            </div>
            <div style={styles.inputWrapper}>
              <label style={styles.label}>Pre-Flight Briefing Notes (Optional)</label>
              <textarea value={briefingNotes} onChange={e=>setBriefingNotes(e.target.value)} className="input-field" rows="2" placeholder="Uniform expectations, check-in time, special instructions..." />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button type="submit" className="btn-primary" style={{ ...styles.submitBtn, flex: 1 }}>
                {editingFlightId ? 'Update Flight' : <><Plus size={16} /> Schedule Flight</>}
              </button>
              {editingFlightId && (
                <button type="button" onClick={cancelEditFlight} className="btn-secondary" style={{ padding: '0 20px', borderRadius: '8px' }}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div style={{...styles.panelSection, marginTop: '24px'}}>
          <h3 style={styles.panelTitle}>Scheduled Flights & Allocation Oversight</h3>
          {flights.length === 0 ? (
            <div style={styles.emptyGrid}><Plane size={36} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No flights currently scheduled.</p></div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Flight</th>
                    <th style={styles.th}>Date & Time ({myTzAbbr || 'Local'})</th>
                    <th style={styles.th}>Host</th>
                    <th style={styles.th}>Crew Status</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {flights.map(flight => {
                    const hostUser = users.find(u => u.email === flight.host);
                    const timing = formatFlightForViewer(flight);
                    const safeStatusMap = flight.staffStatus || {};
                    const attendingSet = new Set(flight.allocatedStaff || []);
                    const undecidedEmails = [];
                    const absentEmails = [];
                    Object.entries(safeStatusMap).forEach(([k, st]) => {
                      const em = k.replace(/,/g, '.');
                      if (st === 'Attending') attendingSet.add(em);
                      else {
                        attendingSet.delete(em);
                        if (st === 'Undecided') undecidedEmails.push(em);
                        if (st === 'Absent') absentEmails.push(em);
                      }
                    });
                    const isInspected = inspectedFlightId === flight.id;
                    return (
                      <React.Fragment key={flight.id}>
                        <tr style={styles.trBody}>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <strong>{flight.flightCode}</strong>
                              {flight.locked && (
                                <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(239,68,68,0.16)', color: '#f87171', fontWeight: '700' }}>LOCKED</span>
                              )}
                            </div>
                            <span style={{fontSize:'0.8rem', color:'#9ca3af'}}>{flight.location}</span>
                            {(flight.aircraft || flight.departureGate || flight.flightType) && (
                              <span style={{ fontSize: '0.74rem', color: '#93c5fd', display: 'block', marginTop: '2px' }}>
                                {[flight.flightType !== 'Standard Passenger' ? flight.flightType : '', flight.aircraft, flight.departureGate].filter(Boolean).join(' • ')}
                              </span>
                            )}
                          </td>
                          <td style={styles.td}>
                            {timing.date} at {timing.time} {timing.timezone}
                            {timing.uploaderNote ? <span style={{fontSize: '0.75rem', color: '#9ca3af', display: 'block'}}>({timing.uploaderNote})</span> : null}
                          </td>
                          <td style={styles.td}>{hostUser ? `${hostUser.firstName} ${hostUser.lastName}` : flight.host}</td>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem', fontWeight: '600' }}>
                              <span style={{ color: '#10b981' }}>{attendingSet.size}{flight.targetCrew ? `/${flight.targetCrew}` : ''} Attending</span>
                              <span style={{ color: '#fbbf24' }}>{undecidedEmails.length} Undecided</span>
                              <span style={{ color: '#f87171' }}>{absentEmails.length} Absent</span>
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.actionRow}>
                              <button
                                type="button"
                                onClick={() => setInspectedFlightId(isInspected ? null : flight.id)}
                                className="btn-secondary"
                                style={styles.actionMiniBtn}
                              >
                                {isInspected ? 'Hide' : 'Inspect'}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleFlightLock?.(flight.id, !flight.locked)}
                                className="btn-secondary"
                                style={{ ...styles.actionMiniBtn, color: flight.locked ? '#fbbf24' : '#f87171' }}
                                title={flight.locked ? 'Unlock' : 'Lock'}
                              >
                                {flight.locked ? <Unlock size={13} /> : <Lock size={13} />}
                              </button>
                              <button type="button" onClick={() => startEditFlight(flight)} className="btn-secondary" style={styles.actionMiniBtn}>Edit</button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Cancel and remove flight ${flight.flightCode}?`)) {
                                    removeFlight?.(flight.id);
                                    displaySuccess(`Removed flight ${flight.flightCode}`);
                                  }
                                }}
                                className="btn-danger"
                                style={styles.actionMiniBtn}
                                title="Cancel Flight"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isInspected && (
                          <tr>
                            <td colSpan="5" style={{ padding: '14px 16px', background: 'rgba(15, 23, 42, 0.5)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                <div>
                                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#10b981', marginBottom: '6px' }}>Attending ({attendingSet.size})</div>
                                  {attendingSet.size === 0 ? <span style={{ fontSize: '0.78rem', color: '#9ca3af' }}>None yet</span> : (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                      {Array.from(attendingSet).map(em => {
                                        const u = users.find(x => x.email === em);
                                        return <span key={em} style={{ fontSize: '0.76rem', padding: '2px 8px', borderRadius: '6px', background: 'rgba(16,185,129,0.12)', color: '#6ee7b7' }}>{u ? `${u.firstName} ${u.lastName}` : em}</span>;
                                      })}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#fbbf24', marginBottom: '6px' }}>Marked Not Yet Decided ({undecidedEmails.length})</div>
                                  {undecidedEmails.length === 0 ? <span style={{ fontSize: '0.78rem', color: '#9ca3af' }}>None marked</span> : (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                      {undecidedEmails.map(em => {
                                        const u = users.find(x => x.email === em);
                                        return (
                                          <span key={em} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', padding: '2px 8px', borderRadius: '6px', background: 'rgba(245,158,11,0.14)', color: '#fcd34d' }}>
                                            {u ? `${u.firstName} ${u.lastName}` : em}
                                            {sendNotificationToUser && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  sendNotificationToUser(em, `Flight Allocation Reminder: ${flight.flightCode}`, `Please confirm Attending or Absent for ${flight.flightCode} (${flight.location}).`, 'warning', 'general');
                                                  displaySuccess(`Sent allocation reminder to ${u ? u.firstName : em}`);
                                                }}
                                                style={{ background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                                                title="Send reminder notification"
                                              >
                                                <Bell size={11} />
                                              </button>
                                            )}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#f87171', marginBottom: '6px' }}>Absent ({absentEmails.length})</div>
                                  {absentEmails.length === 0 ? <span style={{ fontSize: '0.78rem', color: '#9ca3af' }}>None</span> : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                      {absentEmails.map(em => {
                                        const u = users.find(x => x.email === em);
                                        const rsn = flight.absenceReasons?.[em.replace(/\./g, ',')];
                                        return <span key={em} style={{ fontSize: '0.76rem', color: '#fca5a5' }}>{u ? `${u.firstName} ${u.lastName}` : em}{rsn ? `: "${rsn}"` : ''}</span>;
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      )}
      {/* Sub Tab: LOA Review */}
      {activeSubTab === 'loas' && (() => {
        const lq = loaSearchQuery.trim().toLowerCase();
        const filterLoaList = (list) => !lq ? list : list.filter(r =>
          `${r.userName || ''} ${r.userEmail || ''} ${r.category || ''} ${r.reason || ''} ${r.coverageNotes || ''}`.toLowerCase().includes(lq)
        );
        const filteredPendingLoas = filterLoaList(pendingLoas);
        const filteredActiveLoas = filterLoaList(activeLoas);
        const filteredPastLoas = filterLoaList(pastLoas);
        return (
<div id="section-loas">
        <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <input
            type="text"
            value={loaSearchQuery}
            onChange={e => setLoaSearchQuery(e.target.value)}
            placeholder="Search LOAs by staff name, email, category, or reason..."
            className="input-field"
            style={{ maxWidth: '380px', width: '100%' }}
          />
          <div style={{ display: 'flex', gap: '10px', fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
            <span><strong style={{ color: '#fbbf24' }}>{pendingLoas.length}</strong> Pending</span>
            <span><strong style={{ color: '#10b981' }}>{activeLoas.length}</strong> Active</span>
            <span><strong style={{ color: 'var(--color-text-main)' }}>{pastLoas.length}</strong> Archived</span>
          </div>
        </div>
        <div style={styles.panelSection}>
          <h3 style={styles.panelTitle}>Pending LOAs</h3>
          {filteredPendingLoas.length === 0 ? (
            <div style={styles.emptyGrid}><Calendar size={36} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No pending LOAs.</p></div>
          ) : (
            <div style={styles.loaList}>
              {filteredPendingLoas.map(req => (
                <div key={req.id} style={styles.loaCard} className="glass-panel">
                  <div style={styles.loaCardHeader}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h4 style={{color: 'var(--color-text-main)', margin: 0}}>{req.userName}</h4>
                        {req.category && (
                          <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(99,102,241,0.16)', color: '#a5b4fc', fontWeight: '700' }}>{req.category}</span>
                        )}
                      </div>
                      <span style={{color:'#9ca3af', fontSize:'0.8rem'}}>{req.userEmail}</span>
                      {(() => {
                        const s = loaStatsByEmail[String(req.userEmail || req.email || '').toLowerCase().trim()];
                        return s ? (
                          <div style={{ fontSize: '0.75rem', color: '#a5b4fc', marginTop: '3px', fontWeight: 600 }}>
                            LOA History: {s.approvedCount} approved &bull; {s.totalDays}d total ({s.pastYearDays}d past yr)
                          </div>
                        ) : null;
                      })()}
                    </div>
                    <div style={styles.loaDates}>
                      <span style={styles.loaDateText}>{req.startDate}</span> <span style={{color:'#9ca3af'}}>to</span> <span style={styles.loaDateText}>{req.endDate}</span>
                    </div>
                  </div>
                  <div style={styles.loaReasonBox}>
                    <span style={styles.loaReasonLabel}>Reason:</span>
                    <p style={styles.loaReasonText}>{req.reason}</p>
                    {req.coverageNotes && (
                      <p style={{ color: '#93c5fd', fontSize: '0.82rem', marginTop: '6px', marginBottom: 0 }}>
                        <strong>Coverage / Handover:</strong> {req.coverageNotes}
                      </p>
                    )}
                  </div>
                  <div style={styles.loaActionPanel}>
                    <div style={styles.commentWrapper}>
                      <label style={styles.commentLabel}>Acceptance / Denial Reason <span style={{ color: '#ef4444' }}>*</span></label>
                      <input 
                        type="text" 
                        placeholder="Type reason before approving or denying..." 
                        value={loaComments[req.id] || ''} 
                        onChange={e => setLoaComments({...loaComments, [req.id]: e.target.value})} 
                        className="input-field" 
                        style={{padding: '8px 12px'}} 
                      />
                    </div>
                    <div style={styles.loaActionButtons}>
                      <button type="button" onClick={() => handleLoaAction(req.id, 'Approved')} className="btn-success" style={styles.loaActionBtn}><Check size={14}/> Approve</button>
                      <button type="button" onClick={() => handleLoaAction(req.id, 'Denied')} className="btn-danger" style={styles.loaActionBtn}><X size={14}/> Deny</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{...styles.panelSection, marginTop: '24px'}}>
          <h3 style={styles.panelTitle}>Active LOAs</h3>
          {filteredActiveLoas.length === 0 ? (
            <div style={styles.emptyGrid}><Calendar size={36} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No active LOAs.</p></div>
          ) : (
            <div style={styles.loaList}>
              {filteredActiveLoas.map(req => (
                <div key={req.id} style={styles.loaCard} className="glass-panel">
                  <div style={styles.loaCardHeader}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h4 style={{color: 'var(--color-text-main)', margin: 0}}>{req.userName}</h4>
                        {req.category && (
                          <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(99,102,241,0.16)', color: '#a5b4fc', fontWeight: '700' }}>{req.category}</span>
                        )}
                      </div>
                      <span style={{color:'#9ca3af', fontSize:'0.8rem'}}>{req.userEmail}</span>
                      {(() => {
                        const s = loaStatsByEmail[String(req.userEmail || req.email || '').toLowerCase().trim()];
                        return s ? (
                          <div style={{ fontSize: '0.75rem', color: '#a5b4fc', marginTop: '3px', fontWeight: 600 }}>
                            LOA History: {s.approvedCount} approved &bull; {s.totalDays}d total ({s.pastYearDays}d past yr)
                          </div>
                        ) : null;
                      })()}
                    </div>
                    <div style={styles.loaDates}>
                      <span style={styles.loaDateText}>{req.startDate}</span> <span style={{color:'#9ca3af'}}>to</span> <span style={styles.loaDateText}>{req.endDate}</span>
                    </div>
                  </div>
                  <div style={styles.loaReasonBox}>
                     <span style={styles.loaReasonLabel}>Status:</span>
                     <p style={{color: req.status === 'End Requested' ? '#f59e0b' : '#10b981', fontWeight: 'bold'}}>{req.status === 'End Requested' ? 'End Requested' : 'Approved'}</p>
                     {req.adminComment && (
                       <p style={{ color: '#9ca3af', fontSize: '0.85rem', marginTop: '6px' }}><strong>Approval Note:</strong> {req.adminComment}</p>
                     )}
                  </div>
                  <div style={styles.loaActionPanel}>
                    <div style={styles.commentWrapper}>
                      <label style={styles.commentLabel}>End Early Reason <span style={{ color: '#ef4444' }}>*</span></label>
                      <input 
                        type="text" 
                        placeholder="Type reason for ending early..." 
                        value={loaComments[req.id] || ''} 
                        onChange={e => setLoaComments({...loaComments, [req.id]: e.target.value})} 
                        className="input-field" 
                        style={{padding: '8px 12px'}} 
                      />
                    </div>
                    <div style={styles.loaActionButtons}>
                      <button type="button" onClick={() => handleLoaAction(req.id, 'Ended Early')} className="btn-danger" style={styles.loaActionBtn}><X size={14}/> End LOA Early</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LOA History & Resolved Records Section */}
        <div style={{...styles.panelSection, marginTop: '24px'}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={styles.panelTitle}>LOA History & Archived Records ({filteredPastLoas.length})</h3>
              <p style={{ color: '#9ca3af', fontSize: '0.85rem', margin: '2px 0 0 0' }}>Historical archive of completed, ended early, and denied leaves with admin decision reasons.</p>
            </div>
          </div>

          {filteredPastLoas.length === 0 ? (
            <div style={styles.emptyGrid}><Clock size={36} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No past LOA records archived yet.</p></div>
          ) : (
            <div style={styles.loaList}>
              {filteredPastLoas.map(req => {
                const isDenied = req.status === 'Denied';
                const isEndedEarly = req.status === 'Ended Early';
                const statusColor = isDenied ? '#ef4444' : (isEndedEarly ? '#f59e0b' : '#10b981');
                const statusBg = isDenied ? 'rgba(239, 68, 68, 0.12)' : (isEndedEarly ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)');
                const statusBorder = isDenied ? 'rgba(239, 68, 68, 0.3)' : (isEndedEarly ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)');
                const statusLabel = req.status === 'Approved' ? 'Completed' : req.status;

                return (
                  <div key={req.id} style={{ ...styles.loaCard, opacity: 0.95 }} className="glass-panel">
                    <div style={styles.loaCardHeader}>
                      <div>
                        <h4 style={{ color: 'var(--color-text-main)', margin: '0 0 2px 0' }}>{req.userName}</h4>
                        <span style={{ color: '#9ca3af', fontSize: '0.8rem' }}>{req.userEmail}</span>
                        {(() => {
                          const s = loaStatsByEmail[String(req.userEmail || req.email || '').toLowerCase().trim()];
                          return s ? (
                            <div style={{ fontSize: '0.74rem', color: '#a5b4fc', marginTop: '3px', fontWeight: 600 }}>
                              {s.approvedCount} approved LOAs &bull; {s.totalDays}d total ({s.pastYearDays}d past yr)
                            </div>
                          ) : null;
                        })()}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={styles.loaDates}>
                          <span style={styles.loaDateText}>{req.startDate}</span> <span style={{ color: '#9ca3af' }}>to</span> <span style={styles.loaDateText}>{req.endDate}</span>
                        </div>
                        <span style={{
                          padding: '4px 10px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: '700',
                          color: statusColor,
                          backgroundColor: statusBg,
                          border: `1px solid ${statusBorder}`
                        }}>
                          {statusLabel}
                        </span>
                      </div>
                    </div>

                    <div style={styles.loaReasonBox}>
                      <span style={styles.loaReasonLabel}>Staff Reason:</span>
                      <p style={styles.loaReasonText}>{req.reason || 'No reason provided'}</p>
                    </div>

                    <div style={{
                      marginTop: '10px',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      backgroundColor: statusBg,
                      border: `1px solid ${statusBorder}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '700', color: statusColor, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Admin Decision Reason / Note:
                      </span>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: '#f3f4f6', fontStyle: 'italic' }}>
                        "{req.adminComment || 'No note recorded'}"
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#9ca3af', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        <span>Reviewed By: <strong style={{ color: '#d1d5db' }}>{req.reviewedByName || req.reviewedBy || 'Admin'}</strong></span>
                        <span>Date: {req.reviewedAt ? new Date(req.reviewedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : (req.timestamp ? new Date(req.timestamp).toLocaleDateString() : 'N/A')}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
        );
      })()}
      {/* Sub Tab: Announcements */}
      {activeSubTab === 'announcements' && (
        <div id="section-announcements" className="admin-section active">
          <div className="section-header">
            <h2><MessageSquare size={20} /> Manage Announcements</h2>
            <p>Post announcements or trigger global screen takeovers.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-panel" style={styles.composeBox}>
              <h3 style={styles.composeTitle}>{editingAnnId ? 'Edit Announcement' : 'Post Announcement'}</h3>
              <form onSubmit={handlePostAnnouncement} style={styles.form}>
                <div style={styles.formRow}>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Type</label>
                    <select value={annType} onChange={e => setAnnType(e.target.value)} className="input-field">
                      <option value="Normal">Normal</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Severe">Severe</option>
                    </select>
                  </div>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Target</label>
                    <select value={annTargetAudience} onChange={e => setAnnTargetAudience(e.target.value)} className="input-field">
                      <option value="All">All</option>
                      <option value="Staff">Staff</option>
                      <option value="Passenger">Passengers</option>
                    </select>
                  </div>
                </div>
                <div style={styles.formRow}>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Title</label>
                    <input type="text" value={annTitle} onChange={e=>setAnnTitle(e.target.value)} className="input-field" placeholder="Optional" />
                  </div>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Subtitle</label>
                    <input type="text" value={annSubtitle} onChange={e=>setAnnSubtitle(e.target.value)} className="input-field" placeholder="Optional" />
                  </div>
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Message</label>
                  <textarea value={annMessage} onChange={e=>setAnnMessage(e.target.value)} className="input-field" rows="3" required />
                </div>
                <div style={styles.formRow}>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Action / External Link (Optional)</label>
                    <input type="text" value={annLinkUrl} onChange={e=>setAnnLinkUrl(e.target.value)} className="input-field" placeholder="https://..." />
                  </div>
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Countdown Target (Optional)</label>
                    <input type="datetime-local" value={annCountdownDate} onChange={e=>setAnnCountdownDate(e.target.value)} className="input-field" />
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--color-text-main)' }}>
                  <input type="checkbox" checked={annPinned} onChange={e => setAnnPinned(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#f59e0b' }} />
                  <span>Pin this announcement to the top of the feed</span>
                </label>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button type="submit" className="btn-primary" style={{ ...styles.submitBtn, flex: 1 }}>
                    {editingAnnId ? 'Save Changes' : 'Post Announcement'}
                  </button>
                  {editingAnnId && (
                    <button type="button" onClick={resetAnnouncementForm} className="btn-secondary" style={{ padding: '0 20px', borderRadius: '8px' }}>
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="glass-panel" style={{...styles.composeBox, borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.02)'}}>
              <h3 style={{...styles.composeTitle, color: '#ef4444'}}>Send Global Screen Takeover (Bypass Announcement)</h3>
              <form onSubmit={handleBypassPost} style={styles.form}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Alert Title</label>
                  <input type="text" value={bypassTitle} onChange={e=>setBypassTitle(e.target.value)} className="input-field" required />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Alert Message</label>
                  <textarea value={bypassMessage} onChange={e=>setBypassMessage(e.target.value)} className="input-field" rows="2" required />
                </div>
                <button type="submit" className="btn-danger" style={styles.submitBtn}>Trigger Screen Takeover</button>
              </form>
            </div>
            
            <div>
              <h3 style={{...styles.composeTitle, marginTop: '20px'}}>Active Announcements ({announcements.length})</h3>
              {announcements.map(ann => {
                const ackCount = Object.keys(ann.acknowledgedBy || {}).length;
                return (
                  <div key={ann.id} style={{ padding: '14px 16px', background: 'rgba(255,255,255,0.04)', border: ann.pinned ? '1px solid rgba(245, 158, 11, 0.38)' : '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {ann.pinned && (
                          <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(245,158,11,0.18)', color: '#fbbf24', fontWeight: '700' }}>Pinned</span>
                        )}
                        <strong>{renderTextWithLinks(ann.title || 'Untitled')}</strong>
                        <span style={{ fontSize: '0.75rem', padding: '2px 6px', borderRadius: '4px', background: 'rgba(255,255,255,0.1)', color: '#9ca3af' }}>{ann.type}</span>
                        <span style={{ fontSize: '0.74rem', color: '#34d399', fontWeight: '600' }}>{ackCount} Ack</span>
                        {ann.linkUrl && (
                          <a
                            href={normalizeUrl(ann.linkUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '0.78rem', color: '#60a5fa', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'underline' }}
                          >
                            <span>Open Link</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#d1d5db', marginTop: '4px', wordBreak: 'break-word' }}>
                        {renderTextWithLinks(ann.message)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => togglePinAnnouncement?.(ann.id, !ann.pinned)}
                        className="btn-secondary"
                        style={{ padding: '6px 10px', borderRadius: '8px', color: ann.pinned ? '#fbbf24' : undefined }}
                        title={ann.pinned ? 'Unpin' : 'Pin'}
                      >
                        <Pin size={14} />
                      </button>
                      <button type="button" onClick={() => startEditAnnouncement(ann)} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px' }}>Edit</button>
                      <button type="button" onClick={() => deleteAnnouncement(ann.id)} className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px' }}>Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'events' && (
        <div id="section-events" className="admin-section active">
          <div className="section-header">
            <h2><Calendar size={20} /> {editingEventId ? 'Edit Event' : 'Manage Events'}</h2>
            <p>Schedule, edit, and monitor upcoming staff events and live RSVPs.</p>
          </div>
          <div className="glass-panel" style={styles.composeBox}>
            <form onSubmit={handleAddEvent} style={styles.form}>
              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Event Title *</label>
                  <input type="text" value={eventTitle} onChange={e=>setEventTitle(e.target.value)} className="input-field" required placeholder="e.g. Q4 Community Flight Showcase" />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Category</label>
                  <select value={eventCategory} onChange={e=>setEventCategory(e.target.value)} className="input-field">
                    <option value="Community">Community</option>
                    <option value="Training">Training</option>
                    <option value="Special Flight">Special Flight</option>
                    <option value="Awards">Awards</option>
                    <option value="Staff Social">Staff Social</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Event Date & Time (LOCAL) *</label>
                  <input type="datetime-local" value={eventDate} onChange={e=>setEventDate(e.target.value)} className="input-field" required />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Duration (Optional)</label>
                  <input type="text" value={eventDuration} onChange={e=>setEventDuration(e.target.value)} className="input-field" placeholder="e.g. 60 mins" />
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Location / Server (Optional)</label>
                  <input type="text" value={eventLocation} onChange={e=>setEventLocation(e.target.value)} className="input-field" placeholder="e.g. Roblox Main Airport / Discord Stage" />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Event Host (Optional)</label>
                  <select value={eventHostEmail} onChange={e=>setEventHostEmail(e.target.value)} className="input-field">
                    <option value="">Select Host...</option>
                    {users.filter(u => u.approved).map(u => (
                      <option key={u.email} value={u.email}>{u.firstName} {u.lastName} (@{u.robloxUsername})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Max Capacity (Optional)</label>
                  <input type="number" min="1" value={eventMaxCapacity} onChange={e=>setEventMaxCapacity(e.target.value)} className="input-field" placeholder="e.g. 25" />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>External / Server Link (Optional)</label>
                  <input type="url" value={eventExternalLink} onChange={e=>setEventExternalLink(e.target.value)} className="input-field" placeholder="https://..." />
                </div>
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Event Description (Optional)</label>
                <textarea value={eventDescription} onChange={e=>setEventDescription(e.target.value)} className="input-field" rows="2" placeholder="Describe what will happen during this event..." />
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Requirements / Extra Notes (Optional)</label>
                <textarea value={eventNotes} onChange={e=>setEventNotes(e.target.value)} className="input-field" rows="2" placeholder="Dress code, arrival time, prerequisites..." />
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--color-text-main)' }}>
                <input type="checkbox" checked={eventMandatory} onChange={e=>setEventMandatory(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#10b981' }} />
                <span>Mark this event as <strong>Mandatory</strong> for staff</span>
              </label>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="submit" className="btn-primary" style={{ ...styles.submitBtn, flex: 1 }}>
                  {editingEventId ? 'Save Event Changes' : 'Schedule Event'}
                </button>
                {editingEventId && (
                  <button type="button" onClick={resetEventForm} className="btn-secondary" style={{ padding: '0 20px', borderRadius: '8px' }}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>
          <div style={{ marginTop: '24px' }}>
            <h3 style={styles.composeTitle}>Scheduled Events ({events?.length || 0})</h3>
            {(!events || events.length === 0) ? (
              <div style={styles.emptyGrid}><Calendar size={34} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No events scheduled.</p></div>
            ) : (
              events.map(event => {
                const rsvpValues = Object.values(event.rsvps || {});
                const goingCount = rsvpValues.filter(v => v === 'Going').length;
                const interestedCount = rsvpValues.filter(v => v === 'Interested').length;
                const cantGoCount = rsvpValues.filter(v => v === 'Cannot Attend').length;
                return (
                  <div key={event.id} style={{ padding: '14px 16px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ color: 'var(--color-text-main)' }}>{event.title}</strong>
                        <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(16,185,129,0.14)', color: '#34d399', fontWeight: '700' }}>
                          {event.category || 'Community'}
                        </span>
                        {event.mandatory && (
                          <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(239,68,68,0.16)', color: '#f87171', fontWeight: '700' }}>Mandatory</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#9ca3af', marginTop: '4px' }}>
                        {new Date(event.date).toLocaleString()}
                        {event.location ? ` • ${event.location}` : ''}
                        {event.hostName ? ` • Host: ${event.hostName}` : ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', marginTop: '5px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ color: '#10b981' }}>{goingCount}{event.maxCapacity ? `/${event.maxCapacity}` : ''} Going</span>
                        <span style={{ color: '#fbbf24' }}>{interestedCount} Interested</span>
                        <span style={{ color: '#f87171' }}>{cantGoCount} Can't Go</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={() => startEditEvent(event)} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px' }}>Edit</button>
                      <button type="button" onClick={() => deleteEvent(event.id)} className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px' }}>Cancel</button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'meetings' && (
        <div id="section-meetings" className="admin-section active">
          <div className="section-header">
            <h2><Calendar size={20} /> {editingMeetingId ? 'Edit Meeting & Minutes' : 'Manage Meetings'}</h2>
            <p>Schedule briefings, define agendas, track excuses, and publish post-meeting minutes.</p>
          </div>
          <div className="glass-panel" style={styles.composeBox}>
            <form onSubmit={handleAddMeeting} style={styles.form}>
              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Meeting Title *</label>
                  <input type="text" value={meetingTitle} onChange={e=>setMeetingTitle(e.target.value)} className="input-field" required placeholder="e.g. Monthly All-Staff Operations Briefing" />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Meeting Type</label>
                  <select value={meetingType} onChange={e=>setMeetingType(e.target.value)} className="input-field">
                    <option value="All-Staff Briefing">All-Staff Briefing</option>
                    <option value="Department Sync">Department Sync</option>
                    <option value="Leadership Review">Leadership Review</option>
                    <option value="Training Debrief">Training Debrief</option>
                    <option value="Safety & Conduct">Safety & Conduct</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Meeting Date & Time (LOCAL) *</label>
                  <input type="datetime-local" value={meetingDate} onChange={e=>setMeetingDate(e.target.value)} className="input-field" required />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Duration (Optional)</label>
                  <input type="text" value={meetingDuration} onChange={e=>setMeetingDuration(e.target.value)} className="input-field" placeholder="e.g. 45 mins" />
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Location / Voice Channel (Optional)</label>
                  <input type="text" value={meetingLocation} onChange={e=>setMeetingLocation(e.target.value)} className="input-field" placeholder="e.g. Discord #Briefing-Stage / Oportal Call" />
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Chair / Host (Optional)</label>
                  <select value={meetingHostEmail} onChange={e=>setMeetingHostEmail(e.target.value)} className="input-field">
                    <option value="">Select Chair...</option>
                    {users.filter(u => u.approved).map(u => (
                      <option key={u.email} value={u.email}>{u.firstName} {u.lastName} (@{u.robloxUsername})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Target Audience</label>
                  <select value={meetingTargetAudience} onChange={e=>setMeetingTargetAudience(e.target.value)} className="input-field">
                    <option value="All Staff">All Staff</option>
                    <option value="Flight Deck">Flight Deck</option>
                    <option value="Cabin Crew">Cabin Crew</option>
                    <option value="Ground Crew">Ground Crew</option>
                    <option value="Safety and Security">Safety and Security</option>
                    <option value="Mods & Admins">Mods & Admins</option>
                  </select>
                </div>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Meeting / Join Link (Optional)</label>
                  <input type="url" value={meetingLink} onChange={e=>setMeetingLink(e.target.value)} className="input-field" placeholder="https://..." />
                </div>
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Meeting Description (Optional)</label>
                <textarea value={meetingDescription} onChange={e=>setMeetingDescription(e.target.value)} className="input-field" rows="2" placeholder="Overview of the meeting..." />
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Agenda Items (Optional)</label>
                <textarea value={meetingAgenda} onChange={e=>setMeetingAgenda(e.target.value)} className="input-field" rows="3" placeholder="1. Flight standards review&#10;2. Schedule updates&#10;3. Q&A" />
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Post-Meeting Minutes / Summary (Optional)</label>
                <textarea value={meetingMinutes} onChange={e=>setMeetingMinutes(e.target.value)} className="input-field" rows="3" placeholder="Add meeting notes, decisions, and action items after the briefing..." />
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--color-text-main)' }}>
                <input type="checkbox" checked={meetingMandatory} onChange={e=>setMeetingMandatory(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#38bdf8' }} />
                <span>Mark this meeting as <strong>Mandatory</strong></span>
              </label>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="submit" className="btn-primary" style={{ ...styles.submitBtn, flex: 1 }}>
                  {editingMeetingId ? 'Save Meeting Changes' : 'Schedule Meeting'}
                </button>
                {editingMeetingId && (
                  <button type="button" onClick={resetMeetingForm} className="btn-secondary" style={{ padding: '0 20px', borderRadius: '8px' }}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>
          <div style={{ marginTop: '24px' }}>
            <h3 style={styles.composeTitle}>Scheduled Meetings ({meetings?.length || 0})</h3>
            {(!meetings || meetings.length === 0) ? (
              <div style={styles.emptyGrid}><Calendar size={34} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No meetings scheduled.</p></div>
            ) : (
              meetings.map(meeting => {
                const rsvpEntries = Object.entries(meeting.rsvps || {});
                const attendingCount = rsvpEntries.filter(([, v]) => v === 'Attending').length;
                const tentativeCount = rsvpEntries.filter(([, v]) => v === 'Tentative').length;
                const excusedEntries = rsvpEntries.filter(([, v]) => v === 'Excused');
                return (
                  <div key={meeting.id} style={{ padding: '14px 16px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--color-text-main)' }}>{meeting.title}</strong>
                          <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(56,189,248,0.14)', color: '#7dd3fc', fontWeight: '700' }}>
                            {meeting.meetingType || 'All-Staff Briefing'}
                          </span>
                          {meeting.targetAudience && (
                            <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#cbd5e1' }}>
                              {meeting.targetAudience}
                            </span>
                          )}
                          {meeting.mandatory && (
                            <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(239,68,68,0.16)', color: '#f87171', fontWeight: '700' }}>Mandatory</span>
                          )}
                          {meeting.minutes && (
                            <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '6px', background: 'rgba(139,92,246,0.18)', color: '#c4b5fd', fontWeight: '700' }}>Minutes Posted</span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#9ca3af', marginTop: '4px' }}>
                          {new Date(meeting.date).toLocaleString()}
                          {meeting.location ? ` • ${meeting.location}` : ''}
                          {meeting.hostName ? ` • Chair: ${meeting.hostName}` : ''}
                        </div>
                        <div style={{ fontSize: '0.78rem', marginTop: '5px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ color: '#10b981' }}>{attendingCount} Attending</span>
                          <span style={{ color: '#60a5fa' }}>{tentativeCount} Tentative</span>
                          <span style={{ color: '#f87171' }}>{excusedEntries.length} Excused</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" onClick={() => startEditMeeting(meeting)} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px' }}>Edit / Minutes</button>
                        <button type="button" onClick={() => deleteMeeting(meeting.id)} className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px' }}>Cancel</button>
                      </div>
                    </div>
                    {excusedEntries.length > 0 && (
                      <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem', color: '#fca5a5' }}>
                        <strong>Excuses:</strong>{' '}
                        {excusedEntries.map(([k]) => {
                          const em = k.replace(/,/g, '.');
                          const u = users.find(x => x.email === em);
                          const rsn = meeting.excuseReasons?.[k];
                          return `${u ? `${u.firstName} ${u.lastName}` : em}${rsn ? ` ("${rsn}")` : ''}`;
                        }).join(' • ')}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'passwords' && (
<div id="section-passwords">
        <div style={styles.panelSection}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={styles.panelTitle}>Pending Password Resets</h3>
              <p style={styles.panelSubtitle}>Approve password resets by issuing a temporary password. Users will be forced to choose a new password upon logging in.</p>
            </div>
          </div>

          {pendingPasswords.length === 0 ? (
            <div style={styles.emptyGrid}><Key size={36} color="rgba(255,255,255,0.15)" /><p style={styles.emptyText}>No pending reset requests.</p></div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Staff Email</th>
                    <th style={styles.th}>Requested</th>
                    <th style={styles.th}>Temporary Password</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingPasswords.map(req => (
                    <tr key={req.id} style={styles.trBody}>
                      <td style={styles.td}>
                        <strong>{req.email}</strong>
                        {req.name && <div style={{ fontSize: '0.78rem', color: '#9ca3af' }}>{req.name}</div>}
                      </td>
                      <td style={styles.td}>{new Date(req.timestamp).toLocaleString()}</td>
                      <td style={styles.td}>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input 
                            type="text" 
                            placeholder="Auto-generated if blank" 
                            value={newPasswords[req.id] || ''} 
                            onChange={e => setNewPasswords({...newPasswords, [req.id]: e.target.value})} 
                            className="input-field" 
                            style={{ padding: '6px 10px', minWidth: '170px' }} 
                          />
                          <button
                            type="button"
                            onClick={() => setNewPasswords({
                              ...newPasswords,
                              [req.id]: `OXT-${Math.floor(1000 + Math.random() * 9000)}`
                            })}
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                            title="Generate a temporary password"
                          >
                            <RefreshCw size={12} /> Auto
                          </button>
                        </div>
                      </td>
                      <td style={styles.td}>
                        <div style={styles.actionRow}>
                          <button 
                            type="button" 
                            onClick={() => handleApprovePassword(req.id, req.email)} 
                            className="btn-success" 
                            style={styles.actionMiniBtn}
                            title="Approve and issue temporary password"
                          >
                            <Check size={14} /> Approve & Issue
                          </button>
                          <button 
                            type="button" 
                            onClick={() => {rejectPasswordReset(req.id, req.email); displaySuccess('Request rejected');}} 
                            className="btn-danger" 
                            style={styles.actionMiniBtn}
                          >
                            <X size={14} /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent & Approved Temporary Passwords */}
        {recentPasswords.length > 0 && (
          <div style={{ ...styles.panelSection, marginTop: '24px' }}>
            <h3 style={styles.panelTitle}>Issued Temporary Passwords & History</h3>
            <p style={styles.panelSubtitle}>Records of approved temporary passwords. You can copy and share the temporary password with the staff member if needed.</p>

            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Staff Email</th>
                    <th style={styles.th}>Temporary Password</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPasswords.map(r => (
                    <tr key={r.id || r.email} style={styles.trBody}>
                      <td style={styles.td}><strong>{r.email}</strong></td>
                      <td style={styles.td}>
                        {r.tempPassword ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <code style={{ 
                              padding: '3px 8px', 
                              backgroundColor: 'rgba(59, 130, 246, 0.15)', 
                              border: '1px solid rgba(59, 130, 246, 0.3)', 
                              borderRadius: '4px',
                              color: '#93c5fd',
                              fontWeight: '700',
                              letterSpacing: '1px'
                            }}>
                              {r.tempPassword}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(r.tempPassword, `Copied password for ${r.email}`)}
                              className="btn-secondary"
                              style={{ padding: '3px 8px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="Copy temporary password"
                            >
                              <Copy size={12} /> Copy
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: '#6b7280' }}>—</span>
                        )}
                      </td>
                      <td style={styles.td}>
                        {r.status === 'Completed' ? (
                          <span style={{ 
                            padding: '3px 8px', 
                            borderRadius: '12px', 
                            backgroundColor: 'rgba(16, 185, 129, 0.15)', 
                            color: '#34d399', 
                            fontSize: '0.75rem',
                            fontWeight: '600'
                          }}>
                            ✓ Password Updated
                          </span>
                        ) : (
                          <span style={{ 
                            padding: '3px 8px', 
                            borderRadius: '12px', 
                            backgroundColor: 'rgba(234, 179, 8, 0.15)', 
                            color: '#fbbf24', 
                            fontSize: '0.75rem',
                            fontWeight: '600'
                          }}>
                            ● Temp Password Active
                          </span>
                        )}
                      </td>
                      <td style={styles.td}>
                        {r.approvedAt ? new Date(r.approvedAt).toLocaleString() : (r.timestamp ? new Date(r.timestamp).toLocaleString() : 'Recent')}
                      </td>
                      <td style={styles.td}>
                        {r.tempPassword && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(r.tempPassword, `Copied temp password for ${r.email}`)}
                            className="btn-secondary"
                            style={{ ...styles.actionMiniBtn, padding: '4px 10px', fontSize: '0.78rem' }}
                          >
                            <Copy size={13} /> Copy Password
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      )}
      {/* Sub Tab: System Status */}
      {activeSubTab === 'status' && (
<div id="section-status">
        <div style={styles.panelSection}>
          <h3 style={styles.panelTitle}>System Status Configuration</h3>
          <p style={styles.panelSubtitle}>Configure warning banners and full site maintenance lockouts.</p>
          <form onSubmit={handleSaveSystemStatus} style={styles.form}>
            <div style={{ padding: '16px', background: 'rgba(245, 158, 11, 0.05)', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
              <h4 style={{ color: '#f59e0b', marginBottom: '12px' }}>Warning Banner</h4>
              <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                <input type="checkbox" id="warnActive" checked={warnActive} onChange={e => setWarnActive(e.target.checked)} style={{width: '20px', height: '20px'}} />
                <label htmlFor="warnActive" style={{fontSize: '1rem', color: 'var(--color-text-main)', fontWeight: '600'}}>Enable Global Warning Banner</label>
              </div>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Banner Title</label>
                <input type="text" value={warnTitle} onChange={e=>setWarnTitle(e.target.value)} placeholder="e.g. Goalbound Outfits Issue" className="input-field" disabled={!warnActive} />
              </div>
              <div style={{...styles.inputWrapper, marginTop: '12px'}}>
                <label style={styles.label}>Banner Message</label>
                <textarea value={warnMessage} onChange={e=>setWarnMessage(e.target.value)} className="input-field" rows="2" disabled={!warnActive} />
              </div>
              <div style={{...styles.inputWrapper, marginTop: '12px'}}>
                <label style={styles.label}>Banner Type</label>
                <select value={warnType} onChange={e=>setWarnType(e.target.value)} className="input-field" disabled={!warnActive}>
                  <option value="warning">Warning (Yellow)</option>
                  <option value="issue">Issue (Red)</option>
                  <option value="resolved">Resolved (Green)</option>
                </select>
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginTop: '16px', marginBottom: '12px'}}>
                <input type="checkbox" id="warnCountdown" checked={warnCountdownEnabled} onChange={e => setWarnCountdownEnabled(e.target.checked)} style={{width: '20px', height: '20px'}} disabled={!warnActive} />
                <label htmlFor="warnCountdown" style={{fontSize: '0.9rem', color: 'var(--color-text-main)', fontWeight: '600'}}>Enable Countdown Timer</label>
              </div>
              {warnCountdownEnabled && (
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Countdown Target Date/Time (BST)</label>
                  <input type="datetime-local" value={warnCountdownTarget} onChange={e=>setWarnCountdownTarget(e.target.value)} className="input-field" disabled={!warnActive} />
                </div>
              )}
            </div>

            <div style={{ padding: '16px', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              <h4 style={{ color: '#ef4444', marginBottom: '12px' }}>Site Maintenance Mode</h4>
              <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                <input type="checkbox" id="maintActive" checked={maintActive} onChange={e => setMaintActive(e.target.checked)} style={{width: '20px', height: '20px'}} />
                <label htmlFor="maintActive" style={{fontSize: '1rem', color: 'var(--color-text-main)', fontWeight: '600'}}>Enable Full Site Lockout</label>
              </div>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>Maintenance Message</label>
                <textarea value={maintMessage} onChange={e=>setMaintMessage(e.target.value)} className="input-field" rows="3" disabled={!maintActive} placeholder="The system is currently undergoing scheduled maintenance..." />
              </div>
            </div>

            <div style={{ padding: '16px', background: 'rgba(96, 165, 250, 0.05)', borderRadius: '12px', border: '1px solid rgba(96, 165, 250, 0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h4 style={{ color: '#60a5fa', margin: 0, fontSize: '1rem', fontWeight: '700' }}>Portal Version Enforcement</h4>
                <span style={{ fontSize: '0.78rem', padding: '3px 8px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                  Active Lockout Protection
                </span>
              </div>
              <p style={{ fontSize: '0.84rem', color: '#94a3b8', margin: '0 0 12px 0' }}>
                Users who are not on the newest version of the site cannot access it. If their version is older than this value, they will be blocked and asked to refresh or reopen the website.
              </p>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}>
                  <label style={styles.label}>Newest Required Version in Firebase</label>
                  <input
                    type="text"
                    value={adminRequiredVersion}
                    onChange={e => setAdminRequiredVersion(e.target.value)}
                    className="input-field"
                    placeholder="2.2.30"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleUpdateRequiredVersion}
                  className="btn-primary"
                  style={{ alignSelf: 'flex-end', padding: '10px 18px', fontSize: '0.85rem' }}
                >
                  Save Required Version
                </button>
              </div>
            </div>

            <div style={{ padding: '24px', background: 'rgba(59, 130, 246, 0.05)', borderRadius: '12px', border: '1px solid rgba(59, 130, 246, 0.2)', marginTop: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <h4 style={{ color: '#60a5fa', marginBottom: '4px', fontSize: '1.1rem', fontWeight: '700' }}>Page Access Toggles</h4>
                  <p style={{fontSize: '0.85rem', color: '#94a3b8', margin: 0}}>Enable or disable specific pages across the portal. Disabled pages will show a "Temporarily unavailable" screen to staff.</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      allDisplayToggles.forEach(item => {
                        updatePageConfig(item.key, true);
                        if (item.alias) updatePageConfig(item.alias, true);
                      });
                    }}
                    className="btn-secondary"
                    style={{ fontSize: '0.8rem', padding: '6px 14px', borderRadius: '6px' }}
                  >
                    Enable All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      allDisplayToggles.forEach(item => {
                        if (item.key !== 'adminPanel' && item.key !== 'admin') {
                          updatePageConfig(item.key, false);
                          if (item.alias && item.alias !== 'admin' && item.alias !== 'adminPanel') updatePageConfig(item.alias, false);
                        }
                      });
                    }}
                    className="btn-secondary"
                    style={{ fontSize: '0.8rem', padding: '6px 14px', borderRadius: '6px', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                  >
                    Disable All
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {toggleGroups.map(groupName => {
                  const groupItems = togglesByGroup[groupName] || [];
                      return (
                        <div key={groupName} style={{ background: 'rgba(0, 0, 0, 0.25)', padding: '14px 16px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#93c5fd', marginBottom: '12px' }}>
                            {groupName}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                            {groupItems.map(item => {
                              const isEnabled = pageConfig ? (pageConfig[item.key] !== false && (!item.alias || pageConfig[item.alias] !== false)) : true;
                              return (
                                <div
                                  key={item.key}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    background: isEnabled ? 'rgba(255,255,255,0.02)' : 'rgba(239, 68, 68, 0.06)',
                                    padding: '10px 14px',
                                    borderRadius: '8px',
                                    border: isEnabled ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(239, 68, 68, 0.3)',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    id={`toggle-${item.key}`}
                                    checked={isEnabled}
                                    onChange={(e) => {
                                      const val = e.target.checked;
                                      updatePageConfig(item.key, val);
                                      if (item.alias) updatePageConfig(item.alias, val);
                                    }}
                                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#3b82f6' }}
                                  />
                                  <label
                                    htmlFor={`toggle-${item.key}`}
                                    style={{
                                      fontSize: '0.88rem',
                                      color: isEnabled ? 'var(--color-text-main)' : '#94a3b8',
                                      cursor: 'pointer',
                                      flex: 1,
                                      fontWeight: isEnabled ? '500' : '400',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      userSelect: 'none'
                                    }}
                                  >
                                    <span>{item.label}</span>
                                    {!isEnabled && (
                                      <span style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: '700', textTransform: 'uppercase', background: 'rgba(239,68,68,0.14)', padding: '2px 5px', borderRadius: '4px' }}>
                                        Disabled
                                      </span>
                                    )}
                                  </label>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
            </div>

            <div style={{ padding: '20px', background: 'rgba(245, 158, 11, 0.05)', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.2)', marginTop: '8px' }}>
              <h4 style={{ color: '#f59e0b', marginBottom: '8px' }}>Calendar Blackout Management</h4>
              <p style={{fontSize: '0.85rem', color: '#94a3b8', marginBottom: '16px'}}>Manage dates that are unavailable for flights, with an optional blackout reason shown on the Calendar.</p>
              
              <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
                <input
                  type="date"
                  value={newUnavailableDate}
                  onChange={(e) => setNewUnavailableDate(e.target.value)}
                  className="input-field"
                  style={{ flex: '1 1 160px' }}
                />
                <input
                  type="text"
                  value={newUnavailableReason}
                  onChange={(e) => setNewUnavailableReason(e.target.value)}
                  placeholder="Optional reason (e.g. Server Maintenance, Holiday)"
                  className="input-field"
                  style={{ flex: '2 1 220px' }}
                />
                <button 
                  type="button" 
                  onClick={() => {
                    if (newUnavailableDate) {
                      addUnavailableDate(newUnavailableDate, newUnavailableReason);
                      setNewUnavailableDate('');
                      setNewUnavailableReason('');
                    }
                  }} 
                  className="btn-primary" 
                  style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b', borderColor: 'rgba(245, 158, 11, 0.4)' }}
                >
                  <Plus size={16} /> Add Date
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                {unavailableDates && unavailableDates.length > 0 ? (
                  unavailableDates.map((dateObj) => (
                    <div key={dateObj.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)', gap: '10px' }}>
                      <div style={{ minWidth: 0 }}>
                        <span style={{ color: '#e5e7eb', fontSize: '0.9rem', fontWeight: '600' }}>{dateObj.date}</span>
                        {dateObj.reason && (
                          <span style={{ color: '#fbbf24', fontSize: '0.8rem', marginLeft: '10px' }}>— {dateObj.reason}</span>
                        )}
                      </div>
                      <button 
                        type="button" 
                        onClick={() => removeUnavailableDate(dateObj.date)} 
                        style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                        title="Remove Date"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <div style={{ color: '#9ca3af', fontSize: '0.85rem', fontStyle: 'italic' }}>No unavailable dates set.</div>
                )}
              </div>
            </div>

            <button type="submit" className="btn-primary" style={styles.submitBtn}>Save System Status Settings</button>
          </form>
        </div>
      </div>

      )}

      {/* Sub Tab: Emergency Alert */}
      {activeSubTab === 'emergencyAlert' && (
      <div id="section-emergency-alert">
        <div style={styles.panelSection}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={styles.panelTitle}><AlertOctagon size={20} color="#ef4444" /> Emergency Alert System</h3>
              <p style={styles.panelSubtitle}>Dispatch high-priority fullscreen takeover alerts to all active users with audible siren.</p>
            </div>
            {emergencyAlertConfig?.isActive && (
              <button 
                type="button" 
                onClick={handleClearEmergencyAlert} 
                className="btn-danger" 
                style={{ padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <X size={16} /> Cancel Active Alert
              </button>
            )}
          </div>

          {emergencyAlertConfig?.isActive && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: '12px',
              padding: '16px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#f87171', fontWeight: 'bold' }}>
                <ShieldAlert size={20} />
                <span>ALERT BROADCAST IN PROGRESS: {emergencyAlertConfig.header}</span>
              </div>
              <p style={{ margin: 0, color: '#fca5a5', fontSize: '0.95rem' }}>{emergencyAlertConfig.message}</p>
              <span style={{ fontSize: '0.8rem', color: '#f87171' }}>
                Dispatched by {emergencyAlertConfig.senderName} at {new Date(emergencyAlertConfig.timestamp).toLocaleTimeString()}
              </span>
            </div>
          )}

          <form onSubmit={handleDispatchEmergencyAlert} style={styles.form}>
            <div style={styles.inputWrapper}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={styles.label}>Alert Header (Editable) *</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setAlertHeader('Emergency Alert');
                      setAlertSound('standard');
                    }}
                    style={{
                      background: 'rgba(59, 130, 246, 0.15)',
                      color: '#60a5fa',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    Preset: Emergency Alert
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAlertHeader('Severe Emergency Alert');
                      setAlertSound('severe');
                    }}
                    style={{
                      background: 'rgba(239, 68, 68, 0.15)',
                      color: '#f87171',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    Preset: Severe Emergency Alert
                  </button>
                </div>
              </div>
              <input
                required
                type="text"
                value={alertHeader}
                onChange={e => setAlertHeader(e.target.value)}
                placeholder="e.g. Emergency Alert, Severe Weather Warning, Security Lockdown..."
                className="input-field"
                style={{ fontWeight: '700', fontSize: '1rem' }}
              />
            </div>

            <div style={styles.inputWrapper}>
              <label style={styles.label}>Alarm Sound Intensity *</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  border: '1px solid ' + (alertSound === 'standard' ? 'rgba(59, 130, 246, 0.6)' : 'rgba(255, 255, 255, 0.1)'),
                  background: alertSound === 'standard' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(0, 0, 0, 0.2)',
                  cursor: 'pointer',
                  color: alertSound === 'standard' ? '#60a5fa' : 'var(--color-text-main)'
                }}>
                  <input
                    type="radio"
                    name="alertSound"
                    value="standard"
                    checked={alertSound === 'standard'}
                    onChange={() => setAlertSound('standard')}
                    style={{ width: '16px', height: '16px' }}
                  />
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem' }}>Less Severe Sound</strong>
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Softer dual-tone pulse warning</span>
                  </div>
                </label>

                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  border: '1px solid ' + (alertSound === 'severe' ? 'rgba(239, 68, 68, 0.6)' : 'rgba(255, 255, 255, 0.1)'),
                  background: alertSound === 'severe' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(0, 0, 0, 0.2)',
                  cursor: 'pointer',
                  color: alertSound === 'severe' ? '#f87171' : 'var(--color-text-main)'
                }}>
                  <input
                    type="radio"
                    name="alertSound"
                    value="severe"
                    checked={alertSound === 'severe'}
                    onChange={() => setAlertSound('severe')}
                    style={{ width: '16px', height: '16px' }}
                  />
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem' }}>Severe Loud Alarm Sound</strong>
                    <span style={{ fontSize: '0.78rem', color: '#fca5a5' }}>High-pitched piercing emergency siren</span>
                  </div>
                </label>
              </div>
            </div>

            <div style={styles.inputWrapper}>
              <label style={styles.label}>Alert Message & Instructions *</label>
              <textarea
                required
                value={alertMessage}
                onChange={e => setAlertMessage(e.target.value)}
                placeholder="Enter urgent information, incident details, and required actions..."
                className="input-field"
                rows="5"
                style={styles.textarea}
              />
            </div>

            {/* Password Authorization Box */}
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '12px',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#f87171', fontWeight: '700', fontSize: '0.95rem' }}>
                <Lock size={18} />
                <span>Security Authorization Required to Dispatch</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#94a3b8' }}>
                Dispatching an emergency alert takes over all user devices with loud sirens. Enter the administrative dispatch security password to confirm this action.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
                <div style={{ position: 'relative', maxWidth: '360px', width: '100%' }}>
                  <input
                    required
                    type={showAlertPassword ? "text" : "password"}
                    value={alertPassword}
                    onChange={e => {
                      setAlertPassword(e.target.value);
                      if (alertPasswordError) setAlertPasswordError('');
                    }}
                    placeholder="Enter dispatch security password..."
                    className="input-field"
                    style={{
                      borderColor: alertPasswordError ? '#ef4444' : undefined,
                      width: '100%',
                      paddingRight: '40px',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAlertPassword(prev => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 0
                    }}
                    title={showAlertPassword ? "Hide password" : "Show password"}
                  >
                    {showAlertPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {alertPasswordError && (
                  <span style={{ color: '#ef4444', fontSize: '0.82rem', fontWeight: '600' }}>
                    {alertPasswordError}
                  </span>
                )}
              </div>
            </div>

            <div style={{
              background: 'rgba(245, 158, 11, 0.08)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              padding: '12px 16px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              color: '#fcd34d',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              <Bell size={18} />
              <span><strong>Notice:</strong> All users will be locked out for 10 seconds with the selected alarm sound.</span>
            </div>

            <button 
              type="submit" 
              className="btn-danger" 
              style={{
                ...styles.submitBtn, 
                padding: '12px 24px', 
                fontSize: '0.95rem', 
                fontWeight: '700',
                background: alertSound === 'severe' || (alertHeader || '').toLowerCase().includes('severe') ? '#dc2626' : '#ea580c',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Lock size={16} /> Dispatch {alertHeader || 'Emergency Alert'}
            </button>
          </form>
        </div>
      </div>
      )}

      {/* Sub Tab: Tasks Management */}
      {activeSubTab === 'tasks' && (
        <div id="section-admin-tasks" className="admin-section active" style={{ width: '100%' }}>
          <Tasks />
        </div>
      )}

      {/* Sub Tab: Server Analytics */}
      {activeSubTab === 'analytics' && (
        <div id="section-admin-analytics" className="admin-section active" style={{ width: '100%' }}>
          <Analytics />
        </div>
      )}

      {/* Sub Tab: Support Tickets */}
      {activeSubTab === 'tickets' && (
      <div id="section-admin-tickets">
        <div style={styles.panelSection}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={styles.panelTitle}><LifeBuoy size={20} color="var(--color-primary)" /> Support Tickets Management</h3>
              <p style={styles.panelSubtitle}>Claim, reply to, escalate, or close support tickets submitted by staff and passengers.</p>
            </div>

            {/* Filter Pills & Search */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                value={ticketSearchQuery}
                onChange={e => setTicketSearchQuery(e.target.value)}
                placeholder="Search tickets..."
                className="input-field"
                style={{ width: '190px', padding: '6px 11px', fontSize: '0.82rem' }}
              />
              {[
                { id: 'all', label: `All (${tickets.length})` },
                { id: 'unclaimed', label: `Unclaimed (${unclaimedTickets.length})` },
                { id: 'mine', label: `Claimed by Me (${myClaimedTickets.length})` },
                { id: 'escalated', label: `Escalated (${escalatedTickets.length})` },
                { id: 'closed', label: `Closed (${closedTickets.length})` },
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTicketFilter(f.id)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    fontWeight: ticketFilter === f.id ? '700' : '500',
                    border: '1px solid ' + (ticketFilter === f.id ? 'rgba(59, 130, 246, 0.6)' : 'rgba(255, 255, 255, 0.1)'),
                    background: ticketFilter === f.id ? 'rgba(59, 130, 246, 0.2)' : 'rgba(0, 0, 0, 0.2)',
                    color: ticketFilter === f.id ? '#60a5fa' : '#94a3b8',
                    cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div style={styles.emptyGrid}>
              <LifeBuoy size={42} color="rgba(255,255,255,0.15)" />
              <p style={styles.emptyText}>No support tickets found under this filter.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {filteredTickets.map(ticket => {
                const isSelected = selectedTicketId === ticket.id;
                const isClaimedByMe = ticket.claimedByEmail === currentUser.email;

                return (
                  <div 
                    key={ticket.id} 
                    className="glass-panel" 
                    style={{
                      padding: '20px',
                      borderRadius: '12px',
                      border: '1px solid ' + (isSelected ? 'rgba(59, 130, 246, 0.5)' : 'rgba(255, 255, 255, 0.08)'),
                      background: isSelected ? 'rgba(30, 41, 59, 0.7)' : 'rgba(15, 23, 42, 0.5)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '14px'
                    }}
                  >
                    {/* Top Row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-text-main)', fontWeight: '700' }}>
                            {ticket.title}
                          </h4>
                          {ticket.category && (
                            <span style={{ padding: '2px 7px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '600', background: 'rgba(148, 163, 184, 0.14)', color: '#cbd5e1' }}>
                              {ticket.category}
                            </span>
                          )}
                          <select
                            value={ticket.priority || 'Normal'}
                            onChange={(e) => {
                              updateTicketPriority?.(ticket.id, e.target.value);
                              displaySuccess(`Updated ticket priority to ${e.target.value}.`);
                            }}
                            style={{
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              background: ticket.priority === 'Urgent' ? 'rgba(239,68,68,0.18)' : ticket.priority === 'High' ? 'rgba(245,158,11,0.18)' : 'rgba(59,130,246,0.15)',
                              color: ticket.priority === 'Urgent' ? '#f87171' : ticket.priority === 'High' ? '#fbbf24' : '#60a5fa',
                              border: '1px solid rgba(255,255,255,0.12)',
                              cursor: 'pointer'
                            }}
                            title="Change ticket priority"
                          >
                            <option value="Normal">Normal</option>
                            <option value="High">High</option>
                            <option value="Urgent">Urgent</option>
                          </select>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: '700',
                            background: ticket.status === 'Open' ? 'rgba(59, 130, 246, 0.15)' : ticket.status === 'Escalated' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                            color: ticket.status === 'Open' ? '#60a5fa' : ticket.status === 'Escalated' ? '#f59e0b' : '#34d399',
                            border: '1px solid ' + (ticket.status === 'Open' ? 'rgba(59, 130, 246, 0.3)' : ticket.status === 'Escalated' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)')
                          }}>
                            {ticket.status}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: '#94a3b8' }}>
                          <span>Opened by <strong>{ticket.authorName}</strong> ({ticket.authorType || 'Staff'})</span>
                          <span>•</span>
                          <span>{new Date(ticket.timestamp).toLocaleString()}</span>
                          <span>•</span>
                          <span>{ticket.comments?.length || 0} replies</span>
                        </div>
                      </div>

                      {/* Claim Status & Actions */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {ticket.claimedByName ? (
                          <span style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            background: isClaimedByMe ? 'rgba(16, 185, 129, 0.15)' : 'rgba(99, 102, 241, 0.15)',
                            color: isClaimedByMe ? '#34d399' : '#818cf8',
                            border: '1px solid ' + (isClaimedByMe ? 'rgba(16, 185, 129, 0.3)' : 'rgba(99, 102, 241, 0.3)'),
                            fontWeight: '600'
                          }}>
                            {isClaimedByMe ? 'Claimed by You' : `Assisting: ${ticket.claimedByName}`}
                          </span>
                        ) : (
                          <span style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            fontWeight: '600'
                          }}>
                            Unclaimed
                          </span>
                        )}

                        {/* Admin Action Buttons */}
                        {(!ticket.claimedByEmail || ticket.claimedByEmail !== currentUser.email) && ticket.status !== 'Closed' && (
                          <button
                            type="button"
                            onClick={() => { claimTicket(ticket.id); displaySuccess(`Ticket claimed! Automated response sent.`); }}
                            className="btn-primary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '6px', cursor: 'pointer' }}
                          >
                            Claim Ticket
                          </button>
                        )}
                        {ticket.status !== 'Escalated' && (
                          <button
                            type="button"
                            onClick={() => { escalateTicket(ticket.id); displaySuccess('Ticket escalated.'); }}
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.8rem',
                              borderRadius: '6px',
                              background: 'rgba(245, 158, 11, 0.15)',
                              color: '#f59e0b',
                              border: '1px solid rgba(245, 158, 11, 0.3)',
                              cursor: 'pointer'
                            }}
                          >
                            Escalate
                          </button>
                        )}
                        {ticket.status !== 'Closed' ? (
                          <button
                            type="button"
                            onClick={() => { closeTicket(ticket.id); displaySuccess('Ticket closed.'); }}
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.8rem',
                              borderRadius: '6px',
                              background: 'rgba(16, 185, 129, 0.15)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              cursor: 'pointer'
                            }}
                          >
                            Close
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { updateTicketStatus(ticket.id, 'Open'); displaySuccess('Ticket re-opened.'); }}
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.8rem',
                              borderRadius: '6px',
                              background: 'rgba(59, 130, 246, 0.15)',
                              color: '#60a5fa',
                              border: '1px solid rgba(59, 130, 246, 0.3)',
                              cursor: 'pointer'
                            }}
                          >
                            Re-open
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedTicketId(isSelected ? null : ticket.id)}
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.8rem',
                            borderRadius: '6px',
                            background: 'rgba(255, 255, 255, 0.08)',
                            color: 'var(--color-text-main)',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            cursor: 'pointer'
                          }}
                        >
                          {isSelected ? 'Collapse' : 'View Thread'}
                        </button>
                      </div>
                    </div>

                    {/* Ticket Description */}
                    <div style={{
                      background: 'rgba(0, 0, 0, 0.2)',
                      padding: '12px 16px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.04)',
                      fontSize: '0.92rem',
                      color: 'var(--color-text-main)',
                      whiteSpace: 'pre-wrap'
                    }}>
                      {ticket.description}
                      {Array.isArray(ticket.attachments) && ticket.attachments.length > 0 && (
                        <div style={{ marginTop: '10px' }}>
                          <PhotoAttachmentGallery photos={ticket.attachments} title="Attached Photos" />
                        </div>
                      )}
                    </div>

                    {/* Thread Details when expanded */}
                    {isSelected && (
                      <div style={{
                        marginTop: '8px',
                        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                        paddingTop: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px'
                      }}>
                        <h5 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-primary)' }}>Conversation Thread</h5>

                        {(() => {
                          const threadComments = Array.isArray(ticket.comments) 
                            ? ticket.comments 
                            : (ticket.comments && typeof ticket.comments === 'object' ? Object.values(ticket.comments) : []);

                          if (threadComments.length === 0) {
                            return (
                              <p style={{ fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic', margin: '4px 0' }}>No replies in this thread yet.</p>
                            );
                          }

                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {threadComments.map(c => {
                                const isSys = c.isSystem || c.authorEmail === 'system';
                                return (
                                  <div
                                    key={c.id || Math.random()}
                                    style={{
                                      background: isSys ? 'rgba(99, 102, 241, 0.1)' : c.isAdmin ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                                      border: '1px solid ' + (isSys ? 'rgba(99, 102, 241, 0.25)' : c.isAdmin ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.05)'),
                                      borderRadius: '8px',
                                      padding: '10px 14px',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '4px'
                                    }}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                                      <strong style={{ color: isSys ? '#a5b4fc' : c.isAdmin ? '#f87171' : '#60a5fa' }}>
                                        {c.authorName || 'Staff'} {isSys ? '(Automated)' : c.isAdmin ? '(Admin)' : ''}
                                      </strong>
                                      <span style={{ color: '#94a3b8' }}>{c.timestamp ? new Date(c.timestamp).toLocaleString() : ''}</span>
                                    </div>
                                    {c.text && <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--color-text-main)' }}>{c.text}</p>}
                                    {Array.isArray(c.attachments) && c.attachments.length > 0 && (
                                      <div style={{ marginTop: '4px' }}>
                                        <PhotoAttachmentGallery photos={c.attachments} compact />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}

                        {/* Admin Reply Form */}
                        {ticket.status !== 'Closed' && (
                          <form onSubmit={(e) => handleAdminTicketReply(e, ticket.id)} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <input
                                type="text"
                                value={adminTicketReplies[ticket.id] || ''}
                                onChange={e => setAdminTicketReplies(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                                placeholder="Write admin reply..."
                                className="input-field"
                                style={{ flex: 1 }}
                              />
                              <button 
                                type="submit" 
                                className="btn-primary" 
                                disabled={Boolean(adminTicketUploading[ticket.id]) || (!(adminTicketReplies[ticket.id] || '').trim() && !(adminTicketReplyPhotos[ticket.id]?.length > 0))}
                                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 18px', borderRadius: '8px', cursor: 'pointer' }}
                              >
                                <Send size={15} /> Send Reply
                              </button>
                            </div>
                            <PhotoUploadField
                              photos={adminTicketReplyPhotos[ticket.id] || []}
                              onChange={(nextPhotos) => setAdminTicketReplyPhotos(prev => ({ ...prev, [ticket.id]: nextPhotos }))}
                              folder="ticket_attachments"
                              maxFiles={4}
                              label="Attach Photo"
                              compact
                              onUploadingChange={(isUp) => setAdminTicketUploading(prev => ({ ...prev, [ticket.id]: isUp }))}
                            />
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      )}

      
      {/* Sub Tab: Honors Management */}
      {activeSubTab === 'honors' && (
      <div id="section-honors" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Pending Requests Queue */}
        <div style={styles.panelSection}>
          <div style={styles.sectionHeader}>
            <h3 style={styles.panelTitle}><Award size={20} color="#10b981" /> Pending Honor Requests ({pendingHonorRequests.length})</h3>
          </div>
          {pendingHonorRequests.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: '8px 0 0 0' }}>
              No pending badge requests at the moment.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              {pendingHonorRequests.map(req => {
                const badge = getBadgeById(req.badgeId);
                return (
                  <div
                    key={req.id}
                    className="glass-panel"
                    style={{
                      padding: '16px',
                      borderRadius: '12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 260px', minWidth: 0 }}>
                      {badge && <HonorBadgeIcon badge={badge} size={52} />}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: 'var(--color-text-main)', fontSize: '0.98rem' }}>
                          {req.staffName} requested <span style={{ color: '#10b981' }}>{badge?.name || req.badgeName}</span>
                        </div>
                        <div style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                          {req.reason}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                          {req.staffEmail} &bull; {req.createdAt ? new Date(req.createdAt).toLocaleString() : 'Recent'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        placeholder="Optional admin note..."
                        value={honorReviewNotes[req.id] || ''}
                        onChange={e => setHonorReviewNotes(prev => ({ ...prev, [req.id]: e.target.value }))}
                        className="input-field"
                        style={{ width: '190px', padding: '7px 10px', fontSize: '0.84rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (approveHonorRequest(req.id, honorReviewNotes[req.id] || '')) {
                            displaySuccess(`Approved "${badge?.name || req.badgeName}" for ${req.staffName}.`);
                            setHonorReviewNotes(prev => ({ ...prev, [req.id]: '' }));
                          }
                        }}
                        className="btn-success"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 13px', fontSize: '0.84rem' }}
                      >
                        <Check size={14} /> Accept & Award
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (declineHonorRequest(req.id, honorReviewNotes[req.id] || '')) {
                            displaySuccess(`Declined "${badge?.name || req.badgeName}" request from ${req.staffName}.`);
                            setHonorReviewNotes(prev => ({ ...prev, [req.id]: '' }));
                          }
                        }}
                        className="btn-danger"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 13px', fontSize: '0.84rem' }}
                      >
                        <X size={14} /> Decline
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Award a Badge Directly */}
        <div style={styles.panelSection}>
          <div style={styles.sectionHeader}>
            <h3 style={styles.panelTitle}><Plus size={20} color="var(--color-primary)" /> Award Honor Badge to Staff ({HONORS_CATALOG.length} Available Badges)</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginTop: '12px' }}>
            <div>
              <label style={styles.label}>Select Staff Member</label>
              <select
                value={honorAwardStaffEmail}
                onChange={e => setHonorAwardStaffEmail(e.target.value)}
                className="input-field"
                style={{ width: '100%' }}
              >
                <option value="">Choose staff member...</option>
                {approvedUsers.map(u => (
                  <option key={u.email} value={u.email}>
                    {u.firstName} {u.lastName} (@{u.robloxUsername || 'N/A'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.label}>Filter Badge Category</label>
              <select
                value={honorCategoryFilter}
                onChange={e => setHonorCategoryFilter(e.target.value)}
                className="input-field"
                style={{ width: '100%' }}
              >
                {HONOR_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.label}>Search Badges</label>
              <input
                type="text"
                placeholder="Search e.g. Awesome attender, Safety..."
                value={honorSearchQuery}
                onChange={e => setHonorSearchQuery(e.target.value)}
                className="input-field"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* Visual Hex Crest Picker */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            gap: '10px',
            maxHeight: '280px',
            overflowY: 'auto',
            marginTop: '14px',
            padding: '4px',
          }}>
            {HONORS_CATALOG.filter(b => {
              const catMatch = honorCategoryFilter === 'All' || b.category === honorCategoryFilter;
              const qMatch = !honorSearchQuery.trim() || `${b.name} ${b.shortDesc}`.toLowerCase().includes(honorSearchQuery.toLowerCase());
              return catMatch && qMatch;
            }).map(badge => {
              const isSelected = honorAwardBadgeId === badge.id;
              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setHonorAwardBadgeId(badge.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: isSelected ? '2px solid #10b981' : '1px solid var(--color-border)',
                    background: isSelected ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.06)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: 'var(--color-text-main)',
                  }}
                >
                  <HonorBadgeIcon badge={badge} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{badge.name}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{badge.category}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginTop: '14px' }}>
            {(() => {
              const previewBadge = getBadgeById(honorAwardBadgeId);
              return previewBadge ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '10px', background: 'rgba(148,163,184,0.08)', border: '1px solid var(--color-border)' }}>
                  <HonorBadgeIcon badge={previewBadge} size={28} />
                  <strong style={{ fontSize: '0.85rem', color: 'var(--color-text-main)' }}>{previewBadge.name}</strong>
                </div>
              ) : null;
            })()}
            <input
              type="text"
              placeholder="Citation / reason for awarding this badge..."
              value={honorAwardNote}
              onChange={e => setHonorAwardNote(e.target.value)}
              className="input-field"
              style={{ flex: '1 1 240px' }}
            />
            <button
              type="button"
              className="btn-primary"
              disabled={!honorAwardStaffEmail || !honorAwardBadgeId}
              onClick={() => {
                const ok = awardHonorBadge(honorAwardStaffEmail, honorAwardBadgeId, honorAwardNote);
                if (ok) {
                  const badgeObj = getBadgeById(honorAwardBadgeId);
                  displaySuccess(`Awarded "${badgeObj?.name || honorAwardBadgeId}" badge!`);
                  setHonorAwardNote('');
                } else {
                  displaySuccess('Staff member already holds this Honor badge.');
                }
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px' }}
            >
              <Award size={16} /> Award Badge
            </button>
          </div>
        </div>

        {/* Staff Honors Summary & Request History */}
        <div style={styles.panelSection}>
          <h3 style={styles.panelTitle}>Awarded Staff Honors Roster</h3>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>Staff Member</th>
                  <th style={styles.th}>Total</th>
                  <th style={styles.th}>Awarded Badges (Click &times; to revoke)</th>
                </tr>
              </thead>
              <tbody>
                {approvedUsers.map(u => {
                  const list = getUserHonorsList(u);
                  return (
                    <tr key={u.email} style={styles.trBody}>
                      <td style={styles.td}>
                        <strong>{u.firstName} {u.lastName}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>@{u.robloxUsername}</div>
                      </td>
                      <td style={styles.td}><strong>{list.length}</strong></td>
                      <td style={styles.td}>
                        {list.length === 0 ? (
                          <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>None yet</span>
                        ) : (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {list.map(h => {
                              const badge = getBadgeById(h.badgeId);
                              if (!badge) return null;
                              return (
                                <span
                                  key={badge.id}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '4px 8px',
                                    borderRadius: '999px',
                                    background: 'rgba(148, 163, 184, 0.1)',
                                    border: '1px solid var(--color-border)',
                                    fontSize: '0.78rem',
                                  }}
                                >
                                  <HonorBadgeIcon badge={badge} size={20} />
                                  <span>{badge.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm(`Revoke "${badge.name}" from ${u.firstName}?`)) {
                                        revokeHonorBadge(u.email, badge.id);
                                        displaySuccess(`Revoked ${badge.name} from ${u.firstName}.`);
                                      }
                                    }}
                                    style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 2px', fontWeight: 700 }}
                                    title="Revoke badge"
                                  >
                                    &times;
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}

      </div>
      </div>

    </div>

      {/* Audit Log Modal */}
      {selectedAuditLog && createPortal(
        <div style={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) setSelectedAuditLog(null); }}>
          <div className="glass-panel" style={{...styles.modal, width: '500px'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexShrink: 0}}>
              <h3 style={{color: 'var(--color-text-main)', fontSize: '1.2rem', margin: 0}}>Audit Log Details</h3>
              <button type="button" onClick={() => setSelectedAuditLog(null)} style={{background: 'transparent', border: 'none', color: 'var(--color-text-main)', cursor: 'pointer', padding: '4px'}}><X size={20}/></button>
            </div>
            <div style={{background: 'rgba(0,0,0,0.3)', padding: '16px', borderRadius: '8px', overflowX: 'auto'}}>
              <pre style={{color: '#a7f3d0', fontSize: '0.85rem', margin: 0}}>
                {JSON.stringify(selectedAuditLog, null, 2)}
              </pre>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Infraction Modal */}
      <LogConsequenceModal
        isOpen={showInfractionModal}
        onClose={() => setShowInfractionModal(false)}
        users={users}
        currentUser={currentUser}
        infractions={infractions}
        onSubmitConsequence={handleAddInfraction}
      />

      {/* Modal: Consequence Logged Summary UI for Admin */}
      <ConsequenceLoggedModal
        isOpen={showLoggedSummaryModal}
        onClose={() => setShowLoggedSummaryModal(false)}
        targetUser={loggedSummaryData?.targetUser}
        targetEmail={loggedSummaryData?.targetEmail}
        loggedConsequence={loggedSummaryData?.loggedConsequence}
        stats={loggedSummaryData?.stats}
        onViewAll={() => setActiveSubTab('infractions')}
      />

      {/* Modal: Live Flight Consequence Board */}
      <ConsequenceBoardModal
        isOpen={showConsequenceBoard}
        onClose={() => setShowConsequenceBoard(false)}
      />

      {/* Reschedule Detention Modal */}
      {rescheduleModalItem && createPortal(
        <div style={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) setRescheduleModalItem(null); }}>
          <div className="glass-panel" style={{ ...styles.modal, width: '440px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexShrink: 0 }}>
              <h3 style={{ color: 'var(--color-text-main)', fontSize: '1.2rem', margin: 0 }}>
                Reschedule Detention
              </h3>
              <button 
                type="button" 
                onClick={() => setRescheduleModalItem(null)} 
                style={{ background: 'transparent', border: 'none', color: 'var(--color-text-main)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ marginBottom: '16px', fontSize: '0.9rem', color: '#9ca3af' }}>
              Staff: <strong>{rescheduleModalItem.staffName}</strong> ({rescheduleModalItem.type})
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!rescheduleNewDate) return alert('Please enter a date.');
                rescheduleDetention(rescheduleModalItem.id, rescheduleNewDate, rescheduleNewTime, rescheduleNewLocation);
                setRescheduleModalItem(null);
                displaySuccess('Detention rescheduled successfully.');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              <div style={styles.inputWrapper}>
                <label style={styles.label}>New Detention Date *</label>
                <input
                  type="date"
                  required
                  value={rescheduleNewDate}
                  onChange={e => setRescheduleNewDate(e.target.value)}
                  className="input-field"
                />
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Detention Time Slot *</label>
                <input
                  type="text"
                  required
                  value={rescheduleNewTime}
                  onChange={e => setRescheduleNewTime(e.target.value)}
                  placeholder="e.g. 17:15 - 17:55"
                  className="input-field"
                />
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Detention Location *</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  {['HQ', 'Discord', 'Hall', 'N/A'].map(loc => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setRescheduleNewLocation(loc)}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        border: '1px solid',
                        borderColor: rescheduleNewLocation === loc ? '#f59e0b' : 'rgba(255,255,255,0.1)',
                        background: rescheduleNewLocation === loc ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255,255,255,0.05)',
                        color: rescheduleNewLocation === loc ? '#f59e0b' : '#d1d5db',
                        cursor: 'pointer'
                      }}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={rescheduleNewLocation}
                  onChange={e => setRescheduleNewLocation(e.target.value)}
                  placeholder="e.g. HQ, Discord, Hall, N/A"
                  className="input-field"
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setRescheduleModalItem(null)}
                  className="btn-secondary"
                  style={{ padding: '8px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ padding: '8px 20px', borderRadius: '8px' }}
                >
                  Confirm Reschedule
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Temporary Password Notification Modal */}
      {tempPasswordModal && createPortal(
        <div style={styles.overlay}>
          <div className="glass-panel" style={{ ...styles.modal, width: '420px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                onClick={() => setTempPasswordModal(null)} 
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'rgba(59, 130, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Key size={28} color="#3b82f6" />
              </div>
            </div>

            <h3 style={{ color: 'var(--color-text-main)', fontSize: '1.25rem', fontWeight: '700', margin: '0 0 6px 0' }}>
              Temporary Password Issued
            </h3>
            <p style={{ color: '#9ca3af', fontSize: '0.85rem', marginBottom: '18px' }}>
              A temporary password has been set for <strong>{tempPasswordModal.email}</strong>.
            </p>

            <div style={{ 
              backgroundColor: 'rgba(0, 0, 0, 0.4)', 
              border: '1px solid rgba(59, 130, 246, 0.35)', 
              borderRadius: '8px', 
              padding: '16px', 
              marginBottom: '16px' 
            }}>
              <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#60a5fa', fontWeight: '700', marginBottom: '6px' }}>
                Temporary Password
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: '800', letterSpacing: '2px', color: '#ffffff', fontFamily: 'monospace' }}>
                {tempPasswordModal.password}
              </div>
            </div>

            <p style={{ fontSize: '0.8rem', color: '#9ca3af', lineHeight: '1.4', marginBottom: '20px' }}>
              Send this temporary password to the staff member. When they enter it to log in, they will automatically receive a prompt to create their own new password.
            </p>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => copyToClipboard(tempPasswordModal.password, 'Copied temporary password!')}
                className="btn-primary"
                style={{ padding: '10px 20px', borderRadius: '8px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Copy size={16} /> Copy Password
              </button>
              <button
                type="button"
                onClick={() => setTempPasswordModal(null)}
                className="btn-secondary"
                style={{ padding: '10px 18px', borderRadius: '8px', fontSize: '0.85rem' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}

const styles = {
  layoutContainer: { display: 'flex', gap: '24px', alignItems: 'flex-start', paddingBottom: '16px' },
  sidebar: {
    width: '264px',
    position: 'sticky',
    top: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    flexShrink: 0,
    height: 'max-content',
    maxHeight: 'calc(100vh - 40px)',
    overflowY: 'auto',
    background: 'rgba(13, 21, 41, 0.72)',
    padding: '14px',
    borderRadius: '16px',
    border: '1px solid var(--color-border)',
    boxShadow: '0 10px 26px -12px rgba(2, 6, 23, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.05)'
  },
  mainContent: { flex: 1, display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0, paddingBottom: '24px' },
  subTabContainer: { display: 'flex', gap: '8px', flexWrap: 'wrap', background: 'rgba(13, 21, 41, 0.6)', padding: '6px', borderRadius: '12px', border: '1px solid var(--color-border)', overflowX: 'auto' },
  successAlert: { background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '10px', padding: '12px 16px', fontSize: '0.9rem', color: '#a7f3d0' },
  securityAlert: { background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '10px', padding: '12px 16px', fontSize: '0.85rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' },
  panelSection: { display: 'flex', flexDirection: 'column', gap: '16px' },
  panelTitle: { fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-text-main)' },
  panelSubtitle: { fontSize: '0.875rem', color: 'var(--color-text-muted)', marginTop: '-8px' },
  emptyGrid: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '52px 20px', borderRadius: '14px', border: '1px dashed var(--color-border)', background: 'rgba(13, 21, 41, 0.35)' },
  emptyText: { color: 'var(--color-text-muted)', fontSize: '0.95rem' },
  tableWrapper: { width: '100%', overflowX: 'auto', background: 'rgba(13, 21, 41, 0.58)', borderRadius: '14px', border: '1px solid var(--color-border)', boxShadow: '0 8px 24px -12px rgba(2, 6, 23, 0.45)' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' },
  trHead: { borderBottom: '1px solid var(--color-border)', background: 'rgba(99, 102, 241, 0.08)' },
  th: { padding: '13px 16px', fontWeight: '700', color: '#a5b4fc', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' },
  trBody: { borderBottom: '1px solid var(--color-border)', transition: 'background-color 0.15s ease' },
  td: { padding: '13px 16px', color: 'var(--color-text-main)', verticalAlign: 'middle' },
  actionRow: { display: 'flex', gap: '8px' },
  actionMiniBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 12px', borderRadius: '8px', fontSize: '0.8rem', cursor: 'pointer' },
  roleBtn: { padding: '6px 12px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '600' },
  form: { display: 'flex', flexDirection: 'column', gap: '18px', background: 'rgba(13, 21, 41, 0.6)', border: '1px solid var(--color-border)', padding: '24px', borderRadius: '16px', maxWidth: '100%', boxSizing: 'border-box' },
  formRow: { display: 'flex', gap: '20px', flexWrap: 'wrap' },
  inputWrapper: { flex: 1, minWidth: 'min(240px, 100%)', display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.85rem', fontWeight: '500', color: 'var(--color-text-muted)' },
  textarea: { resize: 'vertical', minHeight: '80px' },
  confidentialTextarea: { resize: 'vertical', minHeight: '60px', borderStyle: 'dashed', borderColor: 'rgba(6, 182, 212, 0.3)', background: 'rgba(6, 182, 212, 0.02)' },
  submitBtn: { padding: '10px 20px', borderRadius: '8px', fontSize: '0.85rem', cursor: 'pointer', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px' },
  infractionBadge: { background: 'rgba(239, 68, 68, 0.12)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '6px', padding: '3px 10px', fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', whiteSpace: 'nowrap' },
  confidentialNote: { marginTop: '8px', color: '#67e8f9', fontSize: '0.8rem', fontStyle: 'italic' },
  loaList: { display: 'flex', flexDirection: 'column', gap: '16px' },
  loaCard: { padding: '20px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '16px' },
  loaCardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-border)', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' },
  loaDateText: { background: 'rgba(255,255,255,0.03)', border: '1px solid var(--color-border)', padding: '4px 8px', borderRadius: '6px', fontSize: '0.8rem', color: 'var(--color-text-main)', fontWeight: '600' },
  loaReasonBox: { display: 'flex', flexDirection: 'column', gap: '4px' },
  loaReasonLabel: { fontSize: '0.75rem', fontWeight: '600', color: 'var(--color-primary)', textTransform: 'uppercase' },
  loaReasonText: { fontSize: '0.875rem', color: 'var(--color-text-main)', lineHeight: '1.4' },
  loaActionPanel: { borderTop: '1px dashed var(--color-border)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' },
  loaActionButtons: { display: 'flex', gap: '10px' },
  loaActionBtn: { padding: '8px 16px', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' },
  overlay: { 
    position: 'fixed', 
    inset: 0,
    width: '100vw', 
    height: '100vh', 
    background: 'rgba(2, 6, 23, 0.72)', 
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    zIndex: 9999, 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'center',
    padding: '16px',
    boxSizing: 'border-box',
    overflowY: 'auto'
  },
  modal: { 
    padding: '24px', 
    display: 'flex', 
    flexDirection: 'column', 
    maxHeight: 'min(90vh, 850px)', 
    maxWidth: 'calc(100vw - 32px)', 
    width: '100%', 
    boxSizing: 'border-box',
    overflowY: 'auto',
    WebkitOverflowScrolling: 'touch',
    borderRadius: '16px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
  },
  composeBox: { padding: '24px', borderRadius: '12px', maxWidth: '100%', boxSizing: 'border-box' },
  composeTitle: { fontSize: '1.25rem', fontWeight: '700', color: 'var(--color-text-main)', marginBottom: '16px' }
};
