/*
  Supabase often installs pgcrypto in the extensions schema.
  Driver join codes and PIN RPCs need digest / gen_random_bytes / crypt from that schema.
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.hash_join_code(p_code text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT encode(
    extensions.digest(upper(trim(p_code)) || ':freightway-join-v1', 'sha256'),
    'hex'
  );
$$;

CREATE OR REPLACE FUNCTION public.generate_join_code_plain()
RETURNS text
LANGUAGE sql
SET search_path = public, extensions
AS $$
  SELECT upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8));
$$;

CREATE OR REPLACE FUNCTION public.set_driver_pin(p_pin text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.driver_pin_is_valid_format(p_pin) THEN
    RAISE EXCEPTION 'PIN must be 4 to 6 digits';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.user_id = auth.uid()
      AND m.role = 'driver'
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Only active drivers can set a PIN';
  END IF;

  INSERT INTO public.driver_credentials (user_id, pin_hash, pin_failed_attempts, pin_locked_until, must_set_pin, pin_updated_at)
  VALUES (auth.uid(), extensions.crypt(p_pin, extensions.gen_salt('bf')), 0, NULL, false, now())
  ON CONFLICT (user_id) DO UPDATE
  SET pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')),
      pin_failed_attempts = 0,
      pin_locked_until = NULL,
      must_set_pin = false,
      pin_updated_at = now(),
      updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_driver_pin(p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_creds public.driver_credentials%ROWTYPE;
  v_ok boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_creds FROM public.driver_credentials WHERE user_id = auth.uid();

  IF v_creds.user_id IS NULL OR v_creds.pin_hash IS NULL THEN
    RAISE EXCEPTION 'PIN not configured';
  END IF;

  IF v_creds.pin_locked_until IS NOT NULL AND v_creds.pin_locked_until > now() THEN
    RAISE EXCEPTION 'PIN locked. Try again later.';
  END IF;

  v_ok := v_creds.pin_hash = extensions.crypt(p_pin, v_creds.pin_hash);

  IF v_ok THEN
    UPDATE public.driver_credentials
    SET pin_failed_attempts = 0, pin_locked_until = NULL, updated_at = now()
    WHERE user_id = auth.uid();
    RETURN true;
  END IF;

  UPDATE public.driver_credentials
  SET pin_failed_attempts = pin_failed_attempts + 1,
      pin_locked_until = CASE
        WHEN pin_failed_attempts + 1 >= 5 THEN now() + interval '15 minutes'
        ELSE pin_locked_until
      END,
      updated_at = now()
  WHERE user_id = auth.uid();

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_driver_join_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_tenant uuid;
  v_plain text;
  v_hash text;
  v_try int := 0;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.tenant_join_codes
  SET revoked_at = now()
  WHERE tenant_id = v_tenant AND role = 'driver' AND revoked_at IS NULL;

  LOOP
    v_try := v_try + 1;
    IF v_try > 20 THEN
      RAISE EXCEPTION 'Could not generate join code';
    END IF;
    v_plain := public.generate_join_code_plain();
    v_hash := public.hash_join_code(v_plain);
    BEGIN
      INSERT INTO public.tenant_join_codes (tenant_id, role, code_hash, created_by, expires_at)
      VALUES (v_tenant, 'driver', v_hash, auth.uid(), now() + interval '365 days');
      RETURN v_plain;
    EXCEPTION WHEN unique_violation THEN
      CONTINUE;
    END;
  END LOOP;
END;
$$;