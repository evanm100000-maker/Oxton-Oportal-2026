import { formatFlightForViewer, getFlightUtcDate, formatCustomLongDate } from './timeUtils';
import { isScheduledSanctionType, formatUpcomingSanctionTime } from '../components/ConsequenceLoggedModal';
import { normalizeAppealStatus } from './appealUtils';

/**
 * Guardrailed knowledge & live-data response engine for Ollo.
 * Ollo ONLY answers questions about Luma Airways, Oxton Oportal, and time/date/timezone queries.
 */

const OFF_TOPIC_PATTERNS = [
  /\b(diabetes|cancer|symptom|disease|illness|diagnos|medicine|medication|doctor|hospital|chest pain|fever|headache|allergy|prescription|therapy|surgery|covid|flu|asthma|blood pressure|insulin|pregnant|rash|infection|heart attack|stroke|vitamin)\b/i,
  /\b(recipe|cook|bake|calories|workout|diet|weight loss|crypto|bitcoin|stock market|forex|betting|casino)\b/i,
  /\b(capital of|who won|world cup|super bowl|president of|prime minister|write an essay|solve this math|integral|derivative|photosynthesis|periodic table|weather in|horoscope|zodiac)\b/i,
];

const LUMA_OXTON_KEYWORDS = [
  'luma', 'oxton', 'oportal', 'ollo', 'portal', 'flight', 'flights', 'allocation', 'allocate',
  'quota', 'quotas', 'register', 'log', 'logs', 'consequence', 'consequences', 'infraction', 'infractions',
  'sanction', 'sanctions', 'warning', 'warnings', 'detention', 'detentions', 'behavioral', 'behavioural',
  'course', 'c1', 'c2', 'c3', 'c4', 'c4a', 'c4b', 'c5', 'c5a', 'c5b', 'c6', 'suspend', 'suspension',
  'appeal', 'appeals', 'appealing', 'loa', 'leave of absence', 'absence', 'absent', 'attending',
  'ticket', 'tickets', 'support', 'report', 'reports', 'policy', 'policies', 'rule', 'rules',
  'document', 'documents', 'manual', 'guide', 'homework', 'classroom', 'task', 'tasks',
  'announcement', 'announcements', 'notice', 'notices', 'meeting', 'meetings', 'event', 'events',
  'calendar', 'blackout', 'unavailable', 'chat', 'message', 'messages', 'security', 'channel',
  'call', 'voice', 'staff', 'admin', 'moderator', 'role', 'rank', 'roblox', 'uniform', 'server',
  'host', 'points', 'medal', 'medals', 'leaderboard', 'staff of the week', 'performance',
  'password', 'reset', 'login', 'signup', 'sign up', 'account', 'approve', 'approval', 'tour',
  'dnd', 'do not disturb', 'settings', 'profile', 'theme', 'dark mode', 'light mode', 'crew',
  'passenger', 'airport', 'airways', 'briefing', 'confidentiality', 'termination', 'terminate',
  'reschedule', 'absent', 'late', 'present'
];

const TIME_KEYWORDS = [
  'time', 'date', 'today', 'tomorrow', 'yesterday', 'clock', 'timezone', 'time zone',
  'utc', 'gmt', 'bst', 'est', 'edt', 'cst', 'pst', 'pdt', 'cet', 'aest',
  'what day', 'day is it', 'month is it', 'year is it', 'current hour', 'how long until', 'countdown'
];

