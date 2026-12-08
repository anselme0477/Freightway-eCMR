/*
# Milestone C — audit hash chain, client IP / device metadata, export hash on ecmrs
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.ecmr_audit_logs
  ADD COLUMN IF NOT EXISTS payload_hash text,
  ADD COLUMN IF NOT EXISTS chain_hash text,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS device_id text,
  ADD COLUMN IF NOT EXISTS client_ip text;

CREATE INDEX IF NOT EXISTS ecmr_audit_logs_ecmr_chain_idx
  ON public.ecmr_audit_logs (ecmr_id, captured_at DESC, created_at DESC);

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS export_hash text,
  ADD COLUMN IF NOT EXISTS export_hash_at timestamptz;

CREATE OR REPLACE FUNCTION public.request_client_ip()
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  raw json;
  forwarded text;
BEGIN
  BEGIN
    raw := current_setting('request.headers', true)::json;
  EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
  END;
  IF raw IS NULL THEN
    RETURN NULL;
  END IF;
  forwarded := coalesce(raw->>'x-forwarded-for', raw->>'x-real-ip', raw->>'cf-connecting-ip');
  IF forwarded IS NULL OR forwarded = '' THEN
    RETURN NULL;
  END IF;
  RETURN trim(split_part(forwarded, ',', 1));
END;
$$;

CREATE OR REPLACE FUNCTION public.log_ecmr_audit_event(
  p_tenant_id uuid,
  p_ecmr_id uuid,
  p_reference_number text,
  p_event text,
  p_role text,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision,
  p_captured_at timestamptz,
  p_user_agent text DEFAULT NULL,
  p_device_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_payload jsonb;
  v_payload_hash text;
  v_prev_chain text;
  v_chain_hash text;
  v_ip text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_tenant_id IS NULL OR NOT (p_tenant_id IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'Not authorized for tenant';
  END IF;

  IF p_event NOT IN ('submission', 'arrived_loading', 'arrived_unloading', 'signature') THEN
    RAISE EXCEPTION 'Invalid audit event';
  END IF;

  v_payload := jsonb_build_object(
    'tenant_id', p_tenant_id,
    'ecmr_id', p_ecmr_id,
    'reference_number', p_reference_number,
    'event', p_event,
    'role', p_role,
    'latitude', p_latitude,
    'longitude', p_longitude,
    'accuracy_m', p_accuracy_m,
    'captured_at', p_captured_at
  );

  v_payload_hash := encode(digest(v_payload::text, 'sha256'), 'hex');

  SELECT chain_hash INTO v_prev_chain
  FROM public.ecmr_audit_logs
  WHERE reference_number = p_reference_number
  ORDER BY captured_at DESC, created_at DESC
  LIMIT 1;

  v_chain_hash := encode(
    digest(coalesce(v_prev_chain, '') || v_payload_hash, 'sha256'),
    'hex'
  );

  v_ip := public.request_client_ip();

  INSERT INTO public.ecmr_audit_logs (
    tenant_id,
    ecmr_id,
    reference_number,
    event,
    role,
    latitude,
    longitude,
    accuracy_m,
    captured_at,
    payload_hash,
    chain_hash,
    user_agent,
    device_id,
    client_ip
  )
  VALUES (
    p_tenant_id,
    p_ecmr_id,
    p_reference_number,
    p_event,
    p_role,
    p_latitude,
    p_longitude,
    p_accuracy_m,
    p_captured_at,
    v_payload_hash,
    v_chain_hash,
    left(coalesce(p_user_agent, ''), 512),
    left(coalesce(p_device_id, ''), 128),
    v_ip
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_ecmr_audit_event(
  uuid, uuid, text, text, text, double precision, double precision, double precision, timestamptz, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_ecmr_audit_event(
  uuid, uuid, text, text, text, double precision, double precision, double precision, timestamptz, text, text
) TO authenticated;

REVOKE INSERT ON public.ecmr_audit_logs FROM authenticated;

CREATE OR REPLACE FUNCTION public.set_ecmr_export_hash(p_ecmr_id uuid, p_export_hash text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT (v_row.tenant_id IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF length(coalesce(p_export_hash, '')) < 64 THEN
    RAISE EXCEPTION 'Invalid export hash';
  END IF;

  UPDATE public.ecmrs
  SET export_hash = p_export_hash,
      export_hash_at = now(),
      updated_at = now()
  WHERE id = p_ecmr_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_ecmr_export_hash(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_ecmr_export_hash(uuid, text) TO authenticated;