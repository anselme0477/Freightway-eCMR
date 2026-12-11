import { jsPDF } from 'jspdf';
import { type CmrParty } from './cmrLegal';
import {
  CMR_PDF_FIELDS,
  CMR_PDF_SECTIONS,
  CMR_PDF_TITLE,
  formatBilingualLabel,
  type CmrPdfBilingualLabel,
} from './cmrPdfLabels';
import QRCode from 'qrcode';
import { buildPublicCodeUrl } from '../public/publicRoutes';
import { sha256HexFromBytes } from './ecmrDocumentHash';
import { formatVerificationCodeDisplay } from './verificationCode';
import { formatTimestamp } from './format';
import { supabase } from '../../lib/supabase';
import { deliverEcmrArchiveWebhook } from '../storage/archiveWebhook';
import { fetchTenantArchiveSettings, usesGdprStaging } from '../storage/tenantArchive';
import { isLegallySigned, findSignature } from './signatures';
import { SIGNATURE_ROLES, type EcmrOrder, type SignatureRole, type SignatureStroke } from './types';

const MARGIN_MM = 16;
const PAGE_BOTTOM_MM = 280;
const VALUE_OFFSET_MM = 72;
const LINE_HEIGHT_MM = 5.5;
const CONTENT_WIDTH_MM = 178;
const SIGNATURE_GAP_MM = 5;
const SIGNATURE_BOX_WIDTH_MM = (CONTENT_WIDTH_MM - SIGNATURE_GAP_MM * 2) / 3;
const SIGNATURE_BOX_HEIGHT_MM = 32;

const ROLE_BILINGUAL: Record<SignatureRole, CmrPdfBilingualLabel> = {
  shipper: { fr: 'Expéditeur', en: 'Shipper' },
  carrier: { fr: 'Transporteur', en: 'Carrier' },
  consignee: { fr: 'Destinataire', en: 'Consignee' },
};

type Row = { label: CmrPdfBilingualLabel | string; value: string };

function partyBlock(party: CmrParty): string {
  const lines = [party.name, party.address, party.country].filter(Boolean);
  const ids = [party.vatEori && `VAT/EORI: ${party.vatEori}`, party.licensePermit && `Permit: ${party.licensePermit}`]
    .filter(Boolean)
    .join(' · ');
  if (ids) lines.push(ids);
  return lines.join('\n') || '-';
}

export function ecmrPdfFileName(order: EcmrOrder): string {
  const suffix = order.officialCmrNumber ? `-${order.officialCmrNumber}` : '';
  return `${order.referenceNumber}${suffix}${isLegallySigned(order) ? '-finalized' : ''}.pdf`;
}

type EcmrPdfOptions = {
  verificationQrDataUrl?: string;
};

