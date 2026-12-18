import type { VideoProductionStage } from "@/app/lib/api/video-workflow";

export const productionStages: {
  value: VideoProductionStage;
  label: string;
}[] = [
  { value: "brief", label: "Brief" },
  { value: "editing", label: "Editing" },
  { value: "internal-review", label: "Internal review" },
  { value: "revisions", label: "Revisions" },
  { value: "approved", label: "Approved" },
  { value: "delivered", label: "Delivered" },
];

export function getAvailableProductionTransitions(
  currentStage: VideoProductionStage,
  canManage: boolean,
  isAssignedEditor: boolean,
): VideoProductionStage[] {
  if (!canManage && !isAssignedEditor) return [];

  switch (currentStage) {
    case "brief":
      return ["editing"];
    case "editing":
      return ["internal-review"];
    case "revisions":
      return ["editing"];
    case "approved":
      return canManage ? ["delivered"] : [];
    case "internal-review":
    case "delivered":
      return [];
  }
}
