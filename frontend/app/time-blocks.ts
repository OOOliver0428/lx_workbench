import type { TimeBlock } from "./types";

export const SLOT_MINUTES = 30;

export function clampMinute(value: number, rangeStart: number, rangeEnd: number) {
  return Math.min(rangeEnd, Math.max(rangeStart, value));
}

export function snap(minute: number) {
  return Math.round(minute / SLOT_MINUTES) * SLOT_MINUTES;
}

export function formatMinute(minute: number) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function normalizeBlocks(blocks: TimeBlock[], rangeStart: number, rangeEnd: number) {
  const sorted = blocks
    .map((block) => ({
      start: clampMinute(snap(block.start), rangeStart, rangeEnd),
      end: clampMinute(snap(block.end), rangeStart, rangeEnd),
    }))
    .filter((block) => block.end - block.start >= SLOT_MINUTES)
    .sort((a, b) => a.start - b.start);
  const merged: TimeBlock[] = [];
  for (const block of sorted) {
    const last = merged[merged.length - 1];
    if (last && block.start <= last.end) {
      last.end = Math.max(last.end, block.end);
    } else {
      merged.push({ ...block });
    }
  }
  return merged;
}

export function availableStarts(blocks: TimeBlock[], start: number, end: number) {
  const slots = [];
  for (let minute = start; minute + SLOT_MINUTES <= end; minute += SLOT_MINUTES) {
    if (!blocks.some((block) => block.start <= minute && minute < block.end)) slots.push(minute);
  }
  return slots;
}
