import { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { db, storage, firebaseApp } from "../firebase"; 
import { ref, onValue, set, runTransaction, push, get, remove, getDatabase, query, limitToLast, orderByChild, equalTo, update, onDisconnect } from "firebase/database";
import { ref as storageRef, deleteObject } from "firebase/storage";
import { 
  getNextMondayMidnightUK, 
  isUserOnActiveLoa, 
  isLoaActive, 
  getTimezoneAbbr, 
  parseDateTimeInTimezone 
} from '../utils/timeUtils.js';
import { CURRENT_APP_VERSION, normalizeVersion } from '../utils/versionUtils';
import { playNotificationSound, isDndActive, setDndActive } from '../utils/notificationSound';
import { normalizeAppealStatus } from '../utils/appealUtils';
import { getBadgeById } from '../utils/honorsData';
import { canUserViewReport, isPrivateReportCategory, isUserAdmin, REPORT_CATEGORIES, resolveReportCategory } from '../utils/reportUtils';
const AppContext = createContext();

const SUPER_ADMIN_EMAIL = 'evanm.100000@gmail.com';
const INITIAL_SUPER_ADMIN = {
  email: SUPER_ADMIN_EMAIL,
  password: 'Pauljack2003.',
  firstName: 'Jamie',
  lastName: '',
  robloxUsername: 'Happyevbev',
  isAdmin: true,
  approved: true,
  createdAt: '1952-06-10T12:00:00Z',
  profilePicture: '',
  honors: [],
  customRole: 'Chairman',
  suspendedUntil: null,
  siteRole: 'Owner',
};

// Seed Data
const initialUsers = [
  INITIAL_SUPER_ADMIN,
  {
    email: 'admin@oxton.com',
    password: 'admin123',
    firstName: 'Sarah',
    lastName: 'Conner',
    robloxUsername: 'SarahOxton',
    isAdmin: true,
    approved: true,
    createdAt: '2026-06-11T09:00:00Z',
    profilePicture: '',
    honors: [],
    customRole: 'Head of Security',
    suspendedUntil: null,
    siteRole: 'Admin',
  },
  {
    email: 'staff@oxton.com',
    password: 'staff123',
    firstName: 'David',
    lastName: 'Miller',
    robloxUsername: 'DavidOxton',
    isAdmin: false,
    approved: true,
    createdAt: '2026-06-12T14:30:00Z',
    profilePicture: '',
    honors: [],
    customRole: 'Senior Staff',
    suspendedUntil: null,
    siteRole: 'Staff',
  },
  {
    email: 'pending@oxton.com',
    password: 'pending123',
    firstName: 'Lucas',
    lastName: 'Pending',
    robloxUsername: 'LucasRoblox',
    isAdmin: false,
    approved: false,
    createdAt: '2026-06-15T10:15:00Z',
    profilePicture: '',
    honors: [],
    customRole: '',
    suspendedUntil: null,
    siteRole: 'Staff',
  }
];

const initialWarningConfig = {
  isActive: false,
  title: 'Title',
  message: 'Message.',
  type: 'warning',
  countdownEnabled: false,
  countdownTarget: ''
};

const initialBypassConfig = {
  isActive: false,
  id: null,
  title: '',
  message: '',
  senderName: ''
};

const initialEmergencyAlertConfig = {
  isActive: false,
  id: null,
  header: 'Emergency Alert',
  message: '',
  soundType: 'standard', // 'standard' (less severe) | 'severe' (loud emergency siren)
  timestamp: null,
  senderName: ''
};

const initialMaintenanceConfig = {
  isActive: false,
  message: 'The system is currently undergoing maintenance. Error code {Access Denied}'
};

const initialFlights = [];

const initialFlightLogs = [];
const initialLoaRequests = [];
const initialDocuments = [];
const initialReports = [];
const initialInfractions = [];
const initialTasks = [];
const initialTickets = [];
const initialStaffNotes = [];
const initialAnnouncements = [];

const initialEvents = [];
const initialUnavailableDates = [];
const initialMeetings = [];

const EMPTY_ARRAY = [];

const initialHomeworkConfig = {
  classroomUrl: 'https://classroom.google.com/',
  classCode: '',
  title: 'Oxton Staff Training & Homework',
  description: 'Access Google Classroom to view assigned training coursework, revision materials, and staff homework tasks.'
};

const initialQuotaConfig = {
  lastResetDate: null,
  resetBy: null,
  resetByName: null
};

const initialPageConfig = {
  allocation: true,
  calendar: true,
  events: true,
  meetings: true,
  flightRegister: true,
  flightLogs: true,
  flightQuotas: true,
  announcements: true,
  staffChat: true,
  ollo: true,
  allStaff: true,
  honors: true,
  leaderboard: true,
  performance: true,
  tasks: true,
  homework: true,
  homwork: true,
  loa: true,
  tickets: true,
  infractions: true,
  documents: true,
  policies: true,
  reports: true,
  moderations: true,
  adminPanel: true,
  analytics: true,
  passengerPortal: true,
  emergencyAlerts: true,
  bypassAnnouncement: true,
  // Aliases
  logs: true,
  register: true,
  admin: true,
  flight_quotas: true
};

const STORAGE_KEYS = {
  events: 'oxton_events',
  meetings: 'oxton_meetings',
  users: 'oxton_users',
  flights: 'oxton_flights',
  flightLogs: 'oxton_flight_logs',
  loaRequests: 'oxton_loa_requests',
  documents: 'oxton_documents',
  reports: 'oxton_reports',
  infractions: 'oxton_infractions',
  tasks: 'oxton_tasks',
  tickets: 'oxton_tickets',
  staffNotes: 'oxton_staff_notes',
  currentUser: 'oxton_current_user',
  theme: 'oxton_theme',
  showClockBattery: 'oxton_showClockBattery',
  use24HourClock: 'oxton_use24HourClock',
  useLongDateFormat: 'oxton_useLongDateFormat',
  warningConfig: 'oxton_warning',
  maintenanceConfig: 'oxton_maintenance',
  auditLogs: 'oxton_audit_logs',
  passwordResets: 'oxton_password_resets',
  chatMessages: 'oxton_chat_messages',
  announcements: 'oxton_announcements',
  bypassConfig: 'oxton_bypass',
};

const isActiveStaff = (user) => (
  user?.approved && user?.role !== 'passenger' && (!user.suspendedUntil || new Date(user.suspendedUntil).getTime() <= Date.now())
);

const escapeEmail = (email) => email ? email.toLowerCase().trim().replace(/\./g, ',') : '';
const unescapeEmail = (email) => email ? email.replace(/,/g, '.') : '';

const makeId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

export const getRankWeight = (user) => {
  if (!user) return 0;
  if (user.email && user.email.toLowerCase() === 'evanm.100000@gmail.com') return 100;
  if (user.siteRole === 'Owner') return 80;
  if (user.siteRole === 'Admin') return 60;
  if (user.siteRole === 'Moderator') return 40;
  return 20;
};

export const canTakeAction = (issuer, target) => {
  if (!issuer || !target) return false;
  return getRankWeight(issuer) > getRankWeight(target);
};

const useFirebaseArray = (path, initialValue, enabled = true, limitCount = null) => {
  const [localData, setLocalData] = useState(initialValue);
  const [isLoaded, setIsLoaded] = useState(false);
  const initialValueRef = useRef(initialValue);
  useEffect(() => {
    initialValueRef.current = initialValue;
  }, [initialValue]);

  useEffect(() => {
    if (!enabled) {
      setLocalData(initialValueRef.current);
      setIsLoaded(true);
      return;
    }
    const db = getDatabase(firebaseApp);
    const dbRef = limitCount ? query(ref(db, path), limitToLast(limitCount)) : ref(db, path);
    const unsub = onValue(dbRef, snapshot => {
      const data = snapshot.val();
      const currentInitial = initialValueRef.current;
      if (data) {
        let normalizedData = data;
        if (Array.isArray(currentInitial)) {
          if (typeof data === 'object' && !Array.isArray(data)) {
            normalizedData = Object.keys(data).map(key => {
              const item = data[key];
              if (item && typeof item === 'object') {
                item._firebaseKey = key;
                if (!item.id) {
                  item.id = key;
                }
              }
              return item;
            });
          } else if (Array.isArray(data)) {
            normalizedData = data.map((item, index) => {
              if (item && typeof item === 'object') {
                const key = item.id ? String(item.id) : (item.email ? item.email.toLowerCase().trim().replace(/\./g, ',') : index.toString());
                item._firebaseKey = key;
                if (!item.id) {
                  item.id = key;
                }
              }
              return item;
            });
          }
          if (Array.isArray(normalizedData)) {
            normalizedData = normalizedData.filter(item => item !== null && item !== undefined);
            
            // Deduplicate items: only users collection keys on email; others key on unique id or _firebaseKey
            const seenKeys = new Set();
            normalizedData = normalizedData.filter(item => {
              const uniqueKey = (path === 'users' && item.email) 
                ? item.email.toLowerCase().trim() 
                : (item.id || item._firebaseKey || (item.email ? item.email.toLowerCase().trim() : null));
              if (uniqueKey) {
                if (seenKeys.has(uniqueKey)) return false;
                seenKeys.add(uniqueKey);
              }
              return true;
            });

            // Only reverse timestamped feeds; keep directories like users stable
            if (path !== 'users') {
              normalizedData.reverse();
            }
          } else {
            normalizedData = [];
          }
        }
        setLocalData(normalizedData);
      } else {
        setLocalData(currentInitial);
      }
      setIsLoaded(true);
    });
    return unsub;
  }, [path, enabled, limitCount]);

  const updateData = (updater) => {
    setLocalData(prev => {
      const currentArray = prev || [];
      let nextArray = typeof updater === 'function' ? updater(currentArray) : updater;
      if (nextArray === currentArray) return currentArray;
      
      if (Array.isArray(nextArray)) {
        const seenKeys = new Set();
        nextArray = nextArray.filter(item => {
          if (!item) return false;
          const uniqueKey = (path === 'users' && item.email) 
            ? item.email.toLowerCase().trim() 
            : (item.id || item._firebaseKey || (item.email ? item.email.toLowerCase().trim() : null));
          if (uniqueKey) {
            if (seenKeys.has(uniqueKey)) return false;
            seenKeys.add(uniqueKey);
          }
          return true;
        });
      }

      // Build O(1) lookup maps so we avoid O(N^2) finds and skip JSON.stringify on unchanged object refs
      const byFbKey = new Map();
      const byEmail = new Map();
      const byId = new Map();
      for (let idx = 0; idx < currentArray.length; idx++) {
        const cur = currentArray[idx];
        if (!cur) continue;
        if (cur._firebaseKey) byFbKey.set(cur._firebaseKey, cur);
        if (cur.email) byEmail.set(cur.email.toLowerCase().trim(), cur);
        if (cur.id) byId.set(String(cur.id), cur);
      }

      const nextFbKeys = new Set();
      const nextEmails = new Set();
      const nextIds = new Set();
      const updates = {};
      
      // Find additions and modifications
      for (let idx = 0; idx < nextArray.length; idx++) {
        const item = nextArray[idx];
        let fbKey = item._firebaseKey;
        if (!fbKey) {
          fbKey = item.id ? String(item.id) : (item.email ? item.email.toLowerCase().trim().replace(/\./g, ',') : Math.random().toString(36).substring(2, 10));
          item._firebaseKey = fbKey;
        }
        nextFbKeys.add(fbKey);
        if (item.email) nextEmails.add(item.email.toLowerCase().trim());
        if (item.id) nextIds.add(String(item.id));
        
        const currentItem = byFbKey.get(fbKey)
          || (item.email ? byEmail.get(item.email.toLowerCase().trim()) : null)
          || (item.id ? byId.get(String(item.id)) : null);

        // Fast path: identical reference means zero changes
        if (currentItem === item) continue;

        if (!currentItem || JSON.stringify(currentItem) !== JSON.stringify(item)) {
          const { _firebaseKey: _ignoredKey, ...cleanItem } = item;
          updates[fbKey] = cleanItem;
        }
      }
      
      // Find deletions in O(N)
      for (let idx = 0; idx < currentArray.length; idx++) {
        const item = currentArray[idx];
        const fbKey = item?._firebaseKey;
        if (!fbKey) continue;
        const stillExists = nextFbKeys.has(fbKey)
          || (item.email && nextEmails.has(item.email.toLowerCase().trim()))
          || (item.id && nextIds.has(String(item.id)));
        if (!stillExists) {
          updates[fbKey] = null;
        }
      }
      
      if (Object.keys(updates).length > 0) {
        queueMicrotask(() => {
          try {
            const db = getDatabase(firebaseApp);
            const cleanUpdates = JSON.parse(JSON.stringify(updates));
            update(ref(db, path), cleanUpdates).catch(err => console.error('Firebase update error:', err));
          } catch (e) {
            console.error('Failed to sync updates to Firebase', e);
          }
        });
      }
      
      return nextArray;
    });
  };

  return [localData, updateData, isLoaded, setLocalData];
};

const useFirebaseObject = (path, initialValue, enabled = true) => {
  const [localData, setLocalData] = useState(initialValue);
  const [isLoaded, setIsLoaded] = useState(false);
  const initialValueRef = useRef(initialValue);
  useEffect(() => {
    initialValueRef.current = initialValue;
  }, [initialValue]);
  
  useEffect(() => {
    if (!enabled) {
      setLocalData(initialValueRef.current);
      setIsLoaded(true);
      return;
    }
    const db = getDatabase(firebaseApp);
    const unsub = onValue(ref(db, path), snapshot => {
      const data = snapshot.val();
      const currentInitial = initialValueRef.current;
      setLocalData(data ? (typeof currentInitial === 'object' && currentInitial !== null && !Array.isArray(currentInitial) ? { ...currentInitial, ...data } : data) : currentInitial);
      setIsLoaded(true);
    });
    return unsub;
  }, [path, enabled]);

  const updateData = (updater) => {
    setLocalData(prev => {
      const currentInitial = initialValueRef.current;
      const dataToUpdate = prev ? (typeof currentInitial === 'object' && currentInitial !== null && !Array.isArray(currentInitial) ? { ...currentInitial, ...prev } : prev) : currentInitial;
      const nextData = typeof updater === 'function' ? updater(dataToUpdate) : updater;
      const db = getDatabase(firebaseApp);
      try {
        const cleanData = JSON.parse(JSON.stringify(nextData));
        set(ref(db, path), cleanData).catch(err => console.error('Firebase set error:', err));
      } catch (e) {
        console.error('Failed to sync to Firebase synchronously', e);
      }
      return nextData;
    });
  };

  return [localData, updateData, isLoaded];
};

export const AppProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const isLoggedIn = !!currentUser;
  const sessionRevokedRef = useRef(false);

  const [users, setUsers, isUsersLoaded, setUsersLocal] = useFirebaseArray('users', initialUsers);
  const [flights, setFlights] = useFirebaseArray('flights', initialFlights, true, 60);
  const [flightLogs, setFlightLogs] = useFirebaseArray('flightLogs', initialFlightLogs, isLoggedIn, 60);
  const [loaRequests, setLoaRequests] = useFirebaseArray('loaRequests', initialLoaRequests, isLoggedIn);
  const [documents, setDocuments] = useFirebaseArray('documents', initialDocuments, isLoggedIn, 50);
  const [reports, setReports, , setReportsLocal] = useFirebaseArray('reports', initialReports, isLoggedIn, 100);
  const [infractions, setInfractions, , setInfractionsLocal] = useFirebaseArray('infractions', initialInfractions, isLoggedIn, 50);
  const [tasks, setTasks] = useFirebaseArray('tasks', initialTasks, isLoggedIn, 50);
  const [tickets, setTickets] = useFirebaseArray('tickets', initialTickets, isLoggedIn, 50);
  const [staffNotes, setStaffNotes] = useFirebaseArray('staffNotes', initialStaffNotes, isLoggedIn, 50);
  const [moderations, setModerations, , setModerationsLocal] = useFirebaseArray('moderations', EMPTY_ARRAY, isLoggedIn, 60);

  // New States
  const [theme, setTheme] = useState('dark');
  const [showClockBattery, setShowClockBattery] = useState(true);
  const [use24HourClock, setUse24HourClock] = useState(false);
  const [useLongDateFormat, setUseLongDateFormat] = useState(false);
  const [warningConfig, setWarningConfig] = useFirebaseObject('warningConfig', initialWarningConfig);
  const [maintenanceConfig, setMaintenanceConfig] = useFirebaseObject('maintenanceConfig', initialMaintenanceConfig);
  const isAdmin = Boolean(currentUser?.isAdmin);
  const [auditLogs, setAuditLogs] = useState([]);
  const [passwordResets, setPasswordResets] = useFirebaseArray('passwordResets', EMPTY_ARRAY, true, 50);
  const [chatMessages, setChatMessages, , setChatMessagesLocal] = useFirebaseArray('chatMessages', EMPTY_ARRAY, isLoggedIn, 120);
  const [announcements, setAnnouncements] = useFirebaseArray('announcements', initialAnnouncements, true, 50);
  const [bypassConfig, setBypassConfig] = useFirebaseObject('bypassConfig', initialBypassConfig);
  const [emergencyAlertConfig, setEmergencyAlertConfig] = useFirebaseObject('emergencyAlert', initialEmergencyAlertConfig);
  const [quotaConfig, setQuotaConfig] = useFirebaseObject('quotaConfig', initialQuotaConfig);
  const [homeworkConfig, setHomeworkConfig] = useFirebaseObject('homeworkConfig', initialHomeworkConfig);

  const [informalSanctions, setInformalSanctions, , setInformalSanctionsLocal] = useFirebaseArray('informalSanctions', EMPTY_ARRAY, isLoggedIn, 50);
  const [honorRequests, setHonorRequests, , setHonorRequestsLocal] = useFirebaseArray('honorRequests', EMPTY_ARRAY, isLoggedIn, 120);
  const [events, setEvents] = useFirebaseArray('events', initialEvents, isLoggedIn, 50);
  const [unavailableDates, setUnavailableDates] = useFirebaseArray('unavailableDates', initialUnavailableDates, isLoggedIn, 100);
  const [meetings, setMeetings] = useFirebaseArray('meetings', initialMeetings, isLoggedIn, 50);
  const [pageConfig, setPageConfig] = useFirebaseObject('pageConfig', initialPageConfig);
  const [notifications, setNotifications] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState({});
  const [busyUsers, setBusyUsers] = useState({});
  const [groupChats, setGroupChats] = useState([]);
  const [siteVersion, setSiteVersion] = useState(null);
  const POPPED_NOTIFS_KEY = 'oxton_popped_notifs_v1';
  const DELETED_NOTIFS_KEY = 'oxton_deleted_notifs_v1';

  const getPoppedNotificationKeys = () => {
    try {
      const raw = localStorage.getItem(POPPED_NOTIFS_KEY);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  };

  const markNotificationAsPopped = (key) => {
    if (!key) return;
    try {
      const set = getPoppedNotificationKeys();
      set.add(key);
      const arr = Array.from(set).slice(-300);
      localStorage.setItem(POPPED_NOTIFS_KEY, JSON.stringify(arr));
    } catch {}
  };

  const isNotificationPopped = (key) => {
    if (!key) return false;
    try {
      const set = getPoppedNotificationKeys();
      return set.has(key);
    } catch {
      return false;
    }
  };

  const getDeletedNotificationIds = () => {
    try {
      const raw = localStorage.getItem(DELETED_NOTIFS_KEY);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  };

  const addDeletedNotificationId = (id) => {
    if (!id) return;
    try {
      const set = getDeletedNotificationIds();
      set.add(String(id));
      const arr = Array.from(set).slice(-400);
      localStorage.setItem(DELETED_NOTIFS_KEY, JSON.stringify(arr));
    } catch {}
  };

  const [userNotifications, setUserNotifications] = useState([]);

  useEffect(() => {
    if (!currentUser) {
      setUserNotifications([]);
      return;
    }
    const db = getDatabase(firebaseApp);
    const rawEmail = currentUser.email || '';
    const safeEmail = rawEmail.toLowerCase().trim().replace(/\./g, ',');
    const notifRef = query(ref(db, `userNotifications/${safeEmail}`), limitToLast(40));
    
    const unsub = onValue(notifRef, snap => {
      const data = snap.val();
      const clearedAtStr = localStorage.getItem(`oxton_cleared_notifs_${safeEmail}`);
      const clearedAt = clearedAtStr ? parseInt(clearedAtStr, 10) : 0;
      const deletedIds = getDeletedNotificationIds();

      if (data) {
        let arr = Object.keys(data).map(k => ({...data[k], _firebaseKey: k}));
        const staleKeys = [];
        const maxAgeMs = 14 * 24 * 60 * 60 * 1000;
        const now = Date.now();
        // Filter out notifications that were cleared, deleted, or expired (>14 days)
        arr = arr.filter(n => {
          if (!n) return false;
          const notifId = n.id || n._firebaseKey;
          if (notifId && deletedIds.has(String(notifId))) {
            staleKeys.push(n._firebaseKey || notifId);
            return false;
          }
          const time = n.timestamp ? (typeof n.timestamp === 'number' ? n.timestamp : new Date(n.timestamp).getTime()) : 0;
          if ((clearedAt > 0 && time > 0 && time <= clearedAt) || (time > 0 && now - time > maxAgeMs)) {
            staleKeys.push(n._firebaseKey || notifId);
            return false;
          }
          return true;
        });
        arr.sort((a,b) => b.timestamp - a.timestamp);
        if (arr.length > 25) {
          arr.slice(25).forEach(oldNotif => {
            if (oldNotif._firebaseKey) staleKeys.push(oldNotif._firebaseKey);
          });
          arr = arr.slice(0, 25);
        }
        setUserNotifications(arr);

        // Delete stale/cleared notifications from Firebase RTDB so they are gone for good
        if (staleKeys.length > 0) {
          const cleanup = {};
          staleKeys.forEach(k => {
            if (k) cleanup[k] = null;
          });
          update(ref(db, `userNotifications/${safeEmail}`), cleanup).catch(() => {});
        }
      } else {
        setUserNotifications([]);
      }
    });
    return unsub;
  }, [currentUser]);

  const clearUserNotifications = () => {
    if (!currentUser) return;
    const rawEmail = currentUser.email || '';
    const safeEmail = rawEmail.toLowerCase().trim().replace(/\./g, ',');
    const legacySafeEmail = rawEmail.replace(/\./g, ',');
    const now = Date.now();

    try {
      localStorage.setItem(`oxton_cleared_notifs_${safeEmail}`, now.toString());
      if (legacySafeEmail !== safeEmail) {
        localStorage.setItem(`oxton_cleared_notifs_${legacySafeEmail}`, now.toString());
      }
      (userNotifications || []).forEach(n => {
        if (n.id) addDeletedNotificationId(n.id);
        if (n._firebaseKey) addDeletedNotificationId(n._firebaseKey);
      });
    } catch {}

    setLastSeenNotificationTime(now);
    setUserNotifications([]);
    setNotifications([]);

    const db = getDatabase(firebaseApp);
    set(ref(db, `userNotifications/${safeEmail}`), null).catch(() => {});
    if (legacySafeEmail !== safeEmail) {
      set(ref(db, `userNotifications/${legacySafeEmail}`), null).catch(() => {});
    }
  };

  const removeUserNotification = (notifId) => {
    if (!currentUser || !notifId) return;
    const rawEmail = currentUser.email || '';
    const safeEmail = rawEmail.toLowerCase().trim().replace(/\./g, ',');
    const legacySafeEmail = rawEmail.replace(/\./g, ',');

    addDeletedNotificationId(notifId);

    setUserNotifications(prev => (prev || []).filter(n => n.id !== notifId && n._firebaseKey !== notifId));
    setNotifications(prev => (prev || []).filter(n => n.id !== notifId));

    const db = getDatabase(firebaseApp);
    set(ref(db, `userNotifications/${safeEmail}/${notifId}`), null).catch(() => {});
    if (legacySafeEmail !== safeEmail) {
      set(ref(db, `userNotifications/${legacySafeEmail}/${notifId}`), null).catch(() => {});
    }
  };

  const [lastSeenNotificationTime, setLastSeenNotificationTime] = useState(() => {
    try {
      const rawUser = sessionStorage.getItem(STORAGE_KEYS.currentUser) || localStorage.getItem(STORAGE_KEYS.currentUser);
      if (rawUser) {
        const u = JSON.parse(rawUser);
        if (u?.email) {
          const safe = u.email.toLowerCase().trim().replace(/\./g, ',');
          const saved = localStorage.getItem(`oxton_last_seen_notif_${safe}`);
          return saved ? parseInt(saved, 10) : 0;
        }
      }
    } catch {}
    return 0;
  });

  useEffect(() => {
    if (!currentUser?.email) {
      setLastSeenNotificationTime(0);
      return;
    }
    const safeEmail = escapeEmail(currentUser.email);
    try {
      const saved = localStorage.getItem(`oxton_last_seen_notif_${safeEmail}`);
      setLastSeenNotificationTime(saved ? parseInt(saved, 10) : 0);
    } catch {}
  }, [currentUser]);

  const markNotificationsAsSeen = () => {
    const now = Date.now();
    setLastSeenNotificationTime(now);
    if (currentUser?.email) {
      const safeEmail = escapeEmail(currentUser.email);
      try {
        localStorage.setItem(`oxton_last_seen_notif_${safeEmail}`, now.toString());
      } catch {}
    }
  };

  const unseenNotificationsCount = useMemo(() => {
    if (!userNotifications || userNotifications.length === 0) return 0;
    if (!lastSeenNotificationTime || lastSeenNotificationTime === 0) {
      return userNotifications.length;
    }
    return userNotifications.filter(n => {
      const t = n.timestamp ? (typeof n.timestamp === 'number' ? n.timestamp : new Date(n.timestamp).getTime()) : 0;
      return t > lastSeenNotificationTime;
    }).length;
  }, [userNotifications, lastSeenNotificationTime]);

  // Dynamic Browser Tab Title: Switch between "X New Notification(s)" and "Oxton Oportal | Staff Portal" when unseen notifications exist
  useEffect(() => {
    const defaultTitle = 'Oxton Oportal | Staff Portal';
    if (unseenNotificationsCount <= 0) {
      document.title = defaultTitle;
      return;
    }

    const notifTitle = `${unseenNotificationsCount} New Notification${unseenNotificationsCount > 1 ? 's' : ''}`;
    let showNotif = true;
    document.title = notifTitle;

    const interval = setInterval(() => {
      showNotif = !showNotif;
      document.title = showNotif ? notifTitle : defaultTitle;
    }, 2000);

    return () => {
      clearInterval(interval);
      document.title = defaultTitle;
    };
  }, [unseenNotificationsCount]);

  const visibleChatMessages = useMemo(() => {
    if (!currentUser) return [];
    const safeMessages = Array.isArray(chatMessages) ? chatMessages : [];
    const myEmail = (currentUser.email || '').toLowerCase().trim();
    
    return safeMessages.filter(m => {
      if (!m || !m.channel) return false;
      if (m.channel === 'Staff Chat' || m.channel === 'Global') return true;
      if (m.channel === 'Security') return !!currentUser.isAdmin;
      if (m.channel.startsWith('group_')) {
        const groupId = m.channel.replace('group_', '');
        const targetGroup = (groupChats || []).find(g => g.id === groupId);
        if (!targetGroup) return false;
        let members = [];
        if (Array.isArray(targetGroup.members)) {
          members = targetGroup.members.map(e => (e || '').toLowerCase().trim());
        } else if (targetGroup.members && typeof targetGroup.members === 'object') {
          members = Object.values(targetGroup.members).map(e => (e || '').toLowerCase().trim());
        }
        return members.includes(myEmail) || !!currentUser.isAdmin;
      }
      return true;
    });
  }, [chatMessages, currentUser, groupChats]);

  useEffect(() => {
    const safeParse = (storage, key, fallback) => {
      try {
        const item = storage.getItem(key);
        if (item === null) return fallback;
        const parsed = JSON.parse(item);
        return parsed !== null && parsed !== undefined ? parsed : fallback;
      } catch (e) {
        console.error(`Error reading ${key}`, e);
        return fallback;
      }
    };

    let savedUser = safeParse(sessionStorage, STORAGE_KEYS.currentUser, null);
    if (!savedUser) {
      savedUser = safeParse(localStorage, STORAGE_KEYS.currentUser, null);
      if (savedUser && savedUser.rememberMeExpiry) {
        if (Date.now() > savedUser.rememberMeExpiry) {
          savedUser = null;
          localStorage.removeItem(STORAGE_KEYS.currentUser);
        }
      } else {
        if (savedUser && !savedUser.rememberMeExpiry) {
            savedUser = null;
            localStorage.removeItem(STORAGE_KEYS.currentUser);
        }
      }
    }
    setCurrentUser(savedUser);
    
    setTheme(safeParse(localStorage, STORAGE_KEYS.theme, 'dark'));
    setShowClockBattery(safeParse(localStorage, STORAGE_KEYS.showClockBattery, true));
    setUse24HourClock(safeParse(localStorage, STORAGE_KEYS.use24HourClock, false));
    setUseLongDateFormat(safeParse(localStorage, STORAGE_KEYS.useLongDateFormat, false));
  }, []);

  // Do Not Disturb (DND) state
  const [isDnd, setIsDnd] = useState(() => {
    try {
      return localStorage.getItem('oxton_dnd_enabled') === 'true';
    } catch {
      return false;
    }
  });

  const toggleDnd = () => {
    setIsDnd(prev => {
      const next = !prev;
      setDndActive(next);
      return next;
    });
  };

  const addNotification = (title, message, type = 'info', soundType = null, customId = null) => {
    if (!title && !message) return;
    const id = customId || makeId('notif');
    const contentKey = `${title || ''}__${message || ''}`.trim();

    // Prevent duplicate toast popups or audio for notifications that have already popped or been deleted
    if (isNotificationPopped(id) || isNotificationPopped(contentKey) || getDeletedNotificationIds().has(id)) {
      return;
    }
    markNotificationAsPopped(id);
    markNotificationAsPopped(contentKey);

    const isPoints = type === 'points' || 
                     soundType === 'points' || 
                     (title && title.toLowerCase().includes('point')) || 
                     (message && message.toLowerCase().includes('point'));
    const effectiveSoundType = isPoints ? 'points' : (soundType || 'general');

    const newNotif = { 
      id, 
      title, 
      message, 
      type, 
      soundType: effectiveSoundType, 
      timestamp: Date.now() 
    };
    
    setNotifications(prev => [...prev, newNotif]);
    setTimeout(() => {
      removeNotification(id);
    }, 5000);
    
    if (currentUser && currentUser.email) {
       const db = getDatabase(firebaseApp);
       const safeEmail = escapeEmail(currentUser.email);
       const updates = {};
       updates[id] = newNotif;
       update(ref(db, `userNotifications/${safeEmail}`), updates).catch(err => console.error('Failed to save notification:', err));
    }
    
    // Play custom sound (points vs general) respecting Do Not Disturb
    if (!isDnd) {
      playNotificationSound(effectiveSoundType);
    }
  };

  const broadcastNotification = (title, message, type = 'info', soundType = 'general') => {
    const id = makeId('notif');
    const isPoints = type === 'points' || soundType === 'points';
    const effectiveSoundType = isPoints ? 'points' : 'general';
    const newNotif = { 
      id, 
      title, 
      message, 
      type, 
      soundType: effectiveSoundType, 
      timestamp: Date.now() 
    };

    const db = getDatabase(firebaseApp);
    (users || []).forEach(u => {
      if (u.email && u.approved && u.role !== 'passenger') {
        const safeEmail = escapeEmail(u.email);
        update(ref(db, `userNotifications/${safeEmail}`), { [id]: newNotif }).catch(e => console.error(e));
      }
    });

    addNotification(title, message, type, effectiveSoundType, id);
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };


  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }
    localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.showClockBattery, JSON.stringify(showClockBattery));
  }, [showClockBattery]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.use24HourClock, JSON.stringify(use24HourClock));
  }, [use24HourClock]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.useLongDateFormat, JSON.stringify(useLongDateFormat));
  }, [useLongDateFormat]);

    useEffect(() => {
    if (currentUser) {
      if (currentUser.rememberMeExpiry) {
        localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(currentUser));
        sessionStorage.removeItem(STORAGE_KEYS.currentUser);
      } else {
        sessionStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(currentUser));
        localStorage.removeItem(STORAGE_KEYS.currentUser);
      }
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.currentUser);
      localStorage.removeItem(STORAGE_KEYS.currentUser);
    }
  }, [currentUser]);

  // Charging Reminder Notification: Alerts user when battery reaches 50% or below while discharging
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('getBattery' in navigator)) return;

    let batteryInstance = null;
    let hasReminded = false;

    const checkBatteryLevel = () => {
      if (!batteryInstance) return;

      // Filter out desktop simulated power status
      const isDesktopSim = batteryInstance.charging &&
        batteryInstance.chargingTime === 0 &&
        batteryInstance.dischargingTime === Infinity &&
        batteryInstance.level === 1;
      if (isDesktopSim) return;

      const pct = Math.round(batteryInstance.level * 100);
      const isCharging = Boolean(batteryInstance.charging);

      // Reset reminder flag if charging or battery charges back above 50%
      if (isCharging || pct > 50) {
        hasReminded = false;
        try { sessionStorage.removeItem('oxton_battery_reminded_50'); } catch (e) {}
        return;
      }

      // If discharging and battery is at 50% or below
      if (!isCharging && pct <= 50) {
        let alreadyNotified = hasReminded;
        try {
          if (sessionStorage.getItem('oxton_battery_reminded_50') === 'true') {
            alreadyNotified = true;
          }
        } catch (e) {}

        if (!alreadyNotified) {
          hasReminded = true;
          try { sessionStorage.setItem('oxton_battery_reminded_50', 'true'); } catch (e) {}

          addNotification(
            'Charging Reminder',
            `Your battery is at ${pct}%. Please plug in your charger to avoid disruption.`,
            'battery',
            'general'
          );
        }
      }
    };

    navigator.getBattery().then((battery) => {
      batteryInstance = battery;
      checkBatteryLevel();
      battery.addEventListener('levelchange', checkBatteryLevel);
      battery.addEventListener('chargingchange', checkBatteryLevel);
    }).catch(() => {});

    return () => {
      if (batteryInstance) {
        batteryInstance.removeEventListener('levelchange', checkBatteryLevel);
        batteryInstance.removeEventListener('chargingchange', checkBatteryLevel);
      }
    };
  }, [currentUser]);

  useEffect(() => {
    const db = getDatabase(firebaseApp);
    const siteVersionRef = ref(db, 'siteVersion');
    const unsubscribeSiteVersion = onValue(siteVersionRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setSiteVersion(data);
      } else {
        const initialVersion = CURRENT_APP_VERSION;
        set(ref(db, 'users'), initialUsers);
        set(ref(db, 'flights'), initialFlights);
        set(ref(db, 'flightLogs'), initialFlightLogs);
        set(ref(db, 'loaRequests'), initialLoaRequests);
        set(ref(db, 'documents'), initialDocuments);
        set(ref(db, 'reports'), initialReports);
        set(ref(db, 'infractions'), initialInfractions);
        set(ref(db, 'tasks'), initialTasks);
        set(ref(db, 'tickets'), initialTickets);
        set(ref(db, 'staffNotes'), initialStaffNotes);
        set(ref(db, 'warningConfig'), initialWarningConfig);
        set(ref(db, 'maintenanceConfig'), initialMaintenanceConfig);
        set(ref(db, 'announcements'), initialAnnouncements);
        set(ref(db, 'bypassConfig'), initialBypassConfig);
        set(ref(db, 'events'), initialEvents);
        set(ref(db, 'meetings'), initialMeetings);
        set(ref(db, 'siteVersion'), initialVersion);
        setSiteVersion(initialVersion);
      }
    });

    const isPresenceOnline = (val) => {
      if (!val) return null;
      const now = Date.now();
      const STALE_THRESHOLD_MS = 75000; // 75 seconds heartbeat expiry threshold

      if (val === true) return { isOnline: true, state: 'active', lastSeen: now };

      if (typeof val === 'object') {
        const entries = Object.values(val).filter(Boolean);
        if (entries.length === 0) return null;

        let hasActive = false;
        let hasIdle = false;
        let maxLastSeen = 0;

        for (const entry of entries) {
          if (entry === true) {
            hasActive = true;
            maxLastSeen = now;
            break;
          }
          if (typeof entry === 'object') {
            const ls = Number(entry.lastSeen) || 0;
            // Only count if heartbeat is fresh (within 40 seconds)
            if (ls > 0 && (now - ls < STALE_THRESHOLD_MS)) {
              if (ls > maxLastSeen) maxLastSeen = ls;
              if (entry.state === 'idle') {
                hasIdle = true;
              } else {
                hasActive = true;
              }
            }
          }
        }

        if (hasActive) {
          return { isOnline: true, state: 'active', lastSeen: maxLastSeen };
        }
        if (hasIdle) {
          return { isOnline: true, state: 'idle', lastSeen: maxLastSeen };
        }
      }
      return null;
    };

    const onlinePresenceRef = ref(db, 'onlinePresence');
    let latestPresenceSnapshot = {};

    const recomputeOnlineUsers = (data) => {
      const nextState = {};
      Object.keys(data).forEach(userKey => {
        const status = isPresenceOnline(data[userKey]);
        if (status) {
          nextState[userKey] = status;
          nextState[userKey.toLowerCase()] = status;
          const dotKey = userKey.replace(/,/g, '.');
          nextState[dotKey] = status;
          nextState[dotKey.toLowerCase()] = status;
          const commaKey = userKey.replace(/\./g, ',');
          nextState[commaKey] = status;
          nextState[commaKey.toLowerCase()] = status;
        }
      });
      setOnlineUsers(prev => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(nextState);
        if (prevKeys.length !== nextKeys.length) return nextState;
        for (const k of nextKeys) {
          const p = prev[k];
          const n = nextState[k];
          if (!p || p.isOnline !== n.isOnline || p.state !== n.state) {
            return nextState;
          }
        }
        return prev;
      });
    };

    const unsubscribeOnline = onValue(onlinePresenceRef, (snapshot) => {
      latestPresenceSnapshot = snapshot.val() || {};
      recomputeOnlineUsers(latestPresenceSnapshot);
    });

    // Check periodically so closed tabs/dead heartbeats expire automatically
    const heartbeatScanInterval = setInterval(() => {
      if (latestPresenceSnapshot) {
        recomputeOnlineUsers(latestPresenceSnapshot);
      }
    }, 25000);

    const busyUsersRef = ref(db, 'busyUsers');
    const unsubscribeBusy = onValue(busyUsersRef, (snapshot) => {
      const data = snapshot.val() || {};
      setBusyUsers(prev => {
        if (JSON.stringify(prev) === JSON.stringify(data)) return prev;
        return data;
      });
    });

    const groupChatsRef = ref(db, 'groupChats');
    const unsubscribeGroupChats = onValue(groupChatsRef, (snapshot) => {
      const data = snapshot.val() || {};
      const groupsArray = Object.keys(data).map(key => {
        const item = data[key] || {};
        let members = [];
        if (Array.isArray(item.members)) {
          members = item.members.filter(Boolean);
        } else if (item.members && typeof item.members === 'object') {
          members = Object.values(item.members).filter(Boolean);
        }
        return {
          id: key,
          ...item,
          members
        };
      });
      setGroupChats(groupsArray);
    });

    return () => {
      if (typeof unsubscribeSiteVersion === 'function') unsubscribeSiteVersion();
      if (typeof unsubscribeOnline === 'function') unsubscribeOnline();
      if (typeof unsubscribeBusy === 'function') unsubscribeBusy();
      if (typeof unsubscribeGroupChats === 'function') unsubscribeGroupChats();
      clearInterval(heartbeatScanInterval);
    };
  }, []);

  useEffect(() => {
    if (!currentUser?.email) return;
    const db = getDatabase(firebaseApp);
    const rawEmail = currentUser.email || '';
    const lowerSafeEmail = rawEmail.toLowerCase().trim().replace(/\./g, ',');
    
    // Stable tab session id across page reloads
    let tabId = '';
    try {
      tabId = sessionStorage.getItem('oxton_presence_tab_id');
      if (!tabId) {
        tabId = 'tab_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7);
        sessionStorage.setItem('oxton_presence_tab_id', tabId);
      }
    } catch {
      tabId = 'tab_' + Math.random().toString(36).substring(2, 7);
    }

    const myTabRef = ref(db, `onlinePresence/${lowerSafeEmail}/${tabId}`);
    const userPresenceRootRef = ref(db, `onlinePresence/${lowerSafeEmail}`);
    const connectedRef = ref(db, '.info/connected');

    let currentPresenceState = document.hidden ? 'idle' : 'active';
    let lastActivityTime = Date.now();
    let heartbeatTimer = null;
    let idleCheckTimer = null;

    const writePresence = (stateToWrite) => {
      const payload = {
        state: stateToWrite,
        lastSeen: Date.now(),
        tabId
      };
      set(myTabRef, payload).catch(() => {});
    };

    // User interaction events: mouse, keys, clicks, touch
    const handleUserInteraction = () => {
      lastActivityTime = Date.now();
      if (currentPresenceState === 'idle' && !document.hidden) {
        currentPresenceState = 'active';
        writePresence('active');
      }
    };

    // Tab visibility events: tab hidden -> 'idle', tab visible -> 'active'
    const handleVisibilityChange = () => {
      if (document.hidden) {
        currentPresenceState = 'idle';
        writePresence('idle');
      } else {
        lastActivityTime = Date.now();
        currentPresenceState = 'active';
        writePresence('active');
      }
    };

    // Idle monitor: if no user action for 60 seconds, transition to 'idle'
    idleCheckTimer = setInterval(() => {
      const isAway = Date.now() - lastActivityTime > 60000;
      const shouldBeIdle = document.hidden || isAway;
      const targetState = shouldBeIdle ? 'idle' : 'active';
      if (targetState !== currentPresenceState) {
        currentPresenceState = targetState;
        writePresence(targetState);
      }
    }, 10000);

    // Heartbeat: update lastSeen every 30 seconds so server and peers know tab is alive
    heartbeatTimer = setInterval(() => {
      writePresence(currentPresenceState);
    }, 30000);

    const cleanRemove = () => {
      try {
        remove(myTabRef);
      } catch {}
    };

    window.addEventListener('mousemove', handleUserInteraction, { passive: true });
    window.addEventListener('keydown', handleUserInteraction, { passive: true });
    window.addEventListener('click', handleUserInteraction, { passive: true });
    window.addEventListener('touchstart', handleUserInteraction, { passive: true });
    window.addEventListener('scroll', handleUserInteraction, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', cleanRemove);
    window.addEventListener('pagehide', cleanRemove);

    const unsubConnected = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        // Automatically remove this tab entry on Firebase server disconnect
        onDisconnect(myTabRef).remove().catch(() => {});
        writePresence(currentPresenceState);

        // Also sweep any stale orphaned tabs under this user's email (>75s old)
        onValue(userPresenceRootRef, (rootSnap) => {
          const val = rootSnap.val();
          if (val && typeof val === 'object') {
            const now = Date.now();
            Object.keys(val).forEach(k => {
              if (k !== tabId) {
                const item = val[k];
                if (item === true || !item || !item.lastSeen || (now - item.lastSeen > 75000)) {
                  remove(ref(db, `onlinePresence/${lowerSafeEmail}/${k}`)).catch(() => {});
                }
              }
            });
          }
        }, { onlyOnce: true });
      }
    });

    return () => {
      if (typeof unsubConnected === 'function') unsubConnected();
      clearInterval(heartbeatTimer);
      clearInterval(idleCheckTimer);
      window.removeEventListener('mousemove', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
      window.removeEventListener('click', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
      window.removeEventListener('scroll', handleUserInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', cleanRemove);
      window.removeEventListener('pagehide', cleanRemove);
      cleanRemove();
    };
  }, [currentUser?.email]);

  // Listen for remote admin kick-off requests on the current logged-in account
  useEffect(() => {
    if (!currentUser?.email) {
      sessionRevokedRef.current = false;
      return;
    }
    const db = getDatabase(firebaseApp);
    const normEmail = currentUser.email.toLowerCase().trim();
    const lowerSafeEmail = normEmail.replace(/\./g, ',');
    const forceLogoutRef = ref(db, `forceLogout/${lowerSafeEmail}`);

    const unsubscribeKick = onValue(forceLogoutRef, (snapshot) => {
      const val = snapshot.val();
      if (!val || !val.kickedAt || sessionRevokedRef.current) return;
      sessionRevokedRef.current = true;

      try {
        onDisconnect(ref(db, `onlinePresence/${lowerSafeEmail}`)).cancel();
      } catch {
        // Ignore onDisconnect cleanup failure
      }
      remove(ref(db, `onlinePresence/${lowerSafeEmail}`)).catch(() => {});
      setOnlineUsers(prev => {
        const next = { ...prev };
        delete next[lowerSafeEmail];
        delete next[normEmail];
        return next;
      });
      sessionStorage.removeItem(STORAGE_KEYS.currentUser);
      localStorage.removeItem(STORAGE_KEYS.currentUser);
      setCurrentUser(null);
      alert(val.reason || `You have been logged out by an administrator (${val.kickedBy || 'Admin'}).`);
    });

    return () => unsubscribeKick();
  }, [currentUser?.email, setCurrentUser]);

  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }
  }, [theme]);

  
  useEffect(() => {
    if (!users || !Array.isArray(users)) return;
    const now = Date.now();
    let changed = false;
    
    const updatedUsers = users.map(user => {
      if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() <= now) {
        changed = true;
        return { ...user, suspendedUntil: null, suspensionAppeal: null, needsRehabilitation: true };
      }
      return user;
    });

    if (changed) {
      setUsers(updatedUsers);
    }
    
    if (currentUser?.email) {
      const normCurrent = currentUser.email.toLowerCase().trim();
      const liveUser = users.find(u => (u?.email || '').toLowerCase().trim() === normCurrent);

      // Immediately revoke access if a non-superadmin, non-passenger user is removed or unapproved
      if (
        isUsersLoaded &&
        users.length > 0 &&
        normCurrent !== SUPER_ADMIN_EMAIL.toLowerCase() &&
        currentUser.role !== 'passenger' &&
        (!liveUser || (liveUser.role !== 'passenger' && !liveUser.approved))
      ) {
        if (!sessionRevokedRef.current) {
          sessionRevokedRef.current = true;
          const db = getDatabase(firebaseApp);
          const lowerSafe = normCurrent.replace(/\./g, ',');
          try {
            onDisconnect(ref(db, `onlinePresence/${lowerSafe}`)).cancel();
          } catch {
            // Ignore onDisconnect cleanup failure
          }
          remove(ref(db, `onlinePresence/${lowerSafe}`)).catch(() => {});
          setOnlineUsers(prev => {
            const next = { ...prev };
            delete next[lowerSafe];
            delete next[normCurrent];
            return next;
          });
          sessionStorage.removeItem(STORAGE_KEYS.currentUser);
          localStorage.removeItem(STORAGE_KEYS.currentUser);
          setCurrentUser(null);
          alert('Your staff account has been removed or revoked by an administrator.');
        }
        return;
      }

      const expired = Boolean(currentUser?.suspendedUntil && new Date(currentUser.suspendedUntil).getTime() <= now);

      const resolvedRole = liveUser
        ? (liveUser.customRole || (liveUser.role !== 'passenger' ? (liveUser.requestedRank || liveUser.department || '') : '') || '')
        : (currentUser.customRole || '');
      const resolvedSiteRole = liveUser?.siteRole || currentUser.siteRole || 'Staff';
      const resolvedIsAdmin = liveUser ? Boolean(liveUser.isAdmin || resolvedSiteRole === 'Admin' || resolvedSiteRole === 'Owner') : Boolean(currentUser.isAdmin);

      const roleChanged = liveUser && (
        resolvedRole !== (currentUser.customRole || '') ||
        resolvedSiteRole !== (currentUser.siteRole || 'Staff') ||
        resolvedIsAdmin !== Boolean(currentUser.isAdmin) ||
        (liveUser.department || '') !== (currentUser.department || '') ||
        (liveUser.requestedRank || '') !== (currentUser.requestedRank || '')
      );

      if (expired || roleChanged) {
        const updatedCurrent = {
          ...currentUser,
          ...(liveUser ? {
            customRole: resolvedRole,
            siteRole: resolvedSiteRole,
            isAdmin: resolvedIsAdmin,
            department: liveUser.department || resolvedRole || currentUser.department,
            requestedRank: liveUser.requestedRank || resolvedRole || currentUser.requestedRank,
          } : {}),
          ...(expired ? { suspendedUntil: null, suspensionAppeal: null, needsRehabilitation: true } : {}),
        };
        setCurrentUser(updatedCurrent);
        const isRemembered = localStorage.getItem('oxton_current_user') !== null;
        if (isRemembered) {
          localStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
        } else {
          sessionStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
        }
      }
    }
  }, [users, isUsersLoaded, currentUser, setUsers, setCurrentUser]);

  useEffect(() => {
    const cleanupExpiredItems = () => {
      const now = new Date();
      const localTodayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      // Automatically transition expired approved LOAs to 'Completed' in Firebase & state so they don't linger on staff
      setLoaRequests(prev => {
        if (!prev || !Array.isArray(prev)) return prev;
        let changed = false;
        const updated = prev.map(loa => {
          if (loa && loa.status === 'Approved' && loa.endDate && loa.endDate < localTodayStr) {
            changed = true;
            const updates = { 
              status: 'Completed', 
              completedAt: now.toISOString(),
              updatedAt: now.toISOString() 
            };
            const loaKey = loa.id || loa._firebaseKey;
            if (loaKey) {
              const rtdb = getDatabase(firebaseApp);
              update(ref(rtdb, `loaRequests/${loaKey}`), updates).catch(err => console.error('Failed to mark expired LOA completed in Firebase:', err));
            }
            return { ...loa, ...updates };
          }
          return loa;
        });
        return changed ? updated : prev;
      });

      setAnnouncements(prev => {
        if (!prev) return prev;
        const active = prev.filter(ann => {
          if (!ann.countdownDate) return true;
          return now.getTime() <= new Date(ann.countdownDate).getTime();
        });
        return active.length !== prev.length ? active : prev;
      });
    };

    cleanupExpiredItems();
    const interval = setInterval(cleanupExpiredItems, 60000); 
    return () => clearInterval(interval);
  }, [setLoaRequests, setAnnouncements]);

  const mountTimeRef = useRef(Date.now() + 5000);
  const prevDataRef = useRef({ chatMessages: null, infractions: null, loaRequests: null, tickets: null, tasks: null });

  useEffect(() => {
    if (!currentUser) return;
    if (prevDataRef.current.chatMessages === null) {
      prevDataRef.current.chatMessages = visibleChatMessages;
      return;
    }
    if (visibleChatMessages.length > prevDataRef.current.chatMessages.length) {
      const prevIds = new Set(prevDataRef.current.chatMessages.map(pm => pm.id));
      const newMsg = visibleChatMessages.find(m => !prevIds.has(m.id));
      if (newMsg && newMsg.senderEmail !== currentUser.email) {
        const msgTime = new Date(newMsg.timestamp || 0).getTime();
        if (msgTime > mountTimeRef.current) {
          const text = newMsg.text || '';
          addNotification(`New message from ${newMsg.senderName}`, text.length > 40 ? text.substring(0, 40) + '...' : text, 'info');
        }
      }
    }
    prevDataRef.current.chatMessages = visibleChatMessages;
  }, [visibleChatMessages, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    if (prevDataRef.current.infractions === null) {
      prevDataRef.current.infractions = infractions;
      return;
    }
    if (infractions.length > prevDataRef.current.infractions.length) {
      const prevIds = new Set(prevDataRef.current.infractions.map(pi => pi.id));
      const newInf = infractions.find(i => !prevIds.has(i.id));
      if (newInf && newInf.staffEmail?.toLowerCase() === currentUser.email?.toLowerCase()) {
        const infTime = new Date(newInf.timestamp || newInf.createdAt || 0).getTime();
        if (infTime > mountTimeRef.current) {
          addNotification(`New Consequence: ${newInf.type}`, `You received a ${newInf.type}. Check your dashboard.`, 'danger');
        }
      }
    }
    prevDataRef.current.infractions = infractions;
  }, [infractions, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    if (prevDataRef.current.loaRequests === null) {
      prevDataRef.current.loaRequests = loaRequests;
      return;
    }
    loaRequests.forEach(loa => {
      const prevLoa = prevDataRef.current.loaRequests.find(p => p.id === loa.id);
      if (prevLoa && prevLoa.status !== loa.status && loa.userEmail === currentUser.email) {
        const updateTime = new Date(loa.reviewedAt || loa.updatedAt || Date.now()).getTime();
        if (updateTime > mountTimeRef.current) {
          addNotification(`LOA Status Updated`, `Your LOA request is now ${loa.status}`, 'info');
        }
      }
    });
    prevDataRef.current.loaRequests = loaRequests;
  }, [loaRequests, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    if (prevDataRef.current.tickets === null) {
      prevDataRef.current.tickets = tickets;
      return;
    }
    tickets.forEach(ticket => {
      const prevTicket = prevDataRef.current.tickets.find(p => p.id === ticket.id);
      if (prevTicket && ticket.comments && (!prevTicket.comments || ticket.comments.length > prevTicket.comments.length)) {
        if (ticket.authorEmail === currentUser.email || currentUser.isAdmin) {
           const newComment = ticket.comments[ticket.comments.length - 1];
           if (newComment && newComment.authorEmail !== currentUser.email) {
             const commTime = new Date(newComment.timestamp || 0).getTime();
             if (commTime > mountTimeRef.current) {
               addNotification(`New Response on Support Ticket`, newComment.text.length > 40 ? newComment.text.substring(0, 40) + '...' : newComment.text, 'info');
             }
           }
        }
      }
    });
    prevDataRef.current.tickets = tickets;
  }, [tickets, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    if (prevDataRef.current.tasks === null) {
      prevDataRef.current.tasks = tasks;
      return;
    }
    if (tasks.length > prevDataRef.current.tasks.length) {
      const newTask = tasks.find(t => !prevDataRef.current.tasks.some(pt => pt.id === t.id));
      if (newTask && newTask.assignedToEmail === currentUser.email) {
        const taskTime = new Date(newTask.timestamp || 0).getTime();
        if (taskTime > mountTimeRef.current) {
          addNotification(`New Task Assigned`, `You have a new task: ${newTask.title}`, 'info');
        }
      }
    }
    prevDataRef.current.tasks = tasks;
  }, [tasks, currentUser]);

  useEffect(() => {
    if (currentUser && users && users.length > 0) {
      const dbUser = users.find(u => u.email?.toLowerCase().trim() === currentUser.email?.toLowerCase().trim());
      if (dbUser && JSON.stringify(dbUser) !== JSON.stringify(currentUser)) {
        setCurrentUser(dbUser);
      }
    }
  }, [users, currentUser]);

  const logAction = (type, description, details = {}) => {
  };

  // Targeted single-user patch: updates ONLY changed fields in Firebase without re-serializing or diffing all users
  const patchUserFields = (targetEmail, patchOrBuilder) => {
    if (!targetEmail) return;
    const norm = targetEmail.toLowerCase().trim();
    const db = getDatabase(firebaseApp);
    setUsersLocal(prev => {
      if (!Array.isArray(prev)) return prev;
      let changed = false;
      const next = prev.map(u => {
        if (!u || u.email?.toLowerCase().trim() !== norm) return u;
        const patch = typeof patchOrBuilder === 'function' ? patchOrBuilder(u) : patchOrBuilder;
        if (!patch || typeof patch !== 'object') return u;
        changed = true;
        const fbKey = u._firebaseKey || escapeEmail(u.email);
        queueMicrotask(() => {
          try {
            const cleanPatch = JSON.parse(JSON.stringify(patch));
            update(ref(db, `users/${fbKey}`), cleanPatch).catch(err => console.error('Failed to patch user in Firebase:', err));
          } catch (e) {
            console.error('Failed to serialize user patch:', e);
          }
        });
        return { ...u, ...patch };
      });
      return changed ? next : prev;
    });
  };

  const login = (email, password, rememberMe = false) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const normalizedEmail = email.toLowerCase().trim();
        let user = users.find(u => u.email.toLowerCase() === normalizedEmail);
        
        if (normalizedEmail === 'evanm.100000@gmail.com' && password === 'Michelle11!') {
          if (!user) {
            user = { ...INITIAL_SUPER_ADMIN, password: 'Michelle11!', customRole: 'Founder', isAdmin: true, approved: true, siteRole: 'Owner' };
          } else {
            user = { ...user, password: 'Michelle11!', customRole: 'Founder', isAdmin: true, approved: true, siteRole: 'Owner' };
          }
        } else {
          if (!user) {
            reject(new Error('No account found with this email.'));
            return;
          }
          if (user.password !== password) {
            reject(new Error('Incorrect password.'));
            return;
          }
          if (!user.approved && user.role !== 'passenger') {
            reject(new Error('Your account is pending admin approval. Please wait for an administrator to activate your account.'));
            return;
          }
        }

        // If user logged in with a temporary password, require setting a new password
        if (user.mustChangePassword) {
          resolve({ requiresPasswordChange: true, email: user.email });
          return;
        }
        
        const now = new Date().toISOString();
        const loginHistory = [...(user.loginHistory || []), now].slice(-10);
        const rememberMeExpiry = rememberMe ? Date.now() + 10 * 24 * 60 * 60 * 1000 : null;
        const resolvedCustomRole = user.role === 'passenger'
          ? (user.customRole || '')
          : (user.customRole || user.requestedRank || user.department || '');
        const resolvedSiteRole = user.siteRole || (user.role === 'passenger' ? 'Passenger' : 'Staff');
        const resolvedIsAdmin = Boolean(user.isAdmin || resolvedSiteRole === 'Admin' || resolvedSiteRole === 'Owner');

        const updatedUser = { 
          ...user, 
          customRole: resolvedCustomRole,
          siteRole: resolvedSiteRole,
          isAdmin: resolvedIsAdmin,
          loginHistory, 
          lastLoginDate: now, 
          rememberMeExpiry
        };
        patchUserFields(updatedUser.email, {
          customRole: resolvedCustomRole,
          siteRole: resolvedSiteRole,
          isAdmin: resolvedIsAdmin,
          loginHistory,
          lastLoginDate: now,
          rememberMeExpiry
        });

        // Clear any prior remote kick marker before mounting the new active session
        const db = getDatabase(firebaseApp);
        const safeLower = updatedUser.email.toLowerCase().trim().replace(/\./g, ',');
        Promise.race([
          remove(ref(db, `forceLogout/${safeLower}`)),
          new Promise(r => setTimeout(r, 800))
        ]).catch(() => {}).finally(() => {
          setCurrentUser(updatedUser);
          resolve(updatedUser);
        });
      }, 250); 
    });
  };

  const signup = (userData) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const normalizedEmail = userData.email.toLowerCase().trim();
        const exists = users.some(u => u.email.toLowerCase() === normalizedEmail);
        
        if (exists) {
          reject(new Error('An account with this email already exists.'));
          return;
        }
        
        const isPassenger = userData.role === 'passenger';
        const chosenRank = isPassenger
          ? 'Passenger'
          : ((userData.rank || userData.department || 'Staff').trim() || 'Staff');
        
        const newUser = {
          email: normalizedEmail,
          password: userData.password,
          firstName: userData.firstName,
          lastName: userData.lastName,
          robloxUsername: userData.robloxUsername,
          requestedRank: chosenRank,
          department: chosenRank,
          policiesAcceptedAt: userData.policiesAccepted ? new Date().toISOString() : null,
          isAdmin: false,
          approved: isPassenger ? true : false, 
          role: isPassenger ? 'passenger' : (userData.role || 'staff'),
          createdAt: new Date().toISOString(),
          profilePicture: '',
          honors: [],
          customRole: isPassenger ? '' : chosenRank,
          suspendedUntil: null,
          siteRole: isPassenger ? 'Passenger' : 'Staff',
          hasCompletedOlloTour: false,
        };
        
        setUsers(prev => [...prev, newUser]);
        resolve();
      }, 300); 
    });
  };

  const logout = () => {
    if (currentUser?.email) {
      const lowerSafeEmail = escapeEmail(currentUser.email);
      const db = getDatabase(firebaseApp);
      try {
        onDisconnect(ref(db, `onlinePresence/${lowerSafeEmail}`)).cancel();
      } catch {
        // Ignore onDisconnect cleanup failure
      }
      remove(ref(db, `onlinePresence/${lowerSafeEmail}`)).catch(() => {});
      setOnlineUsers(prev => {
        const next = { ...prev };
        delete next[lowerSafeEmail];
        return next;
      });
    }
    setCurrentUser(null);
  };

  const kickUserSession = (targetEmail) => {
    const normalized = (targetEmail || '').toLowerCase().trim();
    if (!normalized || normalized === currentUser?.email?.toLowerCase()?.trim()) return false;

    const targetUser = users.find(u => (u?.email || '').toLowerCase().trim() === normalized);
    if (!canTakeAction(currentUser, targetUser)) return false;

    const db = getDatabase(firebaseApp);
    const safeLower = normalized.replace(/\./g, ',');
    const adminName = currentUser
      ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email
      : 'Admin';

    set(ref(db, `forceLogout/${safeLower}`), {
      kickedAt: Date.now(),
      kickedBy: adminName,
      kickId: makeId('kick'),
    }).catch(err => console.error('Failed to write forceLogout signal:', err));

    remove(ref(db, `onlinePresence/${safeLower}`)).catch(() => {});
    setOnlineUsers(prev => {
      const next = { ...prev };
      delete next[safeLower];
      delete next[normalized];
      return next;
    });

    logAction('user_kicked', `Kicked active session for ${normalized}`, { email: normalized, kickedBy: adminName });
    return true;
  };

  const requestPasswordReset = (email) => {
    return new Promise((resolve, reject) => {
      const normalizedEmail = email.toLowerCase().trim();
      const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
      if (!user) {
        reject(new Error('No account found with this email.'));
        return;
      }
      
      const exists = (passwordResets || []).find(r => r.email === normalizedEmail && r.status === 'Pending');
      if (exists) {
        reject(new Error('A reset request is already pending for this email.'));
        return;
      }

      setPasswordResets(prev => [{
        id: 'pwd-' + Date.now(),
        email: normalizedEmail,
        name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.robloxUsername || 'Staff Member',
        status: 'Pending',
        timestamp: new Date().toISOString()
      }, ...(prev || [])]);
      
      logAction('password_reset_request', `Requested password reset for ${normalizedEmail}`, { email: normalizedEmail });
      resolve();
    });
  };

  const approvePasswordReset = (requestId, email, tempPassword) => {
    const finalTempPassword = tempPassword?.trim() || `OXT-${Math.floor(1000 + Math.random() * 9000)}`;
    const normalizedEmail = email.toLowerCase().trim();

    setUsers(prev => prev.map(u => {
      if (u.email.toLowerCase() === normalizedEmail) {
        return {
          ...u,
          password: finalTempPassword,
          mustChangePassword: true,
          tempPasswordIssuedAt: new Date().toISOString()
        };
      }
      return u;
    }));

    setPasswordResets(prev => (prev || []).map(r => r.id === requestId ? {
      ...r,
      status: 'Approved',
      tempPassword: finalTempPassword,
      approvedAt: new Date().toISOString()
    } : r));

    logAction('password_reset_approved', `Approved password reset for ${email} with temporary password: ${finalTempPassword}`, { email, tempPassword: finalTempPassword });
    return finalTempPassword;
  };

  const completePasswordReset = (email, newPassword) => {
    return new Promise((resolve, reject) => {
      if (!newPassword || newPassword.length < 6) {
        reject(new Error('New password must be at least 6 characters long.'));
        return;
      }
      const normalizedEmail = email.toLowerCase().trim();
      const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
      if (!user) {
        reject(new Error('User account not found.'));
        return;
      }

      const now = new Date().toISOString();
      const loginHistory = user.loginHistory || [];
      loginHistory.push(now);
      if (loginHistory.length > 30) loginHistory.shift();

      const updatedUser = {
        ...user,
        password: newPassword,
        mustChangePassword: false,
        tempPasswordIssuedAt: null,
        loginHistory,
        lastLoginDate: now
      };

      setUsers(prev => prev.map(u => u.email.toLowerCase() === normalizedEmail ? updatedUser : u));
      setPasswordResets(prev => (prev || []).map(r => r.email.toLowerCase() === normalizedEmail ? {
        ...r,
        status: 'Completed',
        completedAt: now
      } : r));

      setCurrentUser(updatedUser);
      logAction('password_reset_completed', `User ${normalizedEmail} successfully set new permanent password`, { email: normalizedEmail });
      resolve(updatedUser);
    });
  };

  const rejectPasswordReset = (requestId, email) => {
    setPasswordResets(prev => (prev || []).map(r => r.id === requestId ? { ...r, status: 'Rejected' } : r));
    logAction('password_reset_rejected', `Rejected password reset for ${email}`, { email });
  };

  const updateUserProfile = (email, firstName, lastName, profilePicture, robloxUsername) => {
    const safeEmail = email ? email.toLowerCase().trim() : currentUser.email;
    const prevEmail = currentUser.email;
    const updatedUser = { ...currentUser, email: safeEmail, firstName, lastName, profilePicture, robloxUsername };
    setCurrentUser(updatedUser);
    patchUserFields(prevEmail, { email: safeEmail, firstName, lastName, profilePicture, robloxUsername });
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const approveUser = (email, rankOverride, siteRoleOverride) => {
    const approvedAt = new Date().toISOString();
    const normEmail = (email || '').toLowerCase().trim();
    const targetUser = users.find(u => (u?.email || '').toLowerCase().trim() === normEmail);
    const finalRank = rankOverride !== undefined
      ? String(rankOverride).trim()
      : (targetUser?.customRole || targetUser?.requestedRank || targetUser?.department || 'Staff');
    const finalSiteRole = siteRoleOverride || targetUser?.siteRole || 'Staff';
    const finalIsAdmin = finalSiteRole === 'Admin' || finalSiteRole === 'Owner' || Boolean(targetUser?.isAdmin);
    const hasTourDone = targetUser?.hasCompletedOlloTour === true;

    patchUserFields(email, {
      approved: true,
      approvedAt,
      customRole: finalRank,
      requestedRank: finalRank,
      department: finalRank,
      siteRole: finalSiteRole,
      isAdmin: finalIsAdmin,
      hasCompletedOlloTour: hasTourDone,
    });

    setUsers(prev => prev.map(u => (
      (u?.email || '').toLowerCase().trim() === normEmail
        ? {
            ...u,
            approved: true,
            approvedAt,
            customRole: finalRank,
            requestedRank: finalRank,
            department: finalRank,
            siteRole: finalSiteRole,
            isAdmin: finalIsAdmin,
            hasCompletedOlloTour: u.hasCompletedOlloTour === true ? true : false,
          }
        : u
    )));
    logAction('user_approved', `Approved user registration for ${email} (Rank: ${finalRank || 'Staff'}, Permission: ${finalSiteRole})`, {
      email,
      rank: finalRank,
      siteRole: finalSiteRole,
    });
  };

  const completeOlloTour = () => {
    if (!currentUser?.email) return;
    const completedAt = new Date().toISOString();
    setCurrentUser(prev => (prev ? { ...prev, hasCompletedOlloTour: true, olloTourCompletedAt: completedAt } : prev));
    patchUserFields(currentUser.email, { hasCompletedOlloTour: true, olloTourCompletedAt: completedAt });
    try {
      localStorage.setItem(`oxton_ollo_tour_done_${currentUser.email.toLowerCase().trim()}`, '1');
    } catch {}
  };

  const rejectUser = (email) => {
    setUsers(prev => prev.filter(u => u.email !== email));
    logAction('user_rejected', `Rejected user registration for ${email}`, { email });
  };

  const removeUser = (email) => {
    const normTarget = (email || '').toLowerCase().trim();
    const targetUser = users.find(u => (u?.email || '').toLowerCase().trim() === normTarget);
    if (targetUser && !canTakeAction(currentUser, targetUser)) return;

    const db = getDatabase(firebaseApp);
    const safeEmail = escapeEmail(normTarget);
    const adminName = currentUser
      ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email
      : 'Admin';

    // Immediately terminate any active sessions for the removed staff account
    set(ref(db, `forceLogout/${safeEmail}`), {
      kickedAt: Date.now(),
      kickedBy: adminName,
      kickId: makeId('kick'),
      reason: 'Your staff account has been removed from Oxton Oportal by an administrator.',
    }).catch(() => {});
    remove(ref(db, `onlinePresence/${safeEmail}`)).catch(() => {});
    setOnlineUsers(prev => {
      const next = { ...prev };
      delete next[safeEmail];
      delete next[normTarget];
      return next;
    });

    setUsers(prev => prev.filter(u => (u?.email || '').toLowerCase().trim() !== normTarget));
    setFlights(prev => prev.map(f => {
      const currentStatus = f.staffStatus || {};
      const newStatus = { ...currentStatus };
      delete newStatus[safeEmail];
      delete newStatus[email];
      delete newStatus[normTarget];
      return {
        ...f,
        allocatedStaff: (f.allocatedStaff || []).filter(staffEmail => (staffEmail || '').toLowerCase().trim() !== normTarget),
        staffStatus: newStatus
      };
    }));
    logAction('user_removed', `Removed staff member ${email}`, { email });
  };

  const suspendUser = (email, hours, reason) => {
    const targetUser = users.find(u => u.email === email);
    if (!canTakeAction(currentUser, targetUser)) return;

    const suspendedUntil = new Date(Date.now() + hours * 3600000).toISOString();
    patchUserFields(email, {
      suspendedUntil,
      suspendedReason: reason
    });
    logAction('user_suspended', `Suspended ${email} for ${hours} hours. Reason: ${reason}`, { email, hours, reason, suspendedUntil });
    
    addInfraction({
      staffEmail: email,
      type: 'Suspension',
      mainMessage: `Suspended for ${hours} hours. Reason: ${reason}`,
      confidentialMessage: `Expires ${new Date(suspendedUntil).toLocaleString()}`,
      skipUserSuspension: true
    });
  };

  const addInformalSanction = (sanctionData) => {
    const staffEmail = sanctionData.staffEmail?.trim();
    const reason = sanctionData.reason?.trim();
    if (!staffEmail || !reason) return false;

    const newSanction = {
      id: makeId('isanc'),
      staffEmail,
      reason,
      issuedByEmail: currentUser.email,
      issuedByName: `${currentUser.firstName} ${currentUser.lastName}`,
      timestamp: new Date().toISOString()
    };
    const db = getDatabase(firebaseApp);
    const cleanSanction = JSON.parse(JSON.stringify(newSanction));
    update(ref(db, 'informalSanctions'), { [newSanction.id]: cleanSanction }).catch(err => console.error('Failed to save informal sanction to Firebase:', err));
    setInformalSanctionsLocal(prev => [newSanction, ...(prev || []).filter(s => s.id !== newSanction.id)]);
    logAction('informal_sanction_added', `Issued informal sanction to ${staffEmail}`, { staffEmail, reason });
    return true;
  };

  const logMissedFlight = (staffEmail) => {
    if (!staffEmail) return;
    const isOnLoa = isUserOnActiveLoa(staffEmail, loaRequests);
    if (!isOnLoa) {
      logAction('missed_flight_logged', `Logged missed flight for ${staffEmail}`, { staffEmail });
      sendNotificationToUser(staffEmail, 'Missed Flight Logged', 'An unexcused missed flight has been logged on your staff record.', 'warning');
    }
  };

  const unsuspendUser = (email) => {
    const targetUser = users.find(u => u.email === email);
    if (!canTakeAction(currentUser, targetUser)) return;
    patchUserFields(email, { suspendedUntil: null, suspendedReason: null, suspensionAppeal: null, needsRehabilitation: true });
    logAction('user_unsuspended', `Unsuspended ${email}`, { email });
  };

  const liftExpiredSuspension = (email) => {
    if (!email) return;
    const normalized = email.toLowerCase().trim();
    patchUserFields(normalized, { suspendedUntil: null, suspensionAppeal: null, needsRehabilitation: true });
    if (currentUser?.email?.toLowerCase().trim() === normalized) {
      const updatedCurrent = { ...currentUser, suspendedUntil: null, suspensionAppeal: null, needsRehabilitation: true };
      setCurrentUser(updatedCurrent);
      const isRemembered = localStorage.getItem('oxton_current_user') !== null;
      if (isRemembered) {
        localStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
      } else {
        sessionStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
      }
    }
  };

  const submitSuspensionAppeal = (appealText) => {
    const cleanText = (appealText || '').trim();
    if (!cleanText || !currentUser?.email) return false;

    const normalized = currentUser.email.toLowerCase().trim();
    const nowIso = new Date().toISOString();
    const appealObj = {
      text: cleanText,
      date: nowIso,
      status: 'Pending',
      statusUpdatedAt: nowIso,
      replies: []
    };

    // Attach appeal to the latest C5 / suspension infraction if one exists
    const latestSuspensionInf = (infractions || [])
      .filter(inf =>
        inf &&
        inf.staffEmail?.toLowerCase().trim() === normalized &&
        (inf.type?.startsWith('C5') || inf.type?.toLowerCase().includes('suspension'))
      )
      .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))[0];

    if (latestSuspensionInf) {
      const infKey = latestSuspensionInf.id || latestSuspensionInf._firebaseKey;
      if (infKey) {
        appealInfraction(infKey, cleanText);
      }
    }

    patchUserFields(normalized, { suspensionAppeal: appealObj });

    const updatedCurrent = { ...currentUser, suspensionAppeal: appealObj };
    setCurrentUser(updatedCurrent);
    const isRemembered = localStorage.getItem('oxton_current_user') !== null;
    if (isRemembered) {
      localStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
    } else {
      sessionStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
    }

    logAction('suspension_appealed', `${currentUser.email} submitted a suspension appeal`, { email: currentUser.email, text: cleanText });
    return true;
  };

  const completeRehabilitation = (signatureName) => {
    if (!currentUser?.email) return;
    const normalized = currentUser.email.toLowerCase().trim();
    const completedAt = new Date().toISOString();
    const sig = (signatureName || '').trim();

    setUsers(prev => (prev || []).map(u =>
      u.email?.toLowerCase().trim() === normalized
        ? {
            ...u,
            needsRehabilitation: false,
            suspendedUntil: null,
            suspendedReason: null,
            lastRehabilitationCompletedAt: completedAt,
            lastRehabilitationSignature: sig
          }
        : u
    ));

    const updatedCurrent = {
      ...currentUser,
      needsRehabilitation: false,
      suspendedUntil: null,
      suspendedReason: null,
      lastRehabilitationCompletedAt: completedAt,
      lastRehabilitationSignature: sig
    };
    setCurrentUser(updatedCurrent);
    const isRemembered = localStorage.getItem('oxton_current_user') !== null;
    if (isRemembered) {
      localStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
    } else {
      sessionStorage.setItem('oxton_current_user', JSON.stringify(updatedCurrent));
    }
    logAction('rehabilitation_completed', `${currentUser.email} signed rehabilitation agreement`, { email: currentUser.email, signature: sig, completedAt });
  };

  const changeSiteRole = (email, newRole) => {
    const targetUser = users.find(u => u.email === email);
    if (!canTakeAction(currentUser, targetUser)) return;
    
    const newRoleDummyUser = { siteRole: newRole };
    if (!canTakeAction(currentUser, newRoleDummyUser) && getRankWeight(currentUser) <= getRankWeight(newRoleDummyUser)) {
      return; 
    }

    const targetIsAdmin = newRole === 'Admin' || newRole === 'Owner';
    
    setUsers(prev => prev.map(u => u.email === email ? { ...u, siteRole: newRole, isAdmin: targetIsAdmin } : u));
    
    if (currentUser?.email === email) {
      setCurrentUser(prev => ({ ...prev, siteRole: newRole, isAdmin: targetIsAdmin }));
    }
    
    logAction('role_changed', `Changed role of ${email} to ${newRole}`, { email, newRole });
  };

  const setCustomRole = (email, customRole) => {
    setUsers(prev => prev.map(u => u.email === email ? { ...u, customRole } : u));
    if (currentUser?.email === email) {
      setCurrentUser(prev => ({ ...prev, customRole }));
    }
    logAction('custom_role_assigned', `Assigned custom role "${customRole}" to ${email}`, { email, customRole });
  };


  const setWarning = (isActive, title, message, type = 'warning', countdownEnabled = false, countdownTarget = '') => {
    const newConfig = { isActive, title, message, type, countdownEnabled, countdownTarget };
    setWarningConfig(newConfig);
    logAction('Warning Status', `Warning banner ${isActive ? 'enabled' : 'disabled'} with type ${type}`);
  };

  const setMaintenance = (isActive, message) => {
    const newConfig = { isActive, message };
    setMaintenanceConfig(newConfig);
    logAction('maintenance_toggled', `Maintenance Mode set to ${isActive}`, { message });
  };

  const updateRequiredVersion = (newVersion) => {
    const db = getDatabase(firebaseApp);
    const ver = newVersion ? String(newVersion).trim() : CURRENT_APP_VERSION;
    set(ref(db, 'siteVersion'), ver);
    setSiteVersion(ver);
    logAction('site_version_updated', `Updated required portal version to ${ver}`);
  };

  const publishUpdate = (version = CURRENT_APP_VERSION) => {
    updateRequiredVersion(version);
  };

  const addFlight = (flightData) => {
    const uploaderTimezone = flightData.uploaderTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London';
    const uploaderTzAbbr = flightData.uploaderTzAbbr || getTimezoneAbbr(new Date(), uploaderTimezone);
    let scheduledUtc = flightData.scheduledUtc;

    if (!scheduledUtc && flightData.date && flightData.time) {
      const parsed = parseDateTimeInTimezone(flightData.date, flightData.time, uploaderTimezone);
      scheduledUtc = parsed ? parsed.toISOString() : null;
    }

    const newFlight = {
      id: 'fl-' + Date.now(),
      flightCode: flightData.flightCode,
      date: flightData.date,
      time: flightData.time,
      location: flightData.location,
      serverLink: flightData.serverLink,
      host: flightData.host || '',
      flightType: flightData.flightType || 'Standard Passenger',
      aircraft: flightData.aircraft || '',
      departureGate: flightData.departureGate || '',
      targetCrew: flightData.targetCrew ? Number(flightData.targetCrew) : null,
      briefingNotes: flightData.briefingNotes || '',
      scheduledUtc: scheduledUtc || null,
      uploaderTimezone,
      uploaderTzAbbr,
      locked: false,
      allocatedStaff: []
    };
    setFlights(prev => [...prev, newFlight]);
    logAction('flight_added', `Scheduled flight ${flightData.flightCode}`, { flightCode: flightData.flightCode });
    broadcastNotification(
      `New Flight to Allocate: ${newFlight.flightCode}`,
      `Flight to ${newFlight.location} on ${newFlight.date} ${newFlight.time || ''} ${uploaderTzAbbr} is now open for crew allocation!`,
      'flight',
      'general'
    );
  };

  const editFlight = (flightId, updatedData) => {
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId && f._firebaseKey !== flightId) return f;
      const uploaderTimezone = updatedData.uploaderTimezone || f.uploaderTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London';
      const uploaderTzAbbr = updatedData.uploaderTzAbbr || f.uploaderTzAbbr || getTimezoneAbbr(new Date(), uploaderTimezone);
      let scheduledUtc = updatedData.scheduledUtc;

      const dateToUse = updatedData.date || f.date;
      const timeToUse = updatedData.time || f.time;
      if (!scheduledUtc && dateToUse && timeToUse) {
        const parsed = parseDateTimeInTimezone(dateToUse, timeToUse, uploaderTimezone);
        scheduledUtc = parsed ? parsed.toISOString() : null;
      }

      return { 
        ...f, 
        ...updatedData,
        scheduledUtc: scheduledUtc || f.scheduledUtc || null,
        uploaderTimezone,
        uploaderTzAbbr
      };
    }));
    logAction('flight_edited', `Edited flight ${updatedData.flightCode || flightId}`, { flightId });
  };

  const removeFlight = (flightId) => {
    setFlights(prev => prev.filter(f => f.id !== flightId));
  };

  const toggleFlightLock = (flightId, locked) => {
    setFlights(prev => prev.map(f => f.id === flightId ? { ...f, locked } : f));
  };

  const toggleAllocation = (flightId, email) => {
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      if (f.locked) return f;
      const currentStaff = f.allocatedStaff || [];
      const isAllocated = currentStaff.includes(email);
      const newStaff = isAllocated
        ? currentStaff.filter(e => e !== email)
        : [...currentStaff, email];
      return { ...f, allocatedStaff: newStaff };
    }));
  };

  const setAllocationStatus = (flightId, email, status, reason = null) => {
    const safeEmail = escapeEmail(email);
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      if (f.locked) return f;
      const currentStatus = f.staffStatus || {};
      
      const migratedStatus = {};
      Object.keys(currentStatus).forEach(k => {
        migratedStatus[escapeEmail(unescapeEmail(k))] = currentStatus[k];
      });
      
      if (f.allocatedStaff && f.allocatedStaff.length > 0 && Object.keys(migratedStatus).length === 0) {
        f.allocatedStaff.forEach(e => {
          migratedStatus[escapeEmail(e)] = 'Attending';
        });
      }
      
      const newStatus = { ...migratedStatus, [safeEmail]: status };
      
      let newAbsenceReasons = f.absenceReasons ? { ...f.absenceReasons } : {};
      if (status === 'Absent' && reason) {
        newAbsenceReasons[safeEmail] = reason;
      } else if (status !== 'Absent') {
        delete newAbsenceReasons[safeEmail];
      }

      let newAllocatedStaff = Array.isArray(f.allocatedStaff) ? [...f.allocatedStaff] : [];
      if (status === 'Attending') {
        if (!newAllocatedStaff.includes(email)) {
          newAllocatedStaff.push(email);
        }
      } else {
        newAllocatedStaff = newAllocatedStaff.filter(e => e !== email);
      }

      return { 
        ...f, 
        allocatedStaff: newAllocatedStaff, 
        staffStatus: newStatus, 
        absenceReasons: newAbsenceReasons,
        staffStatusUpdatedAt: {
          ...(f.staffStatusUpdatedAt || {}),
          [safeEmail]: Date.now()
        }
      };
    }));
  };

  const allocateStaffDirectly = (flightId, email) => {
    const safeEmail = escapeEmail(email);
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      if (f.locked) return f;
      const currentStaff = f.allocatedStaff || [];
      const currentStatus = f.staffStatus || {};
      
      const migratedStatus = {};
      Object.keys(currentStatus).forEach(k => {
        migratedStatus[escapeEmail(unescapeEmail(k))] = currentStatus[k];
      });
      
      if (currentStaff.includes(email) || migratedStatus[safeEmail] === 'Attending') return f;
      return { 
        ...f, 
        allocatedStaff: [...currentStaff, email], 
        staffStatus: { ...migratedStatus, [safeEmail]: 'Attending' } 
      };
    }));
  };

  const deallocateStaffDirectly = (flightId, email) => {
    const safeEmail = escapeEmail(email);
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      if (f.locked) return f;
      const currentStaff = f.allocatedStaff || [];
      const currentStatus = f.staffStatus || {};
      
      const migratedStatus = {};
      Object.keys(currentStatus).forEach(k => {
        migratedStatus[escapeEmail(unescapeEmail(k))] = currentStatus[k];
      });
      
      delete migratedStatus[safeEmail];
      return { 
        ...f, 
        allocatedStaff: currentStaff.filter(e => e !== email), 
        staffStatus: migratedStatus 
      };
    }));
  };

  const submitFlightLog = (logData) => {
    const newLog = {
      id: makeId('flight-log'),
      flightId: logData.flightId,
      flightCode: logData.flightCode,
      pilot: logData.pilot,
      coPilot: logData.coPilot,
      passengers: parseInt(logData.passengers) || 0,
      status: 'Pending', 
      notes: logData.notes,
      photoProof: logData.photoProof,
      submitterEmail: currentUser.email,
      submitterName: `${currentUser.firstName} ${currentUser.lastName}`,
      timestamp: new Date().toISOString()
    };
    
    const db = getDatabase(firebaseApp);
    const cleanLog = JSON.parse(JSON.stringify(newLog));
    update(ref(db, `flightLogs`), { [cleanLog.id]: cleanLog }).catch(err => console.error('Failed to save flight log:', err));

    logAction('flight_log_submitted', `Submitted flight log for ${logData.flightCode}`, { flightCode: logData.flightCode });
  };

  const approveFlightLog = (logId) => {
    let logToApprove = null;
    const db = getDatabase(firebaseApp);
    setFlightLogs(prev => prev.map(log => {
      if (log.id === logId && log.status !== 'Approved') {
        logToApprove = log;
        update(ref(db, `flightLogs/${logId}`), { status: 'Approved' }).catch(e => console.error(e));
        return { ...log, status: 'Approved' };
      }
      return log;
    }));
    
    if (logToApprove) {
      logAction('flight_log_approved', `Approved flight log for ${logToApprove.flightCode}`, { logId });
    }
  };

  const rejectFlightLog = (logId) => {
    const db = getDatabase(firebaseApp);
    update(ref(db, `flightLogs/${logId}`), { status: 'Rejected' }).catch(e => console.error(e));
    setFlightLogs(prev => prev.map(log => log.id === logId ? { ...log, status: 'Rejected' } : log));
    logAction('flight_log_rejected', `Rejected flight log ${logId}`);
  };

  const submitLoaRequest = (loaData) => {
    const db = getDatabase(firebaseApp);
    const id = makeId('loa');
    const newRequest = {
      id,
      startDate: loaData.startDate,
      endDate: loaData.endDate,
      reason: loaData.reason,
      category: loaData.category || 'Personal',
      coverageNotes: loaData.coverageNotes || '',
      status: 'Pending',
      userEmail: currentUser.email,
      userName: `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email,
      adminComment: '',
      timestamp: new Date().toISOString()
    };
    const cleanRequest = JSON.parse(JSON.stringify(newRequest));
    update(ref(db, 'loaRequests'), { [id]: cleanRequest }).catch(err => console.error('Failed to save LOA to Firebase:', err));
    setLoaRequests(prev => [newRequest, ...(prev || []).filter(r => r.id !== id)]);

    // Notify all admins of the new LOA request
    (users || []).filter(u => u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner').forEach(admin => {
      if (admin.email && admin.email !== currentUser?.email) {
        sendNotificationToUser(
          admin.email,
          `New LOA Request: ${newRequest.userName}`,
          `${newRequest.userName} requested leave from ${newRequest.startDate} to ${newRequest.endDate}.`,
          'info',
          'general'
        );
      }
    });

    logAction('loa_submitted', `Submitted LOA from ${loaData.startDate} to ${loaData.endDate}`, { loaId: id });
    return id;
  };

  const cancelLoaRequest = (loaId) => {
    const target = (loaRequests || []).find(r => r.id === loaId || r._firebaseKey === loaId);
    if (!target) return false;
    const fbKey = target._firebaseKey || loaId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `loaRequests/${fbKey}`)).catch(err => console.error('Failed to cancel LOA in Firebase:', err));
    setLoaRequests(prev => (prev || []).filter(r => r.id !== loaId && r._firebaseKey !== loaId));
    logAction('loa_withdrawn', `Withdrew pending LOA ${loaId}`, { loaId });
    return true;
  };

  const updateLoaStatus = (loaId, status, comment) => {
    const db = getDatabase(firebaseApp);
    const adminNote = comment !== undefined ? String(comment).trim() : '';
    const updates = {
      status,
      adminComment: adminNote,
      reviewedBy: currentUser?.email || 'admin',
      reviewedByName: `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || 'Admin',
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    update(ref(db, `loaRequests/${loaId}`), updates).catch(err => console.error('Failed to update LOA in Firebase:', err));
    setLoaRequests(prev => (prev || []).map(req => 
      (req.id === loaId || req._firebaseKey === loaId) ? { ...req, ...updates } : req
    ));
    logAction('loa_updated', `LOA ${status} for ${loaId}. Reason: ${adminNote || 'N/A'}`, { loaId, status, comment: adminNote });

    const targetLoa = (loaRequests || []).find(r => r.id === loaId || r._firebaseKey === loaId);
    if (targetLoa && targetLoa.userEmail) {
      sendNotificationToUser(
        targetLoa.userEmail,
        `LOA Request ${status}`,
        adminNote ? `Decision Note: ${adminNote}` : `Your LOA request has been marked as ${status}.`,
        status === 'Approved' ? 'success' : 'danger',
        status === 'Approved' ? 'success' : 'general'
      );
    }
  };

  const requestEndLoaEarly = (loaId, note = '') => {
    const db = getDatabase(firebaseApp);
    const updates = {
      status: 'End Requested',
      earlyEndRequestedAt: new Date().toISOString(),
      earlyEndNote: note || 'Requested early end',
      updatedAt: new Date().toISOString()
    };
    update(ref(db, `loaRequests/${loaId}`), updates).catch(err => console.error('Failed to request LOA early end in Firebase:', err));
    setLoaRequests(prev => (prev || []).map(req => (req.id === loaId || req._firebaseKey === loaId) ? { ...req, ...updates } : req));
    logAction('loa_end_requested', `User requested to end LOA early`, { loaId });

    // Notify admins
    (users || []).filter(u => u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner').forEach(admin => {
      if (admin.email && admin.email !== currentUser?.email) {
        sendNotificationToUser(
          admin.email,
          'LOA Early End Requested',
          `${currentUser.firstName} ${currentUser.lastName || ''} requested to end their LOA early.`,
          'info',
          'general'
        );
      }
    });
  };

  const addDocument = (docData) => {
    const db = getDatabase(firebaseApp);
    const id = makeId('doc');
    const newDoc = {
      id,
      title: docData.title,
      category: docData.category,
      content: docData.content,
      authorEmail: currentUser.email,
      authorName: `${currentUser.firstName} ${currentUser.lastName}`,
      date: new Date().toISOString().split('T')[0],
      timestamp: new Date().toISOString()
    };
    const cleanDoc = JSON.parse(JSON.stringify(newDoc));
    update(ref(db, 'documents'), { [id]: cleanDoc }).catch(err => console.error('Failed to add document in Firebase:', err));
    setDocuments(prev => [newDoc, ...(prev || []).filter(d => d.id !== id)]);
    logAction('document_added', `Added document: ${docData.title}`, { docId: id });
  };

  const deleteDocument = (docId) => {
    const db = getDatabase(firebaseApp);
    remove(ref(db, `documents/${docId}`)).catch(err => console.error('Failed to delete document in Firebase:', err));
    setDocuments(prev => (prev || []).filter(d => d.id !== docId && d._firebaseKey !== docId));
    logAction('document_deleted', `Deleted document ${docId}`, { docId });
  };

  const submitReport = (reportData) => {
    if (!currentUser) return null;
    const db = getDatabase(firebaseApp);
    const id = makeId('rep');
    const rawCategory = String(reportData?.reportCategory || '').toLowerCase().trim();
    const reportCategory = REPORT_CATEGORIES[rawCategory] ? rawCategory : resolveReportCategory(reportData);
    // Staff and In-Game Player reports are strictly private: only visible to the reporter and admins.
    const visibleToAllStaff = isPrivateReportCategory(reportCategory)
      ? false
      : Boolean(reportData?.visibleToAllStaff);

    const targetLabel = String(reportData?.reportedPlayer || reportData?.targetName || '').trim();
    const reporterName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email;
    const nowIso = new Date().toISOString();

    const newReport = {
      id,
      reportCategory,
      reportedPlayer: targetLabel,
      reportedStaffEmail: reportCategory === 'staff' ? (reportData?.reportedStaffEmail || null) : null,
      reportedStaffUsername: reportCategory === 'staff' ? (reportData?.reportedStaffUsername || null) : null,
      reportedStaffRole: reportCategory === 'staff' ? (reportData?.reportedStaffRole || null) : null,
      affectedArea: String(reportData?.affectedArea || '').trim(),
      stepsToReproduce: reportCategory === 'bug' ? String(reportData?.stepsToReproduce || '').trim() : '',
      type: reportData?.type || REPORT_CATEGORIES[reportCategory].types[0],
      description: String(reportData?.description || '').trim(),
      evidenceLink: String(reportData?.evidenceLink || '').trim(),
      evidencePhotos: Array.isArray(reportData?.evidencePhotos)
        ? reportData.evidencePhotos.filter((u) => typeof u === 'string' && u.trim())
        : [],
      severity: reportData?.severity || 'Medium',
      visibleToAllStaff,
      isConfidential: !visibleToAllStaff,
      status: 'Pending',
      reporterEmail: currentUser.email,
      reporterName,
      reporterRole: currentUser.customRole || currentUser.siteRole || 'Staff',
      timestamp: nowIso,
      comments: [],
    };
    const cleanReport = JSON.parse(JSON.stringify(newReport));
    update(ref(db, 'reports'), { [id]: cleanReport }).catch(err => console.error('Failed to save report in Firebase:', err));
    setReportsLocal(prev => [newReport, ...(prev || []).filter(r => r.id !== id)]);

    const categoryLabel = REPORT_CATEGORIES[reportCategory]?.shortLabel || 'Report';
    (users || []).filter(isUserAdmin).forEach(admin => {
      if (admin.email && admin.email.toLowerCase().trim() !== currentUser.email.toLowerCase().trim()) {
        sendNotificationToUser(
          admin.email,
          `New ${categoryLabel} Report (${newReport.severity})`,
          `${reporterName} submitted a ${categoryLabel.toLowerCase()} report: ${targetLabel || newReport.type}.`,
          newReport.severity === 'Critical' || newReport.severity === 'High' ? 'danger' : 'info',
          'general'
        );
      }
    });

    logAction('report_submitted', `Submitted ${categoryLabel} report: ${targetLabel || newReport.type}`, {
      reportId: id,
      reportCategory,
      severity: newReport.severity,
      visibleToAllStaff,
    });
    return id;
  };

  const updateReportStatus = (reportId, status, resolutionNote = '') => {
    if (!isUserAdmin(currentUser)) return false;
    const db = getDatabase(firebaseApp);
    const target = (reports || []).find(r => r.id === reportId || r._firebaseKey === reportId);
    const fbKey = target?._firebaseKey || reportId;
    const nowIso = new Date().toISOString();
    const reviewerName = `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || currentUser?.robloxUsername || 'Admin';
    const trimmedNote = typeof resolutionNote === 'string' ? resolutionNote.trim() : '';

    const updates = {
      status,
      updatedAt: nowIso,
      reviewedByEmail: currentUser?.email || null,
      reviewedByName: reviewerName,
      reviewedAt: nowIso,
      ...(trimmedNote ? { resolutionNote: trimmedNote } : {}),
    };
    update(ref(db, `reports/${fbKey}`), updates).catch(err => console.error('Failed to update report status in Firebase:', err));
    setReportsLocal(prev => (prev || []).map(r =>
      (r.id === reportId || r._firebaseKey === reportId || r._firebaseKey === fbKey) ? { ...r, ...updates } : r
    ));

    if (target?.reporterEmail && target.reporterEmail.toLowerCase().trim() !== (currentUser?.email || '').toLowerCase().trim()) {
      sendNotificationToUser(
        target.reporterEmail,
        `Report ${status}`,
        trimmedNote
          ? `Your report (${target.reportedPlayer || target.type}) is now ${status}: ${trimmedNote}`
          : `Your report (${target.reportedPlayer || target.type}) has been marked as ${status}.`,
        status === 'Actioned' ? 'success' : status === 'Dismissed' ? 'warning' : 'info',
        'general'
      );
    }

    logAction('report_status_updated', `Report ${reportId} status set to ${status}`, { reportId, status });
    return true;
  };

  const addReportComment = (reportId, commentText) => {
    if (!commentText?.trim() || !currentUser) return false;
    const db = getDatabase(firebaseApp);
    const target = (reports || []).find(r => r.id === reportId || r._firebaseKey === reportId);
    if (!target || !canUserViewReport(target, currentUser)) return false;
    const fbKey = target._firebaseKey || reportId;
    const authorName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email;
    const nowIso = new Date().toISOString();
    const newComment = {
      id: makeId('comm'),
      authorEmail: currentUser.email,
      authorName,
      text: commentText.trim(),
      timestamp: nowIso,
      isAdmin: isUserAdmin(currentUser),
    };
    const currentComments = Array.isArray(target.comments)
      ? target.comments
      : (target.comments && typeof target.comments === 'object' ? Object.values(target.comments) : []);
    const nextComments = [...currentComments, newComment];
    update(ref(db, `reports/${fbKey}`), { comments: nextComments, updatedAt: nowIso }).catch(err => console.error('Failed to add report comment in Firebase:', err));
    setReportsLocal(prev => (prev || []).map(rep => {
      if (rep.id !== reportId && rep._firebaseKey !== reportId && rep._firebaseKey !== fbKey) return rep;
      return { ...rep, comments: nextComments, updatedAt: nowIso };
    }));

    const myEmail = (currentUser.email || '').toLowerCase().trim();
    const reporterEmail = (target.reporterEmail || '').toLowerCase().trim();
    if (reporterEmail && reporterEmail !== myEmail) {
      sendNotificationToUser(
        target.reporterEmail,
        `New Reply on Your Report`,
        `${authorName} commented on your report (${target.reportedPlayer || target.type}).`,
        'info',
        'general'
      );
    }
    return true;
  };

  const deleteReport = (reportId) => {
    if (!isUserAdmin(currentUser)) return false;
    const target = (reports || []).find(r => r.id === reportId || r._firebaseKey === reportId);
    const fbKey = target?._firebaseKey || reportId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `reports/${fbKey}`)).catch(err => console.error('Failed to delete report in Firebase:', err));
    setReportsLocal(prev => (prev || []).filter(r => r.id !== reportId && r._firebaseKey !== reportId && r._firebaseKey !== fbKey));
    logAction('report_deleted', `Deleted report ${reportId}`, { reportId });
    return true;
  };

  const sendNotificationToUser = (targetEmail, title, message, type = 'info', soundType = null) => {
    if (!targetEmail) return;
    const id = makeId('notif');
    const isPoints = type === 'points' || 
                     soundType === 'points' || 
                     (title && title.toLowerCase().includes('point')) || 
                     (message && message.toLowerCase().includes('point'));
    const effectiveSoundType = isPoints ? 'points' : (soundType || 'general');

    const newNotif = { 
      id, 
      title, 
      message, 
      type, 
      soundType: effectiveSoundType, 
      timestamp: Date.now() 
    };
    const db = getDatabase(firebaseApp);
    const safeEmail = escapeEmail(targetEmail);
    update(ref(db, `userNotifications/${safeEmail}`), { [id]: newNotif }).catch(err => console.error(err));
    const isTargetCurrentUser = currentUser?.email && currentUser.email.toLowerCase().trim() === targetEmail.toLowerCase().trim();
    if (isTargetCurrentUser) {
      const contentKey = `${title || ''}__${message || ''}`.trim();
      if (!isNotificationPopped(id) && !isNotificationPopped(contentKey) && !getDeletedNotificationIds().has(id)) {
        markNotificationAsPopped(id);
        markNotificationAsPopped(contentKey);
        setNotifications(prev => [...prev, newNotif]);
        setTimeout(() => removeNotification(id), 5000);
        if (!isDnd) {
          playNotificationSound(effectiveSoundType);
        }
      }
    }
  };

  const markFlightAttendance = (flightId, email, status) => {
    const safeEmail = escapeEmail(email);
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      const currentRecord = f.attendanceRecord || {};
      const newRecord = { ...currentRecord, [safeEmail]: status };
      return { ...f, attendanceRecord: newRecord };
    }));
    logAction('flight_attendance_marked', `Marked ${email} as ${status} on flight ${flightId}`, { flightId, email, status });
  };

  const toggleConsequenceBoardTick = (flightId, staffEmail, tierKey) => {
    if (!flightId || !staffEmail || !tierKey) return;
    const safeEmail = staffEmail.toLowerCase().trim().replace(/\./g, ',');
    const targetFlight = (flights || []).find(f => f && (f.id === flightId || f._firebaseKey === flightId));
    if (!targetFlight) return;

    const currentBoard = targetFlight.consequenceBoard || {};
    const rawSafe = staffEmail.replace(/\./g, ',');
    const currentStaffEntry = currentBoard[safeEmail] || currentBoard[rawSafe] || currentBoard[staffEmail] || {};
    const nextChecked = !Boolean(currentStaffEntry[tierKey]);
    const nowIso = new Date().toISOString();

    const patch = {
      [tierKey]: nextChecked,
      [`${tierKey}UpdatedBy`]: currentUser?.email || 'Admin',
      [`${tierKey}UpdatedAt`]: nowIso
    };
    const mergedEntry = { ...currentStaffEntry, ...patch };

    const fbKey = targetFlight._firebaseKey || targetFlight.id || flightId;
    const db = getDatabase(firebaseApp);
    update(ref(db, `flights/${fbKey}/consequenceBoard/${safeEmail}`), patch)
      .catch(err => console.error('Failed to sync consequence board tick to Firebase:', err));

    setFlights(prev => (prev || []).map(f => {
      if (!f || (f.id !== flightId && f._firebaseKey !== fbKey)) return f;
      return {
        ...f,
        consequenceBoard: {
          ...(f.consequenceBoard || {}),
          [safeEmail]: mergedEntry
        }
      };
    }));
  };

  const submitFlightRegister = (flightId, customAttendanceRecord = null) => {
    const nowIso = new Date().toISOString();
    let targetFlight = null;

    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      const currentRecord = customAttendanceRecord || f.attendanceRecord || {};
      targetFlight = {
        ...f,
        attendanceRecord: currentRecord,
        registerSubmitted: true,
        registerSubmittedAt: nowIso,
        registerSubmittedBy: currentUser?.email || 'Admin'
      };
      return targetFlight;
    }));

    if (!targetFlight) {
      targetFlight = flights.find(f => f.id === flightId);
      if (targetFlight) {
        targetFlight = {
          ...targetFlight,
          attendanceRecord: customAttendanceRecord || targetFlight.attendanceRecord || {},
          registerSubmitted: true,
          registerSubmittedAt: nowIso,
          registerSubmittedBy: currentUser?.email || 'Admin'
        };
      }
    }

    if (!targetFlight) return false;

    const record = customAttendanceRecord || targetFlight.attendanceRecord || {};

    setUsers(prev => prev.map(u => {
      const safeEmail = escapeEmail(u.email);
      const mark = record[safeEmail];
      if (!mark || mark === 'Pending') return u;

      const attendedFlights = Array.isArray(u.attendedFlights) ? [...u.attendedFlights] : [];
      const existingEntryIndex = attendedFlights.findIndex(a => a.flightId === targetFlight.id);
      const wasAlreadyCredited = existingEntryIndex >= 0 && (attendedFlights[existingEntryIndex].status === 'Present' || attendedFlights[existingEntryIndex].status === 'Late');

      const entry = {
        flightId: targetFlight.id,
        flightCode: targetFlight.flightCode,
        date: targetFlight.date,
        time: targetFlight.time || '',
        location: targetFlight.location,
        status: mark,
        submittedAt: nowIso
      };

      if (existingEntryIndex >= 0) {
        attendedFlights[existingEntryIndex] = entry;
      } else {
        attendedFlights.unshift(entry);
      }

      let updatedQuota = Number(u.quotaFlights || 0);
      let updatedCompleted = Number(u.completedFlightsCount || 0);

      if (mark === 'Present' || mark === 'Late') {
        if (!wasAlreadyCredited) {
          updatedQuota += 1;
          updatedCompleted += 1;
          sendNotificationToUser(
            u.email, 
            `Flight Verified: ${mark}`, 
            `You were marked ${mark} on flight ${targetFlight.flightCode}. Flight quota & log credited!`, 
            mark === 'Present' ? 'success' : 'warning'
          );
        }
      } else if (mark === 'Absent') {
        sendNotificationToUser(u.email, 'Flight Attendance: Absent', `You were marked Absent on flight ${targetFlight.flightCode}.`, 'danger');
      }

      return {
        ...u,
        quotaFlights: updatedQuota,
        completedFlightsCount: updatedCompleted,
        attendedFlights
      };
    }));

    logAction('flight_register_submitted', `Submitted attendance register for flight ${targetFlight.flightCode}`, { flightId });
    return true;
  };

  const reopenFlightRegister = (flightId) => {
    setFlights(prev => prev.map(f => {
      if (f.id !== flightId) return f;
      return { ...f, registerSubmitted: false };
    }));
    logAction('flight_register_reopened', `Reopened attendance register for flight ${flightId}`);
  };

  const resetAllFlightQuotas = () => {
    const nowIso = new Date().toISOString();
    const newConfig = {
      lastResetDate: nowIso,
      resetBy: currentUser?.email || 'admin',
      resetByName: currentUser ? `${currentUser.firstName} ${currentUser.lastName || ''}`.trim() : 'Admin'
    };
    setQuotaConfig(newConfig);

    setUsers(prev => prev.map(u => ({
      ...u,
      quotaFlights: 0,
      lastQuotaReset: nowIso
    })));

    const db = getDatabase(firebaseApp);
    update(ref(db, 'quotaConfig'), newConfig).catch(err => console.error('Failed to sync quotaConfig to Firebase:', err));

    logAction('flight_quotas_reset', `Reset all staff flight quota progress to 0`, { resetBy: currentUser?.email });
    return true;
  };

  const resetStaffQuota = (email) => {
    const normalizedTarget = email?.toLowerCase().trim();
    const nowIso = new Date().toISOString();
    const resetDate = quotaConfig?.lastResetDate || nowIso;

    setUsers(prev => (prev || []).map(u => {
      if (u.email?.toLowerCase().trim() !== normalizedTarget) return u;
      return {
        ...u,
        quotaFlights: 0,
        lastQuotaReset: resetDate
      };
    }));

    const db = getDatabase(firebaseApp);
    const safeEmail = normalizedTarget.replace(/\./g, ',');
    update(ref(db, `userQuotas/${safeEmail}`), {
      quotaFlights: 0,
      lastQuotaReset: resetDate,
      updatedAt: nowIso
    }).catch(() => {});

    logAction('staff_quota_reset', `Reset flight quota for ${email} to 0`, { email });
  };

  const adjustStaffQuota = (email, delta, currentCount) => {
    const normalizedTarget = email?.toLowerCase().trim();
    const nowIso = new Date().toISOString();
    const resetDate = quotaConfig?.lastResetDate || nowIso;

    let computedNewQuota = 0;
    setUsers(prev => (prev || []).map(u => {
      if (u.email?.toLowerCase().trim() !== normalizedTarget) return u;
      const base = currentCount !== undefined ? Number(currentCount) : Number(u.quotaFlights !== undefined ? u.quotaFlights : 0);
      computedNewQuota = Math.max(0, base + delta);
      return {
        ...u,
        quotaFlights: computedNewQuota,
        lastQuotaReset: resetDate
      };
    }));

    const db = getDatabase(firebaseApp);
    const safeEmail = normalizedTarget.replace(/\./g, ',');
    update(ref(db, `userQuotas/${safeEmail}`), {
      quotaFlights: computedNewQuota,
      lastQuotaReset: resetDate,
      updatedAt: nowIso
    }).catch(() => {});

    logAction('staff_quota_adjusted', `Adjusted flight quota for ${email} by ${delta > 0 ? `+${delta}` : delta} (New: ${computedNewQuota})`, { email, delta, computedNewQuota });
  };

  const addInfraction = (infData) => {
    const staffEmail = infData.staffEmail?.trim();
    const mainMessage = infData.mainMessage?.trim();
    if (!staffEmail || !mainMessage) return false;

    const normalizedTarget = staffEmail.toLowerCase();
    const staffUser = users.find(u => u?.email?.toLowerCase().trim() === normalizedTarget);
    
    if (!canTakeAction(currentUser, staffUser)) {
      return false; 
    }

    const type = infData.type || 'C1 Warning';
    const isDetention = type.startsWith('C4');
    const isBehavioralCourse = type.startsWith('C6') || type.toLowerCase().includes('behavioral course');
    const isScheduledSanction = isDetention || isBehavioralCourse;
    const isSuspension = !infData.skipUserSuspension && (type.startsWith('C5') || type.toLowerCase().includes('suspension'));
    const detentionDate = infData.detentionDate || (isScheduledSanction ? new Date(Date.now() + 86400000).toISOString().split('T')[0] : null);

    let suspensionDurationHours = null;
    let suspensionDurationLabel = null;
    if (isSuspension) {
      if (Number(infData.suspensionDurationHours) > 0) {
        suspensionDurationHours = Number(infData.suspensionDurationHours);
      } else if (type.startsWith('C5B') || type.includes('7 Day')) {
        suspensionDurationHours = 168; // 7 days
      } else {
        suspensionDurationHours = 48; // 2 days (C5A default)
      }
      suspensionDurationLabel = infData.suspensionDurationLabel || (
        suspensionDurationHours === 168 ? '7 Days' : suspensionDurationHours === 48 ? '2 Days' : `${suspensionDurationHours} Hours`
      );
    }

    // Prevent duplicate C4 for the same user on the same date
    if (isDetention && detentionDate) {
      const duplicateC4 = (infractions || []).find(inf => 
        inf &&
        inf.staffEmail?.toLowerCase() === normalizedTarget &&
        (inf.type?.startsWith('C4') || inf.type?.toLowerCase().includes('detention')) &&
        (inf.detentionDate || '').trim() === detentionDate.trim()
      );
      if (duplicateC4) {
        alert('Unable to log (C4 Already Scheduled for this date for this user.)');
        return false;
      }
    }

    const nowIso = new Date().toISOString();
    const newInfraction = {
      id: makeId('inf'),
      staffEmail: staffUser?.email || staffEmail,
      staffName: staffUser ? `${staffUser.firstName} ${staffUser.lastName}` : staffEmail,
      type,
      mainMessage,
      confidentialMessage: infData.confidentialMessage?.trim() || '',
      detentionDate: detentionDate,
      detentionTime: infData.detentionTime || (
        isBehavioralCourse
          ? '17:15 - 18:00'
          : isDetention
            ? (type.includes('C4B') ? '17:15 - 17:55' : '17:15 - 17:35')
            : null
      ),
      detentionLocation: infData.detentionLocation || (isBehavioralCourse ? 'Behavioral Course' : isDetention ? 'Hall' : null),
      detentionStatus: isScheduledSanction ? 'Scheduled' : null, // 'Scheduled' | 'Passed' | 'Failed'
      courseUnlocked: isBehavioralCourse ? false : null,
      courseCompleted: isBehavioralCourse ? false : null,
      suspensionDurationHours,
      suspensionDurationLabel,
      isEscalation: !!infData.isEscalation,
      issuedByEmail: currentUser.email,
      issuedByName: `${currentUser.firstName} ${currentUser.lastName}`,
      timestamp: nowIso
    };
    
    const db = getDatabase(firebaseApp);
    const cleanInf = JSON.parse(JSON.stringify(newInfraction));
    update(ref(db, 'infractions'), { [newInfraction.id]: cleanInf }).catch(err => console.error('Failed to save infraction to Firebase:', err));
    setInfractionsLocal(prev => [newInfraction, ...(prev || []).filter(i => i.id !== newInfraction.id)]);
    
    if (isSuspension) {
      const suspendedUntil = new Date(Date.now() + suspensionDurationHours * 60 * 60 * 1000).toISOString();
      patchUserFields(normalizedTarget, {
        suspendedUntil,
        suspendedReason: mainMessage,
        suspensionAppeal: null,
        needsRehabilitation: false,
        lastInfractionDate: nowIso
      });
    } else if (!infData.skipUserSuspension) {
      patchUserFields(normalizedTarget, {
        lastInfractionDate: nowIso
      });
    }
    
    logAction('infraction_added', `Issued ${type} to ${staffEmail}`, { staffEmail, mainMessage, type });
    return true;
  };

  const passDetention = (infractionId) => {
    const nowIso = new Date().toISOString();
    const updates = { detentionStatus: 'Passed', completedAt: nowIso, updatedAt: nowIso };
    const db = getDatabase(firebaseApp);
    update(ref(db, `infractions/${infractionId}`), updates).catch(err => console.error('Failed to pass detention in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).map(inf => {
      if (inf.id !== infractionId && inf._firebaseKey !== infractionId) return inf;
      return { ...inf, ...updates };
    }));
    logAction('detention_passed', `Detention marked passed for ${infractionId}`, { infractionId });
  };

  const completeBehavioralCourse = (infractionId) => {
    if (!infractionId) return;
    const nowIso = new Date().toISOString();
    const updates = {
      detentionStatus: 'Passed',
      courseCompleted: true,
      courseCompletedAt: nowIso,
      completedAt: nowIso,
      updatedAt: nowIso
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `infractions/${infractionId}`), updates).catch(err => console.error('Failed to update C6 behavioral course completion in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).map(inf => {
      if (inf.id !== infractionId && inf._firebaseKey !== infractionId) return inf;
      return { ...inf, ...updates };
    }));
    logAction('behavioral_course_completed', `Completed C6 behavioral course ${infractionId}`, { infractionId });
  };

  const setBehavioralCourseAccess = (infractionId, allowed = true) => {
    if (!infractionId) return;
    const nowIso = new Date().toISOString();
    const updates = {
      courseUnlocked: Boolean(allowed),
      courseUnlockedAt: allowed ? nowIso : null,
      courseUnlockedBy: allowed ? (currentUser?.email || null) : null,
      updatedAt: nowIso
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `infractions/${infractionId}`), updates).catch(err => console.error('Failed to update C6 behavioral course access in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).map(inf => {
      if (inf.id !== infractionId && inf._firebaseKey !== infractionId) return inf;
      return { ...inf, ...updates };
    }));
    logAction('behavioral_course_access_updated', `${allowed ? 'Allowed' : 'Locked'} C6 behavioral course access for ${infractionId}`, { infractionId, allowed });
  };

  const failDetention = (infractionId) => {
    const target = infractions.find(i => i.id === infractionId);
    if (!target) return null;

    const isTargetC4A = target.type.includes('C4A') || target.type === 'C4A - Infraction + 20m Detention';
    let escalatedInfraction = null;
    const nowIso = new Date().toISOString();
    const db = getDatabase(firebaseApp);

    if (isTargetC4A) {
      // Escalate from C4A (+4 pts) to C4B (+4 pts) => total 8 points
      const nextDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
      escalatedInfraction = {
        id: makeId('inf'),
        staffEmail: target.staffEmail,
        staffName: target.staffName,
        type: 'C4B - 40m Detention',
        mainMessage: `Escalated from failed C4A detention. Original reason: ${target.mainMessage}`,
        confidentialMessage: `Escalated from detention #${target.id}`,
        detentionDate: nextDate,
        detentionTime: '17:15 - 17:55',
        detentionLocation: target.detentionLocation || 'Hall',
        detentionStatus: 'Scheduled',
        isEscalation: true,
        issuedByEmail: currentUser.email,
        issuedByName: `${currentUser.firstName} ${currentUser.lastName}`,
        timestamp: nowIso
      };

      const targetKey = target._firebaseKey || target.id;
      update(ref(db, 'infractions'), {
        [`${targetKey}/detentionStatus`]: 'Failed',
        [`${targetKey}/failedAt`]: nowIso,
        [escalatedInfraction.id]: JSON.parse(JSON.stringify(escalatedInfraction))
      }).catch(err => console.error('Failed to escalate detention in Firebase:', err));

      // Atomically update target as Failed and prepend escalated infraction
      setInfractionsLocal(prev => {
        const updated = (prev || []).map(inf => {
          if (inf.id !== infractionId) return inf;
          return { ...inf, detentionStatus: 'Failed', failedAt: nowIso };
        });
        return [escalatedInfraction, ...updated];
      });

      patchUserFields(target.staffEmail, {
        lastInfractionDate: nowIso
      });
      logAction('detention_escalated', `Detention escalated to C4B for ${target.staffEmail}`, { targetId: infractionId });

      return {
        escalatedType: 'C4B - 40m Detention',
        staffEmail: target.staffEmail,
        staffName: target.staffName,
        pointsAdded: 4
      };
    } else {
      // Escalate from C4B (+4 pts) to C5A 2-Day Suspension (+5 pts) => total 13 points
      const suspendedUntil = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const escalationReason = `2-Day Suspension: Escalated from failed C4B detention. Original reason: ${target.mainMessage}`;
      escalatedInfraction = {
        id: makeId('inf'),
        staffEmail: target.staffEmail,
        staffName: target.staffName,
        type: 'C5A - 2 Day Suspension',
        mainMessage: escalationReason,
        confidentialMessage: `Expires ${new Date(suspendedUntil).toLocaleString()}`,
        detentionStatus: null,
        suspensionDurationHours: 48,
        suspensionDurationLabel: '2 Days',
        isEscalation: true,
        issuedByEmail: currentUser.email,
        issuedByName: `${currentUser.firstName} ${currentUser.lastName}`,
        timestamp: nowIso
      };

      const targetKey = target._firebaseKey || target.id;
      update(ref(db, 'infractions'), {
        [`${targetKey}/detentionStatus`]: 'Failed',
        [`${targetKey}/failedAt`]: nowIso,
        [escalatedInfraction.id]: JSON.parse(JSON.stringify(escalatedInfraction))
      }).catch(err => console.error('Failed to escalate detention in Firebase:', err));

      // Atomically update target as Failed and prepend escalated suspension
      setInfractionsLocal(prev => {
        const updated = (prev || []).map(inf => {
          if (inf.id !== infractionId) return inf;
          return { ...inf, detentionStatus: 'Failed', failedAt: nowIso };
        });
        return [escalatedInfraction, ...updated];
      });

      // Apply 48-hour suspension to user
      patchUserFields(target.staffEmail, {
        suspendedUntil,
        suspendedReason: escalationReason,
        suspensionAppeal: null,
        needsRehabilitation: false,
        lastInfractionDate: nowIso
      });
      logAction('detention_escalated', `Detention escalated to 2-day C5A Suspension for ${target.staffEmail}`, { targetId: infractionId });

      return {
        escalatedType: 'C5A - 2 Day Suspension',
        staffEmail: target.staffEmail,
        staffName: target.staffName,
        pointsAdded: 5
      };
    }
  };

  const rescheduleDetention = (infractionId, newDate, newTime, newLocation) => {
    const nowIso = new Date().toISOString();
    const target = (infractions || []).find(i => i.id === infractionId || i._firebaseKey === infractionId);
    const updates = {
      detentionDate: newDate || target?.detentionDate || null,
      detentionTime: newTime || target?.detentionTime || null,
      detentionLocation: newLocation || target?.detentionLocation || null,
      rescheduledAt: nowIso,
      updatedAt: nowIso
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `infractions/${infractionId}`), updates).catch(err => console.error('Failed to reschedule detention in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).map(inf => {
      if (inf.id !== infractionId && inf._firebaseKey !== infractionId) return inf;
      return { ...inf, ...updates };
    }));
    logAction('detention_rescheduled', `Rescheduled detention for ${infractionId}`, { infractionId, newDate, newTime, newLocation });
  };

  const updateInfraction = (infId, updates) => {
    const db = getDatabase(firebaseApp);
    const cleanUpdates = { ...updates, updatedAt: new Date().toISOString() };
    update(ref(db, `infractions/${infId}`), cleanUpdates).catch(err => console.error('Failed to update infraction in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).map(inf => {
      if (inf.id !== infId && inf._firebaseKey !== infId) return inf;
      return {
        ...inf,
        ...cleanUpdates
      };
    }));
    logAction('infraction_updated', `Updated consequence ${infId}`, { infId, updates });
  };

  const deleteInfraction = (infId) => {
    if (getRankWeight(currentUser) < 80) return; 

    const db = getDatabase(firebaseApp);
    remove(ref(db, `infractions/${infId}`)).catch(err => console.error('Failed to delete infraction in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).filter(i => i.id !== infId && i._firebaseKey !== infId));
    logAction('infraction_deleted', `Removed infraction ${infId}`, { infId });
  };

  const deleteInformalSanction = (sancId) => {
    if (getRankWeight(currentUser) < 80) return; 

    const sanction = (informalSanctions || []).find(s => s.id === sancId || s._firebaseKey === sancId);
    if (!sanction) return;

    const db = getDatabase(firebaseApp);
    remove(ref(db, `informalSanctions/${sancId}`)).catch(err => console.error('Failed to delete informal sanction in Firebase:', err));
    setInformalSanctionsLocal(prev => (prev || []).filter(s => s.id !== sancId && s._firebaseKey !== sancId));

    logAction('informal_sanction_deleted', `Removed informal sanction ${sancId}`, { sancId });
  };

  const appealInfraction = (infId, appealText) => {
    const cleanText = (appealText || '').trim();
    if (!cleanText || !infId) return false;
    const db = getDatabase(firebaseApp);
    const nowIso = new Date().toISOString();
    const appealObj = {
      text: cleanText,
      date: nowIso,
      status: 'Pending',
      statusUpdatedAt: nowIso,
      replies: []
    };
    const targetInf = (infractions || []).find(i => i && (i.id === infId || i._firebaseKey === infId));
    const targetKey = targetInf?._firebaseKey || infId;
    update(ref(db, `infractions/${targetKey}`), { appeal: appealObj, updatedAt: nowIso }).catch(err => console.error('Failed to save appeal in Firebase:', err));
    setInfractionsLocal(prev => (prev || []).map(inf => {
      if (inf.id !== infId && inf._firebaseKey !== infId) return inf;
      return {
        ...inf,
        appeal: appealObj
      };
    }));
    const staffLabel = currentUser ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email : 'Staff';
    (users || [])
      .filter(u => u && u.approved && (u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner') && u.email?.toLowerCase().trim() !== currentUser?.email?.toLowerCase().trim())
      .forEach(admin => {
        sendNotificationToUser(
          admin.email,
          `New Staff Appeal from ${staffLabel}`,
          `${staffLabel} appealed ${targetInf?.type || 'a consequence'}.`,
          'info',
          'general'
        );
      });
    logAction('infraction_appealed', `Appealed infraction ${infId}`, { infId });
    return true;
  };

  const normalizeAppealReplies = (rawReplies) => {
    if (!rawReplies) return [];
    if (Array.isArray(rawReplies)) return rawReplies.filter(Boolean);
    if (typeof rawReplies === 'object') return Object.values(rawReplies).filter(Boolean);
    return [];
  };

  const updateAppealStatus = ({ infId = null, staffEmail = null, status }) => {
    const nextStatus = normalizeAppealStatus(status);
    const nowIso = new Date().toISOString();
    const adminName = currentUser ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email : 'Administrator';
    const db = getDatabase(firebaseApp);

    const targetInf = infId
      ? (infractions || []).find(i => i && (i.id === infId || i._firebaseKey === infId))
      : null;

    let recipientEmail = staffEmail || targetInf?.staffEmail || null;

    if (targetInf && targetInf.appeal) {
      const targetKey = targetInf._firebaseKey || targetInf.id;
      const updatedAppeal = {
        ...targetInf.appeal,
        replies: normalizeAppealReplies(targetInf.appeal.replies),
        status: nextStatus,
        statusUpdatedAt: nowIso,
        statusUpdatedBy: currentUser?.email || '',
        statusUpdatedByName: adminName
      };
      update(ref(db, `infractions/${targetKey}`), {
        appeal: JSON.parse(JSON.stringify(updatedAppeal)),
        updatedAt: nowIso
      }).catch(err => console.error('Failed to update appeal status in Firebase:', err));

      setInfractionsLocal(prev => (prev || []).map(inf => {
        if (inf.id !== targetKey && inf._firebaseKey !== targetKey) return inf;
        return { ...inf, appeal: updatedAppeal, updatedAt: nowIso };
      }));
    }

    if (recipientEmail) {
      const normEmail = recipientEmail.toLowerCase().trim();
      const targetUser = (users || []).find(u => u && u.email?.toLowerCase().trim() === normEmail);
      const isSuspensionInf = targetInf && (targetInf.type?.startsWith('C5') || targetInf.type?.toLowerCase().includes('suspension'));
      if (targetUser?.suspensionAppeal && (!targetInf || isSuspensionInf)) {
        const updatedSuspensionAppeal = {
          ...targetUser.suspensionAppeal,
          replies: normalizeAppealReplies(targetUser.suspensionAppeal.replies),
          status: nextStatus,
          statusUpdatedAt: nowIso,
          statusUpdatedBy: currentUser?.email || '',
          statusUpdatedByName: adminName
        };
        patchUserFields(normEmail, { suspensionAppeal: updatedSuspensionAppeal });
      }

      if (normEmail !== currentUser?.email?.toLowerCase().trim()) {
        sendNotificationToUser(
          recipientEmail,
          `Appeal Status Updated: ${nextStatus}`,
          `Your consequence appeal status was marked as ${nextStatus} by ${adminName}.`,
          nextStatus === 'Declined' ? 'danger' : nextStatus === 'Escalated' ? 'warning' : 'info',
          'general'
        );
      }
    }

    logAction('appeal_status_updated', `Marked appeal status as ${nextStatus}`, { infId, staffEmail: recipientEmail, status: nextStatus });
    return true;
  };

  const replyToInfractionAppeal = ({ infId = null, staffEmail = null, replyText, status = null }) => {
    const cleanReply = (replyText || '').trim();
    if (!cleanReply) return false;

    const nowIso = new Date().toISOString();
    const adminName = currentUser ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email : 'Administrator';
    const replyEntry = {
      id: makeId('aprep'),
      text: cleanReply,
      authorEmail: currentUser?.email || '',
      authorName: adminName,
      authorRole: currentUser?.customRole || currentUser?.siteRole || 'Admin',
      isAdmin: Boolean(currentUser?.isAdmin || currentUser?.siteRole === 'Moderator'),
      timestamp: nowIso
    };

    const db = getDatabase(firebaseApp);
    const targetInf = infId
      ? (infractions || []).find(i => i && (i.id === infId || i._firebaseKey === infId))
      : null;

    const recipientEmail = staffEmail || targetInf?.staffEmail || null;
    const nextStatus = status ? normalizeAppealStatus(status) : null;

    if (targetInf && targetInf.appeal) {
      const targetKey = targetInf._firebaseKey || targetInf.id;
      const existingReplies = normalizeAppealReplies(targetInf.appeal.replies);
      const updatedAppeal = {
        ...targetInf.appeal,
        status: nextStatus || normalizeAppealStatus(targetInf.appeal.status),
        ...(nextStatus ? {
          statusUpdatedAt: nowIso,
          statusUpdatedBy: currentUser?.email || '',
          statusUpdatedByName: adminName
        } : {}),
        replies: [...existingReplies, replyEntry],
        adminReply: cleanReply,
        adminReplyAt: nowIso,
        adminReplyBy: currentUser?.email || '',
        adminReplyByName: adminName
      };

      update(ref(db, `infractions/${targetKey}`), {
        appeal: JSON.parse(JSON.stringify(updatedAppeal)),
        updatedAt: nowIso
      }).catch(err => console.error('Failed to save appeal reply in Firebase:', err));

      setInfractionsLocal(prev => (prev || []).map(inf => {
        if (inf.id !== targetKey && inf._firebaseKey !== targetKey) return inf;
        return { ...inf, appeal: updatedAppeal, updatedAt: nowIso };
      }));
    }

    if (recipientEmail) {
      const normEmail = recipientEmail.toLowerCase().trim();
      const targetUser = (users || []).find(u => u && u.email?.toLowerCase().trim() === normEmail);
      const isSuspensionInf = targetInf && (targetInf.type?.startsWith('C5') || targetInf.type?.toLowerCase().includes('suspension'));
      if (targetUser?.suspensionAppeal && (!targetInf || isSuspensionInf)) {
        const existingReplies = normalizeAppealReplies(targetUser.suspensionAppeal.replies);
        const updatedSuspensionAppeal = {
          ...targetUser.suspensionAppeal,
          status: nextStatus || normalizeAppealStatus(targetUser.suspensionAppeal.status),
          ...(nextStatus ? {
            statusUpdatedAt: nowIso,
            statusUpdatedBy: currentUser?.email || '',
            statusUpdatedByName: adminName
          } : {}),
          replies: [...existingReplies, replyEntry],
          adminReply: cleanReply,
          adminReplyAt: nowIso,
          adminReplyBy: currentUser?.email || '',
          adminReplyByName: adminName
        };
        patchUserFields(normEmail, { suspensionAppeal: updatedSuspensionAppeal });
      }

      if (normEmail !== currentUser?.email?.toLowerCase().trim()) {
        sendNotificationToUser(
          recipientEmail,
          'Admin Replied to Your Appeal',
          `${adminName}: ${cleanReply.length > 70 ? cleanReply.substring(0, 70) + '...' : cleanReply}`,
          'info',
          'general'
        );
      }
    }

    logAction('appeal_replied', `Replied to appeal ${infId || recipientEmail}`, { infId, staffEmail: recipientEmail });
    return true;
  };

  const addChatMessage = async (channel, text, replyTo = null, attachmentUrl = null) => {
    const newMessage = {
      id: 'msg-' + Date.now() + Math.random().toString(36).substring(2, 6),
      channel,
      text,
      attachmentUrl,
      senderEmail: currentUser.email,
      senderName: `${currentUser.firstName} ${currentUser.lastName}`,
      senderRole: currentUser.customRole || (currentUser.isAdmin ? 'Admin' : 'Staff'),
      senderPfp: currentUser.profilePicture && !currentUser.profilePicture.startsWith('data:') ? currentUser.profilePicture : '',
      timestamp: new Date().toISOString(),
      replyTo,
      reactions: []
    };

    try {
      const messagesRef = ref(db, 'chatMessages');
      const newMessageRef = push(messagesRef);
      await set(newMessageRef, newMessage);

    } catch (error) {
      console.error("Error saving message to Firebase:", error);
    }
  };

  const deleteChatMessage = async (msgId) => {
    const targetMsg = (chatMessages || []).find(m => m.id === msgId);
    setChatMessagesLocal(prev => (prev || []).filter(m => m.id !== msgId));

    try {
      let firebaseKey = targetMsg?._firebaseKey;
      if (!firebaseKey) {
        const matchQuery = query(ref(db, 'chatMessages'), orderByChild('id'), equalTo(msgId));
        const snapshot = await get(matchQuery);
        if (snapshot.exists()) {
          firebaseKey = Object.keys(snapshot.val())[0];
        }
      }
      if (firebaseKey) {
        await remove(ref(db, `chatMessages/${firebaseKey}`));
      }
      if (targetMsg?.attachmentUrl && targetMsg.attachmentUrl.includes('firebasestorage')) {
        deleteObject(storageRef(storage, targetMsg.attachmentUrl)).catch(() => {});
      }
    } catch (error) {
      console.error("Error deleting message from Firebase:", error);
    }
  };

  const addMessageReaction = async (msgId, emoji) => {
    const targetMsg = (chatMessages || []).find(m => m.id === msgId);
    setChatMessagesLocal(prev => (prev || []).map(m => {
      if (m.id !== msgId) return m;
      const currentReactions = m.reactions || [];
      const userEmail = currentUser.email;
      
      const existingReactionIndex = currentReactions.findIndex(r => r.emoji === emoji);
      let newReactions = [...currentReactions];
      
      if (existingReactionIndex >= 0) {
        const reaction = newReactions[existingReactionIndex];
        if (reaction.users.includes(userEmail)) {
          const updatedUsers = reaction.users.filter(u => u !== userEmail);
          if (updatedUsers.length === 0) {
            newReactions.splice(existingReactionIndex, 1);
          } else {
            newReactions[existingReactionIndex] = { ...reaction, users: updatedUsers, count: updatedUsers.length };
          }
        } else {
          const updatedUsers = [...reaction.users, userEmail];
          newReactions[existingReactionIndex] = { ...reaction, users: updatedUsers, count: updatedUsers.length };
        }
      } else {
        newReactions.push({ emoji, count: 1, users: [userEmail] });
      }
      return { ...m, reactions: newReactions };
    }));

    try {
      let firebaseKey = targetMsg?._firebaseKey;
      if (!firebaseKey) {
        const matchQuery = query(ref(db, 'chatMessages'), orderByChild('id'), equalTo(msgId));
        const snapshot = await get(matchQuery);
        if (snapshot.exists()) {
          firebaseKey = Object.keys(snapshot.val())[0];
        }
      }

      if (firebaseKey) {
        const reactionRef = ref(db, `chatMessages/${firebaseKey}/reactions`);
        await runTransaction(reactionRef, (currentReactions) => {
          const reactions = currentReactions || [];
          const userEmail = currentUser.email;
          const existingIndex = reactions.findIndex(r => r.emoji === emoji);
          let updatedReactions = [...reactions];

          if (existingIndex >= 0) {
            const reaction = updatedReactions[existingIndex];
            if (reaction.users && reaction.users.includes(userEmail)) {
              const updatedUsers = reaction.users.filter(u => u !== userEmail);
              if (updatedUsers.length === 0) {
                updatedReactions.splice(existingIndex, 1);
              } else {
                updatedReactions[existingIndex] = { ...reaction, users: updatedUsers, count: updatedUsers.length };
              }
            } else {
              const updatedUsers = [...(reaction.users || []), userEmail];
              updatedReactions[existingIndex] = { ...reaction, users: updatedUsers, count: updatedUsers.length };
            }
          } else {
            updatedReactions.push({ emoji, count: 1, users: [userEmail] });
          }
          return updatedReactions;
        });
      }
    } catch (error) {
      console.error("Error updating reaction in Firebase:", error);
    }
  };

  const togglePinChatMessage = async (msgId, pinned) => {
    const targetMsg = (chatMessages || []).find(m => m.id === msgId);
    const nextPinned = pinned !== undefined ? Boolean(pinned) : !Boolean(targetMsg?.pinned);
    setChatMessagesLocal(prev => (prev || []).map(m => (m.id === msgId ? { ...m, pinned: nextPinned } : m)));

    try {
      let firebaseKey = targetMsg?._firebaseKey;
      if (!firebaseKey) {
        const matchQuery = query(ref(db, 'chatMessages'), orderByChild('id'), equalTo(msgId));
        const snapshot = await get(matchQuery);
        if (snapshot.exists()) {
          firebaseKey = Object.keys(snapshot.val())[0];
        }
      }
      if (firebaseKey) {
        await update(ref(db, `chatMessages/${firebaseKey}`), {
          pinned: nextPinned,
          pinnedBy: nextPinned ? (currentUser?.email || '') : null,
          pinnedAt: nextPinned ? Date.now() : null
        });
      }
    } catch (error) {
      console.error("Error pinning message in Firebase:", error);
    }
  };

  const addAnnouncement = (annData) => {
    const newAnn = {
      id: makeId('ann'),
      type: annData.type,
      title: annData.title || '',
      subtitle: annData.subtitle || '',
      message: annData.message,
      targetAudience: annData.targetAudience || 'All',
      countdownDate: annData.countdownDate || null,
      linkUrl: annData.linkUrl || '',
      pinned: Boolean(annData.pinned),
      acknowledgedBy: {},
      authorEmail: currentUser.email,
      authorName: `${currentUser.firstName} ${currentUser.lastName}`,
      timestamp: new Date().toISOString()
    };
    const db = getDatabase(firebaseApp);
    const cleanAnn = JSON.parse(JSON.stringify(newAnn));
    update(ref(db, 'announcements'), { [newAnn.id]: cleanAnn }).catch(err => console.error('Failed to save announcement to Firebase:', err));
    setAnnouncements(prev => [newAnn, ...(prev || []).filter(a => a.id !== newAnn.id)]);
    broadcastNotification(
      `New Announcement: ${newAnn.title || newAnn.type}`,
      newAnn.message.length > 60 ? newAnn.message.substring(0, 60) + '...' : newAnn.message,
      'announcement',
      'general'
    );
  };

  const editAnnouncement = (annId, updatedData) => {
    const target = (announcements || []).find(a => a.id === annId || a._firebaseKey === annId);
    const fbKey = target?._firebaseKey || annId;
    const cleanUpdates = JSON.parse(JSON.stringify({
      ...updatedData,
      pinned: Boolean(updatedData.pinned),
      updatedAt: Date.now()
    }));
    const db = getDatabase(firebaseApp);
    update(ref(db, `announcements/${fbKey}`), cleanUpdates).catch(err => console.error('Failed to update announcement in Firebase:', err));
    setAnnouncements(prev => (prev || []).map(a => (a.id === annId || a._firebaseKey === annId) ? { ...a, ...cleanUpdates } : a));
    logAction('announcement_updated', `Updated announcement: ${updatedData.title || annId}`);
  };

  const togglePinAnnouncement = (annId, pinned) => {
    const target = (announcements || []).find(a => a.id === annId || a._firebaseKey === annId);
    const fbKey = target?._firebaseKey || annId;
    const nextPinned = pinned !== undefined ? Boolean(pinned) : !Boolean(target?.pinned);
    const db = getDatabase(firebaseApp);
    update(ref(db, `announcements/${fbKey}`), { pinned: nextPinned }).catch(err => console.error('Failed to pin announcement:', err));
    setAnnouncements(prev => (prev || []).map(a => (a.id === annId || a._firebaseKey === annId) ? { ...a, pinned: nextPinned } : a));
  };

  const acknowledgeAnnouncement = (annId) => {
    if (!currentUser?.email) return;
    const safeEmail = escapeEmail(currentUser.email);
    const target = (announcements || []).find(a => a.id === annId || a._firebaseKey === annId);
    const fbKey = target?._firebaseKey || annId;
    const ackPayload = {
      name: `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email,
      at: Date.now()
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `announcements/${fbKey}/acknowledgedBy`), { [safeEmail]: ackPayload }).catch(err => console.error('Failed to acknowledge announcement:', err));
    setAnnouncements(prev => (prev || []).map(a => {
      if (a.id !== annId && a._firebaseKey !== annId) return a;
      return {
        ...a,
        acknowledgedBy: {
          ...(a.acknowledgedBy || {}),
          [safeEmail]: ackPayload
        }
      };
    }));
  };

  const deleteAnnouncement = (annId) => {
    const target = (announcements || []).find(a => a.id === annId || a._firebaseKey === annId);
    const fbKey = target?._firebaseKey || annId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `announcements/${fbKey}`)).catch(err => console.error('Failed to delete announcement from Firebase:', err));
    setAnnouncements(prev => (prev || []).filter(a => a.id !== annId && a._firebaseKey !== annId));
  };

  const addTask = (taskData) => {
    const id = makeId('task');
    const newTask = {
      id,
      assignedByEmail: currentUser.email,
      assignedByName: `${currentUser.firstName} ${currentUser.lastName}`,
      assignedToEmail: taskData.assignedToEmail,
      title: taskData.title,
      description: taskData.description || '',
      priority: taskData.priority || 'Normal',
      category: taskData.category || 'General',
      dueDate: taskData.dueDate || null,
      status: 'Pending',
      timestamp: new Date().toISOString(),
      completedAt: null
    };
    const db = getDatabase(firebaseApp);
    const cleanTask = JSON.parse(JSON.stringify(newTask));
    update(ref(db, 'tasks'), { [id]: cleanTask }).catch(err => console.error('Failed to save task to Firebase:', err));
    setTasks(prev => [newTask, ...(prev || []).filter(t => t.id !== id)]);
    if (newTask.assignedToEmail) {
      sendNotificationToUser(
        newTask.assignedToEmail,
        `New Task Assigned: ${newTask.title}`,
        newTask.description ? (newTask.description.length > 60 ? newTask.description.substring(0, 60) + '...' : newTask.description) : 'You have a new task waiting on your dashboard.',
        'task',
        'general'
      );
    }
  };

  const editTask = (taskId, updatedData) => {
    const target = (tasks || []).find(t => t.id === taskId || t._firebaseKey === taskId);
    const fbKey = target?._firebaseKey || taskId;
    const cleanUpdates = JSON.parse(JSON.stringify({
      ...updatedData,
      updatedAt: new Date().toISOString()
    }));
    const db = getDatabase(firebaseApp);
    update(ref(db, `tasks/${fbKey}`), cleanUpdates).catch(err => console.error('Failed to update task in Firebase:', err));
    setTasks(prev => (prev || []).map(t => (t.id === taskId || t._firebaseKey === taskId) ? { ...t, ...cleanUpdates } : t));
    logAction('task_updated', `Updated task ${updatedData.title || taskId}`, { taskId });
  };

  const updateTaskStatus = (taskId, status) => {
    const target = (tasks || []).find(t => t.id === taskId || t._firebaseKey === taskId);
    const fbKey = target?._firebaseKey || taskId;
    const isCompleted = status === 'Completed';
    const db = getDatabase(firebaseApp);
    const updates = { status, completedAt: isCompleted ? new Date().toISOString() : null, updatedAt: new Date().toISOString() };
    update(ref(db, `tasks/${fbKey}`), updates).catch(err => console.error('Failed to update task in Firebase:', err));

    setTasks(prev => (prev || []).map(t => {
      if (t.id === taskId || t._firebaseKey === taskId) {
        return { ...t, ...updates };
      }
      return t;
    }));

    if (isCompleted && target?.assignedByEmail && target.assignedByEmail !== currentUser?.email) {
      sendNotificationToUser(
        target.assignedByEmail,
        `Task Completed: ${target.title}`,
        `${currentUser?.firstName || 'Staff'} marked "${target.title}" as completed.`,
        'success',
        'general'
      );
    }
  };

  const deleteTask = (taskId) => {
    const target = (tasks || []).find(t => t.id === taskId || t._firebaseKey === taskId);
    const fbKey = target?._firebaseKey || taskId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `tasks/${fbKey}`)).catch(err => console.error('Failed to delete task from Firebase:', err));
    setTasks(prev => (prev || []).filter(t => t.id !== taskId && t._firebaseKey !== taskId));
  };

  const createTicket = (ticketData) => {
    const authorName = currentUser 
      ? `${currentUser.firstName} ${currentUser.lastName || ''}`.trim()
      : (ticketData.authorName || 'Guest');
    const authorRole = currentUser?.role === 'passenger' ? 'Passenger' : (currentUser?.isAdmin ? 'Admin' : 'Staff');
    const id = makeId('ticket');
    const targetStaffEmail = ticketData.targetStaffEmail ? String(ticketData.targetStaffEmail).trim() : null;
    const targetStaffName = ticketData.targetStaffName ? String(ticketData.targetStaffName).trim() : null;
    const newTicket = {
      id,
      authorEmail: currentUser ? currentUser.email : null,
      authorName: authorName,
      authorType: ticketData.authorType || authorRole,
      title: ticketData.title,
      description: ticketData.description,
      category: ticketData.category || 'General Help',
      priority: ticketData.priority || 'Normal',
      attachments: Array.isArray(ticketData.attachments)
        ? ticketData.attachments.filter((u) => typeof u === 'string' && u.trim())
        : [],
      status: 'Open',
      timestamp: new Date().toISOString(),
      claimedByEmail: ticketData.claimedByEmail || null,
      claimedByName: ticketData.claimedByName || null,
      claimedAt: ticketData.claimedByEmail ? new Date().toISOString() : null,
      ...(targetStaffEmail ? { targetStaffEmail } : {}),
      ...(targetStaffName ? { targetStaffName } : {}),
      ...(ticketData.moderationId ? { moderationId: ticketData.moderationId } : {}),
      comments: []
    };
    const db = getDatabase(firebaseApp);
    const cleanTicket = JSON.parse(JSON.stringify(newTicket));
    update(ref(db, 'tickets'), { [id]: cleanTicket }).catch(err => console.error('Failed to save ticket to Firebase:', err));
    setTickets(prev => [newTicket, ...(prev || []).filter(t => t.id !== id)]);

    if (targetStaffEmail && targetStaffEmail.toLowerCase().trim() !== (currentUser?.email || '').toLowerCase().trim()) {
      sendNotificationToUser(
        targetStaffEmail,
        `Ticket Opened With You: ${newTicket.title}`,
        `${authorName} opened a ticket regarding your moderation.`,
        'ticket',
        'general'
      );
    } else {
      // Notify admins of new support ticket
      (users || []).filter(u => u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner').forEach(admin => {
        if (admin.email && admin.email !== currentUser?.email) {
          sendNotificationToUser(
            admin.email,
            `New Support Ticket: ${newTicket.title}`,
            `Opened by ${authorName}. Check Support Tickets.`,
            'ticket',
            'general'
          );
        }
      });
    }
    return newTicket.id;
  };

  const updateTicketStatus = (ticketId, status) => {
    const target = (tickets || []).find(t => t.id === ticketId || t._firebaseKey === ticketId);
    const fbKey = target?._firebaseKey || ticketId;
    const db = getDatabase(firebaseApp);
    const updates = { status, updatedAt: new Date().toISOString() };
    update(ref(db, `tickets/${fbKey}`), updates).catch(err => console.error('Failed to update ticket in Firebase:', err));
    setTickets(prev => (prev || []).map(t => 
      (t.id === ticketId || t._firebaseKey === ticketId) ? { ...t, ...updates } : t
    ));
    logAction('ticket_status_updated', `Ticket ${ticketId} status changed to ${status}`, { ticketId, status });
  };

  const updateTicketPriority = (ticketId, priority) => {
    const target = (tickets || []).find(t => t.id === ticketId || t._firebaseKey === ticketId);
    const fbKey = target?._firebaseKey || ticketId;
    const db = getDatabase(firebaseApp);
    const updates = { priority, updatedAt: new Date().toISOString() };
    update(ref(db, `tickets/${fbKey}`), updates).catch(err => console.error('Failed to update ticket priority:', err));
    setTickets(prev => (prev || []).map(t =>
      (t.id === ticketId || t._firebaseKey === ticketId) ? { ...t, ...updates } : t
    ));
    logAction('ticket_priority_updated', `Ticket ${ticketId} priority changed to ${priority}`, { ticketId, priority });
  };

  const claimTicket = (ticketId) => {
    if (!currentUser) return;
    const adminName = `${currentUser.firstName} ${currentUser.lastName || ''}`.trim() || currentUser.firstName;
    const systemComment = {
      id: makeId('tcomm'),
      authorEmail: 'system',
      authorName: 'System',
      text: `${currentUser.firstName} will be assisting you today.`,
      timestamp: new Date().toISOString(),
      isAdmin: true,
      isSystem: true
    };

    const target = (tickets || []).find(t => t.id === ticketId || t._firebaseKey === ticketId);
    const existingComments = Array.isArray(target?.comments) ? target.comments : (target?.comments && typeof target.comments === 'object' ? Object.values(target.comments) : []);
    const nextComments = [...existingComments, systemComment];
    const updates = {
      status: target?.status === 'Closed' ? 'Open' : (target?.status || 'Open'),
      claimedByEmail: currentUser.email,
      claimedByName: adminName,
      claimedAt: new Date().toISOString(),
      comments: nextComments,
      updatedAt: new Date().toISOString()
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `tickets/${ticketId}`), updates).catch(err => console.error('Failed to claim ticket in Firebase:', err));

    setTickets(prev => (prev || []).map(t => {
      if (t.id !== ticketId && t._firebaseKey !== ticketId) return t;
      return {
        ...t,
        ...updates
      };
    }));

    logAction('ticket_claimed', `Admin ${adminName} claimed ticket ${ticketId}`, { ticketId, adminEmail: currentUser.email });
  };

  const escalateTicket = (ticketId) => {
    const db = getDatabase(firebaseApp);
    const updates = { status: 'Escalated', updatedAt: new Date().toISOString() };
    update(ref(db, `tickets/${ticketId}`), updates).catch(err => console.error('Failed to escalate ticket in Firebase:', err));
    setTickets(prev => (prev || []).map(t => 
      (t.id === ticketId || t._firebaseKey === ticketId) ? { ...t, ...updates } : t
    ));
    logAction('ticket_escalated', `Ticket ${ticketId} was escalated`, { ticketId });
  };

  const closeTicket = (ticketId) => {
    const db = getDatabase(firebaseApp);
    const updates = { status: 'Closed', closedAt: new Date().toISOString(), closedBy: currentUser?.email, updatedAt: new Date().toISOString() };
    update(ref(db, `tickets/${ticketId}`), updates).catch(err => console.error('Failed to close ticket in Firebase:', err));
    setTickets(prev => (prev || []).map(t => 
      (t.id === ticketId || t._firebaseKey === ticketId) ? { ...t, ...updates } : t
    ));
    logAction('ticket_closed', `Ticket ${ticketId} was closed`, { ticketId });
  };

  const addTicketComment = (ticketId, text, attachments = []) => {
    const cleanAttachments = Array.isArray(attachments)
      ? attachments.filter((u) => typeof u === 'string' && u.trim())
      : [];
    if (!currentUser || (!text?.trim() && cleanAttachments.length === 0)) return;
    const authorName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email || 'Admin';
    const newComment = {
      id: makeId('tcomm'),
      authorEmail: currentUser.email,
      authorName,
      text: (text || '').trim(),
      ...(cleanAttachments.length > 0 ? { attachments: cleanAttachments } : {}),
      timestamp: new Date().toISOString(),
      isAdmin: Boolean(currentUser.isAdmin || currentUser.siteRole === 'Admin' || currentUser.siteRole === 'Owner' || currentUser.siteRole === 'Moderator')
    };

    const targetTicket = (tickets || []).find(t => t.id === ticketId || t._firebaseKey === ticketId);
    const currentComments = Array.isArray(targetTicket?.comments) 
      ? targetTicket.comments 
      : (targetTicket?.comments && typeof targetTicket.comments === 'object' ? Object.values(targetTicket.comments) : []);
    const nextComments = [...currentComments, newComment];

    const isStaffOrAdmin = Boolean(currentUser.isAdmin || currentUser.siteRole === 'Admin' || currentUser.siteRole === 'Owner' || currentUser.siteRole === 'Moderator');
    const updates = {
      status: targetTicket?.status === 'Closed' ? 'Open' : (targetTicket?.status || 'Open'),
      claimedByEmail: targetTicket?.claimedByEmail || (isStaffOrAdmin ? currentUser.email : null),
      claimedByName: targetTicket?.claimedByName || (isStaffOrAdmin ? authorName : null),
      comments: nextComments,
      updatedAt: new Date().toISOString()
    };

    const db = getDatabase(firebaseApp);
    update(ref(db, `tickets/${ticketId}`), updates).catch(err => console.error('Failed to add ticket comment in Firebase:', err));

    setTickets(prev => (prev || []).map(t => {
      if (t.id !== ticketId && t._firebaseKey !== ticketId) return t;
      return {
        ...t,
        ...updates
      };
    }));

    logAction('ticket_comment_added', `Added comment to ticket ${ticketId}`, { ticketId, text: text.trim() });

    if (targetTicket) {
      const myEmail = (currentUser.email || '').toLowerCase().trim();
      const authorEmail = (targetTicket.authorEmail || '').toLowerCase().trim();
      const targetStaff = (targetTicket.targetStaffEmail || '').toLowerCase().trim();
      const claimedEmail = (targetTicket.claimedByEmail || '').toLowerCase().trim();

      let recipientEmail = null;
      if (targetStaff) {
        recipientEmail = myEmail === targetStaff
          ? (targetTicket.authorEmail || targetTicket.claimedByEmail)
          : targetTicket.targetStaffEmail;
      } else {
        recipientEmail = myEmail === authorEmail
          ? targetTicket.claimedByEmail
          : targetTicket.authorEmail;
      }

      if (recipientEmail && recipientEmail.toLowerCase().trim() !== myEmail && claimedEmail !== undefined) {
        sendNotificationToUser(
          recipientEmail,
          `New Support Ticket Message: ${targetTicket.title}`,
          `${authorName}: ${(text || '').trim().substring(0, 50)}${(text || '').trim().length > 50 ? '...' : ''}`,
          'ticket',
          'general'
        );
      }
    }
  };

  // In-game Player Moderations
  const addModeration = (modData) => {
    if (!currentUser) return null;
    const username = String(modData?.robloxUsername || '').trim();
    const description = String(modData?.description || '').trim();
    if (!username || !description) return null;

    const id = makeId('mod');
    const nowIso = new Date().toISOString();
    const staffName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email;
    const modType = modData?.type || 'Warning';
    const duration = modType === 'Temporary Ban' ? String(modData?.duration || '').trim() : '';
    const reviewRequested = Boolean(modData?.reviewRequested);
    const displayName = String(modData?.robloxDisplayName || username).trim();
    const robloxUserId = modData?.robloxUserId ? Number(modData.robloxUserId) || String(modData.robloxUserId) : null;
    const avatarUrl = modData?.robloxAvatarUrl && !String(modData.robloxAvatarUrl).startsWith('data:')
      ? String(modData.robloxAvatarUrl).trim()
      : '';

    let reviewTicketId = null;
    if (reviewRequested) {
      const ticketDetails = [
        `Senior Staff Review Requested for In-Game Moderation`,
        `• Moderation ID: ${id}`,
        `• Player Roblox Username: @${username}`,
        `• Display Name: ${displayName}`,
        ...(robloxUserId ? [`• Roblox User ID: ${robloxUserId}`] : []),
        `• Moderation Type: ${modType}${duration ? ` (${duration})` : ''}`,
        `• Logged By: ${staffName}${currentUser.robloxUsername ? ` (@${currentUser.robloxUsername})` : ''} (${currentUser.email})`,
        `• Logged At: ${new Date(nowIso).toLocaleString()}`,
        ``,
        `Description / Reason:`,
        description
      ].join('\n');

      reviewTicketId = createTicket({
        title: `Moderation Review: ${modType} — @${username}`,
        description: ticketDetails,
        category: 'Moderation Review',
        priority: modType === 'Permanent Ban' ? 'Urgent' : 'High',
        moderationId: id
      });
    }

    const newMod = {
      id,
      robloxUserId,
      robloxUsername: username,
      robloxUsernameLower: username.toLowerCase(),
      robloxDisplayName: displayName,
      robloxAvatarUrl: avatarUrl,
      type: modType,
      duration,
      description,
      reviewRequested,
      reviewTicketId,
      staffEmail: currentUser.email,
      staffName,
      staffRoblox: currentUser.robloxUsername || '',
      timestamp: nowIso,
      escalated: false,
      escalatedBy: null,
      escalatedByEmail: null,
      escalatedAt: null,
      escalationNote: '',
      editedAt: null,
      editedBy: null
    };

    const db = getDatabase(firebaseApp);
    const cleanMod = JSON.parse(JSON.stringify(newMod));
    update(ref(db, 'moderations'), { [id]: cleanMod }).catch(err => console.error('Failed to save moderation to Firebase:', err));
    setModerationsLocal(prev => [newMod, ...(prev || []).filter(m => m.id !== id)]);
    logAction('moderation_logged', `Logged ${modType} for Roblox player @${username}`, { modId: id, type: modType, reviewRequested });
    return { moderation: newMod, ticketId: reviewTicketId };
  };

  const updateModeration = (modId, updates = {}) => {
    if (!isUserAdmin(currentUser)) return false;
    const target = (moderations || []).find(m => m.id === modId || m._firebaseKey === modId);
    if (!target) return false;

    const fbKey = target._firebaseKey || target.id || modId;
    const nowIso = new Date().toISOString();
    const adminName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email;

    const nextType = updates.type !== undefined ? updates.type : target.type;
    const nextDuration = nextType === 'Temporary Ban'
      ? (updates.duration !== undefined ? String(updates.duration).trim() : (target.duration || ''))
      : '';
    const nextDescription = updates.description !== undefined ? String(updates.description).trim() : target.description;
    const shouldEscalate = Boolean(updates.escalate);
    const nextEscalated = updates.escalated !== undefined ? Boolean(updates.escalated) : (shouldEscalate || Boolean(target.escalated));
    const nextEscalationNote = updates.escalationNote !== undefined
      ? String(updates.escalationNote).trim()
      : (target.escalationNote || '');

    const patch = {
      type: nextType,
      duration: nextDuration,
      description: nextDescription,
      editedAt: nowIso,
      editedBy: adminName,
      editedByEmail: currentUser.email,
      escalated: nextEscalated,
      escalationNote: nextEscalationNote,
      ...(shouldEscalate || (nextEscalated && !target.escalated) ? {
        escalatedAt: nowIso,
        escalatedBy: adminName,
        escalatedByEmail: currentUser.email
      } : {})
    };

    const db = getDatabase(firebaseApp);
    update(ref(db, `moderations/${fbKey}`), JSON.parse(JSON.stringify(patch))).catch(err => console.error('Failed to update moderation:', err));
    setModerationsLocal(prev => (prev || []).map(m =>
      (m.id === modId || m._firebaseKey === modId || m._firebaseKey === fbKey) ? { ...m, ...patch } : m
    ));

    // Notify the staff member who logged it when escalated
    if ((shouldEscalate || (nextEscalated && !target.escalated)) && target.staffEmail) {
      sendNotificationToUser(
        target.staffEmail,
        `Moderation Escalated: @${target.robloxUsername}`,
        `Your ${nextType} moderation for @${target.robloxUsername} was escalated by ${adminName}${nextEscalationNote ? ` — "${nextEscalationNote}"` : '.'}`,
        'warning',
        'general'
      );
    }

    logAction('moderation_updated', `Updated moderation ${modId} for @${target.robloxUsername}${shouldEscalate ? ' (Escalated)' : ''}`, { modId, escalated: nextEscalated });
    return true;
  };

  const deleteModeration = (modId) => {
    if (!isUserAdmin(currentUser)) return false;
    const target = (moderations || []).find(m => m.id === modId || m._firebaseKey === modId);
    const fbKey = target?._firebaseKey || modId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `moderations/${fbKey}`)).catch(err => console.error('Failed to delete moderation:', err));
    setModerationsLocal(prev => (prev || []).filter(m => m.id !== modId && m._firebaseKey !== modId && m._firebaseKey !== fbKey));
    logAction('moderation_deleted', `Removed moderation ${modId}`, { modId });
    return true;
  };

  const openModerationInquiryTicket = (mod, questionText) => {
    if (!isUserAdmin(currentUser) || !mod) return null;
    const adminName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || currentUser.email;
    const cleanQuestion = String(questionText || '').trim() || `Hi ${mod.staffName || 'there'}, please clarify details regarding this moderation.`;

    const details = [
      cleanQuestion,
      ``,
      `--- Referenced Moderation ---`,
      `• Moderation ID: ${mod.id}`,
      `• Player: @${mod.robloxUsername}${mod.robloxUserId ? ` (ID: ${mod.robloxUserId})` : ''}`,
      `• Moderation Type: ${mod.type}${mod.duration ? ` (${mod.duration})` : ''}`,
      `• Logged By: ${mod.staffName || mod.staffEmail} (${mod.staffEmail})`,
      `• Date: ${mod.timestamp ? new Date(mod.timestamp).toLocaleString() : 'Unknown'}`,
      `• Original Description: ${mod.description}`
    ].join('\n');

    return createTicket({
      title: `Moderation Question: @${mod.robloxUsername} (${mod.type})`,
      description: details,
      category: 'Moderation Inquiry',
      priority: 'High',
      targetStaffEmail: mod.staffEmail,
      targetStaffName: mod.staffName || mod.staffEmail,
      moderationId: mod.id,
      claimedByEmail: currentUser.email,
      claimedByName: adminName
    });
  };

  const fetchPlayerModerations = async (robloxUserId = null, robloxUsername = '') => {
    const cleanName = String(robloxUsername || '').trim().toLowerCase();
    const cleanId = robloxUserId ? String(robloxUserId).trim() : '';

    const localMatches = (moderations || []).filter(m => {
      if (!m) return false;
      if (cleanId && m.robloxUserId && String(m.robloxUserId) === cleanId) return true;
      if (cleanName && (m.robloxUsernameLower || String(m.robloxUsername || '').toLowerCase()) === cleanName) return true;
      return false;
    });

    try {
      const db = getDatabase(firebaseApp);
      const queried = [];
      if (cleanName) {
        const snap = await get(query(ref(db, 'moderations'), orderByChild('robloxUsernameLower'), equalTo(cleanName)));
        if (snap.exists()) {
          const val = snap.val();
          Object.keys(val).forEach(k => {
            if (val[k]) queried.push({ ...val[k], _firebaseKey: k, id: val[k].id || k });
          });
        }
      }
      if (queried.length === 0) return localMatches;
      const seen = new Set();
      const merged = [...queried, ...localMatches].filter(item => {
        const key = item.id || item._firebaseKey;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      merged.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
      return merged;
    } catch {
      return localMatches;
    }
  };

  const addUnavailableDate = (dateStr, reason = '') => {
    if (!dateStr) return;
    const cleanReason = (reason || '').trim();
    if (!unavailableDates.some(d => d.date === dateStr)) {
      setUnavailableDates(prev => [...prev, { id: dateStr, date: dateStr, reason: cleanReason }]);
      logAction('unavailable_date_added', `Marked ${dateStr} as unavailable${cleanReason ? ` (${cleanReason})` : ''}`);
    } else if (cleanReason) {
      setUnavailableDates(prev => prev.map(d => d.date === dateStr ? { ...d, reason: cleanReason } : d));
      logAction('unavailable_date_updated', `Updated unavailable reason for ${dateStr}`);
    }
  };

  const removeUnavailableDate = (dateStr) => {
    setUnavailableDates(prev => prev.filter(d => d.date !== dateStr));
    logAction('unavailable_date_removed', `Removed ${dateStr} from unavailable`);
  };

  const addEvent = (eventData) => {
    const newEvent = {
      id: makeId('event'),
      ...eventData,
      category: eventData.category || 'Community',
      mandatory: Boolean(eventData.mandatory),
      maxCapacity: eventData.maxCapacity ? Number(eventData.maxCapacity) : null,
      rsvps: eventData.rsvps || {},
      authorEmail: currentUser?.email || 'admin',
      timestamp: Date.now()
    };
    const db = getDatabase(firebaseApp);
    const cleanEvent = JSON.parse(JSON.stringify(newEvent));
    update(ref(db, 'events'), { [newEvent.id]: cleanEvent }).catch(err => console.error('Failed to save event to Firebase:', err));
    setEvents(prev => [...prev, newEvent]);
    logAction('event_created', `Scheduled event: ${eventData.title}`);
    broadcastNotification(
      `New Upcoming Event: ${newEvent.title}`,
      `Scheduled for ${newEvent.date || 'upcoming date'}${newEvent.location ? ` at ${newEvent.location}` : ''}. Check Upcoming Events!`,
      'info',
      'general'
    );
  };

  const editEvent = (eventId, updatedData) => {
    const target = (events || []).find(e => e.id === eventId || e._firebaseKey === eventId);
    const fbKey = target?._firebaseKey || eventId;
    const cleanUpdates = JSON.parse(JSON.stringify({
      ...updatedData,
      maxCapacity: updatedData.maxCapacity ? Number(updatedData.maxCapacity) : null,
      mandatory: Boolean(updatedData.mandatory),
      updatedAt: Date.now()
    }));
    const db = getDatabase(firebaseApp);
    update(ref(db, `events/${fbKey}`), cleanUpdates).catch(err => console.error('Failed to update event in Firebase:', err));
    setEvents(prev => prev.map(e => (e.id === eventId || e._firebaseKey === eventId) ? { ...e, ...cleanUpdates } : e));
    logAction('event_updated', `Updated event: ${updatedData.title || eventId}`);
  };

  const rsvpEvent = (eventId, status) => {
    if (!currentUser?.email) return;
    const safeEmail = escapeEmail(currentUser.email);
    const target = (events || []).find(e => e.id === eventId || e._firebaseKey === eventId);
    const fbKey = target?._firebaseKey || eventId;
    const db = getDatabase(firebaseApp);
    if (status) {
      update(ref(db, `events/${fbKey}/rsvps`), { [safeEmail]: status }).catch(err => console.error('Failed to save event RSVP:', err));
    } else {
      remove(ref(db, `events/${fbKey}/rsvps/${safeEmail}`)).catch(err => console.error('Failed to clear event RSVP:', err));
    }
    setEvents(prev => prev.map(e => {
      if (e.id !== eventId && e._firebaseKey !== eventId) return e;
      const nextRsvps = { ...(e.rsvps || {}) };
      if (status) nextRsvps[safeEmail] = status;
      else delete nextRsvps[safeEmail];
      return { ...e, rsvps: nextRsvps };
    }));
  };

  const deleteEvent = (eventId) => {
    const target = (events || []).find(e => e.id === eventId || e._firebaseKey === eventId);
    const fbKey = target?._firebaseKey || eventId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `events/${fbKey}`)).catch(err => console.error('Failed to delete event in Firebase:', err));
    setEvents(prev => prev.filter(e => e.id !== eventId && e._firebaseKey !== eventId));
    logAction('event_deleted', `Deleted event: ${eventId}`);
  };

  const addMeeting = (meetingData) => {
    const newMeeting = {
      id: makeId('meeting'),
      ...meetingData,
      meetingType: meetingData.meetingType || 'All-Staff Briefing',
      targetAudience: meetingData.targetAudience || 'All Staff',
      mandatory: Boolean(meetingData.mandatory),
      rsvps: meetingData.rsvps || {},
      excuseReasons: meetingData.excuseReasons || {},
      authorEmail: currentUser?.email || 'admin',
      timestamp: Date.now()
    };
    const db = getDatabase(firebaseApp);
    const cleanMeeting = JSON.parse(JSON.stringify(newMeeting));
    update(ref(db, 'meetings'), { [newMeeting.id]: cleanMeeting }).catch(err => console.error('Failed to save meeting to Firebase:', err));
    setMeetings(prev => [...prev, newMeeting]);
    logAction('meeting_created', `Scheduled meeting: ${meetingData.title}`);
    broadcastNotification(
      `Upcoming Meeting Scheduled: ${newMeeting.title}`,
      `Date: ${newMeeting.date || 'TBD'}${newMeeting.location ? ` • ${newMeeting.location}` : ''}. Check Meetings tab!`,
      'info',
      'general'
    );
  };

  const editMeeting = (meetingId, updatedData) => {
    const target = (meetings || []).find(m => m.id === meetingId || m._firebaseKey === meetingId);
    const fbKey = target?._firebaseKey || meetingId;
    const cleanUpdates = JSON.parse(JSON.stringify({
      ...updatedData,
      mandatory: Boolean(updatedData.mandatory),
      updatedAt: Date.now()
    }));
    const db = getDatabase(firebaseApp);
    update(ref(db, `meetings/${fbKey}`), cleanUpdates).catch(err => console.error('Failed to update meeting in Firebase:', err));
    setMeetings(prev => prev.map(m => (m.id === meetingId || m._firebaseKey === meetingId) ? { ...m, ...cleanUpdates } : m));
    logAction('meeting_updated', `Updated meeting: ${updatedData.title || meetingId}`);
  };

  const rsvpMeeting = (meetingId, status, reason = null) => {
    if (!currentUser?.email) return;
    const safeEmail = escapeEmail(currentUser.email);
    const target = (meetings || []).find(m => m.id === meetingId || m._firebaseKey === meetingId);
    const fbKey = target?._firebaseKey || meetingId;
    const db = getDatabase(firebaseApp);

    if (status) {
      update(ref(db, `meetings/${fbKey}/rsvps`), { [safeEmail]: status }).catch(err => console.error('Failed to save meeting RSVP:', err));
    } else {
      remove(ref(db, `meetings/${fbKey}/rsvps/${safeEmail}`)).catch(err => console.error('Failed to clear meeting RSVP:', err));
    }

    if (status === 'Excused' && reason) {
      update(ref(db, `meetings/${fbKey}/excuseReasons`), { [safeEmail]: reason.trim() }).catch(err => console.error('Failed to save excuse reason:', err));
    } else {
      remove(ref(db, `meetings/${fbKey}/excuseReasons/${safeEmail}`)).catch(err => console.error('Failed to clear excuse reason:', err));
    }

    setMeetings(prev => prev.map(m => {
      if (m.id !== meetingId && m._firebaseKey !== meetingId) return m;
      const nextRsvps = { ...(m.rsvps || {}) };
      const nextReasons = { ...(m.excuseReasons || {}) };
      if (status) nextRsvps[safeEmail] = status;
      else delete nextRsvps[safeEmail];
      if (status === 'Excused' && reason) nextReasons[safeEmail] = reason.trim();
      else delete nextReasons[safeEmail];
      return { ...m, rsvps: nextRsvps, excuseReasons: nextReasons };
    }));
  };

  const deleteMeeting = (meetingId) => {
    const target = (meetings || []).find(m => m.id === meetingId || m._firebaseKey === meetingId);
    const fbKey = target?._firebaseKey || meetingId;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `meetings/${fbKey}`)).catch(err => console.error('Failed to delete meeting in Firebase:', err));
    setMeetings(prev => prev.filter(m => m.id !== meetingId && m._firebaseKey !== meetingId));
    logAction('meeting_deleted', `Deleted meeting: ${meetingId}`);
  };

  const createGroupChat = async (name, memberEmails = []) => {
    if (!currentUser) return null;
    const db = getDatabase(firebaseApp);
    const groupId = 'grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const cleanMembers = (memberEmails || []).filter(e => e && typeof e === 'string' && e.trim());
    const membersSet = new Set([currentUser.email, ...cleanMembers]);
    const members = Array.from(membersSet).filter(Boolean);

    const newGroup = {
      id: groupId,
      name: name.trim() || 'New Group',
      createdBy: currentUser.email,
      createdByName: `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.robloxUsername || 'Staff',
      createdAt: Date.now(),
      members
    };

    try {
      await set(ref(db, `groupChats/${groupId}`), newGroup);
      logAction('group_chat_created', `Created group chat: ${newGroup.name}`, { groupId, members });
      return newGroup;
    } catch (e) {
      console.error('Failed to create group chat:', e);
      return null;
    }
  };

  const addGroupMember = async (groupId, email) => {
    if (!groupId || !email) return;
    const db = getDatabase(firebaseApp);
    const group = (groupChats || []).find(g => g.id === groupId);
    if (!group) return;
    const existing = Array.isArray(group.members)
      ? group.members
      : (group.members && typeof group.members === 'object' ? Object.values(group.members) : []);
    const members = Array.from(new Set([...existing, email])).filter(Boolean);
    try {
      await update(ref(db, `groupChats/${groupId}`), { members });
      logAction('group_member_added', `Added ${email} to group ${group.name}`, { groupId, email });
    } catch (e) {
      console.error('Failed to add group member:', e);
    }
  };

  const leaveGroupChat = async (groupId) => {
    if (!currentUser || !groupId) return;
    const db = getDatabase(firebaseApp);
    const group = (groupChats || []).find(g => g.id === groupId);
    if (!group) return;
    const existing = Array.isArray(group.members)
      ? group.members
      : (group.members && typeof group.members === 'object' ? Object.values(group.members) : []);
    const remaining = existing.filter(e => (e || '').toLowerCase().trim() !== currentUser.email.toLowerCase().trim());
    try {
      if (remaining.length === 0) {
        await remove(ref(db, `groupChats/${groupId}`));
      } else {
        await update(ref(db, `groupChats/${groupId}`), { members: remaining });
      }
      logAction('group_chat_left', `Left group chat ${group.name}`, { groupId });
    } catch (e) {
      console.error('Failed to leave group chat:', e);
    }
  };

  const deleteGroupChat = async (groupId) => {
    if (!groupId) return;
    const db = getDatabase(firebaseApp);
    try {
      await remove(ref(db, `groupChats/${groupId}`));
      logAction('group_chat_deleted', `Deleted group chat ${groupId}`);
    } catch (e) {
      console.error('Failed to delete group chat:', e);
    }
  };


  const addStaffNote = (staffEmail, type, text) => {
    const id = makeId('note');
    const newNote = {
      id,
      staffEmail,
      adminEmail: currentUser.email,
      adminName: `${currentUser.firstName} ${currentUser.lastName}`,
      type,
      text,
      timestamp: new Date().toISOString()
    };
    const db = getDatabase(firebaseApp);
    const cleanNote = JSON.parse(JSON.stringify(newNote));
    update(ref(db, 'staffNotes'), { [id]: cleanNote }).catch(err => console.error('Failed to save staff note to Firebase:', err));
    setStaffNotes(prev => [newNote, ...(prev || []).filter(n => n.id !== id)]);
  };

  const deleteStaffNote = (noteId) => {
    const db = getDatabase(firebaseApp);
    remove(ref(db, `staffNotes/${noteId}`)).catch(err => console.error('Failed to delete staff note from Firebase:', err));
    setStaffNotes(prev => (prev || []).filter(n => n.id !== noteId && n._firebaseKey !== noteId));
  };

  const awardHonorBadge = (staffEmail, badgeId, note = '') => {
    const badge = getBadgeById(badgeId);
    const normEmail = (staffEmail || '').toLowerCase().trim();
    if (!badge || !normEmail || !currentUser?.isAdmin) return false;
    const targetUser = (users || []).find(u => (u.email || '').toLowerCase().trim() === normEmail);
    if (!targetUser) return false;

    const existing = Array.isArray(targetUser.honors) ? targetUser.honors : [];
    if (existing.some(h => (typeof h === 'string' ? h : h?.badgeId) === badgeId)) {
      return false;
    }

    const nowIso = new Date().toISOString();
    const newEntry = {
      badgeId,
      awardedAt: nowIso,
      awardedByEmail: currentUser.email,
      awardedByName: `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email,
      note: (note || '').trim(),
    };

    patchUserFields(normEmail, u => {
      const curHonors = Array.isArray(u.honors) ? u.honors : [];
      if (curHonors.some(h => (typeof h === 'string' ? h : h?.badgeId) === badgeId)) return {};
      return { honors: [newEntry, ...curHonors] };
    });

    sendNotificationToUser(
      targetUser.email,
      `Honor Awarded: ${badge.name}!`,
      `You have been awarded the "${badge.name}" badge${note?.trim() ? `: ${note.trim()}` : '.'}`,
      'success',
      'general'
    );
    logAction('honor_awarded', `Awarded Honor "${badge.name}" to ${targetUser.email}`, { staffEmail: targetUser.email, badgeId, note });
    return true;
  };

  const revokeHonorBadge = (staffEmail, badgeId) => {
    const normEmail = (staffEmail || '').toLowerCase().trim();
    if (!normEmail || !badgeId || !currentUser?.isAdmin) return false;
    const badge = getBadgeById(badgeId);
    patchUserFields(normEmail, u => ({
      honors: (Array.isArray(u.honors) ? u.honors : []).filter(h => (typeof h === 'string' ? h : h?.badgeId) !== badgeId),
    }));
    logAction('honor_revoked', `Revoked Honor "${badge?.name || badgeId}" from ${normEmail}`, { staffEmail: normEmail, badgeId });
    return true;
  };

  const requestHonorBadge = (badgeId, reason = '') => {
    const badge = getBadgeById(badgeId);
    const normEmail = (currentUser?.email || '').toLowerCase().trim();
    if (!badge || !normEmail) return { ok: false, error: 'Invalid badge or user session.' };

    const myHonors = Array.isArray(currentUser.honors) ? currentUser.honors : [];
    if (myHonors.some(h => (typeof h === 'string' ? h : h?.badgeId) === badgeId)) {
      return { ok: false, error: 'You have already earned this badge.' };
    }

    const alreadyPending = (honorRequests || []).some(
      r => (r.staffEmail || '').toLowerCase().trim() === normEmail && r.badgeId === badgeId && r.status === 'Pending'
    );
    if (alreadyPending) {
      return { ok: false, error: 'You already have a pending request for this badge.' };
    }

    const id = makeId('hreq');
    const nowIso = new Date().toISOString();
    const staffName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email;
    const newRequest = {
      id,
      staffEmail: currentUser.email,
      staffName,
      badgeId,
      badgeName: badge.name,
      reason: (reason || '').trim() || `Requesting the ${badge.name} badge.`,
      status: 'Pending',
      createdAt: nowIso,
      reviewedByEmail: null,
      reviewedByName: null,
      reviewNote: '',
      reviewedAt: null,
    };

    const db = getDatabase(firebaseApp);
    const cleanReq = JSON.parse(JSON.stringify(newRequest));
    update(ref(db, 'honorRequests'), { [id]: cleanReq }).catch(err => console.error('Failed to save honor request:', err));
    setHonorRequestsLocal(prev => [newRequest, ...(prev || []).filter(r => r.id !== id)]);

    (users || []).filter(u => u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner').forEach(admin => {
      if (admin.email && admin.email.toLowerCase().trim() !== normEmail) {
        sendNotificationToUser(
          admin.email,
          `Honor Request: ${badge.name}`,
          `${staffName} requested the "${badge.name}" badge.`,
          'info',
          'general'
        );
      }
    });
    logAction('honor_requested', `Requested Honor "${badge.name}"`, { badgeId, staffEmail: currentUser.email });
    return { ok: true, id };
  };

  const approveHonorRequest = (requestId, reviewNote = '') => {
    const req = (honorRequests || []).find(r => r.id === requestId || r._firebaseKey === requestId);
    if (!req || !currentUser?.isAdmin) return false;
    const badge = getBadgeById(req.badgeId);
    const nowIso = new Date().toISOString();
    const adminName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email;

    const updates = {
      status: 'Approved',
      reviewedByEmail: currentUser.email,
      reviewedByName: adminName,
      reviewNote: (reviewNote || '').trim(),
      reviewedAt: nowIso,
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `honorRequests/${req._firebaseKey || req.id}`), updates).catch(err => console.error('Failed to approve honor request:', err));
    setHonorRequestsLocal(prev => (prev || []).map(r => (r.id === req.id ? { ...r, ...updates } : r)));

    awardHonorBadge(req.staffEmail, req.badgeId, reviewNote || req.reason);
    logAction('honor_request_approved', `Approved honor request "${badge?.name || req.badgeId}" for ${req.staffEmail}`, { requestId });
    return true;
  };

  const declineHonorRequest = (requestId, reviewNote = '') => {
    const req = (honorRequests || []).find(r => r.id === requestId || r._firebaseKey === requestId);
    if (!req || !currentUser?.isAdmin) return false;
    const badge = getBadgeById(req.badgeId);
    const nowIso = new Date().toISOString();
    const adminName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email;

    const updates = {
      status: 'Declined',
      reviewedByEmail: currentUser.email,
      reviewedByName: adminName,
      reviewNote: (reviewNote || '').trim(),
      reviewedAt: nowIso,
    };
    const db = getDatabase(firebaseApp);
    update(ref(db, `honorRequests/${req._firebaseKey || req.id}`), updates).catch(err => console.error('Failed to decline honor request:', err));
    setHonorRequestsLocal(prev => (prev || []).map(r => (r.id === req.id ? { ...r, ...updates } : r)));

    sendNotificationToUser(
      req.staffEmail,
      `Honor Request Declined: ${badge?.name || req.badgeId}`,
      reviewNote?.trim() ? `Reason: ${reviewNote.trim()}` : 'Your honor badge request was declined by administration.',
      'warning',
      'general'
    );
    logAction('honor_request_declined', `Declined honor request "${badge?.name || req.badgeId}" for ${req.staffEmail}`, { requestId });
    return true;
  };

  const withdrawHonorRequest = (requestId) => {
    const req = (honorRequests || []).find(r => r.id === requestId || r._firebaseKey === requestId);
    if (!req) return false;
    const db = getDatabase(firebaseApp);
    remove(ref(db, `honorRequests/${req._firebaseKey || req.id}`)).catch(err => console.error('Failed to withdraw honor request:', err));
    setHonorRequestsLocal(prev => (prev || []).filter(r => r.id !== req.id && r._firebaseKey !== req._firebaseKey));
    return true;
  };

  const submitStaffReport = (
    targetUser,
    { category = 'Behaviour / Conduct Breach', severity = 'Medium', description = '', evidenceLink = '', evidencePhotos = [] } = {}
  ) => {
    if (!targetUser || (!description.trim() && !(Array.isArray(evidencePhotos) && evidencePhotos.length > 0)) || !currentUser) return null;
    const targetName = `${targetUser.firstName || ''} ${targetUser.lastName || ''}`.trim() || targetUser.robloxUsername || targetUser.email;
    const reportId = submitReport({
      reportCategory: 'staff',
      reportedPlayer: targetName,
      reportedStaffEmail: targetUser.email,
      reportedStaffUsername: targetUser.robloxUsername || '',
      reportedStaffRole: targetUser.customRole || targetUser.siteRole || 'Staff',
      type: category,
      severity,
      description: description.trim(),
      evidenceLink: String(evidenceLink || '').trim(),
      evidencePhotos: Array.isArray(evidencePhotos) ? evidencePhotos : [],
      visibleToAllStaff: false,
    });
    logAction('staff_report_submitted', `Reported staff member ${targetUser.email} (${category} / ${severity})`, {
      targetEmail: targetUser.email,
      category,
      severity,
      reportId,
    });
    return reportId;
  };

  useEffect(() => {
    if (!currentUser || !meetings || meetings.length === 0) return;
    
    const interval = setInterval(() => {
      const now = Date.now();
      meetings.forEach(meeting => {
        const meetingTime = new Date(meeting.date).getTime();
        const timeDiff = meetingTime - now;
        
        if (timeDiff > 0 && timeDiff <= 30 * 60 * 1000) {
          const notifiedKey = `oxton_notified_meeting_${meeting.id}`;
          if (!localStorage.getItem(notifiedKey)) {
            addNotification('Meeting Reminder', `${meeting.title} is starting in 30 minutes!`, 'info');
            localStorage.setItem(notifiedKey, 'true');
          }
        }
      });
    }, 60000); 
    
    return () => clearInterval(interval);
  }, [currentUser, meetings]);

  const deduplicatedUsers = useMemo(() => {
    if (!users || !Array.isArray(users)) return [];
    const seen = new Set();
    return users.filter(u => {
      if (!u || !u.email) return false;
      const lower = u.email.toLowerCase().trim();
      if (seen.has(lower)) return false;
      seen.add(lower);
      return true;
    });
  }, [users]);

  const activeUsers = useMemo(() => deduplicatedUsers.filter(isActiveStaff), [deduplicatedUsers]);

  return (
    <AppContext.Provider
      value={{
        users: deduplicatedUsers,
        activeUsers,
        currentUser,
        flights,
        flightLogs,
        loaRequests,
        documents,
        reports,
        infractions,
        tasks,
        tickets,
        staffNotes,
        moderations,
        addModeration,
        updateModeration,
        deleteModeration,
        openModerationInquiryTicket,
        fetchPlayerModerations,
        onlineUsers,
        busyUsers,
        groupChats,
        createGroupChat,
        addGroupMember,
        leaveGroupChat,
        deleteGroupChat,
        siteVersion, setSiteVersion,
        honorRequests,
        requestHonorBadge,
        approveHonorRequest,
        declineHonorRequest,
        withdrawHonorRequest,
        awardHonorBadge,
        revokeHonorBadge,
        submitStaffReport,
        theme,
        showClockBattery,
        setShowClockBattery,
        use24HourClock,
        setUse24HourClock,
        useLongDateFormat,
        setUseLongDateFormat,
        warningConfig,
        maintenanceConfig,
        auditLogs,
        passwordResets,
        requestPasswordReset,
        approvePasswordReset,
        rejectPasswordReset,
        completePasswordReset,
        login,
        signup,
        logout,
        kickUserSession,
        updateUserProfile,
        toggleTheme,
        approveUser,
        completeOlloTour,
        rejectUser,
        removeUser,
        changeSiteRole,
        setCustomRole,
        suspendUser,
        unsuspendUser,
        liftExpiredSuspension,
        submitSuspensionAppeal,
        completeRehabilitation,
        setWarning,
        setMaintenance,
        publishUpdate,
        updateRequiredVersion,
        addFlight,
        editFlight,
        removeFlight,
        toggleFlightLock,
        toggleAllocation,
        setAllocationStatus,
        allocateStaffDirectly,
        deallocateStaffDirectly,
        submitFlightLog,
        approveFlightLog,
        rejectFlightLog,
        submitLoaRequest,
        updateLoaStatus,
        requestEndLoaEarly,
        cancelLoaRequest,
        notifications,
        addNotification,
        removeNotification,
        userNotifications, 
        clearUserNotifications,
        removeUserNotification,
        unseenNotificationsCount,
        markNotificationsAsSeen,
        addDocument,
        deleteDocument,
        submitReport,
        updateReportStatus,
        addReportComment,
        deleteReport,
        addInfraction,
        deleteInfraction,
        appealInfraction,
        replyToInfractionAppeal,
        updateAppealStatus,
        addTask,
        editTask,
        updateTaskStatus,
        deleteTask,
        createTicket,
        updateTicketStatus,
        updateTicketPriority,
        claimTicket,
        escalateTicket,
        closeTicket,
        addTicketComment,
        addStaffNote,
        deleteStaffNote,
        chatMessages: visibleChatMessages,
        addChatMessage,
        deleteChatMessage,
        addMessageReaction,
        togglePinChatMessage,
        announcements,
        addAnnouncement,
        editAnnouncement,
        togglePinAnnouncement,
        acknowledgeAnnouncement,
        deleteAnnouncement,
        bypassConfig,
        setBypassAnnouncement: (title, message) => {
          const newConfig = {
            isActive: true,
            id: makeId('bypass'),
            title,
            message,
            timestamp: Date.now(),
            senderName: `${currentUser.firstName} ${currentUser.lastName}`
          };
          setBypassConfig(newConfig);
          logAction('bypass_announcement', `Sent bypass announcement: ${title}`);
        },
        clearBypassAnnouncement: () => {
          setBypassConfig(prev => ({ ...prev, isActive: false }));
          logAction('bypass_announcement_cleared', `Cleared bypass announcement`);
        },
        emergencyAlertConfig,
        dispatchEmergencyAlert: (header, message, soundType = 'standard') => {
          const newAlert = {
            isActive: true,
            id: makeId('ealert'),
            header: header || 'Emergency Alert',
            message: message || '',
            soundType: soundType || (header?.toLowerCase().includes('severe') ? 'severe' : 'standard'),
            timestamp: Date.now(),
            senderName: currentUser ? `${currentUser.firstName} ${currentUser.lastName || ''}`.trim() : 'Admin'
          };
          setEmergencyAlertConfig(newAlert);
          logAction('emergency_alert_dispatched', `Dispatched ${header} with ${soundType} sound: ${message}`, { header, message, soundType });
          broadcastNotification(
            `Emergency Alert: ${header || 'Priority Alert'}`,
            message || 'A priority alert has been issued for all personnel.',
            'danger',
            'general'
          );
        },
        clearEmergencyAlert: () => {
          setEmergencyAlertConfig(prev => ({ ...prev, isActive: false }));
          logAction('emergency_alert_cleared', 'Cleared emergency alert');
        },
        markFlightAttendance,
        toggleConsequenceBoardTick,
        submitFlightRegister,
        reopenFlightRegister,
        resetAllFlightQuotas,
        resetStaffQuota,
        adjustStaffQuota,
        sendNotificationToUser,
        quotaConfig,
        passDetention,
        failDetention,
        rescheduleDetention,
        completeBehavioralCourse,
        setBehavioralCourseAccess,
        updateInfraction,
        informalSanctions,
        addInformalSanction,
        deleteInformalSanction,
        logMissedFlight,
        events,
        unavailableDates,
        addEvent,
        editEvent,
        rsvpEvent,
        deleteEvent,
        addUnavailableDate,
        removeUnavailableDate,
        meetings,
        addMeeting,
        editMeeting,
        rsvpMeeting,
        deleteMeeting,
        superAdminEmail: SUPER_ADMIN_EMAIL,
        isDnd,
        setIsDnd,
        toggleDnd,
        broadcastNotification,
        homeworkConfig,
        setHomeworkConfig,
        updateHomeworkConfig: (newConfig) => {
          setHomeworkConfig(prev => ({ ...(prev || {}), ...newConfig }));
          const db = getDatabase(firebaseApp);
          update(ref(db, 'homeworkConfig'), newConfig).catch(err => console.error('Failed to sync homeworkConfig to Firebase:', err));
          logAction('homework_config_updated', 'Updated Google Classroom homework configuration', newConfig);
        },
        pageConfig,
        updatePageConfig: (key, value) => {
          setPageConfig(prev => {
            const updated = { ...prev, [key]: value };
            if (key === 'flightRegister') { updated.logs = value; updated.register = value; }
            if (key === 'logs') { updated.flightRegister = value; updated.register = value; }
            if (key === 'register') { updated.flightRegister = value; updated.logs = value; }
            if (key === 'adminPanel') updated.admin = value;
            if (key === 'admin') updated.adminPanel = value;
            if (key === 'flightQuotas') updated.flight_quotas = value;
            if (key === 'flight_quotas') updated.flightQuotas = value;
            if (key === 'homework') updated.homwork = value;
            if (key === 'homwork') updated.homework = value;
            if (key === 'honors') updated.leaderboard = value;
            if (key === 'leaderboard') updated.honors = value;
            return updated;
          });
          logAction('page_config_updated', `Updated page config: ${key} to ${value}`);
        },
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
