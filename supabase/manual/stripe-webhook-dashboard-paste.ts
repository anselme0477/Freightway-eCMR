/**
 * FreightWay — single-file Stripe webhook for Supabase Dashboard (Option B).
 * Dashboard → Edge Functions → Create function → name: stripe-webhook
 * Paste this entire file as index.ts, disable JWT verification, deploy, add secrets.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import Stripe from 'https://esm.sh/stripe@14.25.0?target=deno';

// --- stripeBilling (inlined) ---
const VALID_PLANS = new Set(['start', 'plus', 'pro', 'enterprise']);
const VALID_INTERVALS = new Set(['monthly', 'annual']);

function centsToEur(cents: number | null | undefined): number | null {
  if (cents === null || cents === undefined) return null;
  return Math.round(cents) / 100;
}

function normalizePlan(plan: string | null | undefined): string | null {
  if (!plan) return null;
  const p = plan.toLowerCase();
  if (p === 'starter') return 'start';
  if (p === 'professional') return 'plus';
  return VALID_PLANS.has(p) ? p : null;
}

function normalizeInterval(interval: string | null | undefined): string | null {
  if (!interval) return null;
  const v = interval.toLowerCase();
  return VALID_INTERVALS.has(v) ? v : null;
}

function readPlanMeta(metadata: Record<string, string> | null | undefined) {
  if (!metadata) return { plan: null as string | null, interval: null as string | null };
  return {
    plan: normalizePlan(metadata.freightway_plan ?? metadata.plan),
    interval: normalizeInterval(metadata.freightway_interval ?? metadata.interval),
  };
}

function mapSubscriptionStatus(stripeStatus: string): string {
  switch (stripeStatus) {
    case 'trialing':
      return 'trialing';
    case 'active':
      return 'active';
    case 'past_due':
    case 'unpaid':
      return 'past_due';
    case 'canceled':
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'active';
  }
}

function planLineDescription(plan: string | null, interval: string | null): string {
  const label = plan ? `FreightWay ${plan}` : 'FreightWay subscription';
  const bill = interval === 'annual' ? 'annual' : 'monthly';
  return `${label} (${bill})`;
}

// --- platform UBL (inlined) ---
type BuyerBilling = {
  buyerName: string;
  companyLegalName: string | null;
  companyVat: string | null;
  peppolEndpointId: string | null;
  peppolScheme: string;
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

function buildPlatformSubscriptionUblXml(input: {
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
}): string {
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

// --- peppol stub (inlined) ---
async function maybeSendPeppol(
  ublXml: string,
  endpointId: string | null,
  scheme: string,
): Promise<{ status: 'skipped' | 'sent' | 'failed'; error?: string }> {
  const provider = (Deno.env.get('PEPPOL_PROVIDER') ?? 'none').toLowerCase();
  if (provider === 'none' || !endpointId?.trim()) {
    return { status: 'skipped' };
  }
  const submitUrl = Deno.env.get('PEPPOL_SUBMIT_URL')?.trim();
  const apiKey = Deno.env.get('PEPPOL_API_KEY')?.trim();
  if (!submitUrl || !apiKey) {
    return { status: 'skipped', error: 'PEPPOL_PROVIDER set but PEPPOL_SUBMIT_URL / PEPPOL_API_KEY missing' };
  }
  try {
    const response = await fetch(submitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/xml',
        Authorization: `Bearer ${apiKey}`,
        'X-Peppol-Scheme': scheme,
        'X-Peppol-Endpoint': endpointId,
      },
      body: ublXml,
    });
    if (!response.ok) {
      const body = await response.text();
      return { status: 'failed', error: `HTTP ${response.status}: ${body.slice(0, 500)}` };
    }
    return { status: 'sent' };
  } catch (err) {
    return { status: 'failed', error: err instanceof Error ? err.message : String(err) };
  }
}

// --- main webhook ---
const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';
const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const supplierName = Deno.env.get('FREIGHTWAY_SUPPLIER_NAME') ?? 'FreightWay CMR';
const supplierVat = Deno.env.get('FREIGHTWAY_SUPPLIER_VAT') ?? null;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function supabaseAdmin() {
  return createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });
}

async function resolveTenantId(
  db: ReturnType<typeof supabaseAdmin>,
  opts: {
    tenantId?: string | null;
    stripeCustomerId?: string | null;
    customerEmail?: string | null;
  },
): Promise<string | null> {
  if (opts.tenantId) {
    const { data } = await db.from('tenants').select('id').eq('id', opts.tenantId).maybeSingle();
    if (data?.id) return data.id;
  }
  if (opts.stripeCustomerId) {
    const { data } = await db
      .from('tenants')
      .select('id')
      .eq('stripe_customer_id', opts.stripeCustomerId)
      .maybeSingle();
    if (data?.id) return data.id;
  }
  if (opts.customerEmail) {
    const email = opts.customerEmail.toLowerCase();
    const { data: listed } = await db.auth.admin.listUsers({ perPage: 200 });
    const user = listed.users.find((u) => u.email?.toLowerCase() === email);
    if (user) {
      const { data: membership } = await db
        .from('tenant_memberships')
        .select('tenant_id')
        .eq('user_id', user.id)
        .eq('role', 'owner')
        .maybeSingle();
      if (membership?.tenant_id) return membership.tenant_id;
    }
  }
  return null;
}

async function linkStripeCustomer(
  db: ReturnType<typeof supabaseAdmin>,
  tenantId: string,
  customerId: string,
  subscriptionId?: string | null,
) {
  const patch: Record<string, string> = { stripe_customer_id: customerId };
  if (subscriptionId) patch.stripe_subscription_id = subscriptionId;
  await db.from('tenants').update(patch).eq('id', tenantId);
}

async function applySubscriptionUpdate(
  db: ReturnType<typeof supabaseAdmin>,
  tenantId: string,
  subscription: Stripe.Subscription,
) {
  const price = subscription.items.data[0]?.price;
  const meta = {
    ...readPlanMeta(price?.metadata),
    ...readPlanMeta(subscription.metadata),
  };
  const patch: Record<string, string> = {
    billing_status: mapSubscriptionStatus(subscription.status),
  };
  if (meta.plan) patch.plan = meta.plan;
  if (meta.interval) patch.billing_interval = meta.interval;
  if (subscription.id) patch.stripe_subscription_id = subscription.id;
  await db.from('tenants').update(patch).eq('id', tenantId);
}

async function loadBuyerBilling(db: ReturnType<typeof supabaseAdmin>, tenantId: string, tenantName: string) {
  const { data } = await db
    .from('tenant_billing_settings')
    .select('company_legal_name, company_vat, bookkeeping_email, peppol_endpoint_id, peppol_scheme')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  return {
    buyerName: data?.company_legal_name ?? tenantName,
    companyLegalName: data?.company_legal_name ?? null,
    companyVat: data?.company_vat ?? null,
    peppolEndpointId: data?.peppol_endpoint_id ?? null,
    peppolScheme: data?.peppol_scheme ?? '0208',
  };
}

async function processInvoiceFinalized(db: ReturnType<typeof supabaseAdmin>, invoice: Stripe.Invoice) {
  const stripeInvoiceId = invoice.id;
  if (!stripeInvoiceId) return;

  const { data: existing } = await db
    .from('platform_subscription_invoices')
    .select('id')
    .eq('stripe_invoice_id', stripeInvoiceId)
    .maybeSingle();
  if (existing?.id) return;

  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;
  const customerEmail =
    invoice.customer_email ?? (typeof invoice.customer === 'object' ? invoice.customer?.email : null) ?? null;

  const tenantId = await resolveTenantId(db, {
    tenantId: invoice.metadata?.tenant_id ?? invoice.metadata?.freightway_tenant_id,
    stripeCustomerId: customerId,
    customerEmail,
  });
  if (!tenantId) {
    console.warn('stripe-webhook: no tenant for invoice', stripeInvoiceId);
    return;
  }

  if (customerId) {
    await linkStripeCustomer(db, tenantId, customerId, null);
  }

  const line = invoice.lines?.data?.[0];
  const priceMeta = line?.price?.metadata ?? {};
  const meta = { ...readPlanMeta(priceMeta), ...readPlanMeta(invoice.metadata) };

  const amountExcl = centsToEur(invoice.subtotal_excluding_tax ?? invoice.subtotal) ?? 0;
  const amountIncl = centsToEur(invoice.total) ?? amountExcl;
  const vatAmount = Math.max(0, Math.round((amountIncl - amountExcl) * 100) / 100);
  const vatRate = amountExcl > 0 ? Math.round((vatAmount / amountExcl) * 10000) / 100 : 0;

  const { data: tenantRow } = await db.from('tenants').select('name').eq('id', tenantId).maybeSingle();
  const tenantName = tenantRow?.name ?? 'Tenant';
  const buyer = await loadBuyerBilling(db, tenantId, tenantName);

  const invoiceLabel = invoice.number ?? stripeInvoiceId;
  const issueDate = new Date((invoice.created ?? Date.now()) * 1000).toISOString().slice(0, 10);
  const ublXml = buildPlatformSubscriptionUblXml({
    invoiceId: invoiceLabel,
    issueDate,
    lineDescription: planLineDescription(meta.plan, meta.interval),
    amountExclEur: amountExcl,
    vatAmountEur: vatAmount,
    amountInclEur: amountIncl,
    vatRatePercent: vatRate,
    supplierName,
    supplierVat,
    buyer,
  });

  const storagePath = `${tenantId}/${stripeInvoiceId}.xml`;
  const { error: uploadError } = await db.storage.from('platform-invoices').upload(storagePath, ublXml, {
    contentType: 'application/xml',
    upsert: true,
  });
  if (uploadError) {
    console.error('UBL upload failed', uploadError.message);
  }

  const peppol = await maybeSendPeppol(ublXml, buyer.peppolEndpointId, buyer.peppolScheme);

  await db.from('platform_subscription_invoices').insert({
    tenant_id: tenantId,
    stripe_invoice_id: stripeInvoiceId,
    stripe_customer_id: customerId,
    plan: meta.plan,
    billing_interval: meta.interval,
    amount_excl_eur: amountExcl,
    amount_incl_eur: amountIncl,
    vat_amount_eur: vatAmount,
    currency: invoice.currency ?? 'eur',
    ubl_storage_path: uploadError ? null : storagePath,
    peppol_status: peppol.status,
    peppol_error: peppol.error ?? null,
  });
}

async function recordPaymentEvent(
  db: ReturnType<typeof supabaseAdmin>,
  tenantId: string | null,
  eventType: string,
  amountEur: number | null,
  status: string,
  payload: Record<string, unknown>,
) {
  await db.from('platform_payment_events').insert({
    tenant_id: tenantId,
    provider: 'stripe',
    event_type: eventType,
    amount_eur: amountEur,
    status,
    payload,
  });
}

function metaPlanFromInvoice(invoice: Stripe.Invoice) {
  const line = invoice.lines?.data?.[0];
  const meta = { ...readPlanMeta(line?.price?.metadata), ...readPlanMeta(invoice.metadata) };
  if (!meta.plan && !meta.interval) return null;
  return meta;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  if (!webhookSecret || !supabaseUrl || !serviceRole) {
    return jsonResponse({ error: 'Billing webhook not configured' }, 503);
  }

  const stripe = new Stripe(stripeSecret, { apiVersion: '2023-10-16' });
  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return jsonResponse({ error: 'Missing stripe-signature' }, 400);
  }

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed', err);
    return jsonResponse({ error: 'Invalid signature' }, 400);
  }

  const db = supabaseAdmin();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id;
        const subscriptionId =
          typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
        const tenantId = await resolveTenantId(db, {
          tenantId: session.client_reference_id ?? session.metadata?.tenant_id,
          stripeCustomerId: customerId ?? null,
          customerEmail: session.customer_details?.email ?? session.customer_email,
        });
        if (tenantId && customerId) {
          await linkStripeCustomer(db, tenantId, customerId, subscriptionId ?? null);
        }
        await recordPaymentEvent(db, tenantId, event.type, centsToEur(session.amount_total), 'completed', {
          session_id: session.id,
        });
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
        const tenantId = await resolveTenantId(db, {
          tenantId: subscription.metadata?.tenant_id,
          stripeCustomerId: customerId,
        });
        if (tenantId) {
          await applySubscriptionUpdate(db, tenantId, subscription);
        }
        await recordPaymentEvent(db, tenantId, event.type, null, subscription.status, {
          subscription_id: subscription.id,
        });
        break;
      }
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
        const tenantId = await resolveTenantId(db, { stripeCustomerId: customerId });
        if (tenantId) {
          await db.from('tenants').update({ billing_status: 'canceled' }).eq('id', tenantId);
        }
        await recordPaymentEvent(db, tenantId, event.type, null, 'canceled', {
          subscription_id: subscription.id,
        });
        break;
      }
      case 'invoice.finalized': {
        const invoice = event.data.object as Stripe.Invoice;
        await processInvoiceFinalized(db, invoice);
        const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;
        const tenantId = await resolveTenantId(db, { stripeCustomerId: customerId });
        await recordPaymentEvent(db, tenantId, event.type, centsToEur(invoice.total), 'finalized', {
          invoice_id: invoice.id,
        });
        break;
      }
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;
        const tenantId = await resolveTenantId(db, { stripeCustomerId: customerId });
        if (tenantId && metaPlanFromInvoice(invoice)) {
          const meta = metaPlanFromInvoice(invoice)!;
          const patch: Record<string, string> = { billing_status: 'active' };
          if (meta.plan) patch.plan = meta.plan;
          if (meta.interval) patch.billing_interval = meta.interval;
          await db.from('tenants').update(patch).eq('id', tenantId);
        }
        await recordPaymentEvent(db, tenantId, event.type, centsToEur(invoice.total), 'paid', {
          invoice_id: invoice.id,
        });
        break;
      }
      default:
        break;
    }
  } catch (err) {
    console.error('stripe-webhook handler error', err);
    return jsonResponse({ error: 'Handler failed' }, 500);
  }

  return jsonResponse({ received: true });
});