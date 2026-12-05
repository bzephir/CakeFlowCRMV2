# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Invoices, Inquiries (CRM/ERP-adjacent), plus an inbox-style email page.
- Public-facing inquiry form collects event date from clients; internal users manage quotes, orders, invoices, inquiries, and communications.
- Workflow preference: page-by-page — Quotes first, then Orders, now Invoices.
- Sample data: 52 entries; event types normalized to exactly three values — Wedding, Corporate, Celebration.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout.
  - Row/header padding: `px-4 py-2`; actions columns ~80px; Status column 128px (same width as Order #, fits "In Production"); Total 96px.
  - Header and data-row column widths must match exactly per column. Width changes are paired (widen one, shrink another) to preserve total table width.
  - Checkbox selection columns, clickable ID/link columns, delete last.
  - Outer border plus header bottom border; zebra striping in pale muted aqua (aqua-50; aqua-100 fallback), odd rows white; light-gray vertical column dividers matching framing border; uniform deeper aqua hover.
  - Right-aligned money columns keep a small gap before the divider.
- Alignment: all column titles and data left-aligned except money columns, right-aligned.
- Customer is the flexible column absorbing spare width (truncate long names).
- Toolbar above Quotes, Orders, and Invoices tables: search box on the left, Create button on the right — no status dropdown; clear breathing room below the dark page-title bar.
- Three-dots column menus on Quotes, Orders, and Invoices: icon top-right inside title cell, subtle until hover; one dropdown at a time, opens leftward from right edge; click-outside closes.
  - Sort section (Ascending / Descending / Clear, coral checkmark on active); Filter section — Status (pipeline order), Event Type, date windows (Next 7/14/30 days, Any), or type-to-narrow "contains" filter for IDs, Customer, money columns.
  - Coral dot on filtered columns; "Clear all filters" link per column; filter/sort changes reset pagination to page 1.
  - Menu styling: white panel, light gray border, soft shadow, left-aligned text; no colored highlights besides coral.
- Sort semantics: IDs/Customer/Event Type alphabetical; dates chronological; Status by pipeline order (Quotes: Draft → Sent → Accepted → Rejected → Expired; Orders: Inquiry, Quoted, Confirmed, In Production, Completed, Cancelled); numerics numeric; nulls to bottom.
- Delete button pattern: solid chip look — light fill inside permanent thin outline, hover deepens fill with lift + stronger shadow; trash icon + "Delete"; Actions column widened with divider. Quotes and Orders use delete-only chip (row icon buttons View/Edit/Send/Download dropped).
- Coral = brand accent: Create buttons, checkboxes, Delete button, Rejected badge, filter indicator dot.
- Email page: inbox-style list, no header row; checkbox → star → priority marker → from → subject → date → trash; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.
- Invoices table (new, mirrors Quotes/Orders):
  - Column order: Invoice #, Customer, Due Date, Event Type, Status, Next Payment Date, Total, Last Payment, Balance Due, Actions.
  - Next Payment Date uses the invoice's "next payment due" field, falling back to due date; all dates MM/DD/YYYY.
  - Three money columns (Total, Last Payment, Balance Due) right-aligned; Status badge left-aligned in widened 128px column; coral Delete chip only in Actions; clickable invoice # link retained.

## Decisions, constraints & rationale

- Invoices: user requested identical styling/functionality to Quotes/Orders, MM/DD/YYYY dates, and the new column order above.
- Status column 128px on all tables, Total slimmed to 96px; type check and build pass on prior work.
- Toolbar finalized per user reversal: search kept, status dropdown removed — status/type filtering lives in column menus.
- Quotes "Amount" relabeled "Total"; column menus confirmed for Quotes and Orders.
- MM/DD/YYYY confirmed for Orders, Quotes, and now Invoices.
- Data model (user-confirmed):
  - Public inquiry form: required Event Date picker blocking unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; separate fulfillment_type (pickup/delivery), pickup_or_delivery_date (due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window separately; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations; never shown to clients.
- "Unavailable dates" interpreted as days with an existing order event; user may revise to capacity limits.
- Theme's existing aqua palette used for striping/borders/hover. Pink rejected as too dark; coral chosen as brand accent.
- Rejected status badge color must stay consistent across three places (Quotes table, quote detail, customer detail) — each keeps its own color-mapping copy.
- Event type normalization: fixed via script across rows, filter menus, and all display pages; customer pages use their own separate types (out of scope).

## Open questions & assumptions

- Open (from Invoices work): whether Invoices keeps its existing delete confirmation pop-up or goes one-click like Quotes/Orders.
- Open: whether the restored search should also match customer email (it previously did; column menus don't).
- Open: final approval on Orders delete-only chip replacing row icon buttons.
- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Open: confirmation on coral Delete button, Rejected badge, and column menu look once applied.
- Assuming paired-width column resizing, aqua hover, vertical dividers, column menus, sortable columns, delete-only chip, and MM/DD/YYYY apply to future table pages; priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Invoices, Inquiries, Email.