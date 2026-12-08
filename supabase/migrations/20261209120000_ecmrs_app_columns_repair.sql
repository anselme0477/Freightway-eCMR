/*
# Repair — add ecmrs columns required by the current app (safe, idempotent)

Run in SQL Editor if saves fail with "column ecmrs.<name> does not exist".
*/

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id),
  ADD COLUMN IF NOT EXISTS official_cmr_number text,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS immutable_at timestamptz,
  ADD COLUMN IF NOT EXISTS legal_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS export_hash text,
  ADD COLUMN IF NOT EXISTS export_hash_at timestamptz;

-- Backfill tenant_id for legacy rows (demo tenant from seed migrations)
UPDATE public.ecmrs
SET tenant_id = '00000000-0000-0000-0000-000000000001'
WHERE tenant_id IS NULL;

-- Optional: only if no nulls remain and column is still nullable
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.ecmrs WHERE tenant_id IS NULL LIMIT 1
  ) THEN
    ALTER TABLE public.ecmrs ALTER COLUMN tenant_id SET NOT NULL;
  END IF;
EXCEPTION
  WHEN others THEN NULL;
END $$;