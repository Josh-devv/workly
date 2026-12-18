import assert from "node:assert/strict";
import test from "node:test";

import { paginateItems } from "../app/lib/pagination.ts";

test("paginateItems returns the requested page slice", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  assert.deepEqual(paginateItems(items, 2, 10), { items: [11], page: 2, pageCount: 2, total: 11 });
});

test("paginateItems clamps out-of-range pages", () => {
  const items = ["a", "b", "c"];
  assert.deepEqual(paginateItems(items, 99, 2).page, 2);
  assert.deepEqual(paginateItems(items, 0, 2).page, 1);
});
