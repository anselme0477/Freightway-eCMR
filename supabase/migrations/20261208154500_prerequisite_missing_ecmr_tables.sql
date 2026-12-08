/*
# Run this ONCE in Supabase SQL Editor BEFORE milestone_a_tenant_auth_rls_numbering
# if you get "relation ecmr_audit_logs does not exist" (or similar).

Creates missing e-CMR helper tables from earlier repo migrations (idempotent).
Requires: public.tenants and public.ecmrs already exist (from your live app).
*/

CREATE TABLE IF NOT EXISTS public.ecmr_audit_logs (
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
  ON public.ecmr_audit_logs (reference_number, captured_at DESC);

CREATE TABLE IF NOT EXISTS public.ecmr_email_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('consignee', 'carrier')),
  email text NOT NULL,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ecmr_email_contacts_email_not_blank CHECK (length(trim(email)) > 3)
);

CREATE UNIQUE INDEX IF NOT EXISTS ecmr_email_contacts_role_email_key
  ON public.ecmr_email_contacts (role, lower(email));

CREATE INDEX IF NOT EXISTS ecmr_email_contacts_role_recent_idx
  ON public.ecmr_email_contacts (role, last_used_at DESC);

CREATE OR REPLACE FUNCTION public.touch_ecmr_email_contact(p_contact_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.ecmr_email_contacts
  SET last_used_at = now()
  WHERE id = p_contact_id;
$$;

REVOKE EXECUTE ON FUNCTION public.touch_ecmr_email_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.touch_ecmr_email_contact(uuid) TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.ecmr_email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ecmr_id uuid,
  reference_number text NOT NULL,
  recipient_role text NOT NULL CHECK (recipient_role IN ('consignee', 'carrier')),
  recipient_email text NOT NULL,
  delivery_status text NOT NULL CHECK (delivery_status IN ('shared', 'draft')),
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ecmr_email_log_sent_at_idx
  ON public.ecmr_email_log (sent_at DESC);