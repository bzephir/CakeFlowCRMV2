import { requireSupabase } from '../lib/supabase';

export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'declined' | 'expired';
export type ApprovalMethod = 'email' | 'phone' | 'in_person' | 'portal' | 'text';

interface DatabaseQuote extends Record<string, unknown> {
  id: string;
  inquiry_id: string | null;
  quote_number: string;
  job_base: string;
  status: QuoteStatus;
  type: string;
  event_date: string | null;
  event_time: string | null;
  venue: string | null;
  address: string | null;
  guest_count: number | null;
  budget: string | null;
  theme: string | null;
  colors: string | null;
  tasting: boolean | null;
  dietary_notes: string | null;
  fulfillment_type: 'pickup' | 'delivery' | null;
  pickup_time: string | null;
  delivery_time: string | null;
  quote_date: string;
  expiration_date: string | null;
  subtotal: number;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  shipping_fee: number;
  total: number;
  customer_notes: string | null;
  internal_notes: string | null;
  terms_conditions: string | null;
  approved_at: string | null;
  approved_by: string | null;
  approval_method: ApprovalMethod | null;
  customer: Record<string, unknown> | null;
  quote_items: Record<string, unknown>[] | null;
  inquiry: Record<string, unknown> | null;
}

interface DatabaseOrder extends Record<string, unknown> {
  id: string;
  quote_id: string;
  order_number: string;
  job_base: string;
  customer_id: string | null;
  customer_name: string;
  event_date: string;
  event_time: string | null;
  event_type: string | null;
  status: string;
  total: number;
  created_at: string;
  customer: Record<string, unknown> | null;
  order_items: Record<string, unknown>[] | null;
  quote: Record<string, unknown> | null;
}

export interface QuoteListItem {
  id: string;
  quoteNumber: string;
  jobBase: string;
  inquiryId: string | null;
  inquiryNumber: string | null;
  customer: string;
  email: string;
  issueDate: string;
  expiryDate: string;
  amount: number;
  status: QuoteStatus;
  eventDate: string;
  dueDate: string;
  eventType: string;
  fulfillmentType: 'pickup' | 'delivery';
  deliveryTime?: string;
  pickupTime?: string;
}

export interface QuoteDetailRecord {
  details?: unknown;
  poNumber?: string;
  id: string;
  quoteNumber: string;
  jobBase: string;
  inquiryId: string | null;
  inquiryNumber: string | null;
  issueDate: string;
  expiryDate: string;
  status: QuoteStatus;
  eventDate: string;
  eventType: string;
  fulfillmentType: 'pickup' | 'delivery';
  deliveryTime?: string;
  pickupTime?: string;
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    zip: string;
  };
  email: string;
  amount: number;
  dueDate: string;
  eventTime?: string;
  venue: string;
  address: string;
  guestCount: number | null;
  budget: string;
  theme: string;
  colors: string;
  tasting: boolean;
  dietaryNotes: string;
  lineItems: Array<{
    id: string;
    name: string;
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  subtotal: number;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  shippingFee: number;
  total: number;
  customerNotes: string;
  internalNotes: string;
  termsConditions: string;
  approvedAt: string | null;
  approvedBy: string | null;
  approvalMethod: ApprovalMethod | null;
}

export interface OrderListItem {
  id: string;
  orderNumber: string;
  jobBase: string;
  quoteId: string;
  quoteNumber: string;
  inquiryId: string | null;
  inquiryNumber: string | null;
  customerName: string;
  eventDate: string;
  dueDate: string;
  eventType: string;
  status: string;
  total: number;
  balance: number;
  createdAt: string;
}

export interface OrderDetailRecord extends OrderListItem {
  details?: unknown;
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    zip: string;
  };
  fulfillmentType: 'pickup' | 'delivery';
  eventTime?: string;
  pickupTime?: string;
  deliveryTime?: string;
  lineItems: QuoteDetailRecord['lineItems'];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  shippingFee: number;
  customerNotes: string;
  internalNotes: string;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function number(value: unknown): number {
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function nestedRecord(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) return nestedRecord(value[0]);
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : {};
}

