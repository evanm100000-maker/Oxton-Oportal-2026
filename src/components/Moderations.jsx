import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import {
  Shield,
  ShieldAlert,
  Search,
  Plus,
  User,
  Users,
  Clock,
  AlertTriangle,
  AlertOctagon,
  Ban,
  Gavel,
  ExternalLink,
  CheckCircle2,
  LifeBuoy,
  Trash2,
  Edit3,
  ArrowUpRight,
  History,
  X,
  Loader2,
  BadgeCheck,
  MessageSquare,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { isUserAdmin } from '../utils/reportUtils';
import {
  searchRobloxUsers,
  fetchRobloxUserProfile,
  getRobloxProfileUrl,
} from '../utils/robloxApi';

const MODERATION_TYPES = [
  {
    value: 'Warning',
    label: 'Warning',
    shortDesc: 'Verbal or logged in-game warning',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.38)',
    icon: AlertTriangle,
  },
  {
    value: 'Kick',
    label: 'Kick',
    shortDesc: 'Removed player from current server',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.38)',
    icon: ArrowUpRight,
  },
  {
    value: 'Server Ban',
    label: 'Server Ban',
    shortDesc: 'Banned from specific flight/server instance',
    color: '#fb923c',
    bg: 'rgba(249, 115, 22, 0.15)',
    border: 'rgba(249, 115, 22, 0.4)',
    icon: Gavel,
  },
  {
    value: 'Temporary Ban',
    label: 'Temporary Ban',
    shortDesc: 'Timed ban across game servers',
    color: '#c084fc',
    bg: 'rgba(168, 85, 247, 0.15)',
    border: 'rgba(168, 85, 247, 0.4)',
    icon: Clock,
  },
  {
    value: 'Permanent Ban',
    label: 'Permanent Ban',
    shortDesc: 'Permanent exclusion from all servers',
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.16)',
    border: 'rgba(239, 68, 68, 0.42)',
    icon: Ban,
  },
];

const TEMP_BAN_PRESETS = ['1 Hour', '6 Hours', '12 Hours', '24 Hours', '3 Days', '7 Days', '14 Days', '30 Days'];

function getModTypeMeta(type) {
  return MODERATION_TYPES.find((t) => t.value === type) || MODERATION_TYPES[0];
}

function formatDateTime(isoStr) {
  if (!isoStr) return 'Unknown';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PlayerAvatar({ avatarUrl, name, size = 48 }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name || 'Roblox Avatar'}
        onError={() => setImgFailed(true)}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '14px',
          objectFit: 'cover',
          background: 'rgba(15, 23, 42, 0.7)',
          border: '1px solid var(--color-border-strong)',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '14px',
        background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.25), rgba(56, 189, 248, 0.18))',
        border: '1px solid rgba(129, 140, 248, 0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: '800',
        fontSize: `${Math.max(14, Math.round(size * 0.38))}px`,
        color: '#c7d2fe',
        flexShrink: 0,
      }}
    >
      {initial}
    </div>
  );
}

/**
 * Reusable live Roblox username search input with autocomplete dropdown.
 */
