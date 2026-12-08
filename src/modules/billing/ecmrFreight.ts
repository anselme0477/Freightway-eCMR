import { supabase } from '../../lib/supabase';

export type EcmrFreightBilling = {
  freightPriceExclVat: number | null;
  vatRatePercent: number;
};

export async function fetchEcmrFreightBilling(ecmrId: string): Promise<EcmrFreightBilling> {
  const { data, error } = await supabase.rpc('get_ecmr_freight_billing', { p_ecmr_id: ecmrId });
  if (error) {
    return { freightPriceExclVat: null, vatRatePercent: 21 };
  }
  const row = (data ?? {}) as Record<string, unknown>;
  const price = row.freight_price_excl_vat;
  const vat = row.vat_rate_percent;
  return {
    freightPriceExclVat: typeof price === 'number' ? price : price === null ? null : Number(price),
    vatRatePercent: typeof vat === 'number' ? vat : Number(vat ?? 21),
  };
}

export async function saveEcmrFreightBilling(
  ecmrId: string,
  freightPriceExclVat: number | null,
  vatRatePercent: number,
): Promise<EcmrFreightBilling> {
  const { data, error } = await supabase.rpc('set_ecmr_freight_billing', {
    p_ecmr_id: ecmrId,
    p_price_excl_vat: freightPriceExclVat,
    p_vat_rate_percent: vatRatePercent,
  });
  if (error) throw error;
  const row = (data ?? {}) as Record<string, unknown>;
  const price = row.freight_price_excl_vat;
  const vat = row.vat_rate_percent;
  return {
    freightPriceExclVat: typeof price === 'number' ? price : price === null ? null : Number(price),
    vatRatePercent: typeof vat === 'number' ? vat : Number(vat ?? 21),
  };
}