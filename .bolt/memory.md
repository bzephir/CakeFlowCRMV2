# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Invoices, Inquiries (CRM/ERP-adjacent), plus an inbox-style email page.
- Public-facing inquiry form collects event date from clients; internal users manage quotes, orders, invoices, and communications.
- Workflow preference: page-by-page — Quotes first, then Orders, now Invoices.
- Sample data: 52 entries; event types normalized to exactly three values — Wedding, Corporate, Celebration.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout; **all columns are static/fixed-width** (user directive) — no flexible columns anywhere.
  - Row/header padding: `px-4 py-2`; actions columns ~80px; Status column 128px; Total 96px.
  - Header and data-row column widths must match exactly per column; width changes are paired to preserve total table width.
  - Customer is now fixed-width too: long names clip with ellipsis (pending user confirmation on width).
  - Tables get a minimum overall width; narrow screens get a single horizontal scrollbar (headers + rows scroll together); desktop appearance unchanged.
  - Checkbox selection columns, clickable ID/link columns, delete last.
  - Outer border plus header bottom border; zebra striping in pale muted aqua (aqua-50; aqua-100 fallback), odd rows white; light-gray vertical column dividers matching framing border; uniform deeper aqua hover.
  - Right-aligned money columns keep a small gap before the divider.
- Alignment: all column titles and data left-aligned except money columns, right-aligned.
- Toolbar above Quotes, Orders, and Invoices tables: search box left, Create button right — no status dropdown.
- Three-dots column menus on Quotes, Orders, and Invoices: icon top-right inside title cell, subtle until hover; one dropdown at a time, opens leftward; click-outside closes.
  - Sort section (Ascending / Descending / Clear, coral checkmark); Filter section — Status (pipeline order), Event Type, date windows (Next 7/14/30 days, Any), or type-to-narrow "contains" filter for IDs, Customer, money columns.
  - Coral dot on filtered columns; "Clear all filters" link per column; filter/sort changes reset pagination to page 1.
  - Menu styling: white panel, light gray border, soft shadow, left-aligned text; no colored highlights besides coral.
- Sort semantics: IDs/Customer/Event Type alphabetical; dates chronological; Status by pipeline order (Quotes: Draft → Sent → Accepted → Rejected → Expired; Orders: Inquiry, Quoted, Confirmed, In Production, Completed, Cancelled); numerics numeric; nulls to bottom.
- Delete pattern: coral delete-only chip + "Are you sure?" confirmation pop-up — standard on Quotes, Orders, and Invoices. Actions column widened with divider.
- Coral = brand accent: Create buttons, checkboxes, Delete button, Rejected badge, filter indicator dot.
- Email page: inbox-style list, no header row; checkbox → star → priority marker → from → subject → date → trash; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.
- Invoices table (mirrors Quotes/Orders):
  - Column order: Invoice #, Customer, Due Date, Event Type, Status, Next Payment Date, Total, Last Payment, Balance Due, Actions.
  - Next Payment Date uses the invoice's "next payment due" field, falling back to due date; all dates MM/DD/YYYY.
  - Money columns right-aligned; Status badge left-aligned in 128px column; coral Delete chip in Actions; clickable invoice # link.

## Decisions, constraints & rationale

- **All table columns static-width** (user request); Customer no longer absorbs spare width — replaced by fixed width + ellipsis; table min-width + horizontal scroll handles narrow screens.
- Invoices: user requested identical styling/functionality to Quotes/Orders, MM/DD/YYYY dates, and the specified column order.
- "Are you sure?" delete confirmation is the standard delete pattern on Quotes, Orders, and Invoices.
- Toolbar finalized: search kept, status dropdown removed — status/type filtering lives in column menus.
- Quotes "Amount" relabeled "Total". MM/DD/YYYY confirmed for Orders, Quotes, and Invoices.
- Data model (user-confirmed):
  - Public inquiry form: required Event Date picker blocking unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; separate fulfillment_type (pickup/delivery), pickup_or_delivery_date (due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window separately; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations; never shown to clients.
- "Unavailable dates" interpreted as days with an existing order event; user may revise to capacity limits.
- Theme's existing aqua palette used for striping/borders/hover. Pink rejected; coral chosen as brand accent.
- Rejected status badge color consistent across Quotes table, quote detail, customer detail (each keeps its own color-mapping copy).
- Event type normalization fixed via script across rows, filter menus, and display pages; customer pages use their own types (out of scope).

## Open questions & assumptions

- Open: Customer fixed-width value — user asked to confirm whether ~standard width with "..." clipping is okay or a wider (e.g., 2× date column) width is preferred.
- Open: whether restored search should also match customer email (it previously did; column menus don't).
- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Assuming fixed-width columns, paired resizing, aqua hover, vertical dividers, column menus, sortable columns, delete-only chip with confirmation, and MM/DD/YYYY apply to future table pages; priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Invoices, Inquiries, Email.