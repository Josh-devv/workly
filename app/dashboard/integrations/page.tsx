import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership } from "@/app/lib/supabase/organization";
import {
  getMediaProviderConnections,
  type MediaProviderConnection,
} from "@/app/lib/api/video-workflow";
import { ProviderConnections } from "./provider-connections";

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ provider?: string; status?: string }>;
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
  if (!["owner", "admin"].includes(membership.role)) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  let connections: MediaProviderConnection[] = [];
  let loadError = "";
  try {
    connections = await getMediaProviderConnections(membership.id);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Unable to load provider connections.";
  }

  return (
    <main className="space-y-6">
      <header className="rounded-[28px] border border-[#cfe1d8] bg-gradient-to-br from-white/80 to-[#f1faf7]/80 p-6">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">Workspace settings</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.06em] text-slate-900">Media integrations</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Connect provider accounts to attach review assets to deliverable revisions. Tokens are stored encrypted by the API.
        </p>
      </header>

      {params.status ? (
        <p role={params.status === "connected" ? "status" : "alert"} className={`rounded-xl border p-3 text-sm ${params.status === "connected" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}>
          {params.status === "connected"
            ? `${params.provider === "google-drive" ? "Google Drive" : "Frame.io"} connected.`
            : "Provider connection failed. Check the API logs and provider OAuth configuration, then try again."}
        </p>
      ) : null}

      {loadError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>
      ) : null}

      <ProviderConnections organizationId={membership.id} connections={connections} />
      <p className="rounded-2xl border border-[#dfeae4] bg-white/70 p-4 text-xs leading-5 text-slate-500">
        Google Drive requests the per-file <code>drive.file</code> scope. Files must be selected through the Google Picker; Workly does not request access to the entire Drive. OAuth client credentials and the token encryption key must be configured on the API host.
      </p>
    </main>
  );
}
