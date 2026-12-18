import "server-only";

import {
  apiRequest,
  publicApiRequest,
} from "@/app/lib/api/server";

export type VideoProductionStage =
  | "brief"
  | "editing"
  | "internal-review"
  | "client-review"
  | "revisions"
  | "approved"
  | "delivered";

export type VideoRevision = {
  id: string;
  revisionNumber: number;
  mediaUrl: string | null;
  driveFileId: string | null;
  frameIoFileId: string | null;
  clientVisible: boolean;
  notes: string;
  submittedBy: string;
  decision: string | null;
  feedback: string | null;
  createdAt: string;
};

export type VideoComment = {
  id: string;
  deliverableId: string;
  revisionId: string | null;
  authorUserId: string;
  body: string;
  timecodeSeconds: number | null;
  visibility: "internal" | "client";
  createdAt: string;
};

export type VideoDeliverable = {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  description: string;
  productionStage: VideoProductionStage;
  editorUserId: string | null;
  dueDate: string | null;
  clientVisible: boolean;
  approvalStatus: string;
  revisions: VideoRevision[];
  comments: VideoComment[];
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
};

export type ClientPortalDeliverable = {
  id: string;
  projectName: string;
  title: string;
  description: string;
  productionStage: VideoProductionStage;
  dueDate: string | null;
  approvalStatus: string;
  revisions: VideoRevision[];
  comments: VideoComment[];
};

export type ClientPortalProjectUpdate = {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  body: string;
  createdAt: string;
};

export type CreateClientPortalProjectUpdate = {
  title: string;
  body: string;
};

export type ClientInvitationLookup = {
  clientName: string;
  organizationName: string;
  email: string;
  expiresAt: string;
};

export type ClientInvitation = {
  id: string;
  clientId: string;
  clientName: string;
  email: string;
  token: string;
  expiresAt: string;
};

export type MediaProviderConnection = {
  provider: "google-drive" | "frame-io";
  accountName: string;
  email: string | null;
  connectedAt: string;
};

export type GooglePickerSession = {
  accessToken: string;
  developerKey: string;
  projectNumber: string;
};

export type FrameIoProject = {
  id: string;
  name: string;
  rootFolderId: string;
};

export type FrameIoChild = {
  id: string;
  name: string;
  type: string;
  viewUrl: string | null;
  mediaType: string | null;
  parentId: string | null;
};

export type CreateVideoDeliverableInput = {
  projectId: string;
  title: string;
  description: string;
  editorUserId: string | null;
  dueDate: string | null;
};

export type AddVideoRevisionInput = {
  mediaUrl: string | null;
  driveFileId: string | null;
  frameIoFileId: string | null;
  notes: string;
  submitForClientReview: boolean;
};

export async function getVideoDeliverables(
  projectId?: string,
): Promise<VideoDeliverable[]> {
  const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
  return apiRequest<VideoDeliverable[]>(`/api/video-deliverables${query}`);
}

