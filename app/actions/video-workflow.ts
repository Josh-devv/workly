"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership } from "@/app/lib/supabase/organization";
import { getClientById } from "@/app/lib/api/client";
import { getProjectById } from "@/app/lib/api/projects";
import {
  acceptClientInvitation as acceptClientInvitationRequest,
  addClientComment as addClientCommentRequest,
  addVideoComment as addVideoCommentRequest,
  addVideoRevision as addVideoRevisionRequest,
  beginMediaProviderConnect as beginMediaProviderConnectRequest,
  createClientPortalProjectUpdate as createClientPortalProjectUpdateRequest,
  createClientInvitation as createClientInvitationRequest,
  createVideoDeliverable as createVideoDeliverableRequest,
  disconnectMediaProvider as disconnectMediaProviderRequest,
  getFrameIoChildren as getFrameIoChildrenRequest,
  getFrameIoProjects as getFrameIoProjectsRequest,
  getGooglePickerSession as getGooglePickerSessionRequest,
  getMediaProviderConnections as getMediaProviderConnectionsRequest,
  submitClientReview as submitClientReviewRequest,
  updateVideoStage as updateVideoStageRequest,
  type AddVideoRevisionInput,
  type CreateClientPortalProjectUpdate,
  type VideoProductionStage,
} from "@/app/lib/api/video-workflow";

async function getSignedInUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Please sign in again.");
  }

  return user;
}

async function getOrganizationManager() {
  const user = await getSignedInUser();
  const membership = await getCurrentMembership(user.id);
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    throw new Error("Only workspace owners and admins can manage production.");
  }
  return { user, membership };
}

export async function createVideoDeliverable(input: {
  projectId: string;
  title: string;
  description: string;
  editorUserId: string;
  dueDate: string;
}) {
  const { membership } = await getOrganizationManager();
  const project = await getProjectById(input.projectId);
  if (project.organization_id !== membership.id) {
    throw new Error("Selected project not found.");
  }

  return createVideoDeliverableRequest({
    projectId: input.projectId,
    title: input.title.trim(),
    description: input.description.trim(),
    editorUserId: input.editorUserId || null,
    dueDate: input.dueDate || null,
  });
}

export async function updateProductionStage(
  deliverableId: string,
  stage: VideoProductionStage,
) {
  await getSignedInUser();
  return updateVideoStageRequest(deliverableId, stage);
}

export async function addProductionRevision(
  deliverableId: string,
  input: AddVideoRevisionInput,
) {
  await getSignedInUser();
  return addVideoRevisionRequest(deliverableId, input);
}

export async function addProductionComment(
  deliverableId: string,
  input: {
    revisionId: string | null;
    body: string;
    timecodeSeconds: number | null;
    visibility: "internal" | "client";
  },
) {
  await getSignedInUser();
  return addVideoCommentRequest(deliverableId, input);
}

export async function inviteClientToPortal(input: {
  clientId: string;
  email: string;
}) {
  const { membership } = await getOrganizationManager();
  const client = await getClientById(input.clientId);
  if (client.organization_id !== membership.id) {
    throw new Error("Selected client not found.");
  }
  return createClientInvitationRequest(input.clientId, input.email.trim());
}

export async function publishClientProjectUpdate(
  projectId: string,
  input: CreateClientPortalProjectUpdate,
) {
  const { membership } = await getOrganizationManager();
  const project = await getProjectById(projectId);
  if (project.organization_id !== membership.id) {
    throw new Error("Selected project not found.");
  }

  return createClientPortalProjectUpdateRequest(projectId, {
    title: input.title.trim(),
    body: input.body.trim(),
  });
}

export async function acceptClientInvitation(token: string) {
  await getSignedInUser();
  await acceptClientInvitationRequest(token);
  redirect("/portal");
}

export async function submitPortalReview(formData: FormData) {
  await getSignedInUser();
  const id = String(formData.get("deliverableId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const feedback = String(formData.get("feedback") ?? "");

  if (!id || (decision !== "approved" && decision !== "changes-requested")) {
    throw new Error("Invalid review request.");
  }

  await submitClientReviewRequest(id, decision, feedback);
  redirect("/portal");
}

export async function addPortalComment(formData: FormData) {
  await getSignedInUser();
  const id = String(formData.get("deliverableId") ?? "");
  const revisionId = String(formData.get("revisionId") ?? "") || null;
  const body = String(formData.get("body") ?? "");
  const timecode = String(formData.get("timecodeSeconds") ?? "");
  const timecodeSeconds = timecode ? Number(timecode) : null;

  if (
    !id ||
    !body.trim() ||
    (timecodeSeconds !== null &&
      (!Number.isInteger(timecodeSeconds) || timecodeSeconds < 0))
  ) {
    throw new Error("Enter a comment and a valid timecode.");
  }

  await addClientCommentRequest(id, {
    revisionId,
    body: body.trim(),
    timecodeSeconds,
  });
  redirect("/portal");
}

export async function addTeamComment(formData: FormData) {
  await getSignedInUser();
  const id = String(formData.get("deliverableId") ?? "");
  const revisionId = String(formData.get("revisionId") ?? "") || null;
  const body = String(formData.get("body") ?? "");
  const visibility =
    formData.get("visibility") === "client" ? "client" : "internal";
  const timecode = String(formData.get("timecodeSeconds") ?? "");
  const timecodeSeconds = timecode ? Number(timecode) : null;

  if (
    !id ||
    !body.trim() ||
    (timecodeSeconds !== null &&
      (!Number.isInteger(timecodeSeconds) || timecodeSeconds < 0))
  ) {
    throw new Error("Enter a comment and a valid timecode.");
  }

  await addVideoCommentRequest(id, {
    revisionId,
    body: body.trim(),
    timecodeSeconds,
    visibility,
  });
  redirect("/dashboard/production");
}

export async function getMediaProviderConnections(organizationId: string) {
  const { membership } = await getOrganizationManager();
  if (membership.id !== organizationId) {
    throw new Error("Workspace not found.");
  }
  return getMediaProviderConnectionsRequest(organizationId);
}

export async function beginMediaProviderConnect(
  provider: "google-drive" | "frame-io",
  organizationId: string,
) {
  const { membership } = await getOrganizationManager();
  if (membership.id !== organizationId) {
    throw new Error("Workspace not found.");
  }
  return beginMediaProviderConnectRequest(provider, organizationId);
}

export async function disconnectMediaProvider(
  provider: "google-drive" | "frame-io",
  organizationId: string,
) {
  const { membership } = await getOrganizationManager();
  if (membership.id !== organizationId) {
    throw new Error("Workspace not found.");
  }
  return disconnectMediaProviderRequest(provider, organizationId);
}

export async function getGooglePickerSession(organizationId: string) {
  const user = await getSignedInUser();
  const membership = await getCurrentMembership(user.id);
  if (!membership || membership.id !== organizationId) {
    throw new Error("Workspace not found.");
  }
  return getGooglePickerSessionRequest(organizationId);
}

export async function getFrameIoProjects(organizationId: string) {
  const user = await getSignedInUser();
  const membership = await getCurrentMembership(user.id);
  if (!membership || membership.id !== organizationId) {
    throw new Error("Workspace not found.");
  }
  return getFrameIoProjectsRequest(organizationId);
}

export async function getFrameIoChildren(
  organizationId: string,
  folderId: string,
) {
  const user = await getSignedInUser();
  const membership = await getCurrentMembership(user.id);
  if (!membership || membership.id !== organizationId) {
    throw new Error("Workspace not found.");
  }
  return getFrameIoChildrenRequest(organizationId, folderId);
}
