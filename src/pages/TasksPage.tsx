import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Plus, Search, CheckCircle, Circle, Clock,
  Trash2, X, Calendar, Loader2, SlidersHorizontal
} from 'lucide-react';
import { api, Task } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

const PAGE_SIZE = 10;

type FilterState = {
  status: string;
  priority: string;
  search: string;
};

type TaskModalProps = {
  task?: Task;
  onClose: () => void;
  onSave: (t: Partial<Task>) => void;
};

function TaskModal({ task, onClose, onSave }: TaskModalProps) {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState<Task['status']>(task?.status || 'todo');
  const [priority, setPriority] = useState<Task['priority']>(task?.priority || 'medium');
  const [dueDate, setDueDate] = useState(task?.due_date || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    await onSave({ title: title.trim(), description, status, priority, due_date: dueDate || null });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-gray-900 border border-gray-700/70 rounded-2xl w-full max-w-md shadow-2xl shadow-black/50 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <h3 className="text-white font-semibold">{task ? 'Edit Task' : 'New Task'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-gray-800 transition-all">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Title *</label>
            <input
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              className="w-full px-3.5 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 text-sm transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details..."
              rows={3}
              className="w-full px-3.5 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 text-sm transition-all resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Task['status'])}
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:border-blue-500 text-sm transition-all appearance-none"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Task['priority'])}
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:border-blue-500 text-sm transition-all appearance-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 text-sm transition-all [color-scheme:dark]"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 font-medium rounded-xl text-sm transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="flex-1 py-2.5 bg-blue-500 hover:bg-blue-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-sm transition-all"
            >
              {saving ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmModal({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-gray-900 border border-gray-700/70 rounded-2xl w-full max-w-sm shadow-2xl shadow-black/50 p-5">
        <h3 className="text-white font-semibold mb-2">Delete Task?</h3>
        <p className="text-gray-400 text-sm mb-5">This action cannot be undone.</p>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 font-medium rounded-xl text-sm transition-all">Cancel</button>
          <button onClick={onConfirm} className="flex-1 py-2.5 bg-red-500 hover:bg-red-400 text-white font-semibold rounded-xl text-sm transition-all">Delete</button>
        </div>
      </div>
    </div>
  );
}

const priorityColor: Record<string, string> = {
  low: 'text-gray-500 bg-gray-800',
  medium: 'text-amber-400 bg-amber-400/10',
  high: 'text-red-400 bg-red-400/10',
};

const statusConfig: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  todo: { label: 'To Do', icon: <Circle size={14} />, color: 'text-gray-500' },
  in_progress: { label: 'In Progress', icon: <Clock size={14} />, color: 'text-amber-400' },
  done: { label: 'Done', icon: <CheckCircle size={14} />, color: 'text-green-400' },
};

export default function TasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<FilterState>({ status: '', priority: '', search: '' });
  const [showFilters, setShowFilters] = useState(false);
  const [modalTask, setModalTask] = useState<Task | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const loaderRef = useRef<HTMLDivElement>(null);

  const fetchTasks = useCallback(async (reset = false) => {
    if (!user) return;
    const currentPage = reset ? 0 : page;
    if (reset) setLoading(true); else setLoadingMore(true);

    try {
      const data = await api.tasks.list({
        status: filters.status || undefined,
        priority: filters.priority || undefined,
        search: filters.search || undefined,
        page: currentPage,
        limit: PAGE_SIZE,
      });

      if (data) {
        if (reset) setTasks(data);
        else setTasks((prev) => [...prev, ...data]);
        setHasMore(data.length === PAGE_SIZE);
        if (!reset) setPage((p) => p + 1);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      if (reset) setLoading(false); else setLoadingMore(false);
    }
  }, [user, filters, page]);

  useEffect(() => {
    setPage(0);
    fetchTasks(true);
  }, [user, filters.status, filters.priority, filters.search]);

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          fetchTasks(false);
        }
      },
      { threshold: 0.5 }
    );
    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, fetchTasks]);

  const handleSave = async (data: Partial<Task>) => {
    if (!user) return;
    try {
      if (modalTask) {
        await api.tasks.update(modalTask.id, data);
      } else {
        await api.tasks.create(data);
      }
    } catch (err) {
      console.error('Error saving task:', err);
    }
    setShowModal(false);
    setModalTask(null);
    setPage(0);
    fetchTasks(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.tasks.delete(deleteId);
      setTasks((prev) => prev.filter((t) => t.id !== deleteId));
    } catch (err) {
      console.error('Error deleting task:', err);
    }
    setDeleteId(null);
  };

  const toggleDone = async (task: Task) => {
    const newStatus: Task['status'] = task.status === 'done' ? 'todo' : 'done';
    try {
      await api.tasks.update(task.id, { status: newStatus });
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: newStatus } : t));
    } catch (err) {
      console.error('Error toggling task completion:', err);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">Tasks</h2>
          <p className="text-gray-500 text-sm mt-0.5">{tasks.length} task{tasks.length !== 1 ? 's' : ''} shown</p>
        </div>
        <button
          onClick={() => { setModalTask(null); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white text-sm font-medium rounded-xl transition-all shadow-lg shadow-blue-500/20"
        >
          <Plus size={15} />
          New Task
        </button>
      </div>

      {/* Search and filters */}
      <div className="space-y-3 mb-6">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search tasks..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 text-sm transition-all"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-all ${
              showFilters || filters.status || filters.priority
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                : 'bg-gray-900 border-gray-700 text-gray-400 hover:text-white hover:border-gray-600'
            }`}
          >
            <SlidersHorizontal size={15} />
            <span className="hidden sm:inline">Filters</span>
            {(filters.status || filters.priority) && (
              <span className="w-4 h-4 bg-blue-500 text-white text-[10px] rounded-full flex items-center justify-center">!</span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-3 p-4 bg-gray-900 border border-gray-800 rounded-xl">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Status</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500 appearance-none"
              >
                <option value="">All</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Priority</label>
              <select
                value={filters.priority}
                onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
                className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500 appearance-none"
              >
                <option value="">All</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            {(filters.status || filters.priority) && (
              <div className="flex items-end">
                <button
                  onClick={() => setFilters((f) => ({ ...f, status: '', priority: '' }))}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 rounded-lg transition-all"
                >
                  <X size={12} /> Clear
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Task list */}
      <div className="space-y-2">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center gap-4">
              <div className="w-5 h-5 bg-gray-800 rounded animate-pulse" />
              <div className="flex-1 h-4 bg-gray-800 rounded animate-pulse" />
              <div className="w-16 h-4 bg-gray-800 rounded animate-pulse" />
            </div>
          ))
        ) : tasks.length === 0 ? (
          <div className="py-16 text-center bg-gray-900 border border-gray-800 rounded-2xl">
            <CheckCircle size={36} className="text-gray-700 mx-auto mb-3" />
            <p className="text-gray-400 font-medium">No tasks found</p>
            <p className="text-gray-600 text-sm mt-1">
              {filters.search || filters.status || filters.priority
                ? 'Try adjusting your filters'
                : 'Create your first task to get started'}
            </p>
          </div>
        ) : (
          tasks.map((task) => {
            const sc = statusConfig[task.status];
            const isOverdue = task.due_date && task.status !== 'done' && task.due_date < new Date().toISOString().split('T')[0];
            return (
              <div
                key={task.id}
                className={`group bg-gray-900 border rounded-xl p-4 hover:border-gray-700 transition-all ${
                  isOverdue ? 'border-red-500/20' : 'border-gray-800'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => toggleDone(task)}
                    className={`mt-0.5 flex-shrink-0 transition-colors ${sc.color} hover:scale-110 active:scale-95`}
                  >
                    {sc.icon}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          task.status === 'done' ? 'line-through text-gray-600' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => { setModalTask(task); setShowModal(true); }}
                          className="text-xs text-gray-500 hover:text-white px-2 py-1 rounded-lg hover:bg-gray-800 transition-all"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteId(task.id)}
                          className="p-1 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-400/10 transition-all"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    {task.description && (
                      <p className="text-gray-500 text-xs mt-1 line-clamp-1">{task.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${priorityColor[task.priority]}`}>
                        {task.priority}
                      </span>
                      <span className={`text-xs ${sc.color}`}>{sc.label}</span>
                      {task.due_date && (
                        <span className={`flex items-center gap-1 text-xs ${isOverdue ? 'text-red-400' : 'text-gray-500'}`}>
                          <Calendar size={10} />
                          {new Date(task.due_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Infinite scroll trigger */}
        <div ref={loaderRef} className="py-4 flex justify-center">
          {loadingMore && <Loader2 size={18} className="text-gray-600 animate-spin" />}
          {!hasMore && tasks.length > 0 && (
            <p className="text-gray-700 text-xs">No more tasks</p>
          )}
        </div>
      </div>

      {/* Create/Edit modal */}
      {showModal && (
        <TaskModal
          task={modalTask || undefined}
          onClose={() => { setShowModal(false); setModalTask(null); }}
          onSave={handleSave}
        />
      )}

      {/* Delete confirmation */}
      {deleteId && (
        <DeleteConfirmModal
          onClose={() => setDeleteId(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
