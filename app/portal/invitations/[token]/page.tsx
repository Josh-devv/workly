import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { ApiError } from "@/app/lib/api/server";
import { getClientInvitation } from "@/app/lib/api/video-workflow";
import { AcceptClientInvitationButton } from "./accept-button";

export default async function ClientInvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let invitation;
  let lookupError = "";
  try {
    invitation = await getClientInvitation(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      invitation = null;
    } else {
      lookupError =
        error instanceof Error ? error.message : "Unable to verify this invitation.";
    }
  }

  if (!user) {
    redirect(`/login?portalInvite=${encodeURIComponent(token)}`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[linear-gradient(180deg,#edf4ef_0%,#eaf5f0_100%)] px-4 py-10 text-slate-900">
      <section className="w-full max-w-xl rounded-[32px] border border-[#cfe1d8] bg-white p-6 shadow-[0_30px_80px_rgba(15,23,42,0.08)] sm:p-10">
        <div className="flex items-center gap-3">
          <img src="/workly-mark.svg" alt="Workly" className="h-10 w-10 rounded-xl" />
          <span className="text-xl font-semibold">Workly</span>
        </div>
        {lookupError ? (
          <div className="mt-10">
            <h1 className="text-3xl font-semibold tracking-[-0.06em]">Unable to verify invitation</h1>
            <p role="alert" className="mt-3 text-sm text-red-700">{lookupError}</p>
          </div>
        ) : invitation ? (
          <div className="mt-10">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0e5d53]">Client portal invite</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.06em]">Review work for {invitation.clientName}</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {invitation.organizationName} invited {invitation.email}. Sign in using this email address to access only the deliverables shared with you.
            </p>
            <div className="mt-7">
              {user.email?.toLowerCase() === invitation.email.toLowerCase() ? (
                <AcceptClientInvitationButton token={token} />
              ) : (
                <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  You are signed in as {user.email ?? "an account without an email"}. Sign out and use {invitation.email} to accept this invitation.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-10">
            <h1 className="text-3xl font-semibold tracking-[-0.06em]">Invite unavailable</h1>
            <p className="mt-3 text-sm text-slate-600">
              This link is invalid, expired, or has already been accepted.
            </p>
            <Link href="/portal" className="mt-6 inline-flex rounded-xl bg-[#0e5d53] px-5 py-3 text-sm font-medium text-white">
              Open client portal
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
