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
  - Header and data-row column widths must match exactly per column (mismatched widths shift later columns out of alignment with titles).
  - Checkbox selection columns, clickable ID/link columns, delete last.
  - Tables framed with outer border plus header bottom border; rows alternate zebra striping in pale muted aqua (aqua-50; aqua-100 fallback), odd rows white, hover preserved.
  - Uniform row hover: single slightly deeper aqua hover on all rows.
  - Light vertical column dividers: thin light-gray right-edge border on every column cell (header and data rows), matching framing border color.
- Alignment rule (user-explicit): all column titles left-aligned; all data left-aligned except Total column, right-aligned.
- Quotes table: Quote #, Customer, Due Date, Event Type, Status, Total, then a divided Actions column; no Fulfillment or Event Date columns. Status badge left-aligned; Customer is the flexible column that absorbs extra width (truncate long names).
- Delete action: labeled button — trash icon + word "Delete" in pink tone — now with a permanent thin pink outline at rest and a slightly raised look: soft drop shadow plus gentle lift on hover with stronger shadow. Actions column widened to fit, with a column divider before it.
- Space distribution preference: one flexible text column (Customer) absorbs spare width; fixed columns keep exact widths.
- Orders table: currently frozen pending user's planned changes.
- Email page: inbox-style list, no column header row; checkbox → star → priority marker → from name → subject → date → trash. Date format "MMM DD"; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.

## Decisions, constraints & rationale

- Quotes "Amount" relabeled "Total" (matches Orders naming).
- Data model correction (user-confirmed): Dates are not a simple column swap.
  - Public inquiry form: required Event Date with a date picker that blocks unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; separate fields for fulfillment_type (pickup/delivery), pickup_or_delivery_date (aka due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window as separate columns; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations.
  - Internal due date never shown to clients; client-facing surfaces show pickup/delivery date instead.
- "Unavailable dates" interpreted as days with an existing order event; user may revise to capacity limits.
- Recurring alignment issues traced to width mismatches between header and data-row cells — fix by sharing exact width classes per column.
- Theme has an existing aqua palette; use it for table striping/borders/hover rather than adding colors.
- Delete button restyle (user-requested): outlined + slightly raised (permanent outline, shadow + hover lift).
- Global `.bolt/prompt` instructions exist (beautiful production-worthy design, JSX + Tailwind, Lucide React icons only).

## Open questions & assumptions

- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: whether to wire calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Open: user's planned Orders table changes; Invoices table direction.
- Open: whether striping tint (aqua-50 vs aqua-100) is acceptable once applied.
- Assuming uniform aqua hover, vertical column dividers, and the outlined/raised delete-button pattern apply to future table pages, not just Quotes.
- Assuming priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Inquiries, Email.