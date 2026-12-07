# ExteriorViz — Handoff Log

## Last session (2026-12-07 morning, Claude Code for Connor — roofing + siding refocus)

Reopened the project; Connor decided the best product is **roofing + siding** (contractors sell them as a pair; whole-house before/after reads better than windows).

- **Siding test first:** 8 renders on the existing example photo, then 5 more through the real app code. `gemini-3.1-flash-image` kept brick/trim/pergola/garage intact; Pro (`gemini-3-pro-image`) was not visibly better at ~4× cost; `gemini-2.5-flash-image` re-cropped the frame. Prompt fixes stopped erased house numbers and invented light fixtures.
- **Gemini billing:** the shared key (used by RoofViz dev/prd and WindowViz) returned **402 "prepayment credits are depleted"** — Google switched the account to prepay-only. Connor added $20 prepaid credit; generation works again on all Viz apps. Test spend ≈ $1.
- **Built (commit `4003809`):** `siding` category + `src/lib/siding-products.ts` (manufacturer-verified colors with sources); Roof + Siding renders (`sidingProductId` → `visualizations.secondary_product_id`, one generation/usage); `ENABLED_CATEGORIES = ['roofing','siding']` hides windows/doors everywhere (route refuses them); migration `024_siding_and_roof_siding.sql`; `@google/genai` with one model; disambiguated `products!product_id` embeds; landing examples `siding-after.png` / `roof-siding-after.png` (renders of the existing example house); all public/email/legal copy.
- Also committed the pre-existing landing pricing + mobile-menu Escape work (`682834b`).
- The worktree now has its **own `node_modules`** (the symlink into `~/Roof Viz/app` was removed so installing `@google/genai` couldn't alter the old app). The symlink target was untouched.
- **Verified:** typecheck, lint, `npm test` (68 tests + 4 fixture suites), PGlite DB suite 37/37 (4 new 024 checks), production build (dev config), local `next start`: public routes 200, `/visualize` 307, `/api/billing/usage` 401, landing screenshot reviewed. **Not verified:** any logged-in screen in a browser, migration 024 on the real database, real customer photos.

## Last session (2026-11-12, Codex for Connor — credential rotation)

Replaced Roof API credentials at Connor's request and rebuilt the existing app deployments. **Gateway retirement is verified; legacy JWT signing-secret revocation remains pending Auth Signing Keys permission.** See [CREDENTIAL-ROTATION.md](CREDENTIAL-ROTATION.md) for key IDs, consumers, verification evidence and exact continuation steps.

- New publishable/application-secret keys are stored in Doppler `roofviz/dev` and `roofviz/prd`, and verified in Vercel across all three environments. A separate secret key is saved in the dedicated n8n Roof monitor credential; the workflow graph was unchanged.
- Original Roof scripts no longer have embedded-key fallbacks (`main` commit `3f6d052`, pushed). Its ignored local Supabase overrides were removed in favor of Doppler.
- Original Roof production `dpl_8SAvCnKZqfzHc5MNSN4k2otz6CfH` and unified preview `dpl_CUBq21rLyKeVLT4qwkBG5ArGXLB3` are Ready with replacement keys. Both public/login routes returned 200, unauthenticated usage returned 401, and login bundles contain the new publishable key. No unified production cutover occurred.
- Legacy API keys report disabled. After propagation, the exposed key returned **401** through REST, Auth with a replacement public key, and Storage; replacement access returned **200**. New-key storage upload, signed download, byte comparison and cleanup passed. Anonymous profile access returned zero rows.
- Supabase's current incident procedure also requires revoking the legacy signing secret. Signing-key reads returned 403 (`auth_signing_keys_read` missing); Connor was asked to add Auth Signing Keys: Read-write to the Roof-only management token in Doppler. Do not ask for rotation approval again.
- No confirmed `connor@bar9.ai` Auth user was available for the optional login check. No test user, email, paid render, charge, schema migration or Window migration was created/performed. No historical access-log review or full browser QA was done.
- Preserved the three pre-existing landing-page edits. Original source credential guard and script syntax checks passed; the earlier fresh 68 Node tests, four fixture suites, ESLint and TypeScript evidence remains unchanged.

## Last session (2026-11-12, Codex for Connor)

Investigated the Supabase credential incident at Connor's request. **Rotation is not complete:** the historical exposed Roof service-role key was accepted by a read-only request (HTTP 200). Supabase management access is required to create replacements and disable legacy API keys; no management token or connected Supabase management tool was available, and the browser access host was unavailable. Connor was asked to supply a short-lived, Roof-only management token through Doppler, not chat.

- Confirmed Roof `dev` and `prd` in Doppler and Vercel's shared development/preview/production environment entry still use the exposed server key. Their client keys are also legacy JWTs. Window `dev`/`prd` point to the separate Window project and do not use the exposed Roof key.
- Identified an additional consumer: active n8n `WF-MAINT-01: Build Health Monitor` (`gsdVGiEr9orOdbnN`), node `HTTP - RoofViz Database`, credential `Bar9 Monitor roofviz DB` (`8QGs2Tv8bh2WUanm`, `supabaseApi`). Credential metadata confirms it is used only by that workflow. Update this credential during rotation without changing the workflow graph.
- Vercel CLI access works with scope `cyphercryptics-projects`; the connected Vercel plugin returned project-not-found for the same known project. Production is Ready at `dpl_J3WPj2RHtvA6mkyGfP8FV3TEZHPY` / commit `9d88f21`; current unified preview is Ready at `dpl_4dB92c9bdD2hVmQvisefobnjvnuL` / commit `310ff9f`. Rebuild each source with replacement keys; do not promote the unified app as part of credential replacement.
- Source/client constructors accept replacement API keys through the existing environment-variable names. The original Roof checkout also has ignored `.env.local` Supabase variables; normal development should use Doppler so stale values are not used.
- Fresh local verification: source credential guard, four fixture suites, **68 Node tests**, ESLint and TypeScript passed. No production build, PGlite suite, browser flow, paid generation, email or checkout test was run.
- Preserved pre-existing uncommitted changes in `src/app/page.tsx`, `src/components/landing/Landing.module.css`, and `src/components/landing/MobileNav.tsx`: landing pricing and Escape-focus restoration. The handoff's mobile-menu item is implemented locally but still needs browser review and a separate commit.
- No keys, app configuration, workflow, schema, account or production deployment were changed. A documentation push can create a new branch preview automatically. No secret values were printed or saved in this report. See [CREDENTIAL-ROTATION.md](CREDENTIAL-ROTATION.md) for the current consumer inventory and continuation steps.

---

## Last session (2026-09-21, Connor Franklin)

Completed the documentation-only continuation wrap. Concurrent session commit `ad51b77` arrived during the wrap; its handoff was used as the base, all open items were retained, and its Last session block was archived in [HANDOFF_LOG.md](HANDOFF_LOG.md).

- Application commits remain `fd5d2d0` (integration) and `370df61` (audit fixes). No implementation was changed during wrap.
- Fresh Vercel inspection confirmed `dpl_4UywUiUHHDBSkv7sJPt7SzZLo4HV` **READY** with the stable preview alias. Immutable URL: https://roof-78r4imih9-cyphercryptics-projects.vercel.app.
- Protected HTTP checks: `/` returned **200** with the ExteriorViz title; `/api/billing/usage` returned **401** and `Unauthorized` without an application login. This supersedes the stale queued-deployment note; authenticated browser flows remain unverified.
- Source credential guard passed again, and documentation links/whitespace were checked. The **100 tests plus four fixture suites**, TypeScript, ESLint with zero warnings, webpack build and dependency audit results remain evidence from **2026-09-18**; those full checks were not rerun for documentation changes.
- No production promotion, SQL/data/account migration, credential mutation, outbound message, paid generation or payment change was performed. Credential retirement and live configuration remain unverified.

---

## Last session (2026-09-21, Connor Franklin)

Wrapped the combined project and incorporated the later review already present in the repo, rather than freezing the earlier integration snapshot. Both local integration and original Roof checkouts were clean. `git fetch origin` confirmed the integration branch synchronized with its remote at `370df61` before this documentation-only wrap.

- `fd5d2d0`: merged roofing, windows, sliding glass doors and entry doors into one company workspace, category-aware catalog/generation flow, unified website, account flows and initial security regressions. Existing source deployments/data were preserved.
- `370df61`: follow-up review hardened access/billing/database behavior, image/PDF handling, account/gallery recovery, atomic rate limits and durable metering; added migrations 021–023 and removed embedded privileged credentials from current maintenance-script source.
- Prior verification recorded on **2026-09-18**: 67 Node checks + 33 PGlite database checks, four fixture suites including 503 catalog variants, TypeScript, production webpack build, ESLint with zero warnings, source credential guard, and dependency audit with zero reported vulnerabilities. These suites were **not rerun for the documentation-only wrap**; see [VALIDATION.md](VALIDATION.md) for evidence and limits.
- Fresh verification on **2026-09-21**: Vercel CLI reports the hardening preview `dpl_4UywUiUHHDBSkv7sJPt7SzZLo4HV` **Ready**; protected `vercel curl /` returned **200**. Verified immutable URL: https://roof-78r4imih9-cyphercryptics-projects.vercel.app. This supersedes the old queued-deployment note. No new authenticated/browser/provider checks were performed.
- Created the first portable handoff and history index. No production cutover, schema/data changes, credential mutations, charges, outbound emails or paid model generations were performed during wrap.

Archived from `ad51b77` during the same-day continuation wrap.

---

The first standardized handoff was created on 2026-09-21 by Connor Franklin. There was no earlier `docs/HANDOFF.md` block to archive.

Earlier implementation and review evidence remains in [CODE-REVIEW.md](CODE-REVIEW.md), [VALIDATION.md](VALIDATION.md), and commits `fd5d2d0` (unified application) and `370df61` (review hardening), both dated 2026-09-18.

Current state and next actions live in [HANDOFF.md](HANDOFF.md). Future wraps archive the previous Last session block here, newest first.
