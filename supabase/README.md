# Fresh Supabase project setup

This setup creates the database needed for the inquiry-to-quote workflow, plus shops, staff membership, inquiry forms, private inquiry files, and the minimal orders table used for date availability. Other CRM modules remain mock-backed.

## Create the database

1. Create a **new Supabase project**. Leave the existing project and its data untouched.
2. In the new project's **SQL Editor**, open and run the complete `fresh-project/001_inquiry_quote_schema.sql` file from this repository.
3. This script is guarded against the existing legacy `inquiries.client_id` schema. If it reports that schema, stop; do not try it on the old project.
4. Do not use `supabase db push` for this new project yet. The repository's historical `supabase/migrations` directory contains migrations for the old schema and other modules; this fresh-project SQL file is intentionally applied on its own.

## Configure the app

In the new project's dashboard, open **Project Settings → API** and copy the Project URL and anon/public key into the repository-root `.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Restart the Vite development server after editing `.env`. Never use a service-role key in the browser or a Vite `.env` file.

## Add the first shop and staff administrator

Create the admin account in **Authentication → Users** first. Then run this in the SQL Editor to create the shop and note the returned UUID:

```sql
INSERT INTO public.shops (name, slug)
VALUES ('Cake Cuties Bakery', 'cake-cuties')
RETURNING id;
```

Replace `SHOP_UUID` below with that UUID and use the exact email for the Auth user:

```sql
INSERT INTO public.staff_users (user_id, shop_id, role, is_active)
SELECT id, 'SHOP_UUID'::uuid, 'admin', true
FROM auth.users
WHERE lower(email) = lower('admin@example.com')
ON CONFLICT (user_id)
DO UPDATE SET shop_id = EXCLUDED.shop_id, role = 'admin', is_active = true;
```

The current UI supports one active shop membership per staff account. RLS isolates customer, inquiry, quote, order, and file access to that shop. Shop membership changes are provisioned through trusted SQL; there is no staff-management screen yet.

## Optional: create a public inquiry form

The public page reads active forms by slug. This example creates a basic form; add or change fields to fit your intake:

```sql
INSERT INTO public.inquiry_forms (shop_id, slug, title, fields)
VALUES (
  'SHOP_UUID'::uuid,
  'cake-inquiry',
  'Cake Inquiry',
  '[
    {"key":"name","label":"Full name","type":"text","required":true},
    {"key":"email","label":"Email","type":"email","required":true},
    {"key":"phone","label":"Phone","type":"tel","required":true},
    {"key":"occasion","label":"Occasion","type":"text","required":true},
    {"key":"event_date","label":"Event date","type":"date","required":true},
    {"key":"fulfillment_type","label":"Fulfillment","type":"select","required":true,"options":[{"label":"Pickup","value":"pickup"},{"label":"Delivery","value":"delivery"}]},
    {"key":"services","label":"Requested services","type":"textarea","required":true},
    {"key":"additional_notes","label":"Additional notes","type":"textarea","required":false}
  ]'::jsonb
);
```

The public URL is `/inquiry/cake-inquiry`. Anonymous users can read active form definitions and submit through a restricted database function; they cannot read staff/customer records or inquiry files.

## Job numbering and quote approval

After applying `fresh-project/001_inquiry_quote_schema.sql`, apply `migrations/20261208150000_unified_job_numbering_and_quote_approval.sql` in the Supabase SQL Editor. The migration is safe to rerun. Do not apply it to the legacy project schema.

The migration numbers each job using the `America/New_York` creation month and a shared `YYMM-NNN` sequence. Inquiries, quotes, and orders display `INQ-`, `Q-`, and `ORD-` prefixes for the same base number. A standalone quote gets a new base; a quote linked to an inquiry and the order created from an approved quote inherit that base. Existing inquiry-linked quotes are updated in place, keeping their assigned number.

The migration stops before making changes if an inquiry has multiple quotes or if existing orders cannot be linked to quotes. Resolve those records explicitly before retrying; the migration will not guess. Existing accepted/rejected quote statuses are migrated to approved/declined. Database triggers require a recorded staff approval before an order can be created, record quote status/content changes, and return edited approved quotes to draft.

The fresh-project schema currently has no `public.invoices` table. Invoice foreign keys and the approved-quote invoice trigger are added only if that table already exists; this migration does not create invoices.

After applying the migration, verify the flow with these checks:

1. Submit a public inquiry and confirm the success page shows its `INQ-YYMM-NNN` number.
2. Create a quote from that inquiry and confirm it shows `Q-YYMM-NNN` with the same base.
3. Create a standalone quote and confirm it receives a separate base and can be edited without changing its number.
4. Confirm an unapproved quote cannot create an order; mark a quote approved with an approval method and verify the staff member and timestamp are recorded.
5. Convert the approved quote and confirm the new order inherits its base and copies the quote items. Retry conversion and confirm it returns the same order.
6. Edit an approved quote's total or line items and confirm it returns to draft and writes audit records.
7. Attempt to change any assigned job number and confirm the database rejects the update.