const GREETING_PATTERNS = [
  /^(hi|hello|hey|hiya|yo|morning|afternoon|evening|greetings|sup|what's up|whats up|howdy|ello)\b/i,
  /\b(who are you|what are you|what can you do|help me|how do you work|thank you|thanks|ty|thx)\b/i,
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

/**
 * Generates Ollo's structured answer + mood + quick action navigation hints.
 * @param {string} rawQuery User question text
 * @param {object} ctx Current AppContext data + userCompletedFlights
 * @returns {{ text: string, mood: 'happy'|'idle'|'thinking'|'talking'|'excited'|'strict', actions?: Array<{label: string, tab?: string, url?: string, replayTour?: boolean}>, blocked?: boolean }}
 */
export function askOllo(rawQuery, ctx = {}) {
  const query = (rawQuery || '').trim();
  const q = query.toLowerCase();

  if (!query) {
    return {
      text: "Ask me anything about **Luma Airways**, **Oxton Oportal** (like your next flight, quotas, or appealing a sanction), or the **current time & date**!",
      mood: 'happy',
      actions: [
        { label: 'View Upcoming Flights', tab: 'allocation' },
        { label: 'Take Portal Tour', replayTour: true },
      ],
    };
  }

  const hasLumaKeyword = LUMA_OXTON_KEYWORDS.some(k => {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(q);
  });
  const hasTimeKeyword = TIME_KEYWORDS.some(k => q.includes(k));
  const isGreetingOnly = GREETING_PATTERNS.some(re => re.test(q)) && !OFF_TOPIC_PATTERNS.some(re => re.test(q));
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
    flights = [],
    events = [],
    meetings = [],
    tasks = [],
    infractions = [],
    informalSanctions = [],
    announcements = [],
    documents = [],
    loaRequests = [],
    tickets = [],
    quotaConfig,
    userCompletedFlights = 0,
    use24HourClock = false,
  } = ctx;

  // 1. Greeting / Capabilities
  if (isGreetingOnly && !hasLumaKeyword && !hasTimeKeyword) {
    const firstName = currentUser?.firstName || 'there';
    if (/thank|ty|thx/i.test(q)) {
      return {
        text: `You're welcome, ${firstName}! Is there anything else I can help you with?`,
        mood: 'excited',
      };
    }
    if (/\b(what can you do|help me|how do you work)\b/i.test(q)) {
      return {
        text: `Hi **${firstName}**! I'm **Ollo**. I can help you with:\n• **Upcoming flights** & allocation status\n• **Consequences & appeals** (C1–C6, C4B detention, points)\n• **Flight quotas**, LOAs, tasks, documents, & Luma policies\n• **Current time, date & timezone** checks`,
        mood: 'happy',
        actions: [
          { label: 'Open Flights', tab: 'allocation' },
          { label: 'Take Portal Tour', replayTour: true },
        ],
      };
    }
    return {
      text: `Hi **${firstName}**! How can I help?`,
      mood: 'happy',
    };
  }

  // 2. Appeal & Consequence Questions (including specific C4B, C4A, C5, C6, Detention, etc.)
  if (/\b(appeal|appeals|appealing|c1|c2|c3|c4|c4a|c4b|c5|c5a|c5b|c6|consequence|consequences|infraction|infractions|sanction|sanctions|detention|behavioral|behavioural|suspension|points)\b/i.test(q)) {
    const userEmail = (currentUser?.email || '').toLowerCase();
    const myInfractions = (infractions || []).filter(i => (i.staffEmail || '').toLowerCase() === userEmail);
    const myInformal = (informalSanctions || []).filter(i => (i.staffEmail || '').toLowerCase() === userEmail);
    const allMine = [...myInfractions, ...myInformal].sort((a, b) => new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0));
    const totalPoints = allMine.reduce((sum, item) => sum + Number(item.points ?? (item.type?.startsWith('C6') ? 6 : item.type?.startsWith('C5') ? 5 : item.type?.startsWith('C4') ? 4 : item.type?.startsWith('C3') ? 3 : item.type?.startsWith('C2') ? 2 : 1)), 0);

    const mentionsC4b = /\bc4b\b/i.test(q);
    const mentionsAppeal = /\bappeal|dispute|contest|remove|clear\b/i.test(q);
    const matchingC4b = myInfractions.filter(i => (i.type || '').toLowerCase().includes('c4b') || (i.type || '').toLowerCase().includes('40m'));

    if (mentionsAppeal || mentionsC4b) {
      let extraStatus = '';
      if (mentionsC4b) {
        if (matchingC4b.length > 0) {
          const latest = matchingC4b[0];
          const appealState = latest.appeal?.text ? `Your current appeal status is **${normalizeAppealStatus(latest.appeal.status)}**.` : 'You haven’t submitted an appeal on this record yet.';
          extraStatus = `\n\n📌 **Your C4B Record:** Logged on **${new Date(latest.timestamp || latest.date).toLocaleDateString()}**${latest.detentionDate ? ` (Detention scheduled: ${latest.detentionDate} at ${formatUpcomingSanctionTime(latest.detentionTime, latest.type)})` : ''}. ${appealState}`;
        } else {
          extraStatus = `\n\n📌 I checked your record and you don't currently have an active **C4B** logged on your account (total points: **${totalPoints} / 35**).`;
        }
      }

      const tierNote = mentionsC4b
        ? '**What is a C4B?** It is a **40-minute Staff Detention (4 sanction points)** on the Consequence scale.'
        : 'Sanction points scale from **C1 (1 pt)** up to **C6 Behavioral Course (6 pts)**, with termination at **35 points**.';

      return {
        text: `${tierNote}\n\n**How to Appeal in Oxton Oportal:**\n1. Open **My Consequences** from the Home dashboard.\n2. Find the consequence card (such as your C4B detention) and click **Appeal**.\n3. Write a calm, factual explanation with any relevant flight/evidence context and submit.\n4. Track its live status badge (**Pending → In Review → Escalated / Declined**) and read admin replies right on the card.\n\nIf you need a detention rescheduled or extra follow-up after an appeal, open a **Support Ticket** too.${extraStatus}`,
        mood: 'talking',
        actions: [
          { label: 'Go to My Consequences', tab: 'infractions' },
          { label: 'Open Support Tickets', tab: 'tickets' },
        ],
      };
    }

    // General consequences / points status query
    const upcomingSanctions = allMine.filter(inf => isScheduledSanctionType(inf.type) && !inf.detentionPassed && !inf.courseCompleted && !inf.archived);
    return {
      text: `You currently have **${allMine.length}** logged record item(s) totaling **${totalPoints} / 35** sanction points.${upcomingSanctions.length > 0 ? ` You have **${upcomingSanctions.length}** upcoming scheduled sanction(s) (detention or behavioral course).` : ' You have no pending scheduled detentions right now.'}\n\n• **C1 / C2 Warnings:** 1–2 pts\n• **C3 Informal Sanction:** 3 pts\n• **C4A (20m) / C4B (40m) Detention:** 4 pts\n• **C5 Suspension:** 5 pts\n• **C6 Behavioral Course:** 6 pts`,
      mood: 'talking',
      actions: [
        { label: 'Open My Consequences', tab: 'infractions' },
      ],
    };
  }

  // 3. Flight Quota Questions
  if (/\b(quota|quotas|completed flights|how many flights|flight progress)\b/i.test(q)) {
    const target = 3;
    const done = Number(userCompletedFlights) || 0;
    const remaining = Math.max(0, target - done);
    const resetLabel = quotaConfig?.lastResetDate ? new Date(quotaConfig.lastResetDate).toLocaleDateString() : 'this period';
    return {
      text:
        done >= target
          ? `Nice work! Your **Flight Quota** is complete at **${done} / ${target} flights** since ${resetLabel}. ✓`
          : `You have completed **${done} / ${target} flights** since ${resetLabel}. You need **${remaining} more verified flight${remaining === 1 ? '' : 's'}** (marked Present/Late on a submitted Flight Register or approved Flight Log) to hit 100%.`,
      mood: done >= target ? 'excited' : 'talking',
      actions: [
        { label: 'View Allocation Requests', tab: 'allocation' },
        { label: 'View My Performance', tab: 'performance' },
      ],
    };
  }

  // 4. Upcoming / Next Flight Questions
  if (/\b(flight|flights|allocation|next flight|upcoming flight|schedule|flying|server link)\b/i.test(q)) {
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
      text: `The next flight is **${next.flight.flightCode}** at **${next.flight.location || 'TBD'}** (${next.timing.date}, **${next.timing.time} ${next.timing.timezone}**${countdown ? ` — *${countdown}*` : ''}).\nHost: **${next.flight.host || 'Staff'}** • Your response: **${myStatus}**\n\n${upcoming.length > 1 ? `**Upcoming Schedule (${upcoming.length} total):**\n${listPreview}` : 'Remember to mark yourself **Attending** or **Absent** (with a reason) in Allocation Requests!'}`,
      mood: 'excited',
      actions: [
        { label: 'Open Allocation Requests', tab: 'allocation' },
        { label: 'Open Calendar', tab: 'calendar' },
      ],
    };
  }

  // 5. Time, Date & Timezone Questions
  if (hasTimeKeyword) {
    const now = new Date();
    const localTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: !use24HourClock });
    const utcTime = formatTimeZone(now, 'UTC', true);
    const ukTime = formatTimeZone(now, 'Europe/London', use24HourClock);
    const estTime = formatTimeZone(now, 'America/New_York', use24HourClock);
    const longDate = formatCustomLongDate(now);

    return {
      text: `Here is the current time right now:\n• **Your Local Time:** **${localTime}** (${longDate})\n• **UTC / GMT:** **${utcTime}**\n• **UK (London):** **${ukTime}**\n• **US Eastern (NY):** **${estTime}**`,
      mood: 'talking',
      actions: [
        { label: 'Check Upcoming Flights', tab: 'allocation' },
        { label: 'Open Calendar', tab: 'calendar' },
      ],
    };
  }

  // 6. Policies & Rules / Luma Airways Policy Site
  if (/\b(policy|policies|rule|rules|conduct|uniform|confidential|luma airways|handbook)\b/i.test(q)) {
    return {
      text: `All Luma Airways staff rules, code of conduct, confidentiality standards, uniform requirements, and disciplinary guidelines live on the **Policies** page (**https://luma-airways-policies.vercel.app/**).\n\nYou can also browse operations manuals & flight guides inside **Documents**.`,
      mood: 'talking',
      actions: [
        { label: 'Open Policies Page', tab: 'policies' },
        { label: 'Open Documents', tab: 'documents' },
      ],
    };
  }

  // 7. LOA (Leave of Absence)
  if (/\b(loa|leave of absence|time off|vacation|holiday|break|unavailable)\b/i.test(q)) {
    const myLoas = (loaRequests || []).filter(r => (r.email || '').toLowerCase() === (currentUser?.email || '').toLowerCase());
    const pendingCount = myLoas.filter(r => r.status === 'Pending').length;
    return {
      text: `To take time off from flights & quotas, go to **Leave of Absence (LOA)** on the Home screen and submit your start/end dates and reason.\n\nYou currently have **${myLoas.length}** LOA request(s) on file${pendingCount > 0 ? ` (**${pendingCount} pending review**)` : ''}. Once approved, you're covered during those dates.`,
      mood: 'talking',
      actions: [{ label: 'Open Leave of Absence', tab: 'loa' }],
    };
  }

  // 8. Documents Search
  if (/\b(document|documents|manual|manuals|guide|protocol)\b/i.test(q)) {
    const terms = q.split(/\s+/).filter(w => w.length > 3 && !['document', 'documents', 'manual', 'guide', 'about', 'what', 'where'].includes(w));
    const matchedDoc = (documents || []).find(d => terms.some(t => `${d.title} ${d.content}`.toLowerCase().includes(t)));
    if (matchedDoc) {
      return {
        text: `I found **${matchedDoc.title}** (*${matchedDoc.category}*) in Documents:\n\n${(matchedDoc.content || '').slice(0, 220)}${(matchedDoc.content || '').length > 220 ? '...' : ''}`,
        mood: 'talking',
        actions: [{ label: 'Open Documents', tab: 'documents' }],
      };
    }
    return {
      text: `There are currently **${documents.length}** staff document(s) and operational guides available in the **Documents** section.`,
      mood: 'talking',
      actions: [{ label: 'Open Documents', tab: 'documents' }],
    };
  }

  // 9. Tasks / Homework
  if (/\b(task|tasks|assignment|homework|classroom)\b/i.test(q)) {
    const myEmail = (currentUser?.email || '').toLowerCase();
    const pendingTasks = (tasks || []).filter(t => (t.assigneeEmail === 'ALL' || (t.assigneeEmail || '').toLowerCase() === myEmail) && t.status !== 'Completed');
    return {
      text: `You have **${pendingTasks.length}** pending task(s) assigned to you.${q.includes('homework') || q.includes('classroom') ? ' Google Classroom training assignments are located under the **Homework** page.' : ''}`,
      mood: 'talking',
      actions: [
        { label: 'View Tasks', tab: 'tasks' },
        { label: 'Open Homework', tab: 'homework' },
      ],
    };
  }

  // 10. Events, Meetings, Announcements, Chat, Tickets, Tour, Password
  if (/\b(tour|onboarding|guide me|show me around)\b/i.test(q)) {
    return {
      text: "Happy to show you around Oxton Oportal! Click **Start Portal Tour** below to replay the guided tour.",
      mood: 'excited',
      actions: [{ label: 'Start Portal Tour', replayTour: true }],
    };
  }

  if (/\b(announcement|announcements|news|notice|notices)\b/i.test(q)) {
    const latest = (announcements || [])[0];
    return {
      text: latest
        ? `There are **${announcements.length}** announcement(s). Latest: **${latest.title}** — *${(latest.content || '').slice(0, 160)}${(latest.content || '').length > 160 ? '...' : ''}*`
        : 'There are no announcements posted at the moment.',
      mood: 'talking',
      actions: [{ label: 'View Announcements', tab: 'announcements' }],
    };
  }

  if (/\b(meeting|meetings|event|events|calendar|blackout)\b/i.test(q)) {
    return {
      text: `There are currently **${events.length}** event(s) and **${meetings.length}** scheduled staff meeting(s). Check **Calendar**, **Events**, or **Meetings** for dates and details.`,
      mood: 'talking',
      actions: [
        { label: 'Open Calendar', tab: 'calendar' },
        { label: 'Upcoming Meetings', tab: 'meetings' },
      ],
    };
  }

  if (/\b(report.*staff|staff.*report|report.*member|report.*admin|report.*mod)\b/i.test(q)) {
    return {
      text: `To report a member of staff privately to management, open a **Support Ticket** so only administration can view and handle it.\n\n*(Note: The **Reports** page is specifically for reporting rule-breaking players in-game.)*`,
      mood: 'talking',
      actions: [
        { label: 'Open Support Tickets', tab: 'tickets' },
      ],
    };
  }

  if (/\b(ticket|tickets|support|report|player report)\b/i.test(q)) {
    const myTickets = (tickets || []).filter(t => (t.creatorEmail || '').toLowerCase() === (currentUser?.email || '').toLowerCase() && t.status !== 'Closed');
    return {
      text: `For private help from administration, open a **Support Ticket** (you have **${myTickets.length}** open ticket(s)). To report rule-breaking players, use the **Reports** page.`,
      mood: 'talking',
      actions: [
        { label: 'Support Tickets', tab: 'tickets' },
        { label: 'Reports', tab: 'reports' },
      ],
    };
  }

  if (/\b(chat|message|messages|voice|call|security)\b/i.test(q)) {
    return {
      text: "Staff communication happens in **Messages** (`#staff-chat`, `#security`, `#global`, and group chats). You can also start voice calls from the phone button in the top bar or inside group chats.",
      mood: 'happy',
      actions: [{ label: 'Open Messages', tab: 'staffChat' }],
    };
  }

  if (/\b(password|settings|theme|dnd|do not disturb|profile|pfp)\b/i.test(q)) {
    return {
      text: "Click the **Settings gear** icon in the top bar to update your profile picture, name, Roblox username, light/dark theme, clock/date formatting, and audio call settings. For password resets, use **Forgot Password** on the login screen.",
      mood: 'talking',
    };
  }

  // Fallback for general Oxton / Luma question that matched Luma domain words
  return {
    text: `I'm here to help with anything inside **Luma Airways** & **Oxton Oportal**! You can ask me specific things like:\n• *"When is the next flight?"*\n• *"How do I appeal my C4B?"*\n• *"What's my flight quota?"*\n• *"Where are Luma policies?"*\n• *"What time is it right now?"*`,
    mood: 'happy',
    actions: [
      { label: 'Upcoming Flights', tab: 'allocation' },
      { label: 'My Consequences', tab: 'infractions' },
      { label: 'Luma Policies', tab: 'policies' },
    ],
  };
}
