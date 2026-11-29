import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plane, ClipboardList, Calendar, FileText, 
  AlertTriangle, Slash, Settings, LogOut, ArrowLeft, User, Trophy, Medal, Award, MessageSquare, Eye,
  Activity, CheckSquare, LifeBuoy, BarChart2, Megaphone, Bell, BellOff, Battery, BatteryCharging, BatteryFull, BatteryMedium, BatteryLow, BatteryWarning, Clock,
  GraduationCap, Phone, ShieldCheck, ChevronRight
} from 'lucide-react';

import { formatCustomLongDate } from '../utils/timeUtils';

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
const Leaderboard = React.lazy(() => import('./Leaderboard'));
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
    <div className="dashboard-clock-widget" style={{ position: 'absolute', top: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '16px', color: 'var(--color-text-main)', fontSize: '0.95rem', fontWeight: '600', letterSpacing: '-0.2px', border: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)', padding: '8px 16px', borderRadius: '12px', zIndex: 10, boxShadow: '0 6px 18px rgba(2, 6, 23, 0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Clock size={18} />
        <span>
          {useLongDateFormat 
            ? formatCustomLongDate(currentTime)
            : currentTime.toLocaleDateString()}
        </span>
        <div style={{ width: '1px', height: '20px', background: 'var(--color-border)' }} />
        <span>
          {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: !use24HourClock })}
        </span>
      </div>
      {hasBattery && batteryLevel !== null && (
        <>
          <div style={{ width: '1px', height: '20px', background: 'var(--color-border)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {(() => {
              if (isCharging) return <BatteryCharging size={18} color="#10b981" />;
              if (batteryLevel > 80) return <BatteryFull size={18} />;
              if (batteryLevel > 40) return <BatteryMedium size={18} />;
              if (batteryLevel > 15) return <BatteryLow size={18} />;
              return <BatteryWarning size={18} color="#ef4444" />;
            })()}
            <span style={{ color: batteryLevel <= 20 && !isCharging ? "#ef4444" : "inherit" }}>{batteryLevel}%</span>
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
  leaderboard: '/leaderboard',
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
  const { currentUser, logout, chatMessages, infractions, flights, flightLogs = [], pageConfig, superAdminEmail, tasks, announcements, documents, reports, showClockBattery, use24HourClock, useLongDateFormat, userNotifications = [], unseenNotificationsCount = 0, markNotificationsAsSeen, quotaConfig, isDnd, toggleDnd } = useApp();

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
    () => (Array.isArray(infractions) ? infractions : []).filter(inf => inf && inf.staffEmail === currentUser?.email),
    [infractions, currentUser?.email]
  );
  const unreadInfractions = myInfractions.filter(inf => inf && !reviewedInfractionIds.includes(inf.id));

  const myTasks = React.useMemo(
    () => (tasks || []).filter(t => t && t.assignedToEmail === currentUser?.email && t.status !== 'Completed'),
    [tasks, currentUser?.email]
  );
  const pendingTasksCount = myTasks.length;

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
      title: 'Operations & Flight Schedule',
      description: 'Manage airport flight allocations, log reports, and view upcoming schedules.',
      icon: Plane,
      color: '#3b82f6',
      items: [
        {
          id: 'allocation',
          title: 'Allocation Requests',
          description: 'View airport flight allocations and server connections.',
          icon: Plane,
          color: '#2563eb',
          component: AllocationRequests,
          badgeCount: unreadFlightCount
        },
        {
          id: 'calendar',
          title: 'Calendar Overview',
          description: 'View upcoming flights, events, and meetings for the year.',
          icon: Calendar,
          color: '#f59e0b',
          component: CalendarPage
        },
        {
          id: 'events',
          title: 'Upcoming Events',
          description: 'View scheduled events and meetings.',
          icon: Calendar,
          color: '#10b981',
          component: Events
        },
        {
          id: 'meetings',
          title: 'Upcoming Meetings',
          description: 'View scheduled meetings and receive reminders.',
          icon: Calendar,
          color: '#60a5fa',
          component: Meetings
        }
      ]
    },
    {
      id: 'communications',
      title: 'Communications & Team',
      description: 'Official notices, team communication, and staff recognition.',
      icon: Megaphone,
      color: '#8b5cf6',
      items: [
        {
          id: 'announcements',
          title: 'Announcements',
          description: 'View the latest news and updates from the administration.',
          icon: Megaphone,
          color: '#8b5cf6',
          component: Announcements,
          badgeCount: unreadAnnouncementsCount
        },
        {
          id: 'staffChat',
          title: 'Messages',
          description: 'Communicate with staff and security in real-time.',
          icon: MessageSquare,
          color: '#10b981',
          component: StaffChat,
          badgeCount: unreadChatCount
        },
        {
          id: 'allStaff',
          title: 'All Staff',
          description: 'View the complete staff roster and online presence.',
          icon: User,
          color: '#8b5cf6',
          component: AllStaff
        },
        {
          id: 'leaderboard',
          title: 'Staff of the Week',
          description: 'View the top performing staff based on approved flights.',
          icon: Trophy,
          color: '#f59e0b',
          component: Leaderboard
        }
      ]
    },
    {
      id: 'personal',
      title: 'Staff Duties & Workspace',
      description: 'Your personal activity stats, assigned tasks, support tickets, and leave.',
      icon: Activity,
      color: '#10b981',
      items: [
        {
          id: 'performance',
          title: 'My Performance',
          description: 'View your activity, logs, badges, and overall performance.',
          icon: Activity,
          color: '#ec4899',
          component: Performance
        },
        {
          id: 'tasks',
          title: 'Tasks & Assignments',
          description: 'Manage and complete tasks assigned by administrators.',
          icon: CheckSquare,
          color: '#14b8a6',
          component: Tasks,
          badgeCount: pendingTasksCount
        },
        {
          id: 'homework',
          alias: 'homwork',
          title: 'Homework',
          description: 'Access Google Classroom training assignments and homework modules.',
          icon: GraduationCap,
          color: '#10b981',
          component: Homework
        },
        {
          id: 'loa',
          title: 'Leave of Absence Requests',
          description: 'Request time off and monitor administrative replies.',
          icon: Calendar,
          color: '#1d4ed8',
          component: LeaveOfAbsence
        },
        {
          id: 'tickets',
          title: 'Support Tickets',
          description: 'Open a ticket for private support and communication with admins.',
          icon: LifeBuoy,
          color: '#f43f5e',
          component: SupportTickets
        },
        {
          id: 'infractions',
          title: 'My Consequences',
          description: 'Track disciplinary record. 35 consequences will result in termination from the staff team.',
          icon: Slash,
          color: '#1e3a8a',
          component: Infractions,
          badgeCount: unreadInfractions.length
        }
      ]
    },
    {
      id: 'resources',
      title: 'Documentation & Reports',
      description: 'Operations manuals, protocols, guidelines, and player moderation reports.',
      icon: FileText,
      color: '#f59e0b',
      items: [
        {
          id: 'documents',
          title: 'Documents',
          description: 'Read operations manuals, protocols, and manuals.',
          icon: FileText,
          color: '#1e40af',
          component: Documents,
          badgeCount: unreadDocumentsCount
        },
        {
          id: 'policies',
          title: 'Policies',
          description: 'View official Luma Airways policies and staff guidelines.',
          icon: ShieldCheck,
          color: '#6366f1',
          component: Policies
        },
        {
          id: 'reports',
          title: 'Reports',
          description: 'Report rule-breaking players. Review admin actions.',
          icon: AlertTriangle,
          color: '#2563eb',
          component: Reports,
          badgeCount: unreadReportsCount
        }
      ]
    },
    ...(currentUser.isAdmin ? [{
      id: 'administration',
      title: 'Administration & Oversight',
      description: 'Executive control center, server-wide statistics, and staff oversight.',
      icon: Settings,
      color: '#06b6d4',
      items: [
        {
          id: 'admin',
          title: 'Admin Control Center',
          description: 'Manage approvals, allocate staff schedules, review LOAs, post documents, and log infractions.',
          icon: Settings,
          color: '#06b6d4',
          component: AdminPanel,
          isAdminSpecial: true
        },
        {
          id: 'analytics',
          title: 'Analytics',
          description: 'View server-wide statistics, staff activity, and analytics.',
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
        <div 
          className="dashboard-nav-brand" 
          style={styles.navBrand} 
          onClick={() => setActiveTab('home')}
          title="Go to Home"
        >
          <img src="./logo.png" alt="Oxton Logo" style={styles.navLogo} />
          <span style={styles.navBrandText}>Oxton Oportal</span>
        </div>

        {/* Flight Quota Progress Indicator */}
        <div style={styles.quotaWidget} title={`${userCompletedFlights} of ${quotaTarget} completed flights`}>
          <div style={styles.quotaHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Plane size={14} color={isQuotaFull ? '#10b981' : '#3b82f6'} />
              <span style={styles.quotaLabel}>Flight Quota</span>
            </div>
            <span style={{ ...styles.quotaValue, color: isQuotaFull ? '#34d399' : 'var(--color-text-main)' }}>
              <strong>{userCompletedFlights}</strong> / {quotaTarget} {isQuotaFull ? '✓ Complete' : 'Flights'}
            </span>
          </div>
          <div style={styles.quotaBarTrack}>
            <div 
              style={{
                ...styles.quotaBarFill,
                width: `${quotaPercent}%`,
                background: isQuotaFull 
                  ? 'linear-gradient(90deg, #10b981 0%, #059669 100%)' 
                  : 'linear-gradient(90deg, #3b82f6 0%, #2563eb 100%)',
                boxShadow: isQuotaFull ? '0 0 10px rgba(16, 185, 129, 0.5)' : 'none'
              }} 
            />
          </div>
        </div>

        <div className="dashboard-nav-controls" style={styles.navControls}>
          {currentUser.isAdmin && (
            <button
              onClick={() => setActiveTab(activeTab === 'admin' ? 'home' : 'admin')}
              className="btn-secondary"
              style={{
                ...styles.adminNavBtn,
                background: activeTab === 'admin' ? 'rgba(6, 182, 212, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                borderColor: activeTab === 'admin' ? '#06b6d4' : 'var(--color-border)',
              }}
            >
              <Settings size={16} />
              <span>Admin Panel</span>
            </button>
          )}
          {/* InstallAppButton removed */}

          <div style={styles.profileBadge}>
            {currentUser.profilePicture ? (
              <img src={currentUser.profilePicture} alt="PFP" style={{width: 24, height: 24, borderRadius: '50%', objectFit: 'cover'}} />
            ) : (
              <User size={14} color="#3b82f6" />
            )}
            <span style={styles.profileText}>
              {currentUser.firstName} ({currentUser.robloxUsername})
            </span>
            {currentUser.isAdmin && <span className="badge badge-admin">Admin</span>}
          </div>

          <button 
            onClick={() => {
              setIsNotificationsOpen(true);
              if (markNotificationsAsSeen) markNotificationsAsSeen();
            }} 
            className="btn-secondary" 
            style={{
              ...styles.logoutBtn, 
              color: isDnd ? '#f87171' : 'var(--color-text-main)', 
              borderColor: isDnd ? 'rgba(239, 68, 68, 0.4)' : undefined,
              background: isDnd ? 'rgba(239, 68, 68, 0.15)' : undefined,
              position: 'relative'
            }} 
            title={isDnd ? "Notifications (Do Not Disturb ON)" : "Notifications"}
          >
            {isDnd ? <BellOff size={16} color="#f87171" /> : <Bell size={16} />}
            {unseenNotificationsCount > 0 ? (
              <span style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: isDnd ? '#9ca3af' : '#ef4444',
                color: '#fff',
                fontSize: '10px',
                fontWeight: '700',
                borderRadius: '10px',
                minWidth: '16px',
                height: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 4px',
                boxShadow: isDnd ? 'none' : '0 0 6px rgba(239, 68, 68, 0.6)'
              }}>
                {unseenNotificationsCount > 9 ? '9+' : unseenNotificationsCount}
              </span>
            ) : (userNotifications && userNotifications.length > 0 && (
              <span style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: 'rgba(255, 255, 255, 0.2)',
                color: '#94a3b8',
                fontSize: '10px',
                fontWeight: '700',
                borderRadius: '10px',
                minWidth: '16px',
                height: '16px',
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
              ...styles.logoutBtn, 
              color: '#34d399', 
              borderColor: 'rgba(16, 185, 129, 0.35)', 
              background: 'rgba(16, 185, 129, 0.1)' 
            }}
            title="Start Voice Call"
          >
            <Phone size={16} />
          </button>

          <button onClick={() => setIsSettingsOpen(true)} className="btn-secondary" style={{...styles.logoutBtn, color: 'var(--color-text-main)'}}>
            <Settings size={16} />
          </button>
          
          <button onClick={logout} className="btn-secondary" style={styles.logoutBtn}>
            <LogOut size={16} />
          </button>
        </div>

        <DashboardClockWidget 
          showClockBattery={showClockBattery} 
          useLongDateFormat={useLongDateFormat} 
          use24HourClock={use24HourClock} 
        />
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
            {/* Executive Home Hero Banner */}
            <div className="home-hero-banner">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <h1 style={{ ...styles.greetingText, marginBottom: 0 }}>
                      {(() => {
                        const hour = new Date().getHours();
                        if (hour >= 6 && hour < 12) return 'Morning';
                        if (hour >= 12 && hour < 18) return 'Afternoon';
                        if (hour >= 18 && hour < 21) return 'Evening';
                        return 'Night';
                      })()}, {currentUser.firstName}!
                    </h1>
                    {currentUser.customRole && (
                      <span className="badge badge-admin">{currentUser.customRole}</span>
                    )}
                  </div>
                  <p style={{ ...styles.greetingSub, marginTop: '4px' }}>
                    Welcome to Oxton Oportal — your central command hub to coordinate flights, log reports, and manage staff operations.
                  </p>
                </div>

                {(currentUser.goldMedals > 0 || currentUser.silverMedals > 0 || currentUser.bronzeMedals > 0) && (
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', background: 'rgba(13, 21, 41, 0.55)', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--color-border)' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Medals</span>
                    {currentUser.goldMedals > 0 && <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 'bold' }}><Trophy size={16}/> {currentUser.goldMedals}</span>}
                    {currentUser.silverMedals > 0 && <span style={{ color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 'bold' }}><Medal size={16}/> {currentUser.silverMedals}</span>}
                    {currentUser.bronzeMedals > 0 && <span style={{ color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 'bold' }}><Award size={16}/> {currentUser.bronzeMedals}</span>}
                  </div>
                )}
              </div>

              <div className="home-kpi-grid">
                {[
                  { tab: 'allocation', label: 'Scheduled Flights', value: Array.isArray(flights) ? flights.length : 0, icon: Plane, color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
                  { tab: 'tasks', label: 'Pending Tasks', value: pendingTasksCount, icon: CheckSquare, color: '#14b8a6', bg: 'rgba(20, 184, 166, 0.14)' },
                  { tab: 'staffChat', label: 'Unread Messages', value: unreadChatCount, icon: MessageSquare, color: '#818cf8', bg: 'rgba(129, 140, 248, 0.14)' },
                  { tab: 'performance', label: 'Flight Quota', value: `${userCompletedFlights} / ${quotaTarget}`, icon: Activity, color: isQuotaFull ? '#10b981' : '#f59e0b', bg: isQuotaFull ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)' }
                ].map((kpi) => {
                  const KpiIcon = kpi.icon;
                  return (
                    <button
                      key={kpi.tab}
                      type="button"
                      onClick={() => setActiveTab(kpi.tab)}
                      className="home-kpi-card"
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
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '1.2rem', fontWeight: '800', lineHeight: 1.15, color: 'var(--color-text-main)' }}>
                          {kpi.value}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                          {kpi.label}
                        </div>
                      </div>
                      <ChevronRight size={15} color="var(--color-text-muted)" style={{ opacity: 0.6, flexShrink: 0 }} />
                    </button>
                  );
                })}
              </div>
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
                                {isPageDisabled && (
                                  <span style={{ fontSize: '0.68rem', color: '#ef4444', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700', textTransform: 'uppercase' }}>
                                    Disabled
                                  </span>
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
            {(() => {
              const isFlightReg = activeTab === 'flightRegister' || activeTab === 'logs' || activeTab === 'register';
              const activeGroup = navGroups.find(g => g.items.some(i => i.id === activeTab || i.alias === activeTab));
              const activeItem = navItems.find(i => i.id === activeTab || i.alias === activeTab);
              const ActiveIcon = isFlightReg ? ClipboardList : (activeItem?.icon || Plane);
              const accentColor = isFlightReg ? '#10b981' : (activeItem?.color || '#6366f1');
              const pageTitle = activeTab === 'admin'
                ? 'Admin Control Center'
                : (isFlightReg ? 'Flight Register' : activeItem?.title);
              const pageDesc = activeTab === 'admin'
                ? 'Executive oversight, staff approvals, schedules, consequences, and system controls.'
                : (isFlightReg ? 'Record and submit official flight attendance registers.' : activeItem?.description);

              if (activeTab === 'admin') {
                return (
                  <div style={styles.backBar}>
                    <button onClick={() => setActiveTab('home')} className="btn-secondary" style={styles.backBtn}>
                      <ArrowLeft size={16} />
                      <span>Return to Dashboard</span>
                    </button>
                  </div>
                );
              }

              return (
                <div className="page-hero-header">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        background: `${accentColor}20`,
                        border: `1px solid ${accentColor}45`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ActiveIcon size={22} color={accentColor} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h2 style={{ ...styles.pageTitle, margin: 0 }}>{pageTitle}</h2>
                        {pageDesc && (
                          <p style={{ margin: '2px 0 0 0', fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
                            {pageDesc}
                          </p>
                        )}
                      </div>
                    </div>

                    <button onClick={() => setActiveTab('home')} className="btn-secondary" style={styles.backBtn}>
                      <ArrowLeft size={16} />
                      <span>Return to Dashboard</span>
                    </button>
                  </div>

                  {activeGroup && activeGroup.items.length > 1 && (
                    <div className="page-sibling-bar">
                      <span style={{ fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', marginRight: '4px' }}>
                        {activeGroup.title}:
                      </span>
                      {activeGroup.items.map((sib) => {
                        const SibIcon = sib.icon;
                        const isCurrent = sib.id === activeTab || sib.alias === activeTab;
                        return (
                          <button
                            key={sib.id}
                            type="button"
                            onClick={() => sib.id === 'infractions' ? reviewInfractions() : setActiveTab(sib.id)}
                            className={`page-sibling-pill ${isCurrent ? 'is-active' : ''}`}
                          >
                            <SibIcon size={13} color={isCurrent ? '#818cf8' : sib.color} />
                            <span>{sib.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
            
            <div
              style={styles.pageCard}
              className="glass-panel"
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
        {isSettingsOpen && <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />}
        {isNotificationsOpen && <NotificationsModal isOpen={isNotificationsOpen} onClose={() => setIsNotificationsOpen(false)} />}
        {isCallModalOpen && <CallModal isOpen={isCallModalOpen} onClose={() => setIsCallModalOpen(false)} />}
      </React.Suspense>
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
    position: 'relative',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 32px',
    margin: '16px auto',
    width: 'calc(100% - 32px)',
    maxWidth: '1200px',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    gap: '20px',
    flexWrap: 'wrap'
  },
  quotaWidget: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    minWidth: '220px',
    maxWidth: '300px',
    flex: 1,
    padding: '8px 14px',
    borderRadius: '10px',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--color-border)',
  },
  quotaHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.8rem',
  },
  quotaLabel: {
    fontWeight: '700',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    fontSize: '0.75rem',
  },
  quotaValue: {
    fontSize: '0.82rem',
  },
  quotaBarTrack: {
    width: '100%',
    height: '6px',
    borderRadius: '999px',
    background: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  quotaBarFill: {
    height: '100%',
    borderRadius: '999px',
    transition: 'width 0.4s ease, background 0.4s ease',
  },
  navBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    cursor: 'pointer',
  },
  navLogo: {
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    objectFit: 'contain',
  },
  navBrandText: {
    fontWeight: '700',
    fontSize: '1.25rem',
    letterSpacing: '-0.3px',
    color: 'var(--color-text-main)',
  },
  navControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  adminNavBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.85rem',
    cursor: 'pointer',
  },
  profileBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    padding: '8px 12px',
    borderRadius: '8px',
    fontSize: '0.85rem',
  },
  profileText: {
    fontWeight: '500',
    color: '#e5e7eb',
  },
  logoutBtn: {
    padding: '8px 10px',
    borderRadius: '8px',
    cursor: 'pointer',
    color: '#ef4444',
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
    gap: '32px',
  },
  greetingHeader: {
    marginTop: '24px',
  },
  greetingText: {
    fontSize: '2.5rem',
    fontWeight: '800',
    color: 'var(--color-text-main)',
    letterSpacing: '-0.5px',
  },
  greetingSub: {
    fontSize: '1.05rem',
    color: 'var(--color-text-muted)',
    marginTop: '4px',
  },
  groupSectionsWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '40px',
  },
  groupSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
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
    fontSize: '1.25rem',
    fontWeight: '700',
    color: 'var(--color-text-main)',
    margin: 0,
    letterSpacing: '-0.3px',
  },
  groupCountBadge: {
    fontSize: '0.75rem',
    fontWeight: '700',
    padding: '2px 8px',
    borderRadius: '12px',
    background: 'var(--color-border)',
    color: 'var(--color-text-muted)',
    border: '1px solid var(--color-border)',
  },
  groupDescription: {
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    margin: 0,
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '24px',
  },
  menuCard: {
    padding: '24px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '18px',
    borderRadius: '16px',
  },
  cardIconWrapper: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  cardTitle: {
    fontSize: '1.15rem',
    fontWeight: '700',
    color: 'var(--color-text-main)',
  },
  cardDescription: {
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    lineHeight: '1.4',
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
    color: 'var(--color-text-main)',
    fontSize: '0.7rem',
    fontWeight: '800',
    padding: '2px 6px',
    borderRadius: '10px',
    border: '2px solid var(--color-bg-deep)',
    boxShadow: '0 2px 4px rgba(0,0,0,0.3)'
  }
};
