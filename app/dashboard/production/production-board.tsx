"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addProductionComment,
  addProductionRevision,
  createVideoDeliverable,
  inviteClientToPortal,
  reviewProductionInternally,
  updateProductionStage,
} from "@/app/actions/video-workflow";
import { GoogleDrivePickerButton } from "./google-drive-picker-button";
import { FrameIoPickerButton } from "./frame-io-picker-button";
import { ProjectUpdateForm } from "./project-update-form";
import type { VideoDeliverable } from "@/app/lib/api/video-workflow";
import {
  getAvailableProductionTransitions,
  productionStages,
} from "@/app/lib/production/stage-transitions";

type Option = { id: string; name: string };
type ProjectOption = Option & { clientName: string };

export function ProductionBoard({
  deliverables,
  projects,
  members,
  clients,
  canManage,
  currentUserId,
  today,
  nextWeek,
  organizationId,
}: {
  deliverables: VideoDeliverable[];
  projects: ProjectOption[];
  members: Option[];
  clients: Option[];
  canManage: boolean;
  currentUserId: string;
  today: string;
  nextWeek: string;
  organizationId: string;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [formPending, setFormPending] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [invitePending, setInvitePending] = useState(false);
  const [activeModal, setActiveModal] = useState<"deliverable" | "invite" | "update" | null>(null);
  const activeDeliverables = deliverables.filter(
    (deliverable) => deliverable.productionStage !== "delivered",
  );
  const overdueDeliverables = activeDeliverables.filter(
    (deliverable) => deliverable.dueDate && deliverable.dueDate < today,
  );
  const upcomingDeliverables = activeDeliverables.filter(
    (deliverable) =>
      deliverable.dueDate &&
      deliverable.dueDate >= today &&
      deliverable.dueDate <= nextWeek,
  );
  const deliveredDurations = deliverables
    .filter((deliverable) => deliverable.deliveredAt)
    .map(
      (deliverable) =>
        (Date.parse(deliverable.deliveredAt!) -
          Date.parse(deliverable.createdAt)) /
        (24 * 60 * 60 * 1000),
    )
    .filter((duration) => Number.isFinite(duration) && duration >= 0);
  const averageDeliveryDays = deliveredDurations.length
    ? Math.round(
        (deliveredDurations.reduce((total, duration) => total + duration, 0) /
          deliveredDurations.length) *
          10,
      ) / 10
    : null;
  const editorWorkload = members.map((member) => ({
    ...member,
    count: activeDeliverables.filter(
      (deliverable) => deliverable.editorUserId === member.id,
    ).length,
  }));
  const maxEditorWorkload = Math.max(1, ...editorWorkload.map((item) => item.count));

  async function createDeliverable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError("");
    setFormPending(true);
    const formData = new FormData(form);

    try {
      await createVideoDeliverable({
        projectId: String(formData.get("projectId") ?? ""),
        title: String(formData.get("title") ?? ""),
        description: String(formData.get("description") ?? ""),
        editorUserId: String(formData.get("editorUserId") ?? ""),
        dueDate: String(formData.get("dueDate") ?? ""),
      });
      form.reset();
      setActiveModal(null);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to create deliverable.");
    } finally {
      setFormPending(false);
    }
  }

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError("");
    setInviteLink("");
    setInvitePending(true);
    const formData = new FormData(event.currentTarget);

    try {
      const invitation = await inviteClientToPortal({
        clientId: String(formData.get("clientId") ?? ""),
        email: String(formData.get("email") ?? ""),
      });
      setInviteLink(
        `${window.location.origin}/portal/invitations/${encodeURIComponent(invitation.token)}`,
      );
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : "Unable to create invitation.");
    } finally {
      setInvitePending(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-[#cfe1d8] bg-white/80 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Production dashboard</h2>
            <p className="mt-1 text-sm text-slate-600">
              Track workload, deadlines, and where each deliverable is in the pipeline.
            </p>
          </div>
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setActiveModal("deliverable")} className="rounded-full bg-[#0e5d53] px-4 py-2 text-sm font-medium text-white">New deliverable</button>
              <button type="button" onClick={() => setActiveModal("invite")} className="rounded-full border border-[#b8d7cd] bg-white px-4 py-2 text-sm font-medium text-[#0e5d53]">Invite client</button>
              <button type="button" onClick={() => setActiveModal("update")} className="rounded-full border border-[#cfe1d8] bg-[#f7faf8] px-4 py-2 text-sm font-medium text-slate-700">Publish client update</button>
            </div>
          ) : null}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Active edits" value={String(activeDeliverables.length)} />
          <Metric label="Overdue" value={String(overdueDeliverables.length)} alert={overdueDeliverables.length > 0} />
          <Metric label="Due in 7 days" value={String(upcomingDeliverables.length)} />
          <Metric label="Average time to delivery" value={averageDeliveryDays === null ? "—" : `${averageDeliveryDays} days`} />
        </div>
        {(overdueDeliverables.length > 0 || upcomingDeliverables.length > 0) ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {overdueDeliverables.length > 0 ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <h3 className="text-sm font-semibold text-red-900">Overdue deliverables</h3>
                <ul className="mt-2 space-y-1 text-sm text-red-800">
                  {overdueDeliverables.map((item) => (
                    <li key={item.id}>{item.title} · due {item.dueDate}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {upcomingDeliverables.length > 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <h3 className="text-sm font-semibold text-amber-900">Coming up this week</h3>
                <ul className="mt-2 space-y-1 text-sm text-amber-800">
                  {upcomingDeliverables.map((item) => (
                    <li key={item.id}>{item.title} · due {item.dueDate}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Workload by editor</h3>
            <div className="mt-3 space-y-2">
              {editorWorkload.map((editor) => (
                <div key={editor.id} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-2 text-xs">
                  <span className="truncate text-slate-600">{editor.name}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-[#e8f0ec]">
                    <span
                      className="block h-full rounded-full bg-[#0e5d53]"
                      style={{ width: `${(editor.count / maxEditorWorkload) * 100}%` }}
                    />
                  </span>
                  <span className="text-right font-medium text-slate-700">{editor.count}</span>
                </div>
              ))}
              {editorWorkload.length === 0 ? <p className="text-sm text-slate-500">No team members found.</p> : null}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Pipeline by stage</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {productionStages.map((stage) => {
                const count = deliverables.filter(
                  (item) => item.productionStage === stage.value,
                ).length;
                return (
                  <span key={stage.value} className="rounded-full border border-[#dfeae4] bg-white px-3 py-1.5 text-xs text-slate-600">
                    {stage.label}: <strong className="text-slate-900">{count}</strong>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {canManage && activeModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-[#cfe1d8] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">
                  {activeModal === "deliverable" ? "New video deliverable" : activeModal === "invite" ? "Invite a client" : "Publish a project update"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {activeModal === "deliverable" ? "Add an edit to a campaign and assign its editor and deadline." : activeModal === "invite" ? "Create a single-use portal invitation link." : "Share a client-visible project update."}
                </p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="rounded-full border border-[#dfeae4] px-3 py-1.5 text-sm text-slate-600">Close</button>
            </div>

            {activeModal === "deliverable" ? (
              <form onSubmit={createDeliverable} className="space-y-4">
                <label className="block space-y-2 text-sm font-medium text-slate-700">Campaign
                  <select name="projectId" required defaultValue="" className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal">
                    <option value="" disabled>Select a campaign</option>
                    {projects.map((project) => (<option key={project.id} value={project.id}>{project.name} · {project.clientName}</option>))}
                  </select>
                </label>
                <label className="block space-y-2 text-sm font-medium text-slate-700">Deliverable name
                  <input name="title" required maxLength={160} placeholder="30-second launch cut" className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-2 text-sm font-medium text-slate-700">Editor
                    <select name="editorUserId" defaultValue="" className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal">
                      <option value="">Unassigned</option>
                      {members.map((member) => (<option key={member.id} value={member.id}>{member.name}</option>))}
                    </select>
                  </label>
                  <label className="block space-y-2 text-sm font-medium text-slate-700">Deadline
                    <input name="dueDate" type="date" className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal" />
                  </label>
                </div>
                <label className="block space-y-2 text-sm font-medium text-slate-700">Brief
                  <textarea name="description" rows={3} maxLength={4000} className="w-full resize-y rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal" />
                </label>
                {formError ? <p role="alert" className="text-sm text-red-700">{formError}</p> : null}
                <button type="submit" disabled={formPending || projects.length === 0} className="w-full rounded-full bg-[#0e5d53] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                  {formPending ? "Creating..." : "Create deliverable"}
                </button>
              </form>
            ) : null}

            {activeModal === "invite" ? (
              <form onSubmit={createInvitation} className="space-y-4">
                <label className="block space-y-2 text-sm font-medium text-slate-700">Client
                  <select name="clientId" required defaultValue="" className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal">
                    <option value="" disabled>Select a client</option>
                    {clients.map((client) => (<option key={client.id} value={client.id}>{client.name}</option>))}
                  </select>
                </label>
                <label className="block space-y-2 text-sm font-medium text-slate-700">Client email
                  <input name="email" type="email" required maxLength={320} className="w-full rounded-2xl border border-[#cfe1d8] bg-[#f7faf8] px-4 py-3 font-normal" />
                </label>
                {inviteError ? <p role="alert" className="text-sm text-red-700">{inviteError}</p> : null}
                <button type="submit" disabled={invitePending || clients.length === 0} className="w-full rounded-full bg-[#0e5d53] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                  {invitePending ? "Creating invite..." : "Create portal invite"}
                </button>
                {inviteLink ? (
                  <label className="block space-y-2 text-sm font-medium text-slate-700">Share this invite link
                    <input readOnly value={inviteLink} onFocus={(event) => event.currentTarget.select()} className="w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-xs font-normal" />
                  </label>
                ) : null}
              </form>
            ) : null}

            {activeModal === "update" ? <ProjectUpdateForm projects={projects} /> : null}
          </div>
        </div>
      ) : null}

      <section className="rounded-[28px] border border-[#cfe1d8] bg-white/80 p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Production pipeline</h2>
            <p className="mt-1 text-sm text-slate-600">
              Editors submit completed cuts for internal review. Owners and admins approve or request changes before delivery.
            </p>
          </div>
          <span className="rounded-full border border-[#cfe1d8] bg-[#f1faf7] px-3 py-1.5 text-xs font-medium text-[#0e5d53]">
            {deliverables.length} deliverables
          </span>
        </div>

        {deliverables.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#cfe1d8] bg-[#f7faf8] p-8 text-center text-sm text-slate-600">
            No video deliverables yet.
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {deliverables.map((deliverable) => (
              <DeliverableCard
                key={deliverable.id}
                deliverable={deliverable}
                members={members}
                organizationId={organizationId}
                canManage={canManage}
                currentUserId={currentUserId}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  alert = false,
}: {
  label: string;
  value: string;
  alert?: boolean;
}) {
  return (
    <div className={`rounded-2xl border p-4 ${alert ? "border-red-200 bg-red-50" : "border-[#dfeae4] bg-white"}`}>
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${alert ? "text-red-700" : "text-slate-900"}`}>{value}</p>
    </div>
  );
}

function DeliverableCard({
  deliverable,
  members,
  organizationId,
  canManage,
  currentUserId,
}: {
  deliverable: VideoDeliverable;
  members: Option[];
  organizationId: string;
  canManage: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [driveFileId, setDriveFileId] = useState("");
  const [frameIoFileId, setFrameIoFileId] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [driveFileName, setDriveFileName] = useState("");
  const [reviewFeedback, setReviewFeedback] = useState("");
  const latestRevision = deliverable.revisions[deliverable.revisions.length - 1];
  const assignee = members.find((member) => member.id === deliverable.editorUserId);
  const isAssignedEditor = deliverable.editorUserId === currentUserId;
  const availableTransitions = getAvailableProductionTransitions(
    deliverable.productionStage,
    canManage,
    isAssignedEditor,
  );
  const stageLabel =
    productionStages.find((stage) => stage.value === deliverable.productionStage)?.label ??
    deliverable.productionStage;

  async function updateStage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const selectedStage = productionStages.find(
      (stage) => stage.value === String(formData.get("stage")),
    );
    if (!selectedStage || !availableTransitions.includes(selectedStage.value)) {
      setError("Choose a valid production stage.");
      return;
    }
    setError("");
    setPending(true);
    try {
      await updateProductionStage(
        deliverable.id,
        selectedStage.value,
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update stage.");
    } finally {
      setPending(false);
    }
  }

  async function addRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    setPending(true);
    try {
      await addProductionRevision(deliverable.id, {
        mediaUrl: mediaUrl.trim() || null,
        driveFileId: driveFileId.trim() || null,
        frameIoFileId: frameIoFileId.trim() || null,
        notes: String(formData.get("notes") ?? "").trim(),
      });
      form.reset();
      setDriveFileId("");
      setFrameIoFileId("");
      setMediaUrl("");
      setDriveFileName("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add revision.");
    } finally {
      setPending(false);
    }
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const timecode = String(formData.get("timecodeSeconds") ?? "");
    setError("");
    setPending(true);
    try {
      await addProductionComment(deliverable.id, {
        revisionId: latestRevision?.id ?? null,
        body: String(formData.get("body") ?? "").trim(),
        timecodeSeconds: timecode ? Number(timecode) : null,
      });
      form.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add comment.");
    } finally {
      setPending(false);
    }
  }

  async function reviewInternally(decision: "approved" | "changes-requested") {
    if (decision === "changes-requested" && !reviewFeedback.trim()) {
      setError("Add feedback when requesting changes.");
      return;
    }

    setError("");
    setPending(true);
    try {
      await reviewProductionInternally(
        deliverable.id,
        decision,
        reviewFeedback.trim(),
      );
      setReviewFeedback("");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to submit the internal review.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="min-w-0 rounded-2xl border border-[#dfeae4] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#0e5d53]">
            {deliverable.projectName}
          </p>
          <h3 className="mt-1 break-words text-lg font-semibold text-slate-900">{deliverable.title}</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{deliverable.description || "No brief provided."}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#f1faf7] px-3 py-1 text-xs font-medium capitalize text-[#0e5d53]">
          {stageLabel}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>Editor: {assignee?.name ?? "Unassigned"}</span>
        <span>Due: {deliverable.dueDate ?? "No deadline"}</span>
        <span>{deliverable.revisions.length} revision{deliverable.revisions.length === 1 ? "" : "s"}</span>
      </div>

      {deliverable.revisions.length > 0 ? (
        <section className="mt-4 rounded-xl border border-[#e8f0ec] bg-[#f7faf8] p-3">
          <h4 className="font-semibold text-slate-800">Revision history</h4>
          <div className="mt-3 max-h-56 space-y-3 overflow-y-auto pr-1">
            {deliverable.revisions.map((revision) => {
              const submitter = members.find((member) => member.id === revision.submittedBy);
              return (
                <article key={revision.id} className="rounded-xl bg-white p-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-medium text-slate-800">
                      Revision {revision.revisionNumber}
                      {revision.decision
                        ? ` · ${revision.decision.replaceAll("-", " ")}`
                        : ""}
                    </p>
                    <span className="text-xs text-slate-500">
                      {submitter?.name ?? "Team member"} · {revision.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  {revision.notes ? (
                    <p className="mt-2 whitespace-pre-wrap text-slate-600">{revision.notes}</p>
                  ) : null}
                  {revision.mediaUrl ? (
                    <a
                      href={revision.mediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex break-all text-[#0e5d53] underline"
                    >
                      Open revision media
                    </a>
                  ) : null}
                  {revision.feedback ? (
                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[#f7faf8] p-2 text-slate-600">
                      Previous review feedback: {revision.feedback}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No revisions submitted yet.</p>
      )}

      {availableTransitions.length > 0 ? (
        <form onSubmit={updateStage} className="mt-4 flex flex-wrap gap-2">
          <select
            name="stage"
            defaultValue={availableTransitions[0]}
            aria-label={`Next stage for ${deliverable.title}`}
            className="min-w-0 flex-1 rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm"
          >
            {availableTransitions.map((stageValue) => {
              const stage = productionStages.find((item) => item.value === stageValue);
              return stage ? (
                <option key={stage.value} value={stage.value}>{stage.label}</option>
              ) : null;
            })}
          </select>
          <button type="submit" disabled={pending} className="rounded-xl border border-[#cfe1d8] px-3 py-2 text-sm font-medium text-[#0e5d53] disabled:opacity-50">
            {availableTransitions[0] === "internal-review"
              ? "Submit for internal review"
              : availableTransitions[0] === "delivered"
                ? "Mark delivered"
                : "Move to editing"}
          </button>
        </form>
      ) : null}

      {canManage && deliverable.productionStage === "internal-review" ? (
        <section className="mt-4 rounded-xl border border-[#b8d7cd] bg-[#f1faf7] p-4">
          <h4 className="font-semibold text-slate-900">Internal review decision</h4>
          <label className="mt-3 block space-y-2 text-sm font-medium text-slate-700">
            Feedback for the editor
            <textarea
              value={reviewFeedback}
              onChange={(event) => setReviewFeedback(event.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Explain what needs changing before requesting revisions."
              className="w-full rounded-xl border border-[#cfe1d8] bg-white px-3 py-2 font-normal"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => void reviewInternally("approved")}
              className="rounded-full bg-[#0e5d53] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Approve video
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void reviewInternally("changes-requested")}
              className="rounded-full border border-[#b8d7cd] bg-white px-4 py-2 text-sm font-semibold text-[#0e5d53] disabled:opacity-50"
            >
              Request changes
            </button>
          </div>
        </section>
      ) : null}

      {(deliverable.productionStage === "editing" ||
        deliverable.productionStage === "revisions") &&
      (canManage || isAssignedEditor) ? (
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-[#0e5d53]">Add a revision</summary>
        <form onSubmit={addRevision} className="mt-3 space-y-3">
          <input name="mediaUrl" type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="HTTPS review link (optional)" className="w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <input name="driveFileId" value={driveFileId} onChange={(event) => setDriveFileId(event.target.value)} placeholder="Google Drive file ID" className="min-w-0 w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
              <GoogleDrivePickerButton
                organizationId={organizationId}
                onSelect={(file) => {
                  setDriveFileId(file.id);
                  setMediaUrl(file.url);
                  setDriveFileName(file.name);
                }}
              />
            </div>
            <div className="space-y-2">
              <input name="frameIoFileId" value={frameIoFileId} onChange={(event) => setFrameIoFileId(event.target.value)} placeholder="Frame.io file ID" className="min-w-0 w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
            </div>
          </div>
          <FrameIoPickerButton
            organizationId={organizationId}
            onSelect={(file) => {
              setFrameIoFileId(file.id);
              setMediaUrl(file.url);
              setDriveFileName(file.name);
            }}
          />
          {driveFileName ? <p className="break-all text-xs text-slate-500">Selected media: {driveFileName}</p> : null}
          <textarea name="notes" rows={2} placeholder="Revision notes" className="w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
          <button type="submit" disabled={pending} className="rounded-xl bg-[#0e5d53] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Save revision
          </button>
        </form>
      </details>
      ) : null}

      <section className="mt-4 rounded-xl border border-[#e8f0ec] p-3">
        <h4 className="font-semibold text-slate-900">
          Internal discussion ({deliverable.comments.length})
        </h4>
        <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
          {deliverable.comments.map((comment) => (
            <div key={comment.id} className="rounded-xl bg-[#f7faf8] p-3 text-sm">
              <p className="whitespace-pre-wrap text-slate-700">{comment.body}</p>
              <p className="mt-1 text-xs text-slate-500">
                {members.find((member) => member.id === comment.authorUserId)?.name ?? "Team member"}
                {" · "}{comment.createdAt.slice(0, 16).replace("T", " ")} UTC
                {comment.timecodeSeconds !== null ? ` · ${Math.floor(comment.timecodeSeconds / 60)}:${String(comment.timecodeSeconds % 60).padStart(2, "0")}` : ""}
              </p>
            </div>
          ))}
          {deliverable.comments.length === 0 ? (
            <p className="text-sm text-slate-500">No discussion yet.</p>
          ) : null}
        </div>
        {(canManage || isAssignedEditor) ? (
          <form onSubmit={addComment} className="mt-3 space-y-2">
            <textarea name="body" required maxLength={4000} rows={2} placeholder="Add a note for the team" className="w-full rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
            <div className="flex flex-wrap gap-2">
              <input name="timecodeSeconds" type="number" min="0" placeholder="Time (seconds)" className="w-36 rounded-xl border border-[#cfe1d8] bg-[#f7faf8] px-3 py-2 text-sm" />
              <button type="submit" disabled={pending} className="rounded-xl border border-[#cfe1d8] px-3 py-2 text-sm font-medium text-[#0e5d53] disabled:opacity-50">Comment</button>
            </div>
          </form>
        ) : null}
      </section>

      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
    </article>
  );
}
