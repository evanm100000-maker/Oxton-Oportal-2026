import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  CheckSquare, Clock, Plus, Trash2, CheckCircle, X, Search,
  Play, AlertCircle, Calendar, Edit3, RotateCcw
} from 'lucide-react';
import { renderTextWithLinks } from '../utils/linkUtils';

const TASK_CATEGORIES = ['General', 'Operations', 'Training', 'Moderation', 'Documentation'];
const TASK_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];

function priorityMeta(priority) {
  switch (priority) {
    case 'Urgent':
      return { color: '#f87171', bg: 'rgba(239, 68, 68, 0.16)', border: 'rgba(239, 68, 68, 0.4)' };
    case 'High':
      return { color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.4)' };
    case 'Low':
      return { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.3)' };
    default:
      return { color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.35)' };
  }
}

export default function Tasks() {
  const { currentUser, activeUsers = [], tasks = [], addTask, editTask, updateTaskStatus, deleteTask } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [assignedToEmails, setAssignedToEmails] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [category, setCategory] = useState('General');
  const [dueDate, setDueDate] = useState('');

  const [scopeTab, setScopeTab] = useState(currentUser?.isAdmin ? 'all' : 'mine'); // 'mine' | 'all'
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Pending' | 'In Progress' | 'Completed'
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const resetForm = () => {
    setEditingTaskId(null);
    setAssignedToEmails([]);
    setTitle('');
    setDescription('');
    setPriority('Normal');
    setCategory('General');
    setDueDate('');
    setShowForm(false);
  };

  const startEdit = (task) => {
    setEditingTaskId(task.id);
    setAssignedToEmails(task.assignedToEmail ? [task.assignedToEmail] : []);
    setTitle(task.title || '');
    setDescription(task.description || '');
    setPriority(task.priority || 'Normal');
    setCategory(task.category || 'General');
    setDueDate(task.dueDate || '');
    setShowForm(true);
  };

  const handleAssign = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingTaskId) {
      editTask?.(editingTaskId, {
        title: title.trim(),
        description: description.trim(),
        priority,
        category,
        dueDate: dueDate || null,
        assignedToEmail: assignedToEmails[0] || undefined
      });
      resetForm();
      return;
    }

    if (assignedToEmails.length === 0) return;
    assignedToEmails.forEach(email => {
      addTask({
        assignedToEmail: email,
        title: title.trim(),
        description: description.trim(),
        priority,
        category,
        dueDate: dueDate || null
      });
    });
    resetForm();
  };

  const baseTasks = useMemo(() => {
    const safe = Array.isArray(tasks) ? tasks.filter(Boolean) : [];
    if (currentUser?.isAdmin && scopeTab === 'all') return safe;
    const myEmail = (currentUser?.email || '').toLowerCase().trim();
    return safe.filter(t => (t.assignedToEmail || '').toLowerCase().trim() === myEmail);
  }, [tasks, currentUser?.isAdmin, currentUser?.email, scopeTab]);

  const kpis = useMemo(() => {
    const pending = baseTasks.filter(t => t.status === 'Pending').length;
    const inProgress = baseTasks.filter(t => t.status === 'In Progress').length;
    const completed = baseTasks.filter(t => t.status === 'Completed').length;
    const overdue = baseTasks.filter(t => t.status !== 'Completed' && t.dueDate && t.dueDate < todayStr).length;
    return { total: baseTasks.length, pending, inProgress, completed, overdue };
  }, [baseTasks, todayStr]);

  const displayedTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseTasks
      .filter(t => {
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (priorityFilter !== 'All' && (t.priority || 'Normal') !== priorityFilter) return false;
        if (!q) return true;
        const assignee = activeUsers.find(u => u.email === t.assignedToEmail);
        const assigneeName = assignee ? `${assignee.firstName} ${assignee.lastName} ${assignee.robloxUsername}` : (t.assignedToEmail || '');
        const haystack = `${t.title || ''} ${t.description || ''} ${t.category || ''} ${t.priority || ''} ${assigneeName} ${t.assignedByName || ''}`.toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        return new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime();
      });
  }, [baseTasks, statusFilter, priorityFilter, searchQuery, activeUsers]);

  return (
    <div style={styles.container}>
      {/* Hero Banner */}
      <div className="portal-hero-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(20, 184, 166, 0.24) 0%, rgba(16, 185, 129, 0.14) 100%)',
            border: '1px solid rgba(20, 184, 166, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <CheckSquare size={23} color="#14b8a6" />
          </div>
          <div>
            <h2 style={styles.title}>Tasks &amp; Assignments</h2>
            <p style={styles.subtitle}>
              {currentUser?.isAdmin ? 'Assign, prioritize, and monitor staff tasks across teams.' : 'Track priorities, due dates, and complete tasks assigned to you.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {currentUser?.isAdmin && (
            <div className="portal-tab-strip">
              <button type="button" onClick={() => setScopeTab('all')} className={`portal-tab-btn ${scopeTab === 'all' ? 'is-active' : ''}`}>
                All Tasks
              </button>
              <button type="button" onClick={() => setScopeTab('mine')} className={`portal-tab-btn ${scopeTab === 'mine' ? 'is-active' : ''}`}>
                Assigned to Me
              </button>
            </div>
          )}
          {currentUser?.isAdmin && (
            <button
              type="button"
              className={showForm ? 'btn-secondary' : 'btn-primary'}
              style={styles.newButton}
              onClick={() => (showForm ? resetForm() : setShowForm(true))}
            >
              {showForm ? <X size={16} /> : <Plus size={16} />}
              <span>{showForm ? 'Cancel' : 'Assign Task'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="portal-kpi-grid">
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
            <Clock size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.pending}</div>
            <div className="alloc-kpi-label">Pending</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}>
            <Play size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.inProgress}</div>
            <div className="alloc-kpi-label">In Progress</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
            <CheckCircle size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.completed}</div>
            <div className="alloc-kpi-label">Completed</div>
          </div>
        </div>
        <div className="portal-kpi-card">
          <div className="alloc-kpi-icon" style={{ background: kpis.overdue > 0 ? 'rgba(239, 68, 68, 0.14)' : 'rgba(148, 163, 184, 0.14)', color: kpis.overdue > 0 ? '#f87171' : '#94a3b8' }}>
            <AlertCircle size={19} />
          </div>
          <div>
            <div className="alloc-kpi-value">{kpis.overdue}</div>
            <div className="alloc-kpi-label">Overdue</div>
          </div>
        </div>
      </div>

      {/* Create / Edit Task Form */}
      {showForm && currentUser?.isAdmin && (
        <form onSubmit={handleAssign} className="glass-panel slam-element" style={styles.form}>
          <h4 style={styles.formTitle}>{editingTaskId ? 'Edit Task' : 'Assign New Task'}</h4>

          {!editingTaskId && (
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
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                  {assignedToEmails.map(email => {
                    const u = activeUsers.find(user => user.email === email);
                    return (
                      <div key={email} className="alloc-meta-pill" style={{ background: 'rgba(99, 102, 241, 0.18)', color: '#c7d2fe', borderColor: 'rgba(99, 102, 241, 0.35)' }}>
                        <span>{u ? `${u.firstName} ${u.lastName}` : email}</span>
                        <button type="button" onClick={() => setAssignedToEmails(assignedToEmails.filter(e => e !== email))} style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'flex' }}>
                          <X size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Task Title *</label>
              <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="e.g. Host a training session" />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)} className="input-field">
                {TASK_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value)} className="input-field">
                {TASK_PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Due Date (Optional)</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="input-field" />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Details (Optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" style={{ minHeight: '80px', resize: 'vertical' }} placeholder="Add instructions, links, or expectations..." />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" className="btn-primary" style={styles.submitBtn}>
              {editingTaskId ? 'Save Changes' : 'Assign Task'}
            </button>
            {editingTaskId && (
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel Edit</button>
            )}
          </div>
        </form>
      )}

      {/* Filters Toolbar */}
      <div className="alloc-toolbar glass-panel">
        <div className="alloc-filter-pills">
          {['All', 'Pending', 'In Progress', 'Completed'].map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`alloc-filter-chip ${statusFilter === st ? 'is-active' : ''}`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="alloc-toolbar-right">
          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', minWidth: '140px', padding: '7px 11px', fontSize: '0.83rem' }}
          >
            <option value="All">All Priorities</option>
            {TASK_PRIORITIES.map(p => <option key={p} value={p}>{p} Priority</option>)}
          </select>

          <div className="alloc-search-wrap">
            <Search size={15} color="var(--color-text-muted)" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search tasks, staff, category..."
              className="alloc-search-input"
            />
          </div>
        </div>
      </div>

      {/* Task List */}
      <div style={styles.taskList}>
        {displayedTasks.length === 0 ? (
          <div className="portal-empty-state">
            <CheckSquare size={42} style={{ opacity: 0.35 }} />
            <p style={{ margin: 0, fontWeight: '700', color: 'var(--color-text-main)' }}>No tasks found</p>
            <span style={{ fontSize: '0.85rem' }}>
              {searchQuery || statusFilter !== 'All' || priorityFilter !== 'All'
                ? 'Try clearing your filters or search query.'
                : 'Tasks assigned to you or your team will appear here.'}
            </span>
          </div>
        ) : (
          displayedTasks.map(task => {
            const isCompleted = task.status === 'Completed';
            const isInProgress = task.status === 'In Progress';
            const isOverdue = !isCompleted && task.dueDate && task.dueDate < todayStr;
            const assignedUser = activeUsers.find(u => u.email === task.assignedToEmail);
            const pMeta = priorityMeta(task.priority || 'Normal');
            const isAssigneeOrAdmin = task.assignedToEmail === currentUser?.email || currentUser?.isAdmin;

            return (
              <div
                key={task.id}
                className="glass-panel interactive-card"
                style={{
                  ...styles.taskCard,
                  borderLeft: `4px solid ${isCompleted ? '#10b981' : (isOverdue ? '#ef4444' : pMeta.color)}`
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

                    <span className="alloc-meta-pill" style={{ background: pMeta.bg, color: pMeta.color, borderColor: pMeta.border, padding: '2px 8px', fontSize: '0.72rem' }}>
                      {task.priority || 'Normal'}
                    </span>

                    {task.category && (
                      <span className="alloc-meta-pill" style={{ padding: '2px 8px', fontSize: '0.72rem' }}>
                        {task.category}
                      </span>
                    )}

                    {isCompleted ? (
                      <span className="badge badge-approved"><CheckCircle size={12} /> Completed</span>
                    ) : isInProgress ? (
                      <span className="alloc-meta-pill" style={{ background: 'rgba(59,130,246,0.16)', color: '#60a5fa', borderColor: 'rgba(59,130,246,0.35)', padding: '2px 8px', fontSize: '0.72rem' }}>
                        <Play size={11} /> In Progress
                      </span>
                    ) : (
                      <span className="badge badge-pending"><Clock size={12} /> Pending</span>
                    )}

                    {isOverdue && (
                      <span className="alloc-meta-pill alloc-pill-red" style={{ padding: '2px 8px', fontSize: '0.72rem' }}>
                        Overdue
                      </span>
                    )}
                  </div>

                  {task.description && (
                    <p style={{ ...styles.taskDesc, whiteSpace: 'pre-wrap' }}>
                      {renderTextWithLinks(task.description)}
                    </p>
                  )}

                  <div style={styles.taskMeta}>
                    <span>Assigned by <strong>{task.assignedByName}</strong></span>
                    {currentUser?.isAdmin && (
                      <span>&bull; To <strong>{assignedUser ? `${assignedUser.firstName} ${assignedUser.lastName}` : task.assignedToEmail}</strong></span>
                    )}
                    {task.dueDate && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: isOverdue ? '#f87171' : 'var(--color-text-main)', fontWeight: '600' }}>
                        &bull; <Calendar size={12} /> Due {task.dueDate}
                      </span>
                    )}
                    <span>&bull; Created {new Date(task.timestamp).toLocaleDateString()}</span>
                  </div>
                </div>

                <div style={styles.taskActions}>
                  {task.status === 'Pending' && isAssigneeOrAdmin && (
                    <button type="button" onClick={() => updateTaskStatus(task.id, 'In Progress')} className="btn-secondary" style={styles.reopenBtn}>
                      <Play size={14} /> Start
                    </button>
                  )}
                  {!isCompleted && isAssigneeOrAdmin && (
                    <button type="button" onClick={() => updateTaskStatus(task.id, 'Completed')} className="btn-success" style={styles.completeBtn}>
                      <CheckCircle size={15} /> Complete
                    </button>
                  )}
                  {isCompleted && currentUser?.isAdmin && (
                    <button type="button" onClick={() => updateTaskStatus(task.id, 'Pending')} className="btn-secondary" style={styles.reopenBtn}>
                      <RotateCcw size={14} /> Reopen
                    </button>
                  )}
                  {currentUser?.isAdmin && (
                    <>
                      <button type="button" onClick={() => startEdit(task)} className="btn-secondary alloc-icon-btn" title="Edit task">
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => { if (window.confirm(`Delete task "${task.title}"?`)) deleteTask(task.id); }}
                        className="btn-danger alloc-icon-btn"
                        title="Delete task"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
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
  title: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-text-main)', margin: 0, letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-text-muted)', fontSize: '0.88rem', margin: '3px 0 0 0' },
  newButton: { display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 16px', borderRadius: '10px', fontSize: '0.86rem', fontWeight: '600', cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '22px', borderRadius: '16px' },
  formTitle: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-text-main)', margin: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.82rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  submitBtn: { padding: '10px 20px', borderRadius: '10px', fontWeight: '600', cursor: 'pointer', alignSelf: 'flex-start' },
  taskList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  taskCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '18px 20px', gap: '16px', flexWrap: 'wrap', borderRadius: '16px' },
  taskContent: { display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '260px' },
  taskHeader: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
  taskTitle: { fontSize: '1.06rem', fontWeight: '700', margin: 0 },
  taskDesc: { color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0, lineHeight: '1.5' },
  taskMeta: { display: 'flex', gap: '8px', color: 'var(--color-text-muted)', fontSize: '0.8rem', flexWrap: 'wrap', alignItems: 'center' },
  taskActions: { display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0, flexWrap: 'wrap' },
  completeBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 13px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '600' },
  reopenBtn: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '600' }
};
