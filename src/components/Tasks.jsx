import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { CheckSquare, Clock, Plus, Trash2, CheckCircle, X } from 'lucide-react';

export default function Tasks() {
  const { currentUser, activeUsers, tasks, addTask, updateTaskStatus, deleteTask } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [assignedToEmails, setAssignedToEmails] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const myTasks = tasks.filter(t => t.assignedToEmail === currentUser.email);
  const allTasks = tasks; // Admin views all tasks

  const handleAssign = (e) => {
    e.preventDefault();
    if (assignedToEmails.length === 0 || !title) return;
    
    assignedToEmails.forEach(email => {
      addTask({ assignedToEmail: email, title, description });
    });
    
    setAssignedToEmails([]);
    setTitle('');
    setDescription('');
    setShowForm(false);
  };

  const tasksToDisplay = currentUser.isAdmin ? allTasks : myTasks;

  return (
    <div style={styles.container}>
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'rgba(20, 184, 166, 0.16)',
            border: '1px solid rgba(20, 184, 166, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <CheckSquare size={22} color="#14b8a6" />
          </div>
          <div style={styles.headerText}>
            <h3 style={styles.title}>Tasks &amp; Assignments</h3>
            <p style={styles.subtitle}>{currentUser.isAdmin ? 'Assign and track staff tasks.' : 'View and complete tasks assigned to you.'}</p>
          </div>
        </div>
        {currentUser.isAdmin && (
          <button className={showForm ? 'btn-secondary' : 'btn-primary'} style={styles.newButton} onClick={() => setShowForm(!showForm)}>
            <Plus size={17} /> {showForm ? 'Cancel' : 'Assign Task'}
          </button>
        )}
      </div>

      {showForm && currentUser.isAdmin && (
        <form onSubmit={handleAssign} className="glass-panel slam-element" style={styles.form}>
          <h4 style={styles.formTitle}>Assign Task</h4>
          <div style={styles.formGroup}>
            <label style={styles.label}>Assign To *</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <select 
                value="" 
                onChange={(e) => {
                  if (e.target.value && !assignedToEmails.includes(e.target.value)) {
                    setAssignedToEmails([...assignedToEmails, e.target.value]);
                  }
                }} 
                className="input-field"
              >
                <option value="">-- Add Staff to Task --</option>
                {activeUsers.filter(u => !assignedToEmails.includes(u.email)).map(u => (
                  <option key={u.email} value={u.email}>{u.firstName} {u.lastName} (@{u.robloxUsername})</option>
                ))}
              </select>
              {assignedToEmails.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                  {assignedToEmails.map(email => {
                    const u = activeUsers.find(user => user.email === email);
                    return (
                      <div key={email} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(99, 102, 241, 0.18)', color: '#a5b4fc', padding: '6px 10px', borderRadius: '8px', fontSize: '0.84rem', border: '1px solid rgba(99, 102, 241, 0.35)' }}>
                        {u ? u.firstName + ' ' + u.lastName : email}
                        <button type="button" onClick={() => setAssignedToEmails(assignedToEmails.filter(e => e !== email))} style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'flex', marginLeft: '2px' }}><X size={14} /></button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Task Title</label>
            <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="e.g. Host a training session" />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Details (Optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" style={{ minHeight: '80px', resize: 'vertical' }} placeholder="Add any extra details here..."></textarea>
          </div>
          <button type="submit" className="btn-primary" style={styles.submitBtn}>Assign Task</button>
        </form>
      )}

      <div style={styles.taskList}>
        {tasksToDisplay.length === 0 ? (
          <div className="portal-empty-state">
            <CheckSquare size={42} style={{ opacity: 0.35 }} />
            <p style={{ margin: 0, fontWeight: '600', color: 'var(--color-text-main)' }}>No tasks right now</p>
            <span style={{ fontSize: '0.85rem' }}>Tasks assigned to you will show up here.</span>
          </div>
        ) : (
          [...tasksToDisplay].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).map(task => {
            const isCompleted = task.status === 'Completed';
            const assignedUser = activeUsers.find(u => u.email === task.assignedToEmail);
            
            return (
              <div key={task.id} className="glass-panel interactive-card" style={styles.taskCard}>
                <div style={styles.taskContent}>
                  <div style={styles.taskHeader}>
                    <h4 style={{...styles.taskTitle, textDecoration: isCompleted ? 'line-through' : 'none', color: isCompleted ? 'var(--color-text-muted)' : 'var(--color-text-main)'}}>{task.title}</h4>
                    {isCompleted ? (
                      <span className="badge badge-approved"><CheckCircle size={13}/> Completed</span>
                    ) : (
                      <span className="badge badge-pending"><Clock size={13}/> Pending</span>
                    )}
                  </div>
                  {task.description && <p style={styles.taskDesc}>{task.description}</p>}
                  <div style={styles.taskMeta}>
                    <span>Assigned by {task.assignedByName}</span>
                    {currentUser.isAdmin && <span>• Assigned to {assignedUser ? assignedUser.firstName : task.assignedToEmail}</span>}
                    <span>• {new Date(task.timestamp).toLocaleDateString()}</span>
                  </div>
                </div>
                
                <div style={styles.taskActions}>
                  {!isCompleted && (task.assignedToEmail === currentUser.email || currentUser.isAdmin) && (
                    <button onClick={() => updateTaskStatus(task.id, 'Completed')} className="btn-success" style={styles.completeBtn}>
                      <CheckCircle size={16} /> Mark Complete
                    </button>
                  )}
                  {isCompleted && currentUser.isAdmin && (
                    <button onClick={() => updateTaskStatus(task.id, 'Pending')} className="btn-secondary" style={styles.reopenBtn}>
                      Reopen
                    </button>
                  )}
                  {currentUser.isAdmin && (
                    <button onClick={() => deleteTask(task.id)} className="btn-danger" style={styles.deleteBtn} title="Delete task">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px' },
  headerText: { display: 'flex', flexDirection: 'column', gap: '2px' },
  title: { fontSize: '1.25rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0 },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: 0 },
  newButton: { display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: '600', cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' },
  formTitle: { fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { fontSize: '0.85rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  submitBtn: { padding: '11px 20px', borderRadius: '10px', fontWeight: '600', cursor: 'pointer', alignSelf: 'flex-start' },
  taskList: { display: 'flex', flexDirection: 'column', gap: '14px' },
  taskCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '20px', gap: '16px', flexWrap: 'wrap' },
  taskContent: { display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, minWidth: '280px' },
  taskHeader: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  taskTitle: { fontSize: '1.08rem', fontWeight: '700', margin: 0 },
  taskDesc: { color: 'var(--color-text-muted)', fontSize: '0.92rem', margin: 0, lineHeight: '1.5' },
  taskMeta: { display: 'flex', gap: '8px', color: 'var(--color-text-muted)', fontSize: '0.82rem', flexWrap: 'wrap' },
  taskActions: { display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 },
  completeBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', fontSize: '0.84rem', fontWeight: '600' },
  reopenBtn: { padding: '8px 14px', borderRadius: '8px', fontSize: '0.84rem', fontWeight: '600' },
  deleteBtn: { display: 'inline-flex', alignItems: 'center', padding: '8px 10px', borderRadius: '8px' }
};
