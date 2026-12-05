/*
# Create orders table with fulfillment and due-date fields

1. New Tables
- `orders` — the bakery's customer orders.
  - `id` (uuid, primary key, auto-generated)
  - `order_number` (text, unique) — human-facing order number like O-2025-0001
  - `customer_name` (text, not null)
  - `customer_email` (text)
  - `customer_phone` (text)
  - `event_type` (text) — e.g. wedding, birthday, corporate
  - `event_date` (date, not null) — the date of the customer's event
  - `event_time` (text)
  - `fulfillment_type` (text, not null) — 'pickup' or 'delivery'
  - `pickup_or_delivery_date` (date) — the client-facing date the order is picked up or delivered
  - `pickup_window` (text) — the time range for pickup/delivery, e.g. '13:00-15:00'
  - `due_date` (date, not null) — INTERNAL due date driving calendar, tasks, and workflow automations; never shown to clients; defaults to pickup_or_delivery_date
  - `delivery_address` (text) — street address, only used when fulfillment_type is 'delivery'
  - `delivery_city` (text)
  - `delivery_state` (text)
  - `delivery_zip` (text)
  - `status` (text, not null, default 'inquiry') — inquiry | quoted | confirmed | in-production | completed | cancelled
  - `total` (numeric, not null, default 0)
  - `notes` (text)
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())
  - Constraint: fulfillment_type must be 'pickup' or 'delivery'.

2. Internal due_date behavior
- `due_date` defaults to `pickup_or_delivery_date` in two ways:
  - On INSERT: if due_date is not supplied, it is filled from pickup_or_delivery_date.
  - On UPDATE: if pickup_or_delivery_date changes and due_date was never manually overridden (or was equal to the old value), due_date follows the new pickup_or_delivery_date.

3. Security
- Enable RLS on `orders`.
- Grant SELECT, INSERT, UPDATE, DELETE to anon + authenticated (this app has no sign-in screen; internal tool shared data).
- Policies: allow anon + authenticated CRUD on all rows (single-tenant internal business app).
- Indexes on event_date and due_date for calendar/task lookups.
*/

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE,
  customer_name text NOT NULL,
  customer_email text,
  customer_phone text,
  event_type text,
  event_date date NOT NULL,
  event_time text,
  fulfillment_type text NOT NULL DEFAULT 'pickup' CHECK (fulfillment_type IN ('pickup', 'delivery')),
  pickup_or_delivery_date date,
  pickup_window text,
  due_date date,
  delivery_address text,
  delivery_city text,
  delivery_state text,
  delivery_zip text,
  status text NOT NULL DEFAULT 'inquiry',
  total numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON orders TO anon, authenticated;

DROP POLICY IF EXISTS "orders_select" ON orders;
CREATE POLICY "orders_select"
ON orders FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "orders_insert" ON orders;
CREATE POLICY "orders_insert"
ON orders FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "orders_update" ON orders;
CREATE POLICY "orders_update"
ON orders FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "orders_delete" ON orders;
CREATE POLICY "orders_delete"
ON orders FOR DELETE
TO anon, authenticated
USING (true);

CREATE INDEX IF NOT EXISTS idx_orders_event_date ON orders (event_date);
CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders (due_date);

-- Internal due date: default to pickup_or_delivery_date when not supplied.
CREATE OR REPLACE FUNCTION set_order_due_date() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.due_date IS NULL OR NEW.due_date = OLD.due_date THEN
    NEW.due_date := COALESCE(NEW.pickup_or_delivery_date, NEW.event_date);
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_order_due_date ON orders;
CREATE TRIGGER trg_set_order_due_date
BEFORE INSERT OR UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION set_order_due_date();
