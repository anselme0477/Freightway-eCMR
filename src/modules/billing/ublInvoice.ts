import type { TenantBillingSettings } from './tenantBilling';
import type { EcmrFreightBilling } from './ecmrFreight';
import type { EcmrOrder } from '../ecmr/types';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function amount(value: number): string {
  return value.toFixed(2);
}

export type UblBuildInput = {
  order: EcmrOrder;
  billing: EcmrFreightBilling;
  tenantBilling: TenantBillingSettings;
  pdfBase64?: string;
};

export function buildUbl21InvoiceXml(input: UblBuildInput): string {
  const { order, billing, tenantBilling, pdfBase64 } = input;
  const priceExcl = billing.freightPriceExclVat ?? 0;
  const vatRate = billing.vatRatePercent;
  const vatAmount = priceExcl * (vatRate / 100);
  const totalIncl = priceExcl + vatAmount;

  const invoiceId = order.officialCmrNumber ?? order.referenceNumber;
  const issueDate = new Date().toISOString().slice(0, 10);
  const sellerName = (tenantBilling.companyLegalName ?? order.legalData.box16Carrier.name) || 'Carrier';
  const sellerVat = tenantBilling.companyVat ?? order.legalData.box16Carrier.vatEori;
  const buyerName = order.legalData.box1Sender.name || order.legalData.box2Consignee.name || 'Customer';
  const buyerVat = order.legalData.box1Sender.vatEori;
  const description = `Transport e-CMR ${invoiceId}`;

  const attachmentBlock = pdfBase64
    ? `<cac:AdditionalDocumentReference>
      <cbc:ID>${escapeXml(invoiceId)}.pdf</cbc:ID>
      <cac:Attachment>
        <cbc:EmbeddedDocumentBinaryObject mimeCode="application/pdf" filename="${escapeXml(invoiceId)}.pdf">${pdfBase64}</cbc:EmbeddedDocumentBinaryObject>
      </cac:Attachment>
    </cac:AdditionalDocumentReference>`
    : '';

  const peppolEndpoint = tenantBilling.peppolEndpointId
    ? `<cac:AccountingCustomerParty>
      <cac:Party>
        <cbc:EndpointID schemeID="${escapeXml(tenantBilling.peppolScheme)}">${escapeXml(tenantBilling.peppolEndpointId)}</cbc:EndpointID>
        <cac:PartyName><cbc:Name>${escapeXml(buyerName)}</cbc:Name></cac:PartyName>
      </cac:Party>
    </cac:AccountingCustomerParty>`
    : `<cac:AccountingCustomerParty>
      <cac:Party>
        <cac:PartyName><cbc:Name>${escapeXml(buyerName)}</cbc:Name></cac:PartyName>
        ${buyerVat ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(buyerVat)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      </cac:Party>
    </cac:AccountingCustomerParty>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${escapeXml(invoiceId)}</cbc:ID>
  <cbc:IssueDate>${issueDate}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>${escapeXml(order.legalData.clientReference || order.referenceNumber)}</cbc:BuyerReference>
  ${attachmentBlock}
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${escapeXml(sellerName)}</cbc:Name></cac:PartyName>
      ${sellerVat ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(sellerVat)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
    </cac:Party>
  </cac:AccountingSupplierParty>
  ${peppolEndpoint}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">${amount(vatAmount)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">${amount(priceExcl)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">${amount(vatAmount)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>${amount(vatRate)}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">${amount(priceExcl)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">${amount(priceExcl)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">${amount(totalIncl)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">${amount(totalIncl)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">${amount(priceExcl)}</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>${escapeXml(description)}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">${amount(priceExcl)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>`;
}

export function downloadUblXml(xml: string, fileName: string): void {
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}