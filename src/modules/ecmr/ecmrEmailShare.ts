import { computeEcmrExportHash } from './ecmrDocumentHash';
import { createEcmrPdf, ecmrPdfFileName } from './ecmrPdf';
import type { EcmrOrder } from './types';

export type EmailShareResult = 'shared' | 'draft';

export type EmailRecipientRole = 'consignee' | 'carrier';

const ROLE_RECIPIENT: Record<EmailRecipientRole, string> = {
  consignee: 'the consignee',
  carrier: 'the carrier',
};

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function shareEcmrPdfByEmail(
  order: EcmrOrder,
  toEmail: string,
  role: EmailRecipientRole,
): Promise<EmailShareResult> {
  const exportHash = await computeEcmrExportHash(order);
  const doc = createEcmrPdf(order, exportHash);
  const fileName = ecmrPdfFileName(order);
  const blob = doc.output('blob');
  const subject = `e-CMR ${order.referenceNumber}`;
  const body = [
    'Hello,',
    '',
    `Please find attached the e-CMR consignment note ${order.referenceNumber} for ${ROLE_RECIPIENT[role]}.`,
    `Truck: ${order.truckLicensePlate}`,
    `Driver: ${order.driverName || 'Unknown driver'}`,
    `Status: ${order.status}`,
    '',
    'Kind regards,',
    'FreightWay CMR',
  ].join('\n');

  const file = new File([blob], fileName, { type: 'application/pdf' });
  const canShareFiles =
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] });

  if (canShareFiles) {
    await navigator.share({ files: [file], title: subject, text: body });
    return 'shared';
  }

  downloadBlob(blob, fileName);
  window.location.href = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return 'draft';
}
