import { requireSupabase } from '../lib/supabase';
import { Inquiry, InquiryAction, InquiryFile, InquiryItem, InquiryStatus } from '../types';

export interface InquirySubmission {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  type: Inquiry['type'];
  eventDate?: string;
  fulfillmentType?: 'pickup' | 'delivery';
  pickupTime?: string;
  deliveryTime?: string;
  eventTime?: string;
  occasion?: string;
  venue?: string;
  address?: string;
  guestCount?: number;
  budget?: string;
  theme?: string;
  colors?: string;
  tasting?: boolean;
  referral?: string;
  dietaryNotes?: string;
  additionalNotes?: string;
  source?: string;
  formId?: string;
  shopId?: string;
  answers?: Record<string, unknown>;
  items?: Array<Pick<InquiryItem, 'serviceName' | 'description' | 'quantity'>>;
  files?: File[];
}

interface DatabaseInquiry extends Record<string, unknown> {
  id: string;
  shop_id: string;
  type: Inquiry['type'];
  status: InquiryStatus;
  source: string;
  event_date: string | null;
  fulfillment_type: Inquiry['fulfillmentType'] | null;
  pickup_time: string | null;
  delivery_time: string | null;
  event_time: string | null;
  occasion: string | null;
  venue: string | null;
  address: string | null;
  guest_count: number | null;
  budget: string | null;
  theme: string | null;
  colors: string | null;
  tasting: boolean | null;
  referral: string | null;
  dietary_notes: string | null;
  additional_notes: string | null;
  answers: Record<string, unknown> | null;
  actions: InquiryAction[] | null;
  inquiry_number: string;
  job_base: string;
  submitted_at: string;
  updated_at: string;
  customer: Record<string, unknown> | null;
  inquiry_items: Record<string, unknown>[] | null;
  inquiry_files: Record<string, unknown>[] | null;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function combineFailures(primary: unknown, cleanup: unknown, context: string): Error {
  return new Error(`${context}: ${getErrorMessage(primary)} Cleanup also failed: ${getErrorMessage(cleanup)}`);
}

function mapInquiry(row: DatabaseInquiry): Inquiry {
  const customer = row.customer ?? {};
  const answers = row.answers ?? {};
  const items = (row.inquiry_items ?? []).map(item => ({
    id: asString(item.id),
    serviceName: asString(item.service_name),
    description: asString(item.description),
    quantity: Number(item.quantity ?? 1),
  } satisfies InquiryItem));
  const files = (row.inquiry_files ?? []).map(file => ({
    id: asString(file.id),
    storagePath: asString(file.storage_path),
    fileName: asString(file.file_name),
    mimeType: asString(file.mime_type),
    sizeBytes: Number(file.size_bytes ?? 0),
  } satisfies InquiryFile));
  const services = items.map(item => item.serviceName);
  const tasting = row.tasting ?? answers.tasting === true;
  const dietaryRestrictions = Array.isArray(answers.dietary_restrictions)
    ? answers.dietary_restrictions.filter((value): value is string => typeof value === 'string')
    : [];
  const occasion = row.occasion ?? asString(answers.occasion);
  const details: Inquiry['details'] = row.type === 'wedding'
    ? {
      weddingDate: row.event_date ?? '',
      occasion,
      venue: row.venue ?? undefined,
      weddingSize: 'medium',
      services,
      dietaryRestrictions,
      deliverySetup: row.fulfillment_type === 'delivery',
      tastingRequested: tasting,
      budgetRange: row.budget ?? undefined,
    }
    : row.type === 'corporate'
      ? {
        companyName: asString(answers.company_name),
        eventType: row.type,
        occasion,
        services,
        recurring: answers.recurring === true,
        brandingRequired: answers.branding_required === true,
        deliveryAddress: row.address ?? undefined,
        contactPerson: {
          name: `${asString(customer.first_name)} ${asString(customer.last_name)}`.trim(),
          title: '',
          department: '',
        },
        approvalProcess: asString(answers.approval_process) || undefined,
        invoicingRequirements: asString(answers.invoicing_requirements) || undefined,
      }
      : {
        eventType: row.type,
        occasion,
        guestCount: String(row.guest_count ?? ''),
        services,
        theme: row.theme ?? undefined,
        colors: row.colors ?? undefined,
        cakeTasting: tasting,
        Poc: '',
      };

  return {
    id: row.id,
    inquiryNumber: row.inquiry_number,
    jobBase: row.job_base,
    shopId: row.shop_id,
    customerId: asString(customer.id),
    type: row.type,
    status: row.status,
    source: row.source,
    firstName: asString(customer.first_name),
    lastName: asString(customer.last_name),
    email: asString(customer.email),
    phone: asString(customer.phone),
    eventDate: row.event_date ?? '',
    fulfillmentType: row.fulfillment_type ?? 'pickup',
    pickupTime: row.pickup_time ?? undefined,
    deliveryTime: row.delivery_time ?? undefined,
    eventTime: row.event_time ?? undefined,
    occasion: row.occasion ?? undefined,
    venue: row.venue ?? undefined,
    address: row.address ?? undefined,
    guestCount: row.guest_count ?? undefined,
    budget: row.budget ?? undefined,
    theme: row.theme ?? undefined,
    colors: row.colors ?? undefined,
    tasting: row.tasting ?? undefined,
    referral: row.referral ?? undefined,
    hearAboutUs: row.referral ?? undefined,
    dietaryNotes: row.dietary_notes ?? undefined,
    additionalNotes: row.additional_notes ?? undefined,
    answers,
    items,
    files,
    details,
    submittedAt: row.submitted_at,
    lastUpdated: row.updated_at,
    assignedTo: typeof row.assigned_to === 'string' ? row.assigned_to : undefined,
    actions: Array.isArray(row.actions) ? row.actions : [],
  };
}

const joinedInquiry = '*, customer:customers(*), inquiry_items(*), inquiry_files(*)';

export async function listInquiries(): Promise<Inquiry[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('inquiries')
    .select(joinedInquiry)
    .order('submitted_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as DatabaseInquiry[]).map(mapInquiry);
}

export async function getInquiry(id: string): Promise<Inquiry> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('inquiries')
    .select(joinedInquiry)
    .eq('id', id)
    .single();
  if (error) throw error;
  return mapInquiry(data as unknown as DatabaseInquiry);
}

async function getCurrentShopId(): Promise<string> {
  const { data, error } = await requireSupabase().rpc('current_shop_id');
  if (error) throw error;
  return data;
}

async function findOrUpsertCustomer(submission: InquirySubmission, shopId: string): Promise<string> {
  const { data, error } = await requireSupabase().rpc('upsert_inquiry_customer', {
    p_shop_id: shopId,
    p_first_name: submission.firstName.trim(),
    p_last_name: submission.lastName.trim(),
    p_email: submission.email.trim().toLowerCase(),
    p_phone: submission.phone.trim(),
    p_address: submission.address || null,
  });
  if (error) throw error;
  return data;
}

export async function createInquiry(submission: InquirySubmission): Promise<string> {
  const client = requireSupabase();
  const items = submission.items ?? [];

  if (submission.source === 'public_form') {
    const { data: inquiryNumber, error } = await client.rpc('submit_public_inquiry', {
      payload: {
        first_name: submission.firstName,
        last_name: submission.lastName,
        name: `${submission.firstName} ${submission.lastName}`.trim(),
        email: submission.email.trim().toLowerCase(),
        phone: submission.phone,
        type: submission.type,
        event_date: submission.eventDate || null,
        fulfillment_type: submission.fulfillmentType || null,
        pickup_time: submission.pickupTime || null,
        delivery_time: submission.deliveryTime || null,
        event_time: submission.eventTime || null,
        occasion: submission.occasion || null,
        venue: submission.venue || null,
        address: submission.address || null,
        guest_count: submission.guestCount?.toString() ?? null,
        budget: submission.budget || null,
        theme: submission.theme || null,
        colors: submission.colors || null,
        tasting: submission.tasting === undefined ? null : String(submission.tasting),
        referral: submission.referral || null,
        dietary_notes: submission.dietaryNotes || null,
        additional_notes: submission.additionalNotes || null,
        form_id: submission.formId || null,
        answers: submission.answers ?? {},
        items: items.map(item => ({
          service_name: item.serviceName,
          description: item.description,
          quantity: item.quantity,
        })),
      },
    });
    if (error) throw error;
    if (submission.files?.length && submission.shopId) {
      const uploadedFiles: Array<{ storage_path: string; file_name: string; mime_type: string; size_bytes: number }> = [];
      for (const file of submission.files) {
        if (file.size > 10 * 1024 * 1024) {
          throw new Error(`${file.name} exceeds the 10 MB upload limit.`);
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${submission.shopId}/${inquiryNumber}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await client.storage
          .from('inquiry-files')
          .upload(storagePath, file, { cacheControl: '3600', upsert: false });
        if (uploadError) throw uploadError;
        uploadedFiles.push({
          storage_path: storagePath,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
        });
      }
      if (uploadedFiles.length) {
        const { error: attachError } = await client.rpc('attach_public_inquiry_files', {
          p_inquiry_number: inquiryNumber,
          p_files: uploadedFiles,
        });
        if (attachError) throw attachError;
      }
    }
    return inquiryNumber;
  }

  const shopId = submission.shopId ?? await getCurrentShopId();
  const customerId = await findOrUpsertCustomer(submission, shopId);
  const { data: inserted, error: inquiryError } = await client
    .from('inquiries')
    .insert({
      shop_id: shopId,
      customer_id: customerId,
      type: submission.type,
      status: 'new',
      source: submission.source ?? 'internal',
      event_date: submission.eventDate || null,
      fulfillment_type: submission.fulfillmentType || null,
      pickup_time: submission.pickupTime || null,
      delivery_time: submission.deliveryTime || null,
      event_time: submission.eventTime || null,
      occasion: submission.occasion || null,
      venue: submission.venue || null,
      address: submission.address || null,
      guest_count: submission.guestCount ?? null,
      budget: submission.budget || null,
      theme: submission.theme || null,
      colors: submission.colors || null,
      tasting: submission.tasting ?? null,
      referral: submission.referral || null,
      dietary_notes: submission.dietaryNotes || null,
      additional_notes: submission.additionalNotes || null,
      answers: submission.answers ?? {},
      form_id: submission.formId || null,
      actions: [{
        id: crypto.randomUUID(),
        type: 'status_change',
        description: 'Inquiry submitted',
        performedBy: 'System',
        performedAt: new Date().toISOString(),
        details: { newStatus: 'new' },
      }],
    })
    .select('id')
    .single();
  if (inquiryError) throw inquiryError;

  if (items.length) {
    const { error } = await client.from('inquiry_items').insert(items.map(item => ({
      shop_id: shopId,
      inquiry_id: inserted.id,
      service_name: item.serviceName,
      description: item.description,
      quantity: item.quantity,
    })));
    if (error) {
      const { error: cleanupError } = await client.from('inquiries').delete().eq('id', inserted.id);
      if (cleanupError) throw combineFailures(error, cleanupError, 'Inquiry save failed');
      throw error;
    }
  }

  if (submission.files?.length) {
    try {
      await uploadInquiryFiles(inserted.id, submission.files);
    } catch (error) {
      const { error: cleanupError } = await client.from('inquiries').delete().eq('id', inserted.id);
      if (cleanupError) throw combineFailures(error, cleanupError, 'Inquiry file upload failed');
      throw error;
    }
  }

  return inserted.id;
}

export async function updateInquiryStatus(id: string, status: InquiryStatus): Promise<void> {
  const client = requireSupabase();
  const inquiry = await getInquiry(id);
  if (inquiry.status === status) return;
  const now = new Date().toISOString();
  const action: InquiryAction = {
    id: crypto.randomUUID(),
    type: 'status_change',
    description: `Status changed from ${inquiry.status} to ${status}`,
    performedBy: 'Staff',
    performedAt: now,
    details: { previousStatus: inquiry.status, newStatus: status },
  };
  const { data, error } = await client
    .from('inquiries')
    .update({ status, updated_at: now, actions: [...inquiry.actions, action] })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new Error(
      'No inquiry row was updated. The inquiry may no longer exist, or staff UPDATE access may be blocked by row-level security.',
    );
  }
}

export async function appendInquiryAction(id: string, action: InquiryAction): Promise<void> {
  const client = requireSupabase();
  const inquiry = await getInquiry(id);
  const { error } = await client
    .from('inquiries')
    .update({ actions: [...inquiry.actions, action], updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteInquiry(id: string): Promise<void> {
  const { error } = await requireSupabase().from('inquiries').delete().eq('id', id);
  if (error) throw error;
}

export async function uploadInquiryFiles(inquiryId: string, files: File[]): Promise<InquiryFile[]> {
  const client = requireSupabase();
  const inquiry = await getInquiry(inquiryId);
  if (!inquiry.shopId) throw new Error('The inquiry is missing its shop association.');
  const uploaded: InquiryFile[] = [];
  const uploadedPaths: string[] = [];

  try {
    for (const file of files) {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(`${file.name} exceeds the 10 MB upload limit.`);
      }
      if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'].includes(file.type)) {
        throw new Error(`${file.name} is not a supported image or PDF file.`);
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${inquiry.shopId}/${inquiryId}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await client.storage
        .from('inquiry-files')
        .upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      uploadedPaths.push(storagePath);

      const { data, error } = await client.from('inquiry_files').insert({
        shop_id: inquiry.shopId,
        inquiry_id: inquiryId,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
      }).select('id, storage_path, file_name, mime_type, size_bytes').single();
      if (error) throw error;
      uploaded.push({
        id: data.id,
        storagePath: data.storage_path,
        fileName: data.file_name,
        mimeType: data.mime_type,
        sizeBytes: data.size_bytes,
      });
    }
  } catch (uploadError) {
    if (uploadedPaths.length) {
      const { error: metadataCleanupError } = await client.from('inquiry_files')
        .delete()
        .eq('inquiry_id', inquiryId)
        .in('storage_path', uploadedPaths);
      const { error: storageCleanupError } = await client.storage
        .from('inquiry-files')
        .remove(uploadedPaths);
      const cleanupErrors = [metadataCleanupError, storageCleanupError].filter(Boolean);
      if (cleanupErrors.length) {
        throw new Error(
          `Inquiry file upload failed: ${getErrorMessage(uploadError)} Cleanup also failed: ${
            cleanupErrors.map(getErrorMessage).join('; ')
          }`,
        );
      }
    }
    throw uploadError;
  }

  return uploaded;
}

export async function createInquiryFileSignedUrl(storagePath: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.storage.from('inquiry-files').createSignedUrl(storagePath, 60 * 15);
  if (error) throw error;
  return data.signedUrl;
}
