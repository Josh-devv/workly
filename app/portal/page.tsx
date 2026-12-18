import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getClientPortalDeliverables } from "@/app/lib/api/video-workflow";
import { PortalDeliverableCard } from "./portal-deliverable-card";

export default async function ClientPortalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let deliverables;
  try {
    deliverables = await getClientPortalDeliverables();
  } catch (error) {
    return (
      <main className="min-h-screen bg-[#f3f8f5] px-4 py-10 text-slate-900 sm:px-8">
        <section className="mx-auto max-w-4xl rounded-[28px] border border-[#cfe1d8] bg-white p-6">
          <h1 className="text-2xl font-semibold">Client portal</h1>
          <p className="mt-2 text-sm text-red-700">
            {error instanceof Error ? error.message : "Unable to load your review work."}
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
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.06em]">Your video reviews</h1>
            <p className="mt-2 text-sm text-slate-600">Review shared cuts, leave time-coded feedback, and approve final edits.</p>
          </div>
          <p className="text-sm text-slate-500">{user.email}</p>
        </header>

        <section className="mt-6 grid gap-4">
          {deliverables.length > 0 ? deliverables.map((deliverable) => (
            <PortalDeliverableCard key={deliverable.id} deliverable={deliverable} />
          )) : (
            <div className="rounded-[28px] border border-dashed border-[#cfe1d8] bg-white/80 p-10 text-center">
              <h2 className="text-lg font-semibold">Nothing to review right now</h2>
              <p className="mt-2 text-sm text-slate-600">Your agency will share a video here when it is ready for review.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
