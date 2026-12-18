"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  beginMediaProviderConnect,
  disconnectMediaProvider,
} from "@/app/actions/video-workflow";
import type { MediaProviderConnection } from "@/app/lib/api/video-workflow";

const providers = [
  { id: "google-drive", name: "Google Drive", detail: "Select video assets using Google's file picker." },
  { id: "frame-io", name: "Frame.io", detail: "Connect an Adobe account to link Frame.io review assets." },
] as const;

export function ProviderConnections({
  organizationId,
  connections,
}: {
  organizationId: string;
  connections: MediaProviderConnection[];
}) {
  const router = useRouter();
  const [pendingProvider, setPendingProvider] = useState("");
  const [error, setError] = useState("");

  async function connect(provider: (typeof providers)[number]["id"]) {
    setError("");
    setPendingProvider(provider);
    try {
      const result = await beginMediaProviderConnect(provider, organizationId);
      window.location.assign(result.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to start provider authorization.");
      setPendingProvider("");
    }
  }

  async function disconnect(provider: (typeof providers)[number]["id"]) {
    if (!window.confirm(`Disconnect ${provider === "google-drive" ? "Google Drive" : "Frame.io"} from this workspace? Workly will delete its saved tokens, but this will not revoke the app's authorization in your provider account.`)) {
      return;
    }

    setError("");
    setPendingProvider(provider);
    try {
      await disconnectMediaProvider(provider, organizationId);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to disconnect provider.");
    } finally {
      setPendingProvider("");
    }
  }

  return (
    <div className="space-y-4">
      {providers.map((provider) => {
        const connection = connections.find((item) => item.provider === provider.id);
        const pending = pendingProvider === provider.id;
        return (
          <section key={provider.id} className="flex flex-col gap-4 rounded-2xl border border-[#dfeae4] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">{provider.name}</h2>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${connection ? "bg-[#e4f6ed] text-[#0e5d53]" : "bg-slate-100 text-slate-600"}`}>
                  {connection ? "Connected" : "Not connected"}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{provider.detail}</p>
              {connection ? (
                <p className="mt-2 text-xs text-slate-500">
                  {connection.accountName}{connection.email ? ` · ${connection.email}` : ""}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => connection ? disconnect(provider.id) : connect(provider.id)}
              disabled={pending || Boolean(pendingProvider)}
              className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${connection ? "border border-[#cfe1d8] bg-white text-slate-700" : "bg-[#0e5d53] text-white"}`}
            >
              {pending
                ? connection ? "Disconnecting..." : "Connecting..."
                : connection ? "Disconnect" : "Connect"}
            </button>
          </section>
        );
      })}
      {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