function customerFields(value: unknown) {
  const customer = nestedRecord(value);
  return {
    id: text(customer.id),
    name: `${text(customer.first_name)} ${text(customer.last_name)}`.trim(),
    email: text(customer.email),
    phone: text(customer.phone),
    address: text(customer.address),
    city: text(customer.city),
    state: text(customer.state),
    zip: text(customer.zip),
  };
}

function mapQuote(row: DatabaseQuote): QuoteDetailRecord {
  const customer = customerFields(row.customer);
  const inquiry = nestedRecord(row.inquiry);
  const items = (row.quote_items ?? []).map(item => ({
    id: text(item.id),
    name: text(item.name),
    description: text(item.description),
    quantity: number(item.quantity),
    unitPrice: number(item.unit_price),
    total: number(item.total),
  }));
  const eventDate = text(row.event_date);
  const fulfillmentType = row.fulfillment_type === 'delivery' ? 'delivery' : 'pickup';

  return {
    id: row.id,
    quoteNumber: row.quote_number,
    jobBase: row.job_base,
    inquiryId: text(row.inquiry_id) || null,
    inquiryNumber: text(inquiry.inquiry_number) || null,
    customer,
    email: customer.email,
    issueDate: text(row.quote_date),
    expiryDate: text(row.expiration_date),
    amount: number(row.total),
    status: row.status,
    eventDate,
    dueDate: eventDate,
    eventType: text(row.type),
    fulfillmentType,
    deliveryTime: text(row.delivery_time) || undefined,
    pickupTime: text(row.pickup_time) || undefined,
    eventTime: text(row.event_time) || undefined,
    venue: text(row.venue),
    address: text(row.address),
    guestCount: row.guest_count === null ? null : number(row.guest_count),
    budget: text(row.budget),
    theme: text(row.theme),
    colors: text(row.colors),
    tasting: row.tasting === true,
    dietaryNotes: text(row.dietary_notes),
    lineItems: items,
    subtotal: number(row.subtotal),
    discountType: row.discount_type,
    discountValue: number(row.discount_value),
    discountAmount: number(row.discount_amount),
    taxRate: number(row.tax_rate),
    taxAmount: number(row.tax_amount),
    shippingFee: number(row.shipping_fee),
    total: number(row.total),
    customerNotes: text(row.customer_notes),
    internalNotes: text(row.internal_notes),
    termsConditions: text(row.terms_conditions),
    approvedAt: text(row.approved_at) || null,
    approvedBy: text(row.approved_by) || null,
    approvalMethod: row.approval_method,
  };
}

function mapOrder(row: DatabaseOrder): OrderListItem {
  const quote = nestedRecord(row.quote);
  const inquiry = nestedRecord(quote.inquiry);
  return {
    id: row.id,
    orderNumber: row.order_number,
    jobBase: row.job_base,
    quoteId: row.quote_id,
    quoteNumber: text(quote.quote_number),
    inquiryId: text(quote.inquiry_id) || null,
    inquiryNumber: text(inquiry.inquiry_number) || null,
    customerName: text(row.customer_name),
    eventDate: text(row.event_date),
    dueDate: text(row.event_date),
    eventType: text(row.event_type),
    status: text(row.status),
    total: number(row.total),
    balance: number(row.total),
    createdAt: text(row.created_at),
  };
}

const quoteSelect = '*, customer:customers(*), quote_items(*), inquiry:inquiries(inquiry_number)';
const orderSelect = '*, quote:quotes(quote_number, job_base, inquiry_id, inquiry:inquiries(inquiry_number))';

