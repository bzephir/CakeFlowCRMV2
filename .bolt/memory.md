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
- Column menu (supersedes plain up/down arrow idea, Orders first): three-dots icon at top-right inside each title cell; subtle until column-title hover. Click opens one dropdown menu per column, anchored to open leftward from right edge; click-outside closes; one open at a time.
  - Menu contents: Sort section (Ascending / Descending / Clear, active direction checkmarked) + Filter section with column-appropriate options — Status list (pipeline order), Event Type list, Due Date windows (Next 7/14/30 days, Any), or type-to-narrow "contains" text filter for Order #, Customer, Total, Balance.
  - Active filter shows a coral indicator dot on that column's three dots; menu has a "Clear all filters" link for the column.
  - Filters stack with top-of-page search box and status dropdown; column Status filter updates the status dropdown so they stay in sync. Sorting applies after filtering; changes reset pagination to page 1; zebra striping re-renders.
  - Menu styling: white panel, light gray border, soft shadow, left-aligned text; no colored highlights other than the coral dot.
  - Icon lives inside the title cell so column widths and dividers don't shift.
- Per-column sort semantics (unchanged): Order #/Customer/Event Type alphabetical; Due Date chronological; Status by pipeline order (Inquiry, Quoted, Confirmed, In Production, Completed, Cancelled); Total/Balance numeric. Nulls sort to bottom.
- Delete button pattern: solid chip look — light fill inside a permanent thin outline, hover deepens fill one shade with lift + stronger shadow. Trash icon + word "Delete". Actions column widened with a divider before it.
  - Coral is the brand accent color family: Create Quote button, checkboxes, Delete button, Rejected status badge, column-filter indicator dot.
- Space distribution: one flexible text column (Customer) absorbs spare width; fixed columns keep exact widths.
- Orders table (approved direction): Order #, Customer, Due Date, Event Type, Status, Total, Balance, Actions. Paid and Next Payment removed. Same styling as Quotes: aqua striping, hover, dividers, coral Delete chip, Customer as flexible column, Total and Balance right-aligned. View/Edit/Send/Download quick-actions dropped pending confirmation.
- Email page: inbox-style list, no header row; checkbox → star → priority marker → from → subject → date → trash; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.

## Decisions, constraints & rationale

- Quotes "Amount" relabeled "Total" (matches Orders naming).
- Column menus scoped to Orders first; whether Quotes gets them too is unanswered.
- Date format change to MM/DD/YYYY requested for Orders; scope for Quotes not yet confirmed.
- Data model correction (user-confirmed): dates are not a simple column swap.
  - Public inquiry form: required Event Date picker blocking unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; separate fulfillment_type (pickup/delivery), pickup_or_delivery_date (due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window as separate columns; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations.
  - Internal due date never shown to clients; client-facing surfaces show pickup/delivery date.
- "Unavailable dates" interpreted as days with an existing order event; user may revise to capacity limits.
- Theme has an existing aqua palette; use it for table striping/borders/hover rather than adding colors.
- Pink rejected as too dark; coral chosen as the brand accent.
- Rejected status badge color must stay consistent across three places (Quotes table, quote detail, customer detail) — each keeps its own status color mapping copy; changes require updating all three.

## Open questions & assumptions

- Open: whether Quotes table also gets the three-dots column menu in this pass.
- Open: whether dropping Orders row icon buttons (View/Edit/Send/Download) in favor of Delete-only chip is approved.
- Open: whether MM/DD/YYYY applies to Quotes table too or Orders only.
- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Open: Invoices table direction.
- Open: confirmation on coral Delete button, Rejected badge, and column menu look once applied.
- Assuming the filled/raised delete-button pattern, aqua hover, vertical dividers, column menus, and sortable columns apply to future table pages.
- Assuming priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Inquiries, Email.