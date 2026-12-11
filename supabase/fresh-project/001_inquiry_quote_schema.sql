DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'inquiries'
      AND column_name = 'client_id'
  ) THEN
    RAISE EXCEPTION 'Legacy public.inquiries.client_id detected. This setup is only for a fresh Supabase project.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  address text,
  city text,
  state text,
  zip text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS customers_shop_email_unique_idx
  ON public.customers (shop_id, lower(email));

CREATE TABLE IF NOT EXISTS public.inquiry_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL DEFAULT 'Cake Inquiry',
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  branding jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id)
);

CREATE TABLE IF NOT EXISTS public.inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL,
  form_id uuid,
  type text NOT NULL DEFAULT 'celebration' CHECK (type IN ('celebration', 'wedding', 'corporate')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'quoted', 'booked', 'declined')),
  source text NOT NULL DEFAULT 'internal' CHECK (source IN ('internal', 'public_form')),
  event_date date,
  fulfillment_type text CHECK (fulfillment_type IN ('pickup', 'delivery')),
  pickup_time text,
  delivery_time text,
  event_time text,
  occasion text,
  venue text,
  address text,
  guest_count integer CHECK (guest_count IS NULL OR guest_count >= 0),
  budget text,
  theme text,
  colors text,
  tasting boolean,
  referral text,
  dietary_notes text,
  additional_notes text,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  assigned_to text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id),
  FOREIGN KEY (shop_id, customer_id) REFERENCES public.customers(shop_id, id)
    ON DELETE RESTRICT,
  FOREIGN KEY (shop_id, form_id) REFERENCES public.inquiry_forms(shop_id, id)
);

