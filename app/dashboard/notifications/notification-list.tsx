"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useNotifications } from "@/app/components/notifications/use-notifications";
import type { NotificationItem } from "@/app/lib/api/notifications";
import { getNotificationHref } from "@/app/lib/notifications/href";
import { paginateItems } from "@/app/lib/pagination";

const PAGE_SIZE = 10;

export function NotificationList({
  initialNotifications,
}: {
  initialNotifications: NotificationItem[];
}) {
  const { notifications, error, markAsRead, markAllAsRead } =
    useNotifications(initialNotifications);
  const [page, setPage] = useState(1);
  const unreadCount = notifications.filter((item) => item.readAt === null).length;
  const pagination = useMemo(
    () => paginateItems(notifications, page, PAGE_SIZE),
    [notifications, page],
  );
  const currentPage = Math.min(page, pagination.pageCount);

  return (
    <section className="rounded-[28px] border border-[#cfe1d8] bg-white/90 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Your notifications</h2>
          <p className="mt-1 text-sm text-slate-600">
            Updates for your assignments and workspace activity. Refreshes automatically.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">{notifications.length} total</span>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              className="rounded-full border border-[#b8d7cd] px-4 py-2 text-sm font-medium text-[#0e5d53]"
            >
              Mark all as read
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {pagination.items.length > 0 ? (
        <>
          <ul className="mt-5 divide-y divide-[#e8f0ec]">
            {pagination.items.map((notification) => (
              <li
                key={notification.id}
                className={`flex flex-wrap items-start justify-between gap-4 py-4 ${
                  notification.readAt ? "" : "border-l-2 border-[#0e5d53] pl-3"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={getNotificationHref(notification)}
                    onClick={() => {
                      if (notification.readAt === null) void markAsRead(notification.id);
                    }}
                    className="font-semibold text-slate-900 hover:text-[#0e5d53]"
                  >
                    {notification.title}
                  </Link>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                    {notification.body}
                  </p>
                  <time
                    dateTime={notification.createdAt}
                    className="mt-2 block text-xs text-slate-500"
                  >
                    {notification.createdAt.slice(0, 16).replace("T", " ")} UTC
                  </time>
                </div>
                {notification.readAt === null ? (
                  <button
                    type="button"
                    onClick={() => void markAsRead(notification.id)}
                    className="text-xs font-medium text-[#0e5d53] underline"
                  >
                    Mark as read
                  </button>
                ) : null}
              </li>
            ))}
          </ul>

          {pagination.pageCount > 1 ? (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#e8f0ec] pt-4 text-sm">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage === 1}
                className="rounded-full border border-[#cfe1d8] px-3 py-1.5 text-slate-600 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-slate-500">
                Page {currentPage} of {pagination.pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(pagination.pageCount, value + 1))}
                disabled={currentPage === pagination.pageCount}
                className="rounded-full border border-[#cfe1d8] px-3 py-1.5 text-slate-600 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-[#cfe1d8] bg-[#f7faf8] p-8 text-center">
          <p className="font-medium text-slate-800">You are all caught up</p>
          <p className="mt-1 text-sm text-slate-600">
            Task and production updates will appear here.
          </p>
        </div>
      )}
    </section>
  );
}
