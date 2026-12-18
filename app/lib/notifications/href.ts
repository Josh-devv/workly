type NotificationLink = {
  resourceType: string;
  resourceId: string | null;
};

export function getNotificationHref(notification: NotificationLink) {
  if (notification.resourceType === "task") {
    return "/dashboard/tasks";
  }

  if (notification.resourceType === "video-deliverable") {
    return notification.resourceId
      ? `/dashboard/reviews?deliverableId=${encodeURIComponent(notification.resourceId)}`
      : "/dashboard/reviews";
  }

  return "/dashboard";
}
