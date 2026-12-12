/** Milestone I Phase 1 — PDF byte hash in production (UTC). Rows with earlier `export_hash_at` may fail #verify upload. */
export const PDF_BYTE_HASH_CUTOFF_ISO = '2025-12-11T00:00:00.000Z';

const PDF_BYTE_HASH_CUTOFF_MS = Date.parse(PDF_BYTE_HASH_CUTOFF_ISO);

export function needsPdfByteHashReexport(exportHashAt: string | null | undefined): boolean {
  if (!exportHashAt) return false;
  const at = Date.parse(exportHashAt);
  if (Number.isNaN(at)) return false;
  return at < PDF_BYTE_HASH_CUTOFF_MS;
}