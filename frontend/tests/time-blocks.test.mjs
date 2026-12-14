import test from "node:test";
import assert from "node:assert/strict";
import { availableStarts, formatMinute, normalizeBlocks } from "../app/time-blocks.ts";

test("quick presets, edits and overlapping drags merge without double counting", () => {
  const afternoon = { start: 840, end: 1080 };
  const input = [afternoon, { start: 540, end: 720 }, { start: 690, end: 750 }];
  const result = normalizeBlocks(input, 0, 1440);
  assert.deepEqual(result, [{ start: 540, end: 750 }, afternoon]);
  assert.deepEqual(normalizeBlocks([...result, { start: 750, end: 840 }], 0, 1440),
    [{ start: 540, end: 1080 }]);
  assert.equal(input[1].end, 720);
});

test("time selection respects half-hour boundaries and 24:00", () => {
  assert.deepEqual(normalizeBlocks([
    { start: -30, end: 28 }, { start: 1409, end: 1470 }, { start: 540, end: 540 },
  ], 0, 1440), [{ start: 0, end: 30 }, { start: 1410, end: 1440 }]);
  assert.equal(formatMinute(1440), "24:00");
  assert.equal(formatMinute(30), "00:30");
});

test("keyboard options skip selected slots and keep gaps selectable", () => {
  assert.deepEqual(availableStarts([{ start: 570, end: 630 }], 540, 690), [540, 630, 660]);
  assert.deepEqual(availableStarts([{ start: 0, end: 1440 }], 0, 1440), []);
});