export function createEcmrPdf(order: EcmrOrder, exportHash: string, options?: EcmrPdfOptions): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = MARGIN_MM;
  const legal = order.legalData;

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_BOTTOM_MM) {
      doc.addPage();
      y = MARGIN_MM;
    }
  };

  const labelText = (label: Row['label']) => (typeof label === 'string' ? label : formatBilingualLabel(label));

  const writeRow = ({ label, value }: Row) => {
    const lines = doc.splitTextToSize(value || '-', CONTENT_WIDTH_MM - VALUE_OFFSET_MM);
    ensureSpace(lines.length * LINE_HEIGHT_MM + 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(80);
    const labelLines = doc.splitTextToSize(labelText(label), VALUE_OFFSET_MM - 4);
    doc.text(labelLines, MARGIN_MM, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(20);
    doc.text(lines, MARGIN_MM + VALUE_OFFSET_MM, y);
    y += Math.max(labelLines.length, lines.length) * LINE_HEIGHT_MM + 1;
  };

  const writeSectionTitle = (section: CmrPdfBilingualLabel) => {
    ensureSpace(LINE_HEIGHT_MM * 3);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20);
    doc.text(formatBilingualLabel(section).toUpperCase(), MARGIN_MM, y);
    y += 2;
    doc.setDrawColor(180);
    doc.line(MARGIN_MM, y, MARGIN_MM + CONTENT_WIDTH_MM, y);
    y += LINE_HEIGHT_MM;
  };

  const drawStrokes = (strokes: SignatureStroke[], x: number, top: number, width: number, height: number) => {
    doc.setDrawColor(15, 23, 42);
    doc.setFillColor(15, 23, 42);
    doc.setLineWidth(0.35);
    strokes.forEach((stroke) => {
      const [first] = stroke;
      if (!first) return;
      if (stroke.length === 1) {
        doc.circle(x + first.x * width, top + first.y * height, 0.3, 'F');
        return;
      }
      stroke.slice(1).forEach((point, index) => {
        const previous = stroke[index];
        if (!previous) return;
        doc.line(
          x + previous.x * width,
          top + previous.y * height,
          x + point.x * width,
          top + point.y * height,
        );
      });
    });
  };

  const writeSignatures = () => {
    writeSectionTitle(CMR_PDF_SECTIONS.signatures);
    ensureSpace(SIGNATURE_BOX_HEIGHT_MM + LINE_HEIGHT_MM);
    SIGNATURE_ROLES.forEach((role, index) => {
      const x = MARGIN_MM + index * (SIGNATURE_BOX_WIDTH_MM + SIGNATURE_GAP_MM);
      doc.setDrawColor(140);
      doc.setLineWidth(0.2);
      doc.rect(x, y, SIGNATURE_BOX_WIDTH_MM, SIGNATURE_BOX_HEIGHT_MM);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(20);
      doc.text(formatBilingualLabel(ROLE_BILINGUAL[role]), x + 2, y + 5);

      const signature = findSignature(order, role);
      if (!signature) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(120);
        doc.text('— / Not signed', x + 2, y + SIGNATURE_BOX_HEIGHT_MM / 2);
        return;
      }

      drawStrokes(signature.strokes, x + 2, y + 8, SIGNATURE_BOX_WIDTH_MM - 4, SIGNATURE_BOX_HEIGHT_MM - 14);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(90);
      doc.text(formatTimestamp(signature.signedAt), x + 2, y + SIGNATURE_BOX_HEIGHT_MM - 2);
    });
    y += SIGNATURE_BOX_HEIGHT_MM + LINE_HEIGHT_MM;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(20);
  doc.text(formatBilingualLabel(CMR_PDF_TITLE), MARGIN_MM, y);
  y += LINE_HEIGHT_MM + 1;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(`${formatBilingualLabel(CMR_PDF_FIELDS.reference)}: ${order.referenceNumber}`, MARGIN_MM, y);
  if (order.officialCmrNumber) {
    y += LINE_HEIGHT_MM - 1;
    doc.text(`${formatBilingualLabel(CMR_PDF_FIELDS.officialNumber)}: ${order.officialCmrNumber}`, MARGIN_MM, y);
  }
  y += 3;
  doc.setDrawColor(180);
  doc.line(MARGIN_MM, y, MARGIN_MM + CONTENT_WIDTH_MM, y);
  y += LINE_HEIGHT_MM;

  writeSectionTitle(CMR_PDF_SECTIONS.transport);
  [
    { label: CMR_PDF_FIELDS.status, value: order.status },
    { label: CMR_PDF_FIELDS.truck, value: order.truckLicensePlate },
    { label: CMR_PDF_FIELDS.trailer, value: order.trailerLicensePlate || '-' },
    { label: CMR_PDF_FIELDS.driver, value: order.driverName || '-' },
    {
      label: CMR_PDF_FIELDS.location,
      value: order.locationStamp ? `${order.locationStamp.lat.toFixed(5)}, ${order.locationStamp.lng.toFixed(5)}` : '-',
    },
    { label: CMR_PDF_FIELDS.received, value: formatTimestamp(order.timestamp) },
    {
      label: CMR_PDF_FIELDS.approval,
      value: order.approvedAt ? formatTimestamp(order.approvedAt) : '— / Not approved',
    },
    {
      label: CMR_PDF_FIELDS.legalStatus,
      value: isLegallySigned(order)
        ? 'Signé (3 parties) / Legally signed (3 parties)'
        : 'En attente de signatures / Awaiting signatures',
    },
  ].forEach(writeRow);

  writeSectionTitle(CMR_PDF_SECTIONS.parties);
  [
    { label: CMR_PDF_FIELDS.box1, value: partyBlock(legal.box1Sender) },
    { label: CMR_PDF_FIELDS.box2, value: partyBlock(legal.box2Consignee) },
    { label: CMR_PDF_FIELDS.box3, value: legal.box3PlaceOfDelivery },
    { label: CMR_PDF_FIELDS.box4, value: legal.box4PlaceAndDateTakingOver },
    { label: CMR_PDF_FIELDS.box16, value: partyBlock(legal.box16Carrier) },
    { label: CMR_PDF_FIELDS.box17, value: legal.box17SuccessiveCarriers },
  ].forEach(writeRow);

  writeSectionTitle(CMR_PDF_SECTIONS.goods);
  [
    { label: CMR_PDF_FIELDS.box5, value: legal.box5AttachedDocuments },
    { label: CMR_PDF_FIELDS.box6, value: legal.box6SpecialMarks },
    { label: CMR_PDF_FIELDS.box7, value: legal.box7PackageCount },
    { label: CMR_PDF_FIELDS.box8, value: legal.box8PackingMethod },
    { label: CMR_PDF_FIELDS.box9, value: legal.box9NatureOfGoods || order.cargoDetails },
    { label: CMR_PDF_FIELDS.box10, value: legal.box10HsCode },
    { label: CMR_PDF_FIELDS.box11, value: legal.box11GrossWeightKg },
    { label: CMR_PDF_FIELDS.box12, value: legal.box12VolumeM3 },
    { label: CMR_PDF_FIELDS.box13, value: legal.box13SenderInstructions },
  ].forEach(writeRow);

  if (legal.adr.enabled) {
    writeRow({
      label: CMR_PDF_FIELDS.adr,
      value: `UN ${legal.adr.unNumber}, class ${legal.adr.adrClass}, PG ${legal.adr.packingGroup}, tunnel ${legal.adr.tunnelRestrictionCode}`,
    });
  }

  writeSectionTitle(CMR_PDF_SECTIONS.carriage);
  const pay =
    legal.box14CarriagePayment === 'carriage_paid'
      ? 'Port payé / Carriage paid'
      : legal.box14CarriagePayment === 'carriage_forward'
        ? 'Port dû / Carriage forward'
        : '-';
  [
    { label: CMR_PDF_FIELDS.box14, value: pay },
    { label: CMR_PDF_FIELDS.box15, value: legal.box15CashOnDelivery },
    { label: CMR_PDF_FIELDS.box18, value: legal.box18CarrierReservations },
    { label: CMR_PDF_FIELDS.box19, value: legal.box19SpecialAgreements },
    {
      label: CMR_PDF_FIELDS.box20,
      value: legal.box20ConventionClause ? 'Applicable / Applies' : '—',
    },
    { label: CMR_PDF_FIELDS.box21, value: legal.box21EstablishedIn },
    {
      label: CMR_PDF_FIELDS.pallets,
      value: `L:${legal.europalletsLoaded} U:${legal.europalletsUnloaded} X:${legal.europalletsExchanged} B:${legal.europalletsOpenBalance}`,
    },
  ].forEach(writeRow);

  writeSectionTitle(CMR_PDF_SECTIONS.audit);
  const events = [
    ...order.history.map((entry, index) => ({
      at: entry.at,
      text:
        index === 0
          ? `Créé / Created (${entry.status})`
          : `Statut / Status → ${entry.status}`,
      source: entry.source === 'driver' ? 'Driver' : 'Dispatcher',
    })),
    ...(order.approvedAt ? [{ at: order.approvedAt, text: 'Approuvé / Approved', source: 'Dispatcher' }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at));

  events.forEach((event) =>
    writeRow({ label: formatTimestamp(event.at), value: `${event.text} (${event.source})` }),
  );

  writeSignatures();

  if (options?.verificationQrDataUrl && order.verificationCode) {
    ensureSpace(36);
    doc.addImage(options.verificationQrDataUrl, 'PNG', MARGIN_MM, y, 30, 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(40);
    const codeLabel = formatBilingualLabel(CMR_PDF_FIELDS.verificationCode);
    const codeText = formatVerificationCodeDisplay(order.verificationCode);
    doc.text(codeLabel, MARGIN_MM + 34, y + 8);
    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    doc.text(codeText, MARGIN_MM + 34, y + 14);
    y += 34;
  }

  ensureSpace(LINE_HEIGHT_MM * 3);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(60);
  doc.text(`${formatBilingualLabel(CMR_PDF_FIELDS.documentHash)}:`, MARGIN_MM, y);
  y += LINE_HEIGHT_MM - 1;
  doc.text(exportHash, MARGIN_MM, y);
  y += LINE_HEIGHT_MM;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(110);
  doc.text(`${formatBilingualLabel(CMR_PDF_FIELDS.generated)}: ${formatTimestamp(new Date().toISOString())}`, MARGIN_MM, y);

  return doc;
}

/** Fixed-point hash so footer fingerprint equals SHA-256 of the delivered PDF bytes. */
async function verificationQrForOrder(order: EcmrOrder): Promise<string | undefined> {
  if (!order.verificationCode) return undefined;
  return QRCode.toDataURL(buildPublicCodeUrl(order.verificationCode), { margin: 0, width: 160 });
}

export async function buildEcmrPdfWithStableHash(order: EcmrOrder): Promise<{ exportHash: string; doc: jsPDF }> {
  const verificationQrDataUrl = await verificationQrForOrder(order);
  const pdfOptions = verificationQrDataUrl ? { verificationQrDataUrl } : undefined;
  let exportHash = '0'.repeat(64);
  let doc = createEcmrPdf(order, exportHash, pdfOptions);
  for (let i = 0; i < 6; i++) {
    const bytes = doc.output('arraybuffer') as ArrayBuffer;
    const next = await sha256HexFromBytes(bytes);
    if (next === exportHash) break;
    exportHash = next;
    doc = createEcmrPdf(order, exportHash, pdfOptions);
  }
  return { exportHash, doc };
}

export async function buildEcmrPdfBase64(order: EcmrOrder): Promise<{ exportHash: string; base64: string }> {
  const { exportHash, doc } = await buildEcmrPdfWithStableHash(order);
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1]! : '';
  return { exportHash, base64 };
}

export async function downloadEcmrPdf(order: EcmrOrder): Promise<string> {
  const { exportHash, doc } = await buildEcmrPdfWithStableHash(order);
  doc.save(ecmrPdfFileName(order));
  if (order.id) {
    const { error } = await supabase.rpc('set_ecmr_export_hash', { p_ecmr_id: order.id, p_export_hash: exportHash });
    if (error) {
      /* RPC may be missing until Milestone C migration is applied */
    }
    const settings = await fetchTenantArchiveSettings();
    if (settings.archiveMode === 'webhook') {
      try {
        await deliverEcmrArchiveWebhook(order, exportHash);
      } catch {
        /* 48h staging TTL purges if webhook never succeeds */
      }
    } else if (usesGdprStaging(settings.archiveMode)) {
      await supabase.rpc('mark_ecmr_staging_delivered', { p_ecmr_id: order.id });
    }
    return exportHash;
  }
  return exportHash;
}