CREATE INDEX IF NOT EXISTS inquiries_shop_status_submitted_idx
  ON public.inquiries (shop_id, status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS inquiries_customer_idx
  ON public.inquiries (shop_id, customer_id);

CREATE TABLE IF NOT EXISTS public.inquiry_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  inquiry_id uuid NOT NULL,
  service_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shop_id, inquiry_id) REFERENCES public.inquiries(shop_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS inquiry_items_inquiry_idx
  ON public.inquiry_items (shop_id, inquiry_id);

CREATE TABLE IF NOT EXISTS public.inquiry_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  inquiry_id uuid NOT NULL,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shop_id, inquiry_id) REFERENCES public.inquiries(shop_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS inquiry_files_inquiry_idx
  ON public.inquiry_files (shop_id, inquiry_id);

CREATE TABLE IF NOT EXISTS public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  inquiry_id uuid,
  customer_id uuid NOT NULL,
  quote_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  type text NOT NULL DEFAULT 'celebration'
    CHECK (type IN ('celebration', 'wedding', 'corporate')),
  event_date date,
  fulfillment_type text CHECK (fulfillment_type IN ('pickup', 'delivery')),
  pickup_time text,
  delivery_time text,
  event_time text,
  venue text,
  address text,
  guest_count integer CHECK (guest_count IS NULL OR guest_count >= 0),
  budget text,
  theme text,
  colors text,
  tasting boolean,
  dietary_notes text,
  subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  discount_type text NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(12, 2) NOT NULL DEFAULT 0,
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0,
  tax_rate numeric(7, 4) NOT NULL DEFAULT 0,
  tax_amount numeric(12, 2) NOT NULL DEFAULT 0,
  shipping_fee numeric(12, 2) NOT NULL DEFAULT 0,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  quote_date date NOT NULL DEFAULT current_date,
  expiration_date date,
  customer_notes text,
  internal_notes text,
  terms_conditions text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id),
  UNIQUE (shop_id, quote_number),
  FOREIGN KEY (shop_id, inquiry_id) REFERENCES public.inquiries(shop_id, id)
    ON DELETE CASCADE,
  FOREIGN KEY (shop_id, customer_id) REFERENCES public.customers(shop_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS quotes_inquiry_idx
  ON public.quotes (shop_id, inquiry_id);

CREATE TABLE IF NOT EXISTS public.quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  quote_id uuid NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  quantity numeric(12, 3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL DEFAULT 0,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shop_id, quote_id) REFERENCES public.quotes(shop_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS quote_items_quote_idx
  ON public.quote_items (shop_id, quote_id);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  event_date date NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_shop_event_date_idx
  ON public.orders (shop_id, event_date);

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users
    WHERE user_id = auth.uid() AND is_active
  );
$$;

CREATE OR REPLACE FUNCTION public.has_shop_access(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users
    WHERE user_id = auth.uid()
      AND shop_id = p_shop_id
      AND is_active
  );
$$;

CREATE OR REPLACE FUNCTION public.current_shop_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  selected_shop_id uuid;
BEGIN
  SELECT shop_id INTO selected_shop_id
  FROM public.staff_users
  WHERE user_id = auth.uid() AND is_active;

  IF selected_shop_id IS NULL THEN
    RAISE EXCEPTION 'No active shop membership is configured for this account';
  END IF;
  RETURN selected_shop_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_shop_access_for_folder(p_shop_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users
    WHERE user_id = auth.uid()
      AND shop_id::text = p_shop_id
      AND is_active
  );
$$;

CREATE OR REPLACE FUNCTION public.upsert_inquiry_customer(
  p_shop_id uuid,
  p_first_name text,
  p_last_name text,
  p_email text,
  p_phone text,
  p_address text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  customer_id uuid;
BEGIN
  IF NOT public.has_shop_access(p_shop_id) THEN
    RAISE EXCEPTION 'Staff access to this shop is required';
  END IF;
  IF nullif(trim(p_email), '') IS NULL THEN
    RAISE EXCEPTION 'Email is required';
  END IF;

  INSERT INTO public.customers (shop_id, first_name, last_name, email, phone, address, updated_at)
  VALUES (
    p_shop_id,
    coalesce(trim(p_first_name), ''),
    coalesce(trim(p_last_name), ''),
    lower(trim(p_email)),
    coalesce(trim(p_phone), ''),
    nullif(trim(p_address), ''),
    now()
  )
  ON CONFLICT (shop_id, lower(email)) DO UPDATE
  SET first_name = EXCLUDED.first_name,
      last_name = EXCLUDED.last_name,
      phone = EXCLUDED.phone,
      address = EXCLUDED.address,
      updated_at = now()
  RETURNING id INTO customer_id;

  RETURN customer_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_public_inquiry(payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  inquiry_id uuid;
  customer_id uuid;
  form_shop_id uuid;
  form_id uuid := nullif(payload->>'form_id', '')::uuid;
  customer_email text := lower(trim(coalesce(payload->>'email', '')));
  customer_name text := trim(coalesce(payload->>'name', ''));
  name_parts text[];
  inquiry_type text := lower(coalesce(payload->>'type', 'celebration'));
  safe_fulfillment text := lower(coalesce(payload->>'fulfillment_type', ''));
  item jsonb;
BEGIN
  IF form_id IS NULL OR customer_email = '' OR customer_name = '' THEN
    RAISE EXCEPTION 'An active form, customer name, and email are required';
  END IF;

  SELECT shop_id INTO form_shop_id
  FROM public.inquiry_forms
  WHERE id = form_id AND is_active;
  IF form_shop_id IS NULL THEN
    RAISE EXCEPTION 'The inquiry form is unavailable';
  END IF;

  IF inquiry_type NOT IN ('celebration', 'wedding', 'corporate') THEN
    inquiry_type := 'celebration';
  END IF;
  IF safe_fulfillment NOT IN ('pickup', 'delivery') THEN
    safe_fulfillment := NULL;
  END IF;
  name_parts := regexp_split_to_array(customer_name, '\s+');

  SELECT id INTO customer_id
  FROM public.customers
  WHERE shop_id = form_shop_id AND lower(email) = customer_email
  LIMIT 1;

  IF customer_id IS NULL THEN
    INSERT INTO public.customers (shop_id, first_name, last_name, email, phone)
    VALUES (
      form_shop_id,
      coalesce(name_parts[1], ''),
      CASE WHEN cardinality(name_parts) > 1 THEN array_to_string(name_parts[2:], ' ') ELSE '' END,
      customer_email,
      coalesce(payload->>'phone', '')
    )
    ON CONFLICT (shop_id, lower(email)) DO NOTHING
    RETURNING id INTO customer_id;

    IF customer_id IS NULL THEN
      SELECT id INTO customer_id
      FROM public.customers
      WHERE shop_id = form_shop_id AND lower(email) = customer_email
      LIMIT 1;
    END IF;
  END IF;

  INSERT INTO public.inquiries (
    shop_id, customer_id, form_id, type, status, source, event_date, fulfillment_type,
    pickup_time, delivery_time, event_time, occasion, venue, address, guest_count,
    budget, theme, colors, tasting, referral, dietary_notes, additional_notes, answers, actions
  )
  VALUES (
    form_shop_id, customer_id, form_id, inquiry_type, 'new', 'public_form',
    nullif(payload->>'event_date', '')::date,
    safe_fulfillment,
    nullif(payload->>'pickup_time', ''),
    nullif(payload->>'delivery_time', ''),
    nullif(payload->>'event_time', ''),
    nullif(payload->>'occasion', ''),
    nullif(payload->>'venue', ''),
    nullif(payload->>'address', ''),
    nullif(payload->>'guest_count', '')::integer,
    nullif(payload->>'budget', ''),
    nullif(payload->>'theme', ''),
    nullif(payload->>'colors', ''),
    nullif(payload->>'tasting', '')::boolean,
    nullif(payload->>'referral', ''),
    nullif(payload->>'dietary_notes', ''),
    nullif(payload->>'additional_notes', ''),
    coalesce(payload->'answers', '{}'::jsonb),
    jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(),
      'type', 'status_change',
      'description', 'Inquiry submitted',
      'performedBy', 'System',
      'performedAt', now(),
      'details', jsonb_build_object('newStatus', 'new')
    ))
  )
  RETURNING id INTO inquiry_id;

  IF jsonb_typeof(payload->'items') = 'array' THEN
    FOR item IN SELECT value FROM jsonb_array_elements(payload->'items')
    LOOP
      INSERT INTO public.inquiry_items (shop_id, inquiry_id, service_name, description, quantity)
      VALUES (
        form_shop_id,
        inquiry_id,
        coalesce(nullif(item->>'service_name', ''), 'Requested service'),
        coalesce(item->>'description', ''),
        greatest(coalesce(nullif(item->>'quantity', '')::integer, 1), 1)
      );
    END LOOP;
  END IF;

  RETURN inquiry_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_quote_from_inquiry(p_quote jsonb, p_items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  quote_id uuid;
  linked_inquiry_id uuid := nullif(p_quote->>'inquiry_id', '')::uuid;
  linked_customer_id uuid;
  quote_shop_id uuid;
  quote_customer_id uuid := nullif(p_quote->>'customer_id', '')::uuid;
  customer_email text := lower(trim(coalesce(p_quote->>'customer_email', '')));
  customer_name text := trim(coalesce(p_quote->>'customer_name', ''));
  name_parts text[];
  item jsonb;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Staff access required';
  END IF;

  IF linked_inquiry_id IS NOT NULL THEN
    SELECT shop_id, customer_id INTO quote_shop_id, linked_customer_id
    FROM public.inquiries
    WHERE id = linked_inquiry_id;
    IF quote_shop_id IS NULL THEN
      RAISE EXCEPTION 'Inquiry not found';
    END IF;
    IF NOT public.has_shop_access(quote_shop_id) THEN
      RAISE EXCEPTION 'Staff access to this shop is required';
    END IF;
    quote_customer_id := coalesce(quote_customer_id, linked_customer_id);
  ELSE
    quote_shop_id := public.current_shop_id();
  END IF;

  IF quote_customer_id IS NULL THEN
    IF customer_email = '' OR customer_name = '' THEN
      RAISE EXCEPTION 'A customer name and email are required';
    END IF;
    name_parts := regexp_split_to_array(customer_name, '\s+');
    INSERT INTO public.customers (shop_id, first_name, last_name, email, phone, address)
    VALUES (
      quote_shop_id,
      coalesce(name_parts[1], ''),
      CASE WHEN cardinality(name_parts) > 1 THEN array_to_string(name_parts[2:], ' ') ELSE '' END,
      customer_email,
      coalesce(p_quote->>'customer_phone', ''),
      nullif(p_quote->>'customer_address', '')
    )
    ON CONFLICT (shop_id, lower(email)) DO UPDATE
    SET first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        phone = EXCLUDED.phone,
        address = EXCLUDED.address,
        updated_at = now()
    RETURNING id INTO quote_customer_id;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.customers
    WHERE id = quote_customer_id AND shop_id = quote_shop_id
  ) THEN
    RAISE EXCEPTION 'Customer does not belong to this shop';
  END IF;

  INSERT INTO public.quotes (
    shop_id, inquiry_id, customer_id, quote_number, status, type, event_date,
    fulfillment_type, pickup_time, delivery_time, event_time, venue, address,
    guest_count, budget, theme, colors, tasting, dietary_notes, subtotal,
    discount_type, discount_value, discount_amount, tax_rate, tax_amount,
    shipping_fee, total, quote_date, expiration_date, customer_notes,
    internal_notes, terms_conditions
  )
  VALUES (
    quote_shop_id,
    linked_inquiry_id,
    quote_customer_id,
    coalesce(p_quote->>'quote_number', 'Q-' || to_char(now(), 'YYYYMMDDHH24MISS')),
    coalesce(p_quote->>'status', 'draft'),
    coalesce(p_quote->>'type', 'celebration'),
    nullif(p_quote->>'event_date', '')::date,
    nullif(p_quote->>'fulfillment_type', ''),
    nullif(p_quote->>'pickup_time', ''),
    nullif(p_quote->>'delivery_time', ''),
    nullif(p_quote->>'event_time', ''),
    nullif(p_quote->>'venue', ''),
    nullif(p_quote->>'address', ''),
    nullif(p_quote->>'guest_count', '')::integer,
    nullif(p_quote->>'budget', ''),
    nullif(p_quote->>'theme', ''),
    nullif(p_quote->>'colors', ''),
    nullif(p_quote->>'tasting', '')::boolean,
    nullif(p_quote->>'dietary_notes', ''),
    coalesce(nullif(p_quote->>'subtotal', '')::numeric, 0),
    coalesce(p_quote->>'discount_type', 'percentage'),
    coalesce(nullif(p_quote->>'discount_value', '')::numeric, 0),
    coalesce(nullif(p_quote->>'discount_amount', '')::numeric, 0),
    coalesce(nullif(p_quote->>'tax_rate', '')::numeric, 0),
    coalesce(nullif(p_quote->>'tax_amount', '')::numeric, 0),
    coalesce(nullif(p_quote->>'shipping_fee', '')::numeric, 0),
    coalesce(nullif(p_quote->>'total', '')::numeric, 0),
    coalesce(nullif(p_quote->>'quote_date', '')::date, current_date),
    nullif(p_quote->>'expiration_date', '')::date,
    nullif(p_quote->>'customer_notes', ''),
    nullif(p_quote->>'internal_notes', ''),
    nullif(p_quote->>'terms_conditions', '')
  )
  RETURNING id INTO quote_id;

  IF jsonb_typeof(p_items) = 'array' THEN
    FOR item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO public.quote_items (shop_id, quote_id, name, description, quantity, unit_price, total)
      VALUES (
        quote_shop_id,
        quote_id,
        coalesce(nullif(item->>'name', ''), 'Item'),
        coalesce(item->>'description', ''),
        greatest(coalesce(nullif(item->>'quantity', '')::numeric, 1), 0.001),
        coalesce(nullif(item->>'unit_price', '')::numeric, 0),
        coalesce(nullif(item->>'total', '')::numeric, 0)
      );
    END LOOP;
  END IF;

  IF linked_inquiry_id IS NOT NULL THEN
    UPDATE public.inquiries
    SET status = 'quoted',
        updated_at = now(),
        actions = coalesce(actions, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
          'id', gen_random_uuid(),
          'type', 'status_change',
          'description', 'Quote created',
          'performedBy', 'Staff',
          'performedAt', now(),
          'details', jsonb_build_object('previousStatus', status, 'newStatus', 'quoted')
        ))
    WHERE id = linked_inquiry_id;
  END IF;

  RETURN quote_id;
