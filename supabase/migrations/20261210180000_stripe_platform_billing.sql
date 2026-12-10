/*
# Stripe platform billing (on hold until webhook + secrets are configured)

- Links tenants to Stripe customers/subscriptions
- Stores subscription invoice + UBL export metadata
- RPCs for owners (list/download) and super admin accounting export
*/

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text;

CREATE UNIQUE INDEX IF NOT EXISTS tenants_stripe_customer_id_uidx
  ON public.tenants (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.platform_subscription_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  stripe_invoice_id text NOT NULL,
  stripe_customer_id text,
  plan text,
  billing_interval text,
  amount_excl_eur numeric(12, 2),
  amount_incl_eur numeric(12, 2),
  vat_amount_eur numeric(12, 2),
  currency text NOT NULL DEFAULT 'eur',
  ubl_storage_path text,
  peppol_status text NOT NULL DEFAULT 'skipped',
  peppol_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_subscription_invoices_stripe_invoice_id_key UNIQUE (stripe_invoice_id),
  CONSTRAINT platform_subscription_invoices_peppol_status_check
    CHECK (peppol_status IN ('skipped', 'queued', 'sent', 'failed'))
);

CREATE INDEX IF NOT EXISTS platform_subscription_invoices_tenant_created_idx
  ON public.platform_subscription_invoices (tenant_id, created_at DESC);

ALTER TABLE public.platform_subscription_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_subscription_invoices_tenant_select" ON public.platform_subscription_invoices;
CREATE POLICY "platform_subscription_invoices_tenant_select" ON public.platform_subscription_invoices
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tm.tenant_id
      FROM public.tenant_memberships tm
      WHERE tm.user_id = auth.uid()
        AND tm.role IN ('owner', 'dispatcher')
    )
  );

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'platform-invoices',
  'platform-invoices',
  false,
  5242880,
  ARRAY['application/xml', 'text/xml']::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "platform_invoices_owner_read" ON storage.objects;
CREATE POLICY "platform_invoices_owner_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'platform-invoices'
    AND (storage.foldername(name))[1] IN (
      SELECT tm.tenant_id::text
      FROM public.tenant_memberships tm
      WHERE tm.user_id = auth.uid()
        AND tm.role = 'owner'
    )
  );

-- Allow Peppol endpoint on billing settings for all plans (FreightWay subscription invoices).
CREATE OR REPLACE FUNCTION public.save_tenant_billing_settings(
  p_company_legal_name text DEFAULT NULL,
  p_company_vat text DEFAULT NULL,
  p_bookkeeping_email text DEFAULT NULL,
  p_peppol_endpoint_id text DEFAULT NULL,
  p_peppol_scheme text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN RAISE EXCEPTION 'No tenant membership'; END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only owners can update billing settings';
  END IF;

  INSERT INTO public.tenant_billing_settings (
    tenant_id, company_legal_name, company_vat, bookkeeping_email, peppol_endpoint_id, peppol_scheme, updated_at
  )
  VALUES (
    v_tenant,
    nullif(trim(p_company_legal_name), ''),
    nullif(trim(p_company_vat), ''),
    nullif(trim(p_bookkeeping_email), ''),
    nullif(trim(p_peppol_endpoint_id), ''),
    nullif(trim(coalesce(p_peppol_scheme, '0208')), ''),
    now()
  )
  ON CONFLICT (tenant_id) DO UPDATE SET
    company_legal_name = EXCLUDED.company_legal_name,
    company_vat = EXCLUDED.company_vat,
    bookkeeping_email = EXCLUDED.bookkeeping_email,
    peppol_endpoint_id = EXCLUDED.peppol_endpoint_id,
    peppol_scheme = coalesce(EXCLUDED.peppol_scheme, tenant_billing_settings.peppol_scheme),
    updated_at = now();

  RETURN public.get_tenant_billing_settings();
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_platform_invoices()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_rows jsonb;
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  IF NOT public.auth_user_has_tenant_role(
    v_tenant,
    ARRAY['owner', 'dispatcher']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      i.id,
      i.stripe_invoice_id,
      i.plan,
      i.billing_interval,
      i.amount_excl_eur,
      i.amount_incl_eur,
      i.vat_amount_eur,
      i.currency,
      i.ubl_storage_path IS NOT NULL AS has_ubl,
      i.peppol_status,
      i.created_at
    FROM public.platform_subscription_invoices i
    WHERE i.tenant_id = v_tenant
    ORDER BY i.created_at DESC
    LIMIT 24
  ) r;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_platform_invoice_ubl_download(p_invoice_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_path text;
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only owners can download platform invoices';
  END IF;

  SELECT i.ubl_storage_path INTO v_path
  FROM public.platform_subscription_invoices i
  WHERE i.id = p_invoice_id AND i.tenant_id = v_tenant;

  IF v_path IS NULL OR v_path = '' THEN
    RAISE EXCEPTION 'UBL not available for this invoice';
  END IF;

  RETURN jsonb_build_object('path', v_path);
END;
$$;

CREATE OR REPLACE FUNCTION public.super_admin_accounting_export(p_days integer DEFAULT 90)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows jsonb;
BEGIN
  IF NOT public.auth_is_super_admin() THEN
    RAISE EXCEPTION 'Super admin required';
  END IF;

  SELECT coalesce(jsonb_agg(row_to_json(x) ORDER BY x.invoice_date DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      i.created_at::date AS invoice_date,
      t.name AS tenant_name,
      bs.company_vat AS buyer_vat,
      i.stripe_invoice_id,
      i.plan,
      i.billing_interval,
      i.amount_excl_eur,
      i.vat_amount_eur,
      i.amount_incl_eur,
      i.peppol_status,
      i.ubl_storage_path
    FROM public.platform_subscription_invoices i
    JOIN public.tenants t ON t.id = i.tenant_id
    LEFT JOIN public.tenant_billing_settings bs ON bs.tenant_id = i.tenant_id
    WHERE i.created_at >= now() - make_interval(days => greatest(p_days, 1))
    ORDER BY i.created_at DESC
    LIMIT 5000
  ) x;

  RETURN v_rows;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_my_platform_invoices() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_platform_invoice_ubl_download(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_accounting_export(integer) TO authenticated;

REVOKE ALL ON TABLE public.platform_subscription_invoices FROM anon;