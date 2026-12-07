# ExteriorViz — Handoff

**Status:** **CUT OVER 2026-12-07.** ExteriorViz (roofing + siding) is live at https://roof-viz.vercel.app from `main` (`485694a`, merge of `integration/unified-viz`). SQL 019–024 applied manually to `gqqvxzxzuaevsuwazaqx` and verified; a blanket storage policy was removed; legacy JWT signing secret revoked. Remaining launch gates: real-browser QA, email, live Stripe, final name/domain.
**Last session:** 2026-12-07 — Claude Code for Connor
**Preview:** https://roof-viz-git-integration-unified-viz-cyphercryptics-projects.vercel.app · **Repo:** https://github.com/cyphercryptic/roof-viz · **History:** [HANDOFF_LOG.md](HANDOFF_LOG.md)
**Branch:** `integration/unified-viz` · **Latest application commit:** `4003809`. Original production/main and Window data have not been cut over.

## Start here (next session)
1. ~~New management token + legacy JWT signing-secret revocation~~ — **done 2026-12-07** (see [CREDENTIAL-ROTATION.md](CREDENTIAL-ROTATION.md)). Pre-cutover data backup saved locally at `~/Viz Merge/backups/roof-pre-cutover-2026-12-07/` (gitignored; counts 2/2/84/30; 018 already applied).
2. ~~Backup + SQL 019–024 + promote~~ — **done 2026-12-07** (see "Cutover" below).
3. **Next:** Connor looks at the live site for the first time and lists adjustments; then controlled-account browser QA of Roofing / Siding / Roof + Siding (catalog import, render, gallery, share, PDF). Budget a few cents per render; the Gemini account is **prepaid** (see Gotchas).
4. Decide the final name/domain (unblocks email sender + `NEXT_PUBLIC_SITE_URL`), then email and live Stripe.

## Open items
- [x] New Supabase management token + legacy JWT signing-secret revoked (2026-12-07). Access-log review not done; remove the dev-only `SUPABASE_ACCESS_TOKEN` after cutover.
- [x] Backup, inventory, SQL 019–024, production promotion (2026-12-07). Live RLS behavior with real signed-in sessions still unverified (browser QA).
- [ ] The test `pro` tenant's `current_period_end` is 2026-04-30, so it now gets "Billing period needs renewal" on render/invite/share. Fix via a Stripe test-mode renewal or by moving that test tenant to free before QA.
- [ ] Remove `SUPABASE_ACCESS_TOKEN` from Doppler `roofviz/dev` and delete it in Supabase after QA (expires on its own ~7 days after 2026-12-07).
- [ ] Decide where work continues: `main` now equals this branch (fast-forwarded); `integration/unified-viz` can be retired or kept as the working branch.
- [ ] Real-browser QA of the new siding flows (none of the logged-in screens were exercised in a browser this session — they need 019–024 applied). Includes the Roof + Siding picker, siding catalog tab/manual form, two-product gallery/share/PDF labels.
- [ ] Known render behaviors (field test 2026-12-07, `gemini-3.1-flash-image`): Dutch lap still renders like plain lap; one siding render added small windows to a garage door. House numbers and invented fixtures were fixed by prompt. Re-test with real customer photos and consider a swatch image per siding line.
- [ ] Verify the preview/production Supabase Auth allowlist and signup/confirmation/onboarding/recovery/invite flows with controlled accounts.
- [ ] Configure application email (`RESEND_API_KEY`, verified `EMAIL_FROM`); production has neither. Supabase Auth email is separate (default SMTP ≈2/hr).
- [ ] Configure live Stripe resources/secrets (production still `sk_test_…`) and test checkout/webhook/cancellation/entitlements.
- [ ] PAYG stays disabled until the hourly worker, heartbeat and meter are verified.
- [ ] Window user migration: likely unnecessary now (windows/doors hidden; Connor said in Nov there are no contractor customers). Confirm the 2 Window tenants are test accounts before dropping this item.
- [ ] Concurrency checks (quota/invite/billing races), duplicate-import uniqueness, Unicode PDF font — unchanged from before.
- [ ] Choose final branding/custom URL; promote only after launch gates pass.

