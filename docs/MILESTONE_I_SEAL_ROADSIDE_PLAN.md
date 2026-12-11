# Milestone I — Seal, roadside view & public verify (plan for owner confirmation)

**Status:** Confirmed by owner (Dec 2025). **Phase 1 implemented** in app (`main`, pending deploy).  
**Aligns with:** Milestones C (hash, audit), E (track/verify), F (48h staging purge).  
**Does not replace:** Full `ecmrs` data for tenants (dispatch, archive, ESG). Public layer only is time-boxed.

---

## Product decisions (locked from your answers)

| # | Decision |
|---|----------|
| Seal trigger | **Both** automatic and manual (details below). |
| Tenant data | **Full eCMR stays** in the app/database for the carrier after seal; only **public** track narrows after 48h. |
| Phasing | **Phase 1 → 2 → 3** (integrity, roadside window, codes/QR). |
| 48h clock | **Starts at seal time** (recommended — see §2). |

---

## §1 — Seal trigger (recommended UX)

### Why both auto + manual

- **Auto** — dispatchers forget; roadside QR should work without an extra click once the CMR is truly “closed”.
- **Manual** — some firms want to seal **before** the last signature (e.g. interim PDF) or **re-seal** after a correction export (with guardrails).

### Recommended rules

1. **Manual “Seal for verification”** (dispatcher drawer, owner/dispatcher only)  
   - Visible when e-CMR is saved remotely (`id` UUID) and not yet sealed.  
   - **Confirmation modal** (first time per tenant + every time if status &lt; “ready to seal”):  
     - *“This fixes the public roadside view for 48 hours and records the verification fingerprint. Your team keeps full access in FreightWay. Continue?”*  
   - On confirm → seal RPC → set `sealed_at`, `roadside_visible_until = sealed_at + 48h`, generate verification code (Phase 3), hash PDF if export runs in same action.

2. **Auto-seal on PDF download** (dispatcher **Download PDF** / first export that calls `set_ecmr_export_hash`)  
   - Only if **“ready to seal”** predicate passes (configurable default):  
     - `immutable_at` set **or** status in `completed` / equivalent **or** all three signature fields present (tenant setting later).  
   - **One-time per e-CMR:** if already sealed, **do not** reset 48h silently.  
   - If already sealed and user exports again → **second modal**:  
     - *“This e-CMR is already sealed ({{date}}). A new PDF may change the fingerprint. Update seal?”* → **Update seal** (new hash, optional reset 48h only if you choose; default: **update hash only, keep original roadside_until** unless owner opts “extend roadside”).  
   - If **not** “ready to seal” → export works as today **without** seal; optional subtle hint: “Seal when ready for roadside QR.”

3. **Driver “End of duty”**  
   - **Does not start** the 48h clock (operational only). Avoids clock running while dispatch has not exported/sealed.

4. **Trial / demo**  
   - Same behaviour so marketing matches production.

**Your confirm:** Accept modals above, or shorter copy — we implement EN first + i18n keys.

---

## §2 — 48-hour clock: seal time (not duty completed)

| Option | Pros | Cons |
|--------|------|------|
| **Seal time** ✓ | Matches “document fixed”; aligns with PDF fingerprint; clear for police | Dispatcher must seal/export |
| Duty completed | Tied to driver ops | Multiple duties per CMR; may seal before PDF exists; ambiguous legally |

**Plan:** `roadside_visible_until = sealed_at + interval '48 hours'` (tenant archive TTL can stay separate for staging files).

After 48h, **public** `#track` / code lookup returns **sealed-expired** payload; **authenticated** users see full e-CMR unchanged.

---

## §3 — Phase 1 — Integrity & trust (ship first)

**Goal:** One truth for verification — **SHA-256 of PDF bytes**.

**Shipped (code):** `buildEcmrPdfWithStableHash` (fixed-point footer), `#verify` PDF drop + client `crypto.subtle`, `vercel.json` `Referrer-Policy: no-referrer`. Rows exported before Phase 1 used JSON hash — re-export PDF once.

| Task | Detail |
|------|--------|
| P1.1 | `computeEcmrPdfExportHash(ArrayBuffer)`; generate PDF, hash bytes, print hash in footer, `set_ecmr_export_hash`. |
| P1.2 | Migration note: old rows = JSON hash; verify accepts both or “re-export once” banner in drawer. |
| P1.3 | `VerifyPage`: file drop → `crypto.subtle.digest` → compare to server hash (by ref or code in Phase 3). |
| P1.4 | `vercel.json`: `Referrer-Policy: no-referrer`. |
| P1.5 | Smoke: download PDF → verify drop matches; footer hex matches DB. |

