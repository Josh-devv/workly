import assert from "node:assert/strict";
import test from "node:test";

import { getAvailableProductionTransitions } from "../app/lib/production/stage-transitions.ts";

test("editing can only be submitted to internal review, not approved directly", () => {
  assert.deepEqual(
    getAvailableProductionTransitions("editing", true, false),
    ["internal-review"],
  );
});

test("only managers can move an approved deliverable to delivered", () => {
  assert.deepEqual(
    getAvailableProductionTransitions("approved", false, true),
    [],
  );
  assert.deepEqual(
    getAvailableProductionTransitions("approved", true, false),
    ["delivered"],
  );
});

test("revisions return to editing for the assigned editor", () => {
  assert.deepEqual(
    getAvailableProductionTransitions("revisions", false, true),
    ["editing"],
  );
});
