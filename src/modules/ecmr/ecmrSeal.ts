import { supabase } from '../../lib/supabase';
import { isLegallySigned } from './signatures';
import type { EcmrOrder } from './types';

export type SealRoadsideResult = {
  sealedAt: string;
  roadsideVisibleUntil: string | null;
  sealExportHash: string | null;
  verificationCode: string | null;
};

/** Default “ready to seal” — same rules as Milestone I plan. */
export function isReadyToSeal(order: EcmrOrder): boolean {
  return (
    order.immutableAt !== null ||
    order.status === 'Completed' ||
    order.status === 'Signed' ||
    isLegallySigned(order)
  );
}

export function isRoadsideWindowActive(order: EcmrOrder, nowMs = Date.now()): boolean {
  if (!order.sealedAt || !order.roadsideVisibleUntil) return false;
  return nowMs < new Date(order.roadsideVisibleUntil).getTime();
}

export async function sealEcmrForRoadside(
  ecmrId: string,
  options: { sealExportHash?: string; resetRoadside?: boolean } = {},
): Promise<SealRoadsideResult> {
  const { data, error } = await supabase.rpc('seal_ecmr_for_roadside', {
    p_ecmr_id: ecmrId,
    p_seal_export_hash: options.sealExportHash ?? null,
    p_reset_roadside: options.resetRoadside ?? false,
  });
  if (error) throw error;
  if (typeof data !== 'object' || data === null) throw new Error('Unexpected seal response');
  const row = data as Record<string, unknown>;
  const sealedAt = typeof row.sealed_at === 'string' ? row.sealed_at : '';
  if (!sealedAt) throw new Error('Unexpected seal response');
  return {
    sealedAt,
    roadsideVisibleUntil: typeof row.roadside_visible_until === 'string' ? row.roadside_visible_until : null,
    sealExportHash: typeof row.seal_export_hash === 'string' ? row.seal_export_hash : null,
    verificationCode: typeof row.verification_code === 'string' ? row.verification_code : null,
  };
}

export function applySealResultToOrder(order: EcmrOrder, seal: SealRoadsideResult): EcmrOrder {
  return {
    ...order,
    sealedAt: seal.sealedAt,
    roadsideVisibleUntil: seal.roadsideVisibleUntil,
    sealExportHash: seal.sealExportHash,
    verificationCode: seal.verificationCode ?? order.verificationCode,
  };
}