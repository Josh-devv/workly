"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { VideoDeliverable } from "@/app/lib/api/video-workflow";
import {
  addProductionComment,
  addProductionRevision,
  reviewProductionInternally,
  updateProductionStage,
} from "@/app/actions/video-workflow";
import {
  getAvailableProductionTransitions,
  productionStages,
} from "@/app/lib/production/stage-transitions";
import {
  isReviewPending,
  sortDeliverablesForReviewQueue,
} from "@/app/lib/production/review-queue";
import { paginateItems } from "@/app/lib/pagination";

type ProjectOption = { id: string; name: string; clientName: string };
type MemberOption = { id: string; name: string };

const PAGE_SIZE = 8;

function stageLabel(stage: string) {
  return productionStages.find((item) => item.value === stage)?.label ?? stage;
}

function formatDate(value: string | null) {
  if (!value) return "No due date";
  return value;
}

function formatDateTime(value: string) {
  return value.slice(0, 16).replace("T", " ");
}

function personName(members: MemberOption[], id: string | null) {
  if (!id) return "Unassigned";
  return members.find((member) => member.id === id)?.name ?? "Team member";
}

export function ReviewsWorkspace({
  deliverables,
  projects,
  members,
  canManage,
  currentUserId,
  initialDeliverableId,
}: {
  deliverables: VideoDeliverable[];
  projects: ProjectOption[];
  members: MemberOption[];
  canManage: boolean;
  currentUserId: string;
  initialDeliverableId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<"needs-review" | "all">("needs-review");
  const [page, setPage] = useState(1);

  const projectNames = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects]);
  const sorted = useMemo(() => sortDeliverablesForReviewQueue(deliverables), [deliverables]);
  const pendingCount = sorted.filter((item) => isReviewPending(item.productionStage)).length;
  const filtered = useMemo(
    () => (filter === "needs-review" ? sorted.filter((item) => isReviewPending(item.productionStage)) : sorted),
    [filter, sorted],
  );
  const pagination = useMemo(() => paginateItems(filtered, page, PAGE_SIZE), [filtered, page]);

  const selectedId = searchParams.get("deliverableId") ?? initialDeliverableId ?? null;
  const selectedFromId = selectedId ? sorted.find((item) => item.id === selectedId) : null;
  const selected = selectedFromId ?? pagination.items[0] ?? filtered[0] ?? null;

  function selectDeliverable(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("deliverableId", id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-3">
        <Metric label="Needs internal review" value={String(pendingCount)} tone={pendingCount > 0 ? "amber" : "green"} />
        <Metric label="Visible deliverables" value={String(sorted.length)} tone="slate" />
        <Metric label="Showing" value={filter === "needs-review" ? "Review queue" : "All deliverables"} tone="slate" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <section className="rounded-[28px] border border-[#cfe1d8] bg-white/90 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Queue</h2>
              <p className="mt-1 text-xs text-slate-500">Pick a deliverable to inspect its revisions.</p>
            </div>
            <div className="flex rounded-full border border-[#cfe1d8] bg-[#f7faf8] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setFilter("needs-review");
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1.5 ${filter === "needs-review" ? "bg-white font-medium text-[#0e5d53] shadow-sm" : "text-slate-500"}`}
              >
                Needs review
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1.5 ${filter === "all" ? "bg-white font-medium text-[#0e5d53] shadow-sm" : "text-slate-500"}`}
              >
                All
              </button>
            </div>
          </div>

          {pagination.items.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {pagination.items.map((item) => {
                const active = item.id === selected?.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectDeliverable(item.id)}
                      className={`w-full rounded-2xl border px-3 py-3 text-left transition-colors ${
                        active ? "border-[#0e5d53] bg-[#f1faf7]" : "border-[#e3ece8] bg-[#fbfdfc] hover:border-[#b8d7cd]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-sm font-semibold text-slate-900">{item.title}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                          isReviewPending(item.productionStage) ? "bg-amber-100 text-amber-800" : "bg-[#edf7f1] text-[#0e5d53]"
                        }`}>
                          {stageLabel(item.productionStage)}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-500">{projectNames.get(item.projectId) ?? item.projectName}</p>
                      <p className="mt-2 text-[11px] text-slate-400">Updated {formatDateTime(item.updatedAt)}</p>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-[#cfe1d8] bg-[#f7faf8] p-6 text-sm text-slate-600">
              {filter === "needs-review" ? "No deliverables are waiting for internal review." : "No deliverables found."}
            </div>
          )}

          {pagination.pageCount > 1 ? (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#e8f0ec] pt-4 text-sm">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={pagination.page === 1}
                className="rounded-full border border-[#cfe1d8] px-3 py-1.5 text-slate-600 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(pagination.pageCount, value + 1))}
                disabled={pagination.page === pagination.pageCount}
                className="rounded-full border border-[#cfe1d8] px-3 py-1.5 text-slate-600 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </section>

        {selected ? (
          <ReviewDetail
            key={selected.id}
            deliverable={selected}
            projectName={projectNames.get(selected.projectId) ?? selected.projectName}
            members={members}
            canManage={canManage}
            currentUserId={currentUserId}
          />
        ) : (
          <section className="rounded-[28px] border border-[#cfe1d8] bg-white/90 p-6 text-sm text-slate-600">
            Select a deliverable to see its revisions.
          </section>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone: "amber" | "green" | "slate" }) {
  const tones = {
    amber: "bg-amber-50 text-amber-900 border-amber-100",
    green: "bg-[#edf7f1] text-[#0e5d53] border-[#d8eae3]",
    slate: "bg-[#f7faf8] text-slate-900 border-[#e3ece8]",
  } as const;
  return (
    <div className={`rounded-2xl border px-4 py-3 ${tones[tone]}`}>
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] opacity-70">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function ReviewDetail({
  deliverable,
  projectName,
  members,
  canManage,
  currentUserId,
}: {
  deliverable: VideoDeliverable;
  projectName: string;
  members: MemberOption[];
  canManage: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [comment, setComment] = useState("");
  const [revisionNotes, setRevisionNotes] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");

  const latestRevision = deliverable.revisions[deliverable.revisions.length - 1] ?? null;
  const canEdit = canManage || deliverable.editorUserId === currentUserId;
  const availableTransitions = getAvailableProductionTransitions(
    deliverable.productionStage,
    canManage,
    deliverable.editorUserId === currentUserId,
  );

  function run(action: () => Promise<void>) {
    setError(null);
    setNotice(null);
    startTransition(() => {
      void action().catch((e) => setError(e instanceof Error ? e.message : "Something went wrong."));
    });
  }

  return (
    <section className="rounded-[28px] border border-[#cfe1d8] bg-white/90 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e8f0ec] pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0e5d53]">{projectName}</p>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
              isReviewPending(deliverable.productionStage) ? "bg-amber-100 text-amber-800" : "bg-[#edf7f1] text-[#0e5d53]"
            }`}>
              {stageLabel(deliverable.productionStage)}
            </span>
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-900">{deliverable.title}</h2>
          {deliverable.description ? <p className="mt-1 text-sm text-slate-600">{deliverable.description}</p> : null}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>Editor: <span className="font-medium text-slate-700">{personName(members, deliverable.editorUserId)}</span></span>
            <span>Due: <span className="font-medium text-slate-700">{formatDate(deliverable.dueDate)}</span></span>
            <span>Revisions: <span className="font-medium text-slate-700">{deliverable.revisions.length}</span></span>
          </div>
        </div>
        <Link href="/dashboard/production" className="text-sm font-medium text-[#0e5d53] underline">
          Open in production board
        </Link>
      </div>

      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-4 rounded-xl bg-[#edf7f1] p-3 text-sm text-[#0e5d53]">{notice}</p> : null}

      <div className="mt-5 grid gap-5 2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="grid gap-5 xl:grid-cols-2 2xl:grid-cols-1">
          <section>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">Revision history</h3>
              <span className="text-xs text-slate-500">Latest first</span>
            </div>
            {deliverable.revisions.length > 0 ? (
              <div className="mt-3 max-h-[360px] space-y-3 overflow-y-auto pr-1">
                {[...deliverable.revisions].reverse().map((revision) => (
                  <article key={revision.id} className="rounded-2xl border border-[#e3ece8] bg-[#fbfdfc] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">Revision {revision.revisionNumber}</p>
                        {revision.decision ? (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                            revision.decision === "approved" ? "bg-[#edf7f1] text-[#0e5d53]" : "bg-amber-100 text-amber-800"
                          }`}>
                            {revision.decision.replaceAll("-", " ")}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-500">{formatDateTime(revision.createdAt)}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">Submitted by {personName(members, revision.submittedBy)}</p>
                    {revision.notes ? <p className="mt-2 text-sm text-slate-700">{revision.notes}</p> : null}
                    {revision.feedback ? (
                      <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                        <span className="font-medium">Review feedback:</span> {revision.feedback}
                      </p>
                    ) : null}
                    {revision.mediaUrl ? (
                      <a href={revision.mediaUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-medium text-[#0e5d53] underline">
                        Open revision media
                      </a>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-dashed border-[#cfe1d8] bg-[#f7faf8] p-5 text-sm text-slate-600">
                No revisions yet. When an editor submits a cut, it will appear here.
              </div>
            )}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900">Internal discussion</h3>
            {deliverable.comments.length > 0 ? (
              <div className="mt-3 max-h-[220px] space-y-3 overflow-y-auto pr-1">
                {deliverable.comments.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-[#e3ece8] bg-[#fbfdfc] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{personName(members, item.authorUserId)}</span>
                      <span>{formatDateTime(item.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{item.body}</p>
                    {item.timecodeSeconds !== null ? <p className="mt-1 text-xs text-slate-500">Timecode: {item.timecodeSeconds}s</p> : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No internal comments yet.</p>
            )}

            {canEdit ? (
              <form
                className="mt-3 space-y-3 rounded-2xl border border-[#e3ece8] bg-[#f7faf8] p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!comment.trim()) return;
                  run(async () => {
                    await addProductionComment(deliverable.id, {
                      revisionId: latestRevision?.id ?? null,
                      body: comment,
                      timecodeSeconds: null,
                    });
                    setComment("");
                    setNotice("Comment added.");
                    router.refresh();
                  });
                }}
              >
                <label className="block">
                  <span className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Add comment</span>
                  <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={3} maxLength={4000} placeholder="Internal note for the team..." className="w-full rounded-xl border border-[#cfe1d8] bg-white px-3 py-2 text-sm" />
                </label>
                <button type="submit" disabled={isPending} className="rounded-full border border-[#b8d7cd] bg-white px-4 py-2 text-sm font-medium text-[#0e5d53] disabled:opacity-60">
                  {isPending ? "Saving..." : "Post comment"}
                </button>
              </form>
            ) : null}
          </section>
        </div>

        <div className="space-y-5">
          {canManage && deliverable.productionStage === "internal-review" ? (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-amber-800">Internal review decision</p>
              <h3 className="mt-1 text-base font-semibold text-slate-900">Approve or request changes</h3>
              <p className="mt-1 text-sm text-slate-600">Requesting changes requires feedback so the editor knows what to fix.</p>
              <textarea
                value={reviewFeedback}
                onChange={(event) => setReviewFeedback(event.target.value)}
                rows={4}
                maxLength={4000}
                placeholder="Feedback for the editor..."
                className="mt-3 w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(async () => {
                    await reviewProductionInternally(deliverable.id, "approved", reviewFeedback);
                    setReviewFeedback("");
                    setNotice("Deliverable approved.");
                    router.refresh();
                  })}
                  className="rounded-full bg-[#0e5d53] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {isPending ? "Saving..." : "Approve video"}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(async () => {
                    if (!reviewFeedback.trim()) {
                      throw new Error("Add feedback before requesting changes.");
                    }
                    await reviewProductionInternally(deliverable.id, "changes-requested", reviewFeedback);
                    setReviewFeedback("");
                    setNotice("Changes requested.");
                    router.refresh();
                  })}
                  className="rounded-full border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-900 disabled:opacity-60"
                >
                  Request changes
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-[#e3ece8] bg-[#f7faf8] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Review status</p>
              <p className="mt-2 text-sm text-slate-700">
                {deliverable.productionStage === "internal-review"
                  ? "This deliverable is waiting for an owner/admin review decision."
                  : `This deliverable is currently ${stageLabel(deliverable.productionStage).toLowerCase()}.`}
              </p>
            </section>
          )}

          {availableTransitions.length > 0 ? (
            <section className="rounded-2xl border border-[#e3ece8] bg-[#fbfdfc] p-4">
              <h3 className="text-sm font-semibold text-slate-900">Move stage</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {availableTransitions.map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    disabled={isPending}
                    onClick={() => run(async () => {
                      await updateProductionStage(deliverable.id, stage);
                      setNotice(`Moved to ${stageLabel(stage)}.`);
                      router.refresh();
                    })}
                    className="rounded-full border border-[#b8d7cd] bg-white px-4 py-2 text-sm font-medium text-[#0e5d53] disabled:opacity-60"
                  >
                    {stage === "internal-review" ? "Submit for internal review" : `Move to ${stageLabel(stage)}`}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {canEdit && (deliverable.productionStage === "editing" || deliverable.productionStage === "revisions") ? (
            <section className="rounded-2xl border border-[#e3ece8] bg-[#fbfdfc] p-4">
              <h3 className="text-sm font-semibold text-slate-900">Add revision</h3>
              <p className="mt-1 text-sm text-slate-600">Paste a review link and notes for the next internal review pass.</p>
              <form
                className="mt-3 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(async () => {
                    await addProductionRevision(deliverable.id, {
                      mediaUrl: mediaUrl || null,
                      driveFileId: null,
                      frameIoFileId: null,
                      notes: revisionNotes,
                    });
                    setMediaUrl("");
                    setRevisionNotes("");
                    setNotice("Revision added.");
                    router.refresh();
                  });
                }}
              >
                <label className="block">
                  <span className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Review link</span>
                  <input type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="https://..." className="w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Notes</span>
                  <textarea value={revisionNotes} onChange={(event) => setRevisionNotes(event.target.value)} rows={3} maxLength={4000} placeholder="What changed in this cut?" className="w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
                </label>
                <button type="submit" disabled={isPending} className="rounded-full bg-[#0e5d53] px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {isPending ? "Saving..." : "Add revision"}
                </button>
              </form>
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
