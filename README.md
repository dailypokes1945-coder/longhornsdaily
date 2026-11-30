# Longhorns Daily
Sister site of Pokes Daily (pokesdaily.com) and Sooners Daily (soonersdaily.com), built from the same code with Texas content and burnt orange & white colors.

A Drudge-style headline site for Texas Longhorns sports at **longhornsdaily.com**.
Hosted free on **Cloudflare Pages**. Stories live in **Cloudflare KV**, and the editor at `/admin` is locked with **Cloudflare Access** so only your email can log in.

```
public/            the website (front page, styles, editor)
  index.html       front page
  app.js           loads headlines from /api/site
  admin/           the editor at longhornsdaily.com/admin
  auto.json        stories + ticker written by the scheduled updates
  history.json     On This Day in Longhorn history
  rundowns.json    one short daily summary per archive page
functions/         small server code Cloudflare runs for /api/*
  api/site.js            public: returns the page content
  admin/api/site.js      editor: load + publish (login required)
  api/live.js            Texas games on ESPN (team 251) for Gamecast links
  api/schedule.js        schedule bar + gameday box (ESPN); settings in _espn.js,
                         built by _schedule.js, filled into the front page by _widgets.js
  _access.js             checks your Cloudflare Access login
  _lib.js                storage + input cleaning
  _seed.js               starter headlines shown before your first publish
  index.js + _render.js  front page with headlines already in the HTML (SEO)
  _archive.js            /archive pages and /sitemap.xml
```

---

## One-time setup (about 30 minutes)

The code is already in your **longhornsdaily** GitHub repo, so you start at step 1 below. Cloudflare moves its buttons around now and then, so labels may differ a little.

### 1. Create the site on Cloudflare Pages
1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick the **longhornsdaily** repo. If it isn't listed, click the link to configure the Cloudflare GitHub app and give it access to `longhornsdaily`, the same way you did for soonersdaily.
3. Use these build settings:
   - Project name: `longhornsdaily`
   - Production branch: **main**
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: **public**
4. Click **Save and Deploy**. You'll get a test address like `longhornsdaily.pages.dev` that shows the front page with the starter headlines.

### 2. Add storage for your headlines (KV)
1. Go to **Storage & Databases → KV → Create namespace** and name it `longhornsdaily-site`.
2. Open your Pages project and go to **Settings → Bindings → Add → KV namespace**.
   - Variable name: **SITE** (must be exactly this)
   - Namespace: `longhornsdaily-site`

### 3. Connect longhornsdaily.com
1. In your Pages project, go to **Custom domains → Set up a custom domain** and enter `longhornsdaily.com`.
2. Do the same for `www.longhornsdaily.com`.

If the domain is registered at Cloudflare (like soonersdaily.com), it connects automatically within a few minutes. If it's registered somewhere else, first add it to Cloudflare (**Add a domain**) and change the nameservers at your registrar to the two Cloudflare gives you.

### 4. Lock the editor with Cloudflare Access
You already have a Zero Trust team from Sooners Daily, so you can reuse it.
1. In the dashboard, open **Zero Trust → Access → Applications → Add an application → Self-hosted**.
   - Name: `Longhorns Daily editor`
   - Destination (public hostname): domain `longhornsdaily.com`, path `admin` (this covers the editor and its save API at `/admin/api/*`)
   - Policy: **Allow**, Include **Emails**, enter your email address.
   - Login method: the default **One-time PIN** is fine. Cloudflare emails you a code.
2. Save. Open the application again and copy its **Application Audience (AUD) Tag**. This tag is new for this site; don't reuse the Sooners one.

### 5. Tell the site who's allowed in
In your Pages project, go to **Settings → Variables and Secrets** and add these for **Production**:

| Name | Value |
|---|---|
| `ACCESS_TEAM_DOMAIN` | your existing team domain, e.g. `yourteam.cloudflareaccess.com` (same as on soonersdaily) |
| `ACCESS_AUD` | the AUD tag you copied in step 4 |
| `ADMIN_EMAILS` | your email (comma-separate to add more editors later) |

Then go to **Deployments** and use **Retry deployment** on the latest one so the settings take effect.

### 6. Optional: free visitor stats
In the dashboard, go to **Analytics & Logs → Web Analytics → Add a site**, enter `longhornsdaily.com`, and pick the automatic setup for Pages.

### 7. Use it
- Go to **longhornsdaily.com/admin**, enter your email, and type in the code Cloudflare sends you.
- Add stories, rearrange them, and click **Publish**. The front page updates within about 30 seconds. Your first publish replaces the starter banner and top links.
- In the editor, drag the **+ Longhorns Daily** button to your bookmarks bar. On any Texas article, click it to open the editor with that story already filled in.

The editor fails closed: if any setting in step 4 or 5 is missing, it refuses to save rather than letting anyone in.

---

## Money features (already built, switched off)

