"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { acceptClientInvitation } from "@/app/actions/video-workflow";

export function AcceptClientInvitationButton({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function accept() {
    setError("");
    setPending(true);
    try {
      await acceptClientInvitation(token);
      router.replace("/portal");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to accept invitation.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={accept}
        disabled={pending}
        className="w-full rounded-xl bg-[#0e5d53] px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Accepting invitation..." : "Accept client invitation"}
      </button>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
