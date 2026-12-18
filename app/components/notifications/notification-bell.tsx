"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useNotifications } from "./use-notifications";

export function NotificationBell() {
  const { notifications, error } = useNotifications();
  const unreadCount = notifications.filter((item) => item.readAt === null).length;

  return (
    <Link
      href="/dashboard/notifications"
      aria-label={
        error
          ? "Notifications could not be refreshed"
          : `Notifications, ${unreadCount} unread`
      }
      title={error || `${unreadCount} unread notifications`}
      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#dfeae4] bg-white text-slate-700 transition-colors hover:border-[#b8d7cd] hover:text-[#0e5d53]"
    >
      <Bell aria-hidden="true" size={18} />
      {error ? (
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-xs font-semibold text-white">
          !
        </span>
      ) : unreadCount > 0 ? (
        <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#0e5d53] px-1 text-[10px] font-semibold text-white">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : null}
    </Link>
  );
}
