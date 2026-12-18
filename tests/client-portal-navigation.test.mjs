import assert from "node:assert/strict";
import test from "node:test";
import { getWorkspaceLessLandingPath } from "../app/lib/auth/portal-navigation.ts";

test("accepted client portal users without a workspace land in the portal", () => {
  assert.equal(getWorkspaceLessLandingPath(true), "/portal");
});

test("users without a workspace or client portal access land in setup", () => {
  assert.equal(getWorkspaceLessLandingPath(false), "/dashboard/setup");
});
