# Project memory

## Product intent & audience

- Full-stack responsive web app combining three EU-regulatory modules: e-CMR tracking, CSRD carbon calculator, and an EU-compliant whistleblower portal.
- Multi-language support (specific languages TBD).
- Primary users: dispatchers (monitor live e-CMR records) and drivers (submit e-CMR data); downstream users likely include compliance/ESG staff and general employees for the other modules.

## Brand personality & voice

- Compliance/regulatory context implies a professional, trustworthy, precise tone.
- No explicit brand voice defined yet.

## Visual design & UX direction

- Responsive web application built with Vite + React.
- Dispatcher dashboard loads e-CMR records live and surfaces status updates in real time.
- Driver-facing form submits e-CMR entry data.
- No aesthetic, color, typography, or component details inferred yet.

## Decisions, constraints & rationale

- Backend: Supabase (Postgres + RLS + Realtime).
- `ecmrs` table created with fields used by current driver/dispatcher views: reference, vehicle, driver, status, cargo, document, location, signature, plus timestamps.
- No-login/shared access model currently; RLS grants shared read access app-wide.
- Privilege model: read + insert + update allowed; DELETE blocked.
  - INSERT restricted to fields the driver form actually submits.
  - UPDATE restricted to status and operational timestamp fields.
- Strict status validation enforced at the DB level.
- Indexes: newest-first ordering and status/search lookups.
- `updated_at` managed automatically.
- Realtime enabled on `ecmrs` with full-row update payloads so the dispatcher dashboard receives live changes.

## Open questions & assumptions

- Authentication is not yet implemented; current shared/no-login RLS policies will need revision when auth is introduced.
- Target UI languages for multi-language support are unspecified.
- CSRD carbon calculator and whistleblower portal modules are not yet implemented; EU directive/standard specifics (e.g., CSRD reporting scope, EU Whistleblower Directive 2019/1937) need confirmation.
- Whistleblower portal likely requires stricter anonymity/isolation guarantees than the shared e-CMR model.