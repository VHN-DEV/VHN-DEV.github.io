import { test } from "node:test";
import assert from "node:assert/strict";
import data from "../data/arkpedia-mvp.json" with { type: "json" };
import lateStage from "../data/arkpedia-stage-0-10.json" with { type: "json" };
import table from "../data/arkpedia-stage-art.json" with { type: "json" };
import { stageTileView } from "../shared/arkpedia/stage-tile-view.js";
import pack from "./fixtures/arkpedia-standard-gates.json" with { type: "json" };
import { gateArtFor, gateTiles, validateGatePack } from "../shared/arkpedia/gates.js";

test("entry/defence boxes use tile identities and the original stage surface height", () => {
  assert.deepEqual(gateTiles(data.stage.geometry, (r,c) => r/10+c/100), [
    { row:2,col:8,kind:"start",height:0.28 },
    { row:3,col:0,kind:"end",height:0.3 },
  ]);
  // Tile legend order is not a marker identity contract.
  const geometry = { tileLegend:[{key:"tile_end"},{key:"tile_start"}],tileGrid:[[1,0]] };
  assert.deepEqual(gateTiles(geometry, () => 1.5).map(t => [t.kind,t.height]), [["start",1.5],["end",1.5]]);
});

test("original box pack requires all five distinct parts, the correct blend modes and bounded geometry", () => {
  validateGatePack(pack);
  for (const mutate of [
    p => p.parts.pop(),
    p => p.parts[0].key = p.parts[1].key,
    p => p.parts.at(-1).blend = "additive",
    p => p.parts[0].attributes.position.byteOffset = p.buffer.bytes,
    p => p.parts[0].attributes.uv.count++,
  ]) {
    const bad = structuredClone(pack); mutate(bad);
    assert.throws(() => validateGatePack(bad), /gate/i);
  }
});

test("0-10 shows its two ground entries, air entry and defence gate on simplified terrain", async () => {
  assert.equal(lateStage.art, null);
  const descriptor = await gateArtFor(lateStage, async url => {
    assert.equal(url, "/data/arkpedia-stage-art.json");
    return Response.json(table);
  });
  assert.deepEqual(descriptor, { repository: table.repository, commit: table.commit, pack: table.gates });
  assert.deepEqual(await gateArtFor(data.stage, () => assert.fail("stage already has pinned gates")), data.stage.gates);
  const view = tile => stageTileView(lateStage.geometry.tileLegend[tile]);
  const at = (r, c) => view(lateStage.geometry.tileGrid[r][c]);
  assert.equal(at(6, 1).label, "Air entry");
  assert.deepEqual(gateTiles(lateStage.geometry, (r, c) => at(r, c).height), [
    { row: 1, col: 2, kind: "start", height: 0 },
    { row: 4, col: 1, kind: "start", height: 0 },
    { row: 4, col: 11, kind: "end", height: 0 },
    { row: 6, col: 1, kind: "start", height: .38 },
  ]);
});
