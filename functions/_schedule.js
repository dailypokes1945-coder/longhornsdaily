// Builds the schedule bar and gameday box from ESPN (see _espn.js for settings).
// buildSchedule(env, origin) -> { updatedAt, live, bar, gameday } where bar and gameday are
// ready-to-insert HTML ("" when there's nothing to show or ESPN is down).
import { TEAM, SPORTS, API, H, SCHOOL, SHORT, getJson, normalize, central, centralDay, dayText, timeText, oppText, resultText, esc } from "./_espn.js";

const UPCOMING_DAYS = 45;   // bar: upcoming games this far ahead
const FOOTBALL_DAYS = 8;    // gameday box: football game this far ahead
const FINAL_HOURS = 22;     // gameday box: keep a final this long after it ends
const CACHE_KEY = "/__schedule_v2";

async function seriesFacts(env, origin) {
  try {
    if (!env || !env.ASSETS) return null;
    const r = await env.ASSETS.fetch(new Request(origin + "/series.json"));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

async function loadGames() {
  const urls = [];
  SPORTS.forEach(sp => {
    urls.push([sp, `${API}${sp.api}/teams/${TEAM}/schedule`]);
    urls.push([sp, `${API}${sp.api}/teams/${TEAM}/schedule?seasontype=3`]); // postseason (bowls, CFP, NCAA tournaments)
  });
  const lists = await Promise.all(urls.map(([, u]) => getJson(u, 300)));
  const seen = new Map();
  lists.forEach((data, i) => {
    const sp = urls[i][0];
    (data && Array.isArray(data.events) ? data.events : []).forEach(ev => {
      const g = normalize(ev, sp);
      if (g && !g.canceled && !seen.has(sp.key + g.id)) seen.set(sp.key + g.id, g);
    });
  });
  return [...seen.values()].sort((a, b) => a.start - b.start);
}

// A game counts as live when ESPN says so, as final when ESPN says so or it is long past
const isLive = (g) => g.state === "in";
const isFinal = (g, now) => g.state === "post" || g.completed || (g.state !== "in" && now > g.end + 6 * H);

// One game in the bar: a small status line, the matchup, and the sport
function barItem(g, now) {
  const attrs = `href="${esc(g.url)}" target="_blank" rel="noopener" title="${esc(g.sportName)} · ESPN Gamecast"`;
  const d = new Date(g.start);
  const dash = (x) => String(x).replace(/(\d)-(\d)/, "$1\u2013$2");
  let cls, top, mid;
  if (isLive(g)) {
    cls = "live";
    top = "LIVE" + (g.detail ? " · " + g.detail : "") + (g.tv ? " · " + g.tv : "");
    mid = oppText(g) + (g.us.score !== "" ? ` ${g.us.score}\u2013${g.opp.score}` : "");
  } else if (isFinal(g, now)) {
    const p = central(d);
    const res = dash(resultText(g));
    cls = "final" + (res[0] === "W" ? " win" : res[0] === "L" ? " loss" : "");
    top = `FINAL · ${+p.month}/${+p.day}`;
    mid = `<b>${esc(res)}</b> ${esc(oppText(g))}`;
  } else {
    cls = "next";
    top = dayText(d, new Date(now)) + (g.timeValid ? " · " + timeText(d) : "") + (g.tv ? " · " + g.tv : "");
    mid = oppText(g);
  }
  return `<a class="sg ${cls}" ${attrs}><span class="sg-top">${esc(top.toUpperCase())}</span>`
    + `<span class="sg-mid">${cls.startsWith("final") ? mid : esc(mid)}</span><span class="sg-sport">${esc(g.sportName)}</span></a>`;
}

function buildBar(games, now) {
  const finals = games.filter(g => isFinal(g, now) && g.start < now).sort((a, b) => b.start - a.start).slice(0, 2).reverse();
  const live = games.filter(isLive);
  const next = [];
  const perSport = new Map();
  games.filter(g => !isLive(g) && !isFinal(g, now) && g.start <= now + UPCOMING_DAYS * 24 * H)
    .forEach(g => {
      const n = perSport.get(g.sport) || 0;
      if (n < 4) { next.push(g); perSport.set(g.sport, n + 1); } // up to the next four games in each sport
    });
  next.sort((a, b) => a.start - b.start);
  const items = [...finals, ...live, ...next.slice(0, 14)];
  if (!items.length) return "";
  return `<div class="sched-in"><span class="sched-lbl">${esc(SHORT)}</span>` + items.map(g => barItem(g, now)).join("") + `</div>`;
}

function pickGameday(games, now) {
  const today = centralDay(new Date(now)), tomorrow = centralDay(new Date(now + 24 * H));
  return games.find(isLive)
    || games.find(g => g.sport === "football" && !isFinal(g, now) && g.start > now - 6 * H && g.start <= now + FOOTBALL_DAYS * 24 * H)
    || games.find(g => !isFinal(g, now) && g.start > now - 6 * H && [today, tomorrow].includes(centralDay(new Date(g.start))))
    || games.filter(g => isFinal(g, now) && now - g.end <= FINAL_HOURS * H && g.start < now).sort((a, b) => b.start - a.start)[0]
    || null;
}

// Fill in records, ranks, score, TV, venue and the betting line from the game summary
async function enrich(g, sportOf) {
  const sp = sportOf(g.sport);
  const sum = await getJson(`${API}${sp.api}/summary?event=${g.id}`, isLive(g) ? 30 : 300);
  if (!sum) return g;
  const hdr = sum.header || {};
  const fresh = normalize({ id: g.id, date: g.startISO, competitions: hdr.competitions }, sp);
  const out = fresh ? { ...g, ...fresh } : { ...g };
  // keep schedule data where the summary is blank
  ["tv", "venue", "note"].forEach(k => { if (!out[k] && g[k]) out[k] = g[k]; });
  ["us", "opp"].forEach(k => {
    out[k] = { ...g[k], ...Object.fromEntries(Object.entries(out[k] || {}).filter(([, v]) => v !== "" && v != null)) };
  });
  const gi = sum.gameInfo || {};
  if (gi.venue) {
    const a = gi.venue.address || {};
    const where = [a.city, a.state].filter(Boolean).join(", ");
    out.venue = [gi.venue.fullName, where].filter(Boolean).join(" · ") || out.venue;
  }
  const odds = (Array.isArray(sum.pickcenter) && sum.pickcenter[0]) || (Array.isArray(sum.odds) && sum.odds[0]) || null;
  if (odds) {
    const bits = [];
    if (odds.details && !/^even$/i.test(odds.details)) bits.push(odds.details);
    else if (odds.details) bits.push("Pick'em");
    if (odds.overUnder) bits.push(`O/U ${odds.overUnder}`);
    out.line = bits.join(" · ");
    out.lineBy = (odds.provider && odds.provider.name) || "";
  }
  if (hdr.season && hdr.season.type === 3 && !out.note) out.note = "Postseason";
  return out;
}

function teamRow(s, showScore, isUs) {
  return `<div class="gd-team${isUs ? " us" : ""}${s.winner === true ? " won" : ""}">`
    + `<span class="gd-name">${s.rank ? `<span class="gd-rank">${s.rank}</span>` : ""}${esc(s.name)}</span>`
    + `<span class="gd-rec">${esc(s.record || "")}</span>`
    + (showScore ? `<span class="gd-score">${esc(s.score)}</span>` : "")
    + `</div>`;
}

function buildGameday(g, now, series) {
  if (!g) return "";
  const live = isLive(g), final = isFinal(g, now);
  const d = new Date(g.start);
  const head = live ? `<span class="gd-live">LIVE</span> ${esc(g.sportName)}`
    : final ? `FINAL · ${esc(g.sportName)}`
    : `${g.sport === "football" ? "GAMEDAY" : "NEXT UP"} · ${esc(g.sportName)}`;
  const away = g.us.home ? g.opp : g.us, home = g.us.home ? g.us : g.opp;
  const showScore = live || final;
  const status = live ? (g.detail || "In progress")
    : final ? (g.detail || "Final")
    : dayText(d, new Date(now)) + (g.timeValid ? " · " + timeText(d) + " CT" : " · Time TBA");
  const meta = [];
  meta.push(`<div class="gd-when">${esc(status)}${!final && g.tv ? ` · <b>${esc(g.tv)}</b>` : ""}</div>`);
  if (g.note) meta.push(`<div class="gd-note">${esc(g.note)}</div>`);
  if (g.venue) meta.push(`<div class="gd-venue">${esc(g.venue)}${g.neutral ? " (neutral site)" : ""}</div>`);
  if (!final && g.line) meta.push(`<div class="gd-line">Line: ${esc(g.line)}${g.lineBy ? ` <span>(${esc(g.lineBy)})</span>` : ""}</div>`);
  const sf = series && series[`${g.sport}:${g.opp.id}`];
  if (sf && sf.record) {
    const src = sf.url ? `<a href="${esc(sf.url)}" target="_blank" rel="noopener">${esc(sf.source || "source")}</a>` : esc(sf.source || "");
    meta.push(`<div class="gd-series">Series: ${esc(sf.record)}${src ? ` <span>(${src})</span>` : ""}</div>`);
  }
  return `<div class="gd-head">${head}</div>`
    + `<div class="gd-teams">${teamRow(away, showScore, away === g.us)}<div class="gd-at">${g.neutral ? "VS." : "AT"}</div>${teamRow(home, showScore, home === g.us)}</div>`
    + meta.join("")
    + `<a class="gd-cast" href="${esc(g.url)}" target="_blank" rel="noopener">${live ? "FOLLOW LIVE" : final ? "BOX SCORE" : "PREVIEW"} ON ESPN GAMECAST &rarr;</a>`;
}

export async function buildSchedule(env, origin) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request((origin || "https://local") + CACHE_KEY);
  if (cache) {
    try { const hit = await cache.match(key); if (hit) return await hit.json(); } catch {}
  }
  const now = Date.now();
  const [games, series] = await Promise.all([loadGames(), seriesFacts(env, origin)]);
  const sportOf = (k) => SPORTS.find(s => s.key === k);
  let gd = pickGameday(games, now);
  if (gd) gd = await enrich(gd, sportOf);
  const live = games.some(isLive);
  const out = {
    updatedAt: new Date(now).toISOString(),
    school: SCHOOL,
    live,
    bar: buildBar(games, now),
    gameday: buildGameday(gd, now, series)
  };
  if (cache && games.length) {
    try {
      await cache.put(key, new Response(JSON.stringify(out), {
        headers: { "content-type": "application/json", "cache-control": `public, max-age=${live ? 30 : 120}` }
      }));
    } catch {}
  }
  return out;
}