export async function listQuotes(): Promise<QuoteListItem[]> {
  const { data, error } = await requireSupabase()
    .from('quotes')
    .select(quoteSelect)
    .order('job_year', { ascending: false })
    .order('job_month', { ascending: false })
    .order('job_seq', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as DatabaseQuote[]).map(row => {
    const quote = mapQuote(row);
    return {
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      jobBase: quote.jobBase,
      inquiryId: quote.inquiryId,
      inquiryNumber: quote.inquiryNumber,
      customer: quote.customer.name,
      email: quote.customer.email,
      issueDate: quote.issueDate,
      expiryDate: quote.expiryDate,
      amount: quote.amount,
      status: quote.status,
      eventDate: quote.eventDate,
      dueDate: quote.dueDate,
      eventType: quote.eventType,
      fulfillmentType: quote.fulfillmentType,
      deliveryTime: quote.deliveryTime,
      pickupTime: quote.pickupTime,
    };
  });
}

export async function getQuote(id: string): Promise<QuoteDetailRecord> {
  const { data, error } = await requireSupabase()
    .from('quotes')
    .select(quoteSelect)
    .eq('id', id)
    .single();
  if (error) throw error;
  return mapQuote(data as unknown as DatabaseQuote);
}

export async function getQuoteForInquiry(inquiryId: string): Promise<QuoteDetailRecord | null> {
  const { data, error } = await requireSupabase()
    .from('quotes')
    .select(quoteSelect)
    .eq('inquiry_id', inquiryId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapQuote(data as unknown as DatabaseQuote) : null;
}

export async function approveQuote(quoteId: string, method: ApprovalMethod): Promise<void> {
  const { error } = await requireSupabase().rpc('approve_quote', {
    p_quote_id: quoteId,
    p_approval_method: method,
  });
  if (error) throw error;
}

export async function declineQuote(quoteId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('quotes')
    .update({ status: 'declined', updated_at: new Date().toISOString() })
    .eq('id', quoteId);
  if (error) throw error;
}

export async function convertQuoteToOrder(quoteId: string): Promise<{ id: string; orderNumber: string }> {
  const { data, error } = await requireSupabase().rpc('convert_approved_quote_to_order', {
    p_quote_id: quoteId,
  });
  if (error) throw error;
  const result = nestedRecord(Array.isArray(data) ? data[0] : data);
  return {
    id: text(result.order_id),
    orderNumber: text(result.order_number),
  };
}

export async function getOrderForQuote(quoteId: string): Promise<{ id: string; orderNumber: string } | null> {
  const { data, error } = await requireSupabase()
    .from('orders')
    .select('id, order_number')
    .eq('quote_id', quoteId)
    .maybeSingle();
  if (error) throw error;
  return data
    ? { id: data.id, orderNumber: data.order_number }
    : null;
}

export async function listOrders(): Promise<OrderListItem[]> {
  const { data, error } = await requireSupabase()
    .from('orders')
    .select(orderSelect)
    .order('job_year', { ascending: false })
    .order('job_month', { ascending: false })
    .order('job_seq', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as DatabaseOrder[]).map(mapOrder);
}

export async function getOrder(id: string): Promise<OrderDetailRecord> {
  const { data, error } = await requireSupabase()
    .from('orders')
    .select('*, quote:quotes(*)')
    .eq('id', id)
    .single();
  if (error) throw error;

  const order = data as unknown as DatabaseOrder;
  const quote = nestedRecord(order.quote);
  const quoteId = text(quote.id);
  const quoteDetail = await getQuote(quoteId);
  const summary = mapOrder({
    ...order,
    quote: {
      quote_number: quote.quote_number,
      job_base: quote.job_base,
      inquiry_id: quote.inquiry_id,
      inquiry: { inquiry_number: quoteDetail.inquiryNumber },
    },
  });

  return {
    ...summary,
    customer: quoteDetail.customer,
    fulfillmentType: quoteDetail.fulfillmentType,
    eventTime: quoteDetail.eventTime,
    pickupTime: quoteDetail.pickupTime,
    deliveryTime: quoteDetail.deliveryTime,
    lineItems: quoteDetail.lineItems,
    subtotal: quoteDetail.subtotal,
    taxRate: quoteDetail.taxRate,
    taxAmount: quoteDetail.taxAmount,
    shippingFee: quoteDetail.shippingFee,
    customerNotes: quoteDetail.customerNotes,
    internalNotes: quoteDetail.internalNotes,
  };
}
