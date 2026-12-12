import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import Stripe from 'https://esm.sh/stripe@14.25.0?target=deno';
import { buildPlatformSubscriptionUblXml } from '../_shared/platformUbl.ts';
import { maybeSendPeppol } from '../_shared/peppol.ts';
import {
  centsToEur,
  mapSubscriptionStatus,
  planLineDescription,
  readPlanMeta,
} from '../_shared/stripeBilling.ts';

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
        .eq('role', 'admin')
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
          await db
            .from('tenants')
            .update({ billing_status: 'canceled' })
            .eq('id', tenantId);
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

function metaPlanFromInvoice(invoice: Stripe.Invoice) {
  const line = invoice.lines?.data?.[0];
  const meta = { ...readPlanMeta(line?.price?.metadata), ...readPlanMeta(invoice.metadata) };
  if (!meta.plan && !meta.interval) return null;
  return meta;
}