import test from "node:test";
import assert from "node:assert/strict";
import { simulateCampaign } from "../tools/balance-simulator.mjs";

test("balance campaigns are reproducible and use all seven engine nights", () => {
  const first = simulateCampaign("Smart", "hard", 37);
  const second = simulateCampaign("Smart", "hard", 37);
  assert.deepEqual(second, first);
  assert.equal(first.cashByNight.length, 7);
  assert.equal(typeof first.won, "boolean");
  assert.ok(Number.isFinite(first.cash));
  assert.ok(Number.isFinite(first.debt));
  assert.ok(Number.isFinite(first.reputation));
});
