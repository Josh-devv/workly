import assert from "node:assert/strict";
import test from "node:test";

import {
  getReviewDeliverableHref,
  isReviewPending,
  sortDeliverablesForReviewQueue,
} from "../app/lib/production/review-queue.ts";

test("review href deep-links to the reviews page deliverable", () => {
  assert.equal(getReviewDeliverableHref("deliv-123"), "/dashboard/reviews?deliverableId=deliv-123");
});

test("internal review items are pending review", () => {
  assert.equal(isReviewPending("internal-review"), true);
  assert.equal(isReviewPending("editing"), false);
  assert.equal(isReviewPending("approved"), false);
});

test("review queue sorts internal review first, then recent updates", () => {
  const sorted = sortDeliverablesForReviewQueue([
    { id: "a", productionStage: "editing", updatedAt: "2026-01-03T00:00:00Z" },
    { id: "b", productionStage: "internal-review", updatedAt: "2026-01-01T00:00:00Z" },
    { id: "c", productionStage: "delivered", updatedAt: "2026-01-05T00:00:00Z" },
    { id: "d", productionStage: "internal-review", updatedAt: "2026-01-04T00:00:00Z" },
  ]);

  assert.deepEqual(sorted.map((item) => item.id), ["d", "b", "a", "c"]);
});
