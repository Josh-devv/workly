"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getNotificationsAction,
  markAllNotificationsAsReadAction,
  markNotificationAsReadAction,
} from "@/app/actions/notifications";
import type { NotificationItem } from "@/app/lib/api/notifications";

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
    return () => {
      window.clearTimeout(initialRefreshId);
      window.clearInterval(intervalId);
    };
  }, [refresh]);

  const markAsRead = useCallback(
    async (id: string) => {
      try {
        await markNotificationAsReadAction(id);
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
