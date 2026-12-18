import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership, getOrganizationMembers } from "@/app/lib/supabase/organization";
import { getClientsForOrganization, type Client } from "@/app/lib/api/client";
import { getProjectsForOrganization } from "@/app/lib/api/projects";
import { getVideoDeliverables } from "@/app/lib/api/video-workflow";
import { ProductionBoard } from "./production-board";

export default async function ProductionPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const membership = await getCurrentMembership(user.id);
  if (!membership) {
    redirect("/dashboard/setup");
  }

  let data;
  let loadError: unknown;
  try {
    data = await Promise.all([
      getProjectsForOrganization(membership.id),
      getVideoDeliverables(),
      getOrganizationMembers(membership.id),
      getClientsForOrganization(membership.id),
    ]);
  } catch (error) {
    loadError = error;
  }

  if (loadError || !data) {
    return (
      <main className="rounded-[28px] border border-[#cfe1d8] bg-white p-6">
        <h1 className="text-2xl font-semibold text-slate-900">Production pipeline</h1>
        <p className="mt-2 text-slate-600">
          {loadError instanceof Error ? loadError.message : "Unable to load production data."}
        </p>
        <p className="mt-3 text-sm text-slate-500">
          If this is the first deployment, apply the additive video workflow SQL script to the Workly database.
        </p>
      </main>
    );
  }

  const [projects, deliverables, members, clients] = data;

  const projectIds = new Set(projects.map((project) => project.id));
  const visibleDeliverables = deliverables
    .filter((deliverable) => projectIds.has(deliverable.projectId))
    .filter((deliverable) =>
      membership.role === "owner" ||
      membership.role === "admin" ||
      deliverable.editorUserId === user.id,
    );
  const clientNames = new Map(clients.map((client: Client) => [client.id, client.name]));
  const projectOptions = projects.map((project) => ({
    id: project.id,
    name: project.name,
    clientName: clientNames.get(project.client_id) ?? "Client",
  }));
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(
    Date.parse(`${today}T00:00:00.000Z`) + 7 * 24 * 60 * 60 * 1000,
  )
    .toISOString()
    .slice(0, 10);

  return (
    <main className="space-y-6">
        <header className="rounded-[28px] border border-[#cfe1d8] bg-gradient-to-br from-white/80 to-[#f1faf7]/80 p-6">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">Video production</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-[-0.06em] text-slate-900">Production pipeline</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Track each edit, revision, review, and delivery across your campaigns.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard/reviews"
                className="rounded-full bg-[#0e5d53] px-4 py-2 text-sm font-medium text-white"
              >
                Open reviews
              </Link>
              <span className="rounded-full border border-[#cfe1d8] bg-white px-3 py-1.5 text-xs font-medium text-[#0e5d53]">
                {membership.name}
              </span>
            </div>
          </div>
        </header>
        <ProductionBoard
          deliverables={visibleDeliverables}
          projects={projectOptions}
          members={members.map((member) => ({ id: member.id, name: member.name }))}
          clients={clients.map((client) => ({ id: client.id, name: client.name }))}
          canManage={membership.role === "owner" || membership.role === "admin"}
          currentUserId={user.id}
          today={today}
          nextWeek={nextWeek}
          organizationId={membership.id}
        />
    </main>
  );
}
