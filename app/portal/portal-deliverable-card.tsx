"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addPortalComment,
  submitPortalReview,
} from "@/app/actions/video-workflow";
import type { ClientPortalDeliverable } from "@/app/lib/api/video-workflow";

export function PortalDeliverableCard({
  deliverable,
}: {
  deliverable: ClientPortalDeliverable;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const latestRevision = deliverable.revisions.at(-1);
  const canReview = deliverable.productionStage === "client-review";

  async function review(decision: "approved" | "changes-requested") {
    setError("");
    setPending(true);
    const formData = new FormData();
    formData.set("deliverableId", deliverable.id);
    formData.set("decision", decision);
    formData.set("feedback", feedback);
    try {
      await submitPortalReview(formData);
      setFeedback("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to submit review.");
    } finally {
      setPending(false);
    }
  }

  async function comment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("deliverableId", deliverable.id);
    formData.set("revisionId", latestRevision?.id ?? "");
    setError("");
    setPending(true);
    try {
      await addPortalComment(formData);
      form.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send feedback.");
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="rounded-[24px] border border-[#dfeae4] bg-white p-5 shadow-[0_12px_35px_rgba(15,23,42,0.03)]">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">{deliverable.projectName}</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{deliverable.title}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{deliverable.description || "No brief provided."}</p>
        </div>
        <span className="rounded-full bg-[#f1faf7] px-3 py-1 text-xs font-medium capitalize text-[#0e5d53]">
          {deliverable.productionStage.replace(/-/g, " ")}
        </span>
      </div>

      <p className="mt-4 text-sm text-slate-500">Due {deliverable.dueDate ?? "date not set"}</p>

      <div className="mt-4 space-y-3">
        {deliverable.revisions.map((revision) => (
          <div key={revision.id} className="rounded-2xl border border-[#dfeae4] bg-[#f7faf8] p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-semibold text-slate-800">Revision {revision.revisionNumber}</p>
              {revision.decision ? (
                <span className="text-sm capitalize text-[#0e5d53]">{revision.decision.replace(/-/g, " ")}</span>
              ) : null}
            </div>
            {revision.mediaUrl ? (
              <a href={revision.mediaUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-medium text-[#0e5d53] underline">
                Open video review
              </a>
            ) : null}
            {revision.notes ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{revision.notes}</p> : null}
            {revision.feedback ? <p className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-3 text-sm text-slate-700">{revision.feedback}</p> : null}
          </div>
        ))}
      </div>

      {canReview ? (
        <section className="mt-5 rounded-2xl border border-[#b8d7cd] bg-[#f1faf7] p-4">
          <h3 className="font-semibold text-slate-900">Your approval</h3>
          <label className="mt-3 block space-y-2 text-sm text-slate-700">
            Feedback
            <textarea
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Share what needs changing before requesting revisions."
              className="w-full rounded-xl border border-[#cfe1d8] bg-white px-3 py-2"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => review("approved")} className="rounded-full bg-[#0e5d53] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Approve video
            </button>
            <button type="button" disabled={pending} onClick={() => review("changes-requested")} className="rounded-full border border-[#b8d7cd] bg-white px-4 py-2 text-sm font-semibold text-[#0e5d53] disabled:opacity-50">
              Request changes
            </button>
          </div>
        </section>
      ) : null}

      {deliverable.comments.length > 0 ? (
        <section className="mt-5">
          <h3 className="font-semibold text-slate-900">Review comments</h3>
          <div className="mt-2 space-y-2">
            {deliverable.comments.map((item) => (
              <div key={item.id} className="rounded-xl bg-[#f7faf8] p-3 text-sm">
                <p className="whitespace-pre-wrap text-slate-700">{item.body}</p>
                {item.timecodeSeconds !== null ? (
                  <p className="mt-1 text-xs text-slate-500">
                    {Math.floor(item.timecodeSeconds / 60)}:{String(item.timecodeSeconds % 60).padStart(2, "0")}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {canReview ? (
        <form onSubmit={comment} className="mt-4 space-y-2">
          <label className="block space-y-2 text-sm font-medium text-slate-700">
            Add time-coded feedback
            <textarea name="body" required maxLength={4000} rows={2} className="w-full rounded-xl border border-[#cfe1d8] bg-white px-3 py-2 font-normal" />
          </label>
          <div className="flex flex-wrap gap-2">
            <input name="timecodeSeconds" type="number" min="0" placeholder="Time in seconds" className="w-40 rounded-xl border border-[#cfe1d8] bg-white px-3 py-2 text-sm" />
            <button type="submit" disabled={pending} className="rounded-full border border-[#b8d7cd] px-4 py-2 text-sm font-semibold text-[#0e5d53] disabled:opacity-50">
              Send comment
            </button>
          </div>
        </form>
      ) : null}

      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
    </article>
  );
}
