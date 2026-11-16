/*
# Create GPS audit trail for e-CMR events

1. Purpose
   Provides a legal proof-of-location trail. The app records the driver's GPS
   position and timestamp whenever a legally relevant event happens:
   submitting an e-CMR, arriving at the loading or unloading location, and
   capturing a signature. Coordinates come from the browser's real
   navigator.geolocation API and are written once per event.

2. New Tables
   - `ecmr_audit_logs`
     - `id` (uuid, primary key, auto-generated)
     - `ecmr_id` (uuid, nullable) — related e-CMR row, when known.
     - `reference_number` (text, NOT NULL) — consignment reference.
     - `event` (text, NOT NULL, CHECK in ('submission', 'arrived_loading',
       'arrived_unloading', 'signature')) — which event was captured.
     - `role` (text, nullable) — signature role ('shipper', 'carrier',
       'consignee') for signature events, NULL otherwise.
     - `latitude` (double precision, nullable) — captured latitude; NULL when
       GPS was unavailable so the event is still timestamped.
     - `longitude` (double precision, nullable) — captured longitude.
     - `accuracy_m` (double precision, nullable) — GPS accuracy in metres as
       reported by the device, useful evidence of fix quality.
     - `captured_at` (timestamptz, NOT NULL) — when the driver triggered the
       event (device time), distinct from `created_at`.
     - `created_at` (timestamptz, NOT NULL, default now()) — server receive
       time.

3. Indexes
   - `ecmr_audit_logs_reference_idx` on (reference_number, captured_at DESC)
     so the trail for one consignment loads newest-first.

4. Security
   - RLS is ENABLED on `ecmr_audit_logs`.
   - Same intentional shared single-tenant access model as the other tables in
     this app (no sign-in): policies scoped `TO anon, authenticated` with
     USING/WITH CHECK (true), documented as the deliberate shared-access
     model for this fleet tool.
   - Grant SELECT and INSERT only. Audit entries are immutable — no UPDATE
     and no DELETE grant, so the legal trail cannot be altered from the
     browser. No service_role grant is needed (no edge function touches it).
*/

CREATE TABLE IF NOT EXISTS ecmr_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ecmr_id uuid,
  reference_number text NOT NULL,
  event text NOT NULL CHECK (event IN ('submission', 'arrived_loading', 'arrived_unloading', 'signature')),
  role text,
  latitude double precision,
  longitude double precision,
  accuracy_m double precision,
  captured_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ecmr_audit_logs_reference_idx
  ON ecmr_audit_logs (reference_number, captured_at DESC);

ALTER TABLE ecmr_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ecmr_audit_logs FROM PUBLIC;
REVOKE ALL ON ecmr_audit_logs FROM anon, authenticated;

GRANT SELECT, INSERT ON ecmr_audit_logs TO anon, authenticated;

DROP POLICY IF EXISTS "ecmr_audit_logs_select" ON ecmr_audit_logs;
CREATE POLICY "ecmr_audit_logs_select"
ON ecmr_audit_logs FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "ecmr_audit_logs_insert" ON ecmr_audit_logs;
CREATE POLICY "ecmr_audit_logs_insert"
ON ecmr_audit_logs FOR INSERT
TO anon, authenticated
WITH CHECK (true);