These live in the editor. Each one has a **Show on site** checkbox:
- **Sponsor**: shows "PRESENTED BY ___" under the logo.
- **Shop box**: affiliate links, with the required disclosure added to the footer automatically.
- **Ticket links**: paste your StubHub affiliate link (with `{url}` where the game's StubHub page goes). The morning update finds the StubHub page for each game in the automatic ticker (`tickerItems` in `auto.json`), and the ticker shows a 🎟 TICKETS* link after those games, with the footer disclosure.
- **Newsletter box**: links to your sign-up page (Beehiiv, Substack, etc.).
- **Podcast box**: links to your latest episode.

---

## Notes for Claude (handoff)

Context for a new Claude session picking this up (moving to a new Claude account? see HANDOFF.md):
- The owner runs Longhorns Daily as a personal side business: a Texas Longhorns sports headline aggregator in the style of the Drudge Report. Headlines are rewritten in the owner's words and every one links out to its original source. Don't copy article text or images, and **don't use UT logos, the longhorn silhouette or other university trademarks** (no "Hook 'em" slogans, Bevo artwork, etc.). The footer and About page say the site is not affiliated with UT.
- The GitHub repo is `dailypokes1945-coder/longhornsdaily` (private). Same stack as Sooners Daily: static files in `public/` plus Cloudflare Pages Functions in `functions/`. KV binding `SITE` holds one JSON doc under the key `site`. `/admin*` sits behind Cloudflare Access, and `functions/_access.js` also verifies the `Cf-Access-Jwt-Assertion` RS256 JWT (signature, exp, aud, email allowlist).
- `functions/index.js` + `_render.js` serve `/` with the headlines already in the HTML; if you change the front page markup in `index.html` or the rendering in `app.js`, keep `_render.js` in step.
- Colors: burnt orange `#BF5700` (CSS variable `--orange`) on white. Columns: `left` = GRIDIRON (football), `center` = THE WIRE (recruiting, program news, opponents), `right` = HOOPS · NET · DIAMOND (basketball, volleyball, baseball, softball and other sports).
- X handle: @dailylonghorns (twitter:site meta tags, the JSON-LD `sameAs` in `index.html`, and the About page).
- Gameday look: add football game dates to `GAMEDAYS` in `public/app.js` to turn the whole page burnt orange. Preview with `?theme=gameday`.

---

## Scheduled updates (automatic)

Two scheduled Claude tasks keep the front page current (their prompts are in HANDOFF.md):
- **Morning** (about 5:20 AM Central): the full daily rebuild. Sets the ticker to the next 3 Texas events, expires previews of games already played, adds fresh stories to each column in `public/auto.json`, keeps `public/history.json` (On This Day) filled for the coming week, and writes the day's rundown in `public/rundowns.json`.
- **Midday + evening** (about noon and 7 PM Central): a lighter refresh of `public/auto.json` only.

They never edit the owner's feature spot, top links or banner, which stay in the owner's editor. But when one of the owner's top links or his banner is about a game that is over (a preview, kickoff time, odds, etc.) or is clearly out of date, the runs list its url in auto.json "expired" and the site hides it (owner decision, Nov 24, 2026); the editor's expired list has a "keep" button to bring it back. The feature spot is never expired. The morning update does set a daily banner (an automatic story with slot "banner" and a photo): while it shows, the owner's own banner drops into the column named in its "dropTo". Hide it in the editor to bring your banner back, or click "edit" to make it your own banner. Midday and evening updates leave that banner story as it is (keep it first in auto.json "stories", keep its photo; the column photo rule and 12-per-column cap don't apply to it; never add a second banner and never repeat its url in a column), EXCEPT for real breaking news (below). The editor has an "Added automatically this morning" section where the owner can hide any automatic story.

**Breaking news (owner request, Nov 24, 2026), every run:** watch for real breaking Texas news (a coach hired/fired/leaving, a star's injury or transfer, a major commitment or decommitment, a big upset result, NCAA/conference action, CFP selection news).
- Top links: add it to auto.json as an automatic story with "slot": "top" (id like the others, verified article, Drudge-style headline, [brackets] for the red words). At most 2 automatic top stories at once; they show first in the top links, above the owner's. Remove an automatic top story once it is 2 days old or superseded (it may move into its column instead).
- Banner: if the news is the biggest Texas story of the day, any run (midday and evening too) may replace the automatic banner story with it, following the morning prompt's DAILY BANNER rules (id "a<YYYYMMDD>-b2", -b3..., article photo, "dropTo"); the replaced automatic banner drops into its column as a normal story. Don't do this for routine news.
- Mention any breaking-news top/banner change in the report and send a push notification for it.

**Freshness rule (owner, Nov 24, 2026), every run (morning, midday and evening):**
- Remove any automatic column story whose ARTICLE was published 4 or more days ago (Central date), judged by the article's own publish date, not by the story id. Never re-add an older article under a new id to fill a column; if a column has no fresh story, dig deeper rather than recycle.
- Once a game is final, nothing previewing it stays up (previews, predictions, odds, injury reports, how-to-watch, kickoff/tip times). Only recaps, reviews, grades and reactions written after the final score may stay, and they follow the 4-day rule. Expire these in "expired" as usual.


**Headline length rule (owner, Nov 29, 2026), every run (morning, midday and evening). This overrides any looser wording in a task prompt; the owner has had to fix long headlines more than once, so don't drift back:**
- Every automatic headline (column, top and banner stories) is 3-7 words and at most 40 characters, counting spaces (same rule as Sooners Daily). One fact per headline: no semicolons, no second clause, no stat lists, no time/TV/city unless that IS the news.
- Right length: "Horns grind past Aggies 16-6", "Volleyball angles for top-16 NCAA seed", "Container bakery opens in East Austin". Too long: "Selection Sunday: ESPN bracketology projects volleyball as a No. 4 seed; field revealed Sunday 5 PM CT".
- Before committing, print every automatic headline in auto.json with its character count and shorten any over 40 (including ones from earlier runs), keeping the id and every other field.
- Tweets follow the same spirit: each headline line in the NEW HEADLINES tweet and the story line in each NOW ON LONGHORNS DAILY tweet is under ~50 characters.
