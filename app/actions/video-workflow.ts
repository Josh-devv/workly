"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { getCurrentMembership } from "@/app/lib/supabase/organization";
import { getClientById } from "@/app/lib/api/client";
import { getProjectById } from "@/app/lib/api/projects";
import {
  acceptClientInvitation as acceptClientInvitationRequest,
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
  reviewVideoInternally as reviewVideoInternallyRequest,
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
  },
) {
  await getSignedInUser();
  return addVideoCommentRequest(deliverableId, {
    ...input,
    visibility: "internal",
  });
}

export async function reviewProductionInternally(
  deliverableId: string,
  decision: "approved" | "changes-requested",
  feedback: string,
) {
  await getOrganizationManager();
  if (decision === "changes-requested" && !feedback.trim()) {
    throw new Error("Add feedback when requesting changes.");
  }
  return reviewVideoInternallyRequest(deliverableId, decision, feedback.trim());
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
