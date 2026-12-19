"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getNotificationsAction,
  markAllNotificationsAsReadAction,
  markNotificationAsReadAction,
} from "@/app/actions/notifications";
import type { NotificationItem } from "@/app/lib/api/notifications";

const NOTIFICATIONS_CHANGED_EVENT = "workly:notifications-changed";

function notifyNotificationsChanged() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

export function useNotifications(initialNotifications: NotificationItem[] = []) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setNotifications(await getNotificationsAction());
      setError("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to refresh notifications.",
      );
    }
  }, []);

  useEffect(() => {
    const initialRefreshId = window.setTimeout(() => void refresh(), 0);
    const intervalId = window.setInterval(() => void refresh(), 15_000);
    const handleChanged = () => void refresh();
    const handleFocus = () => void refresh();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearTimeout(initialRefreshId);
      window.clearInterval(intervalId);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refresh]);

  const markAsRead = useCallback(
    async (id: string) => {
      try {
        await markNotificationAsReadAction(id);
        notifyNotificationsChanged();
        await refresh();
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to mark the notification as read.",
        );
      }
    },
    [refresh],
  );

  const markAllAsRead = useCallback(async () => {
    try {
      await markAllNotificationsAsReadAction();
      notifyNotificationsChanged();
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to mark notifications as read.",
      );
    }
  }, [refresh]);

  return { notifications, error, markAsRead, markAllAsRead };
}
