/*
# Log sent finalized e-CMR PDF emails

1. Purpose
   Every time a driver emails the finalized e-CMR PDF to a consignee or
   carrier, the app records the send. The email modal's new History tab lists
   these entries with timestamps, recipient addresses and delivery status.

2. New Tables
   - `ecmr_email_log`
     - `id` (uuid, primary key, auto-generated)
     - `ecmr_id` (uuid, nullable) — the e-CMR the PDF belongs to; nullable so
       history still records if the order row is unavailable.
     - `reference_number` (text, NOT NULL) — consignment reference shown in
       the history list.
     - `recipient_role` (text, NOT NULL, CHECK in ('consignee', 'carrier')).
     - `recipient_email` (text, NOT NULL) — address the PDF was sent to.
     - `delivery_status` (text, NOT NULL, CHECK in ('shared', 'draft')) —
       'shared' = handed to the device share sheet with the PDF attached;
       'draft' = PDF downloaded and a prefilled email draft opened, so the
       driver attaches and sends manually.
     - `sent_at` (timestamptz, NOT NULL, default now()).

3. Indexes
   - `ecmr_email_log_sent_at_idx` on (sent_at DESC) so the history tab loads
     the most recent sends first.

4. Security
   - RLS is ENABLED on `ecmr_email_log`.
   - Same intentional shared single-tenant access model as `ecmrs` and
     `ecmr_email_contacts` (this app has no sign-in): policies scoped
     `TO anon, authenticated` with USING/WITH CHECK (true).
   - Grant SELECT and INSERT only. History entries are immutable — no UPDATE
     and no DELETE grant, so the audit trail cannot be altered from the
     browser. No service_role grant is needed (no edge function touches it).
*/

CREATE TABLE IF NOT EXISTS ecmr_email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ecmr_id uuid,
  reference_number text NOT NULL,
  recipient_role text NOT NULL CHECK (recipient_role IN ('consignee', 'carrier')),
  recipient_email text NOT NULL,
  delivery_status text NOT NULL CHECK (delivery_status IN ('shared', 'draft')),
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ecmr_email_log_sent_at_idx
  ON ecmr_email_log (sent_at DESC);

ALTER TABLE ecmr_email_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ecmr_email_log FROM PUBLIC;
REVOKE ALL ON ecmr_email_log FROM anon, authenticated;

GRANT SELECT, INSERT ON ecmr_email_log TO anon, authenticated;

DROP POLICY IF EXISTS "ecmr_email_log_select" ON ecmr_email_log;
CREATE POLICY "ecmr_email_log_select"
ON ecmr_email_log FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "ecmr_email_log_insert" ON ecmr_email_log;
CREATE POLICY "ecmr_email_log_insert"
ON ecmr_email_log FOR INSERT
TO anon, authenticated
WITH CHECK (true);
