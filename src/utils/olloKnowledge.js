import { formatFlightForViewer, getFlightUtcDate, formatCustomLongDate } from './timeUtils';
import { isScheduledSanctionType, formatUpcomingSanctionTime } from '../components/ConsequenceLoggedModal';
import { normalizeAppealStatus } from './appealUtils';
import { CURRENT_APP_VERSION } from './versionUtils';
import { HONORS_CATALOG, getUserHonorsList, getBadgeById } from './honorsData';

/**
 * Full-portal knowledge & live-data assistant engine for Ollo.
 * Grounded directly in Oxton Oportal pages, Luma Airways staff rules (1.0.1–1.13.1),
 * Firebase live records, and multi-timezone support, while keeping unrelated non-Luma
 * topics out of scope.
 */

const OFF_TOPIC_PATTERNS = [
  /\b(diabetes|cancer|symptom|disease|illness|diagnos|medicine|medication|doctor|hospital|chest pain|fever|headache|allergy|prescription|therapy|surgery|covid|flu|asthma|blood pressure|insulin|pregnant|rash|infection|heart attack|stroke|vitamin)\b/i,
  /\b(recipe|cook|bake|calories|workout|diet|weight loss|crypto|bitcoin|stock market|forex|betting|casino)\b/i,
  /\b(capital of|who won|world cup|super bowl|president of|prime minister|write an essay|solve this math|math homework|science homework|integral|derivative|photosynthesis|periodic table|weather in|horoscope|zodiac)\b/i,
];

const LUMA_OXTON_KEYWORDS = [
  'luma', 'oxton', 'oportal', 'ollo', 'portal', 'flight', 'flights', 'allocation', 'allocate',
  'quota', 'quotas', 'register', 'log', 'logs', 'flight log', 'consequence', 'consequences',
  'infraction', 'infractions', 'sanction', 'sanctions', 'warning', 'warnings', 'detention',
  'detentions', 'behavioral', 'behavioural', 'behaviour', 'behavior', 'course', 'courses',
  'c1', 'c1s', 'c2', 'c2s', 'c3', 'c3s', 'c4', 'c4s', 'c4a', 'c4as', 'c4b', 'c4bs',
  'c5', 'c5s', 'c5a', 'c5b', 'c6', 'c6s', 'c7', 'c7s', 'c8', 'c8s',
  'ban', 'banned', 'suspend', 'suspended', 'suspension', 'suspensions', 'exclusion', 'exclusions',
  'evasion', 'alt', 'alt account', 'precautionary', 'rehabilitation', 'rehab', 'strike', 'strikes',
  'disciplinary', 'trouble', 'record', 'records', 'appeal', 'appeals', 'appealing', 'grounds',
  'upheld', 'loa', 'loas', 'leave of absence', 'absence', 'absent', 'attending', 'rsvp',
  'ticket', 'tickets', 'support', 'report', 'reports', 'policy', 'policies', 'rule', 'rules',
  'spag', 'grammar', 'spelling', 'command', 'commands', 'whisper', 'advertising', 'advertise',
  'afk', 'trainee', 'trainees', 'reapply', 'rejoin', 'resign', 'resigned', 'leaking', 'leak',
  'document', 'documents', 'manual', 'manuals', 'guide', 'guides', 'protocol', 'protocols',
  'homework', 'classroom', 'class code', 'task', 'tasks', 'assignment', 'assignments',
  'announcement', 'announcements', 'notice', 'notices', 'meeting', 'meetings', 'event', 'events',
  'calendar', 'blackout', 'unavailable', 'month', 'year', 'chat', 'message', 'messages',
  'security', 'channel', 'global', 'group chat', 'reaction', 'reply', 'call', 'calls', 'voice',
  'mic', 'microphone', 'volume', 'staff', 'team', 'admin', 'admins', 'moderator', 'super admin',
  'management', 'role', 'roles', 'rank', 'badge', 'badges', 'bronze', 'silver', 'gold', 'platinum',
  'unranked', 'promotion', 'promotions', 'hint', 'hinting', 'demotion', 'demote', 'step down',
  'roblox', 'uniform', 'server', 'hall', 'host', 'flight host', 'flight attendant', 'co-pilot',
  'copilot', 'photo proof', 'screenshot', '80%', '50 minutes', '30 minutes', '15 minutes',
  '10 minutes', '4 weeks', '2 months', '14 days', '7 days', 'points', 'point', 'deduct',
  'deduction', 'earn', 'honor', 'honors', 'honour', 'honours', 'teamwork', 'self-disciplined',
  'awesome attender', 'remembrance', 'performance',
  'activity', 'password', 'reset', 'login', 'signup', 'sign up', 'account', 'approve', 'approved',
  'approval', 'tour', 'dnd', 'do not disturb', 'settings', 'profile', 'pfp', 'crop', 'theme',
  'dark mode', 'light mode', 'battery', '24 hour', '12 hour', 'crew', 'passenger', 'passengers',
  'airways', 'airport', 'briefing', 'confidentiality', 'confidential', 'former staff',
  'after leaving', 'termination', 'terminate', 'fired', 'reschedule', 'escalate', 'escalation',
  'fail', 'failed', 'failing', 'pass', 'passed', 'late', 'present', 'missed', 'miss', 'skip',
  'shift', 'shifts', 'attendance', 'punctuality', 'punctual', 'arrive', 'notification',
  'notifications', 'unread', 'online', 'offline', 'idle', 'busy', 'feedback', 'version',
  'update', 'changelog', 'speak', 'mute', 'asleep', 'sleep', 'locked',
  'accessibility', 'accessible', 'disability', 'adjustment', 'adjustments', 'accommodation',
  'bullying', 'bully', 'harassment', 'harass', 'intimidate', 'intimidation', 'rumour', 'rumours',
  'rumor', 'rumors', 'complaint', 'complaints', 'complain', 'data protection', 'gdpr',
  'freedom of information', 'foi', 'personal data', 'privacy', 'breach', 'redact', 'redacted',
  'equality', 'diversity', 'discrimination', 'discriminate', 'protected characteristic',
  'victimisation', 'victimization', 'favouritism', 'favoritism', 'e-safety', 'esafety',
  'online safety', 'phishing', 'scam', '2fa', 'two factor', 'impersonation', 'dm',
  'health and safety', 'evacuation', 'virtual emergency', 'safeguarding', 'safeguard',
  'grooming', 'exploitation', 'disclosure', 'vulnerable', 'emergency services', 'whistleblowing',
  'whistle', 'whistleblow', 'retaliation', 'jamie', 'marsay', 'vortex23575', 'founder', 'owner',
  'author', 'discord', 'merit'
];

const TIME_KEYWORDS = [
  'time', 'date', 'today', 'tomorrow', 'yesterday', 'clock', 'timezone', 'time zone',
  'utc', 'gmt', 'bst', 'est', 'edt', 'cst', 'cdt', 'mst', 'pst', 'pdt', 'cet', 'cest', 'aest', 'jst', 'ist',
  'what day', 'day is it', 'month is it', 'year is it', 'current hour', 'how long until', 'countdown',
  'london', 'new york', 'tokyo', 'sydney', 'paris', 'berlin', 'dubai', 'toronto', 'los angeles', 'singapore'
];

const GREETING_PATTERNS = [
  /^(hi|hello|hey|hiya|yo|morning|good morning|afternoon|good afternoon|evening|good evening|goodnight|good night|gn|greetings|sup|what'?s up|howdy|ello|hii+|heyy+|bye|goodbye|see ya|cya|cheers|cool|nice|awesome|great|okay thanks|ok thanks)\b/i,
  /\b(how are you|how's it going|hows it going|how are things|are you awake|are you there|who are you|what are you|who made you|who created you|what can you do|help me|how do you work|thank you|thanks|ty|thx)\b/i,
];

const WORLD_ZONES = [
  { pattern: /\b(utc|gmt|zulu)\b/i, label: 'UTC / GMT', tz: 'UTC' },
  { pattern: /\b(uk|london|britain|england|bst)\b/i, label: 'UK (London)', tz: 'Europe/London' },
  { pattern: /\b(est|edt|new york|ny|eastern)\b/i, label: 'US Eastern (New York)', tz: 'America/New_York' },
  { pattern: /\b(cst|cdt|chicago|central)\b/i, label: 'US Central (Chicago)', tz: 'America/Chicago' },
  { pattern: /\b(pst|pdt|los angeles|la|pacific|california)\b/i, label: 'US Pacific (Los Angeles)', tz: 'America/Los_Angeles' },
  { pattern: /\b(toronto|canada)\b/i, label: 'Canada (Toronto)', tz: 'America/Toronto' },
  { pattern: /\b(cet|cest|paris|france)\b/i, label: 'Europe (Paris)', tz: 'Europe/Paris' },
  { pattern: /\b(berlin|germany)\b/i, label: 'Europe (Berlin)', tz: 'Europe/Berlin' },
  { pattern: /\b(dubai|uae|gst)\b/i, label: 'Dubai (UAE)', tz: 'Asia/Dubai' },
  { pattern: /\b(singapore|sgt)\b/i, label: 'Singapore', tz: 'Asia/Singapore' },
  { pattern: /\b(tokyo|japan|jst)\b/i, label: 'Tokyo (Japan)', tz: 'Asia/Tokyo' },
  { pattern: /\b(sydney|australia|aest|aedt)\b/i, label: 'Sydney (Australia)', tz: 'Australia/Sydney' },
];

function getMyFlightStatus(flight, email) {
  if (!flight || !email) return 'None';
  const safeEmail = email.replace(/\./g, ',');
  const statusMap = flight.staffStatus || {};
  if (statusMap[safeEmail]) return statusMap[safeEmail];
  if (statusMap[email]) return statusMap[email];
  if (Array.isArray(flight.allocatedStaff) && flight.allocatedStaff.includes(email)) return 'Attending';
  return 'Not responded';
}

function formatTimeZone(date, timeZone, use24Hour) {
  try {
    return date.toLocaleTimeString('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: !use24Hour,
    });
  } catch {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: !use24Hour });
  }
}

function formatTimeCountdown(targetDate) {
  const diffMs = targetDate.getTime() - Date.now();
  if (diffMs <= 0) return 'starting now / recently started';
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);
  return `in ${parts.join(' ')}`;
}

function getSanctionPoints(item) {
  if (item?.points !== undefined && item?.points !== null) return Number(item.points) || 0;
  const t = String(item?.type || '').toUpperCase();
  if (t.startsWith('C6')) return 6;
  if (t.startsWith('C5')) return 5;
  if (t.startsWith('C4')) return 4;
  if (t.startsWith('C3')) return 3;
  if (t.startsWith('C2')) return 2;
  return 1;
}

function isSanctionUpcoming(item) {
  if (!item || !isScheduledSanctionType(item.type)) return false;
  if (item.archived || item.courseCompleted || item.detentionPassed) return false;
  const ds = String(item.detentionStatus || '').toLowerCase();
  if (ds === 'passed' || ds === 'failed' || ds === 'completed') return false;
  return true;
}

