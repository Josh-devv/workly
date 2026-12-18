import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import {
  getClientPortalAccess,
  getClientPortalDeliverables,
  getClientPortalProjectUpdates,
  type ClientPortalDeliverable,
  type ClientPortalProjectUpdate,
} from "@/app/lib/api/video-workflow";
import { PortalDeliverableCard } from "./portal-deliverable-card";

export default async function ClientPortalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let hasClientPortalAccess: boolean;
  try {
    hasClientPortalAccess = await getClientPortalAccess();
  } catch (error) {
    return (
      <main className="min-h-screen bg-[#f3f8f5] px-4 py-10 text-slate-900 sm:px-8">
        <section className="mx-auto max-w-4xl rounded-[28px] border border-[#cfe1d8] bg-white p-6">
          <h1 className="text-2xl font-semibold">Client portal</h1>
          <p className="mt-2 text-sm text-red-700">
            {error instanceof Error ? error.message : "Unable to check client portal access."}
          </p>
        </section>
      </main>
    );
  }

  if (!hasClientPortalAccess) {
    redirect("/dashboard");
  }

  let updates: ClientPortalProjectUpdate[];
  let deliverables: ClientPortalDeliverable[];
  try {
    [updates, deliverables] = await Promise.all([
      getClientPortalProjectUpdates(),
      getClientPortalDeliverables(),
    ]);
  } catch (error) {
    return (
      <main className="min-h-screen bg-[#f3f8f5] px-4 py-10 text-slate-900 sm:px-8">
        <section className="mx-auto max-w-4xl rounded-[28px] border border-[#cfe1d8] bg-white p-6">
          <h1 className="text-2xl font-semibold">Client portal</h1>
          <p className="mt-2 text-sm text-red-700">
            {error instanceof Error ? error.message : "Unable to load your client portal."}
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(14,93,83,0.10),_transparent_25%),linear-gradient(180deg,#edf4ef_0%,#f7faf8_100%)] px-4 py-10 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-end justify-between gap-4 rounded-[28px] border border-[#cfe1d8] bg-white/80 p-6">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">Workly client portal</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.06em]">Your projects</h1>
            <p className="mt-2 text-sm text-slate-600">Follow agency updates and review shared video work in one place.</p>
          </div>
          <p className="text-sm text-slate-500">{user.email}</p>
        </header>

        <section className="mt-6">
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Project updates</h2>
            <p className="mt-1 text-sm text-slate-600">
              Updates your agency has chosen to share with you.
            </p>
          </div>
          {updates.length > 0 ? (
            <div className="grid gap-4">
              {updates.map((update) => (
                <article key={update.id} className="rounded-[24px] border border-[#cfe1d8] bg-white/90 p-5">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#0e5d53]">
                    {update.projectName}
                  </p>
                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg font-semibold">{update.title}</h3>
                    <time dateTime={update.createdAt} className="text-xs text-slate-500">
                      {update.createdAt.slice(0, 10)}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {update.body}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] border border-dashed border-[#cfe1d8] bg-white/80 p-7 text-center">
              <h3 className="font-semibold">No project updates yet</h3>
              <p className="mt-1 text-sm text-slate-600">
                Your agency will post an update here when there is news to share.
              </p>
            </div>
          )}
        </section>

        <section className="mt-8">
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Video reviews</h2>
            <p className="mt-1 text-sm text-slate-600">
              Review shared cuts, leave time-coded feedback, and approve final edits.
            </p>
          </div>
          <div className="grid gap-4">
            {deliverables.length > 0 ? deliverables.map((deliverable) => (
              <PortalDeliverableCard key={deliverable.id} deliverable={deliverable} />
            )) : (
              <div className="rounded-[24px] border border-dashed border-[#cfe1d8] bg-white/80 p-7 text-center">
                <h3 className="font-semibold">Nothing to review right now</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Your agency will share a video here when it is ready for review.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
