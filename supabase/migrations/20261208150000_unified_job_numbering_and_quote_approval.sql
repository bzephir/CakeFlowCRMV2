DO $$
DECLARE
  has_quote_id boolean;
  unlinked_order_count bigint;
BEGIN
  IF EXISTS (
    SELECT inquiry_id
    FROM public.quotes
    WHERE inquiry_id IS NOT NULL
    GROUP BY inquiry_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'More than one quote is linked to an inquiry. Resolve duplicates before applying job numbering.';
  END IF;

  IF to_regclass('public.orders') IS NULL THEN
    RAISE EXCEPTION 'public.orders does not exist. This migration expects the fresh-project orders table.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'quote_id'
  ) INTO has_quote_id;

  IF has_quote_id THEN
    EXECUTE 'SELECT count(*) FROM public.orders WHERE quote_id IS NULL'
      INTO unlinked_order_count;
  ELSE
    EXECUTE 'SELECT count(*) FROM public.orders'
      INTO unlinked_order_count;
  END IF;

  IF unlinked_order_count > 0 THEN
    RAISE EXCEPTION 'Existing orders are not linked to quotes. Link them explicitly before applying this migration; no order-to-quote relationship will be guessed.';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.job_counters (
  year integer NOT NULL,
  month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  last_value integer NOT NULL CHECK (last_value >= 0),
  PRIMARY KEY (year, month)
);

