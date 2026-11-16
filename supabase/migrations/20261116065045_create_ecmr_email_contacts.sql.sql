/*
# Save frequently used consignee and carrier email contacts

1. Purpose
   Drivers email the finalized e-CMR PDF to a consignee or carrier address. This
   table stores frequently used addresses so drivers can pick them from a
   dropdown instead of retyping them on every shipment.

2. New Tables
   - `ecmr_email_contacts`
     - `id` (uuid, primary key, auto-generated)
     - `role` (text, NOT NULL, CHECK in ('consignee', 'carrier')) — which party
       the address belongs to in the e-CMR email flow.
     - `email` (text, NOT NULL) — the contact email address.
     - `label` (text, NOT NULL, default '') — optional friendly name shown in
       the dropdown next to the address.
     - `created_at` (timestamptz, default now()) — when the contact was saved.
     - `last_used_at` (timestamptz, default now()) — when the contact was last
       picked, so the dropdown can list recently used addresses first.

3. Constraints and Indexes
   - Unique constraint on (role, lower(email)) so the same address cannot be
     saved twice for the same role (an address MAY be saved once as consignee
     and once as carrier).
   - Index on (role, last_used_at DESC) so the dropdown can efficiently load
     the most recently used contacts per role.

4. Security
   - RLS is ENABLED on `ecmr_email_contacts`.
   - This app intentionally has NO sign-in: it runs as a shared single-tenant
     tool (same access model as the existing `ecmrs` table). Policies are
     therefore scoped `TO anon, authenticated` with USING/WITH CHECK (true),
     which is the documented, intentional shared-access model for this app.
   - Grant SELECT, INSERT, DELETE only — contacts are immutable after save
     except through delete + re-save, and UPDATE is not granted at all.
   - No service_role grant is needed (no edge function touches this table).
   - `last_used_at` updates go through a SECURITY DEFINER function
     (`touch_ecmr_email_contact`) so the browser never writes it directly; the
     function is idempotent and grants EXECUTE to anon + authenticated.

5. Important Notes
   - The unique constraint uses lower(email): contact matching is
     case-insensitive, so "Ops@Company.com" and "ops@company.com" are the same
     contact.
   - The SECURITY DEFINER function has a fixed `SET search_path = public` and
     returns void; it updates only when the row exists (no error on a missing
     id, because the dropdown list may be stale).
*/

CREATE TABLE IF NOT EXISTS ecmr_email_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('consignee', 'carrier')),
  email text NOT NULL,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ecmr_email_contacts_email_not_blank CHECK (length(trim(email)) > 3)
);

CREATE UNIQUE INDEX IF NOT EXISTS ecmr_email_contacts_role_email_key
  ON ecmr_email_contacts (role, lower(email));

CREATE INDEX IF NOT EXISTS ecmr_email_contacts_role_recent_idx
  ON ecmr_email_contacts (role, last_used_at DESC);

ALTER TABLE ecmr_email_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ecmr_email_contacts FROM PUBLIC;
REVOKE ALL ON ecmr_email_contacts FROM anon, authenticated;

GRANT SELECT, INSERT, DELETE ON ecmr_email_contacts TO anon, authenticated;

DROP POLICY IF EXISTS "ecmr_email_contacts_select" ON ecmr_email_contacts;
CREATE POLICY "ecmr_email_contacts_select"
ON ecmr_email_contacts FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "ecmr_email_contacts_insert" ON ecmr_email_contacts;
CREATE POLICY "ecmr_email_contacts_insert"
ON ecmr_email_contacts FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "ecmr_email_contacts_delete" ON ecmr_email_contacts;
CREATE POLICY "ecmr_email_contacts_delete"
ON ecmr_email_contacts FOR DELETE
TO anon, authenticated
USING (true);

CREATE OR REPLACE FUNCTION touch_ecmr_email_contact(p_contact_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE ecmr_email_contacts
  SET last_used_at = now()
  WHERE id = p_contact_id;
$$;

REVOKE EXECUTE ON FUNCTION touch_ecmr_email_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION touch_ecmr_email_contact(uuid) TO anon, authenticated;
