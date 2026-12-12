# Handover — 204.ai SEO / tracking / agent-crawlability pass (2026-11-05)

**Historical handoff from November 5, 2026.** The branch names, deployment state, instructions and test results below describe that snapshot. For the current release, use the repository workflows and the checks on its pull request.

For: Codex (or any agent) picking this up. Repo: `204-ai/204.ai-web`. Read `CLAUDE.md` + `SPEC.md` first
(on the branch below they already document everything here: V16, V31, T66, B27–B29).

## State right now

- Branch **`seo/indexing-tracking`** (local only, NOT pushed) = 3 commits on top of `main` @ `ab1645e`
  (PR #2 + PR #3 merged):
  - `fd1246f` build: 1200×630 share card + app icons
  - `04e3246` feat(seo): index 204.ai properly and count every page view
  - `af11cea` docs: SPEC / CLAUDE.md / README
- Live https://204.ai serves `8324f4a` (PR #3 head) **without** these fixes (check `/release.json`).
- User's working copy is on `design/homepage-opening` with uncommitted WIP in
  `site/home/assets/full-home.css` and `site/home/index.html` — not ours, don't touch.
- Deploys are manual (Actions → Deploy, workflow_dispatch).

## Next steps

1. `git push -u origin seo/indexing-tracking` → open PR to `main` → check the Firebase preview channel → merge.
2. If `main` moved: rebase; on a `firebase.json` conflict take either side and rerun `npm run build`
   (it regenerates `hosting.redirects`), commit the result.
3. Run the Deploy workflow. Then verify live:
   `curl -sI https://204.ai/nope` → 404; `curl -s https://204.ai/llms.txt`; canonical on `/` = `https://204.ai/`;
   GA Realtime shows page_view on `/`, `/productions/`, `/experiences/`.
4. Run `node scripts/url-check.mjs` locally (needs git history; could not run in the cloud sandbox).

## What the branch changes (and why)

Audit of live 204.ai found:
- canonical/og:url/sitemap/robots on `studio204-web.web.app` while 204.ai is the live domain;
- canonicals and 50/58 sitemap URLs in the no-slash form that hosting 301s;
- the `**` → `/app-shell.html` rewrite made every unknown URL answer 200 (soft 404s, incl. `/llms.txt`, `/favicon.ico`);
- chapter pages (home, Productions, Experiences, Art & Tech, Archives) copied the SPA's GA config with
  `send_page_view:false` and never sent a page_view; Alan Watts, Čiurlionis, artworks and Sentient Studio had no GA;
- React routes (work/services/makers/about/contact) shipped an empty `<div id="root">` → ~51 words for non-JS agents;
- no JSON-LD on chapter pages, 800×474 share image, no favicon.ico/apple-touch/manifest, no security headers.

Fixes:
- `scripts/seo.mjs` (new, single source): `SITE_URL` (default https://204.ai), `slashPath`/`pageUrl`, `headTags`
  (canonical, og incl. site_name/locale/image size+alt, twitter), JSON-LD builders (Organization with the legal
  entity — moved here from index.html — WebSite, WebPage, CreativeWork, Service, Person, BreadcrumbList),
  `iconTags`, `gaSnippet({pageView})`, `stripGa`.
- `scripts/generate-meta.mjs`: uses seo.mjs for every React route; per-route JSON-LD; plain-HTML copy of each React page inside
  `#root` (`[data-prerender]`, hidden via `html.has-js`, React replaces it); real `404.html` (noindex, no canonical);
  slash-form sitemap; 301 destinations in slash form; `llms.txt` + `llms-full.txt` from content (with an `@@CHAPTERS@@`
  slot); og:image width/height from the media manifest.
- `scripts/build-curated.mjs`: chapter pages get the shared head at the `<title>` position (some pages, e.g.
  `site/sentient-studio/presentation/index.html`, have no `<head>`), JSON-LD, and ONE GA loader with page_view on
  (any hand-written GA block is stripped); chapters appended to the sitemap (deduped); fills `@@CHAPTERS@@` in llms files.
- `scripts/seo-check.mjs` (new, in `postbuild`): fails the build on any regression (see CLAUDE.md).
- `scripts/make-brand-assets.mjs` (new) → `public/og/204-share.jpg`, `favicon.ico`, `apple-touch-icon.png`,
  `icon-192/512.png`, `site.webmanifest` (committed outputs; rerun only if the logo changes).
- `firebase.json`: `**` rewrite removed; security headers (nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN,
  Permissions-Policy); `text/plain; charset=utf-8` for `/llms*.txt`; 1-day cache for icons/og.
- `src/hooks/useHead.ts`: canonical + og:url synced on client navigation via `__SITE_URL__` (vite `define`);
  `NotFound` passes `{ noindex: true }`.
- `index.html`: JSON-LD removed (generated now), og image → `og/204-share.jpg`. `public/robots.txt`: allow all +
  named AI crawlers. organism lab/game: `noindex`. Workflows: `SITE_URL=https://204.ai`; GH Pages no longer copies
  app-shell over the generated 404.

## Verified (on the rebased tree, identical to the branch)

`npm run build` (SEO_CHECK_PASS: 66 indexable pages = 66 sitemap URLs), GH Pages build (`VITE_BASE=/204.ai-web/`),
`npm run lint`, `npx vitest run` (52 pass), `node scripts/media-audit.mjs` (pass). Against
`npx firebase emulators:start --only hosting`: unknown URL → 404 + noindex; `/work/kbc` → 301 `/work/kbc/`;
aliases one hop; headers present; exactly one GA page_view per page on every page type; all 53 React routes:
runtime title + canonical = static; the plain-HTML copy never shows (hidden on first frame, removed by React).

## Landmines

- Never re-add a `**` rewrite (soft 404s; seo-check fails). Every route must be a generated file.
- Never hand-write GA in `site/` pages — build-curated injects it. React routes keep `send_page_view:false`
  (analytics.ts sends page_view per route).
- `/media/204white.*` is referenced from a comment in generate-meta on purpose (wordmark source + old cached share
  cards); removing it makes media-audit flag orphans.
- X-Frame-Options SAMEORIGIN blocks embedding 204.ai in third-party iframes — loosen if that is ever needed.
- npm 10 rewrites `package-lock.json` (optional peer deps); CI uses npm 11 — don't commit a lockfile churned by npm 10.

## Open items (not done)

Owner/console: add `www.204.ai` as a Firebase Hosting domain redirecting to 204.ai (currently TLS error);
Google Search Console for 204.ai + submit `https://204.ai/sitemap.xml`; SPF + DMARC for 204.ai; decide privacy page
+ cookie consent (GA sets cookies, contact form collects data) — legal call.

Code follow-ups: responsive images (`srcset`) on chapter pages (phones download 1920px; home ≈1 MB images,
Productions ≈2.4 MB); CLS 0.41 on React routes (work/about/makers — pre-existing); one brand form in page titles
(`— 204 · NO-CONTENT` vs `— 204.ai` vs `204 × Glitch`); 15 render-blocking stylesheets on the home page; optional
AVIF variants. Lossless recompression is not worth it: JPEGs gain 1.9 %, WebPs are lossy already, MP4s are
faststart at sane bitrates.
