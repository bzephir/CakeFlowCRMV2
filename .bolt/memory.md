# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Inquiries (CRM/ERP-adjacent), plus an inbox-style email page.
- Public-facing inquiry form collects event date from clients; internal users manage quotes, orders, inquiries, and communications.
- Workflow preference: page-by-page — Quotes first, then Orders and Invoices later.
- No orders table in the database yet; orders live only in sample data (quotes also sample data).

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout.
  - Row/header padding: `px-4 py-2`; column gap: `space-x-4`; ID columns ~160px; actions columns ~80px.
  - Header and data-row column widths must match exactly per column (mismatch shifts later columns out of alignment).
  - Checkbox selection columns, clickable ID/link columns, delete last.
  - Outer border plus header bottom border; zebra striping in pale muted aqua (aqua-50; aqua-100 fallback), odd rows white; light-gray vertical column dividers matching framing border.
  - Uniform slightly deeper aqua hover on all rows.
- Alignment rule (user-explicit): all column titles left-aligned; all data left-aligned except Total column, right-aligned.
- Quotes table: Quote #, Customer, Due Date, Event Type, Status, Total, divided Actions column; Status badge left-aligned; Customer is the flexible column that absorbs spare width (truncate long names).
- Delete button pattern: solid chip look — light fill inside a permanent thin outline, hover deepens fill one shade with lift + stronger shadow. Trash icon + word "Delete". Actions column widened to fit with a divider before it.
  - Coral is the brand accent color family, used for: Create Quote button, checkboxes, Delete button, and now the Rejected status badge (light coral background, dark coral text).
- Space distribution: one flexible text column (Customer) absorbs spare width; fixed columns keep exact widths.
- Orders table: currently frozen pending user's planned changes.
- Email page: inbox-style list, no header row; checkbox → star → priority marker → from → subject → date (format "MMM DD") → trash; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.

## Decisions, constraints & rationale

- Quotes "Amount" relabeled "Total" (matches Orders naming).
- Data model correction (user-confirmed): dates are not a simple column swap.
  - Public inquiry form: required Event Date picker blocking unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; separate fulfillment_type (pickup/delivery), pickup_or_delivery_date (due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window as separate columns; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations.
  - Internal due date never shown to clients; client-facing surfaces show pickup/delivery date.
- "Unavailable dates" interpreted as days with an existing order event; user may revise to capacity limits.
- Theme has an existing aqua palette; use it for table striping/borders/hover rather than adding colors.
- Pink rejected as too dark; coral chosen as the brand accent (Create Quote, checkboxes, Delete button, Rejected status).
- Rejected status badge color must stay consistent across the three places it appears: Quotes table, quote detail page, and customer detail page — each keeps its own copy of the status color mapping, so any color change requires updating all three.

## Open questions & assumptions

- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Open: user's planned Orders table changes; Invoices table direction.
- Open: whether striping tint (aqua-50 vs aqua-100) is acceptable once applied.
- Open: confirmation on the coral Delete button and Rejected badge looks once applied (awaiting user feedback).
- Assuming the filled/raised delete-button pattern, aqua hover, and vertical dividers apply to future table pages.
- Assuming priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Inquiries, Email.