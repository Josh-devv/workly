type ReviewQueueItem = {
  id: string;
  productionStage: string;
  updatedAt: string;
};

const stagePriority: Record<string, number> = {
  "internal-review": 0,
  revisions: 1,
  editing: 2,
  approved: 3,
  brief: 4,
  delivered: 5,
};

export function getReviewDeliverableHref(deliverableId: string) {
  return `/dashboard/reviews?deliverableId=${encodeURIComponent(deliverableId)}`;
}

export function isReviewPending(stage: string) {
  return stage === "internal-review";
}

export function sortDeliverablesForReviewQueue<T extends ReviewQueueItem>(items: T[]) {
  return [...items].sort((a, b) => {
    const priorityDiff = (stagePriority[a.productionStage] ?? 99) - (stagePriority[b.productionStage] ?? 99);
    if (priorityDiff !== 0) return priorityDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}
