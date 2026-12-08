/*
# Milestone B — CMR boxes 1–24 (legal_data JSON), address book, status extension, duplicate draft
*/

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS legal_data jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Status values: repo baseline uses text + CHECK. If your DB uses enum public.ecmr_status,
-- run 20261208165500_ecmr_status_enum_milestone_b.sql first, then skip the CHECK block below.
ALTER TABLE public.ecmrs DROP CONSTRAINT IF EXISTS ecmrs_status_check;
ALTER TABLE public.ecmrs ADD CONSTRAINT ecmrs_status_check CHECK (
  status::text IN (
    'Draft',
    'Planned',
    'Loading',
    'In Transit',
    'Loaded',
    'Unloading',
    'Unloaded',
    'Completed',
    'Signed',
    'Discrepancy'
  )
);

CREATE TABLE IF NOT EXISTS public.cmr_party_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  party_role text NOT NULL CHECK (party_role IN ('sender', 'consignee', 'carrier')),
  name text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  vat_eori text NOT NULL DEFAULT '',
  license_permit text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cmr_party_addresses_tenant_role_idx
  ON public.cmr_party_addresses (tenant_id, party_role, created_at DESC);

ALTER TABLE public.cmr_party_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_cmr_party_addresses_all" ON public.cmr_party_addresses;
CREATE POLICY "tenant_cmr_party_addresses_select" ON public.cmr_party_addresses
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

CREATE POLICY "tenant_cmr_party_addresses_insert" ON public.cmr_party_addresses
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

CREATE POLICY "tenant_cmr_party_addresses_delete" ON public.cmr_party_addresses
  FOR DELETE TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

GRANT SELECT, INSERT, DELETE ON public.cmr_party_addresses TO authenticated;

REVOKE UPDATE ON public.ecmrs FROM authenticated;
GRANT UPDATE (
  status,
  updated_at,
  reference_number,
  truck_license_plate,
  trailer_license_plate,
  driver_name,
  cargo_details,
  legal_data
) ON public.ecmrs TO authenticated;

REVOKE INSERT ON public.ecmrs FROM authenticated;
GRANT INSERT (
  tenant_id,
  reference_number,
  truck_license_plate,
  trailer_license_plate,
  driver_name,
  status,
  cargo_details,
  document_url,
  location_lat,
  location_lng,
  legal_data
) ON public.ecmrs TO authenticated;

CREATE OR REPLACE FUNCTION public.duplicate_ecmr(p_ecmr_id uuid)
RETURNS SETOF public.ecmrs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src public.ecmrs;
  v_row public.ecmrs;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_src FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(
    v_src.tenant_id,
    ARRAY['owner', 'dispatcher']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.ecmrs (
    tenant_id,
    reference_number,
    truck_license_plate,
    trailer_license_plate,
    driver_name,
    status,
    cargo_details,
    legal_data
  )
  VALUES (
    v_src.tenant_id,
    v_src.reference_number || '-COPY',
    v_src.truck_license_plate,
    v_src.trailer_license_plate,
    v_src.driver_name,
    'Draft',
    v_src.cargo_details,
    v_src.legal_data
  )
  RETURNING * INTO v_row;

  RETURN NEXT v_row;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.duplicate_ecmr(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.duplicate_ecmr(uuid) TO authenticated;