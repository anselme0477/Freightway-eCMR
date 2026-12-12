# FreightWay eCMR — agent guide

This file is the shared memory for humans and AI working on this repo. Update **Done** / **Next** when priorities change.

## Product

FreightWay CMR is a multi-module freight / eCMR web app: trips, driver signing flow, dispatcher dashboard, ESG reporting, and whistleblower reporting. Data is backed by **Supabase**; the UI talks to Postgres via the Supabase JS client and realtime where configured.

## Stack

| Layer | Choice |
|--------|--------|
| UI | React 18, TypeScript, Tailwind CSS |
| Build | Vite 5 (`npm run build` → `dist/`) |
| Backend | Supabase (Auth RLS, RPC, storage, migrations in `supabase/migrations/`) |
| i18n | `src/i18n/locales/*` (en, fr, de, nl, …) |
| PDF / QR | jspdf, qrcode, jsqr |

## Deploy & source of truth

| Environment | Role |
|-------------|------|
| **GitHub** `anselme0477/Freightway-eCMR`, branch **`main`** | Source of truth for code |
| **Vercel** project `freightway-e-cmr` | Builds from GitHub on push; output `dist` |
| **Supabase** | Database + storage; secrets via env vars |

### Environment variables (never commit values)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Set on **Vercel** (production) and locally in **`.env.local`** for `npm run dev`.

### Release ritual (before anything goes live)

1. `git pull` — match GitHub `main`
2. `git status` — know uncommitted work
3. `npm ci` then `npm run build` — must pass before push
4. User explicitly says **push** / **go live**
5. `git push origin main`
6. Confirm Vercel deployment **Ready** and commit matches GitHub

Do **not** push unless the user asks.

## Local commands

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # production build to dist/
npm run preview  # serve dist locally
```

## App structure

```
src/
  App.tsx                 # Hash routes + plan gating
  lib/
    supabase.ts           # Supabase client (VITE_* env)
    router.ts             # Hash-based routes
    useTenant.tsx         # Tenant + plan from Supabase
    theme.ts, emissions.ts
  components/AppHeader.tsx
  modules/
    trips/                # Default route — trip list / creation
    driver/               # Driver eCMR submit, sign, offline, share
    ecmr/                 # Core eCMR domain (store, PDF, QR, remote sync, audit)
    dashboard/            # Dispatcher KPIs, feed, notifications, QR scan
    esg/                  # ESG module (plan-gated)
    whistleblower/        # WB setup, inbox, public #report?slug=...
  i18n/
supabase/migrations/      # Schema: tenants, trips, ecmrs, whistleblower, audit, storage
```

## Routing (hash)

| Hash | Page | Plan |
|------|------|------|
| `#` / (empty) | Dispatcher dashboard | all |
| `#trips` | Tank trips (demo) | all |
| `#driver` | Driver | plus+ (trial included) |
| `#driver/sign` | Sign | plus+ |
| `#dashboard` | Dispatcher dashboard | all |
| `#esg` | ESG | plus+ |
| `#whistleblower` | Whistleblower admin | enterprise |
| `#settings` | Archive, billing, integrations | owner/dispatcher |
| `#super-admin` | Platform owner dashboard | `profiles.is_super_admin` |
| `#report?slug=…` | Public whistleblower report | ungated |

Plans: `trial` | `start` | `plus` | `pro` | `enterprise` — from `tenants.plan` via `TenantProvider` + `normalizePlan()`. Gates in `src/lib/planFeatures.ts`. See `docs/PLATFORM_BILLING.md`. Owner `set_plan` is disabled (super admin / billing webhooks).

**Tenant roles (company, not platform):** `admin` | `dispatch` | `driver` — company assigns admins in Settings → Team; admins get billing/archive/integrations; dispatch gets dashboard + driver roster; landing stays Driver vs Office only.

**Note:** Demo tenant id is fixed in `useTenant.tsx` (`TENANT_ID`). Multi-tenant auth may need product work later.

## Supabase

Migrations define tenants/trips, `ecmrs` + realtime, signatures, photos bucket, email contacts/log, audit logs, whistleblower tables/RPCs, and RLS restrictions.

Client sync lives mainly in `modules/ecmr/ecmrRemote.ts`, `EcmrStore.tsx`, and dashboard hooks such as `useLiveEcmrs.ts`.

## Status

### Done (baseline in repo)

- [x] Vite + React app with trips, driver, dashboard, ESG, whistleblower modules
- [x] Supabase client + migrations in repo
- [x] i18n, dark theme, plan-based module gating
- [x] eCMR: signatures, PDF, QR, email share, offline queue patterns, dispatcher feed/KPIs
- [x] Production build verified (`tsc -b && vite build`)

### Roadmap (approved A→H)

| Milestone | Focus | Status |
|-----------|--------|--------|
| **A** | Auth, tenant RLS, `YYYY-NNNNN` numbering, immutability | **Done** (see `docs/MILESTONE_A.md`) |
| **B** | CMR boxes 1–24, dispatcher create/duplicate | **Done** (see `docs/MILESTONE_B.md`) |
| **C** | Audit hash/IP, PDF v2 bilingual | **Done** (see `docs/MILESTONE_C.md`) |
| **D** | Driver offline hardening → Android | **Done** (see `docs/MILESTONE_D.md`) |
| **E** | `/track`, `/verify`, public pages | **Done** (see `docs/MILESTONE_E.md`) |
| **F** | BYO storage, GDPR staging TTL | **Done** (see `docs/MILESTONE_F.md`) |
| **G** | UBL/Peppol, billing tiers | **Done** (see `docs/MILESTONE_G.md`) |
| **H** | OCR import, Google Calendar | **Done** (see `docs/MILESTONE_H.md`) |

### Next (fill in with owner — edit this list each sprint)

- [x] Run `20261209000000_platform_plans_super_admin.sql` + promote super admin + smoke `#super-admin`
- [ ] Wire Stripe/Mollie → `platform_payment_events`
- [x] Enable pg_cron + daily `purge_expired_staging_files` cron (Milestone I ops)

## Conventions for AI edits

- Match existing module layout under `src/modules/<name>/`.
- Prefer extending `ecmr/` types and `EcmrStore` over duplicating order state.
- Keep user-facing strings in i18n locale files when adding copy.
- Minimize scope; run `npm run build` before recommending push.