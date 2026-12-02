"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink, AlertCircle, Wrench, Clock, CheckCircle } from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  complaintId: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications?limit=15");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (e) {
      // Quiet fail
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const markAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications/mark-all-read", { method: "POST" });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "OVERDUE":
        return <AlertCircle className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" />;
      case "ASSIGNMENT":
        return <Wrench className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" />;
      case "FEEDBACK_REQUEST":
        return <CheckCircle className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" />;
      case "REMINDER":
        return <Clock className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" />;
      default:
        return <Bell className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" />;
    }
  };

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="View notifications"
        aria-expanded={isOpen}
        className="relative p-2 rounded-xl text-[#262626] dark:text-[#FAFAFA] border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF1E6] dark:bg-[#262626] hover:bg-[#FFEDD5] dark:hover:bg-[#333333] transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] dark:focus-visible:ring-[#F97316]"
      >
        <Bell className="w-4 h-4 transition-transform hover:rotate-12" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white dark:text-[#171717] bg-[#EA580C] dark:bg-[#F97316] rounded-full shadow-sm animate-pulse-subtle">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Notification Center"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl shadow-2xl border border-[#E7DDD5] dark:border-[#404040] z-50 overflow-hidden origin-top-right animate-dropdown-enter"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#FFF7F0] dark:bg-[#1F1F1F] border-b border-[#E7DDD5] dark:border-[#404040]">
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#FFEDD5] text-[#9A3412] dark:bg-[#42210F] dark:text-[#FDBA74] border border-[#FDBA74] dark:border-[#F97316] rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={loading}
                className="text-xs text-[#EA580C] dark:text-[#FDBA74] hover:underline font-bold flex items-center gap-1 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-[#E7DDD5] dark:divide-[#333333]">
            {notifications.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <div className="relative inline-flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="absolute w-12 h-12 rounded-full bg-[#EA580C]/10 dark:bg-[#F97316]/10 blur-md animate-pulse-subtle"
                  />
                  <div className="relative w-10 h-10 rounded-xl bg-[#FFF7F0] dark:bg-[#1F1F1F] border border-[#E7DDD5] dark:border-[#404040] flex items-center justify-center text-[#EA580C] dark:text-[#F97316] shadow-sm animate-float-slow">
                    <Bell className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs font-heading font-semibold text-[#262626] dark:text-[#FAFAFA]">
                  No notifications yet
                </p>
                <p className="text-[11px] text-[#666666] dark:text-[#B3B3B3] max-w-xs mx-auto">
                  You will be notified of complaint status changes, assignments, and resolution confirmations.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 hover:bg-[#FFF7F0] dark:hover:bg-[#1F1F1F] transition-all duration-150 ${
                    !item.isRead
                      ? "bg-[#FFF7F0]/70 dark:bg-[#1F1F1F]/60"
                      : "opacity-85"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">{getIcon(item.type)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <p
                          className={`text-xs ${
                            !item.isRead
                              ? "font-bold text-[#262626] dark:text-[#FAFAFA]"
                              : "font-medium text-[#666666] dark:text-[#B3B3B3]"
                          } line-clamp-1`}
                        >
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={(e) => markAsRead(item.id, e)}
                            title="Mark as read"
                            className="p-1 rounded hover:scale-125 transition-transform"
                          >
                            <span className="w-2 h-2 rounded-full bg-[#EA580C] dark:bg-[#F97316] block animate-pulse-subtle" />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#666666] dark:text-[#B3B3B3] mt-0.5 line-clamp-2">
                        {item.message}
                      </p>
                      <div className="flex items-center justify-between mt-2 pt-1 border-t border-[#E7DDD5] dark:border-[#333333] text-[10px] text-[#888888] dark:text-[#737373]">
                        <span>
                          {new Date(item.createdAt).toLocaleTimeString("en-IN", {
                            timeZone: "Asia/Kolkata",
                            hour: "2-digit",
                            minute: "2-digit",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        {item.link && (
                          <Link
                            href={item.link}
                            onClick={() => {
                              if (!item.isRead) markAsRead(item.id, { stopPropagation: () => {} } as any);
                              setIsOpen(false);
                            }}
                            className="text-[#EA580C] dark:text-[#FDBA74] font-bold hover:underline inline-flex items-center gap-0.5 group"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
                          </Link>
                        )}
                      </div>
                    </div>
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
