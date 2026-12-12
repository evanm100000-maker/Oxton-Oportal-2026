import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plane, ClipboardList, Calendar, FileText, ChevronRight,
  AlertTriangle, Slash, Settings, LogOut, ArrowLeft, User, Trophy, Medal, Award, MessageSquare, Eye,
  Activity, CheckSquare, LifeBuoy, BarChart2, Megaphone, Bell, BellOff, Battery, BatteryCharging, BatteryFull, BatteryMedium, BatteryLow, BatteryWarning, Clock,
  GraduationCap, Phone, ShieldCheck, Package
} from 'lucide-react';

import { formatCustomLongDate, formatFlightForViewer } from '../utils/timeUtils';
import { isScheduledSanctionType } from './ConsequenceLoggedModal';
import OlloAvatar from './OlloAvatar';
import OlloAssistantModal from './OlloAssistantModal';
import OlloTour from './OlloTour';
import HonorBadgeIcon from './HonorBadgeIcon';
import { getBadgeById, getUserHonorsList, getUserPendingHonorPacks } from '../utils/honorsData';

// Code-split subcomponents for fast initial page load and minimal memory footprint
const Announcements = React.lazy(() => import('./Announcements'));
const AllocationRequests = React.lazy(() => import('./AllocationRequests'));
const Performance = React.lazy(() => import('./Performance'));
const Tasks = React.lazy(() => import('./Tasks'));
const Homework = React.lazy(() => import('./Homework'));
const SupportTickets = React.lazy(() => import('./SupportTickets'));
const Analytics = React.lazy(() => import('./Analytics'));
const LeaveOfAbsence = React.lazy(() => import('./LeaveOfAbsence'));
const Documents = React.lazy(() => import('./Documents'));
const Policies = React.lazy(() => import('./Policies'));
const Reports = React.lazy(() => import('./Reports'));
const Infractions = React.lazy(() => import('./Infractions'));
const AdminPanel = React.lazy(() => import('./AdminPanel'));
const Honors = React.lazy(() => import('./Honors'));
const SettingsModal = React.lazy(() => import('./SettingsModal'));
const NotificationsModal = React.lazy(() => import('./NotificationsModal'));
const CallModal = React.lazy(() => import('./CallModal'));
const StaffChat = React.lazy(() => import('./StaffChat'));
const AllStaff = React.lazy(() => import('./AllStaff'));
const Events = React.lazy(() => import('./Events'));
const Meetings = React.lazy(() => import('./Meetings'));
const CalendarPage = React.lazy(() => import('./CalendarPage'));
const FlightRegister = React.lazy(() => import('./FlightRegister'));

const TabLoadingFallback = () => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '350px', gap: '14px', color: 'var(--color-text-muted)' }}>
    <div style={{ width: '28px', height: '28px', borderRadius: '50%', border: '3px solid rgba(255,255,255,0.1)', borderTopColor: '#3b82f6', animation: 'spin 0.8s linear infinite' }} />
    <span style={{ fontSize: '0.85rem' }}>Loading content...</span>
  </div>
);

// Isolated Clock & Battery Widget - prevents Dashboard from re-rendering every 1 second
const DashboardClockWidget = React.memo(function DashboardClockWidget({ showClockBattery, useLongDateFormat, use24HourClock }) {
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [batteryLevel, setBatteryLevel] = useState(null);
  const [isCharging, setIsCharging] = useState(false);
  const [hasBattery, setHasBattery] = useState(false);

  React.useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    if ('getBattery' in navigator) {
      navigator.getBattery().then((battery) => {
        const checkBattery = () => {
          const isDesktopFake = battery.charging && battery.chargingTime === 0 && battery.dischargingTime === Infinity && battery.level === 1;
          setHasBattery(!isDesktopFake);
          setBatteryLevel(Math.round(battery.level * 100));
          setIsCharging(battery.charging);
        };
        checkBattery();
        battery.addEventListener('levelchange', checkBattery);
        battery.addEventListener('chargingchange', checkBattery);
      }).catch(() => {
        setHasBattery(false);
      });
    }
  }, []);

  if (!showClockBattery) return null;

  return (
    <div className="dashboard-clock-widget" style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--color-text-muted)', fontSize: '0.84rem', fontWeight: '600', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-main)' }}>
        <Clock size={15} color="#818cf8" />
        <span>
          {useLongDateFormat 
            ? formatCustomLongDate(currentTime)
            : currentTime.toLocaleDateString()}
        </span>
        <span style={{ opacity: 0.35 }}>•</span>
        <span>
          {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: !use24HourClock })}
        </span>
      </div>
      {hasBattery && batteryLevel !== null && (
        <>
          <div style={{ width: '1px', height: '14px', background: 'var(--color-border)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: batteryLevel <= 20 && !isCharging ? '#ef4444' : 'var(--color-text-main)' }}>
            {(() => {
              if (isCharging) return <BatteryCharging size={15} color="#10b981" />;
              if (batteryLevel > 80) return <BatteryFull size={15} color="#10b981" />;
              if (batteryLevel > 40) return <BatteryMedium size={15} color="#38bdf8" />;
              if (batteryLevel > 15) return <BatteryLow size={15} color="#f59e0b" />;
              return <BatteryWarning size={15} color="#ef4444" />;
            })()}
            <span>{batteryLevel}%</span>
          </div>
        </>
      )}
    </div>
  );
});

const tabToPath = {
  home: '/',
  calendar: '/calendar',
  announcements: '/announcements',
  events: '/events',
  meetings: '/meetings',
  performance: '/performance',
  tasks: '/tasks',
  homework: '/homework',
  homwork: '/homework',
  tickets: '/tickets',
  staffChat: '/staff-chat',
  honors: '/honors',
  leaderboard: '/honors',
  allStaff: '/all-staff',
  reports: '/reports',
  logs: '/flight-register',
  register: '/flight-register',
  allocation: '/allocation-requests',
  loa: '/loa',
  documents: '/documents',
  policies: '/policies',
  analytics: '/analytics',
  infractions: '/infractions',
  admin: '/admin'
};
const pathToTab = Object.fromEntries(Object.entries(tabToPath).map(([k, v]) => [v, k]));

