import { test } from "node:test";
import assert from "node:assert/strict";
import { requiresLandscape } from "../shared/arkpedia/viewport.js";

test("only a viewport wider than it is tall admits a battle", () => {
  for (const [width, height] of [[390, 844], [820, 1180], [1000, 1200]]) {
    assert.equal(requiresLandscape({ width, height }), true);
    assert.equal(requiresLandscape({ width: height, height: width }), false);
  }
  assert.equal(requiresLandscape({ width: 820, height: 820 }), true);
});
