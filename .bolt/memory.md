# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Invoices, Inquiries (CRM/ERP-adjacent), plus an inbox-style email page.
- Public-facing inquiry form collects event date from clients; internal users manage quotes, orders, invoices, and communications.
- Workflow preference: page-by-page — Quotes first, then Orders, now Invoices.
- Sample data: 52 entries; event types normalized to exactly three values — Wedding, Corporate, Celebration.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout; **all columns are static/fixed-width** — no flexible columns anywhere.
  - Customer column is the **largest of all columns**: ~875px, sized to fit a full 125-character customer name on one line (no ellipsis). This overrides the earlier pending-ellipsis idea; applies to Invoices, Quotes, and Orders.
  - Tables have ~2,000px+ minimum total width; single horizontal scrollbar so headers + rows scroll together.
  - Row/header padding: `px-4 py-2`; actions columns ~80px; Status column 128px; Total 96px.
  - Header and data-row column widths must match exactly per column; width changes are paired to preserve total table width.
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

- **Customer column is the widest** (user directive): sized (~875px) to fit 125-character names on input, resolving the earlier open width question — no ellipsis/clip for Customer. Assistant noted the resulting ~2× screen width and offered a smaller fallback (300–400px) if the user changes their mind.
- **All table columns static-width**; table min-width + horizontal scroll handles narrow screens.
- Invoices: identical styling/functionality to Quotes/Orders, MM/DD/YYYY dates, specified column order.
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
- Note: the 125-character cap on customer-name input is user-asserted; not currently enforced in code (order form uses customer search picker with no cap).

## Open questions & assumptions

- Open: whether restored search should also match customer email (it previously did; column menus don't).
- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Open (user may revisit): ~875px Customer width makes tables ~2× screen width with regular horizontal scrolling; 300–400px fallback with ellipsis offered.
- Assuming fixed-width columns, paired resizing, aqua hover, vertical dividers, column menus, sortable columns, delete-only chip with confirmation, and MM/DD/YYYY apply to future table pages; priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Invoices, Inquiries, Email; whether 125-char limit should be enforced in the customer picker.