export default function Dashboard() {
  const { currentUser, logout, chatMessages, infractions, flights, flightLogs = [], pageConfig, superAdminEmail, tasks, announcements, documents, reports, showClockBattery, use24HourClock, useLongDateFormat, userNotifications = [], unseenNotificationsCount = 0, markNotificationsAsSeen, quotaConfig, isDnd, toggleDnd, completeOlloTour } = useApp();

  // Compute flight quota progress: 3 completed flights needed to be full (100%)
  // Either verified 'Present' on submitted flight register OR approved flight log in the current quota period
  const userCompletedFlights = React.useMemo(() => {
    if (!currentUser?.email) return 0;
    const safeEmail = currentUser.email.replace(/\./g, ',');
    const resetTime = quotaConfig?.lastResetDate ? new Date(quotaConfig.lastResetDate).getTime() : 0;
    
    // Flights where admin marked user Present or Late on submitted register
    const verifiedPresentFlightIds = new Set();
    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[safeEmail];
      if ((mark === 'Present' || mark === 'Late') && f.registerSubmitted) {
        const flightTime = f.registerSubmittedAt 
          ? new Date(f.registerSubmittedAt).getTime() 
          : (f.date ? new Date(`${f.date}T${f.time || '00:00'}`).getTime() : 0);
        if (flightTime >= resetTime) {
          verifiedPresentFlightIds.add(f.id);
        }
      }
    });

    // Approved flight logs
    (flightLogs || []).forEach(log => {
      if (log.status === 'Approved' && log.submitterEmail === currentUser.email) {
        const logTime = log.timestamp ? new Date(log.timestamp).getTime() : 0;
        if (logTime >= resetTime) {
          verifiedPresentFlightIds.add(log.flightId || log.id);
        }
      }
    });

    if (currentUser.quotaFlights !== undefined && resetTime > 0 && currentUser.lastQuotaReset === quotaConfig?.lastResetDate) {
      return Number(currentUser.quotaFlights);
    }

    return verifiedPresentFlightIds.size;
  }, [flights, flightLogs, currentUser?.email, currentUser?.quotaFlights, currentUser?.lastQuotaReset, quotaConfig?.lastResetDate]);

  const quotaTarget = 3;
  const quotaPercent = Math.min(100, Math.round((userCompletedFlights / quotaTarget) * 100));
  const isQuotaFull = userCompletedFlights >= quotaTarget;
  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam) return tabParam;
    
    const currentPath = window.location.pathname;
    if (pathToTab[currentPath]) {
      return pathToTab[currentPath];
    }
    
    return sessionStorage.getItem('oxton_activeTab') || 'home';
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isOlloOpen, setIsOlloOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [lastReadChatCount, setLastReadChatCount] = useState(0);
  const [lastReadFlightCount, setLastReadFlightCount] = useState(0);
  const [lastReadAnnouncementsCount, setLastReadAnnouncementsCount] = useState(0);
  const [lastReadDocumentsCount, setLastReadDocumentsCount] = useState(0);
  const [lastReadReportsCount, setLastReadReportsCount] = useState(0);
  const [reviewedInfractionIds, setReviewedInfractionIds] = useState([]);

  React.useEffect(() => {
    if (currentUser?.email) {
      try {
        const chatRead = localStorage.getItem(`oxton_chat_read_${currentUser.email}`);
        if (chatRead !== null) setLastReadChatCount(parseInt(chatRead, 10) || 0);

        const flightRead = localStorage.getItem(`oxton_flight_read_${currentUser.email}`);
        if (flightRead !== null) setLastReadFlightCount(parseInt(flightRead, 10) || 0);

        const annRead = localStorage.getItem(`oxton_ann_read_${currentUser.email}`);
        if (annRead !== null) setLastReadAnnouncementsCount(parseInt(annRead, 10) || 0);

        const docRead = localStorage.getItem(`oxton_doc_read_${currentUser.email}`);
        if (docRead !== null) setLastReadDocumentsCount(parseInt(docRead, 10) || 0);

        const reportRead = localStorage.getItem(`oxton_report_read_${currentUser.email}`);
        if (reportRead !== null) setLastReadReportsCount(parseInt(reportRead, 10) || 0);

        const infractionsRead = localStorage.getItem(`oxton_infraction_reviewed_${currentUser.email}`);
        if (infractionsRead !== null) {
          try {
            const parsed = JSON.parse(infractionsRead);
            if (Array.isArray(parsed)) setReviewedInfractionIds(parsed);
          } catch (e) {
            console.error('Failed to parse reviewed infractions', e);
          }
        }
      } catch (e) {
        console.error('Failed to access localStorage', e);
      }
    }
  }, [currentUser?.email]);

  // First-time approved staff onboarding tour led by Ollo
  React.useEffect(() => {
    if (!currentUser?.email || !currentUser.approved || currentUser.role === 'passenger') return;
    if (currentUser.hasCompletedOlloTour === true) return;
    try {
      const localDoneKey = `oxton_ollo_tour_done_${currentUser.email.toLowerCase().trim()}`;
      if (localStorage.getItem(localDoneKey) === '1') return;
    } catch {}

    const historyLen = Array.isArray(currentUser.loginHistory) ? currentUser.loginHistory.length : 0;
    const shouldLaunchTour = currentUser.hasCompletedOlloTour === false || historyLen <= 1;
    if (shouldLaunchTour) {
      if (activeTab !== 'home') setActiveTab('home');
      const timer = setTimeout(() => setIsTourOpen(true), 420);
      return () => clearTimeout(timer);
    }
  }, [currentUser?.email, currentUser?.approved, currentUser?.role, currentUser?.hasCompletedOlloTour]);

  // Update read count when opening the chat
  React.useEffect(() => {
    if (activeTab === 'staffChat') {
      const chatLen = Array.isArray(chatMessages) ? chatMessages.length : 0;
      setLastReadChatCount(chatLen);
      localStorage.setItem(`oxton_chat_read_${currentUser.email}`, chatLen);
    }
    if (activeTab === 'allocation') {
      const flightLen = Array.isArray(flights) ? flights.length : 0;
      setLastReadFlightCount(flightLen);
      localStorage.setItem(`oxton_flight_read_${currentUser.email}`, flightLen);
    }
    if (activeTab === 'announcements') {
      const annLen = Array.isArray(announcements) ? announcements.length : 0;
      setLastReadAnnouncementsCount(annLen);
      localStorage.setItem(`oxton_ann_read_${currentUser.email}`, annLen);
    }
    if (activeTab === 'documents') {
      const docLen = Array.isArray(documents) ? documents.length : 0;
      setLastReadDocumentsCount(docLen);
      localStorage.setItem(`oxton_doc_read_${currentUser.email}`, docLen);
    }
    if (activeTab === 'reports') {
      const repLen = Array.isArray(reports) ? reports.length : 0;
      setLastReadReportsCount(repLen);
      localStorage.setItem(`oxton_report_read_${currentUser.email}`, repLen);
    }
  }, [activeTab, chatMessages, flights, announcements, documents, reports, currentUser.email]);

  React.useEffect(() => {
    sessionStorage.setItem('oxton_activeTab', activeTab);
    window.scrollTo(0, 0);
    
    const newPath = tabToPath[activeTab] || '/';
    if (window.location.pathname !== newPath) {
      const url = new URL(window.location.href);
      url.pathname = newPath;
      if (activeTab !== 'allocation') {
         url.searchParams.delete('flightId');
         url.searchParams.delete('tab');
      }
      window.history.pushState({}, '', url.toString());
    }
  }, [activeTab]);

  React.useEffect(() => {
    const handlePopState = () => {
      const currentPath = window.location.pathname;
      if (pathToTab[currentPath]) {
        setActiveTab(pathToTab[currentPath]);
      } else {
        setActiveTab('home');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const safeChatMessages = Array.isArray(chatMessages) ? chatMessages : [];
  const unreadChatCount = Math.max(0, safeChatMessages.length - lastReadChatCount);
  const unreadFlightCount = Math.max(0, (Array.isArray(flights) ? flights.length : 0) - lastReadFlightCount);
  const unreadAnnouncementsCount = Math.max(0, (Array.isArray(announcements) ? announcements.length : 0) - lastReadAnnouncementsCount);
  const unreadDocumentsCount = Math.max(0, (Array.isArray(documents) ? documents.length : 0) - lastReadDocumentsCount);
  const unreadReportsCount = Math.max(0, (Array.isArray(reports) ? reports.length : 0) - lastReadReportsCount);
  const myInfractions = React.useMemo(
    () => (Array.isArray(infractions) ? infractions : []).filter(inf => inf && inf.staffEmail?.toLowerCase().trim() === currentUser?.email?.toLowerCase().trim()),
    [infractions, currentUser?.email]
  );
  const unreadInfractions = myInfractions.filter(inf => inf && !reviewedInfractionIds.includes(inf.id));
  const upcomingSanctionsCount = React.useMemo(
    () => myInfractions.filter(inf =>
      (isScheduledSanctionType(inf.type) || inf.detentionStatus === 'Scheduled') &&
      inf.detentionStatus !== 'Passed' &&
      inf.detentionStatus !== 'Failed' &&
      !inf.courseCompleted &&
      !inf.archived
    ).length,
    [myInfractions]
  );

  const upcomingFlights = React.useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const cutoff = now.getTime() - 4 * 60 * 60 * 1000;
    return (Array.isArray(flights) ? flights : [])
      .map(f => (f ? { flight: f, timing: formatFlightForViewer(f) } : null))
      .filter(item => {
        if (!item) return false;
        if (item.timing.utcDate) {
          return item.timing.utcDate.getTime() >= cutoff;
        }
        return item.flight.date >= todayStr;
      })
      .sort((a, b) => {
        const at = a.timing.utcDate ? a.timing.utcDate.getTime() : 0;
        const bt = b.timing.utcDate ? b.timing.utcDate.getTime() : 0;
        return at - bt;
      });
  }, [flights]);
  const upcomingFlightsCount = upcomingFlights.length;
  const nextUpcomingFlight = upcomingFlights[0] || null;

  const myTasks = React.useMemo(
    () => (tasks || []).filter(t => t && t.assignedToEmail === currentUser?.email && t.status !== 'Completed'),
    [tasks, currentUser?.email]
  );
  const pendingTasksCount = myTasks.length;
  const pendingHonorPacksCount = React.useMemo(
    () => getUserPendingHonorPacks(currentUser).length,
    [currentUser]
  );

  const markInfractionsReviewed = React.useCallback(() => {
    if (!currentUser?.email) return;
    const reviewedIds = Array.from(new Set([
      ...reviewedInfractionIds,
      ...myInfractions.map(inf => inf?.id).filter(Boolean)
    ]));
    setReviewedInfractionIds(reviewedIds);
    localStorage.setItem(`oxton_infraction_reviewed_${currentUser.email}`, JSON.stringify(reviewedIds));
  }, [currentUser?.email, myInfractions, reviewedInfractionIds]);

  const reviewInfractions = () => {
    markInfractionsReviewed();
    setActiveTab('infractions');
  };

  const navGroups = [
    {
      id: 'operations',
      title: 'Flights & Schedule',
      description: 'Flight allocations, calendar, events, and meetings.',
      icon: Plane,
      color: '#3b82f6',
      items: [
        {
          id: 'allocation',
          title: 'Allocation Requests',
          description: 'View flight allocations and server links.',
          icon: Plane,
          color: '#2563eb',
          component: AllocationRequests,
          badgeCount: unreadFlightCount
        },
        {
          id: 'calendar',
          title: 'Calendar',
          description: 'Flights, events, and meetings by date.',
          icon: Calendar,
          color: '#f59e0b',
          component: CalendarPage
        },
        {
          id: 'events',
          title: 'Upcoming Events',
          description: 'Scheduled staff events and activities.',
          icon: Calendar,
          color: '#10b981',
          component: Events
        },
        {
          id: 'meetings',
          title: 'Upcoming Meetings',
          description: 'Scheduled briefings and staff meetings.',
          icon: Calendar,
          color: '#60a5fa',
          component: Meetings
        }
      ]
    },
    {
      id: 'communications',
      title: 'Team & Chat',
      description: 'Notices, staff chat, directory, and weekly standings.',
      icon: Megaphone,
      color: '#8b5cf6',
      items: [
        {
          id: 'announcements',
          title: 'Announcements',
          description: 'Latest news and updates from admins.',
          icon: Megaphone,
          color: '#8b5cf6',
          component: Announcements,
          badgeCount: unreadAnnouncementsCount
        },
        {
          id: 'staffChat',
          title: 'Messages',
          description: 'Chat with staff and security channels.',
          icon: MessageSquare,
          color: '#10b981',
          component: StaffChat,
          badgeCount: unreadChatCount
        },
        {
          id: 'allStaff',
          title: 'All Staff',
          description: 'Staff list, roles, and online status.',
          icon: User,
          color: '#8b5cf6',
          component: AllStaff
        },
        {
          id: 'honors',
          alias: 'leaderboard',
          title: 'Honors',
          description: 'Request and earn official Luma Honors badges.',
          icon: Award,
          color: '#10b981',
          component: Honors,
          badgeCount: pendingHonorPacksCount
        }
      ]
    },
    {
      id: 'personal',
      title: 'Your Work',
      description: 'Stats, tasks, homework, leave requests, and tickets.',
      icon: Activity,
      color: '#10b981',
      items: [
        {
          id: 'performance',
          title: 'My Performance',
          description: 'Flight counts, badges, and activity.',
          icon: Activity,
          color: '#ec4899',
          component: Performance
        },
        {
          id: 'tasks',
          title: 'Tasks & Assignments',
          description: 'Tasks assigned to you by admins.',
          icon: CheckSquare,
          color: '#14b8a6',
          component: Tasks,
          badgeCount: pendingTasksCount
        },
        {
          id: 'homework',
          alias: 'homwork',
          title: 'Homework',
          description: 'Google Classroom training and homework.',
          icon: GraduationCap,
          color: '#10b981',
          component: Homework
        },
        {
          id: 'loa',
          title: 'Leave of Absence',
          description: 'Request time off and view replies.',
          icon: Calendar,
          color: '#1d4ed8',
          component: LeaveOfAbsence
        },
        {
          id: 'tickets',
          title: 'Support Tickets',
          description: 'Private support tickets with admins.',
          icon: LifeBuoy,
          color: '#f43f5e',
          component: SupportTickets
        },
        {
          id: 'infractions',
          title: 'My Consequences',
          description: 'Disciplinary record and appeals.',
          icon: Slash,
          color: '#1e3a8a',
          component: Infractions,
          badgeCount: unreadInfractions.length
        }
      ]
    },
    {
      id: 'resources',
      title: 'Docs & Reports',
      description: 'Manuals, Luma Airways policies, and player reports.',
      icon: FileText,
      color: '#f59e0b',
      items: [
        {
          id: 'documents',
          title: 'Documents',
          description: 'Operations manuals, guides, and protocols.',
          icon: FileText,
          color: '#1e40af',
          component: Documents,
          badgeCount: unreadDocumentsCount
        },
        {
          id: 'policies',
          title: 'Policies',
          description: 'Luma Airways rules and staff policies.',
          icon: ShieldCheck,
          color: '#6366f1',
          component: Policies
        },
        {
          id: 'reports',
          title: 'Reports',
          description: 'Report rule-breaking players.',
          icon: AlertTriangle,
          color: '#2563eb',
          component: Reports,
          badgeCount: unreadReportsCount
        }
      ]
    },
    ...(currentUser.isAdmin ? [{
      id: 'administration',
      title: 'Admin',
      description: 'Staff approvals, schedules, and portal settings.',
      icon: Settings,
      color: '#06b6d4',
      items: [
        {
          id: 'admin',
          title: 'Admin Dashboard',
          description: 'Manage staff, flights, LOAs, tickets, and settings.',
          icon: Settings,
          color: '#06b6d4',
          component: AdminPanel,
          isAdminSpecial: true
        },
        {
          id: 'analytics',
          title: 'Analytics',
          description: 'Server stats and staff activity.',
          icon: BarChart2,
          color: '#8b5cf6',
          component: Analytics
        }
      ]
    }] : [])
  ];

  const navItems = navGroups.flatMap(group => group.items);

  // Snappy GPU-Only Transition Settings
  const pageEase = [0.22, 1, 0.36, 1];

  const renderActiveComponent = () => {
    if (activeTab === 'admin') {
      if (pageConfig && (pageConfig.adminPanel === false || pageConfig.admin === false) && currentUser?.email !== superAdminEmail) {
        return (
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px', textAlign: 'center'}}>
            <Slash size={48} color="#ef4444" style={{marginBottom: '20px'}} />
            <h2 style={{color: '#fff', fontSize: '1.5rem', marginBottom: '10px'}}>Temporarily Unavailable</h2>
            <p style={{color: '#94a3b8'}}>This page has been temporarily disabled by the administration.</p>
          </div>
        );
      }
      return <AdminPanel />;
    }
    if (activeTab === 'flightRegister' || activeTab === 'logs' || activeTab === 'register') {
      if (pageConfig && (pageConfig.flightRegister === false || pageConfig.logs === false || pageConfig.register === false) && currentUser?.email !== superAdminEmail) {
        return (
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px', textAlign: 'center'}}>
            <Slash size={48} color="#ef4444" style={{marginBottom: '20px'}} />
            <h2 style={{color: '#fff', fontSize: '1.5rem', marginBottom: '10px'}}>Temporarily Unavailable</h2>
            <p style={{color: '#94a3b8'}}>This page has been temporarily disabled by the administration.</p>
          </div>
        );
      }
      return <FlightRegister />;
    }
    const item = navItems.find(i => i.id === activeTab || i.alias === activeTab);
    if (item) {
      const isItemDisabled = pageConfig && (
        pageConfig[item.id] === false || 
        (item.alias && pageConfig[item.alias] === false)
      );
      if (isItemDisabled && currentUser?.email !== superAdminEmail) {
        return (
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px', textAlign: 'center'}}>
            <Slash size={48} color="#ef4444" style={{marginBottom: '20px'}} />
            <h2 style={{color: '#fff', fontSize: '1.5rem', marginBottom: '10px'}}>Temporarily Unavailable</h2>
            <p style={{color: '#94a3b8'}}>This page has been temporarily disabled by the administration.</p>
          </div>
        );
      }
      const Component = item.component;
      return <Component />;
    }
    return null;
  };

  return (
    <div style={styles.appWrapper}>
      {/* Navbar */}
      <nav className="glass-panel dashboard-navbar" style={styles.navbar}>
        <div className="dashboard-nav-top-row" style={styles.navTopRow}>
          <div 
            className="dashboard-nav-brand" 
            style={styles.navBrand} 
            onClick={() => setActiveTab('home')}
            title="Go to Home"
          >
            <div style={styles.navLogoBox}>
              <img src="./logo.png" alt="Oxton Logo" style={styles.navLogo} />
            </div>
            <span style={styles.navBrandText}>Oxton Oportal</span>
          </div>

          <div className="dashboard-nav-controls" style={styles.navControls}>
            <div className="dashboard-nav-user-group">
              <button
                type="button"
                data-tour-id="tour-ollo-btn"
                onClick={() => setIsOlloOpen(true)}
                className="ollo-ask-top-btn"
                title={pageConfig?.ollo === false ? 'Ollo is currently asleep' : 'Ask Ollo about flights, C4B appeals, Luma policies, or time'}
              >
                <OlloAvatar size={24} mood={pageConfig?.ollo === false ? 'sleeping' : 'happy'} />
                <span>Ask Ollo</span>
              </button>

              <div className="dashboard-profile-badge" style={styles.profileBadge} title={`${currentUser.firstName} (@${currentUser.robloxUsername})`}>
                {currentUser.profilePicture ? (
                  <img src={currentUser.profilePicture} alt="PFP" style={{width: 24, height: 24, borderRadius: '50%', objectFit: 'cover', flexShrink: 0}} />
                ) : (
                  <User size={14} color="#818cf8" style={{ flexShrink: 0 }} />
                )}
                <span style={styles.profileText}>
                  {currentUser.firstName} <span style={{ color: 'var(--color-text-muted)', fontWeight: '400' }}>@{currentUser.robloxUsername}</span>
                </span>
                {(currentUser.customRole || currentUser.requestedRank || currentUser.department) && (
                  <span
                    className="badge rank-role-pill"
                    title="Your Staff Rank / Role"
                  >
                    {currentUser.customRole || currentUser.requestedRank || currentUser.department}
                  </span>
                )}
                {currentUser.isAdmin && <span className="badge badge-admin">Admin</span>}
              </div>

              {currentUser.isAdmin && (
                <button
                  onClick={() => setActiveTab(activeTab === 'admin' ? 'home' : 'admin')}
                  className="btn-secondary"
                  style={{
                    ...styles.adminNavBtn,
                    background: activeTab === 'admin' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(99, 102, 241, 0.1)',
                    borderColor: activeTab === 'admin' ? 'rgba(56, 189, 248, 0.55)' : 'rgba(99, 102, 241, 0.3)',
                    color: activeTab === 'admin' ? '#38bdf8' : 'var(--color-text-main)',
                  }}
                >
                  <Settings size={15} />
                  <span>Admin Dashboard</span>
                </button>
              )}
            </div>

            <div className="dashboard-nav-icons" style={styles.iconActionsGroup}>
              <button 
                onClick={() => {
                  setIsNotificationsOpen(true);
                  if (markNotificationsAsSeen) markNotificationsAsSeen();
                }} 
                className="btn-secondary" 
                style={{
                  ...styles.iconActionBtn, 
                  color: isDnd ? '#f87171' : 'var(--color-text-main)', 
                  borderColor: isDnd ? 'rgba(239, 68, 68, 0.45)' : undefined,
                  background: isDnd ? 'rgba(239, 68, 68, 0.14)' : undefined,
                  position: 'relative'
                }} 
                title={isDnd ? "Notifications (Do Not Disturb ON)" : "Notifications"}
              >
                {isDnd ? <BellOff size={16} color="#f87171" /> : <Bell size={16} />}
                {unseenNotificationsCount > 0 ? (
                  <span style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    background: isDnd ? '#9ca3af' : '#ef4444',
                    color: '#fff',
                    fontSize: '10px',
                    fontWeight: '700',
                    borderRadius: '999px',
                    minWidth: '17px',
                    height: '17px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    boxShadow: isDnd ? 'none' : '0 0 8px rgba(239, 68, 68, 0.6)'
                  }}>
                    {unseenNotificationsCount > 9 ? '9+' : unseenNotificationsCount}
                  </span>
                ) : (userNotifications && userNotifications.length > 0 && (
                  <span style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    background: 'rgba(148, 163, 184, 0.28)',
                    color: 'var(--color-text-main)',
                    fontSize: '10px',
                    fontWeight: '700',
                    borderRadius: '999px',
                    minWidth: '17px',
                    height: '17px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px'
                  }}>
                    {userNotifications.length > 9 ? '9+' : userNotifications.length}
                  </span>
                ))}
              </button>

              <button 
                onClick={() => setIsCallModalOpen(true)} 
                className="btn-secondary" 
                style={{
                  ...styles.iconActionBtn, 
                  color: '#10b981', 
                  borderColor: 'rgba(16, 185, 129, 0.35)', 
                  background: 'rgba(16, 185, 129, 0.1)' 
                }}
                title="Start Voice Call"
              >
                <Phone size={16} />
              </button>

              <button onClick={() => setIsSettingsOpen(true)} className="btn-secondary" style={{...styles.iconActionBtn, color: 'var(--color-text-main)'}} title="Settings">
                <Settings size={16} />
              </button>
              
              <button onClick={logout} className="btn-secondary" style={{...styles.iconActionBtn, color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.28)'}} title="Log Out">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Integrated Status Strip: Flight Quota + Clock & Battery */}
        <div className="dashboard-nav-strip" style={styles.navStatusStrip}>
          <div
            onClick={() => setActiveTab('allocation')}
            data-tour-id="tour-quota"
            className="dashboard-quota-widget"
            style={styles.quotaWidget}
            title={`${userCompletedFlights} of ${quotaTarget} completed flights — click to view flights`}
          >
            <div style={styles.quotaHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Plane size={14} color={isQuotaFull ? '#10b981' : '#38bdf8'} />
                <span style={styles.quotaLabel}>Flight Quota</span>
              </div>
              <span style={{ ...styles.quotaValue, color: isQuotaFull ? '#10b981' : 'var(--color-text-main)' }}>
                <strong>{userCompletedFlights}</strong> / {quotaTarget} {isQuotaFull ? '✓ Done' : 'Flights'}
              </span>
            </div>
            <div style={styles.quotaBarTrack}>
              <div 
                style={{
                  ...styles.quotaBarFill,
                  width: `${quotaPercent}%`,
                  background: isQuotaFull 
                    ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)' 
                    : 'linear-gradient(90deg, #6366f1 0%, #38bdf8 100%)'
                }} 
              />
            </div>
          </div>

          <DashboardClockWidget 
            showClockBattery={showClockBattery} 
            useLongDateFormat={useLongDateFormat} 
            use24HourClock={use24HourClock} 
          />
        </div>
      </nav>

      {unreadInfractions.length > 0 && activeTab !== 'infractions' && (
        <motion.div
          initial={{ opacity: 0, y: -18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 20 }}
          style={styles.infractionAlert}
          className="glass-panel"
          role="alert"
        >
          <div style={styles.infractionAlertIcon}>
            <AlertTriangle size={22} color="var(--color-text-main)" />
          </div>
          <div style={styles.infractionAlertBody}>
            <span style={styles.infractionAlertKicker}>NEW INFRACTION</span>
            <strong style={styles.infractionAlertTitle}>
              {unreadInfractions.length === 1
                ? 'A new infraction has been added to your staff record.'
                : `${unreadInfractions.length} new infractions have been added to your staff record.`}
            </strong>
          </div>
          <button onClick={reviewInfractions} className="btn-danger" style={styles.infractionReviewBtn}>
            <Eye size={16} />
            <span>Review</span>
          </button>
        </motion.div>
      )}

      {/* Banner removed */}

      {/* Main Area */}
      <main className="dashboard-main-content" style={styles.mainContent}>
        <AnimatePresence mode="wait">
          {activeTab === 'home' ? (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: pageEase }}
              style={styles.homeContainer}
            >
            {/* Home Overview Banner & Quick Stats */}
            <div className="portal-hero-bar home-hero-card" data-tour-id="tour-hero" style={{ marginTop: '10px' }}>
              <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  {(currentUser.customRole || currentUser.requestedRank || currentUser.department || currentUser.siteRole) && (
                    <span className="badge rank-role-pill" style={{ fontSize: '0.72rem' }}>
                      {currentUser.customRole || currentUser.requestedRank || currentUser.department || currentUser.siteRole}
                    </span>
                  )}
                  {(() => {
                    const myHonors = getUserHonorsList(currentUser);
                    return myHonors.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('honors')}
                        className="home-points-pill"
                        style={{ cursor: 'pointer', border: '1px solid rgba(16, 185, 129, 0.35)', background: 'rgba(16, 185, 129, 0.14)', color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        title="Open your Honors"
                      >
                        <Award size={12} /> {myHonors.length} Honor{myHonors.length === 1 ? '' : 's'}
                      </button>
                    ) : null;
                  })()}
                  {pendingHonorPacksCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('honors')}
                      className="home-points-pill"
                      style={{
                        cursor: 'pointer',
                        border: '1px solid rgba(251, 191, 36, 0.55)',
                        background: 'rgba(245, 158, 11, 0.2)',
                        color: '#fde047',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontWeight: 700,
                      }}
                      title="You received an Honor Pack! Click to open Honors and unbox it"
                    >
                      <Package size={12} /> {pendingHonorPacksCount} Honor Pack{pendingHonorPacksCount === 1 ? '' : 's'} Ready
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', margin: '0 0 4px 0' }}>
                  <h1 style={{ ...styles.greetingText, margin: 0 }}>
                    {(() => {
                      const hour = new Date().getHours();
                      if (hour >= 6 && hour < 12) return 'Morning';
                      if (hour >= 12 && hour < 18) return 'Afternoon';
                      if (hour >= 18 && hour < 21) return 'Evening';
                      return 'Night';
                    })()}, {currentUser.firstName}!
                  </h1>
                  {(() => {
                    const myHonors = getUserHonorsList(currentUser);
                    if (myHonors.length === 0) return null;
                    return (
                      <div
                        onClick={() => setActiveTab('honors')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 9px',
                          borderRadius: '999px',
                          background: 'rgba(148, 163, 184, 0.1)',
                          border: '1px solid var(--color-border)',
                          cursor: 'pointer',
                        }}
                        title="Your awarded Luma Honors — click to view"
                      >
                        {myHonors.slice(0, 5).map(entry => {
                          const badge = getBadgeById(entry.badgeId);
                          return badge ? (
                            <HonorBadgeIcon
                              key={badge.id}
                              badge={badge}
                              size={24}
                              title={`${badge.name}: ${badge.shortDesc}`}
                            />
                          ) : null;
                        })}
                        {myHonors.length > 5 && (
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', paddingLeft: '2px' }}>
                            +{myHonors.length - 5}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <p style={{ ...styles.greetingSub, margin: 0 }}>
                  Check your flights, tasks, messages, and staff updates below.
                </p>
              </div>

              <div className="home-hero-right">
                {nextUpcomingFlight ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('allocation')}
                    className="home-next-flight-pill"
                    title="Jump to Allocation Requests"
                  >
                    <Plane size={15} color="#38bdf8" style={{ flexShrink: 0 }} />
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Next Flight
                      </div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {nextUpcomingFlight.flight.flightCode} &bull; {nextUpcomingFlight.timing.time} {nextUpcomingFlight.timing.timezone}
                      </div>
                    </div>
                    <ChevronRight size={15} color="var(--color-text-muted)" style={{ flexShrink: 0 }} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('allocation')}
                    className="home-next-flight-pill"
                  >
                    <Plane size={15} color="#94a3b8" style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                      No upcoming flights
                    </span>
                    <ChevronRight size={14} color="var(--color-text-muted)" />
                  </button>
                )}
              </div>
            </div>

            <div className="portal-kpi-grid">
              {[
                {
                  tab: 'allocation',
                  label: 'Upcoming Flights',
                  value: upcomingFlightsCount,
                  icon: Plane,
                  color: '#38bdf8',
                  bg: 'rgba(56, 189, 248, 0.14)'
                },
                {
                  tab: 'infractions',
                  label: 'Upcoming Sanctions',
                  value: upcomingSanctionsCount,
                  icon: AlertTriangle,
                  color: upcomingSanctionsCount > 0 ? '#f59e0b' : '#10b981',
                  bg: upcomingSanctionsCount > 0 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)'
                },
                {
                  tab: 'staffChat',
                  label: 'Unread Messages',
                  value: unreadChatCount,
                  icon: MessageSquare,
                  color: '#818cf8',
                  bg: 'rgba(99, 102, 241, 0.14)'
                },
                {
                  tab: 'announcements',
                  label: 'New Notices',
                  value: unreadAnnouncementsCount,
                  icon: Megaphone,
                  color: '#f59e0b',
                  bg: 'rgba(245, 158, 11, 0.14)'
                }
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <button
                    key={stat.tab}
                    type="button"
                    onClick={() => setActiveTab(stat.tab)}
                    className="portal-kpi-card"
                  >
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '11px',
                      background: stat.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <StatIcon size={19} color={stat.color} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: '800', lineHeight: 1.15, color: 'var(--color-text-main)' }}>
                        {stat.value}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        {stat.label}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={styles.groupSectionsWrapper}>
              {navGroups.map((group) => {
                const GroupIcon = group.icon;
                return (
                  <section key={group.id} style={styles.groupSection}>
                    <div style={styles.groupHeader}>
                      <div style={styles.groupHeaderLeft}>
                        <div style={{ ...styles.groupIconWrapper, backgroundColor: `${group.color}18`, color: group.color }}>
                          <GroupIcon size={18} />
                        </div>
                        <div style={styles.groupTitleCol}>
                          <div style={styles.groupTitleRow}>
                            <h2 style={styles.groupTitle}>{group.title}</h2>
                            <span style={styles.groupCountBadge}>{group.items.length}</span>
                          </div>
                          {group.description && (
                            <p style={styles.groupDescription}>{group.description}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div 
                      key={`dashboard-card-grid-${group.id}`}
                      style={styles.cardGrid}
                      className="dashboard-card-grid"
                    >
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isAdminCard = item.isAdminSpecial;
                        const isPageDisabled = pageConfig && (
                          pageConfig[item.id] === false || 
                          (item.id === 'admin' && (pageConfig.adminPanel === false || pageConfig.admin === false))
                        );
                        return (
                          <div
                            key={item.id}
                            data-tour-id={`tour-card-${item.id}`}
                            onClick={() => item.id === 'infractions' ? reviewInfractions() : setActiveTab(item.id)}
                            className={`glass-panel interactive-card ${isAdminCard ? 'admin-special-card' : ''}`}
                            style={{
                              ...styles.menuCard,
                              ...(isAdminCard ? { border: '1px dashed rgba(56, 189, 248, 0.45)' } : {}),
                              ...(isPageDisabled ? { opacity: 0.7, border: '1px solid rgba(239, 68, 68, 0.25)' } : {})
                            }}
                          >
                            <div style={{ 
                              ...styles.cardIconWrapper, 
                              backgroundColor: isPageDisabled ? 'rgba(239, 68, 68, 0.12)' : (isAdminCard ? 'rgba(56, 189, 248, 0.15)' : `${item.color}18`), 
                              position: 'relative' 
                            }}>
                              <Icon size={24} color={isPageDisabled ? '#ef4444' : item.color} />
                              {item.badgeCount > 0 && (
                                <div style={styles.notificationBadge}>
                                  {item.badgeCount > 99 ? '99+' : item.badgeCount}
                                </div>
                              )}
                            </div>
                            <div style={styles.cardInfo}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                <h3 style={{ 
                                  ...styles.cardTitle,
                                  ...(isAdminCard ? { color: '#38bdf8' } : {})
                                }}>
                                  {item.title}
                                </h3>
                                {isPageDisabled ? (
                                  <span style={{ fontSize: '0.68rem', color: '#ef4444', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700', textTransform: 'uppercase', flexShrink: 0 }}>
                                    Disabled
                                  </span>
                                ) : (
                                  <ChevronRight size={16} color="var(--color-text-muted)" className="home-card-chevron" />
                                )}
                              </div>
                              <p style={styles.cardDescription}>{item.description}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </motion.div>
          ) : (
          /* Sub-pages Container */
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: pageEase }}
          >
            <div className="portal-subpage-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button onClick={() => setActiveTab('home')} className="btn-secondary" style={styles.backBtn}>
                  <ArrowLeft size={16} />
                  <span>Home</span>
                </button>
                <div style={{ width: '1px', height: '22px', background: 'var(--color-border)' }} />
                <h2 style={styles.pageTitle}>
                  {activeTab === 'admin' ? 'Admin Dashboard' : (activeTab === 'flightRegister' || activeTab === 'logs' || activeTab === 'register' ? 'Flight Register' : navItems.find(i => i.id === activeTab)?.title)}
                </h2>
              </div>
            </div>
            
            <div
              style={styles.pageCard}
              className="glass-panel dashboard-page-card"
            >
              <React.Suspense fallback={<TabLoadingFallback />}>
                {renderActiveComponent()}
              </React.Suspense>
            </div>
          </motion.div>
          )}
        </AnimatePresence>
      </main>

      <React.Suspense fallback={null}>
        {isSettingsOpen && (
          <SettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            onReplayTour={() => {
              setIsSettingsOpen(false);
              setActiveTab('home');
              setTimeout(() => setIsTourOpen(true), 220);
            }}
          />
        )}
        {isNotificationsOpen && <NotificationsModal isOpen={isNotificationsOpen} onClose={() => setIsNotificationsOpen(false)} />}
        {isCallModalOpen && <CallModal isOpen={isCallModalOpen} onClose={() => setIsCallModalOpen(false)} />}
      </React.Suspense>

      <OlloAssistantModal
        isOpen={isOlloOpen}
        onClose={() => setIsOlloOpen(false)}
        onNavigateTab={(tabId) => setActiveTab(tabId)}
        onReplayTour={() => {
          setActiveTab('home');
          setTimeout(() => setIsTourOpen(true), 220);
        }}
        userCompletedFlights={userCompletedFlights}
      />

      <OlloTour
        isOpen={isTourOpen && activeTab === 'home'}
        firstName={currentUser.firstName}
        onComplete={() => {
          setIsTourOpen(false);
          if (completeOlloTour) completeOlloTour();
        }}
      />
    </div>
  );
}

const styles = {
  appWrapper: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
  },
  navbar: {
    display: 'flex',
    flexDirection: 'column',
    padding: '12px 20px',
    margin: '16px auto 6px auto',
    width: 'calc(100% - 32px)',
    maxWidth: '1200px',
    borderRadius: '16px',
    border: '1px solid var(--color-border)',
    gap: '10px',
  },
  navTopRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '14px',
    flexWrap: 'wrap',
  },
  navStatusStrip: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
    flexWrap: 'wrap',
    paddingTop: '10px',
    borderTop: '1px solid var(--color-border)',
  },
  quotaWidget: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: '1 1 260px',
    maxWidth: '380px',
    cursor: 'pointer',
  },
  quotaHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.8rem',
    whiteSpace: 'nowrap',
  },
  quotaLabel: {
    fontWeight: '700',
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    fontSize: '0.72rem',
  },
  quotaValue: {
    fontSize: '0.82rem',
  },
  quotaBarTrack: {
    flex: 1,
    minWidth: '72px',
    height: '6px',
    borderRadius: '999px',
    background: 'rgba(148, 163, 184, 0.16)',
    overflow: 'hidden',
  },
  quotaBarFill: {
    height: '100%',
    borderRadius: '999px',
    transition: 'width 0.35s ease, background 0.35s ease',
  },
  navBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
  },
  navLogoBox: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    background: 'rgba(99, 102, 241, 0.14)',
    border: '1px solid rgba(99, 102, 241, 0.32)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  navLogo: {
    width: '24px',
    height: '24px',
    objectFit: 'contain',
  },
  navBrandText: {
    fontWeight: '800',
    fontSize: '1.15rem',
    letterSpacing: '-0.3px',
    color: 'var(--color-text-main)',
  },
  navControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
  },
  adminNavBtn: {
    height: '36px',
    padding: '0 13px',
    borderRadius: '10px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    fontSize: '0.84rem',
    fontWeight: '600',
    cursor: 'pointer',
  },
  profileBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    background: 'rgba(99, 102, 241, 0.08)',
    border: '1px solid var(--color-border)',
    minHeight: '36px',
    padding: '4px 12px',
    borderRadius: '10px',
    fontSize: '0.84rem',
    maxWidth: '460px',
    minWidth: 0,
  },
  profileText: {
    fontWeight: '600',
    color: 'var(--color-text-main)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  iconActionsGroup: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
  },
  iconActionBtn: {
    width: '36px',
    height: '36px',
    padding: 0,
    borderRadius: '10px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  mainContent: {
    flex: 1,
    width: '100%',
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '0 16px 40px 16px',
  },
  infractionAlert: {
    width: 'calc(100% - 32px)',
    maxWidth: '1200px',
    margin: '0 auto 18px auto',
    padding: '16px 18px',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    borderRadius: '12px',
    border: '1px solid rgba(239, 68, 68, 0.35)',
    background: 'linear-gradient(135deg, rgba(127, 29, 29, 0.78), rgba(15, 23, 42, 0.86))',
    boxShadow: '0 18px 44px rgba(239, 68, 68, 0.2)',
  },
  infractionAlertIcon: {
    width: '44px',
    height: '44px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    background: '#ef4444',
    boxShadow: '0 0 0 6px rgba(239, 68, 68, 0.16)',
  },
  infractionAlertBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
    flex: 1,
  },
  infractionAlertKicker: {
    color: '#fecaca',
    fontSize: '0.78rem',
    fontWeight: '900',
    letterSpacing: '0',
  },
  infractionAlertTitle: {
    color: 'var(--color-text-main)',
    fontSize: '0.98rem',
    lineHeight: 1.35,
  },
  infractionReviewBtn: {
    padding: '10px 14px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexShrink: 0,
  },
  homeContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  greetingHeader: {
    marginTop: '24px',
  },
  greetingText: {
    fontSize: '1.85rem',
    fontWeight: '800',
    color: 'var(--color-text-main)',
    letterSpacing: '-0.5px',
    lineHeight: 1.15,
  },
  greetingSub: {
    fontSize: '0.92rem',
    color: 'var(--color-text-muted)',
    marginTop: '4px',
  },
  groupSectionsWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '26px',
  },
  groupSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  groupHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: '10px',
    borderBottom: '1px solid var(--color-border)',
  },
  groupHeaderLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  groupIconWrapper: {
    width: '34px',
    height: '34px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    border: '1px solid var(--color-border)',
  },
  groupTitleCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  groupTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  groupTitle: {
    fontSize: '1.15rem',
    fontWeight: '700',
    color: 'var(--color-text-main)',
    margin: 0,
    letterSpacing: '-0.3px',
  },
  groupCountBadge: {
    fontSize: '0.72rem',
    fontWeight: '700',
    padding: '2px 8px',
    borderRadius: '999px',
    background: 'rgba(148, 163, 184, 0.14)',
    color: 'var(--color-text-muted)',
    border: '1px solid var(--color-border)',
  },
  groupDescription: {
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    margin: 0,
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '14px',
  },
  menuCard: {
    padding: '18px 20px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
    borderRadius: '15px',
  },
  cardIconWrapper: {
    width: '46px',
    height: '46px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.04rem',
    fontWeight: '700',
    color: 'var(--color-text-main)',
    lineHeight: 1.25,
  },
  cardDescription: {
    margin: 0,
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    lineHeight: '1.38',
  },
  backBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '20px',
    marginTop: '20px',
  },
  backBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '0.85rem',
  },
  pageTitleContainer: {
    flex: 1,
  },
  pageTitle: {
    fontSize: '1.5rem',
    fontWeight: '800',
    color: 'var(--color-text-main)',
  },
  pageCard: {
    padding: '32px',
    minHeight: '400px',
    border: '1px solid rgba(255, 255, 255, 0.08)',
  },
  notificationBadge: {
    position: 'absolute',
    top: '-6px',
    right: '-6px',
    background: '#ef4444',
    color: '#ffffff',
    fontSize: '0.7rem',
    fontWeight: '800',
    padding: '2px 6px',
    borderRadius: '10px',
    border: '2px solid var(--color-bg-deep)',
    boxShadow: '0 2px 4px rgba(0,0,0,0.3)'
  }
};
