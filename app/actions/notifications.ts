"use server";

import { createClient } from "@/app/lib/supabase/server";
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/app/lib/api/notifications";
import { getCurrentMembership } from "@/app/lib/supabase/organization";

async function getActiveOrganizationId() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Please sign in again.");
  }

  const membership = await getCurrentMembership(user.id);
  if (!membership) {
    throw new Error("Join a workspace to view notifications.");
  }
  return membership.id;
}

export async function getNotificationsAction() {
  return getNotifications(await getActiveOrganizationId());
}

export async function markNotificationAsReadAction(id: string) {
  await markNotificationAsRead(id, await getActiveOrganizationId());
}

export async function markAllNotificationsAsReadAction() {
  await markAllNotificationsAsRead(await getActiveOrganizationId());
}
