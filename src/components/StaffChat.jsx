import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp, getRankWeight } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import {
  Send, ShieldAlert, Users, MessageSquare, Globe, Reply, Trash2, Flag, Smile,
  X, Image as ImageIcon, Paperclip, Plus, Phone, PhoneCall, UserPlus, LogOut,
  Search, Pin, ChevronDown, ChevronUp, Hash, Maximize2
} from 'lucide-react';
import { storage } from '../firebase';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { compressImageToBlob } from '../utils/compressImage';
import { renderTextWithLinks } from '../utils/linkUtils';

// Helper to robustly parse timestamps into reader's local Date object
const parseMessageDate = (timestamp) => {
  if (!timestamp) return new Date();
  if (typeof timestamp === 'number') return new Date(timestamp);
  if (typeof timestamp === 'string') {
    let str = timestamp.trim();
    if (/^\d+$/.test(str)) return new Date(Number(str));
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(str)) {
      str = str.replace(' ', 'T') + 'Z';
    }
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  const fallback = new Date(timestamp);
  return isNaN(fallback.getTime()) ? new Date() : fallback;
};

// Formats message timestamp into the local time of the user reading it
const formatMessageLocalTime = (timestamp, use24h = false) => {
  const date = parseMessageDate(timestamp);
  try {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24h
    });
  } catch {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
};

function renderMessageContent(text) {
  if (!text) return null;
  const parts = String(text).split(/(@[a-zA-Z0-9_.-]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith('@')) {
      return (
        <span key={i} className="chat-mention-token">
          {part}
        </span>
      );
    }
    return <React.Fragment key={i}>{renderTextWithLinks(part)}</React.Fragment>;
  });
}

