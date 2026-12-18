import Link from "next/link";
import { ReactNode } from "react";
import Logout from "@/app/components/logout";
import { MobileMenu } from "@/app/components/layout/mobile-menu";
import { NotificationBell } from "@/app/components/notifications/notification-bell";
import { OrganizationSwitcher } from "@/app/components/organization-switcher";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership, getUserOrganizations } from "@/app/lib/supabase/organization";

const ownerNavigation = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Clients", href: "/dashboard/clients" },
  { label: "Projects", href: "/dashboard/projects" },
  { label: "Tasks", href: "/dashboard/tasks" },
  { label: "Production", href: "/dashboard/production" },
  { label: "Reviews", href: "/dashboard/reviews" },
  { label: "Integrations", href: "/dashboard/integrations" },
  { label: "Setup", href: "/dashboard/setup" },
  { label: "Time Tracking", href: "/dashboard/time-tracking" },
  { label: "Notifications", href: "/dashboard/notifications" },
  { label: "Settings", href: "/dashboard/settings" },
];

const memberNavigation = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Tasks", href: "/dashboard/tasks" },
  { label: "Production", href: "/dashboard/production" },
  { label: "Reviews", href: "/dashboard/reviews" },
  { label: "Time Tracking", href: "/dashboard/time-tracking" },
  { label: "Notifications", href: "/dashboard/notifications" },
];

export async function AppShell({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const organizations = user ? await getUserOrganizations(user.id) : [];
  const activeMembership = user ? await getCurrentMembership(user.id) : null;
  const activeOrganization = activeMembership;
  const isManager = activeMembership?.role === "owner" || activeMembership?.role === "admin";
  const navigation = isManager ? ownerNavigation : memberNavigation;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[radial-gradient(circle_at_top,_rgba(14,93,83,0.12),_transparent_26%),linear-gradient(180deg,#edf4ef_0%,#edf8f3_100%)] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-72 border-r border-[#cfe1d8] bg-[linear-gradient(180deg,#edf8f3_0%,#e3f0eb_100%)] p-6 text-slate-900 lg:flex lg:flex-col">
          <div className="mb-6 flex items-center gap-3">
            <img src="/workly-mark.svg" alt="Workly" className="h-9 w-9 rounded-xl" />
            <div className="text-lg font-semibold text-slate-900">Workly</div>
          </div>

          <div className="mb-6 rounded-2xl border border-[#cfe1d8] bg-white/70 p-3 shadow-[0_10px_30px_rgba(15,23,42,0.03)]">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
              Current workspace
            </p>
            <div className="mt-2">
              <OrganizationSwitcher
                organizations={organizations}
                activeOrganizationId={activeOrganization?.id}
              />
            </div>
          </div>

          <nav className="space-y-1.5">
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center rounded-xl border border-transparent px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-[#cfe1d8] hover:bg-white/60 hover:text-slate-900"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto space-y-3 rounded-2xl border border-[#cfe1d8] bg-white/60 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#dff4eb] text-sm font-semibold text-[#0e5d53]">
                {activeOrganization?.name?.slice(0, 2).toUpperCase() ?? "WS"}
              </div>
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium text-slate-900">
                  {activeOrganization?.name ?? "Workspace"}
                </p>
              </div>
            </div>

            <Logout />
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="border-b border-[#dfeae4] bg-white/70">
            <div className="flex min-w-0 h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3 lg:hidden">
                <MobileMenu
                  navigation={navigation}
                  organizations={organizations}
                  activeOrganizationId={activeOrganization?.id}
                />
                <img src="/workly-mark.svg" alt="Workly" className="h-8 w-8 rounded-lg" />
                <span className="font-semibold text-slate-900">Workly</span>
              </div>

              <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
                {activeMembership ? <NotificationBell /> : null}
                <div className="hidden rounded-full border border-[#cfe1d8] bg-[#f1faf7] px-3 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[#0e5d53] sm:block">
                  <span className="block max-w-[12rem] truncate">{activeOrganization?.name ?? "No workspace"}</span>
                </div>
                {isManager ? <Link href="/dashboard/projects" className="hidden sm:block">
                <button className="rounded-xl border border-[#dfeae4] bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-[#b8d7cd] hover:text-slate-900">
                  New project
                </button>                
                </Link> : null}

                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#dff4eb] text-sm font-semibold text-[#0e5d53]">
                  {activeOrganization?.name?.slice(0, 2).toUpperCase() ?? "WS"}
                </div>
              </div>
            </div>
          </header>

          <div className="min-w-0 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
