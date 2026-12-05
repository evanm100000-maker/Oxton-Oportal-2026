import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import { Users, User, Trophy, ShieldAlert, Award, FileText, Send, X, Trash2, Medal, Plane, CheckCircle, Clock, Phone } from 'lucide-react';
import { isUserOnActiveLoa, cleanStaffName } from '../utils/timeUtils';

export default function AllStaff() {
  const { 
    users,
    onlineUsers, 
    busyUsers,
    flightLogs, 
    flights = [],
    quotaConfig,
    currentUser, 
    staffNotes, 
    addStaffNote, 
    deleteStaffNote, 
    awardMedal,
    infractions,
    loaRequests,
    reports
  } = useApp();
  const { initiateCall } = useCall();
  
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [manageTab, setManageTab] = useState('notes');
  const [noteType, setNoteType] = useState('Performance');
  const [noteText, setNoteText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const displayUsers = users ? users.filter(u => u?.approved && u?.role !== 'passenger') : [];

  const getStaffTotalCompletedFlights = (email) => {
    if (!email) return 0;
    const safeEmail = email.replace(/\./g, ',');
    const flightIds = new Set();
    
    (flightLogs || []).forEach(log => {
      if (log.status === 'Approved' && log.submitterEmail === email) {
        flightIds.add(log.flightId || log.id);
      }
    });

    (flights || []).forEach(f => {
      const mark = f.attendanceRecord?.[safeEmail];
      if (f.registerSubmitted && (mark === 'Present' || mark === 'Late')) {
        flightIds.add(f.id);
      }
    });

    return flightIds.size;
  };

  const calculateBadge = (email) => {
    const flightsCount = getStaffTotalCompletedFlights(email);
    if (flightsCount >= 50) return { label: 'Platinum', color: '#e5e7eb' };
    if (flightsCount >= 30) return { label: 'Gold', color: '#fbbf24' };
    if (flightsCount >= 20) return { label: 'Silver', color: '#9ca3af' };
    if (flightsCount >= 10) return { label: 'Bronze', color: '#b45309' };
    return null;
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    addStaffNote(selectedStaff.email, noteType, noteText);
    setNoteText('');
  };

  return (
    <div style={styles.container}>
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'rgba(139, 92, 246, 0.16)',
            border: '1px solid rgba(139, 92, 246, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Users size={22} color="#a78bfa" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>All Staff</h3>
            <p style={styles.subtitle}>Roles, online status, and staff directory.</p>
          </div>
        </div>
        <div style={styles.statsBadge}>
          <Users size={16} />
          <span>{displayUsers.length} Staff</span>
        </div>
      </div>
      
      <div>
        <input 
          type="text" 
          placeholder="Search staff by name or username..." 
          value={searchQuery} 
          onChange={(e) => setSearchQuery(e.target.value)} 
          className="input-field" 
          style={{ width: '100%', maxWidth: '380px' }} 
        />
      </div>

      <div style={styles.grid}>
        {displayUsers.filter(user => `${user.firstName} ${user.lastName} ${user.robloxUsername}`.toLowerCase().includes(searchQuery.toLowerCase())).map(user => {
          const safeEmail = user.email ? user.email.replace(/\./g, ',') : '';
          const presence = safeEmail ? onlineUsers[safeEmail] : null;
          const isOnline = !!presence;
          const isIdle = presence && typeof presence === 'object' && presence.state === 'idle';
          const isBusy = !!(safeEmail && busyUsers && busyUsers[safeEmail]);
          const badge = calculateBadge(user.email);
          const goldMedals = user.goldMedals || 0;
          const silverMedals = user.silverMedals || 0;
          const bronzeMedals = user.bronzeMedals || 0;
          const hasMedals = goldMedals > 0 || silverMedals > 0 || bronzeMedals > 0;
          const isSuspended = user.suspendedUntil && new Date(user.suspendedUntil).getTime() > Date.now();
          const isOnLOA = isUserOnActiveLoa(user.email, loaRequests);
          
          return (
            <div key={user.email} style={styles.card} className="glass-panel interactive-card">
              <div style={styles.profileSection}>
                <div style={styles.avatarContainer}>
                  {user.profilePicture ? (
                    <img 
                      src={user.profilePicture} 
                      alt={user.robloxUsername} 
                      style={styles.avatar} 
                    />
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
                            : '0 0 8px rgba(16, 185, 129, 0.6)'
                      }} 
                      title={isBusy ? "Busy (In Call)" : isIdle ? "Away / Idle" : "Online (Active)"}
                    />
                  )}
                </div>
                
                <div style={styles.userInfo}>
                  <div style={styles.nameRow}>
                    <strong style={styles.name}>{cleanStaffName(`${user.firstName} ${user.lastName}`.trim(), isOnLOA)}</strong>
                    {isSuspended && (
                      <span style={{ padding: '2px 6px', borderRadius: '4px', background: 'rgba(220, 38, 38, 0.2)', border: '1px solid #dc2626', color: '#f87171', fontSize: '0.7rem', fontWeight: 'bold' }}>SUSPENDED</span>
                    )}
                    {isOnLOA && (
                      <span style={{ padding: '2px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: '0.7rem', fontWeight: 'bold' }}>LOA</span>
                    )}
                    {badge && (
                      <span style={{...styles.rankBadge, color: badge.color, borderColor: badge.color}}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <span style={styles.username}>@{user.robloxUsername}</span>
                  {hasMedals && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '6px', fontSize: '0.8rem', fontWeight: 'bold' }}>
                      {goldMedals > 0 && <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '2px' }}><Trophy size={12}/> {goldMedals}</span>}
                      {silverMedals > 0 && <span style={{ color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '2px' }}><Medal size={12}/> {silverMedals}</span>}
                      {bronzeMedals > 0 && <span style={{ color: '#b45309', display: 'flex', alignItems: 'center', gap: '2px' }}><Award size={12}/> {bronzeMedals}</span>}
                    </div>
                  )}
                </div>
              </div>
              
              <div style={styles.roleSection}>
                <div style={styles.roleBadges}>
                  {user.isAdmin && <span className="badge badge-admin">Admin</span>}
                  {user.customRole ? (
                    <span style={styles.customRole}>{user.customRole}</span>
                  ) : (
                    <span style={styles.defaultRole}>Staff</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {user.email !== currentUser?.email && (
                    <button 
                      onClick={() => initiateCall(user)} 
                      style={styles.callBtn}
                      title={`Call ${user.firstName}`}
                    >
                      <Phone size={13} /> Call
                    </button>
                  )}
                  {currentUser.isAdmin && (
                    <button onClick={() => { setSelectedStaff(user); setManageTab('notes'); }} style={styles.manageBtn}>
                      Manage
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedStaff && currentUser.isAdmin && (() => {
        const currentStaff = users.find(u => u.email === selectedStaff.email) || selectedStaff;
        return createPortal(
          <div style={styles.modalOverlay}>
            <div className="glass-panel" style={styles.modalContent}>
              <div style={styles.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h3 style={styles.modalTitle}>Manage Staff: {currentStaff.firstName} {currentStaff.lastName}</h3>
                  {currentStaff.email !== currentUser?.email && (
                    <button 
                      onClick={() => initiateCall(currentStaff)} 
                      style={styles.modalCallBtn}
                      title={`Call ${currentStaff.firstName}`}
                    >
                      <Phone size={14} /> Call Staff
                    </button>
                  )}
                </div>
                <button onClick={() => setSelectedStaff(null)} style={styles.closeModalBtn}><X size={20}/></button>
              </div>

            <div style={styles.modalBody}>
              <div style={{display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '16px'}}>
                <button onClick={() => setManageTab('notes')} style={{...styles.tabBtn, background: manageTab === 'notes' ? '#2563eb' : 'transparent', color: manageTab === 'notes' ? '#fff' : '#9ca3af'}}>Notes & SOTW</button>
                <button onClick={() => setManageTab('history')} style={{...styles.tabBtn, background: manageTab === 'history' ? '#2563eb' : 'transparent', color: manageTab === 'history' ? '#fff' : '#9ca3af'}}>Staff History</button>
                <button onClick={() => setManageTab('promotion')} style={{...styles.tabBtn, background: manageTab === 'promotion' ? '#2563eb' : 'transparent', color: manageTab === 'promotion' ? '#fff' : '#9ca3af'}}>Promotion Checker</button>
              </div>

              {manageTab === 'notes' && (
                <>
                  <div style={styles.sotwAction}>
                    <div style={styles.sotwInfo}>
                      <Trophy size={20} color="#fbbf24" />
                      <strong>Star of the Week Medals</strong>
                      <div style={{color: '#9ca3af', fontSize: '0.9rem', display: 'flex', gap: '8px', marginTop: '4px'}}>
                        <span style={{ color: '#f59e0b' }}>🥇 {currentStaff.goldMedals || 0}</span>
                        <span style={{ color: '#9ca3af' }}>🥈 {currentStaff.silverMedals || 0}</span>
                        <span style={{ color: '#b45309' }}>🥉 {currentStaff.bronzeMedals || 0}</span>
                      </div>
                    </div>
                    { (currentUser.siteRole === 'Owner' || currentUser.email === 'evanm.100000@gmail.com') && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                        <button 
                          onClick={() => awardMedal(currentStaff.email, 'gold')} 
                          style={{...styles.awardSotwBtn, background: '#f59e0b', color: '#fff'}}
                          disabled={currentStaff.email === currentUser.email}
                        >
                          🥇 Gold
                        </button>
                        <button 
                          onClick={() => awardMedal(currentStaff.email, 'silver')} 
                          style={{...styles.awardSotwBtn, background: '#9ca3af', color: '#fff'}}
                          disabled={currentStaff.email === currentUser.email}
                        >
                          🥈 Silver
                        </button>
                        <button 
                          onClick={() => awardMedal(currentStaff.email, 'bronze')} 
                          style={{...styles.awardSotwBtn, background: '#b45309', color: '#fff'}}
                          disabled={currentStaff.email === currentUser.email}
                        >
                          🥉 Bronze
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={styles.notesSection}>
                    <h4 style={styles.notesTitle}><FileText size={18} /> Private Staff Notes</h4>
                    <p style={styles.notesDesc}>These notes are only visible to Administrators.</p>

                    <form onSubmit={handleAddNote} style={styles.noteForm}>
                      <div style={styles.noteFormRow}>
                        <select value={noteType} onChange={(e) => setNoteType(e.target.value)} style={styles.noteSelect}>
                          <option value="Performance">Performance</option>
                          <option value="Behaviour">Behaviour</option>
                          <option value="Promotion Recommendation">Promotion Recommendation</option>
                          <option value="General">General</option>
                        </select>
                        <input 
                          type="text" 
                          required 
                          value={noteText} 
                          onChange={(e) => setNoteText(e.target.value)} 
                          placeholder="Add a private note..." 
                          style={styles.noteInput} 
                        />
                        <button type="submit" style={styles.addNoteBtn}><Send size={16}/></button>
                      </div>
                    </form>

                    <div style={styles.notesList}>
                      {staffNotes.filter(n => n.staffEmail === currentStaff.email).length === 0 ? (
                        <p style={styles.emptyNotes}>No notes found for this staff member.</p>
                      ) : (
                        staffNotes.filter(n => n.staffEmail === currentStaff.email).sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp)).map(note => (
                          <div key={note.id} style={styles.noteItem}>
                            <div style={styles.noteHeader}>
                              <span style={styles.noteTypeBadge}>{note.type}</span>
                              <span style={styles.noteMeta}>By {note.adminName} • {new Date(note.timestamp).toLocaleDateString()}</span>
                            </div>
                            <p style={styles.noteTextDisplay}>{note.text}</p>
                            <button onClick={() => deleteStaffNote(note.id)} style={styles.deleteNoteBtn}><Trash2 size={14}/></button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}

              {manageTab === 'history' && (() => {
                const staffReports = reports.filter(r => r.reporterEmail === currentStaff.email);
                const staffLogs = flightLogs.filter(l => l.submitterEmail === currentStaff.email);
                const staffInfs = infractions.filter(i => i.staffEmail === currentStaff.email);
                const staffLoas = loaRequests.filter(l => l.userEmail === currentStaff.email);
                const totalCompleted = getStaffTotalCompletedFlights(currentStaff.email);
                const safeEmail = currentStaff.email.replace(/\./g, ',');
                
                // Collect flight register records for this staff member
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
                      submittedAt: f.registerSubmittedAt
                    });
                  }
                });

                // Also merge user.attendedFlights if available
                (currentStaff.attendedFlights || []).forEach(af => {
                  if (!registerAttendances.some(r => r.flightId === af.flightId)) {
                    registerAttendances.push({
                      flightId: af.flightId,
                      flightCode: af.flightCode,
                      date: af.date,
                      time: af.time,
                      location: af.location,
                      status: af.status,
                      isSubmitted: true,
                      submittedAt: af.submittedAt
                    });
                  }
                });

                return (
                  <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
                    <h4 style={{color: '#fff', margin: 0}}>Summary Record for {currentStaff.firstName}</h4>
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px'}}>
                      <div className="glass-panel" style={{padding: '14px', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.3)'}}>
                        <h5 style={{margin: '0 0 6px 0', color: '#60a5fa', fontSize: '0.82rem', textTransform: 'uppercase'}}>Completed Flights</h5>
                        <p style={{margin: 0, fontSize: '1.4rem', color: '#fff', fontWeight: 'bold'}}>{totalCompleted} <span style={{fontSize: '0.8rem', color: '#9ca3af'}}>total</span></p>
                      </div>
                      <div className="glass-panel" style={{padding: '14px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.3)'}}>
                        <h5 style={{margin: '0 0 6px 0', color: '#34d399', fontSize: '0.82rem', textTransform: 'uppercase'}}>Flight Quota</h5>
                        <p style={{margin: 0, fontSize: '1.4rem', color: '#34d399', fontWeight: 'bold'}}>{Math.min(3, Number(currentStaff.quotaFlights || 0))} / 3 <span style={{fontSize: '0.8rem', color: '#9ca3af'}}>flights</span></p>
                      </div>
                      <div className="glass-panel" style={{padding: '14px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.3)'}}>
                        <h5 style={{margin: '0 0 6px 0', color: '#f87171', fontSize: '0.82rem', textTransform: 'uppercase'}}>Consequences</h5>
                        <p style={{margin: 0, fontSize: '1.4rem', color: staffInfs.length > 0 ? '#ef4444' : '#10b981', fontWeight: 'bold'}}>{staffInfs.length}</p>
                      </div>
                      <div className="glass-panel" style={{padding: '14px', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.3)'}}>
                        <h5 style={{margin: '0 0 6px 0', color: '#fbbf24', fontSize: '0.82rem', textTransform: 'uppercase'}}>LOA Requests</h5>
                        <p style={{margin: 0, fontSize: '1.4rem', color: '#fff', fontWeight: 'bold'}}>{staffLoas.length}</p>
                      </div>
                    </div>

                    {/* Flight Register Attendance on Profile */}
                    <div style={{ marginTop: '8px' }}>
                      <h5 style={{ color: '#fff', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Plane size={16} color="#3b82f6" /> Flight Attendance Records ({registerAttendances.length})
                      </h5>
                      {registerAttendances.length === 0 ? (
                        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', color: '#9ca3af', fontSize: '0.88rem', textAlign: 'center' }}>
                          No flight register attendances on profile yet.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                          {registerAttendances.map((rec, i) => (
                            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
                              <div>
                                <span style={{ fontWeight: '700', color: '#fff' }}>{rec.flightCode}</span>
                                <span style={{ color: '#9ca3af', fontSize: '0.8rem', marginLeft: '10px' }}>{rec.location} &bull; {rec.date}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  fontSize: '0.78rem',
                                  fontWeight: '700',
                                  background: rec.status === 'Present' ? 'rgba(16, 185, 129, 0.2)' : rec.status === 'Late' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                                  color: rec.status === 'Present' ? '#34d399' : rec.status === 'Late' ? '#fbbf24' : '#f87171',
                                  border: `1px solid ${rec.status === 'Present' ? '#10b981' : rec.status === 'Late' ? '#f59e0b' : '#ef4444'}`
                                }}>
                                  {rec.status}
                                </span>
                                {rec.isSubmitted && <span style={{ fontSize: '0.75rem', color: '#34d399' }}>✓ Verified</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {manageTab === 'promotion' && (() => {
                const logins = currentStaff.loginHistory || [];
                const approvedFlights = getStaffTotalCompletedFlights(currentStaff.email);
                const infs = infractions.filter(i => i.staffEmail === currentStaff.email).length;

                const reasons = [];
                
                if (approvedFlights < 10) reasons.push(`Flights: Needs 10 completed flights (has ${approvedFlights})`);
                if (infs > 2) reasons.push(`Consequences: Must have 2 or fewer (has ${infs})`);

                const isEligible = reasons.length === 0;

                return (
                  <div style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
                    <h4 style={{color: '#fff', margin: 0}}>Promotion Eligibility Checker</h4>
                    <div style={{
                      padding: '20px', 
                      borderRadius: '12px', 
                      background: isEligible ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                      border: isEligible ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}>
                      <h3 style={{color: isEligible ? '#10b981' : '#ef4444', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px'}}>
                        {isEligible ? <Award size={24} /> : <ShieldAlert size={24} />}
                        {isEligible ? 'Eligible for promotion' : 'Not eligible for promotion'}
                      </h3>
                      {!isEligible && (
                        <div style={{display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px'}}>
                          <strong style={{color: '#fca5a5', fontSize: '0.9rem'}}>Reason(s):</strong>
                          <ul style={{margin: 0, paddingLeft: '20px', color: '#f87171', fontSize: '0.9rem'}}>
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
        );
      })()}
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '24px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '16px' },
  headerText: { display: 'flex', flexDirection: 'column', gap: '4px' },
  title: { fontSize: '1.25rem', fontWeight: '700', color: 'var(--color-text-main)' },
  subtitle: { fontSize: '0.9rem', color: '#9ca3af' },
  statsBadge: { display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(37, 99, 235, 0.1)', border: '1px solid rgba(37, 99, 235, 0.2)', padding: '8px 16px', borderRadius: '8px', color: '#93c5fd', fontSize: '0.9rem', fontWeight: '600' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' },
  card: { padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' },
  profileSection: { display: 'flex', alignItems: 'center', gap: '16px' },
  avatarContainer: { position: 'relative', width: '48px', height: '48px' },
  avatar: { width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(255,255,255,0.1)' },
  avatarPlaceholder: { width: '100%', height: '100%', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', border: '2px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  onlineDot: { position: 'absolute', bottom: '0', right: '0', width: '14px', height: '14px', background: '#10b981', border: '2px solid var(--color-bg-deep)', borderRadius: '50%', boxShadow: '0 0 8px rgba(16, 185, 129, 0.6)' },
  userInfo: { display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 },
  nameRow: { display: 'flex', alignItems: 'center', gap: '8px' },
  name: { fontSize: '1.05rem', fontWeight: '600', color: 'var(--color-text-main)' },
  rankBadge: { padding: '2px 6px', borderRadius: '4px', border: '1px solid', fontSize: '0.7rem', fontWeight: 'bold', textTransform: 'uppercase' },
  username: { fontSize: '0.85rem', color: '#9ca3af' },
  sotwWins: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: '#fbbf24', marginTop: '4px', fontWeight: '600' },
  roleSection: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' },
  roleBadges: { display: 'flex', gap: '8px', alignItems: 'center' },
  customRole: { fontSize: '0.85rem', color: '#c4b5fd', fontWeight: '500' },
  defaultRole: { fontSize: '0.85rem', color: '#9ca3af' },
  manageBtn: { padding: '4px 10px', background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '4px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer' },
  callBtn: { display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 12px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.25) 100%)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.45)', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.15s ease' },
  modalCallBtn: { display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer', boxShadow: '0 2px 8px rgba(16, 185, 129, 0.35)', transition: 'all 0.15s ease' },
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' },
  modalContent: { width: '90%', maxWidth: '600px', background: '#1e293b', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  modalHeader: { padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { margin: 0, fontSize: '1.25rem', fontWeight: '600', color: '#fff' },
  closeModalBtn: { background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '4px' },
  modalBody: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', maxHeight: '70vh', overflowY: 'auto' },
  sotwAction: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.2)', borderRadius: '8px' },
  sotwInfo: { display: 'flex', alignItems: 'center', gap: '12px', color: '#fff' },
  awardSotwBtn: { padding: '8px 16px', background: '#fbbf24', color: '#000', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' },
  notesSection: { display: 'flex', flexDirection: 'column', gap: '16px' },
  notesTitle: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', margin: 0, color: '#fff' },
  notesDesc: { margin: 0, fontSize: '0.9rem', color: '#9ca3af' },
  noteForm: { display: 'flex', flexDirection: 'column', gap: '8px' },
  noteFormRow: { display: 'flex', gap: '8px' },
  noteSelect: { padding: '10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: '#fff', outline: 'none' },
  noteInput: { flex: 1, padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: '#fff', outline: 'none' },
  addNoteBtn: { padding: '0 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  notesList: { display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' },
  emptyNotes: { color: 'rgba(255,255,255,0.3)', fontStyle: 'italic', fontSize: '0.9rem', textAlign: 'center', padding: '20px 0' },
  noteItem: { padding: '16px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)', position: 'relative' },
  noteHeader: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' },
  noteTypeBadge: { padding: '2px 8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold', color: '#e2e8f0' },
  noteMeta: { fontSize: '0.8rem', color: '#9ca3af' },
  noteTextDisplay: { margin: 0, fontSize: '0.95rem', color: '#d1d5db', lineHeight: '1.5' },
  deleteNoteBtn: { position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px', opacity: 0.7 },
  tabBtn: { padding: '8px 16px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }
};
