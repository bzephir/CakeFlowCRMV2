# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Inquiries (CRM/ERP-adjacent), plus an inbox-style email page.
- Public-facing inquiry form collects event date from clients; internal users manage quotes, orders, inquiries, and communications.
- Workflow preference: page-by-page — Quotes first, then Orders and Invoices later.
- Sample data: 52 entries; event types normalized to exactly three values — Wedding, Corporate, Celebration.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout.
  - Row/header padding: `px-4 py-2`; column gap: `space-x-4`; actions columns ~80px.
  - Header and data-row column widths must match exactly per column (mismatch shifts later columns out of alignment).
  - Checkbox selection columns, clickable ID/link columns, delete last.
  - Outer border plus header bottom border; zebra striping in pale muted aqua (aqua-50; aqua-100 fallback), odd rows white; light-gray vertical column dividers matching framing border.
  - Uniform slightly deeper aqua hover on all rows.
- Alignment: all column titles and data left-aligned except Total/Balance, right-aligned.
- Quotes table: Quote #, Customer, Due Date, Event Type, Status, Total, divided Actions column; Status badge left-aligned; Customer is the flexible column that absorbs spare width (truncate long names).
- Toolbar above Quotes and Orders tables: Create button only — no search box, no status dropdown (removed per user). Column three-dots menus are the sole sort/filter mechanism.
- Three-dots column menus on Quotes and Orders: icon top-right inside title cell, subtle until hover; one dropdown at a time, opens leftward from right edge; click-outside closes.
  - Sort section (Ascending / Descending / Clear, coral checkmark on active); Filter section — Status list (pipeline order), Event Type list, Due Date windows (Next 7/14/30 days, Any), or type-to-narrow "contains" filter for IDs, Customer, Total, Balance.
  - Coral dot on filtered columns; "Clear all filters" link per column. Filter/sort changes reset pagination to page 1.
  - Menu styling: white panel, light gray border, soft shadow, left-aligned text; no colored highlights besides coral.
- Sort semantics: IDs/Customer/Event Type alphabetical; Due Date chronological; Status by pipeline order (Quotes: Draft → Sent → Accepted → Rejected → Expired; Orders: Inquiry, Quoted, Confirmed, In Production, Completed, Cancelled); numerics numeric; nulls to bottom.
- Orders table: Order #, Customer, Due Date, Event Type, Status, Total, Balance, Actions. Order # column narrowed by a third; Customer absorbs freed width. Delete-only chip in Actions.
- Delete button pattern: solid chip look — light fill inside permanent thin outline, hover deepens fill with lift + stronger shadow; trash icon + "Delete"; Actions column widened with divider.
- Coral = brand accent: Create Quote button, checkboxes, Delete button, Rejected badge, filter indicator dot.
- Email page: inbox-style list, no header row; checkbox → star → priority marker → from → subject → date → trash; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.

## Decisions, constraints & rationale

- Top-of-page search box and status dropdown removed from both Quotes and Orders (user request); status/type filtering consolidated into column menus, eliminating the two-places-to-filter overlap. Summary cards and empty-state messages now reference column filters only; unused search wiring removed.
- Quotes "Amount" relabeled "Total"; column menus confirmed for both Quotes and Orders.
- MM/DD/YYYY requested for Orders; Quotes scope unconfirmed.
- Data model (user-confirmed): dates are not a simple column swap.
  - Public inquiry form: required Event Date picker blocking unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; separate fulfillment_type (pickup/delivery), pickup_or_delivery_date (due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window separately; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations.
  - Internal due date never shown to clients.
- "Unavailable dates" interpreted as days with an existing order event; user may revise to capacity limits.
- Theme's existing aqua palette used for striping/borders/hover. Pink rejected as too dark; coral chosen as brand accent.
- Rejected status badge color must stay consistent across three places (Quotes table, quote detail, customer detail) — each keeps its own color-mapping copy.
- Event type normalization: fixed via script across rows, filter menus, and all display pages; customer pages use their own separate types (out of scope).

## Open questions & assumptions

- Open: removed search box previously matched customer email, which column menus don't — whether to add email to the Customer type-to-narrow filter.
- Open: whether dropping Orders row icon buttons (View/Edit/Send/Download) in favor of Delete-only chip is approved.
- Open: whether MM/DD/YYYY applies to Quotes table too.
- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Open: Invoices table direction.
- Open: confirmation on coral Delete button, Rejected badge, and column menu look once applied.
- Assuming filled/raised delete pattern, aqua hover, vertical dividers, column menus, sortable columns apply to future table pages; priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Inquiries, Email.