export default function StaffChat() {
  const {
    currentUser,
    chatMessages,
    addChatMessage,
    deleteChatMessage,
    addMessageReaction,
    togglePinChatMessage,
    submitReport,
    setCustomRole,
    users = [],
    onlineUsers = {},
    use24HourClock,
    groupChats = [],
    createGroupChat,
    addGroupMember,
    leaveGroupChat,
    deleteGroupChat
  } = useApp();
  const { initiateCall, initiateGroupCall, activeGroupCalls, joinCall } = useCall();

  const [activeChannel, setActiveChannel] = useState('Staff Chat');
  const [channelSearch, setChannelSearch] = useState('');
  const [messageSearch, setMessageSearch] = useState('');
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [showPinnedList, setShowPinnedList] = useState(false);

  const [inputText, setInputText] = useState('');
  const [mentionQuery, setMentionQuery] = useState(null);
  const [rolePromptTarget, setRolePromptTarget] = useState(null);
  const [newRoleInput, setNewRoleInput] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState(null);
  const [hoveredMsgId, setHoveredMsgId] = useState(null);
  const [attachment, setAttachment] = useState(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState(null);

  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState([]);
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [memberToAdd, setMemberToAdd] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const isModOrAbove = Boolean(
    getRankWeight(currentUser) >= 40 ||
    currentUser?.isAdmin ||
    currentUser?.siteRole === 'Admin' ||
    currentUser?.siteRole === 'Owner' ||
    currentUser?.siteRole === 'Moderator'
  );

  const safeChatMessages = useMemo(
    () => (Array.isArray(chatMessages) ? chatMessages.filter(Boolean) : []),
    [chatMessages]
  );

  const userMap = useMemo(() => {
    const map = new Map();
    (users || []).forEach(u => {
      if (u?.email) map.set(u.email.toLowerCase(), u);
    });
    return map;
  }, [users]);

  const approvedStaff = useMemo(
    () => (users || []).filter(u => u && u.approved && u.role !== 'passenger'),
    [users]
  );

  const onlineStaffCount = useMemo(() => {
    return approvedStaff.filter(u => {
      const lower = (u.email || '').toLowerCase().trim();
      const safe = lower.replace(/\./g, ',');
      return Boolean(onlineUsers?.[safe] || onlineUsers?.[lower]);
    }).length;
  }, [approvedStaff, onlineUsers]);

  const channelMessages = useMemo(() => {
    return safeChatMessages
      .filter(m => m.channel === activeChannel)
      .sort((a, b) => parseMessageDate(a.timestamp).getTime() - parseMessageDate(b.timestamp).getTime());
  }, [safeChatMessages, activeChannel]);

  const pinnedMessages = useMemo(
    () => channelMessages.filter(m => m.pinned),
    [channelMessages]
  );

  const filteredMessages = useMemo(() => {
    const q = messageSearch.trim().toLowerCase();
    if (!q) return channelMessages;
    return channelMessages.filter(m =>
      `${m.text || ''} ${m.senderName || ''} ${m.senderRole || ''}`.toLowerCase().includes(q)
    );
  }, [channelMessages, messageSearch]);

  const clearAttachment = () => {
    if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl);
    setAttachment(null);
    setAttachmentPreviewUrl(null);
  };

  useEffect(() => {
    return () => {
      if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl);
    };
  }, [attachmentPreviewUrl]);

  useEffect(() => {
    if (messageSearch.trim()) return;
    const scrollToBottom = (behavior = 'auto') => {
      messagesEndRef.current?.scrollIntoView({ behavior });
    };
    scrollToBottom('auto');
    const timer = setTimeout(() => scrollToBottom('auto'), 100);
    return () => clearTimeout(timer);
  }, [activeChannel, channelMessages.length, messageSearch]);

  const getGroupMembers = (g) => {
    if (!g || !g.members) return [];
    if (Array.isArray(g.members)) return g.members.filter(Boolean);
    if (typeof g.members === 'object') return Object.values(g.members).filter(Boolean);
    return [];
  };

  const myEmail = (currentUser?.email || '').toLowerCase().trim();
  const myGroups = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    return (groupChats || []).filter(g => {
      if (!g) return false;
      const members = getGroupMembers(g).map(e => (e || '').toLowerCase().trim());
      const hasAccess = members.includes(myEmail) || Boolean(currentUser?.isAdmin);
      if (!hasAccess) return false;
      if (!q) return true;
      return (g.name || '').toLowerCase().includes(q);
    });
  }, [groupChats, myEmail, currentUser?.isAdmin, channelSearch]);

  const currentGroup = activeChannel.startsWith('group_')
    ? (groupChats || []).find(g => g.id === activeChannel.replace('group_', ''))
    : null;

  const canPinInCurrentChannel = isModOrAbove || (currentGroup && currentGroup.createdBy?.toLowerCase().trim() === myEmail);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return approvedStaff
      .filter(u => {
        const str = `${u.firstName || ''} ${u.lastName || ''} ${u.robloxUsername || ''}`.toLowerCase();
        return str.includes(q);
      })
      .slice(0, 6);
  }, [mentionQuery, approvedStaff]);

  const handleInputChange = (val) => {
    setInputText(val);
    const match = val.match(/(?:^|\s)@([a-zA-Z0-9_.-]*)$/);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (user) => {
    const handle = user.robloxUsername || user.firstName || 'staff';
    const nextText = inputText.replace(/(^|\s)@([a-zA-Z0-9_.-]*)$/, `$1@${handle} `);
    setInputText(nextText);
    setMentionQuery(null);
    inputRef.current?.focus();
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim() && !attachment) return;

    let replyData = null;
    if (replyingTo) {
      replyData = {
        id: replyingTo.id,
        senderName: replyingTo.senderName || 'Unknown',
        text: (replyingTo.text || '').length > 60 ? replyingTo.text.substring(0, 60) + '...' : (replyingTo.text || '')
      };
    }

    let attachmentUrl = null;
    if (attachment) {
      setIsUploading(true);
      try {
        let uploadPayload = attachment;
        let fileExt = (attachment.name?.split('.').pop() || 'jpg').toLowerCase();
        let metadata = { cacheControl: 'public,max-age=31536000' };

        if (attachment.type?.startsWith('image/')) {
          const compressed = await compressImageToBlob(attachment, 1024, 0.65);
          uploadPayload = compressed.blob;
          fileExt = compressed.ext;
          metadata = {
            contentType: compressed.mimeType,
            cacheControl: 'public,max-age=31536000'
          };
        }

        const safeBaseName = (attachment.name || 'attachment')
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        const fileRef = storageRef(storage, `chat_attachments/${Date.now()}_${safeBaseName}.${fileExt}`);
        const snapshot = await uploadBytes(fileRef, uploadPayload, metadata);
        attachmentUrl = await getDownloadURL(snapshot.ref);
      } catch (err) {
        console.error('Upload failed', err);
        alert('Failed to upload image. Please try again.');
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    }

    addChatMessage(activeChannel, inputText.trim(), replyData, attachmentUrl);
    setInputText('');
    setMentionQuery(null);
    setReplyingTo(null);
    clearAttachment();
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        alert('File size exceeds 5MB limit.');
        return;
      }
      if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl);
      setAttachment(file);
      setAttachmentPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleReport = (msg) => {
    if (window.confirm(`Are you sure you want to report this message by ${msg.senderName || 'Unknown'}?`)) {
      submitReport({
        type: 'Chat Message Report',
        reportedPlayer: msg.senderName || 'Unknown',
        description: `Reported Message ID: ${msg.id}\nMessage Content: "${msg.text}"\nChannel: ${msg.channel}`,
        evidenceLink: ''
      });
      alert('Message reported successfully. It has been sent to the Admin Dashboard.');
    }
  };

  const handleSetRole = (e) => {
    e.preventDefault();
    if (!rolePromptTarget) return;
    setCustomRole(rolePromptTarget.email, newRoleInput);
    setRolePromptTarget(null);
    setNewRoleInput('');
  };

  const getChannelName = () => {
    if (['Staff Chat', 'Security', 'Global'].includes(activeChannel)) {
      return `# ${activeChannel.toLowerCase().replace(' ', '-')}`;
    }
    if (currentGroup) {
      return `# ${currentGroup.name}`;
    }
    return '# unknown';
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const group = await createGroupChat(newGroupName.trim(), selectedGroupMembers);
    if (group) {
      setActiveChannel(`group_${group.id}`);
      setShowCreateGroupModal(false);
      setNewGroupName('');
      setSelectedGroupMembers([]);
      setGroupMemberSearch('');
    }
  };

  const handleCallCurrentGroup = () => {
    if (!currentGroup) return;
    const otherMembers = getGroupMembers(currentGroup).filter(e => (e || '').toLowerCase().trim() !== myEmail);
    if (otherMembers.length === 0) {
      alert('There are no other members in this group to call.');
      return;
    }
    initiateGroupCall(`Group Call • ${currentGroup.name}`, otherMembers, null, currentGroup.id);
  };

  const handleAddMemberToCurrentGroup = async (e) => {
    e.preventDefault();
    if (!currentGroup || !memberToAdd) return;
    await addGroupMember(currentGroup.id, memberToAdd);
    setShowAddMemberModal(false);
    setMemberToAdd('');
  };

  const getChannelStats = (channelKey) => {
    const msgs = safeChatMessages.filter(m => m.channel === channelKey);
    return msgs.length;
  };

  const publicChannels = [
    { id: 'Staff Chat', label: '# staff-chat', Icon: Users, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.16)' },
    { id: 'Security', label: '# security', Icon: ShieldAlert, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' },
    { id: 'Global', label: 'Global', Icon: Globe, color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' }
  ];

  const isUserOnline = (email) => {
    if (!email) return false;
    const lower = email.toLowerCase().trim();
    const safe = lower.replace(/\./g, ',');
    return Boolean(onlineUsers?.[safe] || onlineUsers?.[lower]);
  };

  return (
    <div className="staff-chat-layout">
      {/* Channels Sidebar */}
      <div className="glass-panel staff-chat-sidebar">
        <div className="chat-sidebar-search">
          <Search size={13} color="var(--color-text-muted)" />
          <input
            type="text"
            value={channelSearch}
            onChange={e => setChannelSearch(e.target.value)}
            placeholder="Filter channels..."
            className="chat-sidebar-search-input"
          />
        </div>

        <h3 className="chat-sidebar-title">
          <MessageSquare size={14} /> Public Channels
        </h3>
        <div className="staff-chat-chip-row">
          {publicChannels
            .filter(c => !channelSearch.trim() || c.label.toLowerCase().includes(channelSearch.trim().toLowerCase()))
            .map(ch => {
              const Icon = ch.Icon;
              const active = activeChannel === ch.id;
              const count = getChannelStats(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => { setActiveChannel(ch.id); setShowPinnedList(false); }}
                  className={`chat-channel-btn ${active ? 'is-active' : ''}`}
                  style={{
                    background: active ? ch.bg : undefined,
                    borderColor: active ? ch.color : undefined,
                    color: active ? 'var(--color-text-main)' : 'var(--color-text-muted)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <Icon size={15} color={active ? ch.color : undefined} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ch.label}</span>
                  </div>
                  {count > 0 && (
                    <span className="chat-count-pill">{count}</span>
                  )}
                </button>
              );
            })}
        </div>

        {/* Group Chats Section */}
        <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: '2px' }}>
          <h3 className="chat-sidebar-title" style={{ marginBottom: 0 }}>
            <Hash size={14} /> Group Chats
          </h3>
          <button
            type="button"
            onClick={() => setShowCreateGroupModal(true)}
            className="chat-new-group-btn"
            title="Create New Group Chat"
          >
            <Plus size={12} /> New
          </button>
        </div>

        {myGroups.length === 0 ? (
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', padding: '6px 8px', fontStyle: 'italic' }}>
            {channelSearch.trim() ? 'No matching groups.' : 'No group chats yet. Click "+ New" to create one.'}
          </div>
        ) : (
          <div className="staff-chat-chip-row">
            {myGroups.map(group => {
              const isGroupActive = activeChannel === `group_${group.id}`;
              const memberCount = getGroupMembers(group).length;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => { setActiveChannel(`group_${group.id}`); setShowPinnedList(false); }}
                  className={`chat-channel-btn ${isGroupActive ? 'is-active' : ''}`}
                  style={{
                    background: isGroupActive ? 'rgba(139, 92, 246, 0.18)' : undefined,
                    borderColor: isGroupActive ? '#8b5cf6' : undefined,
                    color: isGroupActive ? 'var(--color-text-main)' : 'var(--color-text-muted)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <Users size={15} color={isGroupActive ? '#a78bfa' : undefined} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group.name}</span>
                  </div>
                  <span className="chat-count-pill">{memberCount}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Chat Area */}
      <div className="glass-panel staff-chat-area">
        <div className="staff-chat-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.18rem', fontWeight: '800', color: 'var(--color-text-main)' }}>
                {getChannelName()}
              </h2>
              {!currentGroup ? (
                <span className="alloc-meta-pill" style={{ padding: '2px 8px', fontSize: '0.72rem', background: 'rgba(16, 185, 129, 0.14)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                  {onlineStaffCount} Online
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowMembersModal(true)}
                  className="alloc-meta-pill"
                  style={{ padding: '2px 9px', fontSize: '0.72rem', cursor: 'pointer' }}
                  title="View group members"
                >
                  <Users size={11} /> {getGroupMembers(currentGroup).length} Members
                </button>
              )}
            </div>
            <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
              {activeChannel === 'Security' ? 'Restricted security operations channel.' :
                activeChannel === 'Staff Chat' ? 'General staff communication channel.' :
                  activeChannel === 'Global' ? 'Global announcements and cross-team channel.' :
                    currentGroup ? `Private group • Created by ${currentGroup.createdByName || 'Staff'}` : ''}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {pinnedMessages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPinnedList(v => !v)}
                className="btn-secondary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  color: showPinnedList ? '#fbbf24' : undefined,
                  borderColor: showPinnedList ? 'rgba(245, 158, 11, 0.45)' : undefined
                }}
                title="Toggle pinned messages"
              >
                <Pin size={14} />
                <span>{pinnedMessages.length}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowMessageSearch(v => {
                  if (v) setMessageSearch('');
                  return !v;
                });
              }}
              className="btn-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                color: showMessageSearch ? '#60a5fa' : undefined,
                borderColor: showMessageSearch ? 'rgba(59, 130, 246, 0.45)' : undefined
              }}
              title="Search messages in this channel"
            >
              <Search size={14} />
              <span>Search</span>
            </button>

            {/* Group Call & Actions Header if current channel is a Group */}
            {currentGroup && (
              <>
                {(() => {
                  const activeGroupCall = (activeGroupCalls || []).find(c =>
                    c.groupId === currentGroup.id ||
                    (c.groupTitle && currentGroup.name && c.groupTitle.toLowerCase().includes(currentGroup.name.toLowerCase()))
                  );

                  if (activeGroupCall) {
                    return (
                      <button
                        type="button"
                        onClick={() => joinCall(activeGroupCall)}
                        className="btn-success"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          fontSize: '0.82rem',
                          fontWeight: '600',
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          color: '#fff',
                          border: 'none',
                          cursor: 'pointer'
                        }}
                        title="Join ongoing group call"
                      >
                        <PhoneCall size={14} />
                        <span>Join Call</span>
                      </button>
                    );
                  }

                  return (
                    <button
                      type="button"
                      onClick={handleCallCurrentGroup}
                      className="btn-success"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        fontSize: '0.82rem',
                        fontWeight: '600',
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#fff',
                        border: 'none',
                        cursor: 'pointer'
                      }}
                      title="Call all group members"
                    >
                      <PhoneCall size={14} />
                      <span>Call Group</span>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(true)}
                  className="btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 10px', borderRadius: '8px', fontSize: '0.8rem' }}
                  title="Add member to group"
                >
                  <UserPlus size={14} />
                  <span>Add</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Leave group "${currentGroup.name}"?`)) {
                      leaveGroupChat(currentGroup.id);
                      setActiveChannel('Staff Chat');
                    }
                  }}
                  className="btn-secondary"
                  style={{ color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)', padding: '7px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}
                  title="Leave Group"
                >
                  <LogOut size={14} />
                </button>

                {(currentUser?.isAdmin || (currentGroup.createdBy && currentGroup.createdBy.toLowerCase() === myEmail)) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete group "${currentGroup.name}" permanently for everyone?`)) {
                        deleteGroupChat(currentGroup.id);
                        setActiveChannel('Staff Chat');
                      }
                    }}
                    className="btn-danger"
                    style={{ padding: '7px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}
                    title="Delete Group (Admin / Creator)"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Inline Message Search Bar */}
        {showMessageSearch && (
          <div className="chat-search-subbar">
            <Search size={14} color="var(--color-text-muted)" />
            <input
              type="text"
              autoFocus
              value={messageSearch}
              onChange={e => setMessageSearch(e.target.value)}
              placeholder={`Search messages in ${getChannelName()}...`}
              className="chat-search-subinput"
            />
            {messageSearch && (
              <span style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                {filteredMessages.length} match{filteredMessages.length === 1 ? '' : 'es'}
              </span>
            )}
            <button
              type="button"
              onClick={() => { setMessageSearch(''); setShowMessageSearch(false); }}
              style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', display: 'flex' }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Pinned Messages Banner */}
        {pinnedMessages.length > 0 && (
          <div className="chat-pinned-banner">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <Pin size={14} color="#fbbf24" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#fbbf24', flexShrink: 0 }}>
                  Pinned{pinnedMessages.length > 1 ? ` (${pinnedMessages.length})` : ''}:
                </span>
                <span style={{ fontSize: '0.82rem', color: 'var(--color-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <strong>{pinnedMessages[pinnedMessages.length - 1].senderName}:</strong>{' '}
                  {pinnedMessages[pinnedMessages.length - 1].text || '[Attachment]'}
                </span>
              </div>
              {pinnedMessages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowPinnedList(v => !v)}
                  style={{ background: 'none', border: 'none', color: '#fbbf24', fontSize: '0.76rem', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}
                >
                  <span>{showPinnedList ? 'Hide' : 'View all'}</span>
                  {showPinnedList ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              )}
            </div>

            {showPinnedList && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(245, 158, 11, 0.22)' }}>
                {pinnedMessages.map(pm => (
                  <div key={pm.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', fontSize: '0.8rem' }}>
                    <div style={{ minWidth: 0, color: 'var(--color-text-main)' }}>
                      <strong>{pm.senderName}:</strong> {pm.text || '[Attachment]'}
                    </div>
                    {canPinInCurrentChannel && (
                      <button
                        type="button"
                        onClick={() => togglePinChatMessage?.(pm.id, false)}
                        style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.74rem', cursor: 'pointer', flexShrink: 0 }}
                      >
                        Unpin
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Messages Feed */}
        <div className="staff-chat-messages">
          {filteredMessages.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--color-text-muted)', padding: '32px 16px' }}>
              <MessageSquare size={36} style={{ opacity: 0.3, marginBottom: '8px' }} />
              <div style={{ fontWeight: '600', color: 'var(--color-text-main)' }}>
                {messageSearch ? 'No messages match your search' : 'No messages yet'}
              </div>
              <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                {messageSearch ? 'Try a different keyword.' : `Start the conversation in ${getChannelName()}!`}
              </div>
            </div>
          ) : (
            filteredMessages.map((msg, index) => {
              const msgDate = parseMessageDate(msg.timestamp);
              const isToday = new Date().toDateString() === msgDate.toDateString();
              const dateString = isToday ? 'Today' : msgDate.toLocaleDateString();

              const prevMsg = index > 0 ? filteredMessages[index - 1] : null;
              const prevMsgDate = prevMsg ? parseMessageDate(prevMsg.timestamp) : null;
              const showDateDivider = !prevMsg || msgDate.toDateString() !== prevMsgDate.toDateString();

              const isCompactContinuation = Boolean(
                prevMsg &&
                !showDateDivider &&
                !msg.replyTo &&
                prevMsg.senderEmail?.toLowerCase() === msg.senderEmail?.toLowerCase() &&
                (msgDate.getTime() - prevMsgDate.getTime()) < 3 * 60 * 1000
              );

              const senderName = msg.senderName || 'Unknown';
              const messageText = msg.text || '';
              const senderUser = userMap.get(msg.senderEmail?.toLowerCase());
              const senderPfp = senderUser?.profilePicture || (msg.senderPfp && !msg.senderPfp.startsWith('data:') ? msg.senderPfp : '');
              const online = isUserOnline(msg.senderEmail);
              const isSelfMsg = msg.senderEmail?.toLowerCase() === myEmail;

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && (
                    <div className="chat-date-divider">
                      <span>{dateString}</span>
                    </div>
                  )}
                  <div
                    className={`chat-message-row ${isCompactContinuation ? 'is-compact' : ''} ${msg.pinned ? 'is-pinned' : ''}`}
                    onMouseEnter={() => setHoveredMsgId(msg.id)}
                    onMouseLeave={() => {
                      setHoveredMsgId(null);
                      if (activeReactionMsgId === msg.id) setActiveReactionMsgId(null);
                    }}
                  >
                    {isCompactContinuation ? (
                      <div className="chat-compact-time" title={msgDate.toLocaleString()}>
                        {formatMessageLocalTime(msg.timestamp, use24HourClock)}
                      </div>
                    ) : (
                      <div
                        className="chat-avatar-wrap"
                        style={{ background: senderPfp ? 'transparent' : 'linear-gradient(135deg, #3b82f6, #6366f1)' }}
                        title={currentUser?.isAdmin ? 'Click to set role' : ''}
                        onClick={() => {
                          if (currentUser?.isAdmin) {
                            setRolePromptTarget({ email: msg.senderEmail, name: senderName, currentRole: msg.senderRole });
                            setNewRoleInput(msg.senderRole || '');
                          }
                        }}
                      >
                        {senderPfp ? (
                          <img src={senderPfp} alt="Avatar" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                          senderName.charAt(0).toUpperCase()
                        )}
                        {online && <span className="chat-avatar-online-dot" title="Online" />}
                      </div>
                    )}

                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {!isCompactContinuation && (
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                          <span
                            className="chat-sender-name"
                            onClick={() => {
                              if (currentUser?.isAdmin) {
                                setRolePromptTarget({ email: msg.senderEmail, name: senderName, currentRole: msg.senderRole });
                                setNewRoleInput(msg.senderRole || '');
                              }
                            }}
                            title={currentUser?.isAdmin ? 'Click to set role' : ''}
                          >
                            {senderName}
                          </span>
                          {msg.senderRole && <span className="chat-sender-role">{msg.senderRole}</span>}
                          <span className="chat-timestamp" title={msgDate.toLocaleString()}>
                            {formatMessageLocalTime(msg.timestamp, use24HourClock)}
                          </span>
                          {msg.pinned && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', color: '#fbbf24', fontWeight: '700' }}>
                              <Pin size={10} /> Pinned
                            </span>
                          )}
                        </div>
                      )}

                      {msg.replyTo && (
                        <div className="chat-reply-quote">
                          <span style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem' }}>
                            <Reply size={11} style={{ marginRight: '4px', display: 'inline', verticalAlign: 'middle' }} />
                            Replying to <strong>{msg.replyTo.senderName || 'Unknown'}</strong>
                          </span>
                          <div style={{ color: 'var(--color-text-main)', fontSize: '0.82rem', marginTop: '2px', opacity: 0.85 }}>
                            {msg.replyTo.text}
                          </div>
                        </div>
                      )}

                      {messageText && (
                        <div className="chat-message-text">
                          {renderMessageContent(messageText)}
                        </div>
                      )}

                      {msg.attachmentUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxImageUrl(msg.attachmentUrl)}
                          className="chat-attachment-btn"
                          title="Click to enlarge image"
                        >
                          <img src={msg.attachmentUrl} alt="Attachment" loading="lazy" decoding="async" style={{ width: '100%', display: 'block' }} />
                          <span className="chat-attachment-zoom"><Maximize2 size={13} /></span>
                        </button>
                      )}

                      {msg.reactions && msg.reactions.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                          {msg.reactions.map(r => {
                            const hasReacted = (r.users || []).includes(currentUser?.email);
                            return (
                              <button
                                key={r.emoji}
                                type="button"
                                className={`chat-reaction-pill ${hasReacted ? 'is-reacted' : ''}`}
                                onClick={() => addMessageReaction(msg.id, r.emoji)}
                                title={(r.users || []).join(', ')}
                              >
                                <span>{r.emoji}</span>
                                <span style={{ fontSize: '0.74rem', fontWeight: '700' }}>{r.count}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Hover Actions */}
                    <div
                      className="chat-hover-actions"
                      style={{
                        opacity: (hoveredMsgId === msg.id || activeReactionMsgId === msg.id) ? 1 : 0,
                        visibility: (hoveredMsgId === msg.id || activeReactionMsgId === msg.id) ? 'visible' : 'hidden'
                      }}
                    >
                      <button type="button" className="chat-action-btn" onClick={() => { setReplyingTo(msg); inputRef.current?.focus(); }} title="Reply">
                        <Reply size={14} />
                      </button>
                      <div style={{ position: 'relative' }}>
                        <button type="button" className="chat-action-btn" onClick={() => setActiveReactionMsgId(activeReactionMsgId === msg.id ? null : msg.id)} title="React">
                          <Smile size={14} />
                        </button>
                        {activeReactionMsgId === msg.id && (
                          <div className="chat-reaction-picker">
                            {['👍', '❤️', '😂', '😮', '👀', '🔥'].map(emoji => (
                              <button
                                key={emoji}
                                type="button"
                                className="chat-reaction-opt"
                                onClick={() => { addMessageReaction(msg.id, emoji); setActiveReactionMsgId(null); }}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {canPinInCurrentChannel && togglePinChatMessage && (
                        <button
                          type="button"
                          className="chat-action-btn"
                          style={{ color: msg.pinned ? '#fbbf24' : undefined }}
                          onClick={() => togglePinChatMessage(msg.id, !msg.pinned)}
                          title={msg.pinned ? 'Unpin message' : 'Pin message'}
                        >
                          <Pin size={14} />
                        </button>
                      )}
                      {!isSelfMsg && (
                        <button
                          type="button"
                          className="chat-action-btn"
                          style={{ color: '#10b981' }}
                          onClick={() => {
                            const targetUser = senderUser || (users || []).find(u => u.email === msg.senderEmail) || {
                              email: msg.senderEmail,
                              firstName: msg.senderName || 'Staff',
                              lastName: '',
                              robloxUsername: '',
                              profilePicture: senderPfp || ''
                            };
                            initiateCall(targetUser);
                          }}
                          title={`Call ${msg.senderName || 'Staff'}`}
                        >
                          <Phone size={14} />
                        </button>
                      )}
                      {!isSelfMsg && (
                        <button type="button" className="chat-action-btn" onClick={() => handleReport(msg)} title="Report">
                          <Flag size={14} />
                        </button>
                      )}
                      {(isSelfMsg || isModOrAbove) && (
                        <button
                          type="button"
                          className="chat-action-btn"
                          style={{ color: '#ef4444' }}
                          onClick={() => {
                            if (window.confirm('Delete this message?')) deleteChatMessage(msg.id);
                          }}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', marginTop: 'auto' }}>
          {/* @Mention Autocomplete Popover */}
          {mentionCandidates.length > 0 && (
            <div className="chat-mention-popover glass-panel">
              {mentionCandidates.map(u => {
                const online = isUserOnline(u.email);
                return (
                  <button
                    key={u.email}
                    type="button"
                    onClick={() => insertMention(u)}
                    className="chat-mention-item"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: online ? '#10b981' : '#64748b', flexShrink: 0 }} />
                      <strong style={{ color: 'var(--color-text-main)', fontSize: '0.84rem' }}>{u.firstName} {u.lastName}</strong>
                      <span style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem' }}>@{u.robloxUsername}</span>
                    </div>
                    {(u.customRole || u.requestedRank) && (
                      <span className="alloc-meta-pill" style={{ padding: '1px 6px', fontSize: '0.7rem' }}>
                        {u.customRole || u.requestedRank}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {replyingTo && (
            <div className="chat-replying-banner">
              <div style={{ fontSize: '0.83rem', color: 'var(--color-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginRight: '12px' }}>
                <Reply size={12} style={{ marginRight: '6px', display: 'inline', verticalAlign: 'middle' }} />
                Replying to <strong>{replyingTo.senderName || 'Unknown'}</strong>: {(replyingTo.text || '').length > 50 ? (replyingTo.text || '').substring(0, 50) + '...' : (replyingTo.text || '[Attachment]')}
              </div>
              <button type="button" onClick={() => setReplyingTo(null)} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
          )}

          <form onSubmit={handleSend} className="staff-chat-input-bar" style={{ borderTopLeftRadius: replyingTo ? 0 : undefined, borderTopRightRadius: replyingTo ? 0 : undefined }}>
            <label className="chat-upload-btn" title="Attach Image (up to 5MB)">
              <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} disabled={isUploading} />
              <Paperclip size={19} color={attachment ? '#3b82f6' : 'var(--color-text-muted)'} />
            </label>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
              {attachment && (
                <div className="chat-attachment-preview">
                  {attachmentPreviewUrl && (
                    <img src={attachmentPreviewUrl} alt="" style={{ width: '32px', height: '32px', borderRadius: '6px', objectFit: 'cover' }} />
                  )}
                  <ImageIcon size={14} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{attachment.name}</span>
                  <button type="button" onClick={clearAttachment} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex' }}>
                    <X size={14} />
                  </button>
                </div>
              )}
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={e => handleInputChange(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Tab' && mentionCandidates.length > 0) {
                    e.preventDefault();
                    insertMention(mentionCandidates[0]);
                  } else if (e.key === 'Escape' && mentionQuery !== null) {
                    setMentionQuery(null);
                  }
                }}
                placeholder={isUploading ? 'Uploading attachment...' : `Message ${getChannelName()} (type @ to mention)...`}
                className="chat-composer-input"
                disabled={isUploading}
              />
            </div>

            <button type="submit" className="btn-primary" style={{ height: '42px', padding: '0 16px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }} disabled={(!inputText.trim() && !attachment) || isUploading}>
              <Send size={17} />
            </button>
          </form>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImageUrl && (
        <div className="alloc-modal-backdrop" onClick={() => setLightboxImageUrl(null)}>
          <div style={{ position: 'relative', maxWidth: '92vw', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImageUrl(null)}
              style={{ position: 'absolute', top: '-14px', right: '-14px', width: '34px', height: '34px', borderRadius: '50%', background: '#0f172a', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={18} />
            </button>
            <img src={lightboxImageUrl} alt="Full preview" style={{ maxWidth: '90vw', maxHeight: '85vh', borderRadius: '12px', display: 'block', boxShadow: '0 25px 60px rgba(0,0,0,0.65)' }} />
          </div>
        </div>
      )}

      {/* Group Members Modal */}
      {showMembersModal && currentGroup && (
        <div className="alloc-modal-backdrop" onClick={() => setShowMembersModal(false)}>
          <div className="glass-panel alloc-modal-box" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={18} color="#a78bfa" /> {currentGroup.name} Members
              </h3>
              <button type="button" onClick={() => setShowMembersModal(false)} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
              {getGroupMembers(currentGroup).map(email => {
                const u = userMap.get(email.toLowerCase());
                const online = isUserOnline(email);
                const isSelf = email.toLowerCase().trim() === myEmail;
                return (
                  <div key={email} className="alloc-undecided-row" style={{ padding: '9px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: online ? '#10b981' : '#64748b', flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--color-text-main)' }}>
                          {u ? `${u.firstName} ${u.lastName}` : email}
                        </div>
                        {u?.robloxUsername && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>@{u.robloxUsername}</div>
                        )}
                      </div>
                    </div>
                    {!isSelf && u && (
                      <button
                        type="button"
                        onClick={() => { setShowMembersModal(false); initiateCall(u); }}
                        className="btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '0.76rem', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#10b981' }}
                      >
                        <Phone size={12} /> Call
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Role Prompt Modal (Admin Only) */}
      {rolePromptTarget && (
        <div className="alloc-modal-backdrop">
          <div className="glass-panel alloc-modal-box">
            <h3 style={{ marginTop: 0, color: 'var(--color-text-main)' }}>Set Role for {rolePromptTarget.name}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginBottom: '14px' }}>
              This role will appear next to their name across the portal.
            </p>
            <form onSubmit={handleSetRole}>
              <input
                autoFocus
                type="text"
                value={newRoleInput}
                onChange={e => setNewRoleInput(e.target.value)}
                className="input-field"
                placeholder="e.g. Head of Security"
                style={{ marginBottom: '16px', width: '100%' }}
              />
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setRolePromptTarget(null)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Save Role</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateGroupModal && (
        <div className="alloc-modal-backdrop" onClick={() => setShowCreateGroupModal(false)}>
          <div className="glass-panel alloc-modal-box" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-main)' }}>
                <Users size={18} color="#8b5cf6" /> Create Group Chat
              </h3>
              <button type="button" onClick={() => setShowCreateGroupModal(false)} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateGroup}>
              <label style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', fontWeight: '600', marginBottom: '6px', display: 'block' }}>
                Group Name
              </label>
              <input
                autoFocus
                type="text"
                value={newGroupName}
                onChange={e => setNewGroupName(e.target.value)}
                placeholder="e.g. Flight Attendants, Operations Team"
                className="input-field"
                style={{ marginBottom: '14px', width: '100%' }}
                required
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <label style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', fontWeight: '600' }}>
                  Select Staff Members ({selectedGroupMembers.length} selected)
                </label>
                {selectedGroupMembers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedGroupMembers([])}
                    style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '600' }}
                  >
                    Clear All
                  </button>
                )}
              </div>

              <input
                type="text"
                placeholder="Search staff by name or Roblox..."
                value={groupMemberSearch}
                onChange={e => setGroupMemberSearch(e.target.value)}
                className="input-field"
                style={{ width: '100%', marginBottom: '10px', fontSize: '0.85rem' }}
              />

              <div className="chat-group-picker-list">
                {approvedStaff
                  .filter(u => u.email !== currentUser?.email)
                  .filter(u => {
                    if (!groupMemberSearch.trim()) return true;
                    const q = groupMemberSearch.toLowerCase().trim();
                    return `${u.firstName || ''} ${u.lastName || ''} ${u.robloxUsername || ''}`.toLowerCase().includes(q);
                  })
                  .map(user => {
                    const isSelected = selectedGroupMembers.includes(user.email);
                    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.robloxUsername || 'Staff';
                    return (
                      <label
                        key={user.email}
                        className={`chat-group-picker-row ${isSelected ? 'is-selected' : ''}`}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedGroupMembers(prev => [...prev, user.email]);
                              else setSelectedGroupMembers(prev => prev.filter(em => em !== user.email));
                            }}
                            style={{ accentColor: '#8b5cf6', width: '16px', height: '16px', cursor: 'pointer' }}
                          />
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: user.profilePicture ? 'transparent' : '#8b5cf6',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            fontSize: '0.8rem',
                            fontWeight: '700',
                            color: '#fff'
                          }}>
                            {user.profilePicture ? (
                              <img src={user.profilePicture} alt={fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              fullName.charAt(0)
                            )}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: '600', color: 'var(--color-text-main)', fontSize: '0.88rem' }}>{fullName}</span>
                            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.74rem' }}>@{user.robloxUsername || 'staff'}</span>
                          </div>
                        </div>

                        {user.role && (
                          <span className="alloc-meta-pill" style={{ fontSize: '0.7rem', padding: '2px 7px', textTransform: 'capitalize' }}>
                            {user.role.replace('_', ' ')}
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowCreateGroupModal(false)} className="btn-secondary">Cancel</button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={!newGroupName.trim()}
                  style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)' }}
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {showAddMemberModal && currentGroup && (
        <div className="alloc-modal-backdrop" onClick={() => setShowAddMemberModal(false)}>
          <div className="glass-panel alloc-modal-box" style={{ maxWidth: '420px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-main)' }}>
                <UserPlus size={18} color="#10b981" /> Add Member to {currentGroup.name}
              </h3>
              <button type="button" onClick={() => setShowAddMemberModal(false)} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddMemberToCurrentGroup}>
              <label style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', fontWeight: '600', marginBottom: '6px', display: 'block' }}>
                Select Staff Member
              </label>
              <select
                value={memberToAdd}
                onChange={e => setMemberToAdd(e.target.value)}
                className="input-field"
                style={{ width: '100%', marginBottom: '16px' }}
                required
              >
                <option value="">Choose staff...</option>
                {approvedStaff
                  .filter(u => u.email && !getGroupMembers(currentGroup).includes(u.email))
                  .map(u => (
                    <option key={u.email} value={u.email}>
                      {u.firstName} {u.lastName} (@{u.robloxUsername || 'staff'})
                    </option>
                  ))}
              </select>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowAddMemberModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={!memberToAdd}>Add Member</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
