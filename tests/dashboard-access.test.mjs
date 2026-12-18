import assert from "node:assert/strict";
import test from "node:test";
import { canViewPrivateFinancials } from "../app/lib/auth/dashboard-access.ts";

test("only workspace owners and admins can see private financial data", () => {
  assert.equal(canViewPrivateFinancials("owner"), true);
  assert.equal(canViewPrivateFinancials("admin"), true);
  assert.equal(canViewPrivateFinancials("member"), false);
  assert.equal(canViewPrivateFinancials("client"), false);
});
