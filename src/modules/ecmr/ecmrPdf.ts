import { jsPDF } from 'jspdf';
import { formatTimestamp } from './format';
import { isLegallySigned, findSignature } from './signatures';
import { SIGNATURE_ROLES, type EcmrOrder, type SignatureRole, type SignatureStroke } from './types';

const MARGIN_MM = 20;
const PAGE_BOTTOM_MM = 277;
const VALUE_OFFSET_MM = 58;
const LINE_HEIGHT_MM = 6;
const CONTENT_WIDTH_MM = 170;
const SIGNATURE_GAP_MM = 5;
const SIGNATURE_BOX_WIDTH_MM = (CONTENT_WIDTH_MM - SIGNATURE_GAP_MM * 2) / 3;
const SIGNATURE_BOX_HEIGHT_MM = 34;

const ROLE_NAME: Record<SignatureRole, string> = {
  shipper: 'Shipper',
  carrier: 'Carrier',
  consignee: 'Consignee',
};

type Row = { label: string; value: string };

export function ecmrPdfFileName(order: EcmrOrder): string {
  return `${order.referenceNumber}${isLegallySigned(order) ? '-finalized' : ''}.pdf`;
}

export function createEcmrPdf(order: EcmrOrder): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = MARGIN_MM;

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_BOTTOM_MM) {
      doc.addPage();
      y = MARGIN_MM;
    }
  };

  const writeRow = ({ label, value }: Row) => {
    const lines = doc.splitTextToSize(value, CONTENT_WIDTH_MM - VALUE_OFFSET_MM);
    ensureSpace(lines.length * LINE_HEIGHT_MM);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(label, MARGIN_MM, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(20);
    doc.text(lines, MARGIN_MM + VALUE_OFFSET_MM, y);
    y += lines.length * LINE_HEIGHT_MM;
  };

  const writeSectionTitle = (title: string) => {
    ensureSpace(LINE_HEIGHT_MM * 3);
    y += LINE_HEIGHT_MM;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(20);
    doc.text(title.toUpperCase(), MARGIN_MM, y);
    y += 2;
    doc.setDrawColor(200);
    doc.line(MARGIN_MM, y, MARGIN_MM + CONTENT_WIDTH_MM, y);
    y += LINE_HEIGHT_MM;
  };

  const drawStrokes = (strokes: SignatureStroke[], x: number, top: number, width: number, height: number) => {
    doc.setDrawColor(15, 23, 42);
    doc.setFillColor(15, 23, 42);
    doc.setLineWidth(0.4);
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
    writeSectionTitle('Signatures');
    ensureSpace(SIGNATURE_BOX_HEIGHT_MM + LINE_HEIGHT_MM);
    SIGNATURE_ROLES.forEach((role, index) => {
      const x = MARGIN_MM + index * (SIGNATURE_BOX_WIDTH_MM + SIGNATURE_GAP_MM);
      doc.setDrawColor(160);
      doc.setLineWidth(0.2);
      doc.rect(x, y, SIGNATURE_BOX_WIDTH_MM, SIGNATURE_BOX_HEIGHT_MM);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(20);
      doc.text(ROLE_NAME[role], x + 2, y + 5);

      const signature = findSignature(order, role);
      if (!signature) {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(120);
        doc.text('Not signed', x + 2, y + SIGNATURE_BOX_HEIGHT_MM / 2);
        return;
      }

      drawStrokes(signature.strokes, x + 2, y + 8, SIGNATURE_BOX_WIDTH_MM - 4, SIGNATURE_BOX_HEIGHT_MM - 15);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100);
      doc.text(`Signed ${formatTimestamp(signature.signedAt)}`, x + 2, y + SIGNATURE_BOX_HEIGHT_MM - 3);
    });
    y += SIGNATURE_BOX_HEIGHT_MM + LINE_HEIGHT_MM;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20);
  doc.text(isLegallySigned(order) ? 'Finalized e-CMR Consignment Note' : 'e-CMR Consignment Note', MARGIN_MM, y);
  y += LINE_HEIGHT_MM;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Reference ${order.referenceNumber}`, MARGIN_MM, y);
  y += 2;
  doc.setDrawColor(200);
  doc.line(MARGIN_MM, y, MARGIN_MM + CONTENT_WIDTH_MM, y);
  y += LINE_HEIGHT_MM;

  writeSectionTitle('Consignment');
  [
    { label: 'Reference number', value: order.referenceNumber },
    { label: 'Status', value: order.status },
    { label: 'Truck licence plate', value: order.truckLicensePlate },
    { label: 'Trailer licence plate', value: order.trailerLicensePlate || '-' },
    { label: 'Driver', value: order.driverName || 'Unknown driver' },
    { label: 'Cargo details', value: order.cargoDetails || '-' },
    {
      label: 'Last known location',
      value: order.locationStamp ? `${order.locationStamp.lat.toFixed(5)}, ${order.locationStamp.lng.toFixed(5)}` : '-',
    },
    { label: 'Received', value: formatTimestamp(order.timestamp) },
    { label: 'Approval', value: order.approvedAt ? `Approved ${formatTimestamp(order.approvedAt)}` : 'Not approved' },
    {
      label: 'Legal status',
      value: isLegallySigned(order) ? 'Legally signed by shipper, carrier and consignee' : 'Awaiting signatures',
    },
  ].forEach(writeRow);

  writeSectionTitle('Timestamp log');
  const events = [
    ...order.history.map((entry, index) => ({
      at: entry.at,
      text: index === 0 ? `Created as ${entry.status}` : `Status changed to ${entry.status}`,
      source: entry.source === 'driver' ? 'Driver app' : 'Dispatcher',
    })),
    ...(order.approvedAt ? [{ at: order.approvedAt, text: 'Document approved', source: 'Dispatcher' }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at));

  events.forEach((event) =>
    writeRow({ label: formatTimestamp(event.at), value: `${event.text} (${event.source})` }),
  );

  writeSignatures();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(`Generated ${formatTimestamp(new Date().toISOString())}`, MARGIN_MM, 287);

  return doc;
}

export function downloadEcmrPdf(order: EcmrOrder): void {
  createEcmrPdf(order).save(ecmrPdfFileName(order));
}
