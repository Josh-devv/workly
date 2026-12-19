import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership, getOrganizationMembers } from "@/app/lib/supabase/organization";
import { getClientsForOrganization, type Client } from "@/app/lib/api/client";
import { getProjectsForOrganization } from "@/app/lib/api/projects";
import { getVideoDeliverables } from "@/app/lib/api/video-workflow";
import { ReviewsWorkspace } from "./reviews-workspace";

type SearchParams = Promise<{ deliverableId?: string }> | { deliverableId?: string };

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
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

  const resolvedSearchParams = (await searchParams) ?? {};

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
        <h1 className="text-2xl font-semibold text-slate-900">Reviews</h1>
        <p className="mt-2 text-slate-600">
          {loadError instanceof Error ? loadError.message : "Unable to load reviews."}
        </p>
      </main>
    );
  }

  const [projects, deliverables, members, clients] = data;
  const projectIds = new Set(projects.map((project) => project.id));
  const visibleDeliverables = deliverables
    .filter((deliverable) => projectIds.has(deliverable.projectId))
    .filter(
      (deliverable) =>
        membership.role === "owner" ||
        membership.role === "admin" ||
        deliverable.editorUserId === user.id,
    );
  const clientNames = new Map(clients.map((client: Client) => [client.id, client.name]));

  return (
    <main className="space-y-5">
      <header className="rounded-[28px] border border-[#cfe1d8] bg-gradient-to-br from-white/80 to-[#f1faf7]/80 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">Video production</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.06em] text-slate-900">Reviews</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              See what needs internal review, open the latest revision, and act without digging through the full production board.
            </p>
          </div>
          <Link
            href="/dashboard/production"
            className="rounded-full border border-[#b8d7cd] bg-white px-4 py-2 text-sm font-medium text-[#0e5d53]"
          >
            Open production board
          </Link>
        </div>
      </header>

      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-[#d8eae3] bg-white/80 p-4">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">Needs review</p>
          <p className="mt-2 text-sm text-slate-600">A cut was submitted and is waiting for an owner/admin decision.</p>
        </div>
        <div className="rounded-2xl border border-[#d8eae3] bg-white/80 p-4">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">Changes requested</p>
          <p className="mt-2 text-sm text-slate-600">The editor revises the cut, adds a new revision, then submits again.</p>
        </div>
        <div className="rounded-2xl border border-[#d8eae3] bg-white/80 p-4">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">Approved / delivered</p>
          <p className="mt-2 text-sm text-slate-600">Approved work is ready for final delivery handling by the team.</p>
        </div>
      </section>

      <ReviewsWorkspace
        deliverables={visibleDeliverables}
        projects={projects.map((project) => ({
          id: project.id,
          name: project.name,
          clientName: clientNames.get(project.client_id) ?? "Client",
        }))}
        members={members.map((member) => ({ id: member.id, name: member.name }))}
        canManage={membership.role === "owner" || membership.role === "admin"}
        currentUserId={user.id}
        initialDeliverableId={resolvedSearchParams.deliverableId ?? null}
      />
    </main>
  );
}