ALTER TABLE public.job_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_counters FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.next_job_base()
RETURNS TABLE(job_year integer, job_month integer, job_seq integer, job_base text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_year integer := extract(year FROM timezone('America/New_York', now()))::integer;
  v_month integer := extract(month FROM timezone('America/New_York', now()))::integer;
  v_seq integer;
BEGIN
  INSERT INTO public.job_counters AS counter (year, month, last_value)
  VALUES (v_year, v_month, 1)
  ON CONFLICT (year, month) DO UPDATE
    SET last_value = counter.last_value + 1
  RETURNING last_value INTO v_seq;

  RETURN QUERY
  SELECT
    v_year,
    v_month,
    v_seq,
    lpad((v_year % 100)::text, 2, '0')
      || lpad(v_month::text, 2, '0')
      || '-'
    || CASE WHEN v_seq < 1000 THEN lpad(v_seq::text, 3, '0') ELSE v_seq::text END;
END;
$$;

REVOKE ALL ON FUNCTION public.next_job_base() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS job_year integer,
  ADD COLUMN IF NOT EXISTS job_month integer,
  ADD COLUMN IF NOT EXISTS job_seq integer,
  ADD COLUMN IF NOT EXISTS job_base text,
  ADD COLUMN IF NOT EXISTS inquiry_number text;

ALTER TABLE public.quotes
  ALTER COLUMN inquiry_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS job_year integer,
  ADD COLUMN IF NOT EXISTS job_month integer,
  ADD COLUMN IF NOT EXISTS job_seq integer,
  ADD COLUMN IF NOT EXISTS job_base text,
  ADD COLUMN IF NOT EXISTS quote_number text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by text,
  ADD COLUMN IF NOT EXISTS approval_method text,
  ADD COLUMN IF NOT EXISTS recorded_by uuid REFERENCES auth.users(id);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS quote_id uuid,
  ADD COLUMN IF NOT EXISTS customer_id uuid,
  ADD COLUMN IF NOT EXISTS event_type text,
  ADD COLUMN IF NOT EXISTS event_time text,
  ADD COLUMN IF NOT EXISTS total numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS job_year integer,
  ADD COLUMN IF NOT EXISTS job_month integer,
  ADD COLUMN IF NOT EXISTS job_seq integer,
  ADD COLUMN IF NOT EXISTS job_base text,
  ADD COLUMN IF NOT EXISTS order_number text;

CREATE TABLE IF NOT EXISTS public.quote_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  old_status text,
  new_status text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.quotes DROP CONSTRAINT IF EXISTS quotes_status_check;

INSERT INTO public.quote_audit_log (
  shop_id, quote_id, actor_id, event_type, old_status, new_status, details
)
SELECT
  quote.shop_id,
  quote.id,
  NULL,
  'status_changed',
  quote.status,
  CASE
    WHEN lower(quote.status) IN ('accepted', 'approved') THEN 'approved'
    WHEN lower(quote.status) IN ('rejected', 'declined') THEN 'declined'
    WHEN lower(quote.status) IN ('draft', 'sent', 'expired') THEN lower(quote.status)
    ELSE 'draft'
  END,
  jsonb_build_object('source', 'legacy status migration')
FROM public.quotes AS quote
WHERE quote.status IS DISTINCT FROM CASE
  WHEN lower(quote.status) IN ('accepted', 'approved') THEN 'approved'
  WHEN lower(quote.status) IN ('rejected', 'declined') THEN 'declined'
  WHEN lower(quote.status) IN ('draft', 'sent', 'expired') THEN lower(quote.status)
  ELSE 'draft'
END;

UPDATE public.quotes
SET status = CASE
  WHEN lower(status) IN ('accepted', 'approved') THEN 'approved'
  WHEN lower(status) IN ('rejected', 'declined') THEN 'declined'
  WHEN lower(status) IN ('draft', 'sent', 'expired') THEN lower(status)
  ELSE 'draft'
END;

UPDATE public.quotes AS quote
SET approved_at = coalesce(quote.approved_at, quote.updated_at, quote.created_at, now()),
    approval_method = coalesce(quote.approval_method, 'email'),
    approved_by = coalesce(
      quote.approved_by,
      nullif(trim(concat_ws(' ', customer.first_name, customer.last_name)), ''),
      customer.email
    )
FROM public.customers AS customer
WHERE quote.status = 'approved'
  AND quote.customer_id = customer.id
  AND (quote.approved_at IS NULL OR quote.approved_by IS NULL OR quote.approval_method IS NULL);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.quotes'::regclass
      AND conname = 'quotes_status_allowed_check'
  ) THEN
    ALTER TABLE public.quotes
      ADD CONSTRAINT quotes_status_allowed_check
      CHECK (status IN ('draft', 'sent', 'approved', 'declined', 'expired'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.quotes'::regclass
      AND conname = 'quotes_approval_method_check'
  ) THEN
    ALTER TABLE public.quotes
      ADD CONSTRAINT quotes_approval_method_check
      CHECK (
        approval_method IS NULL
        OR approval_method IN ('email', 'phone', 'in_person', 'portal', 'text')
      );
  END IF;
END;
$$;

DO $$
DECLARE
  row_to_number record;
  assigned_seq integer;
  assigned_base text;
  assigned_year integer;
  assigned_month integer;
BEGIN
  INSERT INTO public.job_counters (year, month, last_value)
  SELECT job_year, job_month, max(job_seq)
  FROM (
    SELECT job_year, job_month, job_seq FROM public.inquiries
    UNION ALL
    SELECT job_year, job_month, job_seq FROM public.quotes
    UNION ALL
    SELECT job_year, job_month, job_seq FROM public.orders
  ) AS assigned_jobs
  WHERE job_year IS NOT NULL AND job_month IS NOT NULL AND job_seq IS NOT NULL
  GROUP BY job_year, job_month
  ON CONFLICT (year, month) DO UPDATE
    SET last_value = greatest(public.job_counters.last_value, EXCLUDED.last_value);

  FOR row_to_number IN
    SELECT
      inquiry.id,
      coalesce(
        (to_jsonb(inquiry)->>'created_at')::timestamptz,
        (to_jsonb(inquiry)->>'submitted_at')::timestamptz,
        now()
      ) AS created_at
    FROM public.inquiries AS inquiry
    WHERE inquiry.job_base IS NULL
    ORDER BY created_at, inquiry.id
  LOOP
    assigned_year := extract(year FROM row_to_number.created_at AT TIME ZONE 'America/New_York')::integer;
    assigned_month := extract(month FROM row_to_number.created_at AT TIME ZONE 'America/New_York')::integer;

    INSERT INTO public.job_counters AS counter (year, month, last_value)
    VALUES (assigned_year, assigned_month, 1)
    ON CONFLICT (year, month) DO UPDATE
      SET last_value = counter.last_value + 1
    RETURNING last_value INTO assigned_seq;

    assigned_base := lpad((assigned_year % 100)::text, 2, '0')
      || lpad(assigned_month::text, 2, '0')
      || '-'
      || CASE WHEN assigned_seq < 1000 THEN lpad(assigned_seq::text, 3, '0') ELSE assigned_seq::text END;

    UPDATE public.inquiries
    SET job_year = assigned_year,
        job_month = assigned_month,
        job_seq = assigned_seq,
        job_base = assigned_base
    WHERE id = row_to_number.id;
  END LOOP;

  UPDATE public.quotes AS quote
  SET job_year = inquiry.job_year,
      job_month = inquiry.job_month,
      job_seq = inquiry.job_seq,
      job_base = inquiry.job_base
  FROM public.inquiries AS inquiry
  WHERE quote.inquiry_id = inquiry.id
    AND quote.job_base IS NULL;

  FOR row_to_number IN
    SELECT
      quote.id,
      coalesce((to_jsonb(quote)->>'created_at')::timestamptz, now()) AS created_at
    FROM public.quotes AS quote
    WHERE quote.inquiry_id IS NULL
      AND quote.job_base IS NULL
    ORDER BY created_at, quote.id
  LOOP
    assigned_year := extract(year FROM row_to_number.created_at AT TIME ZONE 'America/New_York')::integer;
    assigned_month := extract(month FROM row_to_number.created_at AT TIME ZONE 'America/New_York')::integer;

    INSERT INTO public.job_counters AS counter (year, month, last_value)
    VALUES (assigned_year, assigned_month, 1)
    ON CONFLICT (year, month) DO UPDATE
      SET last_value = counter.last_value + 1
    RETURNING last_value INTO assigned_seq;

    assigned_base := lpad((assigned_year % 100)::text, 2, '0')
      || lpad(assigned_month::text, 2, '0')
      || '-'
      || CASE WHEN assigned_seq < 1000 THEN lpad(assigned_seq::text, 3, '0') ELSE assigned_seq::text END;

    UPDATE public.quotes
    SET job_year = assigned_year,
        job_month = assigned_month,
        job_seq = assigned_seq,
        job_base = assigned_base
    WHERE id = row_to_number.id;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM public.quotes AS quote
    JOIN public.inquiries AS inquiry ON inquiry.id = quote.inquiry_id
    WHERE quote.job_base IS DISTINCT FROM inquiry.job_base
  ) THEN
    RAISE EXCEPTION 'A linked quote has a job base that does not match its inquiry.';
  END IF;

  UPDATE public.inquiries
  SET inquiry_number = 'INQ-' || job_base
  WHERE inquiry_number IS DISTINCT FROM 'INQ-' || job_base;

  UPDATE public.quotes
  SET quote_number = 'Q-' || job_base
  WHERE quote_number IS DISTINCT FROM 'Q-' || job_base;

  UPDATE public.orders AS order_row
  SET job_year = quote.job_year,
      job_month = quote.job_month,
      job_seq = quote.job_seq,
      job_base = quote.job_base,
      order_number = 'ORD-' || quote.job_base,
      customer_id = quote.customer_id,
      customer_name = coalesce(
        nullif(trim(concat_ws(' ', customer.first_name, customer.last_name)), ''),
        order_row.customer_name
      ),
      event_type = coalesce(order_row.event_type, quote.type),
      event_time = coalesce(order_row.event_time, quote.event_time),
      event_date = coalesce(order_row.event_date, quote.event_date),
      total = CASE WHEN order_row.total = 0 THEN quote.total ELSE order_row.total END
  FROM public.quotes AS quote
  LEFT JOIN public.customers AS customer ON customer.id = quote.customer_id
  WHERE order_row.quote_id = quote.id
    AND order_row.job_base IS NULL;

  IF EXISTS (
    SELECT 1
    FROM public.orders AS order_row
    JOIN public.quotes AS quote ON quote.id = order_row.quote_id
    WHERE quote.status <> 'approved'
  ) THEN
    RAISE EXCEPTION 'Existing orders are linked to quotes that are not approved. Resolve them before applying this migration.';
  END IF;

  UPDATE public.orders
  SET order_number = 'ORD-' || job_base
  WHERE order_number IS DISTINCT FROM 'ORD-' || job_base;

  INSERT INTO public.job_counters (year, month, last_value)
  SELECT job_year, job_month, max(job_seq)
  FROM (
    SELECT job_year, job_month, job_seq FROM public.inquiries
    UNION ALL
    SELECT job_year, job_month, job_seq FROM public.quotes
    UNION ALL
    SELECT job_year, job_month, job_seq FROM public.orders
  ) AS assigned_jobs
  WHERE job_year IS NOT NULL AND job_month IS NOT NULL AND job_seq IS NOT NULL
  GROUP BY job_year, job_month
  ON CONFLICT (year, month) DO UPDATE
    SET last_value = greatest(public.job_counters.last_value, EXCLUDED.last_value);
