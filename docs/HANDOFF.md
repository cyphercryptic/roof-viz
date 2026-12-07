# ExteriorViz — Handoff

**Status:** **LIVE since 2026-12-07** at https://roof-viz.vercel.app (production branch `main`, `535839c`). Roofing + siding (windows/doors hidden). SQL 019–025 applied and verified on `gqqvxzxzuaevsuwazaqx`. New team-size pricing with a 14-day Stripe trial; Free and Pay As You Go retired. Stripe is still **test mode**. Remaining launch gates: signed-in browser QA, email sender, live Stripe, final name/domain.
**Last session:** 2026-12-07 — Claude Code for Connor
**Repo:** https://github.com/cyphercryptic/roof-viz · **History:** [HANDOFF_LOG.md](HANDOFF_LOG.md)
**Branch:** `main` and `integration/unified-viz` point at the same code. Pushing `main` deploys production.

## Start here (next session)
1. **Signed-in QA on the live site** (Connor has seen the public site and likes it; adjustments to come):
   - *Test Company* (Company plan, comped to 2027-06-30): Roofing / Siding / Roof + Siding renders, gallery, share link, PDF, analytics, team invite.
   - *Bar 9 Roofing* (no plan): billing page → **Start free trial** → Stripe test card `4242 4242 4242 4242` → confirm the webhook moves it to `trialing` and renders unlock. This is the first real test of the trial + webhook path.
   - Budget a few cents per render; the Gemini account is **prepaid**.
2. Check the Supabase Auth Site URL / redirect allowlist for `roof-viz.vercel.app` and the signup → confirm → onboarding flow with a controlled account.
3. Decide the final name/domain (unblocks email sender + `NEXT_PUBLIC_SITE_URL`), then email and live Stripe (create live prices at $49/$149/$349).

## Open items
- [ ] Signed-in browser QA (above). Nothing logged-in has been exercised in a browser since the cutover.
- [ ] Trial checkout + Stripe webhook end-to-end in test mode (never run live). Confirm the Stripe test webhook endpoint points at `https://roof-viz.vercel.app/api/billing/webhook`.
- [ ] Test Company still has an old **test-mode** Stripe subscription on the retired $99 Pro price. If Stripe sends it an event, the webhook can't map the old price and will fail/retry. Harmless in test mode; cancel that test subscription in Stripe if it gets noisy.
- [ ] Remove `SUPABASE_ACCESS_TOKEN` from Doppler `roofviz/dev` and delete the token in Supabase after QA (it expires ~2026-12-14 regardless). Access-log review for the old leaked key was not done.
- [ ] Known render behaviors (`gemini-3.1-flash-image`): Dutch lap renders like plain lap; one siding render added small windows to a garage door. Re-test with real customer photos; consider a swatch image per siding line.
- [ ] Configure application email (`RESEND_API_KEY`, verified `EMAIL_FROM`); production has neither. Supabase Auth email is separate (default SMTP ≈2/hr).
- [ ] Live Stripe: live products/prices (Solo $49, Team $149, Company $349; Enterprise by hand), live keys + webhook secret, test checkout/cancel/renewal.
- [ ] Enterprise is "talk to us" only: set it up by hand in Stripe on the `STRIPE_PRICE_BUSINESS_PRO` product (renamed "ExteriorViz Enterprise"), with a custom price if needed. The webhook only maps the configured price ID.
- [ ] Concurrency checks (quota/invite/billing races), duplicate-import uniqueness, Unicode PDF font — unchanged.
- [ ] Window user migration: likely unnecessary (windows/doors hidden, no contractor customers). Confirm the 2 Window tenants are test accounts, then drop this item.
- [ ] Choose final branding/custom URL.

## Last session (2026-12-07, Claude Code for Connor)

One long session: credential cleanup → database cutover → production switch → new pricing.

