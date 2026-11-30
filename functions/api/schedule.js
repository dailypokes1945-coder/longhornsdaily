// GET /api/schedule — the schedule bar and gameday box as ready-made HTML, from ESPN.
// { updatedAt, live, bar, gameday }; bar/gameday are "" when there's nothing to show.
import { json } from "../_lib.js";
import { buildSchedule } from "../_schedule.js";

export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let out;
  try { out = await buildSchedule(env, origin); }
  catch { out = { updatedAt: new Date().toISOString(), live: false, bar: "", gameday: "" }; }
  return json(out, 200, { "cache-control": `public, max-age=${out.live ? 30 : 120}` });
}
