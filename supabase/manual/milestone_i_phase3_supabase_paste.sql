-- Milestone I Phase 3 — paste this ENTIRE file in Supabase SQL Editor (Run once, top to bottom).
-- Do not run digest-only snippets first; helpers must exist before hash_verification_code.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.platform_secrets (
  key text PRIMARY KEY,
  value text NOT NULL
);

ALTER TABLE public.platform_secrets ENABLE ROW LEVEL SECURITY;

INSERT INTO public.platform_secrets (key, value)
VALUES ('verification_code_pepper', encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS verification_code text;

CREATE UNIQUE INDEX IF NOT EXISTS ecmrs_verification_code_hash_uidx
  ON public.ecmrs (verification_code_hash)
  WHERE verification_code_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ecmrs_verification_code_uidx
  ON public.ecmrs (verification_code)
  WHERE verification_code IS NOT NULL;

CREATE OR REPLACE FUNCTION public.freightway_verification_pepper()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT value FROM public.platform_secrets WHERE key = 'verification_code_pepper' LIMIT 1),
    'freightway-verification-pepper-rotate-in-production'
  );
$$;

REVOKE ALL ON FUNCTION public.freightway_verification_pepper() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.normalize_verification_code(p_code text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT upper(regexp_replace(trim(coalesce(p_code, '')), '[^0-9A-Za-z]', '', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.hash_verification_code(p_normalized text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT encode(
    extensions.digest(
      convert_to(
        public.normalize_verification_code(p_normalized) || ':' || public.freightway_verification_pepper(),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

REVOKE ALL ON FUNCTION public.hash_verification_code(text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.generate_verification_code26()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_alphabet text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_code text := '';
  v_i int;
BEGIN
  FOR v_i IN 1..26 LOOP
    v_code := v_code || substr(v_alphabet, 1 + floor(random() * 32)::int, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_ecmr_verification_code(p_ecmr_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.ecmrs;
  v_code text;
  v_hash text;
  v_attempts int := 0;
BEGIN
  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF v_row.verification_code IS NOT NULL AND length(v_row.verification_code) = 26 THEN
    RETURN v_row.verification_code;
  END IF;

  LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 24 THEN
      RAISE EXCEPTION 'Could not allocate verification code';
    END IF;
    v_code := public.generate_verification_code26();
    v_hash := public.hash_verification_code(v_code);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.ecmrs e WHERE e.verification_code_hash = v_hash);
  END LOOP;

  UPDATE public.ecmrs
  SET verification_code = v_code,
      verification_code_hash = v_hash,
      updated_at = now()
  WHERE id = p_ecmr_id;

  RETURN v_code;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ensure_ecmr_verification_code(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.public_track_payload_for_ecmr(v_row public.ecmrs)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_hash_prefix text;
BEGIN
  v_hash_prefix := left(coalesce(v_row.seal_export_hash, v_row.export_hash, ''), 16);

  IF v_row.sealed_at IS NOT NULL
     AND v_row.roadside_visible_until IS NOT NULL
     AND now() > v_row.roadside_visible_until THEN
    RETURN jsonb_build_object(
      'found', true,
      'mode', 'sealed_expired',
      'reference_number', v_row.reference_number,
      'official_cmr_number', v_row.official_cmr_number,
      'sealed_at', v_row.sealed_at,
      'export_hash_prefix', v_hash_prefix
    );
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'mode', 'live',
    'reference_number', v_row.reference_number,
    'official_cmr_number', v_row.official_cmr_number,
    'status', v_row.status::text,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at,
    'activated_at', v_row.activated_at,
    'immutable_at', v_row.immutable_at,
    'truck_license_plate', v_row.truck_license_plate,
    'place_of_delivery', coalesce(v_row.legal_data->>'box3PlaceOfDelivery', ''),
    'has_shipper_signature', v_row.signature_shipper IS NOT NULL,
    'has_carrier_signature', v_row.signature_carrier IS NOT NULL,
    'has_consignee_signature', v_row.signature_consignee IS NOT NULL,
    'export_hash_prefix', v_hash_prefix,
    'sealed_at', v_row.sealed_at,
    'roadside_visible_until', v_row.roadside_visible_until
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.public_track_payload_for_ecmr(public.ecmrs) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_track_payload_for_ecmr(public.ecmrs) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.public_lookup_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_normalized text;
  v_hash text;
  v_row public.ecmrs;
BEGIN
  v_normalized := public.normalize_verification_code(p_code);
  IF length(v_normalized) <> 26 THEN
    RETURN jsonb_build_object('found', false, 'error', 'invalid_code');
  END IF;

  v_hash := public.hash_verification_code(v_normalized);

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE verification_code_hash = v_hash
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN public.public_track_payload_for_ecmr(v_row);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.public_lookup_by_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_lookup_by_code(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.public_track_ecmr(p_lookup text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_lookup text := upper(trim(p_lookup));
BEGIN
  IF length(v_lookup) < 2 THEN
    RETURN jsonb_build_object('found', false, 'error', 'invalid_lookup');
  END IF;

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE upper(trim(reference_number)) = v_lookup
     OR (official_cmr_number IS NOT NULL AND upper(trim(official_cmr_number)) = v_lookup)
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN public.public_track_payload_for_ecmr(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.seal_ecmr_for_roadside(
  p_ecmr_id uuid,
  p_seal_export_hash text DEFAULT NULL,
  p_reset_roadside boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.ecmrs;
  v_hash text;
  v_first_seal boolean;
  v_code text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_row.tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  v_hash := lower(trim(coalesce(p_seal_export_hash, v_row.export_hash, '')));
  IF length(v_hash) >= 64 THEN
    v_hash := left(v_hash, 64);
  ELSE
    v_hash := NULL;
  END IF;

  v_first_seal := v_row.sealed_at IS NULL;

  IF v_first_seal THEN
    UPDATE public.ecmrs
    SET sealed_at = now(),
        roadside_visible_until = now() + interval '48 hours',
        seal_export_hash = coalesce(v_hash, seal_export_hash),
        updated_at = now()
    WHERE id = p_ecmr_id
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.ecmrs
    SET seal_export_hash = coalesce(v_hash, seal_export_hash),
        roadside_visible_until = CASE
          WHEN p_reset_roadside THEN greatest(coalesce(roadside_visible_until, now()), now() + interval '48 hours')
          ELSE roadside_visible_until
        END,
        updated_at = now()
    WHERE id = p_ecmr_id
    RETURNING * INTO v_row;
  END IF;

  v_code := public.ensure_ecmr_verification_code(p_ecmr_id);
  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;

  IF v_first_seal THEN
    PERFORM public.log_ecmr_audit_event(
      v_row.tenant_id,
      v_row.id,
      v_row.reference_number,
      'sealed',
      NULL,
      NULL,
      NULL,
      NULL,
      now()
    );
  END IF;

  RETURN jsonb_build_object(
    'sealed_at', v_row.sealed_at,
    'roadside_visible_until', v_row.roadside_visible_until,
    'seal_export_hash', v_row.seal_export_hash,
    'verification_code', v_row.verification_code
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seal_ecmr_for_roadside(uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seal_ecmr_for_roadside(uuid, text, boolean) TO authenticated;