**Exit criteria:** Dispatcher can prove PDF integrity without uploading file to server.

---

## §4 — Phase 2 — Roadside window + seal RPC

**Goal:** 48h rich public track; then graceful expired + drop-PDF UX.

**Shipped (code):** migration `20261211000000_milestone_i_phase2_seal_roadside.sql`, drawer seal + auto-seal on PDF, `#track` `sealed_expired` mode. **Requires SQL apply on Supabase** (see `docs/MILESTONE_I_PHASE2.md`).

### Database (migration)

```text
ecmrs (or ecmr_seals 1:1):
  sealed_at timestamptz NULL
  roadside_visible_until timestamptz NULL
  seal_export_hash text NULL          -- copy at seal; may match export_hash
  verification_code_hash text NULL    -- Phase 3
```

RPCs:

- `seal_ecmr_for_roadside(p_ecmr_id, p_reset_roadside boolean default false)` — auth dispatcher; sets timestamps; audit log event `sealed`.  
- Update `public_track_ecmr`: if `sealed_at` and `now() > roadside_visible_until` → `mode: sealed_expired` + `sealed_at` + hash prefix; else current rich payload if within window or not sealed (pre-seal: current behaviour or reduced — **pre-seal track unchanged** for backward compatibility).  
- Schedule `purge_expired_staging_files()` daily (Supabase cron / manual runbook).

### UI

- Drawer: **Seal for verification** + status chip “Roadside until …”.  
- `TrackPage`: branch on `sealed_expired` → your copy + link to verify with drop zone.  
- i18n: EN + DE/FR/NL priority.

**Exit criteria:** Scan QR within 48h → rich track; after 48h → sealed message, no 404; tenant still sees full CMR in dashboard.

---

## §5 — Phase 3 — 26-char code & QR

**Goal:** Non-guessable public lookup; QR points to verify/track by code.

**Shipped (code):** `#v?c=`, `public_lookup_by_code`, PDF QR, migration `20261211120000`. See `docs/MILESTONE_I_PHASE3.md`.

| Task | Detail |
|------|--------|
| P3.1 | `generateVerificationCode26()` Crockford; store `verification_code_hash` (HMAC or SHA-256 with server pepper in Edge/DB). |
| P3.2 | PDF footer + QR: `https://freightway.eu/#v?c=XXXX-…` (normalize input). |
| P3.3 | RPC `public_lookup_by_code(p_code)` → same track/sealed logic; **rate limit** (Phase 4 or Vercel WAF). |
| P3.4 | Deprecate advertising full hash in QR; keep `#verify?ref&hash` for power users. |

**Exit criteria:** Police scan code → track or expired seal screen; code not enumerable.

---

## §6 — Phase 4 — Hardening (after 1–3)

- Rate limits on `public_track_ecmr`, `public_verify_ecmr`, `public_lookup_by_code`.  
- Default new tenants: `archive_mode = gdpr_staging` (not `legacy_public`).  
- Super-admin metric: % sealed, staging purge last run.  
- Optional enterprise: external timestamp (TSA) — backlog.

**Shipped (code):** migration `20261211180000_milestone_i_phase4_hardening.sql`, UI rate-limit copy, super-admin KPIs. See `docs/MILESTONE_I_PHASE4.md`.

**Billing (parallel track):** FreightWay Stripe test → Payment Links → live when BE VAT ready — unchanged by Milestone I.

---

## §7 — Implementation order & estimates

| Phase | Order | Rough effort | Depends on |
|-------|-------|--------------|------------|
| I-1 Integrity | 1 | 4–6 days | — |
| I-2 Seal + 48h track | 2 | 5–8 days | I-1 hash |
| I-3 Codes + QR | 3 | 4–6 days | I-2 seal RPC |
| I-4 Hardening | 4 | ongoing | I-3 |

Each phase: `npm run build`, migration in SQL Editor, smoke doc section, **no push** until you say **PUSH**.

---

## §8 — What you confirm (reply in chat)

Copy/adapt:

```text
I confirm Milestone I plan:
- Seal: auto on PDF when ready + manual button with modals as described [ yes / tweak: ___ ]
- 48h starts at seal time [ yes ]
- Full eCMR for tenant after seal [ yes ]
- Phases 1 → 2 → 3 then 4 [ yes ]
- Start implementation: Phase 1 [ go / wait ]
```

---

## §9 — Marketing line (when Phase 2 is live)

*“FreightWay seals your e-CMR with a SHA-256 fingerprint. Roadside officers get 48 hours of live status from the QR; after that, authenticity is proven by the PDF you keep — verified in the browser without uploading the file.”*

Legal/comptable review of wording for BE/EU still your responsibility.