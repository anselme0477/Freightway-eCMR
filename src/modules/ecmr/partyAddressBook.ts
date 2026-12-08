import { supabase } from '../../lib/supabase';
import type { CmrParty } from './cmrLegal';

export type PartyRole = 'sender' | 'consignee' | 'carrier';

export type PartyAddressEntry = {
  id: string;
  label: string;
  partyRole: PartyRole;
  party: CmrParty;
};

export async function fetchPartyAddresses(tenantId: string, role: PartyRole): Promise<PartyAddressEntry[]> {
  const { data, error } = await supabase
    .from('cmr_party_addresses')
    .select('id, label, party_role, name, address, country, vat_eori, license_permit')
    .eq('tenant_id', tenantId)
    .eq('party_role', role)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    partyRole: row.party_role as PartyRole,
    party: {
      name: row.name,
      address: row.address,
      country: row.country,
      vatEori: row.vat_eori,
      licensePermit: row.license_permit,
    },
  }));
}

export async function savePartyAddress(
  tenantId: string,
  role: PartyRole,
  label: string,
  party: CmrParty,
): Promise<void> {
  const { error } = await supabase.from('cmr_party_addresses').insert({
    tenant_id: tenantId,
    party_role: role,
    label: label.trim() || party.name,
    name: party.name,
    address: party.address,
    country: party.country,
    vat_eori: party.vatEori,
    license_permit: party.licensePermit,
  });
  if (error) throw error;
}