## Last session (2026-12-07, Claude Code for Connor)

Reopened the project; Connor decided the best product is **roofing + siding** (contractors sell them as a pair; whole-house before/after reads better than windows).

- **Siding test first:** 8 renders on the existing example photo, then 5 more through the real app code. `gemini-3.1-flash-image` kept brick/trim/pergola/garage intact; Pro (`gemini-3-pro-image`) was not visibly better at ~4× cost; `gemini-2.5-flash-image` re-cropped the frame. Prompt fixes stopped erased house numbers and invented light fixtures.
- **Gemini billing:** the shared key (used by RoofViz dev/prd and WindowViz) returned **402 "prepayment credits are depleted"** — Google switched the account to prepay-only. Connor added $20 prepaid credit; generation works again on all Viz apps. Test spend ≈ $1.
- **Built (commit `4003809`):** `siding` category + `src/lib/siding-products.ts` (manufacturer-verified colors with sources); Roof + Siding renders (`sidingProductId` → `visualizations.secondary_product_id`, one generation/usage); `ENABLED_CATEGORIES = ['roofing','siding']` hides windows/doors everywhere (route refuses them); migration `024_siding_and_roof_siding.sql`; `@google/genai` with one model; disambiguated `products!product_id` embeds; landing examples `siding-after.png` / `roof-siding-after.png` (renders of the existing example house); all public/email/legal copy.
- Also committed the pre-existing landing pricing + mobile-menu Escape work (`682834b`).
- The worktree now has its **own `node_modules`** (the symlink into `~/Roof Viz/app` was removed so installing `@google/genai` couldn't alter the old app). The symlink target was untouched.
- **Verified:** typecheck, lint, `npm test` (68 tests + 4 fixture suites), PGlite DB suite 37/37 (4 new 024 checks), production build (dev config), local `next start`: public routes 200, `/visualize` 307, `/api/billing/usage` 401, landing screenshot reviewed. **Not verified:** any logged-in screen in a browser, migration 024 on the real database, real customer photos.

## Cutover (2026-12-07, Claude Code for Connor)

- Backup first: every PostgREST table + storage inventory exported to `~/Viz Merge/backups/roof-pre-cutover-2026-12-07/` (gitignored in the home repo; contains customer data). No pg_dump available on this machine.
- Pre-check (read-only via management API `database/query/read-only`): 017 trigger and 018 (private media buckets, no blanket share policy, legacy ledger) already present; nothing from 019+.
- Connor ran 019, 020, 021, an extra `DROP POLICY "Allow authenticated access" ON storage.objects`, 022, 023, 024 in the SQL Editor; each verified before the next. The dropped policy was hand-made (not in any migration), `FOR ALL` to any authenticated user on every bucket — cross-tenant read/write/delete of private photos and renders. Every browser-side storage call in the app was checked against the remaining tenant-scoped policies first.
- After 024: counts unchanged (2 tenants / 2 profiles / 84 products / 30 visualizations / 19 usage / 1 share), no null styles, all photo paths intact, no anon/authenticated access to profiles INSERT, visualizations UPDATE/DELETE, the Stripe ledger or metering tables.
- Promotion: production/preview env names identical; production branch `main`. Merged `integration/unified-viz` into `main` (clean, tree identical to branch) and pushed → deployment `roof-rfapmbjes` Ready on `485694a`. Live: `/`, `/login`, `/signup` 200; `/visualize` 307; `/api/billing/usage` and `/api/analytics` 401; landing shows ExteriorViz + siding copy.
- Not done: any signed-in browser check, render, share, PDF, Stripe webhook test, Auth redirect allowlist check.

## Gotchas (durable)
- **Gemini is prepaid.** The Google billing account behind `GEMINI_API_KEY` (key ends `…Jubw`, project "Default Gemini Project") requires prepaid credit; at $0 every render fails with 402 on every Viz app. Top up / auto-reload at aistudio.google.com/billing. The app treats 402 as permanent (no retries).
- Image model: `gemini-3.1-flash-image` via `@google/genai` for every category; override with `GEMINI_IMAGE_MODEL`. `GEMINI_ROOF_MODEL` / `GEMINI_OPENING_MODEL` are no longer read.
- Re-enabling windows/doors = add them to `ENABLED_CATEGORIES` in `src/types/index.ts` (UI, catalog, seeding and the route all follow it). Their example images remain in `public/examples`.
- Roof is the canonical backend: `gqqvxzxzuaevsuwazaqx`. Window remains separate: `gpvpfesbdcnhsyylvwtp`. Do not replay Window's historical SQL into Roof; the additive unified migrations preserve roofing fields.
- Apply SQL manually in Supabase SQL Editor. Never run CLI migrations or `supabase db push`. Migrations 020–023 change permissions/contracts shared with the old Roof app; rolling back only the frontend may be incompatible.
- Secrets belong in Doppler (`roofviz` dev/prd) with existing Vercel synchronization. Never copy values into code, docs or Git. Do not access unrelated family projects.
- `PAYG_METERING_ENABLED` and `PAYG_RETRY_SCHEDULE_CONFIRMED` remain off until verified. A stale worker heartbeat fails closed; do not hide errors by bypassing the gate or blindly replay ambiguous billing events.
- The existing Vercel project is `roof-viz`; pushing this feature branch creates a protected preview, not a new isolated backend or production cutover. Use `vercel curl` for protected HTTP checks; keep deployment protection enabled.
- This worktree has its own `node_modules` (no longer symlinked to `~/Roof Viz/app`); use webpack for local dev/build. On a fresh machine, install from the existing lockfile. Read installed Next.js 16 docs before code changes; current error boundaries use `retry`.
- The 503 catalog variants are choices available to import, not prepopulated tenant products. Each generation changes one category; a simultaneous whole-house makeover is not implemented.

- Missing migration 022 deliberately makes rate-limited routes return 503. Do not weaken the guard to make an unconfigured preview appear functional.
- Disabling PAYG enrollment flags leaves the authenticated worker available to drain existing usage; retain the scheduler and credentials while a backlog exists.

## How to verify

From the repository root, with project-scoped Doppler configuration:

```sh
npm ci                                      # fresh checkout only
npm test                                    # offline fixtures; no paid providers
npm run lint
npx tsc --noEmit --incremental false
doppler run -- npm run build -- --webpack
doppler run -- npm run dev -- --webpack --port 4382
vercel inspect https://roof-78r4imih9-cyphercryptics-projects.vercel.app
vercel curl / --deployment https://roof-78r4imih9-cyphercryptics-projects.vercel.app -- --silent --output /dev/null --write-out '%{http_code}\n'
```

For the 33 real-SQL checks, use the pinned external PGlite installation and `PGLITE_MODULE=… npm run test:database` commands in [tests/security/README.md](../tests/security/README.md). No production database is contacted. Local public routes should return 200; unauthenticated API usage/analytics/onboarding requests should return 401. Do not invoke generation, account email or payment flows during ordinary unpaid smoke checks.

## Key files / state

- [UNIFIED-CUTOVER.md](UNIFIED-CUTOVER.md): manual SQL order, backup/cutover/reversal and separate Window migration plan.
- [CREDENTIAL-ROTATION.md](CREDENTIAL-ROTATION.md): urgent credential retirement rollout; no secret values.
- [metering-operations.md](metering-operations.md): PAYG activation, hourly scheduling, heartbeat and reconciliation.
- [CODE-REVIEW.md](CODE-REVIEW.md) / [VALIDATION.md](VALIDATION.md): dated audit and verification evidence; current open status lives in this handoff.
- [supabase/migrations](../supabase/migrations): unified 019–023 plus historical Roof schema; [tests/security](../tests/security): offline route and database checks.
- Vercel project `prj_V1vaCRRspMWAfxptfGCAg1iPXTWD`, team `team_CmrLwAbsrBBsaooLvE8TgHU2`; original production `https://roof-viz.vercel.app` remains separate from the review preview.
- Last recorded read-only counts (2026-09-18; repeat before migration): Roof 2 tenants / 2 profiles / 84 products / 30 visualizations; Window 2 / 2 / 257 / 35.
- The prior live progress board/local development server are session conveniences, not durable handoff dependencies. Use the repository and deployed preview from either machine.
