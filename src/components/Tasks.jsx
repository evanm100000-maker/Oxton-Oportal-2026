import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { CheckSquare, Clock, Plus, Trash2, CheckCircle, X, ListChecks } from 'lucide-react';

export default function Tasks() {
  const { currentUser, activeUsers, tasks, addTask, updateTaskStatus, deleteTask } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [assignedToEmails, setAssignedToEmails] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const myTasks = safeTasks.filter(t => t.assignedToEmail === currentUser.email);
  const tasksToDisplay = currentUser.isAdmin ? safeTasks : myTasks;
  const pendingCount = tasksToDisplay.filter(t => t.status !== 'Completed').length;
  const completedCount = tasksToDisplay.filter(t => t.status === 'Completed').length;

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

  return (
    <div style={styles.container}>
      <div className="portal-header">
        <div className="portal-header-left">
          <div className="portal-header-icon" style={{ background: 'rgba(20, 184, 166, 0.16)', border: '1px solid rgba(20, 184, 166, 0.35)', color: '#14b8a6' }}>
            <CheckSquare size={22} />
          </div>
          <div>
            <h3 className="portal-header-title">Tasks &amp; Assignments</h3>
            <p className="portal-header-sub">
              {currentUser.isAdmin ? 'Manage and assign operational tasks to staff members.' : 'View and complete your assigned staff tasks.'}
            </p>
          </div>
        </div>
        {currentUser.isAdmin && (
          <button
            type="button"
            className={showForm ? 'btn-secondary' : 'btn-primary'}
            style={{ padding: '10px 16px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            <span>{showForm ? 'Cancel' : 'Assign New Task'}</span>
          </button>
        )}
      </div>

      {/* KPI Summary */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div style={{ ...styles.kpiIcon, background: 'rgba(99, 102, 241, 0.14)', color: '#818cf8' }}>
            <ListChecks size={18} />
          </div>
          <div>
            <div style={styles.kpiVal}>{tasksToDisplay.length}</div>
            <div style={styles.kpiLbl}>Total Tasks</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.kpiIcon, background: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b' }}>
            <Clock size={18} />
          </div>
          <div>
            <div style={styles.kpiVal}>{pendingCount}</div>
            <div style={styles.kpiLbl}>Pending</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div style={{ ...styles.kpiIcon, background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
            <CheckCircle size={18} />
          </div>
          <div>
            <div style={styles.kpiVal}>{completedCount}</div>
            <div style={styles.kpiLbl}>Completed</div>
          </div>
        </div>
      </div>

      {showForm && currentUser.isAdmin && (
        <form onSubmit={handleAssign} className="glass-panel" style={styles.form}>
          <h4 style={styles.formTitle}>Assign New Task</h4>
          <div style={styles.formGroup}>
            <label style={styles.label}>Assign To *</label>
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' }}>
                {assignedToEmails.map(email => {
                  const u = activeUsers.find(user => user.email === email);
                  return (
                    <span key={email} style={styles.chip}>
                      {u ? `${u.firstName} ${u.lastName}` : email}
                      <button
                        type="button"
                        onClick={() => setAssignedToEmails(assignedToEmails.filter(e => e !== email))}
                        style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'flex' }}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Task Title *</label>
            <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="e.g. Host a training session" />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Description (Optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" style={{ minHeight: '90px', resize: 'vertical' }} placeholder="Add any specific details here..." />
          </div>
          <button type="submit" className="btn-primary" style={styles.submitBtn}>
            <Plus size={16} /> Assign Task
          </button>
        </form>
      )}

      <div style={styles.taskList}>
        {tasksToDisplay.length === 0 ? (
          <div className="portal-empty">
            <CheckSquare size={44} color="var(--color-text-muted)" style={{ opacity: 0.4 }} />
            <p style={{ margin: 0, fontSize: '0.95rem' }}>No tasks currently assigned.</p>
          </div>
        ) : (
          [...tasksToDisplay].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).map(task => {
            const isCompleted = task.status === 'Completed';
            const assignedUser = activeUsers.find(u => u.email === task.assignedToEmail);

            return (
              <div
                key={task.id}
                className="glass-panel interactive-card"
                style={{
                  ...styles.taskCard,
                  borderLeft: `4px solid ${isCompleted ? '#10b981' : '#f59e0b'}`
                }}
              >
                <div style={styles.taskContent}>
                  <div style={styles.taskHeader}>
                    <h4 style={{
                      ...styles.taskTitle,
                      textDecoration: isCompleted ? 'line-through' : 'none',
                      color: isCompleted ? 'var(--color-text-muted)' : 'var(--color-text-main)'
                    }}>
                      {task.title}
                    </h4>
                    {isCompleted ? (
                      <span className="badge badge-approved"><CheckCircle size={13} /> Completed</span>
                    ) : (
                      <span className="badge badge-pending"><Clock size={13} /> Pending</span>
                    )}
                  </div>
                  {task.description && <p style={styles.taskDesc}>{task.description}</p>}
                  <div style={styles.taskMeta}>
                    <span>Assigned by <strong>{task.assignedByName}</strong></span>
                    {currentUser.isAdmin && <span>• To {assignedUser ? `${assignedUser.firstName} ${assignedUser.lastName || ''}` : task.assignedToEmail}</span>}
                    <span>• {new Date(task.timestamp).toLocaleDateString()}</span>
                  </div>
                </div>

                <div style={styles.taskActions}>
                  {!isCompleted && (task.assignedToEmail === currentUser.email || currentUser.isAdmin) && (
                    <button type="button" onClick={() => updateTaskStatus(task.id, 'Completed')} className="btn-success" style={styles.actionBtn}>
                      <CheckCircle size={15} /> Mark Complete
                    </button>
                  )}
                  {isCompleted && currentUser.isAdmin && (
                    <button type="button" onClick={() => updateTaskStatus(task.id, 'Pending')} className="btn-secondary" style={styles.actionBtn}>
                      Reopen
                    </button>
                  )}
                  {currentUser.isAdmin && (
                    <button type="button" onClick={() => deleteTask(task.id)} className="btn-danger" style={{ ...styles.actionBtn, padding: '8px 10px' }} title="Delete task">
                      <Trash2 size={15} />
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
  kpiIcon: { width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  kpiVal: { fontSize: '1.25rem', fontWeight: '800', color: 'var(--color-text-main)', lineHeight: 1.1 },
  kpiLbl: { fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '2px' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' },
  formTitle: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { fontSize: '0.85rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  chip: { display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(99, 102, 241, 0.16)', color: '#a5b4fc', padding: '5px 10px', borderRadius: '999px', fontSize: '0.82rem', fontWeight: '600', border: '1px solid rgba(99, 102, 241, 0.35)' },
  submitBtn: { alignSelf: 'flex-start', padding: '10px 20px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' },
  taskList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  taskCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '18px 20px', gap: '16px', flexWrap: 'wrap' },
  taskContent: { display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '260px' },
  taskHeader: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  taskTitle: { fontSize: '1.05rem', fontWeight: '700', margin: 0 },
  taskDesc: { color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0, lineHeight: '1.5' },
  taskMeta: { display: 'flex', gap: '8px', color: 'var(--color-text-muted)', fontSize: '0.8rem', flexWrap: 'wrap' },
  taskActions: { display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 },
  actionBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '600' }
};
