/*
# Repair — align ecmrs.status with the app (text labels Draft, In Transit, …)

Run in Supabase SQL Editor if dispatcher "New e-CMR" fails or statuses use enum ecmr_status.

Also refreshes INSERT/UPDATE column grants for Milestone B.
*/

ALTER TABLE public.ecmrs ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.ecmrs ALTER COLUMN status TYPE text USING status::text;
DROP TYPE IF EXISTS public.ecmr_status;

ALTER TABLE public.ecmrs ALTER COLUMN status SET DEFAULT 'Draft';
ALTER TABLE public.ecmrs DROP CONSTRAINT IF EXISTS ecmrs_status_check;
ALTER TABLE public.ecmrs ADD CONSTRAINT ecmrs_status_check CHECK (
  status IN (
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