export async function createVideoDeliverable(
  input: CreateVideoDeliverableInput,
): Promise<VideoDeliverable> {
  return apiRequest<VideoDeliverable>("/api/video-deliverables", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function updateVideoDeliverable(
  id: string,
  input: {
    title: string;
    description: string;
    editorUserId: string | null;
    dueDate: string | null;
    clientVisible: boolean;
  },
): Promise<VideoDeliverable> {
  return apiRequest<VideoDeliverable>(
    `/api/video-deliverables/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export async function updateVideoStage(
  id: string,
  stage: VideoProductionStage,
): Promise<VideoDeliverable> {
  return apiRequest<VideoDeliverable>(
    `/api/video-deliverables/${encodeURIComponent(id)}/stage`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    },
  );
}

export async function addVideoRevision(
  id: string,
  input: AddVideoRevisionInput,
): Promise<VideoDeliverable> {
  return apiRequest<VideoDeliverable>(
    `/api/video-deliverables/${encodeURIComponent(id)}/revisions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export async function addVideoComment(
  id: string,
  input: {
    revisionId: string | null;
    body: string;
    timecodeSeconds: number | null;
    visibility: "internal" | "client";
  },
): Promise<VideoComment> {
  return apiRequest<VideoComment>(
    `/api/video-deliverables/${encodeURIComponent(id)}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export async function createClientInvitation(
  clientId: string,
  email: string,
): Promise<ClientInvitation> {
  return apiRequest<ClientInvitation>("/api/client-portal/invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, email }),
  });
}

export async function getClientInvitation(
  token: string,
): Promise<ClientInvitationLookup> {
  return publicApiRequest<ClientInvitationLookup>(
    `/api/client-portal/invitations/${encodeURIComponent(token)}`,
  );
}

export async function acceptClientInvitation(token: string): Promise<void> {
  await apiRequest<void>(
    `/api/client-portal/invitations/${encodeURIComponent(token)}/accept`,
    { method: "POST" },
  );
}

export async function getClientPortalDeliverables(): Promise<
  ClientPortalDeliverable[]
> {
  return apiRequest<ClientPortalDeliverable[]>("/api/client-portal/deliverables");
}

export async function getClientPortalAccess(): Promise<boolean> {
  const response = await apiRequest<{ hasAccess: boolean }>(
    "/api/client-portal/access",
  );
  if (typeof response.hasAccess !== "boolean") {
    throw new Error("The client portal access service returned invalid data.");
  }
  return response.hasAccess;
}

export async function getClientPortalProjectUpdates(): Promise<
  ClientPortalProjectUpdate[]
> {
  return apiRequest<ClientPortalProjectUpdate[]>("/api/client-portal/updates");
}

export async function createClientPortalProjectUpdate(
  projectId: string,
  input: CreateClientPortalProjectUpdate,
): Promise<ClientPortalProjectUpdate> {
  return apiRequest<ClientPortalProjectUpdate>(
    `/api/client-portal/projects/${encodeURIComponent(projectId)}/updates`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export async function submitClientReview(
  id: string,
  decision: "approved" | "changes-requested",
  feedback: string,
): Promise<VideoRevision> {
  return apiRequest<VideoRevision>(
    `/api/client-portal/deliverables/${encodeURIComponent(id)}/reviews`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, feedback }),
    },
  );
}

export async function addClientComment(
  id: string,
  input: {
    revisionId: string | null;
    body: string;
    timecodeSeconds: number | null;
  },
): Promise<VideoComment> {
  return apiRequest<VideoComment>(
    `/api/client-portal/deliverables/${encodeURIComponent(id)}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export async function getMediaProviderConnections(
  organizationId: string,
): Promise<MediaProviderConnection[]> {
  return apiRequest<MediaProviderConnection[]>(
    `/api/provider-connections?organizationId=${encodeURIComponent(organizationId)}`,
  );
}

export async function beginMediaProviderConnect(
  provider: "google-drive" | "frame-io",
  organizationId: string,
): Promise<{ url: string }> {
  return apiRequest<{ url: string }>(
    `/api/provider-connections/${provider}/connect`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId }),
    },
  );
}

export async function disconnectMediaProvider(
  provider: "google-drive" | "frame-io",
  organizationId: string,
): Promise<void> {
  await apiRequest<void>(
    `/api/provider-connections/${provider}?organizationId=${encodeURIComponent(organizationId)}`,
    { method: "DELETE" },
  );
}

export async function getGooglePickerSession(
  organizationId: string,
): Promise<GooglePickerSession> {
  return apiRequest<GooglePickerSession>(
    `/api/provider-connections/google-drive/picker-session?organizationId=${encodeURIComponent(organizationId)}`,
  );
}

export async function getFrameIoProjects(
  organizationId: string,
): Promise<FrameIoProject[]> {
  return apiRequest<FrameIoProject[]>(
    `/api/provider-connections/frame-io/projects?organizationId=${encodeURIComponent(organizationId)}`,
  );
}

export async function getFrameIoChildren(
  organizationId: string,
  folderId: string,
): Promise<FrameIoChild[]> {
  return apiRequest<FrameIoChild[]>(
    `/api/provider-connections/frame-io/folders/${encodeURIComponent(folderId)}/children?organizationId=${encodeURIComponent(organizationId)}`,
  );
}
