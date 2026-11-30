import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([
    {
      id: "notif_001",
      title: "New Placement Drive Posted: Google SDE-1",
      message: "Google India is conducting campus placement for SDE-1 (24 LPA). Eligible departments: ISE & CSE with CGPA >= 8.5.",
      date: "2026-08-10",
      type: "drive"
    },
    {
      id: "notif_002",
      title: "TCS NQT Registration Deadline",
      message: "Reminder: Last date to complete TCS drive application on placement portal is September 10, 2026.",
      date: "2026-08-15",
      type: "reminder"
    },
    {
      id: "notif_003",
      title: "Congrats! Selection Announcement",
      message: "Priya Kulkarni (CSE) has been selected by Google India with a package of 24 LPA! Hearty congratulations from ISE TPO Team.",
      date: "2026-08-20",
      type: "announcement"
    }
  ]);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await api.getNotifications();
      if (res.success && res.notifications) {
        setNotifications(res.notifications);
      }
    } catch (err) {
      // Keep initial notifications
    }
  };

  const showToast = (title, message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const addNotification = async (notifData) => {
    try {
      const res = await api.postNotification(notifData);
      if (res.success && res.notification) {
        setNotifications(prev => [res.notification, ...prev]);
      }
    } catch (err) {
      setNotifications(prev => [{ id: `n_${Date.now()}`, ...notifData, date: new Date().toISOString().split('T')[0] }, ...prev]);
    }
    showToast('Notification Sent', notifData.title, 'success');
  };

  return (
    <NotificationContext.Provider value={{ notifications, toasts, showToast, removeToast, addNotification, refreshNotifications: loadNotifications }}>
      {children}
      {/* Toast Render Overlay */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col space-y-3 max-w-sm w-full px-4 pointer-events-none">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start p-4 rounded-lg bg-white shadow-card-lg animate-slideUp ${
              toast.type === 'success' ? 'border-l-4 border-l-success-600 border border-surface-200' :
              toast.type === 'error'   ? 'border-l-4 border-l-danger-600  border border-surface-200' :
              toast.type === 'warning' ? 'border-l-4 border-l-warning-600 border border-surface-200' :
                                         'border-l-4 border-l-primary-600  border border-surface-200'
            }`}
          >
            <div className="flex-1 mr-3 min-w-0">
              <h4 className="font-semibold text-sm text-ink">{toast.title}</h4>
              <p className="text-xs text-ink-400 mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-ink-400 hover:text-ink transition-colors flex-shrink-0 text-lg leading-none"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
