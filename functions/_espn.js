// Settings + ESPN helpers for the schedule bar and gameday box (/api/schedule).
// Everything comes from ESPN's free public site API (no key). Change these four lines
// to reuse this on a sister site (Sooners Daily: TEAM "201", SCHOOL "Oklahoma", SHORT "OU").
export const TEAM = "251";       // ESPN team id
export const SCHOOL = "Texas";
export const SHORT = "TEXAS";
export const TZ = "America/Chicago";

// ESPN API path, ESPN web path (Gamecast links), short label for the bar, name for the box,
// typical game length in hours (ESPN gives no end time)
export const SPORTS = [
  { key: "football", api: "football/college-football", web: "college-football", tag: "FB", name: "Football", hours: 3.5 },
  { key: "mbb", api: "basketball/mens-college-basketball", web: "mens-college-basketball", tag: "MBB", name: "Men's Basketball", hours: 2 },
  { key: "wbb", api: "basketball/womens-college-basketball", web: "womens-college-basketball", tag: "WBB", name: "Women's Basketball", hours: 2 },
  { key: "volleyball", api: "volleyball/womens-college-volleyball", web: "womens-college-volleyball", tag: "VB", name: "Volleyball", hours: 2 },
  { key: "baseball", api: "baseball/college-baseball", web: "college-baseball", tag: "BSB", name: "Baseball", hours: 3 },
  { key: "softball", api: "baseball/college-softball", web: "college-softball", tag: "SB", name: "Softball", hours: 2.5 }
];

export const API = "https://site.api.espn.com/apis/site/v2/sports/";
export const H = 3600000;

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Fetch JSON with an edge cache and a hard timeout. Never throws; returns null on any problem.
export async function getJson(url, ttl = 300, timeoutMs = 4000) {
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  try {
    const r = await fetch(url, {
      cf: { cacheTtl: ttl, cacheEverything: true },
      headers: { "user-agent": "Mozilla/5.0 (" + SCHOOL + " fan site schedule)" },
      signal: ctl ? ctl.signal : undefined
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
  finally { if (timer) clearTimeout(timer); }
}

// Central-time pieces of a date
export function central(d) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true })
    .formatToParts(d).forEach(x => { p[x.type] = x.value; });
  return p;
}
export const centralDay = (d) => { const p = central(d); return `${p.year}-${p.month}-${p.day}`; };

// "8 PM" / "8:15 PM"
export function timeText(d) {
  const p = central(d);
  return `${p.hour}${p.minute === "00" ? "" : ":" + p.minute} ${String(p.dayPeriod || "").toUpperCase()}`.trim();
}

// "TODAY", "TOMORROW", or "WED 12/2"
export function dayText(d, now = new Date()) {
  const day = centralDay(d), today = centralDay(now), tomorrow = centralDay(new Date(now.getTime() + 24 * H));
  if (day === today) return "TODAY";
  if (day === tomorrow) return "TOMORROW";
  const p = central(d);
  return `${p.weekday.toUpperCase()} ${+p.month}/${+p.day}`;
}

function scoreOf(c) {
  const s = c && c.score;
  if (s == null) return "";
  return typeof s === "object" ? String(s.displayValue ?? s.value ?? "") : String(s);
}

function recordOf(c) {
  const r = c && (c.record || c.records);
  if (typeof r === "string") return r;
  if (Array.isArray(r) && r.length) {
    const tot = r.find(x => x && (x.type === "total" || x.name === "overall" || x.type === "overall")) || r[0];
    return (tot && (tot.summary || tot.displayValue)) || "";
  }
  return "";
}

function rankOf(c) {
  const n = c && c.curatedRank && Number(c.curatedRank.current);
  if (n && n > 0 && n < 26) return n;
  const r = c && Number(c.rank);
  return r && r > 0 && r < 26 ? r : null;
}

function sideOf(c) {
  const t = (c && c.team) || {};
  return {
    id: String(t.id || (c && c.id) || ""),
    name: t.shortDisplayName || t.location || t.displayName || t.name || "",
    full: t.displayName || t.shortDisplayName || "",
    abbr: t.abbreviation || "",
    rank: rankOf(c),
    score: scoreOf(c),
    record: recordOf(c),
    home: !!(c && c.homeAway === "home"),
    winner: c && typeof c.winner === "boolean" ? c.winner : null
  };
}

function tvOf(comp) {
  const out = [];
  (comp && comp.broadcasts || []).forEach(b => {
    const n = (b && b.media && b.media.shortName) || (b && b.names && b.names[0]) || (b && b.type && b.type.shortName === "Web" ? "" : "");
    if (n && !out.includes(n)) out.push(n);
  });
  (comp && comp.geoBroadcasts || []).forEach(b => {
    const n = b && b.media && b.media.shortName;
    if (n && !out.includes(n)) out.push(n);
  });
  return out.slice(0, 2).join(" / ");
}

function venueOf(v) {
  if (!v) return "";
  const a = v.address || {};
  const where = [a.city, a.state].filter(Boolean).join(", ");
  return [v.fullName, where].filter(Boolean).join(" · ");
}

// One ESPN event (schedule or summary header) -> a plain game object, or null if it isn't ours
export function normalize(ev, sport) {
  if (!ev || !ev.id) return null;
  const comp = (ev.competitions && ev.competitions[0]) || {};
  const date = comp.date || ev.date;
  if (!date) return null;
  const sides = (comp.competitors || []).map(sideOf);
  const us = sides.find(s => s.id === TEAM), opp = sides.find(s => s.id !== TEAM);
  if (!us || !opp) return null;
  const type = (comp.status && comp.status.type) || (ev.status && ev.status.type) || {};
  const start = Date.parse(date);
  return {
    id: String(ev.id),
    sport: sport.key, tag: sport.tag, sportName: sport.name,
    url: `https://www.espn.com/${sport.web}/game/_/gameId/${ev.id}`,
    start, startISO: new Date(start).toISOString(),
    timeValid: comp.timeValid !== false && !/TBD|TBA/i.test(type.detail || ""),
    state: type.state || "pre",                 // pre | in | post
    completed: !!type.completed,
    canceled: /cancel|postpon/i.test(type.name || type.description || ""),
    detail: type.shortDetail || type.detail || "",
    neutral: !!comp.neutralSite,
    note: (comp.notes && comp.notes[0] && comp.notes[0].headline) || "",
    tv: tvOf(comp),
    venue: venueOf(comp.venue),
    end: start + sport.hours * H,
    us, opp
  };
}

// "at Louisville" / "vs. Louisville" (neutral sites count as vs.)
export function oppText(g, withRank = true) {
  const r = withRank && g.opp.rank ? `No. ${g.opp.rank} ` : "";
  return `${g.us.home || g.neutral ? "vs." : "at"} ${r}${g.opp.name}`;
}

// "W 16-6" / "L 83-92" / "T 1-1"
export function resultText(g) {
  const a = Number(g.us.score), b = Number(g.opp.score);
  if (g.us.score === "" || g.opp.score === "" || isNaN(a) || isNaN(b)) return "FINAL";
  const wl = g.us.winner === true ? "W" : g.opp.winner === true ? "L" : a > b ? "W" : a < b ? "L" : "T";
  return `${wl} ${a}-${b}`;
}
