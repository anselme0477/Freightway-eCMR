import { buildEcmrPdfBase64, ecmrPdfFileName } from '../ecmr/ecmrPdf';
import type { EcmrOrder } from '../ecmr/types';
import { fetchEcmrFreightBilling } from './ecmrFreight';
import { fetchTenantBillingSettings } from './tenantBilling';
import { buildUbl21InvoiceXml, downloadUblXml } from './ublInvoice';

export async function downloadEcmrUblInvoice(order: EcmrOrder, includePdf: boolean): Promise<void> {
  if (!order.id) return;
  const [billing, tenantBilling] = await Promise.all([
    fetchEcmrFreightBilling(order.id),
    fetchTenantBillingSettings(),
  ]);
  let pdfBase64: string | undefined;
  if (includePdf) {
    const built = await buildEcmrPdfBase64(order);
    pdfBase64 = built.base64;
  }
  const xml = buildUbl21InvoiceXml({ order, billing, tenantBilling, pdfBase64 });
  const base = ecmrPdfFileName(order).replace(/\.pdf$/i, '');
  downloadUblXml(xml, `${base}-ubl.xml`);
}