import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Info, CheckCircle, AlertTriangle, XCircle, X } from 'lucide-react';
import { api, Notification } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

function NotifIcon({ type }: { type: Notification['type'] }) {
  const map = {
    info: <Info size={14} className="text-blue-400" />,
    success: <CheckCircle size={14} className="text-green-400" />,
    warning: <AlertTriangle size={14} className="text-amber-400" />,
    error: <XCircle size={14} className="text-red-400" />,
  };
  return map[type];
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function NotificationPanel() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const data = await api.notifications.list();
      setNotifications(data);
      setUnread(data.filter((n) => !n.read).length);
    } catch (err) {
      console.error('Error loading notifications:', err);
    }
  };

  useEffect(() => {
    loadNotifications();

    if (!user) return;

    // Connect to WebSockets on the Express backend
    const apiURL = api.getApiUrl();
    const wsURL = apiURL.replace(/^http/, 'ws');
    const token = api.getToken();
    if (!token) return;

    const ws = new WebSocket(`${wsURL}?token=${encodeURIComponent(token)}`);

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'insert' && payload.notification) {
          const newNotif = payload.notification;
          setNotifications((prev) => [newNotif, ...prev]);
          setUnread((prev) => prev + 1);
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err);
      }
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };

    return () => {
      ws.close();
    };
  }, [user]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markAllRead = async () => {
    if (!user) return;
    try {
      await api.notifications.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
    }
  };

  const markRead = async (id: string) => {
    try {
      await api.notifications.markRead(id);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
      setUnread((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  };

  const dismiss = async (id: string, wasUnread: boolean) => {
    try {
      await api.notifications.dismiss(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (wasUnread) setUnread((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Error dismissing notification:', err);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative w-9 h-9 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700/50 flex items-center justify-center transition-all"
      >
        <Bell size={16} className="text-gray-400" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-80 bg-gray-900 border border-gray-700/70 rounded-2xl shadow-2xl shadow-black/40 z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
            <div>
              <p className="text-white font-semibold text-sm">Notifications</p>
              {unread > 0 && <p className="text-gray-500 text-xs">{unread} unread</p>}
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
              >
                <CheckCheck size={13} />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="py-10 text-center">
                <Bell size={28} className="text-gray-700 mx-auto mb-2" />
                <p className="text-gray-600 text-sm">All caught up!</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`group flex items-start gap-3 px-4 py-3 border-b border-gray-800/60 hover:bg-gray-800/40 transition-colors cursor-pointer ${!n.read ? 'bg-gray-800/20' : ''}`}
                  onClick={() => !n.read && markRead(n.id)}
                >
                  <div className="mt-0.5 flex-shrink-0">
                    <NotifIcon type={n.type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium leading-tight ${n.read ? 'text-gray-400' : 'text-white'}`}>
                      {n.title}
                    </p>
                    <p className="text-gray-500 text-xs mt-0.5 leading-relaxed">{n.message}</p>
                    <p className="text-gray-600 text-xs mt-1">{timeAgo(n.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!n.read && (
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); dismiss(n.id, !n.read); }}
                      className="p-1 rounded-lg hover:bg-gray-700 text-gray-600 hover:text-gray-400 transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
