export type BuyerBilling = {
  buyerName: string;
  companyLegalName: string | null;
  companyVat: string | null;
  peppolEndpointId: string | null;
  peppolScheme: string;
};

export type PlatformInvoiceUblInput = {
  invoiceId: string;
  issueDate: string;
  lineDescription: string;
  amountExclEur: number;
  vatAmountEur: number;
  amountInclEur: number;
  vatRatePercent: number;
  supplierName: string;
  supplierVat: string | null;
  buyer: BuyerBilling;
};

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

export function buildPlatformSubscriptionUblXml(input: PlatformInvoiceUblInput): string {
  const buyerName = input.buyer.buyerName || input.buyer.companyLegalName || 'Customer';
  const buyerVat = input.buyer.companyVat;
  const peppolEndpoint = input.buyer.peppolEndpointId
    ? `<cac:AccountingCustomerParty>
      <cac:Party>
        <cbc:EndpointID schemeID="${escapeXml(input.buyer.peppolScheme)}">${escapeXml(input.buyer.peppolEndpointId)}</cbc:EndpointID>
        <cac:PartyName><cbc:Name>${escapeXml(buyerName)}</cbc:Name></cac:PartyName>
        ${buyerVat ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(buyerVat)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      </cac:Party>
    </cac:AccountingCustomerParty>`
    : `<cac:AccountingCustomerParty>
      <cac:Party>
        <cac:PartyName><cbc:Name>${escapeXml(buyerName)}</cbc:Name></cac:PartyName>
        ${buyerVat ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(buyerVat)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      </cac:Party>
    </cac:AccountingCustomerParty>`;

  const taxCategory =
    input.vatAmountEur > 0
      ? `<cbc:ID>S</cbc:ID><cbc:Percent>${amount(input.vatRatePercent)}</cbc:Percent>`
      : `<cbc:ID>E</cbc:ID><cbc:Percent>0</cbc:Percent>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${escapeXml(input.invoiceId)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(input.issueDate)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${escapeXml(input.supplierName)}</cbc:Name></cac:PartyName>
      ${input.supplierVat ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(input.supplierVat)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
    </cac:Party>
  </cac:AccountingSupplierParty>
  ${peppolEndpoint}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">${amount(input.vatAmountEur)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">${amount(input.amountExclEur)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">${amount(input.vatAmountEur)}</cbc:TaxAmount>
      <cac:TaxCategory>
        ${taxCategory}
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">${amount(input.amountExclEur)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">${amount(input.amountExclEur)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">${amount(input.amountInclEur)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">${amount(input.amountInclEur)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">${amount(input.amountExclEur)}</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>${escapeXml(input.lineDescription)}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">${amount(input.amountExclEur)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>`;
}