- **Credentials:** Connor made a Roof-scoped management token (Read-only + Auth Signing Keys: Read-write, 7-day expiry) in Doppler `roofviz/dev`. Legacy HS256 signing key revoked (not deleted); the old leaked key is now refused (401) by REST, Auth and Storage, while the new keys work. Details in [CREDENTIAL-ROTATION.md](CREDENTIAL-ROTATION.md).
- **Cutover:** backup → Connor ran 019–024 one at a time, each verified → `integration/unified-viz` merged into `main` → production Ready. Found and dropped a hand-made storage policy (`Allow authenticated access`, FOR ALL) that let any signed-in user read/write/delete any company's private photos and renders. Data counts unchanged. Details under "Cutover" below.
- **Pricing (Connor's call):** plans now differ by team size with generous allowances; Free and Pay As You Go removed.

  | Plan (internal key) | Price | Users | Renders/mo |
  |---|---|---|---|
  | Solo (`starter`) | $49 | 1 | 200 |
  | Team (`pro`) | $149 | 5 | 750 |
  | Company (`business`) | $349 | 15 | 2,000 |
  | Enterprise (`business_pro`) | custom, talk to us | unlimited | 5,000 cap |

  Every plan gets share links, PDF proposals and analytics; only Enterprise gets white-label. First subscription per company gets a 14-day Stripe trial (card required). `'free'` now means **no plan**: new companies start `free/incomplete/0` and a canceled subscription goes to `free/canceled/0`, with no access either way. Migration `025_team_size_pricing.sql` mirrors seats, sharing and the default in SQL; Connor ran it and it was verified. New Stripe **test** prices were created on the existing products (renamed "ExteriorViz Solo/Team/Company/Enterprise"), and Doppler `roofviz` dev+prd and Vercel (all environments) were updated with them. Production deployed on `535839c`; the live home page shows the new plans.
- **Verified:** typecheck, lint, `npm test` 69/69, PGlite DB suite 39/39 (2 new 025 checks), live public routes 200 and auth-only APIs 401, live pricing copy. **Not verified:** any signed-in screen, a real trial checkout, the webhook with the new prices. The two sensitive Vercel `STRIPE_PRICE_BUSINESS` entries can't be read back; their update timestamps changed.
- Pay As You Go/metering code is still in the repo, dormant (no plan can select it). Remove it later if it's never coming back.

## Cutover (2026-12-07, Claude Code for Connor)

- Backup first: every PostgREST table + storage inventory exported to `~/Viz Merge/backups/roof-pre-cutover-2026-12-07/` (gitignored in the home repo; contains customer data). No pg_dump available on this machine.
- Pre-check (read-only via management API `database/query/read-only`): 017 trigger and 018 (private media buckets, no blanket share policy, legacy ledger) already present; nothing from 019+.
- Connor ran 019, 020, 021, an extra `DROP POLICY "Allow authenticated access" ON storage.objects`, 022, 023, 024 in the SQL Editor; each verified before the next. The dropped policy was hand-made (not in any migration), `FOR ALL` to any authenticated user on every bucket — cross-tenant read/write/delete of private photos and renders. Every browser-side storage call in the app was checked against the remaining tenant-scoped policies first.
- After 024: counts unchanged (2 tenants / 2 profiles / 84 products / 30 visualizations / 19 usage / 1 share), no null styles, all photo paths intact, no anon/authenticated access to profiles INSERT, visualizations UPDATE/DELETE, the Stripe ledger or metering tables.
- Promotion: production/preview env names identical; production branch `main`. Merged `integration/unified-viz` into `main` (clean, tree identical to branch) and pushed → deployment `roof-rfapmbjes` Ready on `485694a`. Live: `/`, `/login`, `/signup` 200; `/visualize` 307; `/api/billing/usage` and `/api/analytics` 401; landing shows ExteriorViz + siding copy.
- Not done: any signed-in browser check, render, share, PDF, Stripe webhook test, Auth redirect allowlist check.

## Gotchas (durable)
- **Plan keys vs names:** the database and Stripe metadata use `starter/pro/business/business_pro`; customers see Solo/Team/Company/Enterprise. `'free'` = no plan (no access). The prices and limits live in `src/lib/stripe.ts` (`PLANS`), the billing page mirrors them in its own list (kept separate so the Stripe SDK stays out of the browser), seat limits and sharing are also enforced in SQL (025). Change all three together.
- **Pushing `main` deploys production.** Work on a branch and merge when ready.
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
