import { redirect } from "next/navigation";
import { NotificationList } from "@/app/dashboard/notifications/notification-list";
import {
  getNotifications,
  type NotificationItem,
} from "@/app/lib/api/notifications";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership } from "@/app/lib/supabase/organization";

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const membership = await getCurrentMembership(user.id);
  if (!membership) redirect("/dashboard/setup");

  let notifications: NotificationItem[] = [];
  let loadError: unknown;
  try {
    notifications = await getNotifications(membership.id);
  } catch (error) {
    loadError = error;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5">
      <header>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">
          Workspace activity
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.06em] text-slate-900">
          Notifications
        </h1>
      </header>
      {loadError ? (
        <section className="rounded-[28px] border border-red-200 bg-white p-6">
          <p role="alert" className="text-sm text-red-700">
            {loadError instanceof Error
              ? loadError.message
              : "Unable to load notifications."}
          </p>
        </section>
      ) : (
        <NotificationList initialNotifications={notifications} />
      )}
    </main>
  );
}
