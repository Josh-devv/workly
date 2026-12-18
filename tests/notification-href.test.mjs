import assert from "node:assert/strict";
import test from "node:test";

import { getNotificationHref } from "../app/lib/notifications/href.ts";

test("video deliverable notifications deep-link to the reviews page", () => {
  assert.equal(
    getNotificationHref({ resourceType: "video-deliverable", resourceId: "deliverable-9" }),
    "/dashboard/reviews?deliverableId=deliverable-9",
  );
});

test("task notifications still link to tasks", () => {
  assert.equal(getNotificationHref({ resourceType: "task", resourceId: "task-1" }), "/dashboard/tasks");
});

test("unknown notifications fall back to dashboard", () => {
  assert.equal(getNotificationHref({ resourceType: "other", resourceId: null }), "/dashboard");
});
