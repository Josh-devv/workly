import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import {
  getClientPortalAccess,
  getClientPortalProjectUpdates,
  type ClientPortalProjectUpdate,
} from "@/app/lib/api/video-workflow";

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
  try {
    updates = await getClientPortalProjectUpdates();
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
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              This is your shared space with the agency. You can see project updates the agency chooses to publish here. Internal tasks, drafts, and team discussions stay private.
            </p>
          </div>
          <p className="text-sm text-slate-500">{user.email}</p>
        </header>

        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#d8eae3] bg-white/80 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">1. Work starts</p>
            <p className="mt-2 text-sm text-slate-600">Your agency plans the project and creates the work internally.</p>
          </div>
          <div className="rounded-2xl border border-[#d8eae3] bg-white/80 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">2. Updates shared</p>
            <p className="mt-2 text-sm text-slate-600">When there is news, your agency posts a project update here.</p>
          </div>
          <div className="rounded-2xl border border-[#d8eae3] bg-white/80 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">3. Delivery</p>
            <p className="mt-2 text-sm text-slate-600">Final delivery details are shared by your agency when the work is ready.</p>
          </div>
        </section>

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
            <h2 className="text-xl font-semibold">Video review</h2>
            <p className="mt-1 text-sm text-slate-600">
              Client video review is paused. Your agency will share project updates here while work is in progress.
            </p>
          </div>
          <div className="rounded-[24px] border border-dashed border-[#cfe1d8] bg-white/80 p-7 text-center">
            <h3 className="font-semibold">Video approval is handled by the agency</h3>
            <p className="mt-1 text-sm text-slate-600">
              When your agency is ready to share work, they will post an update here.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