END;
$$;

REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_shop_access(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_shop_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_shop_access_for_folder(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.upsert_inquiry_customer(uuid, text, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_public_inquiry(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_quote_from_inquiry(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_shop_access(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_shop_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_shop_access_for_folder(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_inquiry_customer(uuid, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_inquiry(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_quote_from_inquiry(jsonb, jsonb) TO authenticated;

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_members_read ON public.shops;
CREATE POLICY shop_members_read ON public.shops
  FOR SELECT TO authenticated USING (public.has_shop_access(id));

DROP POLICY IF EXISTS staff_users_read_self ON public.staff_users;
CREATE POLICY staff_users_read_self ON public.staff_users
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS active_public_forms_read ON public.inquiry_forms;
CREATE POLICY active_public_forms_read ON public.inquiry_forms
  FOR SELECT TO anon, authenticated USING (is_active);

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'customers', 'inquiries', 'inquiry_items', 'inquiry_files',
    'quotes', 'quote_items', 'orders'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS shop_members_access ON public.%I', table_name);
    EXECUTE format(
      'CREATE POLICY shop_members_access ON public.%I FOR ALL TO authenticated USING (public.has_shop_access(shop_id)) WITH CHECK (public.has_shop_access(shop_id))',
      table_name
    );
  END LOOP;

  EXECUTE 'DROP POLICY IF EXISTS shop_members_access ON public.inquiry_forms';
  EXECUTE 'CREATE POLICY shop_members_access ON public.inquiry_forms FOR ALL TO authenticated USING (public.has_shop_access(shop_id)) WITH CHECK (public.has_shop_access(shop_id))';
END $$;

REVOKE ALL ON public.shops, public.staff_users, public.customers, public.inquiry_forms,
  public.inquiries, public.inquiry_items, public.inquiry_files,
  public.quotes, public.quote_items, public.orders FROM anon, authenticated;
GRANT SELECT ON public.shops, public.staff_users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers, public.inquiry_forms,
  public.inquiries, public.inquiry_items, public.inquiry_files,
  public.quotes, public.quote_items, public.orders TO authenticated;
GRANT SELECT ON public.inquiry_forms TO anon;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'inquiry-files',
  'inquiry-files',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS staff_upload_inquiry_files ON storage.objects;
CREATE POLICY staff_upload_inquiry_files ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'inquiry-files'
    AND public.has_shop_access_for_folder((storage.foldername(name))[1])
  );

DROP POLICY IF EXISTS staff_read_inquiry_files ON storage.objects;
CREATE POLICY staff_read_inquiry_files ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'inquiry-files'
    AND public.has_shop_access_for_folder((storage.foldername(name))[1])
  );

DROP POLICY IF EXISTS staff_delete_inquiry_files ON storage.objects;
CREATE POLICY staff_delete_inquiry_files ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'inquiry-files'
    AND public.has_shop_access_for_folder((storage.foldername(name))[1])
  );
