import "server-only";

import { apiRequest } from "@/app/lib/api/server";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
  readAt: string | null;
};

export function getNotifications(
  organizationId: string,
): Promise<NotificationItem[]> {
  const query = new URLSearchParams({ organizationId });
  return apiRequest<NotificationItem[]>(`/api/notifications?${query}`);
}

export async function markNotificationAsRead(
  id: string,
  organizationId: string,
): Promise<void> {
  const query = new URLSearchParams({ organizationId });
  await apiRequest<void>(
    `/api/notifications/${encodeURIComponent(id)}/read?${query}`,
    { method: "PATCH" },
  );
}

export async function markAllNotificationsAsRead(
  organizationId: string,
): Promise<void> {
  const query = new URLSearchParams({ organizationId });
  await apiRequest<void>(`/api/notifications/read-all?${query}`, {
    method: "PATCH",
  });
}