END;
$$;

ALTER TABLE public.inquiries
  ALTER COLUMN job_year SET NOT NULL,
  ALTER COLUMN job_month SET NOT NULL,
  ALTER COLUMN job_seq SET NOT NULL,
  ALTER COLUMN job_base SET NOT NULL,
  ALTER COLUMN inquiry_number SET NOT NULL;

ALTER TABLE public.quotes
  ALTER COLUMN job_year SET NOT NULL,
  ALTER COLUMN job_month SET NOT NULL,
  ALTER COLUMN job_seq SET NOT NULL,
  ALTER COLUMN job_base SET NOT NULL,
  ALTER COLUMN quote_number SET NOT NULL;

ALTER TABLE public.orders
  ALTER COLUMN quote_id SET NOT NULL,
  ALTER COLUMN job_year SET NOT NULL,
  ALTER COLUMN job_month SET NOT NULL,
  ALTER COLUMN job_seq SET NOT NULL,
  ALTER COLUMN job_base SET NOT NULL,
  ALTER COLUMN order_number SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS inquiries_inquiry_number_uidx
  ON public.inquiries (inquiry_number);
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_job_period_seq_uidx
  ON public.inquiries (job_year, job_month, job_seq);
CREATE UNIQUE INDEX IF NOT EXISTS quotes_quote_number_uidx
  ON public.quotes (quote_number);
CREATE UNIQUE INDEX IF NOT EXISTS quotes_job_base_uidx
  ON public.quotes (job_base);
CREATE UNIQUE INDEX IF NOT EXISTS orders_order_number_uidx
  ON public.orders (order_number);
CREATE UNIQUE INDEX IF NOT EXISTS orders_job_base_uidx
  ON public.orders (job_base);
CREATE UNIQUE INDEX IF NOT EXISTS orders_quote_id_uidx
  ON public.orders (quote_id);

CREATE INDEX IF NOT EXISTS inquiries_job_sort_idx
  ON public.inquiries (job_year, job_month, job_seq);
CREATE INDEX IF NOT EXISTS quotes_job_sort_idx
  ON public.quotes (job_year, job_month, job_seq);
