export const REPORT_CATEGORY_KEYS = ['player', 'staff', 'bug', 'other'];

export const REPORT_CATEGORIES = {
  player: {
    key: 'player',
    label: 'In-Game Player',
    shortLabel: 'Player',
    description: 'Report a rule-breaking Roblox player in-game',
    targetLabel: 'Reported Player (Roblox Username)',
    targetPlaceholder: 'Enter Roblox username (e.g. Player123)',
    contextLabel: 'Flight / Server / Location (Optional)',
    contextPlaceholder: 'e.g. Flight OX-204, Terminal Gate 2',
    descriptionPlaceholder: 'Describe what the player did, when it happened, and any witnesses or details...',
    alwaysPrivate: true,
    accentColor: '#f59e0b',
    badgeBg: 'rgba(245, 158, 11, 0.14)',
    badgeBorder: 'rgba(245, 158, 11, 0.35)',
    types: [
      'Exploiting / Hacking',
      'Trolling / Disruption',
      'Bypassing Chat Filter',
      'Glitching / Bug Abuse',
      'Harassment / Toxicity',
      'FailRP / Aviation Rule Breach',
      'Other',
    ],
  },
  staff: {
    key: 'staff',
    label: 'Staff Member',
    shortLabel: 'Staff',
    description: 'Confidentially report a staff member to management',
    targetLabel: 'Staff Member',
    targetPlaceholder: 'Select or enter staff member name / username',
    contextLabel: 'Incident Context / Flight (Optional)',
    contextPlaceholder: 'e.g. Staff Chat, Flight OX-108, Briefing',
    descriptionPlaceholder: 'Provide clear, factual details including dates, flights, or behaviour observed...',
    alwaysPrivate: true,
    accentColor: '#ef4444',
    badgeBg: 'rgba(239, 68, 68, 0.14)',
    badgeBorder: 'rgba(239, 68, 68, 0.35)',
    types: [
      'Behaviour / Conduct Breach',
      'Abuse of Authority',
      'Bullying / Harassment',
      'Confidentiality / Leaking',
      'Safeguarding Concern',
      'Neglect of Duty / Attendance',
      'E-Safety / Impersonation',
      'Other Staff Concern',
    ],
  },
  bug: {
    key: 'bug',
    label: 'Bug Report',
    shortLabel: 'Bug',
    description: 'Report a portal, game, aircraft, or system bug',
    targetLabel: 'Bug Title / Summary',
    targetPlaceholder: 'Short summary (e.g. Flight register not saving marks)',
    contextLabel: 'Affected System / Area (Optional)',
    contextPlaceholder: 'e.g. Oportal Dashboard, Airport Terminal, Voice Calls',
    descriptionPlaceholder: 'Explain what went wrong, what you expected to happen, and any error messages...',
    alwaysPrivate: false,
    accentColor: '#38bdf8',
    badgeBg: 'rgba(56, 189, 248, 0.14)',
    badgeBorder: 'rgba(56, 189, 248, 0.35)',
    types: [
      'Oportal Web / App Bug',
      'In-Game / Roblox Bug',
      'Flight / Aircraft System',
      'UI / Visual Glitch',
      'Audio / Voice Call Issue',
      'Permissions / Account Issue',
      'Other Bug',
    ],
  },
  other: {
    key: 'other',
    label: 'Other / General',
    shortLabel: 'Other',
    description: 'Report security concerns, incidents, or anything else',
    targetLabel: 'Subject / Target',
    targetPlaceholder: 'Brief subject or target of this report',
    contextLabel: 'Related Area / Reference (Optional)',
    contextPlaceholder: 'e.g. Operations, Discord, Portal Feature',
    descriptionPlaceholder: 'Provide full details and context for this report...',
    alwaysPrivate: false,
    accentColor: '#a78bfa',
    badgeBg: 'rgba(167, 139, 250, 0.14)',
    badgeBorder: 'rgba(167, 139, 250, 0.35)',
    types: [
      'Security / Safety Concern',
      'Exploit / Vulnerability',
      'Operations / Flight Incident',
      'Suggestion / Improvement',
      'General Report',
      'Other',
    ],
  },
};

export const REPORT_SEVERITIES = [
  {
    value: 'Low',
    label: 'Low',
    hint: 'Minor issue',
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.35)',
  },
  {
    value: 'Medium',
    label: 'Medium',
    hint: 'Standard concern',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.35)',
  },
  {
    value: 'High',
    label: 'High',
    hint: 'Serious impact',
    color: '#fb923c',
    bg: 'rgba(249, 115, 22, 0.15)',
    border: 'rgba(249, 115, 22, 0.38)',
  },
  {
    value: 'Critical',
    label: 'Critical',
    hint: 'Urgent action',
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.16)',
    border: 'rgba(239, 68, 68, 0.42)',
  },
];

export const REPORT_STATUSES = ['Pending', 'Under Review', 'Actioned', 'Dismissed'];

export function isUserAdmin(user) {
  if (!user) return false;
  return Boolean(user.isAdmin || user.siteRole === 'Admin' || user.siteRole === 'Owner');
}

export function resolveReportCategory(report) {
  if (!report) return 'player';
  const raw = String(report.reportCategory || '').toLowerCase().trim();
  if (REPORT_CATEGORIES[raw]) return raw;

  const typeStr = String(report.type || '').toLowerCase();
  if (
    typeStr.includes('staff') ||
    typeStr.includes('bullying') ||
    typeStr.includes('confidentiality') ||
    typeStr.includes('safeguarding') ||
    typeStr.includes('abuse of authority') ||
    typeStr.includes('neglect of duty')
  ) {
    return 'staff';
  }
  if (typeStr.includes('bug') && !typeStr.includes('abuse')) {
    return 'bug';
  }
  if (report.reportedStaffEmail) return 'staff';
  if (report.reportedPlayer) return 'player';
  return 'other';
}

export function isPrivateReportCategory(category) {
  const key = String(category || '').toLowerCase().trim();
  return key === 'staff' || key === 'player';
}

export function isReportConfidential(report) {
  const category = resolveReportCategory(report);
  if (isPrivateReportCategory(category)) return true;
  return !report?.visibleToAllStaff;
}

/**
 * Enforces visibility rules:
 * - Admins see all reports.
 * - Reporters always see reports they submitted.
 * - Staff and In-Game Player reports are strictly private: ONLY visible to the reporter or admins.
 * - Bug / Other reports are visible to all staff only if visibleToAllStaff is true.
 */
export function canUserViewReport(report, user) {
  if (!report || !user) return false;
  if (isUserAdmin(user)) return true;

  const myEmail = String(user.email || '').toLowerCase().trim();
  const reporterEmail = String(report.reporterEmail || '').toLowerCase().trim();
  if (myEmail && reporterEmail && myEmail === reporterEmail) {
    return true;
  }

  const category = resolveReportCategory(report);
  if (isPrivateReportCategory(category)) {
    return false;
  }

  return Boolean(report.visibleToAllStaff);
}

export function getSafeExternalUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}
