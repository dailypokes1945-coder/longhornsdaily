// Server-side fill for the schedule bar and gameday box on the front page (functions/index.js).
// fillWidgets() replaces the two placeholders in public/index.html exactly as written there,
// including "hidden". If you change those tags, change them here too.
import { buildSchedule } from "./_schedule.js";

export const SCHED_TAG = '<nav class="sched" id="sched" aria-label="Schedule" hidden></nav>';
export const GAMEDAY_TAG = '<section class="gdbox" id="gameday" hidden></section>';

// Never slows the page down by more than ~2.5s; returns null if ESPN is slow or down.
export async function widgets(env, origin) {
  try {
    return await Promise.race([
      buildSchedule(env, origin),
      new Promise(r => setTimeout(() => r(null), 2500))
    ]);
  } catch { return null; }
}

export function fillWidgets(html, w) {
  if (!w || typeof html !== "string") return html;
  if (w.bar) html = html.replace(SCHED_TAG, `<nav class="sched" id="sched" aria-label="Schedule">${w.bar}</nav>`);
  if (w.gameday) html = html.replace(GAMEDAY_TAG, `<section class="gdbox" id="gameday" aria-label="Gameday">${w.gameday}</section>`);
  return html;
}
