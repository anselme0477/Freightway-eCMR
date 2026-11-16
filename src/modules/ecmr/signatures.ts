import type { TranslationKey } from '../../i18n/locales/en';
import { SIGNATURE_ROLES, type EcmrOrder, type EcmrSignature, type SignatureRole } from './types';

export const ROLE_LABEL_KEY: Record<SignatureRole, TranslationKey> = {
  shipper: 'sign.role.shipper',
  carrier: 'sign.role.carrier',
  consignee: 'sign.role.consignee',
};

export function findSignature(order: EcmrOrder, role: SignatureRole): EcmrSignature | undefined {
  return order.signatures.find((signature) => signature.role === role);
}

export function nextSignatureRole(order: EcmrOrder): SignatureRole | null {
  return SIGNATURE_ROLES.find((role) => findSignature(order, role) === undefined) ?? null;
}

export function isLegallySigned(order: EcmrOrder): boolean {
  return nextSignatureRole(order) === null;
}