function formatSanctionLine(item, idx) {
  const dateStr = item.timestamp || item.date ? new Date(item.timestamp || item.date).toLocaleDateString() : 'Recent';
  const statusTag =
    item.detentionStatus === 'Passed' || item.detentionPassed
      ? 'Passed'
      : item.detentionStatus === 'Failed'
        ? 'Failed'
        : item.courseCompleted
          ? 'Course Completed'
          : item.archived
            ? 'Archived'
            : isScheduledSanctionType(item.type)
              ? '**Upcoming / Scheduled**'
              : 'Logged';
  const sched = item.detentionDate
    ? ` • Scheduled: **${item.detentionDate}** at **${formatUpcomingSanctionTime(item.detentionTime, item.type)}**${item.detentionLocation ? ` (${item.detentionLocation})` : ''}`
    : '';
  const appealNote = item.appeal?.text ? ` • Appeal: *${normalizeAppealStatus(item.appeal.status)}*` : '';
  const reasonNote = item.mainMessage ? ` — *"${String(item.mainMessage).slice(0, 75)}${String(item.mainMessage).length > 75 ? '...' : ''}"*` : '';
  return `${idx + 1}. **${item.type || 'Sanction'}** (${dateStr} • ${statusTag})${sched}${appealNote}${reasonNote}`;
}

function getCompletedFlightsTotal(email, flights, flightLogs) {
  if (!email) return 0;
  const normEmail = email.toLowerCase().trim();
  const safeEmail = normEmail.replace(/\./g, ',');
  const ids = new Set();

  (flightLogs || []).forEach(l => {
    const sub = (l.submitterEmail || l.userEmail || '').toLowerCase().trim();
    const copilot = (l.copilotEmail || '').toLowerCase().trim();
    if (l.status === 'Approved' && (sub === normEmail || copilot === normEmail)) {
      ids.add(l.flightId || l.id);
    }
  });

  (flights || []).forEach(f => {
    const rec = f.attendanceRecord || {};
    const mark = rec[safeEmail] || rec[normEmail];
    if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
      ids.add(f.id);
    }
  });

  return ids.size;
}

function getFlightRankBadge(flightsCount) {
  if (flightsCount >= 50) return 'Platinum (50+ flights)';
  if (flightsCount >= 30) return 'Gold (30+ flights)';
  if (flightsCount >= 20) return 'Silver (20+ flights)';
  if (flightsCount >= 10) return 'Bronze (10+ flights)';
  return 'Unranked (<10 flights)';
}

/**
 * Generates Ollo's structured answer + mood + quick action navigation hints.
 * @param {string} rawQuery User question text
 * @param {object} ctx Current AppContext data + userCompletedFlights
 * @returns {{ text: string, mood: 'happy'|'idle'|'thinking'|'talking'|'excited'|'strict', actions?: Array<{label: string, tab?: string, prompt?: string, replayTour?: boolean}>, blocked?: boolean }}
 */
