/*
# Milestone B (enum) — extend public.ecmr_status when ecmrs.status is an enum, not text.

Run this BEFORE the main Milestone B migration if you get:
  invalid input value for enum ecmr_status: "Planned"

Must be separate statements (Postgres does not allow ADD VALUE inside a DO block).
*/

ALTER TYPE public.ecmr_status ADD VALUE IF NOT EXISTS 'Planned';
ALTER TYPE public.ecmr_status ADD VALUE IF NOT EXISTS 'Loaded';
ALTER TYPE public.ecmr_status ADD VALUE IF NOT EXISTS 'Unloaded';
ALTER TYPE public.ecmr_status ADD VALUE IF NOT EXISTS 'Signed';