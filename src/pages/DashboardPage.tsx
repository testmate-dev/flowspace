import { useEffect, useState } from 'react';
import {
  CheckSquare, Clock, TrendingUp, Zap, Plus, ArrowRight,
  CheckCircle, Circle, AlertCircle, Coffee
} from 'lucide-react';
import { api, Task } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

type Stats = {
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
};

export default function DashboardPage({ onNavigate }: { onNavigate: (page: 'tasks' | 'cafes') => void }) {
  const { user, profile } = useAuth();
  const [stats, setStats] = useState<Stats>({ total: 0, done: 0, inProgress: 0, overdue: 0 });
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const load = async () => {
      try {
        const tasks = await api.tasks.list({ limit: 100 });

        if (tasks) {
          const today = new Date().toISOString().split('T')[0];
          setStats({
            total: tasks.length,
            done: tasks.filter((t) => t.status === 'done').length,
            inProgress: tasks.filter((t) => t.status === 'in_progress').length,
            overdue: tasks.filter((t) => t.status !== 'done' && t.due_date && t.due_date < today).length,
          });
          setRecentTasks(tasks.slice(0, 5));
        }
      } catch (err) {
        console.error('Error loading dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [user]);

  const completion = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  const statCards = [
    { label: 'Total Tasks', value: stats.total, icon: CheckSquare, color: 'blue', sub: 'All time' },
    { label: 'Completed', value: stats.done, icon: CheckCircle, color: 'green', sub: `${completion}% done` },
    { label: 'In Progress', value: stats.inProgress, icon: Clock, color: 'amber', sub: 'Active now' },
    { label: 'Overdue', value: stats.overdue, icon: AlertCircle, color: 'red', sub: 'Need attention' },
  ];

  const colorMap: Record<string, string> = {
    blue: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
    green: 'bg-green-500/10 border-green-500/20 text-green-400',
    amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    red: 'bg-red-500/10 border-red-500/20 text-red-400',
  };

  const priorityColor = { low: 'text-gray-500', medium: 'text-amber-400', high: 'text-red-400' };
  const statusIcon = {
    todo: <Circle size={14} className="text-gray-600" />,
    in_progress: <Clock size={14} className="text-amber-400" />,
    done: <CheckCircle size={14} className="text-green-400" />,
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">{greeting}, {firstName}</h2>
          <p className="text-gray-500 text-sm mt-1">
            {stats.inProgress > 0
              ? `You have ${stats.inProgress} task${stats.inProgress > 1 ? 's' : ''} in progress.`
              : stats.total === 0
              ? 'Start your day by adding a task.'
              : 'All tasks are either complete or waiting.'}
          </p>
        </div>
        <button
          onClick={() => onNavigate('tasks')}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white text-sm font-medium rounded-xl transition-all shadow-lg shadow-blue-500/20"
        >
          <Plus size={15} />
          New Task
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, sub }) => (
          <div
            key={label}
            className="bg-gray-900 border border-gray-800 rounded-2xl p-4 hover:border-gray-700 transition-all"
          >
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-3 ${colorMap[color]}`}>
              <Icon size={16} />
            </div>
            <p className="text-2xl font-bold text-white">{loading ? '—' : value}</p>
            <p className="text-gray-400 text-sm font-medium mt-0.5">{label}</p>
            <p className="text-gray-600 text-xs mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      {stats.total > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-blue-400" />
              <span className="text-white font-medium text-sm">Overall Progress</span>
            </div>
            <span className="text-blue-400 font-bold text-sm">{completion}%</span>
          </div>
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-700"
              style={{ width: `${completion}%` }}
            />
          </div>
          <p className="text-gray-500 text-xs mt-2">{stats.done} of {stats.total} tasks completed</p>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent tasks */}
        <div className="lg:col-span-2 bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
            <h3 className="text-white font-semibold text-sm">Recent Tasks</h3>
            <button
              onClick={() => onNavigate('tasks')}
              className="flex items-center gap-1 text-blue-400 hover:text-blue-300 text-xs transition-colors"
            >
              View all <ArrowRight size={12} />
            </button>
          </div>
          <div className="divide-y divide-gray-800">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="px-5 py-3 flex items-center gap-3">
                  <div className="w-4 h-4 bg-gray-800 rounded animate-pulse" />
                  <div className="flex-1 h-4 bg-gray-800 rounded animate-pulse" />
                  <div className="w-12 h-4 bg-gray-800 rounded animate-pulse" />
                </div>
              ))
            ) : recentTasks.length === 0 ? (
              <div className="py-10 text-center">
                <CheckSquare size={28} className="text-gray-700 mx-auto mb-2" />
                <p className="text-gray-600 text-sm">No tasks yet</p>
                <button
                  onClick={() => onNavigate('tasks')}
                  className="mt-3 text-blue-400 hover:text-blue-300 text-sm transition-colors"
                >
                  Add your first task
                </button>
              </div>
            ) : (
              recentTasks.map((task) => (
                <div key={task.id} className="px-5 py-3 flex items-center gap-3 hover:bg-gray-800/30 transition-colors">
                  {statusIcon[task.status]}
                  <p className={`flex-1 text-sm truncate ${task.status === 'done' ? 'line-through text-gray-600' : 'text-gray-300'}`}>
                    {task.title}
                  </p>
                  <span className={`text-xs font-medium ${priorityColor[task.priority]}`}>
                    {task.priority}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick actions */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Zap size={15} className="text-amber-400" />
              <h3 className="text-white font-semibold text-sm">Quick Actions</h3>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => onNavigate('tasks')}
                className="w-full flex items-center justify-between p-3 bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 rounded-xl text-sm text-gray-300 hover:text-white transition-all group"
              >
                <div className="flex items-center gap-2.5">
                  <Plus size={14} className="text-blue-400" />
                  Add new task
                </div>
                <ArrowRight size={13} className="text-gray-600 group-hover:text-gray-400 transition-colors" />
              </button>
              <button
                onClick={() => onNavigate('cafes')}
                className="w-full flex items-center justify-between p-3 bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 rounded-xl text-sm text-gray-300 hover:text-white transition-all group"
              >
                <div className="flex items-center gap-2.5">
                  <Coffee size={14} className="text-amber-400" />
                  Find a cafe
                </div>
                <ArrowRight size={13} className="text-gray-600 group-hover:text-gray-400 transition-colors" />
              </button>
            </div>
          </div>

          {/* Focus stats */}
          <div className="bg-gradient-to-br from-blue-600/20 to-blue-500/5 border border-blue-500/20 rounded-2xl p-5">
            <p className="text-blue-400 text-xs font-medium uppercase tracking-wider mb-2">Today's Focus</p>
            <p className="text-white text-3xl font-bold">{stats.inProgress}</p>
            <p className="text-gray-400 text-sm mt-1">active tasks</p>
            {stats.overdue > 0 && (
              <p className="text-red-400 text-xs mt-3 flex items-center gap-1">
                <AlertCircle size={11} />
                {stats.overdue} overdue
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