export function askOllo(rawQuery, ctx = {}) {
  const query = (rawQuery || '').trim();
  const q = query.toLowerCase();

  if (!query) {
    return {
      text: "Ask me anything about **Luma Airways**, **Oxton Oportal**, your personal stats/schedule, or the **current time & date**!",
      mood: 'happy',
      actions: [
        { label: 'View Upcoming Flights', tab: 'allocation' },
        { label: 'Take Portal Tour', replayTour: true },
      ],
    };
  }

  const hasTierCode = /\bc[1-8](?:a|b)?s?\b/i.test(q);
  const hasRuleCode = /\b1\.\d{1,2}\.\d{1,2}\b/.test(q);
  const matchedSpecificKeywords = LUMA_OXTON_KEYWORDS.filter(k => {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(q);
  });
  const hasNonOlloLumaKeyword =
    hasTierCode || hasRuleCode || matchedSpecificKeywords.some(k => k !== 'ollo');
  const hasLumaKeyword = hasNonOlloLumaKeyword || matchedSpecificKeywords.includes('ollo');
  const hasTimeKeyword = TIME_KEYWORDS.some(k => q.includes(k));
  const isGreetingOnly = GREETING_PATTERNS.some(re => re.test(q)) && !OFF_TOPIC_PATTERNS.some(re => re.test(q));
  const isBareOlloPing = /^ollo[!?.]*$/i.test(q);
  const isExplicitOffTopic = OFF_TOPIC_PATTERNS.some(re => re.test(q));

  // Hard guardrail: refuse medical, unrelated trivia, or anything outside Luma / Oxton / Time
  if (isExplicitOffTopic && !hasLumaKeyword) {
    return {
      text:
        "I'm unable to assist with anything not relating to **Oxton Oportal** or **Luma Airways** (other than time and date checks). Is there anything else I can help you with?\n\nIf this is about needing time off for health reasons, I can explain how to submit a **Leave of Absence (LOA)**.",
      mood: 'strict',
      blocked: true,
      actions: [
        { label: 'When is the next flight?', prompt: 'When is the next flight?' },
        { label: 'How do I appeal my C4B?', prompt: 'How do I appeal my C4B?' },
      ],
    };
  }

  if (!hasLumaKeyword && !hasTimeKeyword && !isGreetingOnly) {
    return {
      text:
        "I'm unable to assist with anything not relating to **Oxton Oportal** or **Luma Airways** (other than time and date checks). Is there anything else I can help you with?",
      mood: 'strict',
      blocked: true,
      actions: [
        { label: 'When is the next flight?', prompt: 'When is the next flight?' },
        { label: 'What time is it?', prompt: 'What time is it?' },
      ],
    };
  }

  const {
    currentUser,
    activeUsers = [],
    onlineUsers = {},
    busyUsers = {},
    flights = [],
    flightLogs = [],
    events = [],
    meetings = [],
    unavailableDates = [],
    tasks = [],
    infractions = [],
    informalSanctions = [],
    announcements = [],
    documents = [],
    loaRequests = [],
    tickets = [],
    reports = [],
    quotaConfig,
    homeworkConfig,
    userCompletedFlights = 0,
    unseenNotificationsCount = 0,
    use24HourClock = false,
    useLongDateFormat = false,
    showClockBattery = true,
    isDnd = false,
    theme = 'dark',
    siteVersion,
  } = ctx;

  const firstName = currentUser?.firstName || 'there';
  const userEmail = (currentUser?.email || '').toLowerCase().trim();

  // 1. Greeting / Conversational Small Talk / Capabilities
  if ((isGreetingOnly || isBareOlloPing) && !hasNonOlloLumaKeyword && !hasTimeKeyword) {
    if (/\b(thank|ty|thx|cheers)\b/i.test(q)) {
      return {
        text: `You're very welcome, **${firstName}**! Let me know anytime if you need help with flights, policies, sanctions, or anything else in **Oxton Oportal**.`,
        mood: 'excited',
      };
    }
    if (/\b(bye|goodbye|see ya|cya|goodnight|good night|gn)\b/i.test(q)) {
      return {
        text: `Catch you later, **${firstName}**! I'll be right here whenever you need a hand on **Oxton Oportal**.`,
        mood: 'happy',
      };
    }
    if (/\b(how are you|how's it going|hows it going|how are things|are you awake|are you there)\b/i.test(q)) {
      return {
        text: `I'm doing great and wide awake, **${firstName}**! How can I help you today — want to check upcoming flights, Luma policies, your stats, or the time?`,
        mood: 'happy',
        actions: [
          { label: 'Next Flight', prompt: 'When is the next flight?' },
          { label: 'Luma Policies', prompt: 'What policies does Luma Airways have?' },
        ],
      };
    }
    if (/\b(what can you do|help me|how do you work|who are you|what are you|who made you|who created you)\b/i.test(q)) {
      return {
        text: `Hi **${firstName}**! I'm **Ollo**, your **Oxton Oportal & Luma Airways** assistant. You can ask me naturally about:\n• **All Official Luma Airways Policies:** Accessibility, Anti-Bullying, Appeal Review, Attendance & Punctuality, Behaviour (C1–C8), Complaints, Confidentiality, Data Protection & FOI, Equality & Diversity, E-Safety, Health & Safety, Safeguarding, Promotion & Demotion, Suspensions & Exclusions, and Whistle Blowing\n• **Flights, Quotas, Logs & Shift Rules** (arriving **15m early**, 80% / 50m rule, 30m absence notice, voice calls)\n• **Consequences, Detentions (C4A→C4B→C5A), C5B (14d), C6, Rehab, 35-pt Limit & Appeals**\n• **Staff Rules (1.0.1–1.13.1), SPaG, Commands, Flight Rank Badges & Luma Honors (54 Badges)**
• **All Staff Directory** (live status, Honors profiles, calls & confidential staff reporting)\n• **Calendar, Meetings, Events, Blackout Dates, LOAs, Homework, Tasks, Tickets & World Timezones**`,
        mood: 'happy',
        actions: [
          { label: 'Open Flights', tab: 'allocation' },
          { label: 'Luma Policies', tab: 'policies' },
          { label: 'Take Portal Tour', replayTour: true },
        ],
      };
    }
    if (/^(good morning|morning)\b/i.test(q)) {
      return {
        text: `Good morning, **${firstName}**! What can I help you check today in Oxton Oportal?`,
        mood: 'happy',
      };
    }
    if (/^(good afternoon|afternoon)\b/i.test(q)) {
      return {
        text: `Good afternoon, **${firstName}**! How can I help you today?`,
        mood: 'happy',
      };
    }
    if (/^(good evening|evening)\b/i.test(q)) {
      return {
        text: `Good evening, **${firstName}**! What can I help you with tonight?`,
        mood: 'happy',
      };
    }
    return {
      text: `Hi **${firstName}**! Great to see you — what can I help you with today?`,
      mood: 'happy',
      actions: [
        { label: 'Upcoming Flights', tab: 'allocation' },
        { label: 'Luma Policies', prompt: 'What policies does Luma Airways have?' },
      ],
    };
  }

  // 1B. Founder / Policy Owner / Urgent Discord Escalation Contact
  if (
    /\b(jamie|marsay|vortex23575|founder|owner|who owns|who runs luma|who wrote.*polic|policy owner|discord contact)\b/i.test(q) &&
    !/\b(confidential|safeguard|bully|bullying|complaint|appeal|data breach)\b/i.test(q)
  ) {
    return {
      text: `**Luma Airways Leadership & Policy Ownership:**\n• **Founder & Policy Owner:** **Jamie Marsay** (Discord: **\`Vortex23575\`**)\n• **Official Policy Suite (V1, Nov 2026):** Authored and overseen by Jamie Marsay across all Luma Airways Roblox & Discord operations.\n• **How to Contact Management:** For normal staff queries or appeals, use **Support Tickets** inside Oxton Oportal or **Discord Support**. For urgent safeguarding threats, serious harassment/doxxing, or Founder-level escalations, message **Jamie Marsay (\`Vortex23575\`)** directly on Discord.`,
      mood: 'talking',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  // 1C. Official Luma Airways Policy Suite (V1, Nov 2026 — Policy Owner: Jamie Marsay)
  if (/\b(accessibility|accessible|disability|adjustment|adjustments|accommodation|voice.*alternative|text.*instead.*voice)\b/i.test(q)) {
    return {
      text: `**Luma Airways Accessibility Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Core Principles:** Equal participation, respect, flexibility, inclusion, confidentiality, and fairness across all flights, trainings, recruitment, Discord servers, and company platforms.\n• **Reasonable Adjustments:** Management and Flight Hosts/Attendants consider individual adjustments such as **extra time**, **clearer or written instructions**, **breaks during longer activities**, **text alternatives when voice chat isn't possible**, and assistance navigating **Roblox, Discord, or OPortal**.\n• **Staff & Flights:** Adjustments do not remove all core responsibilities, but expectations are reasonably adapted without ridicule or discrimination.\n• **Important Note:** Accumulating **35 Consequence Points** results in removal from the staff team and a **2-month prohibition from rejoining**.\n\nNeed an accessibility adjustment? Open a private **Support Ticket** or message management confidentially.`,
      mood: 'talking',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (/\b(bully|bullying|harass|harassment|intimidat|intimidation|rumour|rumours|rumor|rumors|mockery|provok|coordinated harassment|misuse of authority|false allegation)\b/i.test(q)) {
    return {
      text: `**Luma Airways Anti-Bullying Policy (V1 • Approved 28/11/26 • Review 28/01/27):**\n• **Zero Tolerance:** Luma Airways strictly prohibits bullying, harassment, discrimination, intimidation, spreading rumours, deliberate provocation, coordinated targeting, mockery, or misuse of staff authority.\n• **How to Report:** Report bullying or staff misconduct via **Oxton Oportal** (**Support Tickets** or **Reports**), or contact **Discord Support** / Senior Management. For **urgent threats, doxxing, or severe safety risks**, message **Jamie Marsay (\`Vortex23575\`)** directly on Discord.\n• **Protections:** Complainants and witnesses are protected against retaliation. However, intentionally submitting **false or malicious reports** or fabricated evidence leads to disciplinary action.`,
      mood: 'strict',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Reports', tab: 'reports' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (
    /\b(safeguard|safeguarding|grooming|exploitation|minor|child safety|disclosure|vulnerable|coercion|emergency services|real-world danger)\b/i.test(q)
  ) {
    return {
      text: `**Luma Airways Safeguarding Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Zero Tolerance:** Protecting younger and vulnerable members is a top priority. Grooming, exploitation, sexual harassment, coercion, or pressuring anyone into secrecy is strictly forbidden.\n• **If Someone Makes a Disclosure to Staff:**\n  1. Listen calmly and respectfully without panicking or judging.\n  2. **Never promise secrecy** — explain gently that serious safety concerns must be shared with senior leadership to keep them safe.\n  3. **Do not interrogate, investigate yourself, or act as a counsellor/medical professional.**\n  4. Escalate immediately to **Discord Support**, uninvolved Senior Management, or **Jamie Marsay (\`Vortex23575\`)**.\n• **Immediate Real-World Danger:** Contact **real-world emergency services** or a trusted adult/authority immediately — virtual staff cannot replace real-world emergency support. Precautionary immediate suspensions apply during investigations.`,
      mood: 'strict',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (
    /\b(e-safety|esafety|online safety|phishing|scam|2fa|two factor|impersonat|impersonation|malware|dm boundary|private dm)\b/i.test(q)
  ) {
    return {
      text: `**Luma Airways E-Safety Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Account Security:** Use strong unique passwords, enable **2FA (Two-Factor Authentication)**, and **never share passwords or verification codes** — real Luma management will never ask for them.\n• **Scams & Impersonation:** Watch out for phishing links, fake Roblox/Discord giveaways, and staff impersonators. Zero tolerance for sending malicious files or suspicious links.\n• **DM & Online Boundaries:** Follow **Roblox TOS** and **Discord Guidelines** at all times. Never pressure passengers or staff into private DMs, secrecy, or inappropriate conversations.`,
      mood: 'strict',
      actions: [
        { label: 'Open Reports', tab: 'reports' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (
    /\b(data protection|gdpr|freedom of information|foi|personal data|privacy|data request|data breach|redact|redacted)\b/i.test(q)
  ) {
    return {
      text: `**Data Protection & Freedom of Information Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Principles:** Data is processed fairly, minimally, accurately, and securely (**Luma Airways never requests real-world ID, personal passwords, or payment details**).\n• **Personal Data / FOI Requests:** Because Luma Airways is a private Roblox organisation, the UK **Freedom of Information Act 2000** is not legally binding, but management voluntarily considers reasonable data/FOI requests via **Discord Support** (third-party personal data and security-sensitive records are redacted).\n• **Data Breaches:** Suspected leaks or breaches of staff/OPortal records must be reported immediately to Senior Management or **Jamie Marsay (\`Vortex23575\`)** on Discord.`,
      mood: 'talking',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (
    /\b(equality|diversity|discriminat|discrimination|protected characteristic|victimisation|victimization|favouritism|favoritism)\b/i.test(q)
  ) {
    return {
      text: `**Luma Airways Equality & Diversity Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Equal Treatment:** Everyone is treated with dignity regardless of **race, ethnicity, nationality, sex, gender identity/expression, sexual orientation, religion/belief, disability/accessibility need, age, pregnancy/parental status, socioeconomic background, or language/culture**.\n• **Fair Decisions:** Recruitment, task allocation, disciplinary action, and promotions are strictly **merit-based** — favouritism, bias, and victimisation of anyone raising concerns are strictly prohibited.`,
      mood: 'talking',
      actions: [
        { label: 'Open Policies Page', tab: 'policies' },
        { label: 'Open Support Tickets', tab: 'tickets' },
      ],
    };
  }

  if (/\b(health and safety|health & safety|evacuation|virtual emergency|fire simulation|flight disruption|cancel flight|delay flight)\b/i.test(q)) {
    return {
      text: `**Luma Airways Health & Safety Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Flight & Boarding Safety:** **Flight Hosts** have authority to **delay, pause, cancel, or terminate** disrupted flights if order or safety cannot be maintained.\n• **Cabin Crew / Attendants:** Responsible for passenger guidance, safety demos, and orderly **virtual evacuation instructions** during simulated incidents.\n• **Real-World Boundary:** Virtual fire or emergency simulations in Roblox are strictly roleplay/training and **never replace real-world emergency services**.`,
      mood: 'talking',
      actions: [
        { label: 'Allocation Requests', tab: 'allocation' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (/\b(complaint|complaints|complain|file a complaint|how to complain)\b/i.test(q)) {
    return {
      text: `**Luma Airways Complaints Policy (V1 • Approved 28/11/26 • Review 28/01/27):**\n• **What It Covers:** Concerns about staff, Flight Host, or management conduct, unfair treatment, recruitment/promotion fairness, or how a prior issue was handled.\n• **How to Submit:** Staff can file privately via **Oxton Oportal** (**Support Tickets**), or through **Discord Support** / higher management / **Jamie Marsay (\`Vortex23575\`)** if the complaint involves a senior team member.\n• **Fair Handling:** Complainants are protected from retaliation; however, malicious or fabricated complaints result in disciplinary action.`,
      mood: 'talking',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (/\b(whistleblow|whistle-blow|whistle blow|whistleblowing|whistle)\b/i.test(q)) {
    return {
      text: `**Luma Airways Whistle Blowing Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• Supports staff and members in raising serious concerns in good faith about **misconduct, policy breaches, unsafe practices, or abuse of authority** across Luma Airways without fear of retaliation.\n• Escalate confidentially via **Oxton Oportal Support Tickets**, uninvolved Senior Management, or directly to Founder **Jamie Marsay (\`Vortex23575\` on Discord)**.\n*(Note: The currently imported policy excerpt covers the Title, Introduction & Scope — let leadership know if additional sections should be added.)*`,
      mood: 'talking',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (
    /\b(attendance|punctuality|punctual|15 minutes|10 minutes|4 weeks|four consecutive weeks|when to arrive|arrive for a flight|server unlocks|abandon)\b/i.test(q)
  ) {
    return {
      text: `**Attendance & Punctuality Policy (V1 • Approved 28/11/26 • Review 28/01/27):**\n• **Arrival Time:** Allocated staff must arrive **at least 15 minutes before the server unlocks** (and cancel RSVP **30+ mins beforehand** per Rule 1.3.4 if unable to attend).\n• **Lateness & No-Shows:**\n  - Minor lateness (**under 5 mins**) -> informal reminder or **C1–C2**.\n  - **Over 10 minutes late** or failing to attend an allocated flight without notice -> **C4 Detention** (**C4A** 20m or **C4B** 40m).\n• **Missing Quota:** Failing to meet the weekly flight quota for **4 consecutive weeks** without explanation -> **C4**.\n• **Repeated / Persistent Misses:** Escalate to **C5 Suspension** (**2-day C5A** / **14-day C5B**), or **C6–C8** for persistent misconduct.\n• **Leaving Early:** Abandoning an active flight/session without notice or permission is prohibited.`,
      mood: 'talking',
      actions: [
        { label: 'Allocation Requests', tab: 'allocation' },
        { label: 'Submit an LOA', tab: 'loa' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (/\b(appeal review|grounds.*appeal|how long.*appeal|appeal deadline|7 days|seven days|upheld|partially upheld|pause suspension|independent reviewer)\b/i.test(q)) {
    return {
      text: `**Luma Airways Appeal Review Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Timeframe:** Appeals should normally be submitted within **7 days** of receiving the sanction (late appeals require a reasonable explanation).\n• **Accepted Grounds:** Inaccurate/incomplete information, new relevant evidence, procedural unfairness, disproportionate consequence, reviewer bias/conflict of interest, or genuine mitigating circumstances.\n• **Where to Submit:** Staff appeal through **My Consequences** or **Support Tickets** on Oxton Oportal (**staff-only**); non-staff/passengers or senior escalations use **Discord Support**, uninvolved Senior Management, or **Jamie Marsay (\`Vortex23575\`)**.\n• **Possible Outcomes:** *Upheld*, *Partially Upheld*, *Rejected*, or *Further Investigation Required*.\n• **Suspension Rule:** Filing an appeal does **not automatically pause** an active suspension unless management chooses to suspend it pending review.`,
      mood: 'talking',
      actions: [
        { label: 'Go to My Consequences', tab: 'infractions' },
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (/\b(behaviour policy|behavior policy|principles|clarity|immediacy)\b/i.test(q)) {
    return {
      text: `**Luma Airways Behaviour Policy (V1 • Approved 26/11/26 • Review 26/01/27):**\n• **Core Expectations:** Built around **Clarity, Immediacy, Respect, and Accept** — alongside fair, proportionate decisions across Roblox flights, trainings, and Discord.\n• **Consequence Scale (C1–C8):**\n  - **C1–C2:** Formal warning • **C3:** Informal action + post-flight meeting with Flight Host\n  - **C4:** Mandatory detention (**C4A** 20m / **C4B** 40m)\n  - **C5:** Flight dismissal + platform suspension (**C5A** = 2 days, **C5B** = 14 days)\n  - **C6:** Mandatory formal Senior Management meeting + **40m detention** + **2-day suspension** (missing meeting escalates to **C7**)\n  - **C7:** Permanent removal from the staff team • **C8:** Permanent removal from all Luma Airways platforms\n• **35-Point Cap:** Reaching **35 Consequence Points** results in removal from staff and a **2-month prohibition from rejoining**.`,
      mood: 'talking',
      actions: [
        { label: 'My Consequences', tab: 'infractions' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  if (/\b(exclusion|exclusions|ban evasion|alt account|precautionary)\b/i.test(q) || (/\balt\b/i.test(q) && /\b(ban|suspend|suspension|evade|account)\b/i.test(q))) {
    return {
      text: `**Suspensions & Exclusions Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Sanction Durations:** **C5A** = **2-day** suspension • **C5B** = **14-day** suspension • **C6** = Senior Management meeting + **40m detention** + **2-day suspension** • **C7** = permanent staff removal • **C8** = permanent all-platform exclusion (Roblox, Discord, communities).\n• **Precautionary Suspensions:** Management may impose an immediate temporary suspension while investigating serious allegations or safety risks.\n• **Ban Evasion:** Using alternate accounts (**alts**) or bypassing a suspension/exclusion is strictly prohibited and triggers escalated permanent sanctions.\n• **Return Note:** Completing a suspension requires **8-step Rehabilitation** in OPortal and does not automatically restore all previous roles or permissions.`,
      mood: 'strict',
      actions: [
        { label: 'My Consequences', tab: 'infractions' },
        { label: 'Open Policies Page', tab: 'policies' },
      ],
    };
  }

  // 2. Specific Operational Luma Rules (Commands, SPaG, AFK, Trainees, Reapply, Exclusivity, Confidentiality)
  if (
    hasRuleCode ||
    /\b(command|commands|whisper|spag|grammar|spelling|advertising|advertise|afk|trainee|trainees|reapply|resign|resigned|leaking|leak|exclusivity|recreation|1\.0\.|1\.1\.|1\.2\.|1\.3\.|1\.4\.|1\.5\.|1\.6\.|1\.7\.|1\.8\.|1\.9\.|1\.10\.|1\.11\.|1\.12\.|1\.13\.)\b/i.test(q)
  ) {
    if (/\b(command|commands|whisper)\b/i.test(q) || /\b1\.0\.3|1\.4\./.test(q)) {
      return {
        text: `**Luma Airways Admin Command Rules (1.0.3 & 1.4.1–1.4.4):**\n• Never run commands visibly in public chat where passengers can see them — use the **Command bar**, **/e [command]**, or **whisper** to another staff member.\n• **Never type "me"** — always type your own username.\n• For non-urgent commands, type **6+ letters** of the username (preferably the full username).\n• Unrealistic / harmful commands (**speed, jheight, flying, r15**, etc.) on users are forbidden unless instructed.`,
        mood: 'talking',
        actions: [{ label: 'Open Luma Policies', tab: 'policies' }],
      };
    }
    if (/\b(trainee|trainees)\b/i.test(q) || /\b1\.9\./.test(q)) {
      return {
        text: `**Trainee Staff Rules (1.9.1 – 1.9.3):**\n• Trainees are limited to **1 role** and **2 user pings per day** for requests.\n• Trainees are hired temporarily and must stay "fit for staff" (**adequate device, speed & competency, and SPaG**).`,
        mood: 'talking',
        actions: [{ label: 'Open Luma Policies', tab: 'policies' }],
      };
    }
    if (/\b(afk)\b/i.test(q) || /\b1\.5\.1\b/.test(q)) {
      return {
        text: `**Going AFK (Rule 1.5.1):** If you need to step away / go AFK at any point during operations, you must inform your **department manager** with adequate notice.`,
        mood: 'talking',
        actions: [{ label: 'Open Messages', tab: 'staffChat' }],
      };
    }
    if (/\b(reapply|resign|resigned|cooldown)\b/i.test(q) || /\b1\.10\.1\b/.test(q)) {
      return {
        text: `**Resigning & Reapplying (Rule 1.10.1 & 1.8.2):**\n• If you resign or are terminated, you must wait **7 days** before reapplying.\n• Terminations may be appealed through a **Support Ticket** or by messaging senior management.`,
        mood: 'talking',
        actions: [{ label: 'Open Support Tickets', tab: 'tickets' }],
      };
    }
    if (/\b(leaking|leak|confidential|confidentiality|former staff|after leaving|oportal screenshot|recreation|exclusivity|advertising|advertise)\b/i.test(q) || /\b1\.(0\.4|6\.1|12\.|13\.)/.test(q)) {
      return {
        text: `**Confidentiality Policy (V1 • Approved 29/11/26), Advertising & Exclusivity:**\n• **Confidentiality (Section 16 — Applies During & After Leaving):** Never share or screenshot **Oxton Oportal** pages/credentials, staff records, discipline/appeals, management discussions, unreleased schedules, exams, or manuals with non-staff or external parties. Confidentiality continues even **after leaving Luma Airways**.\n• **Report Leaks:** Report suspected leaks or breaches immediately via **Discord Support**, Senior Management, or **Jamie Marsay (\`Vortex23575\`)**.\n• **No Advertising (1.0.4):** Promoting external groups/services in Luma Roblox games or chats is forbidden.\n• **Exclusivity (1.13.1):** Staff cannot work for or own another Roblox recreation of Luma (72 hours notice is given if violated).`,
        mood: 'strict',
        actions: [
          { label: 'Open Luma Policies', tab: 'policies' },
          { label: 'Open Support Tickets', tab: 'tickets' },
        ],
      };
    }
    return {
      text: `**Core Luma Airways Conduct Rules:**\n• **SPaG Required (1.0.1):** Proper spelling, punctuation, and grammar are required at all times on flights, events, and chats.\n• **No Discussing Infractions (1.1.1–1.1.2):** Do not discuss infractions with other staff — dispute them privately in a **Support Ticket**.\n• **No Promotion Hinting (1.1.3):** Hinting for a promotion of any kind results in an automatic strike.\n• **Zero Tolerance (1.0.6 / 1.0.8):** Violating Roblox/Discord TOS or any discrimination/threats results in immediate termination.`,
      mood: 'talking',
      actions: [{ label: 'Open Luma Policies', tab: 'policies' }],
    };
  }

  // 3. Failure / Escalation Rules (e.g. "What happens if I fail to complete my C4?")
  if (
    /\b(fail|failed|failing|miss|missed|skip|skipping)\b/i.test(q) &&
    /\b(c[1-8](?:a|b)?s?|detention|detentions|consequence|consequences|sanction|sanctions|course|behavioral|behavioural|rehab|rehabilitation)\b/i.test(q)
  ) {
    if (/\bc4a\b/i.test(q)) {
      return {
        text: `**What happens if you fail or miss a C4A (20m Detention)?**\n• The C4A detention is marked **Failed**.\n• It **automatically escalates to a C4B (40m Detention)** scheduled for the next day (**17:15 – 17:55 UK** in Hall).\n• You gain **+4 more consequence points** (8 total on the 35-pt Consequence Board).\n\nIf you know beforehand you can't make it, open a **Support Ticket** to ask for a reschedule!`,
        mood: 'strict',
        actions: [
          { label: 'Open Support Tickets', tab: 'tickets' },
          { label: 'My Consequences', tab: 'infractions' },
        ],
      };
    }
    if (/\bc4b\b/i.test(q)) {
      return {
        text: `**What happens if you fail or miss a C4B (40m Detention)?**\n• The C4B detention is marked **Failed**.\n• It **automatically escalates to a C5A (2-Day / 48-hour Suspension)**.\n• That adds **+5 sanction points** to your record and suspends portal access until expired/lifted + **Rehabilitation** (8 modules) is completed.\n\nHave a valid scheduling conflict? Open a **Support Ticket** beforehand to request a reschedule!`,
        mood: 'strict',
        actions: [
          { label: 'Open Support Tickets', tab: 'tickets' },
          { label: 'My Consequences', tab: 'infractions' },
        ],
      };
    }
    return {
      text: `**What happens if you fail to complete a C4 Detention (or Course)?**\n• **Failing/missing a C4A (20m Detention):** Marks it Failed, **auto-escalates to a C4B (40m Detention)** the next day (**17:15 – 17:55 UK** in Hall), and adds **+4 consequence points**.\n• **Failing/missing a C4B (40m Detention):** Marks it Failed and **auto-escalates to a C5A (2-Day / 48h Suspension)** (+5 consequence points) requiring **8-step Rehabilitation** afterward.\n• **C6 Behavioral Course (17:15 – 18:00 UK):** Must be unlocked by an admin and completed.\n\n**Tip:** Open a **Support Ticket** before detention starts if you need a reschedule!`,
      mood: 'strict',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
        { label: 'My Consequences', tab: 'infractions' },
      ],
    };
  }

  // 4. Appeal & Consequence Questions (Live Records, Upcoming vs Past, Tier Scale C1-C8, Rehab, Suspension)
  if (
    /\b(appeal|appeals|appealing|c[1-8](?:a|b)?s?|ban|banned|consequence|consequences|infraction|infractions|sanction|sanctions|detention|detentions|behavioral|behavioural|suspension|suspensions|suspended|rehabilitation|rehab|strike|strikes|disciplinary|trouble|record|records|reschedule|termination|terminate|fired|35 points|hall)\b/i.test(q) ||
    /\b(infraction|sanction|consequence) points\b/i.test(q)
  ) {
    const myInfractions = (infractions || []).filter(i => (i.staffEmail || '').toLowerCase().trim() === userEmail);
    const myInformal = (informalSanctions || []).filter(i => (i.staffEmail || '').toLowerCase().trim() === userEmail);
    const allMine = [...myInfractions, ...myInformal].sort(
      (a, b) => new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0)
    );
    const totalPoints = allMine.reduce((sum, item) => sum + getSanctionPoints(item), 0);

    const tierMatch = q.match(/\b(c[1-8](?:a|b)?)s?\b/i);
    const queriedTier = tierMatch ? tierMatch[1].toUpperCase() : null;
    const mentionsC4b = /\bc4bs?\b/i.test(q);
    const mentionsAppeal = /\bappeal|appeals|appealing|dispute|contest|remove|clear\b/i.test(q);
    const asksUpcoming = /\b(upcoming|scheduled|pending|active|due|next|left|need to do|do i have|have i got|any|check|list|show)\b/i.test(q);
    const asksMeaning = /\b(what'?s|what is|what does|what are|mean|meaning|how long|scale|explain|tell me about|difference|rule|threshold|how does|where is)\b/i.test(q);

    if (/\breschedule\b/i.test(q)) {
      return {
        text: `If you cannot attend a scheduled **C4A / C4B Detention** or **C6 Behavioral Course** (default **17:15 UK** in Hall), open a **Support Ticket** before it starts so management can move the date cleanly without failing it.`,
        mood: 'talking',
        actions: [
          { label: 'Open Support Tickets', tab: 'tickets' },
          { label: 'My Consequences', tab: 'infractions' },
        ],
      };
    }

    if (/\b(termination|terminate|fired|35 points|rejoin|2 months|two months)\b/i.test(q)) {
      return {
        text: `On the **Consequence Board**, consequence points accumulate toward a **35-point limit**:\n• C1 = 1 pt • C2 = 2 pts • C3 = 3 pts • C4A/C4B = 4 pts • C5 = 5 pts • C6 = 6 pts.\n\nReaching **35 Consequence Points** results in **removal from the staff team and a 2-month prohibition from rejoining**. Your current sanction score: **${totalPoints} / 35** (${totalPoints === 0 ? 'Clean Standing' : totalPoints >= 28 ? 'Near Limit' : 'Active Standing'}).`,
        mood: totalPoints >= 28 ? 'strict' : 'talking',
        actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
      };
    }

    if (/\b(rehab|rehabilitation)\b/i.test(q)) {
      return {
        text: `**Post-Suspension Rehabilitation:**\n• Required whenever a **C5 Suspension** expires or is unsuspended by management.\n• Consists of **8 modules**: *Respect, Accountability, Responsibility, Determination, Professionalism, Integrity, Rule Consequences,* and *Reflection & Reinstatement Agreement*.\n• Each page has a **10-second reading timer** before unlocking Next, followed by your final acknowledgment.`,
        mood: 'talking',
        actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
      };
    }

    if (/\b(suspend|suspended|suspension|suspensions)\b/i.test(q) && !asksMeaning) {
      const isSuspended = currentUser?.suspendedUntil && new Date(currentUser.suspendedUntil).getTime() > Date.now();
      return {
        text: isSuspended
          ? `Your account has an active **C5 Suspension** until **${new Date(currentUser.suspendedUntil).toLocaleString()}**${currentUser.suspendedReason ? ` (*${currentUser.suspendedReason}*)` : ''}. You can submit a **Suspension Appeal** (minimum 10 characters) right on the suspension screen.`
          : `You are **not suspended** right now.\n• **C5A (2 Days / 48h)** or **C5B (14 Days)** suspensions dismiss you from any ongoing flight, suspend all Luma platform access, add **5 consequence points**, allow a **Suspension Appeal** (normally within **7 days**), and require **8-step Rehabilitation** afterward. Ban evasion via alt accounts is strictly prohibited.`,
        mood: isSuspended ? 'strict' : 'happy',
        actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
      };
    }

    if (asksMeaning && !mentionsAppeal && !/\b(do i|have i|my)\b/i.test(q)) {
      if (/\bc7\b/i.test(q) && /\bc8\b/i.test(q)) {
        return {
          text: `**C7 & C8 Permanent Tiers (Behaviour & Suspensions Policies):**\n• **C7:** **Permanent removal from the Luma Airways staff team** (authorized by Senior Management; appealable within 7 days).\n• **C8:** **Permanent exclusion/removal from all Luma Airways platforms**, Roblox experiences/groups, Discord servers, and communities.`,
          mood: 'strict',
          actions: [
            { label: 'Luma Policies', tab: 'policies' },
            { label: 'Support Tickets', tab: 'tickets' },
          ],
        };
      }
      if (/\bc7\b/i.test(q)) {
        return {
          text: `**What is a C7?**\nA **C7** is **permanent removal from the Luma Airways staff team** (authorized by Senior Management, appealable via Discord Support / uninvolved Senior Management within 7 days).`,
          mood: 'strict',
          actions: [
            { label: 'Luma Policies', tab: 'policies' },
            { label: 'Support Tickets', tab: 'tickets' },
          ],
        };
      }
      if (/\bc8\b/i.test(q)) {
        return {
          text: `**What is a C8?**\nA **C8** is **permanent removal from all Luma Airways platforms**, including Roblox groups/experiences, Discord servers, and community spaces.`,
          mood: 'strict',
          actions: [
            { label: 'Luma Policies', tab: 'policies' },
            { label: 'Support Tickets', tab: 'tickets' },
          ],
        };
      }
      if (/\bc6\b/i.test(q) || /\bbehavioral|behavioural\b/i.test(q)) {
        return {
          text: `**C6 Behavioral Course & Consequence (6 Consequence Points):**\n• **Official Behaviour Policy:** Consists of a **mandatory formal meeting with Senior Management + a mandatory 40-minute detention + a 2-day suspension**. Failing to attend the formal meeting escalates directly to **C7**.\n• **In Oxton Oportal:** The **C6 Behavioral Course** runs **45 minutes** (**17:15 – 18:00 UK**, unlocked by an admin) covering 4 Luma Policy & Ethics modules + quiz.`,
          mood: 'talking',
          actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
        };
      }
      return {
        text: `**Luma Airways Consequence Scale (C1–C8 • 35-Point / 2-Month Limit):**\n• **C1 / C2 Formal Warnings:** 1–2 consequence pts\n• **C3 Informal Sanction:** 3 consequence pts + **post-flight meeting with Flight Host**\n• **C4A Detention:** 4 consequence pts — **20m Detention** (**17:15–17:35 UK** in Hall)\n• **C4B Detention:** 4 consequence pts — **40m Detention** (**17:15–17:55 UK** in Hall)\n• **C5 Suspension:** 5 consequence pts — **2-Day (C5A)** or **14-Day (C5B)** platform suspension + Rehabilitation\n• **C6:** 6 consequence pts — **Formal Senior Management meeting + 40m detention + 2-day suspension** *(fail meeting -> **C7**)* & OPortal Behavioral Course\n• **C7:** **Permanent removal from the staff team**\n• **C8:** **Permanent exclusion from all Luma Airways platforms**\n\nEscalations: **Failing C4A** -> **C4B**; **failing C4B** -> **2-Day C5A**. Reaching **35 points** = removed & **banned from rejoining for 2 months**.`,
        mood: 'talking',
        actions: [
          { label: 'My Consequences', tab: 'infractions' },
          { label: 'Luma Policies', tab: 'policies' },
        ],
      };
    }

    if (mentionsAppeal) {
      const matchingC4b = myInfractions.filter(i => (i.type || '').toLowerCase().includes('c4b') || (i.type || '').toLowerCase().includes('40m'));
      let extraStatus = '';
      if (mentionsC4b) {
        if (matchingC4b.length > 0) {
          const latest = matchingC4b[0];
          const appealState = latest.appeal?.text ? `Your current appeal status is **${normalizeAppealStatus(latest.appeal.status)}**.` : 'You haven’t submitted an appeal on this record yet.';
          extraStatus = `\n\n📌 **Your Latest C4B:** Logged on **${new Date(latest.timestamp || latest.date).toLocaleDateString()}**${latest.detentionDate ? ` (Detention: ${latest.detentionDate} at ${formatUpcomingSanctionTime(latest.detentionTime, latest.type)})` : ''}. ${appealState}`;
        } else {
          extraStatus = `\n\n📌 I checked your record and you don't currently have a **C4B** logged (total points: **${totalPoints} / 35**).`;
        }
      }

      const tierNote = mentionsC4b
        ? '**What is a C4B?** A **40-minute Staff Detention (4 sanction points)** held **17:15–17:55 UK** in Hall.'
        : 'Sanction points scale from **C1 (1 pt)** up to **C6 Behavioral Course (6 pts)**, with termination at **35 points**.';

      return {
        text: `${tierNote}\n\n**How to Appeal in Oxton Oportal:**\n1. Open **My Consequences** from Home.\n2. Find the consequence card and click **Appeal Consequence**.\n3. Write a calm, factual explanation and submit.\n4. Track its live status (**Pending → In Review → Escalated / Declined**) and read admin replies right on the card.\n\n*(Per Rule 1.1.2: Never discuss infractions with other staff — use appeals or private Support Tickets.)*${extraStatus}`,
        mood: 'talking',
        actions: [
          { label: 'Go to My Consequences', tab: 'infractions' },
          { label: 'Open Support Tickets', tab: 'tickets' },
        ],
      };
    }

    const activeUpcoming = allMine.filter(isSanctionUpcoming);
    const onlyUpcomingRequested = /\b(upcoming|scheduled|pending|active|due|next|left|need to do)\b/i.test(q);

    if (queriedTier) {
      const tierAll = allMine.filter(item => {
        const typeStr = String(item.type || '').toUpperCase();
        return typeStr.startsWith(queriedTier) || typeStr.includes(queriedTier);
      });
      const tierUpcoming = tierAll.filter(isSanctionUpcoming);

      if (onlyUpcomingRequested) {
        if (tierUpcoming.length === 0) {
          const pastNote = tierAll.length > 0
            ? ` (You do have **${tierAll.length}** completed/past ${queriedTier} record(s) in your history.)`
            : '';
          return {
            text: `No — you have **0 upcoming ${queriedTier} sanctions** scheduled right now.${pastNote} Overall record: **${allMine.length}** item(s), **${totalPoints} / 35** sanction points.`,
            mood: 'happy',
            actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
          };
        }

        const preview = tierUpcoming.slice(0, 4).map((item, idx) => formatSanctionLine(item, idx)).join('\n');
        return {
          text: `Yes — you have **${tierUpcoming.length} upcoming ${queriedTier} sanction(s)** scheduled (overall: **${totalPoints} / 35** sanction pts):\n${preview}\n\nMake sure to attend on time (default **17:15 UK** in Hall) so it doesn't escalate — or open a **Support Ticket** beforehand to reschedule.`,
          mood: 'talking',
          actions: [
            { label: 'Open My Consequences', tab: 'infractions' },
            { label: 'Request Reschedule (Ticket)', tab: 'tickets' },
          ],
        };
      }

      if (tierAll.length === 0) {
        return {
          text: `You currently have **0 ${queriedTier} sanctions** logged on your account (overall record: **${allMine.length}** item(s), **${totalPoints} / 35** points).`,
          mood: 'happy',
          actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
        };
      }

      const preview = tierAll.slice(0, 4).map((item, idx) => formatSanctionLine(item, idx)).join('\n');
      return {
        text: `You have **${tierAll.length} ${queriedTier} sanction(s)** on your record (**${tierUpcoming.length} upcoming/active**, total: **${totalPoints} / 35** sanction pts):\n${preview}`,
        mood: 'talking',
        actions: [
          { label: 'Open My Consequences', tab: 'infractions' },
          { label: 'Open Support Tickets', tab: 'tickets' },
        ],
      };
    }

    if (/\b(detention|detentions|behavioral|behavioural|course|courses)\b/i.test(q) || (onlyUpcomingRequested && asksUpcoming)) {
      if (activeUpcoming.length === 0) {
        return {
          text: `You have **0 upcoming detentions or behavioral courses** scheduled right now! Your overall record has **${allMine.length}** logged item(s) totaling **${totalPoints} / 35** sanction points.`,
          mood: 'happy',
          actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
        };
      }
      const list = activeUpcoming.slice(0, 4).map((item, idx) => formatSanctionLine(item, idx)).join('\n');
      return {
        text: `You have **${activeUpcoming.length} upcoming scheduled sanction(s)** (total: **${totalPoints} / 35** sanction pts):\n${list}`,
        mood: 'talking',
        actions: [
          { label: 'Open My Consequences', tab: 'infractions' },
          { label: 'Open Support Tickets', tab: 'tickets' },
        ],
      };
    }

    return {
      text: `You currently have **${allMine.length}** logged consequence item(s) totaling **${totalPoints} / 35** sanction points.${activeUpcoming.length > 0 ? ` You have **${activeUpcoming.length}** upcoming scheduled sanction(s).` : ' You have **0 upcoming detentions** right now.'}\n\n• **C1 / C2 Warnings:** 1–2 pts • **C3:** 3 pts\n• **C4A (20m) / C4B (40m) Detention:** 4 pts\n• **C5 Suspension:** 5 pts • **C6 Behavioral Course:** 6 pts\n• **C7:** Ban from becoming staff • **C8:** Ban from all Luma services`,
      mood: 'talking',
      actions: [{ label: 'Open My Consequences', tab: 'infractions' }],
    };
  }

  // 5. Flight Logs, Why Flight Missing in Logbook, Missed Flight Notice, Quota & Register Rules
  if (/\b(quota|quotas|completed flights|how many flights|flight progress|flight log|flight logs|logbook|photo proof|80%|50 minutes|30 minutes|missed flight|miss a flight|skip a flight|flight register|register|late|present|locked)\b/i.test(q)) {
    if (/\b(miss|missed|skip|30 minutes)\b/i.test(q)) {
      return {
        text: `**Flight Cancellation & Missed Flight Rules:**\n• Per **Rule 1.3.4**, if you reacted/allocated to a flight and cannot attend, you **MUST notify your team leader at least 30 minutes before departure** (failing to do so can result in a strike).\n• Always switch your RSVP to **Absent** (a reason is required) in **Allocation Requests** before the flight locks.\n• An unexcused missed flight without an active **approved LOA** deducts **-2 staff points**.`,
        mood: 'talking',
        actions: [
          { label: 'Open Allocation Requests', tab: 'allocation' },
          { label: 'Submit an LOA', tab: 'loa' },
        ],
      };
    }

    if (/\b(flight log|flight logs|logbook|photo proof|80%|50 minutes)\b/i.test(q)) {
      const myLogs = (flightLogs || []).filter(l => (l.submitterEmail || l.userEmail || '').toLowerCase().trim() === userEmail);
      const pendingLogs = myLogs.filter(l => l.status === 'Pending').length;
      const approvedLogs = myLogs.filter(l => l.status === 'Approved').length;
      return {
        text: `**How Flight Logs Work (Rules 1.3.2 & 1.11.1–1.11.3):**\n• **Why a flight appears in the dropdown:** Only flights that are **Locked or Register Submitted** AND where you were marked **Present or Late** appear.\n• **Timing & Attendance:** You must have attended **at least 80% of the flight** and **never submit a log before 50 minutes** (early/short logs get deleted, and repeated abuse causes a strike or termination for forging).\n• **Proof & Co-Pilot:** Upload **photo proof** (auto-compressed) and optionally credit a co-pilot. Approved logs award **+7 pts** & **+1 quota credit**.\n\nYour stats: **${myLogs.length}** submitted (**${approvedLogs} approved**, **${pendingLogs} pending review**).`,
        mood: 'talking',
        actions: [{ label: 'My Performance', tab: 'performance' }],
      };
    }

    if (/\b(locked)\b/i.test(q)) {
      return {
        text: `When a flight is **Locked** by an admin in **Allocation Requests**, RSVP buttons (**Attending / Not Yet Decided / Absent**) are disabled for staff so the host can finalize the **Flight Register**. Contact management via **Support Ticket** or Discord/chat if you need an urgent last-minute change.`,
        mood: 'talking',
        actions: [{ label: 'Open Allocation Requests', tab: 'allocation' }],
      };
    }

    if (/\b(register|late|present)\b/i.test(q) && /\b(flight|quota|credit)\b/i.test(q)) {
      return {
        text: `When a host submits the **Flight Register**, both **Present** and **Late** marks count toward your **3-flight quota** and your verified completed flight count. Being marked **Absent** does not grant quota credit.`,
        mood: 'talking',
        actions: [{ label: 'Open Allocation Requests', tab: 'allocation' }],
      };
    }

    const target = 3;
    const done = Number(userCompletedFlights) || 0;
    const remaining = Math.max(0, target - done);
    const resetLabel = quotaConfig?.lastResetDate ? new Date(quotaConfig.lastResetDate).toLocaleDateString() : 'this period';
    return {
      text:
        done >= target
          ? `Nice work! Your **Flight Quota** is complete at **${done} / ${target} flights** since ${resetLabel}. ✓`
          : `You have completed **${done} / ${target} flights** since ${resetLabel}. You need **${remaining} more verified flight${remaining === 1 ? '' : 's'}** (marked Present/Late on a submitted Flight Register or via an approved Flight Log) to hit 100%.`,
      mood: done >= target ? 'excited' : 'talking',
      actions: [
        { label: 'View Allocation Requests', tab: 'allocation' },
        { label: 'My Performance', tab: 'performance' },
      ],
    };
  }

  // 6. Honors & Badges System (replaced old points / Staff of the Week)
  if (/\b(honor|honors|honour|honours|teamwork|self-disciplined|awesome attender|remembrance)\b/i.test(q) || (/\b(earn|get|request)\b/i.test(q) && /\b(badge|badges)\b/i.test(q))) {
    const myHonors = getUserHonorsList(currentUser);
    const badgeNames = myHonors
      .slice(0, 5)
      .map(h => getBadgeById(h.badgeId)?.name)
      .filter(Boolean)
      .join(', ');
    return {
      text: `**Luma Airways Honors & Badges (${HONORS_CATALOG.length} Available Badges):**\nThe old staff points & Staff of the Week system has been replaced with **Honors**!\n• **How It Works:** Open **Honors** from Home to view **Your Statistics**, your **Recently Awarded** crest, **Awarded Badges**, **Requested Badges**, and **Available Badges** (like *Awesome Attender*, *Health & Safety Expert*, *Teamwork*, *Self-disciplined*, *Safeguarding Guardian*, *Cabin Care*, and more).\n• **Requesting Badges:** Click any available badge to read its criteria and submit a request explaining how you demonstrated it. Admins review requests and award badges in **Admin Dashboard → Honors**.\n• **Showcase:** Every Honors badge you receive appears automatically next to your **profile in All Staff** and beside your **name on Home**!\n\nYour Honors earned so far: **${myHonors.length} / ${HONORS_CATALOG.length}**${badgeNames ? ` (*${badgeNames}*${myHonors.length > 5 ? ', ...' : ''})` : ''}.`,
      mood: 'excited',
      actions: [
        { label: 'Open Honors', tab: 'honors' },
        { label: 'View All Staff', tab: 'allStaff' },
      ],
    };
  }

  if (/\b(earn|get|gain|lose|deduct|deduction|how do points|points work|point reset|leaderboard|staff of the week|sotw|medal|medals)\b/i.test(q)) {
    return {
      text: `The **Staff Points, Leaderboard & Staff of the Week** system has been retired! 🎉\n\nOxton Oportal now uses **Honors** — where you can earn and request **${HONORS_CATALOG.length} official Luma Airways badges** (*Awesome Attender*, *Health & Safety Expert*, *Teamwork*, *Self-disciplined*, etc.), and awarded badges show right next to your name on **Home** and on **All Staff**.\n*(Note: Consequence Board points 0–35 still apply strictly to disciplinary sanctions C1–C6.)*`,
      mood: 'happy',
      actions: [
        { label: 'Open Honors', tab: 'honors' },
        { label: 'My Performance', tab: 'performance' },
      ],
    };
  }

  // 7. Upcoming / Next Flight & Shift Allocation Questions + Flight Crew Voice Calls
  if (/\b(flight|flights|allocation|allocate|next flight|upcoming flight|schedule|flying|server link|host|shift|shifts|rsvp|attending|crew)\b/i.test(q)) {
    const cutoff = Date.now() - 4 * 60 * 60 * 1000;
    const upcoming = (flights || [])
      .map(f => ({ flight: f, timing: formatFlightForViewer(f), utcDate: getFlightUtcDate(f) }))
      .filter(item => {
        if (item.utcDate) return item.utcDate.getTime() >= cutoff;
        const fallback = new Date(`${item.flight.date}T${item.flight.time || '00:00'}`).getTime();
        return !isNaN(fallback) && fallback >= cutoff;
      })
      .sort((a, b) => (a.utcDate?.getTime() || 0) - (b.utcDate?.getTime() || 0));

    if (upcoming.length === 0) {
      return {
        text: "There are **no upcoming flights** scheduled in Oxton Oportal right now. Check **Allocation Requests** or **Calendar** later for new postings!",
        mood: 'idle',
        actions: [
          { label: 'Allocation Requests', tab: 'allocation' },
          { label: 'Open Calendar', tab: 'calendar' },
        ],
      };
    }

    const myAttending = upcoming.filter(item => getMyFlightStatus(item.flight, currentUser?.email) === 'Attending');
    const next = upcoming[0];
    const myStatus = getMyFlightStatus(next.flight, currentUser?.email);
    const countdown = next.utcDate ? formatTimeCountdown(next.utcDate) : '';
    const listPreview = upcoming
      .slice(0, 3)
      .map((item, idx) => {
        const st = getMyFlightStatus(item.flight, currentUser?.email);
        return `${idx + 1}. **${item.flight.flightCode}** — ${item.timing.date} at **${item.timing.time} ${item.timing.timezone}** (${item.flight.location || 'TBD'}) • Status: *${st}*`;
      })
      .join('\n');

    return {
      text: `The next flight is **${next.flight.flightCode}** at **${next.flight.location || 'TBD'}** (${next.timing.date}, **${next.timing.time} ${next.timing.timezone}**${countdown ? ` — *${countdown}*` : ''}).\nHost: **${next.flight.host || 'Staff'}** • Your response: **${myStatus}**${myAttending.length > 0 ? ` • Attending upcoming: **${myAttending.length}**` : ''}\n\n${upcoming.length > 1 ? `**Upcoming Schedule (${upcoming.length} total):**\n${listPreview}\n\n*(Tip: Open any unlocked flight card in **Allocation Requests** to join the Roblox link or start a **Flight Crew Voice Call**.)*` : 'Remember to mark yourself **Attending** or **Absent** (with a reason) in Allocation Requests!'}`,
      mood: 'excited',
      actions: [
        { label: 'Open Allocation Requests', tab: 'allocation' },
        { label: 'Open Calendar', tab: 'calendar' },
      ],
    };
  }

  // 8. Time, Date & World Timezone Questions
  if (hasTimeKeyword) {
    const now = new Date();
    const matchedZone = WORLD_ZONES.find(z => z.pattern.test(q));
    const localTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: !use24HourClock });
    const utcTime = formatTimeZone(now, 'UTC', true);
    const ukTime = formatTimeZone(now, 'Europe/London', use24HourClock);
    const estTime = formatTimeZone(now, 'America/New_York', use24HourClock);
    const longDate = formatCustomLongDate(now);

    if (matchedZone) {
      const requestedTime = formatTimeZone(now, matchedZone.tz, use24HourClock);
      const requestedDate = now.toLocaleDateString('en-GB', {
        timeZone: matchedZone.tz,
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return {
        text: `Current time in **${matchedZone.label}**: **${requestedTime}** (${requestedDate})\n• **Your Local Time:** **${localTime}** (${longDate})\n• **UTC / GMT:** **${utcTime}**`,
        mood: 'talking',
        actions: [
          { label: 'Check Upcoming Flights', tab: 'allocation' },
          { label: 'Open Calendar', tab: 'calendar' },
        ],
      };
    }

    return {
      text: `Here is the current time right now:\n• **Your Local Time:** **${localTime}** (${longDate})\n• **UTC / GMT:** **${utcTime}**\n• **UK (London):** **${ukTime}**\n• **US Eastern (NY):** **${estTime}**`,
      mood: 'talking',
      actions: [
        { label: 'Check Upcoming Flights', tab: 'allocation' },
        { label: 'Open Calendar', tab: 'calendar' },
      ],
    };
  }

  // 9. Profile, Flight Badges (Bronze-Platinum), Honors, Promotions & Online Directory
  if (
    /\b(badge|badges|bronze|silver|gold|platinum|unranked|my role|role|rank|promotion|promotions|demotion|demote|step down|trial period|merit|who am i|roblox|online|offline|idle|busy|how many staff|team|all staff|management|admin|admins|super admin|performance|activity|notification|notifications|unread)\b/i.test(q)
  ) {
    if (/\b(badge|badges|bronze|silver|gold|platinum|unranked)\b/i.test(q)) {
      const totalDone = getCompletedFlightsTotal(userEmail, flights, flightLogs);
      const myBadge = getFlightRankBadge(totalDone);
      const myHonors = getUserHonorsList(currentUser);
      return {
        text: `**Flight Experience Rank Badges & Luma Honors:**\n• **Flight Rank Badges:** **Unranked** (<10 flights) • **Bronze** (10+) • **Silver** (20+) • **Gold** (30+) • **Platinum** (50+) — Your progress: **${totalDone}** flights (**${myBadge}**).\n• **Luma Honors (${myHonors.length} / ${HONORS_CATALOG.length} earned):** Request or earn **${HONORS_CATALOG.length} custom Luma badges** inside the **Honors** page! Awarded Honors appear next to your name on **Home** and on **All Staff**.`,
        mood: 'excited',
        actions: [
          { label: 'Open Honors', tab: 'honors' },
          { label: 'My Performance', tab: 'performance' },
          { label: 'Open All Staff', tab: 'allStaff' },
        ],
      };
    }

    if (/\b(promotion|promotions|demotion|demote|step down|trial period|merit)\b/i.test(q)) {
      return {
        text: `**Staff Promotion & Demotion Policy (V1 • Approved 29/11/26 • Review 29/01/27):**\n• **Merit-Based Promotions:** Decisions consider consistent **attendance, punctuality, conduct, duty performance, policy knowledge, Honors earned, and leadership** — with **zero favouritism** or promoting friends. Candidates may undergo **interviews, practical checks, or trial periods**.\n• **No Hinting (Rule 1.1.3):** Hinting or begging for a promotion results in an automatic **strike**.\n• **Demotions & Voluntary Step-Downs:** Management may demote for persistent performance/conduct concerns; staff may also **voluntarily step down** at any time without stigma.\n• **Appeals:** Unfair promotion/demotion decisions can be appealed via **Discord Support** or uninvolved Senior Management.`,
        mood: 'talking',
        actions: [
          { label: 'Open Honors', tab: 'honors' },
          { label: 'My Performance', tab: 'performance' },
          { label: 'Open Policies Page', tab: 'policies' },
        ],
      };
    }

    if (/\b(notification|notifications|unread)\b/i.test(q)) {
      return {
        text: `You currently have **${unseenNotificationsCount} unread notification(s)** in the top-bar notification bell.`,
        mood: unseenNotificationsCount > 0 ? 'talking' : 'happy',
      };
    }

    if (/\b(online|offline|idle|busy|how many staff|team|all staff)\b/i.test(q)) {
      const onlineKeys = Object.keys(onlineUsers || {});
      const busyKeys = Object.keys(busyUsers || {});
      const idleCount = onlineKeys.filter(k => onlineUsers[k]?.state === 'idle').length;
      const activeCount = Math.max(0, onlineKeys.length - idleCount);
      const totalActive = (activeUsers || []).length;
      return {
        text: `**Live Staff Presence & Expanded All Staff Directory:**\n• **Online:** **${onlineKeys.length}** of **${totalActive}** active staff (**${activeCount}** active, **${idleCount}** idle/away, **${busyKeys.length}** busy in calls).\n• On **All Staff**, anyone can filter by crew department, view earned **Honors badges** next to profiles, start 1-on-1 voice calls, or click **Report** to confidentially report a staff member to management. Admins can also **Log Consequences**, award Honors, and manage sessions directly there!`,
        mood: 'happy',
        actions: [{ label: 'View All Staff', tab: 'allStaff' }],
      };
    }

    if (/\b(management|admin|admins|super admin)\b/i.test(q)) {
      const admins = (activeUsers || []).filter(u => u.isAdmin || u.siteRole === 'Admin' || u.siteRole === 'Owner');
      const names = admins.slice(0, 6).map(u => `${u.firstName} ${u.lastName || ''}`.trim()).join(', ');
      return {
        text: `You can reach **Administration / Management** privately anytime via a **Support Ticket** (or check roles in **All Staff**).${admins.length > 0 ? `\n\nActive admins on portal (**${admins.length}**): **${names}**${admins.length > 6 ? ', ...' : ''}.` : ''}`,
        mood: 'talking',
        actions: [
          { label: 'Support Tickets', tab: 'tickets' },
          { label: 'All Staff', tab: 'allStaff' },
        ],
      };
    }

    const totalDone = getCompletedFlightsTotal(userEmail, flights, flightLogs);
    const myHonors = getUserHonorsList(currentUser);
    const roleLabel = currentUser?.customRole || currentUser?.siteRole || currentUser?.role || 'Staff';
    return {
      text: `Here is your **Oxton Oportal** profile summary:\n• **Name:** ${currentUser?.firstName || ''} ${currentUser?.lastName || ''}\n• **Role / Rank:** **${roleLabel}**\n• **Roblox Username:** ${currentUser?.robloxUsername || 'Not set'}\n• **Flight Rank Badge:** **${getFlightRankBadge(totalDone)}** (${totalDone} verified flights)\n• **Luma Honors:** **${myHonors.length} / ${HONORS_CATALOG.length}** badge(s) awarded`,
      mood: 'happy',
      actions: [
        { label: 'Open Honors', tab: 'honors' },
        { label: 'My Performance', tab: 'performance' },
      ],
    };
  }

  // 10. Policies & Rules / Luma Airways Policy Site
  if (/\b(policy|policies|rule|rules|conduct|uniform|luma airways|handbook|airways|briefing)\b/i.test(q)) {
    return {
      text: `All official **Luma Airways Policies (V1, Nov 2026 — Owner: Jamie Marsay)** live on the **Policies** page (**https://luma-airways-policies.vercel.app/**). Ask me directly about any of them:\n• **Conduct & Safety:** *Behaviour Policy (C1–C8), Anti-Bullying, Safeguarding, E-Safety, Health & Safety*\n• **Workplace & Inclusion:** *Accessibility, Equality & Diversity, Confidentiality (incl. post-leaving), Data Protection & FOI*\n• **Operations & Review:** *Attendance & Punctuality (15m early / 4-week quota), Appeal Review (7-day window), Complaints, Promotion & Demotion, Suspensions & Exclusions, Whistle Blowing*\n\nYou can also browse guides & manuals inside **Documents**.`,
      mood: 'talking',
      actions: [
        { label: 'Open Policies Page', tab: 'policies' },
        { label: 'Open Documents', tab: 'documents' },
      ],
    };
  }

  // 11. LOA (Leave of Absence)
  if (/\b(loa|loas|leave of absence|time off|vacation|holiday|break|unavailable)\b/i.test(q) && !q.includes('date')) {
    const myLoas = (loaRequests || []).filter(r => (r.userEmail || r.email || '').toLowerCase().trim() === userEmail);
    const pendingCount = myLoas.filter(r => r.status === 'Pending').length;
    const approvedCount = myLoas.filter(r => r.status === 'Approved').length;
    return {
      text: `To take time off from flights & quotas, go to **Leave of Absence (LOA)** (tabs: *Request Leave, Active / Pending, History*):\n• Choose Start/End Dates and explain your reason — all admins are notified automatically.\n• While on an **approved LOA**, missed-flight point deductions (**-2 pts**) do not apply.\n• Returning early? Open your active LOA card and click **Request End LOA Early**.\n\nYour LOAs: **${myLoas.length}** total (**${approvedCount} approved**, **${pendingCount} pending review**).`,
      mood: 'talking',
      actions: [{ label: 'Open Leave of Absence', tab: 'loa' }],
    };
  }

  // 12. Documents Search
  if (/\b(document|documents|manual|manuals|guide|guides|protocol|protocols)\b/i.test(q)) {
    const terms = q.split(/\s+/).filter(w => w.length > 3 && !['document', 'documents', 'manual', 'manuals', 'guide', 'guides', 'about', 'what', 'where'].includes(w));
    const matchedDoc = (documents || []).find(d => terms.some(t => `${d.title} ${d.content} ${d.category}`.toLowerCase().includes(t)));
    if (matchedDoc) {
      return {
        text: `I found **${matchedDoc.title}** (*${matchedDoc.category || 'Document'}*) in Documents:\n\n${(matchedDoc.content || '').slice(0, 240)}${(matchedDoc.content || '').length > 240 ? '...' : ''}`,
        mood: 'talking',
        actions: [{ label: 'Open Documents', tab: 'documents' }],
      };
    }
    return {
      text: `There are currently **${documents.length}** staff document(s) and operational guides available in **Documents**${documents[0] ? ` (including **${documents[0].title}**)` : ''}.`,
      mood: 'talking',
      actions: [{ label: 'Open Documents', tab: 'documents' }],
    };
  }

  // 13. Tasks & Google Classroom Homework (with live classCode & URL!)
  if (/\b(homework|classroom|class code)\b/i.test(q)) {
    const classTitle = homeworkConfig?.title || 'Oxton Staff Training & Homework';
    const classCode = homeworkConfig?.classCode || '';
    const classUrl = homeworkConfig?.classroomUrl || 'https://classroom.google.com/';
    return {
      text: `**${classTitle}** (Google Classroom):\n• Open the **Homework** page to launch Google Classroom directly (**${classUrl}**).${classCode ? `\n• Current Class Joining Code: **${classCode}** (there is a one-click Copy button on the Homework page).` : '\n• If a joining code is needed, check with an admin on the Homework page or via Support Ticket.'}`,
      mood: 'talking',
      actions: [{ label: 'Open Homework', tab: 'homework' }],
    };
  }

  if (/\b(task|tasks|assignment|assignments)\b/i.test(q)) {
    const pendingTasks = (tasks || []).filter(t => {
      const assignee = (t.assignedToEmail || t.assigneeEmail || '').toLowerCase().trim();
      return (assignee === 'all' || assignee === userEmail) && t.status !== 'Completed';
    });
    const preview = pendingTasks.slice(0, 3).map((t, i) => `${i + 1}. **${t.title}**${t.dueDate ? ` (Due: ${t.dueDate})` : ''}`).join('\n');
    return {
      text: `You have **${pendingTasks.length}** pending task(s) assigned to you.${preview ? `\n${preview}` : ''}`,
      mood: 'talking',
      actions: [
        { label: 'View Tasks', tab: 'tasks' },
        { label: 'Open Homework', tab: 'homework' },
      ],
    };
  }

  // 14. Tour, Feedback, Version, Ollo Controls
  if (/\b(tour|onboarding|guide me|show me around)\b/i.test(q)) {
    return {
      text: "Happy to show you around Oxton Oportal! Click **Start Portal Tour** below to replay the voiced guided tour where I point out every page.",
      mood: 'excited',
      actions: [{ label: 'Start Portal Tour', replayTour: true }],
    };
  }

  if (/\b(feedback|version|update|changelog|speak|mute|asleep|sleep)\b/i.test(q)) {
    const ver = siteVersion || CURRENT_APP_VERSION;
    return {
      text: `Oxton Oportal is currently running **v${ver}**!\n• Click **Feedback** at the top of my window to send ratings & notes straight to Firebase for leadership.\n• Press **Speak / Stop** under any of my replies to hear me read it aloud, or use **Voice On / Muted** during the Portal Tour.\n• If management toggles Ask Ollo off in Page Access Toggles, you'll see me sleeping with ZZZs.`,
      mood: 'happy',
      actions: [{ label: 'Take Portal Tour', replayTour: true }],
    };
  }

  // 15. Announcements
  if (/\b(announcement|announcements|news|notice|notices)\b/i.test(q)) {
    const latest = (announcements || [])[0];
    return {
      text: latest
        ? `There are **${announcements.length}** announcement(s). Latest: **${latest.title}** — *${(latest.content || '').slice(0, 180)}${(latest.content || '').length > 180 ? '...' : ''}*`
        : 'There are no announcements posted at the moment.',
      mood: 'talking',
      actions: [{ label: 'View Announcements', tab: 'announcements' }],
    };
  }

  // 16. Meetings, Events, Calendar (Month/Year View) & Unavailable Blackout Dates
  if (/\b(meeting|meetings|event|events|calendar|blackout|unavailable|month|year)\b/i.test(q)) {
    const todayStr = new Date().toISOString().split('T')[0];
    const upcomingMeetings = (meetings || [])
      .filter(m => !m.date || m.date >= todayStr)
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const upcomingEvents = (events || [])
      .filter(e => !e.date || e.date >= todayStr)
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const upcomingBlackout = (unavailableDates || []).filter(d => (d.date || d) >= todayStr);

    const nextM = upcomingMeetings[0];
    const nextE = upcomingEvents[0];

    return {
      text: `Here is your **Calendar & Schedule** summary:\n• **Upcoming Meetings:** ${upcomingMeetings.length}${nextM ? ` (Next: **${nextM.title}** on **${nextM.date}**${nextM.time ? ` at ${nextM.time}` : ''})` : ''}\n• **Upcoming Events:** ${upcomingEvents.length}${nextE ? ` (Next: **${nextE.title}** on **${nextE.date}**)` : ''}\n• **Unavailable Blackout Dates:** ${upcomingBlackout.length} upcoming (highlighted striped red on the Calendar).\n\nSwitch between **Month** and **Year** view in **Calendar**, or click any day to jump straight to that flight, event, or meeting.`,
      mood: 'talking',
      actions: [
        { label: 'Open Calendar', tab: 'calendar' },
        { label: 'Upcoming Meetings', tab: 'meetings' },
        { label: 'Upcoming Events', tab: 'events' },
      ],
    };
  }

  // 17. Reports & Support Tickets
  if (/\b(report.*staff|staff.*report|report.*member|report.*admin|report.*mod)\b/i.test(q)) {
    return {
      text: `You can report any member of staff confidentially right from **All Staff** by clicking the **Report** button on their card (or from a **Support Ticket**). Reports go privately to management so only you and administrators/moderators can see them.\n\n*(Note: The **Reports** page is for reporting rule-breaking players in-game.)*`,
      mood: 'talking',
      actions: [
        { label: 'Open All Staff', tab: 'allStaff' },
        { label: 'Open Support Tickets', tab: 'tickets' },
      ],
    };
  }

  if (/\b(ticket|tickets|support|report|reports|player report)\b/i.test(q)) {
    const myTickets = (tickets || []).filter(t => (t.authorEmail || t.creatorEmail || '').toLowerCase().trim() === userEmail && t.status !== 'Closed');
    const myReports = (reports || []).filter(r => (r.reporterEmail || '').toLowerCase().trim() === userEmail);
    return {
      text: `• **Support Tickets & Staff Reports:** Use **All Staff → Report** or **Support Tickets** for appeal follow-ups, detention reschedules, or confidential staff reports (**${myTickets.length}** open ticket(s) — statuses: *Open, Escalated, Closed*).\n• **Player Reports:** Submit in-game rule-breaking player reports (Low / Medium / High / Critical) with optional staff visibility (**${myReports.length}** submitted).`,
      mood: 'talking',
      actions: [
        { label: 'Support Tickets', tab: 'tickets' },
        { label: 'All Staff', tab: 'allStaff' },
        { label: 'Reports', tab: 'reports' },
      ],
    };
  }

  // 18. Chat Channels, Replies/Reactions & Voice Calls
  if (/\b(chat|message|messages|voice|call|calls|security|channel|global|group chat|reaction|reply|mic|microphone|volume)\b/i.test(q)) {
    return {
      text: `**Messages & Voice Calls:**\n• **Chat Channels:** Talk in **Staff Chat**, **Security**, **Global**, or create **Group Chats** with message replies, emoji reactions, compressed image attachments, and message flagging.\n• **Voice Calls:** Start 1-on-1 calls from **All Staff** or the top-bar phone icon, start **Group Calls** inside a Group Chat, or launch a **Flight Crew Voice Call** inside Allocation Requests.\n• Adjust your **Microphone input, Mic Volume, and Peer Volume** inside **Settings**!`,
      mood: 'happy',
      actions: [{ label: 'Open Messages', tab: 'staffChat' }],
    };
  }

  // 19. Settings, Account, Signup Approval & Password Reset
  if (/\b(password|reset|login|signup|sign up|account|approve|approved|approval|settings|theme|dark mode|light mode|dnd|do not disturb|profile|pfp|crop|battery|24 hour|12 hour)\b/i.test(q)) {
    return {
      text: `**Account & Settings Guide:**\n• **Your Current Preferences:** Theme = **${theme === 'light' ? 'Light Mode' : 'Dark Mode'}** • Clock = **${use24HourClock ? '24h' : '12h'}** • Long Dates = **${useLongDateFormat ? 'On' : 'Off'}** • Clock/Battery Strip = **${showClockBattery ? 'On' : 'Off'}** • DND = **${isDnd ? 'Enabled' : 'Off'}**.\n• Click the **Settings gear** in the top bar to update your name, cropped profile picture, Roblox username, theme, clock/date format, audio devices, or replay the **Ollo Tour**.\n• Toggle **DND** in the top bar to pause alerts while focusing.\n• **Password / Signup:** Forgot password? Use **Forgot Password** on login to send an admin-approved reset. New staff signups enter pending review until approved by an admin.`,
      mood: 'talking',
    };
  }

  // 20. Admin Dashboard & Analytics (Admin-aware guidance)
  if (/\b(admin panel|admin dashboard|analytics|page toggle|page access|maintenance|emergency alert|audit log|flight register)\b/i.test(q)) {
    return {
      text: currentUser?.isAdmin
        ? `**Admin Dashboard & Tools:**\n• Open the **Admin Dashboard** from Home (or the top-bar button) to manage **Pending Signups, Password Resets, Staff Roles, Honors, Flights & Quotas, Detention/Course Passes & Escalations, Page Access Toggles (including Ask Ollo sleep mode), Emergency Alerts, Maintenance Mode, and Audit Logs**.\n• Check **Analytics** for server stats, quota trends, and staff activity.`
        : `**Admin & Operations Tools:**\n• **Flight Registers** are submitted by hosts/admins in the portal to mark staff Present, Late, or Absent.\n• **Page Access Toggles**, **Maintenance Mode**, and **Emergency Alerts** are managed by administration — if you need admin assistance, open a **Support Ticket**.`,
      mood: 'talking',
      actions: currentUser?.isAdmin
        ? [
            { label: 'Open Admin Dashboard', tab: 'admin' },
            { label: 'Open Analytics', tab: 'analytics' },
          ]
        : [{ label: 'Open Support Tickets', tab: 'tickets' }],
    };
  }

  // Fallback for general Oxton / Luma question that matched domain terms
  return {
    text: `I can help with virtually anything in **Luma Airways** & **Oxton Oportal**, ${firstName}! Try asking naturally about:\n• *"How do Honors work?"*, *"What Honor badges can I request?"*, or *"How do I report a staff member?"*\n• *"What is the Accessibility Policy?"*, *"What are the grounds for an appeal?"*, or *"What does Safeguarding say?"*\n• *"When should I arrive for a flight?"*, *"What happens at 35 points?"*, or *"How long is a C5B?"*\n• *"When is the next flight?"*, *"What's my flight quota?"*, or *"Who owns Luma Airways?"*`,
    mood: 'happy',
    actions: [
      { label: 'Open Honors', tab: 'honors' },
      { label: 'Upcoming Flights', tab: 'allocation' },
      { label: 'Luma Policies', tab: 'policies' },
    ],
  };
}