function RobloxPlayerSearchInput({
  value,
  onChange,
  onSelectPlayer,
  knownPlayers = [],
  placeholder = 'Enter Roblox username (not display name), e.g. Happyevb...',
}) {
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchStatus, setSearchStatus] = useState('');
  const containerRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = String(value || '').trim();
    if (q.length < 2) {
      return;
    }

    const qLower = q.toLowerCase();
    const localMatches = knownPlayers.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(qLower) ||
        (p.displayName || '').toLowerCase().includes(qLower)
    );

    const timer = setTimeout(async () => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsSearching(true);
      setSearchStatus('');

      try {
        const res = await searchRobloxUsers(q, { limit: 8, signal: controller.signal });
        if (controller.signal.aborted) return;

        const remoteUsers = Array.isArray(res?.users) ? res.users : [];
        const seen = new Set();
        const merged = [];

        remoteUsers.forEach((u) => {
          const key = String(u.id || u.name).toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push({ ...u, fromRoblox: true });
          }
        });

        localMatches.forEach((p) => {
          const key = String(p.id || p.name).toLowerCase();
          const alreadyByName = merged.some(
            (m) => (m.name || '').toLowerCase() === (p.name || '').toLowerCase()
          );
          if (!seen.has(key) && !alreadyByName) {
            seen.add(key);
            merged.push({ ...p, fromPortalHistory: true });
          }
        });

        setResults(merged.slice(0, 10));
        if (res?.rateLimited && remoteUsers.length === 0) {
          setSearchStatus('Roblox search rate-limited — showing local history or press Exact Lookup.');
        } else if (merged.length === 0) {
          setSearchStatus('No matching Roblox accounts found.');
        }
      } catch {
        if (!controller.signal.aborted) {
          setResults(localMatches.slice(0, 8));
          setSearchStatus('Live Roblox lookup unavailable — you can still use manual entry.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [value, knownPlayers]);

  const handleExactLookup = async () => {
    const q = String(value || '').trim();
    if (!q) return;
    setIsSearching(true);
    setIsOpen(true);
    const profile = await fetchRobloxUserProfile({ username: q });
    setIsSearching(false);
    if (profile) {
      onSelectPlayer(profile);
      setIsOpen(false);
    } else {
      onSelectPlayer({
        id: null,
        name: q,
        displayName: q,
        avatarUrl: '',
        manualEntry: true,
      });
      setIsOpen(false);
    }
  };

  const trimmedVal = String(value || '').trim();
  const visibleResults = trimmedVal.length >= 2 ? results : [];
  const activeSearching = trimmedVal.length >= 2 ? isSearching : false;
  const visibleSearchStatus = trimmedVal.length >= 2 ? searchStatus : '';

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search
            size={16}
            color="var(--color-text-muted)"
            style={{
              position: 'absolute',
              left: '13px',
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => {
              if (trimmedVal.length >= 2) setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmedVal.length >= 2) {
                e.preventDefault();
                if (results.length > 0 && results[0].name.toLowerCase() === trimmedVal.toLowerCase()) {
                  onSelectPlayer(results[0]);
                  setIsOpen(false);
                } else {
                  handleExactLookup();
                }
              }
            }}
            placeholder={placeholder}
            className="input-field"
            style={{ paddingLeft: '38px', paddingRight: activeSearching ? '38px' : '14px' }}
          />
          {activeSearching && (
            <Loader2
              size={16}
              color="#818cf8"
              style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                animation: 'spin 0.9s linear infinite',
              }}
            />
          )}
        </div>
        <button
          type="button"
          onClick={handleExactLookup}
          disabled={!trimmedVal || activeSearching}
          className="btn-secondary"
          style={{ whiteSpace: 'nowrap', padding: '10px 14px' }}
          title="Resolve exact Roblox username"
        >
          Lookup Player
        </button>
      </div>

      {isOpen && trimmedVal.length >= 2 && (
        <div
          className="glass-panel"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 60,
            maxHeight: '340px',
            overflowY: 'auto',
            padding: '6px',
            background: 'rgba(10, 17, 36, 0.98)',
            border: '1px solid rgba(99, 102, 241, 0.42)',
            boxShadow: '0 20px 44px rgba(2, 6, 23, 0.78)',
          }}
        >
          {activeSearching && visibleResults.length === 0 && (
            <div style={{ padding: '12px 14px', fontSize: '0.85rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Loader2 size={15} style={{ animation: 'spin 0.9s linear infinite' }} />
              <span>Searching Roblox users for &ldquo;{trimmedVal}&rdquo;...</span>
            </div>
          )}

          {visibleResults.map((u) => (
            <button
              key={`${u.id || 'm'}-${u.name}`}
              type="button"
              onClick={() => {
                onSelectPlayer(u);
                setIsOpen(false);
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '9px 11px',
                borderRadius: '10px',
                border: 'none',
                background: 'transparent',
                color: 'var(--color-text-main)',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(99, 102, 241, 0.16)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <PlayerAvatar avatarUrl={u.avatarUrl} name={u.name} size={38} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: '700', fontSize: '0.92rem', color: '#f8fafc' }}>
                    {u.displayName || u.name}
                  </span>
                  {u.hasVerifiedBadge && <BadgeCheck size={14} color="#38bdf8" />}
                  {u.fromPortalHistory && (
                    <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: '999px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}>
                      Logged Before
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.79rem', color: '#94a3b8' }}>
                  @{u.name} {u.id ? `• ID: ${u.id}` : ''}
                </div>
              </div>
              <ChevronRight size={15} color="#64748b" />
            </button>
          ))}

          {!activeSearching && visibleSearchStatus && (
            <div style={{ padding: '8px 12px', fontSize: '0.8rem', color: '#94a3b8' }}>
              {visibleSearchStatus}
            </div>
          )}

          {/* Always allow using exact typed username manually */}
          {trimmedVal && !visibleResults.some((r) => (r.name || '').toLowerCase() === trimmedVal.toLowerCase()) && (
            <button
              type="button"
              onClick={handleExactLookup}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '9px 12px',
                marginTop: results.length > 0 ? '4px' : 0,
                borderRadius: '9px',
                border: '1px dashed rgba(148, 163, 184, 0.25)',
                background: 'rgba(255, 255, 255, 0.03)',
                color: '#cbd5e1',
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <span>Use exact username &ldquo;<strong>@{trimmedVal}</strong>&rdquo;</span>
              <span style={{ color: '#818cf8', fontWeight: 600 }}>Lookup / Select →</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function Moderations() {
  const {
    currentUser,
    moderations = [],
    addModeration,
    updateModeration,
    deleteModeration,
    openModerationInquiryTicket,
    fetchPlayerModerations,
  } = useApp();

  const userIsAdmin = isUserAdmin(currentUser);
  const [activeSubTab, setActiveSubTab] = useState('log'); // 'log' | 'history' | 'profiles'
  const [toastMsg, setToastMsg] = useState('');

  // Log Moderation state
  const [logSearchText, setLogSearchText] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [modType, setModType] = useState('Warning');
  const [tempDuration, setTempDuration] = useState('');
  const [description, setDescription] = useState('');
  const [reviewRequested, setReviewRequested] = useState(false);
  const [lastSubmittedResult, setLastSubmittedResult] = useState(null);
  const [prevModsModalPlayer, setPrevModsModalPlayer] = useState(null);

  // View Moderations (past 60) state
  const [historySearch, setHistorySearch] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState('All');
  const [historyStatusFilter, setHistoryStatusFilter] = useState('All'); // 'All' | 'Escalated' | 'Review'

  // Player Profile state
  const [profileSearchText, setProfileSearchText] = useState('');
  const [profilePlayer, setProfilePlayer] = useState(null);
  const [profileExtraMods, setProfileExtraMods] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  // Admin Action Modals
  const [ticketModalMod, setTicketModalMod] = useState(null);
  const [ticketQuestion, setTicketQuestion] = useState('');
  const [editModalMod, setEditModalMod] = useState(null);
  const [editType, setEditType] = useState('Warning');
  const [editDuration, setEditDuration] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editEscalate, setEditEscalate] = useState(false);
  const [editEscalationNote, setEditEscalationNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 5000);
  };

  // Deduplicated past 60 moderations sorted newest-first
  const recent60Moderations = useMemo(() => {
    const safe = Array.isArray(moderations) ? moderations.filter(Boolean) : [];
    return [...safe]
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
      .slice(0, 60);
  }, [moderations]);

  // Known moderated players for quick autocomplete fallback
  const knownPlayers = useMemo(() => {
    const map = new Map();
    recent60Moderations.forEach((m) => {
      const uname = (m.robloxUsername || '').trim();
      if (!uname) return;
      const key = uname.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: m.robloxUserId || null,
          name: uname,
          displayName: m.robloxDisplayName || uname,
          avatarUrl: m.robloxAvatarUrl || '',
        });
      }
    });
    return Array.from(map.values());
  }, [recent60Moderations]);

  const kpis = useMemo(() => {
    const total = recent60Moderations.length;
    const escalated = recent60Moderations.filter((m) => m.escalated).length;
    const reviews = recent60Moderations.filter((m) => m.reviewRequested).length;
    const uniquePlayers = new Set(
      recent60Moderations.map((m) => (m.robloxUserId ? `id:${m.robloxUserId}` : `name:${(m.robloxUsername || '').toLowerCase()}`))
    ).size;
    return { total, escalated, reviews, uniquePlayers };
  }, [recent60Moderations]);

  const getModsForPlayer = useCallback(
    (player) => {
      if (!player) return [];
      const pid = player.id ? String(player.id) : '';
      const pname = String(player.name || player.robloxUsername || '').trim().toLowerCase();
      return recent60Moderations.filter((m) => {
        if (pid && m.robloxUserId && String(m.robloxUserId) === pid) return true;
        if (pname && (m.robloxUsernameLower || String(m.robloxUsername || '').toLowerCase()) === pname) return true;
        return false;
      });
    },
    [recent60Moderations]
  );

  const selectedPlayerPrevMods = useMemo(
    () => getModsForPlayer(selectedPlayer),
    [selectedPlayer, getModsForPlayer]
  );

  const handleSelectLogPlayer = async (player) => {
    setSelectedPlayer(player);
    setLogSearchText(player.name || '');
    setLastSubmittedResult(null);

    if (player.id && (!player.avatarUrl || player.created === undefined)) {
      const enriched = await fetchRobloxUserProfile({ userId: player.id });
      if (enriched) {
        setSelectedPlayer((prev) =>
          prev && (String(prev.id) === String(enriched.id) || (prev.name || '').toLowerCase() === enriched.name.toLowerCase())
            ? { ...prev, ...enriched }
            : prev
        );
      }
    }
  };

  const openPlayerProfile = useCallback(
    async (playerOrMod) => {
      const targetId = playerOrMod?.id || playerOrMod?.robloxUserId || null;
      const targetName = playerOrMod?.name || playerOrMod?.robloxUsername || '';
      const initialObj = {
        id: targetId,
        name: targetName,
        displayName: playerOrMod?.displayName || playerOrMod?.robloxDisplayName || targetName,
        avatarUrl: playerOrMod?.avatarUrl || playerOrMod?.robloxAvatarUrl || '',
        hasVerifiedBadge: Boolean(playerOrMod?.hasVerifiedBadge),
      };

      setProfilePlayer(initialObj);
      setProfileSearchText(targetName);
      setProfileExtraMods(null);
      setActiveSubTab('profiles');
      setIsLoadingProfile(true);

      const [robloxInfo, allMods] = await Promise.all([
        fetchRobloxUserProfile({ userId: targetId, username: targetName }),
        fetchPlayerModerations ? fetchPlayerModerations(targetId, targetName) : Promise.resolve([]),
      ]);

      if (robloxInfo) {
        setProfilePlayer((prev) => ({ ...(prev || {}), ...robloxInfo }));
      }
      if (Array.isArray(allMods)) {
        setProfileExtraMods(allMods);
      }
      setIsLoadingProfile(false);
    },
    [fetchPlayerModerations]
  );

  const handleLogSubmit = (e) => {
    e.preventDefault();
    const targetName = (selectedPlayer?.name || logSearchText || '').trim();
    if (!targetName || !description.trim()) return;

    const result = addModeration({
      robloxUserId: selectedPlayer?.id || null,
      robloxUsername: targetName,
      robloxDisplayName: selectedPlayer?.displayName || targetName,
      robloxAvatarUrl: selectedPlayer?.avatarUrl || '',
      type: modType,
      duration: modType === 'Temporary Ban' ? tempDuration.trim() : '',
      description: description.trim(),
      reviewRequested,
    });

    if (!result) return;

    const playerSnapshot = selectedPlayer || {
      id: null,
      name: targetName,
      displayName: targetName,
      avatarUrl: '',
    };

    setLastSubmittedResult({
      moderation: result.moderation,
      ticketId: result.ticketId,
      player: playerSnapshot,
    });

    setDescription('');
    setTempDuration('');
    setReviewRequested(false);
    showToast(
      result.ticketId
        ? `Moderation logged for @${targetName} and senior review ticket created!`
        : `Moderation logged for @${targetName}.`
    );
  };

  // Filtered list for View Moderations
  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return recent60Moderations.filter((m) => {
      if (historyTypeFilter !== 'All' && m.type !== historyTypeFilter) return false;
      if (historyStatusFilter === 'Escalated' && !m.escalated) return false;
      if (historyStatusFilter === 'Review' && !m.reviewRequested) return false;
      if (!q) return true;
      const hay = [
        m.robloxUsername,
        m.robloxDisplayName,
        m.robloxUserId,
        m.type,
        m.description,
        m.staffName,
        m.staffRoblox,
        m.escalationNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [recent60Moderations, historySearch, historyTypeFilter, historyStatusFilter]);

  // Combined moderations for the active Player Profile
  const activeProfileModerations = useMemo(() => {
    if (!profilePlayer) return [];
    const liveMatches = getModsForPlayer(profilePlayer);
    const extra = Array.isArray(profileExtraMods) ? profileExtraMods : [];
    const seen = new Set();
    return [...liveMatches, ...extra]
      .filter((m) => {
        if (!m) return false;
        const key = m.id || m._firebaseKey;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  }, [profilePlayer, profileExtraMods, getModsForPlayer]);

  const profileStats = useMemo(() => {
    const counts = {
      total: activeProfileModerations.length,
      Warning: 0,
      Kick: 0,
      'Server Ban': 0,
      'Temporary Ban': 0,
      'Permanent Ban': 0,
      escalated: 0,
    };
    activeProfileModerations.forEach((m) => {
      if (counts[m.type] !== undefined) counts[m.type] += 1;
      if (m.escalated) counts.escalated += 1;
    });
    return counts;
  }, [activeProfileModerations]);

  const openEditModal = (mod, precheckEscalate = false) => {
    setEditModalMod(mod);
    setEditType(mod.type || 'Warning');
    setEditDuration(mod.duration || '');
    setEditDescription(mod.description || '');
    setEditEscalate(precheckEscalate || Boolean(mod.escalated));
    setEditEscalationNote(mod.escalationNote || '');
  };

  const handleSaveEditModal = (e) => {
    e.preventDefault();
    if (!editModalMod || !editDescription.trim()) return;
    const wasEscalated = Boolean(editModalMod.escalated);
    const triggerEscalation = Boolean(editEscalate && !wasEscalated) || Boolean(editEscalate && editEscalationNote.trim() !== (editModalMod.escalationNote || '').trim());

    updateModeration(editModalMod.id, {
      type: editType,
      duration: editType === 'Temporary Ban' ? editDuration : '',
      description: editDescription.trim(),
      escalated: editEscalate,
      escalate: triggerEscalation,
      escalationNote: editEscalationNote.trim(),
    });

    showToast(
      triggerEscalation
        ? `Moderation escalated & updated. ${editModalMod.staffName || 'Staff'} has been notified.`
        : 'Moderation updated.'
    );
    setEditModalMod(null);
  };

  const handleOpenInquiryTicket = (e) => {
    e.preventDefault();
    if (!ticketModalMod) return;
    const tid = openModerationInquiryTicket(ticketModalMod, ticketQuestion);
    if (tid) {
      showToast(`Ticket opened with ${ticketModalMod.staffName || ticketModalMod.staffEmail} and notification sent.`);
    }
    setTicketModalMod(null);
    setTicketQuestion('');
  };

  const handleDeleteMod = (modId) => {
    deleteModeration(modId);
    setConfirmDeleteId(null);
    showToast('Moderation removed.');
  };

  const renderModerationCard = (mod, { showPlayerHeader = true } = {}) => {
    const typeMeta = getModTypeMeta(mod.type);
    const TypeIcon = typeMeta.icon;

    return (
      <div
        key={mod.id}
        className="glass-panel"
        style={{
          padding: '18px 20px',
          borderRadius: '16px',
          borderColor: mod.escalated ? 'rgba(245, 158, 11, 0.45)' : 'var(--color-border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {/* Top Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            {showPlayerHeader && (
              <button
                type="button"
                onClick={() => openPlayerProfile(mod)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  textAlign: 'left',
                  color: 'inherit',
                }}
                title="Open player's moderation profile"
              >
                <PlayerAvatar avatarUrl={mod.robloxAvatarUrl} name={mod.robloxUsername} size={44} />
                <div>
                  <div style={{ fontWeight: '700', fontSize: '0.98rem', color: 'var(--color-text-main)' }}>
                    {mod.robloxDisplayName || mod.robloxUsername}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    @{mod.robloxUsername} {mod.robloxUserId ? `• ID: ${mod.robloxUserId}` : ''}
                  </div>
                </div>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 10px',
                borderRadius: '999px',
                fontSize: '0.76rem',
                fontWeight: '700',
                color: typeMeta.color,
                background: typeMeta.bg,
                border: `1px solid ${typeMeta.border}`,
              }}
            >
              <TypeIcon size={13} />
              {mod.type}
              {mod.duration ? ` (${mod.duration})` : ''}
            </span>

            {mod.escalated && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: '700',
                  color: '#fbbf24',
                  background: 'rgba(245, 158, 11, 0.16)',
                  border: '1px solid rgba(245, 158, 11, 0.42)',
                }}
              >
                <AlertOctagon size={13} />
                Escalated
              </span>
            )}

            {mod.reviewRequested && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: '600',
                  color: '#a5b4fc',
                  background: 'rgba(99, 102, 241, 0.15)',
                  border: '1px solid rgba(99, 102, 241, 0.35)',
                }}
              >
                <LifeBuoy size={12} />
                Senior Review{mod.reviewTicketId ? ` #${mod.reviewTicketId.slice(-5)}` : ''}
              </span>
            )}

            {mod.editedAt && (
              <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                Edited
              </span>
            )}
          </div>
        </div>

        {/* Description */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: 'rgba(15, 23, 42, 0.35)',
            border: '1px solid var(--color-border)',
            fontSize: '0.9rem',
            color: 'var(--color-text-main)',
            whiteSpace: 'pre-wrap',
            lineHeight: 1.5,
          }}
        >
          {mod.description}
        </div>

        {/* Escalation Details */}
        {mod.escalated && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '10px',
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              fontSize: '0.82rem',
              color: '#fde68a',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
            }}
          >
            <strong>
              Escalated{mod.escalatedBy ? ` by ${mod.escalatedBy}` : ''}{' '}
              {mod.escalatedAt ? `on ${formatDateTime(mod.escalatedAt)}` : ''}
            </strong>
            {mod.escalationNote && <span>Note: {mod.escalationNote}</span>}
          </div>
        )}

        {/* Footer + Admin Controls */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            paddingTop: '4px',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span>
              Logged by <strong style={{ color: 'var(--color-text-main)' }}>{mod.staffName || mod.staffEmail}</strong>
              {mod.staffRoblox ? ` (@${mod.staffRoblox})` : ''}
            </span>
            <span>&bull;</span>
            <span>{formatDateTime(mod.timestamp)}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {showPlayerHeader && (
              <button
                type="button"
                onClick={() => openPlayerProfile(mod)}
                className="btn-secondary"
                style={{ padding: '6px 11px', fontSize: '0.78rem', borderRadius: '8px' }}
              >
                <User size={13} />
                Profile
              </button>
            )}

            {userIsAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTicketModalMod(mod);
                    setTicketQuestion('');
                  }}
                  className="btn-secondary"
                  style={{
                    padding: '6px 11px',
                    fontSize: '0.78rem',
                    borderRadius: '8px',
                    color: '#a5b4fc',
                    borderColor: 'rgba(99, 102, 241, 0.35)',
                    background: 'rgba(99, 102, 241, 0.12)',
                  }}
                  title="Open a ticket with the staff member who logged this moderation"
                >
                  <MessageSquare size={13} />
                  Ask Staff (Ticket)
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(mod, !mod.escalated)}
                  className="btn-secondary"
                  style={{
                    padding: '6px 11px',
                    fontSize: '0.78rem',
                    borderRadius: '8px',
                    color: '#fbbf24',
                    borderColor: 'rgba(245, 158, 11, 0.38)',
                    background: 'rgba(245, 158, 11, 0.12)',
                  }}
                >
                  <Edit3 size={13} />
                  {mod.escalated ? 'Edit' : 'Escalate / Edit'}
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(mod.id)}
                  className="btn-secondary"
                  style={{
                    padding: '6px 10px',
                    fontSize: '0.78rem',
                    borderRadius: '8px',
                    color: '#f87171',
                    borderColor: 'rgba(239, 68, 68, 0.35)',
                    background: 'rgba(239, 68, 68, 0.1)',
                  }}
                  title="Remove moderation"
                >
                  <Trash2 size={13} />
                  Remove
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Banner */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.22) 0%, rgba(245, 158, 11, 0.14) 100%)',
              border: '1px solid rgba(239, 68, 68, 0.38)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Shield size={23} color="#f87171" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', margin: 0, color: 'var(--color-text-main)' }}>
              In-Game Player Moderations
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              Log player warnings, kicks, and bans, review the past 60 moderations, and inspect Roblox player profiles.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
            <Gavel size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.total}</div>
            <div className="alloc-kpi-label">Recent Moderations (60 max)</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
            <AlertOctagon size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.escalated}</div>
            <div className="alloc-kpi-label">Escalated</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(99, 102, 241, 0.14)', color: '#a5b4fc' }}>
            <LifeBuoy size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.reviews}</div>
            <div className="alloc-kpi-label">Senior Reviews</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#34d399' }}>
            <Users size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.uniquePlayers}</div>
            <div className="alloc-kpi-label">Unique Players</div>
          </div>
        </div>
      </div>

      {toastMsg && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderRadius: '12px',
            background: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#6ee7b7',
            fontSize: '0.88rem',
            fontWeight: '600',
          }}
        >
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="alloc-toolbar glass-panel">
        <div className="alloc-filter-pills">
          <button
            type="button"
            onClick={() => setActiveSubTab('log')}
            className={`alloc-filter-chip ${activeSubTab === 'log' ? 'is-active' : ''}`}
          >
            <Plus size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
            Log Moderation
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`alloc-filter-chip ${activeSubTab === 'history' ? 'is-active' : ''}`}
          >
            <History size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
            View Moderations ({recent60Moderations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('profiles')}
            className={`alloc-filter-chip ${activeSubTab === 'profiles' ? 'is-active' : ''}`}
          >
            <User size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
            Player Profiles
          </button>
        </div>
      </div>

      {/* TAB 1: LOG MODERATION */}
      {activeSubTab === 'log' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <form onSubmit={handleLogSubmit} className="glass-panel" style={{ padding: '22px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
                Log New In-Game Moderation
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
                Search for a player&apos;s Roblox username to pull live recommendations, check past moderations, and log your action.
              </p>
            </div>

            {/* Roblox Username Search */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                Player Roblox Username *
              </label>
              <RobloxPlayerSearchInput
                value={logSearchText}
                onChange={(val) => {
                  setLogSearchText(val);
                  if (selectedPlayer && (selectedPlayer.name || '').toLowerCase() !== val.trim().toLowerCase()) {
                    setSelectedPlayer(null);
                  }
                }}
                onSelectPlayer={handleSelectLogPlayer}
                knownPlayers={knownPlayers}
              />
            </div>

            {/* Selected Player Card with Roblox Avatar, Username, ID, Display Name, Previous Moderations + Bottom Shortcut Buttons */}
            {selectedPlayer && (
              <div
                className="glass-panel"
                style={{
                  padding: '16px 18px',
                  borderRadius: '14px',
                  background: 'rgba(99, 102, 241, 0.08)',
                  border: '1px solid rgba(99, 102, 241, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <PlayerAvatar avatarUrl={selectedPlayer.avatarUrl} name={selectedPlayer.name} size={60} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '1.08rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                          {selectedPlayer.displayName || selectedPlayer.name}
                        </span>
                        {selectedPlayer.hasVerifiedBadge && <BadgeCheck size={16} color="#38bdf8" />}
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            background: selectedPlayerPrevMods.length > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(16, 185, 129, 0.15)',
                            color: selectedPlayerPrevMods.length > 0 ? '#fbbf24' : '#34d399',
                            border: `1px solid ${selectedPlayerPrevMods.length > 0 ? 'rgba(245, 158, 11, 0.38)' : 'rgba(16, 185, 129, 0.35)'}`,
                          }}
                        >
                          {selectedPlayerPrevMods.length} Previous Moderation{selectedPlayerPrevMods.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.86rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        @{selectedPlayer.name} &bull; {selectedPlayer.id ? `Roblox ID: ${selectedPlayer.id}` : 'Manual Username Entry'}
                      </div>
                    </div>
                  </div>

                  {selectedPlayer.id && (
                    <a
                      href={getRobloxProfileUrl(selectedPlayer.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary"
                      style={{ padding: '6px 11px', fontSize: '0.78rem', textDecoration: 'none' }}
                    >
                      <ExternalLink size={13} />
                      Roblox Profile
                    </a>
                  )}
                </div>

                {/* Inline summary of recent previous moderations */}
                {selectedPlayerPrevMods.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#fbbf24' }}>
                      Recent Previous Moderations
                    </div>
                    {selectedPlayerPrevMods.slice(0, 3).map((pm) => {
                      const pmMeta = getModTypeMeta(pm.type);
                      return (
                        <div
                          key={pm.id}
                          style={{
                            padding: '8px 11px',
                            borderRadius: '9px',
                            background: 'rgba(15, 23, 42, 0.45)',
                            border: '1px solid var(--color-border)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                            fontSize: '0.82rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                            <span style={{ color: pmMeta.color, fontWeight: '700', flexShrink: 0 }}>{pm.type}</span>
                            {pm.escalated && (
                              <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: 700 }}>[Escalated]</span>
                            )}
                            <span style={{ color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {pm.description}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', flexShrink: 0 }}>
                            {formatDateTime(pm.timestamp)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.82rem', color: '#34d399' }}>
                    No previous moderations found on record for @{selectedPlayer.name}.
                  </div>
                )}

                {/* Shortcut Buttons on the Bottom of the Card */}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--color-border)' }}>
                  <button
                    type="button"
                    onClick={() => openPlayerProfile(selectedPlayer)}
                    className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  >
                    <User size={14} />
                    Open Player Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrevModsModalPlayer(selectedPlayer)}
                    className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  >
                    <History size={14} />
                    View Previous Moderations ({selectedPlayerPrevMods.length})
                  </button>
                </div>
              </div>
            )}

            {/* Moderation Type Selection */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                Moderation Action Taken *
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                {MODERATION_TYPES.map((item) => {
                  const Icon = item.icon;
                  const active = modType === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setModType(item.value)}
                      style={{
                        padding: '12px 13px',
                        borderRadius: '12px',
                        border: `1.5px solid ${active ? item.color : 'var(--color-border)'}`,
                        background: active ? item.bg : 'rgba(255, 255, 255, 0.03)',
                        color: 'var(--color-text-main)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: '700', fontSize: '0.9rem', color: active ? item.color : 'var(--color-text-main)' }}>
                        <Icon size={16} color={item.color} />
                        <span>{item.label}</span>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                        {item.shortDesc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Duration for Temporary Ban */}
            {modType === 'Temporary Ban' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                  Temporary Ban Duration (Optional)
                </label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {TEMP_BAN_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTempDuration(preset)}
                      className={`alloc-filter-chip ${tempDuration === preset ? 'is-active' : ''}`}
                      style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={tempDuration}
                  onChange={(e) => setTempDuration(e.target.value)}
                  placeholder="Or type custom duration (e.g. 48 Hours, 5 Days)..."
                  className="input-field"
                />
              </div>
            )}

            {/* Description */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                Description / Reason *
              </label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what happened, rules broken, flight/server context, and any evidence details..."
                className="input-field"
                style={{ resize: 'vertical', minHeight: '100px' }}
              />
            </div>

            {/* Senior Staff Review Option */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: '12px',
                background: reviewRequested ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${reviewRequested ? 'rgba(99, 102, 241, 0.45)' : 'var(--color-border)'}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '14px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: '700', fontSize: '0.92rem', color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Sparkles size={15} color="#818cf8" />
                  Request review by a senior member of staff?
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                  If Yes, a support ticket is automatically created after submission with the player&apos;s username, moderation type, and description.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setReviewRequested(false)}
                  className={`alloc-filter-chip ${!reviewRequested ? 'is-active' : ''}`}
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => setReviewRequested(true)}
                  className={`alloc-filter-chip ${reviewRequested ? 'is-active' : ''}`}
                >
                  Yes — Create Ticket
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="submit"
                disabled={!((selectedPlayer?.name || logSearchText || '').trim()) || !description.trim()}
                className="btn-primary"
                style={{ padding: '11px 22px' }}
              >
                <ShieldAlert size={16} />
                Submit Moderation
              </button>
            </div>
          </form>

          {/* Post-Submission Confirmation Card with Shortcut Buttons */}
          {lastSubmittedResult && (
            <div
              className="glass-panel"
              style={{
                padding: '18px 20px',
                borderRadius: '16px',
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.38)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <CheckCircle2 size={20} color="#34d399" />
                <strong style={{ fontSize: '1rem', color: 'var(--color-text-main)' }}>
                  Moderation Logged for @{lastSubmittedResult.moderation.robloxUsername}
                </strong>
                {lastSubmittedResult.ticketId && (
                  <span className="alloc-meta-pill" style={{ background: 'rgba(99, 102, 241, 0.16)', color: '#a5b4fc', borderColor: 'rgba(99, 102, 241, 0.4)' }}>
                    <LifeBuoy size={12} /> Senior Review Ticket Created
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--color-text-muted)' }}>
                Action: <strong style={{ color: 'var(--color-text-main)' }}>{lastSubmittedResult.moderation.type}</strong>
                {lastSubmittedResult.moderation.duration ? ` (${lastSubmittedResult.moderation.duration})` : ''} &bull;{' '}
                {lastSubmittedResult.moderation.description}
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid rgba(16, 185, 129, 0.22)' }}>
                <button
                  type="button"
                  onClick={() => openPlayerProfile(lastSubmittedResult.player)}
                  className="btn-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                >
                  <User size={14} />
                  Open Player Profile
                </button>
                <button
                  type="button"
                  onClick={() => setPrevModsModalPlayer(lastSubmittedResult.player)}
                  className="btn-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                >
                  <History size={14} />
                  View Previous Moderations
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VIEW MODERATIONS (PAST 60) */}
      {activeSubTab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="alloc-toolbar glass-panel">
            <div className="alloc-filter-pills">
              {[
                { id: 'All', label: 'All' },
                { id: 'Escalated', label: 'Escalated' },
                { id: 'Review', label: 'Review Requested' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setHistoryStatusFilter(pill.id)}
                  className={`alloc-filter-chip ${historyStatusFilter === pill.id ? 'is-active' : ''}`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="alloc-toolbar-right">
              <select
                value={historyTypeFilter}
                onChange={(e) => setHistoryTypeFilter(e.target.value)}
                className="input-field"
                style={{ width: 'auto', minWidth: '155px', padding: '7px 11px', fontSize: '0.83rem' }}
              >
                <option value="All">All Types</option>
                {MODERATION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              <div className="alloc-search-wrap">
                <Search size={15} color="var(--color-text-muted)" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search player, staff, description..."
                  className="alloc-search-input"
                />
              </div>
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="portal-empty-state">
              <Shield size={42} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>
                No moderations found
              </p>
              <span style={{ fontSize: '0.85rem' }}>
                {recent60Moderations.length === 0
                  ? 'Logged moderations (past 60) will appear here.'
                  : 'Try adjusting your search or filters.'}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredHistory.map((mod) => renderModerationCard(mod, { showPlayerHeader: true }))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PLAYER PROFILES */}
      {activeSubTab === 'profiles' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="glass-panel" style={{ padding: '18px 20px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <label style={{ fontSize: '0.86rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
              Search Roblox Player Profile
            </label>
            <RobloxPlayerSearchInput
              value={profileSearchText}
              onChange={setProfileSearchText}
              onSelectPlayer={openPlayerProfile}
              knownPlayers={knownPlayers}
              placeholder="Enter Roblox username (not display name) to inspect their profile & past moderations..."
            />
          </div>

          {isLoadingProfile && (
            <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', color: 'var(--color-text-muted)' }}>
              <Loader2 size={18} style={{ animation: 'spin 0.9s linear infinite' }} />
              <span>Loading Roblox profile &amp; moderation history...</span>
            </div>
          )}

          {!isLoadingProfile && profilePlayer && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Roblox Player Header */}
              <div className="glass-panel" style={{ padding: '22px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <PlayerAvatar avatarUrl={profilePlayer.avatarUrl} name={profilePlayer.name} size={76} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                          {profilePlayer.displayName || profilePlayer.name}
                        </h3>
                        {profilePlayer.hasVerifiedBadge && <BadgeCheck size={18} color="#38bdf8" />}
                        {profilePlayer.isBanned && (
                          <span className="badge badge-denied">Roblox Account Terminated</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                        @{profilePlayer.name} {profilePlayer.id ? `• User ID: ${profilePlayer.id}` : ''}
                      </div>
                      {profilePlayer.created && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                          Roblox Account Created: {new Date(profilePlayer.created).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {profilePlayer.id && (
                      <a
                        href={getRobloxProfileUrl(profilePlayer.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                        style={{ textDecoration: 'none', padding: '8px 13px', fontSize: '0.82rem' }}
                      >
                        <ExternalLink size={14} />
                        Roblox Profile
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlayer(profilePlayer);
                        setLogSearchText(profilePlayer.name || '');
                        setActiveSubTab('log');
                      }}
                      className="btn-primary"
                      style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                    >
                      <Plus size={14} />
                      Log Moderation
                    </button>
                  </div>
                </div>

                {profilePlayer.description && (
                  <div style={{ padding: '11px 14px', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.35)', border: '1px solid var(--color-border)', fontSize: '0.84rem', color: 'var(--color-text-muted)', whiteSpace: 'pre-wrap' }}>
                    {profilePlayer.description}
                  </div>
                )}

                {/* Player Moderation Breakdown */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px' }}>
                  {[
                    { label: 'Total Logs', value: profileStats.total, color: '#60a5fa' },
                    { label: 'Warnings', value: profileStats.Warning, color: '#fbbf24' },
                    { label: 'Kicks', value: profileStats.Kick, color: '#38bdf8' },
                    { label: 'Server Bans', value: profileStats['Server Ban'], color: '#fb923c' },
                    { label: 'Temp Bans', value: profileStats['Temporary Ban'], color: '#c084fc' },
                    { label: 'Perm Bans', value: profileStats['Permanent Ban'], color: '#f87171' },
                    { label: 'Escalated', value: profileStats.escalated, color: '#f59e0b' },
                  ].map((st) => (
                    <div
                      key={st.label}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      <div style={{ fontSize: '1.15rem', fontWeight: '800', color: st.color }}>{st.value}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>{st.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Player Past Moderations */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
                  Moderation History ({activeProfileModerations.length})
                </h4>
                {activeProfileModerations.length === 0 ? (
                  <div className="portal-empty-state">
                    <CheckCircle2 size={38} style={{ opacity: 0.4, color: '#10b981' }} />
                    <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>
                      Clean Record
                    </p>
                    <span style={{ fontSize: '0.85rem' }}>
                      No moderations have been logged for @{profilePlayer.name}.
                    </span>
                  </div>
                ) : (
                  activeProfileModerations.map((mod) => renderModerationCard(mod, { showPlayerHeader: false }))
                )}
              </div>
            </div>
          )}

          {!isLoadingProfile && !profilePlayer && (
            <div className="portal-empty-state">
              <Search size={42} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>
                Search for a Roblox player
              </p>
              <span style={{ fontSize: '0.85rem' }}>
                Type a Roblox username above to view their avatar, Roblox ID, and full moderation history.
              </span>
            </div>
          )}
        </div>
      )}

      {/* MODAL: Previous Moderations Quick Viewer (from Log Moderation card shortcut) */}
      {prevModsModalPlayer &&
        createPortal(
          <div style={modalStyles.overlay} onClick={() => setPrevModsModalPlayer(null)}>
            <div className="glass-panel" style={{ ...modalStyles.modal, maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
              <div style={modalStyles.header}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <PlayerAvatar avatarUrl={prevModsModalPlayer.avatarUrl} name={prevModsModalPlayer.name} size={40} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-text-main)' }}>
                      Previous Moderations: @{prevModsModalPlayer.name}
                    </h3>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                      {prevModsModalPlayer.displayName || prevModsModalPlayer.name}
                      {prevModsModalPlayer.id ? ` • ID: ${prevModsModalPlayer.id}` : ''}
                    </div>
                  </div>
                </div>
                <button type="button" onClick={() => setPrevModsModalPlayer(null)} style={modalStyles.closeBtn}>
                  <X size={20} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '55vh', overflowY: 'auto' }}>
                {getModsForPlayer(prevModsModalPlayer).length === 0 ? (
                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: '10px 0' }}>
                    No previous moderations found for @{prevModsModalPlayer.name}.
                  </p>
                ) : (
                  getModsForPlayer(prevModsModalPlayer).map((pm) => renderModerationCard(pm, { showPlayerHeader: false }))
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', paddingTop: '10px', borderTop: '1px solid var(--color-border)' }}>
                <button
                  type="button"
                  onClick={() => {
                    const p = prevModsModalPlayer;
                    setPrevModsModalPlayer(null);
                    openPlayerProfile(p);
                  }}
                  className="btn-primary"
                >
                  <User size={15} />
                  Open Full Player Profile
                </button>
                <button type="button" onClick={() => setPrevModsModalPlayer(null)} className="btn-secondary">
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ADMIN MODAL: Open Ticket with Staff Member */}
      {ticketModalMod &&
        createPortal(
          <div style={modalStyles.overlay} onClick={() => setTicketModalMod(null)}>
            <div className="glass-panel" style={modalStyles.modal} onClick={(e) => e.stopPropagation()}>
              <div style={modalStyles.header}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-text-main)' }}>
                  Open Ticket With {ticketModalMod.staffName || ticketModalMod.staffEmail}
                </h3>
                <button type="button" onClick={() => setTicketModalMod(null)} style={modalStyles.closeBtn}>
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleOpenInquiryTicket} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', padding: '10px 12px', borderRadius: '10px', background: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.25)' }}>
                  Asking about <strong>{ticketModalMod.type}</strong> on <strong>@{ticketModalMod.robloxUsername}</strong> logged on {formatDateTime(ticketModalMod.timestamp)}.
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                    Your Question / Message for Staff *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={ticketQuestion}
                    onChange={(e) => setTicketQuestion(e.target.value)}
                    placeholder="Ask the staff member about evidence, context, or why this moderation was issued..."
                    className="input-field"
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={() => setTicketModalMod(null)} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary">
                    <LifeBuoy size={15} />
                    Open Support Ticket
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ADMIN MODAL: Escalate / Edit Moderation */}
      {editModalMod &&
        createPortal(
          <div style={modalStyles.overlay} onClick={() => setEditModalMod(null)}>
            <div className="glass-panel" style={modalStyles.modal} onClick={(e) => e.stopPropagation()}>
              <div style={modalStyles.header}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-text-main)' }}>
                  Escalate / Edit Moderation — @{editModalMod.robloxUsername}
                </h3>
                <button type="button" onClick={() => setEditModalMod(null)} style={modalStyles.closeBtn}>
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSaveEditModal} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                    Moderation Type
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value)}
                    className="input-field"
                  >
                    {MODERATION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {editType === 'Temporary Ban' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                      Duration
                    </label>
                    <input
                      type="text"
                      value={editDuration}
                      onChange={(e) => setEditDuration(e.target.value)}
                      placeholder="e.g. 7 Days"
                      className="input-field"
                    />
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: '600', color: 'var(--color-text-muted)' }}>
                    Description *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: editEscalate ? 'rgba(245, 158, 11, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                    border: `1px solid ${editEscalate ? 'rgba(245, 158, 11, 0.42)' : 'var(--color-border)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem', color: editEscalate ? '#fbbf24' : 'var(--color-text-main)' }}>
                    <input
                      type="checkbox"
                      checked={editEscalate}
                      onChange={(e) => setEditEscalate(e.target.checked)}
                    />
                    <span>Escalate this moderation &amp; notify {editModalMod.staffName || 'staff member'}</span>
                  </label>
                  {editEscalate && (
                    <input
                      type="text"
                      value={editEscalationNote}
                      onChange={(e) => setEditEscalationNote(e.target.value)}
                      placeholder="Optional escalation note / reason..."
                      className="input-field"
                    />
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={() => setEditModalMod(null)} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary">
                    <CheckCircle2 size={15} />
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ADMIN MODAL: Confirm Remove */}
      {confirmDeleteId &&
        createPortal(
          <div style={modalStyles.overlay} onClick={() => setConfirmDeleteId(null)}>
            <div className="glass-panel" style={{ ...modalStyles.modal, maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--color-text-main)' }}>
                Remove Moderation?
              </h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
                This will permanently remove this moderation record from the list and player profile.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="button" onClick={() => handleDeleteMod(confirmDeleteId)} className="btn-danger">
                  <Trash2 size={15} />
                  Remove
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

const modalStyles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 9999,
    background: 'rgba(2, 6, 23, 0.76)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
  },
  modal: {
    width: '100%',
    maxWidth: '520px',
    maxHeight: '90vh',
    overflowY: 'auto',
    padding: '22px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    padding: '4px',
  },
};