CREATE INDEX IF NOT EXISTS orders_job_sort_idx
  ON public.orders (job_year, job_month, job_seq);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND conname = 'orders_quote_id_fkey'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_quote_id_fkey
      FOREIGN KEY (quote_id) REFERENCES public.quotes(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND conname = 'orders_customer_id_fkey'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_customer_id_fkey
      FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  quantity numeric(12, 3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL DEFAULT 0,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_items_order_idx
  ON public.order_items (shop_id, order_id);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_items FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_items TO authenticated;

DROP POLICY IF EXISTS order_items_shop_access ON public.order_items;
CREATE POLICY order_items_shop_access ON public.order_items
  FOR ALL TO authenticated
  USING (public.has_shop_access(shop_id))
  WITH CHECK (public.has_shop_access(shop_id));

CREATE TABLE IF NOT EXISTS public.quote_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  old_status text,
  new_status text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quote_audit_log_quote_idx
  ON public.quote_audit_log (shop_id, quote_id, created_at DESC);
ALTER TABLE public.quote_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quote_audit_log FROM anon, PUBLIC;
GRANT SELECT ON TABLE public.quote_audit_log TO authenticated;

DROP POLICY IF EXISTS quote_audit_log_shop_read ON public.quote_audit_log;
CREATE POLICY quote_audit_log_shop_read ON public.quote_audit_log
  FOR SELECT TO authenticated
  USING (public.has_shop_access(shop_id));

CREATE OR REPLACE FUNCTION public.assign_inquiry_job_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  allocated record;
BEGIN
  SELECT * INTO allocated FROM public.next_job_base();
  NEW.job_year := allocated.job_year;
  NEW.job_month := allocated.job_month;
  NEW.job_seq := allocated.job_seq;
  NEW.job_base := allocated.job_base;
  NEW.inquiry_number := 'INQ-' || allocated.job_base;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_quote_job_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  linked_job record;
  allocated record;
BEGIN
  IF NEW.inquiry_id IS NOT NULL THEN
    SELECT job_year, job_month, job_seq, job_base
    INTO linked_job
    FROM public.inquiries
    WHERE id = NEW.inquiry_id AND shop_id = NEW.shop_id;

    IF linked_job.job_base IS NULL THEN
      RAISE EXCEPTION 'The linked inquiry has no job number';
    END IF;

    NEW.job_year := linked_job.job_year;
    NEW.job_month := linked_job.job_month;
    NEW.job_seq := linked_job.job_seq;
    NEW.job_base := linked_job.job_base;
  ELSE
    SELECT * INTO allocated FROM public.next_job_base();
    NEW.job_year := allocated.job_year;
    NEW.job_month := allocated.job_month;
    NEW.job_seq := allocated.job_seq;
    NEW.job_base := allocated.job_base;
  END IF;

  NEW.quote_number := 'Q-' || NEW.job_base;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_order_job_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  linked_quote record;
BEGIN
  IF NEW.quote_id IS NULL THEN
    RAISE EXCEPTION 'An order must be created from a quote';
  END IF;

  SELECT id, shop_id, status, job_year, job_month, job_seq, job_base,
         customer_id, type, event_date, event_time, total
  INTO linked_quote
  FROM public.quotes
  WHERE id = NEW.quote_id
  FOR UPDATE;

  IF linked_quote.id IS NULL THEN
    RAISE EXCEPTION 'The linked quote does not exist';
  END IF;
  IF linked_quote.shop_id <> NEW.shop_id THEN
    RAISE EXCEPTION 'The quote belongs to a different shop';
  END IF;
  IF linked_quote.status <> 'approved' THEN
    RAISE EXCEPTION 'An order can only be created from an approved quote';
  END IF;

  NEW.job_year := linked_quote.job_year;
  NEW.job_month := linked_quote.job_month;
  NEW.job_seq := linked_quote.job_seq;
  NEW.job_base := linked_quote.job_base;
  NEW.order_number := 'ORD-' || linked_quote.job_base;
  NEW.customer_id := coalesce(NEW.customer_id, linked_quote.customer_id);
  NEW.event_type := coalesce(NEW.event_type, linked_quote.type);
  NEW.event_time := coalesce(NEW.event_time, linked_quote.event_time);
  NEW.event_date := coalesce(NEW.event_date, linked_quote.event_date);
  IF NEW.total IS NULL OR NEW.total = 0 THEN
    NEW.total := linked_quote.total;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_job_number_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_TABLE_NAME = 'inquiries'
    AND ROW(NEW.job_year, NEW.job_month, NEW.job_seq, NEW.job_base, NEW.inquiry_number)
        IS DISTINCT FROM
        ROW(OLD.job_year, OLD.job_month, OLD.job_seq, OLD.job_base, OLD.inquiry_number) THEN
    RAISE EXCEPTION 'Inquiry job numbers are immutable';
  ELSIF TG_TABLE_NAME = 'quotes'
    AND ROW(NEW.job_year, NEW.job_month, NEW.job_seq, NEW.job_base, NEW.quote_number)
        IS DISTINCT FROM
        ROW(OLD.job_year, OLD.job_month, OLD.job_seq, OLD.job_base, OLD.quote_number) THEN
    RAISE EXCEPTION 'Quote job numbers are immutable';
  ELSIF TG_TABLE_NAME = 'orders'
    AND (
      ROW(NEW.job_year, NEW.job_month, NEW.job_seq, NEW.job_base, NEW.order_number)
        IS DISTINCT FROM
      ROW(OLD.job_year, OLD.job_month, OLD.job_seq, OLD.job_base, OLD.order_number)
      OR NEW.quote_id IS DISTINCT FROM OLD.quote_id
    ) THEN
    RAISE EXCEPTION 'Order job numbers and quote links are immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_quote_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND OLD.status = 'approved'
    AND (to_jsonb(NEW) - ARRAY[
      'status', 'approved_at', 'approved_by', 'approval_method', 'recorded_by',
      'updated_at', 'job_year', 'job_month', 'job_seq', 'job_base',
      'quote_number', 'created_at'
    ]) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY[
      'status', 'approved_at', 'approved_by', 'approval_method', 'recorded_by',
      'updated_at', 'job_year', 'job_month', 'job_seq', 'job_base',
      'quote_number', 'created_at'
    ]) THEN
    NEW.status := 'draft';
    NEW.approved_at := NULL;
    NEW.approved_by := NULL;
    NEW.approval_method := NULL;
    NEW.recorded_by := NULL;
  ELSIF TG_OP = 'UPDATE'
    AND OLD.status = 'approved'
    AND NEW.status <> 'approved' THEN
    NEW.approved_at := NULL;
    NEW.approved_by := NULL;
    NEW.approval_method := NULL;
    NEW.recorded_by := NULL;
  END IF;

  IF NEW.approval_method IS NOT NULL
    AND NEW.approval_method NOT IN ('email', 'phone', 'in_person', 'portal', 'text') THEN
    RAISE EXCEPTION 'Unsupported approval method';
  END IF;

  IF NEW.status = 'approved' THEN
    IF NEW.approved_at IS NULL
      OR nullif(trim(NEW.approved_by), '') IS NULL
      OR NEW.approval_method IS NULL THEN
      RAISE EXCEPTION 'Approval requires the customer, time, and method';
    END IF;
    IF (TG_OP = 'INSERT' AND NEW.recorded_by IS NULL)
      OR (TG_OP = 'UPDATE' AND OLD.status <> 'approved' AND NEW.recorded_by IS NULL) THEN
      RAISE EXCEPTION 'Approval must be recorded by a staff member';
    END IF;
    IF (TG_OP = 'INSERT' OR OLD.status <> 'approved')
      AND (auth.uid() IS NULL OR NOT public.is_staff() OR NEW.recorded_by IS DISTINCT FROM auth.uid()) THEN
      RAISE EXCEPTION 'Only the approving staff member may record quote approval';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.audit_quote_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.quote_audit_log (shop_id, quote_id, actor_id, event_type, new_status, details)
    VALUES (
      NEW.shop_id, NEW.id, auth.uid(), 'created', NEW.status,
      jsonb_build_object('quote_number', NEW.quote_number, 'job_base', NEW.job_base)
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.quote_audit_log (
      shop_id, quote_id, actor_id, event_type, old_status, new_status, details
    )
    VALUES (
      NEW.shop_id, NEW.id, auth.uid(), 'status_changed', OLD.status, NEW.status,
      jsonb_build_object(
        'approved_at', NEW.approved_at,
        'approved_by', NEW.approved_by,
        'approval_method', NEW.approval_method,
        'recorded_by', NEW.recorded_by
      )
    );
  END IF;

  IF OLD.status = 'approved'
    AND (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') THEN
    INSERT INTO public.quote_audit_log (
      shop_id, quote_id, actor_id, event_type, old_status, new_status, details
    )
    VALUES (
      NEW.shop_id, NEW.id, auth.uid(), 'approved_quote_modified', OLD.status, NEW.status,
      jsonb_build_object('old_quote', to_jsonb(OLD), 'new_quote', to_jsonb(NEW))
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.demote_quote_after_item_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_quote_id uuid;
  v_quote public.quotes%ROWTYPE;
  v_item jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_quote_id := OLD.quote_id;
    v_item := to_jsonb(OLD);
  ELSE
    v_quote_id := NEW.quote_id;
    v_item := to_jsonb(NEW);
  END IF;

  SELECT * INTO v_quote
  FROM public.quotes
  WHERE id = v_quote_id
  FOR UPDATE;

  IF v_quote.status = 'approved' THEN
    UPDATE public.quotes
    SET status = 'draft',
        approved_at = NULL,
        approved_by = NULL,
        approval_method = NULL,
        recorded_by = NULL,
        updated_at = now()
    WHERE id = v_quote_id;

    INSERT INTO public.quote_audit_log (
      shop_id, quote_id, actor_id, event_type, old_status, new_status, details
    )
    VALUES (
      v_quote.shop_id, v_quote_id, auth.uid(), 'approved_quote_items_modified',
      'approved', 'draft',
      jsonb_build_object('operation', lower(TG_OP), 'item', v_item)
    );
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_quote(
  p_quote_id uuid,
  p_approval_method text
)
RETURNS TABLE(quote_number text, approved_at timestamptz, approved_by text, recorded_by uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_quote public.quotes%ROWTYPE;
  v_customer_name text;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Staff access required';
  END IF;

  IF p_approval_method NOT IN ('email', 'phone', 'in_person', 'portal', 'text') THEN
    RAISE EXCEPTION 'Unsupported approval method';
  END IF;

  SELECT * INTO v_quote
  FROM public.quotes
  WHERE id = p_quote_id
  FOR UPDATE;

  IF v_quote.id IS NULL THEN
    RAISE EXCEPTION 'Quote not found';
  END IF;
  IF NOT public.has_shop_access(v_quote.shop_id) THEN
    RAISE EXCEPTION 'Staff access to this shop is required';
  END IF;
  IF v_quote.status = 'approved' THEN
    RETURN QUERY SELECT v_quote.quote_number, v_quote.approved_at, v_quote.approved_by, v_quote.recorded_by;
    RETURN;
  END IF;
  IF v_quote.status NOT IN ('draft', 'sent') THEN
    RAISE EXCEPTION 'Only draft or sent quotes can be approved';
  END IF;

  SELECT coalesce(
    nullif(trim(concat_ws(' ', first_name, last_name)), ''),
    email
  )
  INTO v_customer_name
  FROM public.customers
  WHERE id = v_quote.customer_id;

  UPDATE public.quotes
  SET status = 'approved',
      approved_at = now(),
      approved_by = v_customer_name,
      approval_method = p_approval_method,
      recorded_by = auth.uid(),
      updated_at = now()
  WHERE id = p_quote_id
  RETURNING * INTO v_quote;

  RETURN QUERY SELECT v_quote.quote_number, v_quote.approved_at, v_quote.approved_by, v_quote.recorded_by;
END;
$$;

DROP FUNCTION IF EXISTS public.submit_public_inquiry(jsonb);
CREATE FUNCTION public.submit_public_inquiry(payload jsonb)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  inquiry_id uuid;
  new_inquiry_number text;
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
      coalesce(nullif(payload->>'first_name', ''), name_parts[1], ''),
      coalesce(nullif(payload->>'last_name', ''), CASE
        WHEN cardinality(name_parts) > 1 THEN array_to_string(name_parts[2:], ' ')
        ELSE ''
      END),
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
  RETURNING id, inquiry_number INTO inquiry_id, new_inquiry_number;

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

  RETURN new_inquiry_number;
END;
$$;

CREATE OR REPLACE FUNCTION public.convert_approved_quote_to_order(p_quote_id uuid)
RETURNS TABLE(order_id uuid, order_number text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  approved_quote public.quotes%ROWTYPE;
  existing_order public.orders%ROWTYPE;
  customer_name text;
  created_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Staff access required';
  END IF;

  SELECT * INTO approved_quote
  FROM public.quotes
  WHERE id = p_quote_id
  FOR UPDATE;

  IF approved_quote.id IS NULL THEN
    RAISE EXCEPTION 'Quote not found';
  END IF;
  IF NOT public.has_shop_access(approved_quote.shop_id) THEN
    RAISE EXCEPTION 'Staff access to this shop is required';
  END IF;
  IF approved_quote.status <> 'approved' THEN
    RAISE EXCEPTION 'Only approved quotes can be converted to orders';
  END IF;
  IF approved_quote.event_date IS NULL THEN
    RAISE EXCEPTION 'The quote needs an event date before it can become an order';
  END IF;

  SELECT * INTO existing_order
  FROM public.orders
  WHERE quote_id = approved_quote.id;

  IF existing_order.id IS NOT NULL THEN
    RETURN QUERY SELECT existing_order.id, existing_order.order_number;
    RETURN;
  END IF;

  SELECT trim(concat_ws(' ', first_name, last_name))
  INTO customer_name
  FROM public.customers
  WHERE id = approved_quote.customer_id;

  INSERT INTO public.orders (
    shop_id, quote_id, customer_id, customer_name, event_date, event_time,
    event_type, status, total
  )
  VALUES (
    approved_quote.shop_id,
    approved_quote.id,
    approved_quote.customer_id,
    coalesce(nullif(customer_name, ''), 'Customer'),
    approved_quote.event_date,
    approved_quote.event_time,
    approved_quote.type,
    'confirmed',
    approved_quote.total
  )
  RETURNING * INTO created_order;

  INSERT INTO public.order_items (
    shop_id, order_id, name, description, quantity, unit_price, total
  )
  SELECT
    quote_item.shop_id,
    created_order.id,
    quote_item.name,
    quote_item.description,
    quote_item.quantity,
    quote_item.unit_price,
    quote_item.total
  FROM public.quote_items AS quote_item
  WHERE quote_item.quote_id = approved_quote.id;

  IF approved_quote.inquiry_id IS NOT NULL THEN
    UPDATE public.inquiries
    SET status = 'booked',
        updated_at = now(),
        actions = coalesce(actions, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
          'id', gen_random_uuid(),
          'type', 'status_change',
          'description', 'Approved quote converted to order',
          'performedBy', 'Staff',
          'performedAt', now(),
          'details', jsonb_build_object('newStatus', 'booked')
        ))
    WHERE id = approved_quote.inquiry_id AND status <> 'booked';
  END IF;

  RETURN QUERY SELECT created_order.id, created_order.order_number;
END;
$$;

CREATE OR REPLACE FUNCTION public.require_approved_quote_for_invoice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  invoice_quote_status text;
  order_quote_id uuid;
BEGIN
  IF NEW.quote_id IS NULL OR NEW.order_id IS NULL THEN
    RAISE EXCEPTION 'An invoice must be linked to an order and quote';
  END IF;

  SELECT status INTO invoice_quote_status
  FROM public.quotes
  WHERE id = NEW.quote_id;
  IF invoice_quote_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'An invoice can only be created from an approved quote';
  END IF;

  SELECT quote_id INTO order_quote_id
  FROM public.orders
  WHERE id = NEW.order_id;
  IF order_quote_id IS DISTINCT FROM NEW.quote_id THEN
    RAISE EXCEPTION 'The invoice order must belong to its linked quote';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.invoices') IS NULL THEN
    RAISE NOTICE 'public.invoices does not exist; invoice linking and invoice approval trigger were skipped.';
    RETURN;
  END IF;

  ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS order_id uuid,
    ADD COLUMN IF NOT EXISTS quote_id uuid;

  UPDATE public.invoices AS invoice
  SET quote_id = order_row.quote_id
  FROM public.orders AS order_row
  WHERE invoice.order_id = order_row.id
    AND invoice.quote_id IS NULL;

  UPDATE public.invoices AS invoice
  SET order_id = order_row.id
  FROM public.orders AS order_row
  WHERE invoice.order_id IS NULL
    AND invoice.quote_id = order_row.quote_id;

  IF EXISTS (
    SELECT 1
    FROM public.invoices AS invoice
    LEFT JOIN public.orders AS order_row ON order_row.id = invoice.order_id
    LEFT JOIN public.quotes AS quote ON quote.id = invoice.quote_id
    WHERE invoice.order_id IS NULL
      OR invoice.quote_id IS NULL
      OR quote.status IS DISTINCT FROM 'approved'
      OR order_row.quote_id IS DISTINCT FROM invoice.quote_id
  ) THEN
    RAISE EXCEPTION 'Existing invoices must link to an order and its approved quote before applying this migration.';
  END IF;

  ALTER TABLE public.invoices
    ALTER COLUMN order_id SET NOT NULL,
    ALTER COLUMN quote_id SET NOT NULL;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.invoices'::regclass
      AND conname = 'invoices_order_id_fkey'
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_order_id_fkey
      FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.invoices'::regclass
      AND conname = 'invoices_quote_id_fkey'
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_quote_id_fkey
      FOREIGN KEY (quote_id) REFERENCES public.quotes(id) ON DELETE RESTRICT;
  END IF;

  CREATE INDEX IF NOT EXISTS invoices_order_id_idx ON public.invoices (order_id);
  CREATE INDEX IF NOT EXISTS invoices_quote_id_idx ON public.invoices (quote_id);

  DROP TRIGGER IF EXISTS invoice_approved_quote_guard ON public.invoices;
  CREATE TRIGGER invoice_approved_quote_guard
    BEFORE INSERT OR UPDATE OF order_id, quote_id ON public.invoices
    FOR EACH ROW EXECUTE FUNCTION public.require_approved_quote_for_invoice();
END;
$$;

DROP TRIGGER IF EXISTS inquiries_assign_job_number ON public.inquiries;
CREATE TRIGGER inquiries_assign_job_number
  BEFORE INSERT ON public.inquiries
  FOR EACH ROW EXECUTE FUNCTION public.assign_inquiry_job_number();

DROP TRIGGER IF EXISTS quotes_assign_job_number ON public.quotes;
CREATE TRIGGER quotes_assign_job_number
  BEFORE INSERT ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.assign_quote_job_number();

DROP TRIGGER IF EXISTS orders_assign_job_number ON public.orders;
CREATE TRIGGER orders_assign_job_number
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.assign_order_job_number();

DROP TRIGGER IF EXISTS inquiries_job_number_immutable ON public.inquiries;
CREATE TRIGGER inquiries_job_number_immutable
  BEFORE UPDATE ON public.inquiries
  FOR EACH ROW EXECUTE FUNCTION public.prevent_job_number_change();

DROP TRIGGER IF EXISTS quotes_job_number_immutable ON public.quotes;
CREATE TRIGGER quotes_job_number_immutable
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.prevent_job_number_change();

DROP TRIGGER IF EXISTS orders_job_number_immutable ON public.orders;
CREATE TRIGGER orders_job_number_immutable
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.prevent_job_number_change();

DROP TRIGGER IF EXISTS a_quotes_protect_approved_edits ON public.quotes;
CREATE TRIGGER a_quotes_protect_approved_edits
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.guard_quote_approval();

DROP TRIGGER IF EXISTS b_quotes_validate_approval ON public.quotes;
CREATE TRIGGER b_quotes_validate_approval
  BEFORE INSERT ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.guard_quote_approval();

DROP TRIGGER IF EXISTS quotes_audit_changes ON public.quotes;
CREATE TRIGGER quotes_audit_changes
  AFTER INSERT OR UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.audit_quote_changes();

DROP TRIGGER IF EXISTS quote_items_demote_approved_quote ON public.quote_items;
CREATE TRIGGER quote_items_demote_approved_quote
  AFTER INSERT OR UPDATE OR DELETE ON public.quote_items
  FOR EACH ROW EXECUTE FUNCTION public.demote_quote_after_item_change();

DROP FUNCTION IF EXISTS public.create_quote_from_inquiry(jsonb, jsonb);
CREATE FUNCTION public.create_quote_from_inquiry(p_quote jsonb, p_items jsonb)
RETURNS TABLE(quote_id uuid, quote_number text, job_base text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  linked_inquiry_id uuid := nullif(p_quote->>'inquiry_id', '')::uuid;
  requested_quote_id uuid := nullif(p_quote->>'quote_id', '')::uuid;
  linked_customer_id uuid;
  quote_shop_id uuid;
  quote_customer_id uuid := nullif(p_quote->>'customer_id', '')::uuid;
  customer_email text := lower(trim(coalesce(p_quote->>'customer_email', '')));
  customer_name text := trim(coalesce(p_quote->>'customer_name', ''));
  name_parts text[];
  requested_status text := coalesce(nullif(p_quote->>'status', ''), 'draft');
  persisted_status text;
  existing_status text;
  existing_total numeric;
  saved_quote public.quotes%ROWTYPE;
  item jsonb;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Staff access required';
  END IF;
  IF requested_status NOT IN ('draft', 'sent') THEN
    RAISE EXCEPTION 'Quotes may only be created or saved as draft or sent';
  END IF;

  IF linked_inquiry_id IS NOT NULL THEN
    SELECT shop_id, customer_id INTO quote_shop_id, linked_customer_id
    FROM public.inquiries WHERE id = linked_inquiry_id FOR UPDATE;
    IF quote_shop_id IS NULL OR NOT public.has_shop_access(quote_shop_id) THEN
      RAISE EXCEPTION 'Inquiry not found or staff access denied';
    END IF;
    quote_customer_id := coalesce(quote_customer_id, linked_customer_id);
  ELSE
    quote_shop_id := public.current_shop_id();
  END IF;
  IF quote_shop_id IS NULL THEN RAISE EXCEPTION 'A current shop is required'; END IF;

  IF quote_customer_id IS NULL THEN
    IF customer_email = '' OR customer_name = '' THEN
      RAISE EXCEPTION 'A customer name and email are required';
    END IF;
    name_parts := regexp_split_to_array(customer_name, '\s+');
    quote_customer_id := public.upsert_inquiry_customer(
      quote_shop_id,
      coalesce(name_parts[1], ''),
      CASE WHEN cardinality(name_parts) > 1 THEN array_to_string(name_parts[2:], ' ') ELSE '' END,
      customer_email,
      coalesce(p_quote->>'customer_phone', ''),
      nullif(p_quote->>'customer_address', '')
    );
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.customers WHERE id = quote_customer_id AND shop_id = quote_shop_id
  ) THEN
    RAISE EXCEPTION 'Customer does not belong to this shop';
  END IF;

  IF requested_quote_id IS NOT NULL THEN
    SELECT * INTO saved_quote FROM public.quotes WHERE id = requested_quote_id FOR UPDATE;
    IF saved_quote.id IS NULL OR saved_quote.shop_id <> quote_shop_id THEN
      RAISE EXCEPTION 'Quote not found for this shop';
    END IF;
    IF saved_quote.inquiry_id IS DISTINCT FROM linked_inquiry_id THEN
      RAISE EXCEPTION 'The quote cannot be moved to a different inquiry';
    END IF;
  ELSIF linked_inquiry_id IS NOT NULL THEN
    SELECT * INTO saved_quote
    FROM public.quotes WHERE inquiry_id = linked_inquiry_id FOR UPDATE;
  END IF;

  existing_status := saved_quote.status;
  existing_total := saved_quote.total;
  persisted_status := requested_status;
  IF saved_quote.id IS NOT NULL AND saved_quote.status = 'approved' THEN
    persisted_status := 'draft';
  END IF;

  IF saved_quote.id IS NOT NULL THEN
    UPDATE public.quotes
    SET customer_id = quote_customer_id,
        status = persisted_status,
        type = coalesce(nullif(p_quote->>'type', ''), 'celebration'),
        event_date = nullif(p_quote->>'event_date', '')::date,
        fulfillment_type = nullif(p_quote->>'fulfillment_type', ''),
        pickup_time = nullif(p_quote->>'pickup_time', ''),
        delivery_time = nullif(p_quote->>'delivery_time', ''),
        event_time = nullif(p_quote->>'event_time', ''),
        venue = nullif(p_quote->>'venue', ''),
        address = nullif(p_quote->>'address', ''),
        guest_count = nullif(p_quote->>'guest_count', '')::integer,
        budget = nullif(p_quote->>'budget', ''),
        theme = nullif(p_quote->>'theme', ''),
        colors = nullif(p_quote->>'colors', ''),
        tasting = nullif(p_quote->>'tasting', '')::boolean,
        dietary_notes = nullif(p_quote->>'dietary_notes', ''),
        subtotal = coalesce(nullif(p_quote->>'subtotal', '')::numeric, 0),
        discount_type = coalesce(nullif(p_quote->>'discount_type', ''), 'percentage'),
        discount_value = coalesce(nullif(p_quote->>'discount_value', '')::numeric, 0),
        discount_amount = coalesce(nullif(p_quote->>'discount_amount', '')::numeric, 0),
        tax_rate = coalesce(nullif(p_quote->>'tax_rate', '')::numeric, 0),
        tax_amount = coalesce(nullif(p_quote->>'tax_amount', '')::numeric, 0),
        shipping_fee = coalesce(nullif(p_quote->>'shipping_fee', '')::numeric, 0),
        total = coalesce(nullif(p_quote->>'total', '')::numeric, 0),
        quote_date = coalesce(nullif(p_quote->>'quote_date', '')::date, current_date),
        expiration_date = nullif(p_quote->>'expiration_date', '')::date,
        customer_notes = nullif(p_quote->>'customer_notes', ''),
        internal_notes = nullif(p_quote->>'internal_notes', ''),
        terms_conditions = nullif(p_quote->>'terms_conditions', ''),
        updated_at = now()
    WHERE id = saved_quote.id
    RETURNING * INTO saved_quote;
    DELETE FROM public.quote_items WHERE quote_items.quote_id = saved_quote.id;
  ELSE
    INSERT INTO public.quotes (
      shop_id, inquiry_id, customer_id, status, type, event_date, fulfillment_type,
      pickup_time, delivery_time, event_time, venue, address, guest_count, budget,
      theme, colors, tasting, dietary_notes, subtotal, discount_type, discount_value,
      discount_amount, tax_rate, tax_amount, shipping_fee, total, quote_date,
      expiration_date, customer_notes, internal_notes, terms_conditions
    )
    VALUES (
      quote_shop_id, linked_inquiry_id, quote_customer_id, persisted_status,
      coalesce(nullif(p_quote->>'type', ''), 'celebration'),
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
      coalesce(nullif(p_quote->>'discount_type', ''), 'percentage'),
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
    RETURNING * INTO saved_quote;
  END IF;

  IF jsonb_typeof(p_items) = 'array' THEN
    FOR item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO public.quote_items (shop_id, quote_id, name, description, quantity, unit_price, total)
      VALUES (
        quote_shop_id, saved_quote.id,
        coalesce(nullif(item->>'name', ''), 'Item'),
        coalesce(item->>'description', ''),
        greatest(coalesce(nullif(item->>'quantity', '')::numeric, 1), 0.001),
        coalesce(nullif(item->>'unit_price', '')::numeric, 0),
        coalesce(nullif(item->>'total', '')::numeric, 0)
      );
    END LOOP;
  END IF;

  IF existing_status = 'approved' THEN
    INSERT INTO public.quote_audit_log (
      shop_id, quote_id, actor_id, event_type, old_status, new_status, details
    )
    VALUES (
      quote_shop_id, saved_quote.id, auth.uid(), 'approved_quote_items_modified',
      'approved', saved_quote.status,
      jsonb_build_object(
        'operation', 'replace_items',
        'old_total', existing_total,
        'new_total', saved_quote.total,
        'items', coalesce(p_items, '[]'::jsonb)
      )
    );
  END IF;

  IF linked_inquiry_id IS NOT NULL THEN
    UPDATE public.inquiries
    SET status = 'quoted',
        updated_at = now(),
        actions = coalesce(actions, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
          'id', gen_random_uuid(), 'type', 'status_change',
          'description', 'Quote saved', 'performedBy', 'Staff', 'performedAt', now(),
          'details', jsonb_build_object('newStatus', 'quoted')
        ))
    WHERE id = linked_inquiry_id AND status <> 'quoted';
  END IF;

  RETURN QUERY SELECT saved_quote.id, saved_quote.quote_number, saved_quote.job_base;
END;
$$;

CREATE OR REPLACE FUNCTION public.attach_public_inquiry_files(p_inquiry_number text, p_files jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  linked_inquiry public.inquiries%ROWTYPE;
  file_record jsonb;
BEGIN
  IF nullif(trim(p_inquiry_number), '') IS NULL THEN
    RAISE EXCEPTION 'An inquiry number is required';
  END IF;

  SELECT * INTO linked_inquiry
  FROM public.inquiries
  WHERE inquiry_number = p_inquiry_number
    AND source = 'public_form';

  IF linked_inquiry.id IS NULL THEN
    RAISE EXCEPTION 'Public inquiry not found';
  END IF;

  IF jsonb_typeof(p_files) = 'array' THEN
    FOR file_record IN SELECT value FROM jsonb_array_elements(p_files)
    LOOP
      IF nullif(file_record->>'storage_path', '') IS NULL
        OR nullif(file_record->>'file_name', '') IS NULL THEN
        RAISE EXCEPTION 'Invalid public inquiry file';
      END IF;

      INSERT INTO public.inquiry_files (
        shop_id, inquiry_id, storage_path, file_name, mime_type, size_bytes
      )
      VALUES (
        linked_inquiry.shop_id,
        linked_inquiry.id,
        file_record->>'storage_path',
        file_record->>'file_name',
        nullif(file_record->>'mime_type', ''),
        greatest(coalesce(nullif(file_record->>'size_bytes', '')::bigint, 0), 0)
      );
    END LOOP;
  END IF;
END;
$$;

DROP POLICY IF EXISTS public_upload_inquiry_files ON storage.objects;
CREATE POLICY public_upload_inquiry_files ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'inquiry-files'
    AND EXISTS (
      SELECT 1
      FROM public.inquiry_forms AS form
      WHERE form.is_active
        AND form.shop_id::text = (storage.foldername(name))[1]
    )
  );

REVOKE ALL ON FUNCTION public.submit_public_inquiry(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_quote_from_inquiry(jsonb, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_quote(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.convert_approved_quote_to_order(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.require_approved_quote_for_invoice() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.attach_public_inquiry_files(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_inquiry(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_quote_from_inquiry(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_quote(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.convert_approved_quote_to_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.attach_public_inquiry_files(text, jsonb) TO anon, authenticated;
