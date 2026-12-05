# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Invoices, Inquiries (CRM/ERP-adjacent), plus an inbox-style email page.
- Public-facing inquiry form collects event date from clients; internal users manage quotes, orders, invoices, and communications.
- Sample data: 52 entries; event types normalized to exactly three values — Wedding, Corporate, Celebration.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout; **all columns static/fixed-width** — no flexible columns anywhere.
  - Customer column is the **largest of all columns: 700px**, sized to fit a full "First Last" name (45 + 45 chars plus space) on one line, no clipping. Applies to Invoices, Quotes, Orders.
  - Fixed widths elsewhere: actions ~80px; Status 128px; money columns 96px; headers and rows match exactly per column.
  - Tables wider than the window scroll as a unit (single horizontal scrollbar); framed containers get min-width so borders stretch with the table.
  - Checkbox selection columns, clickable ID/link columns, delete last; outer border plus header bottom border.
  - Zebra striping in pale muted aqua (aqua-50; aqua-100 fallback), odd rows white; light-gray vertical column dividers; uniform deeper aqua hover; right-aligned money columns with small gap before divider.
- Alignment: titles/data left-aligned except money columns, right-aligned.
- Toolbar above Quotes, Orders, Invoices tables: search box left, Create button right — no status dropdown.
- Three-dots column menus on Quotes, Orders, Invoices: icon top-right in title cell, subtle until hover; one dropdown at a time, opens leftward; click-outside closes.
  - Sort (Ascending/Descending/Clear, coral checkmark); Filter — Status (pipeline order), Event Type, date windows (Next 7/14/30, Any), or type-to-narrow "contains" filter for IDs, Customer, money columns.
  - Coral dot on filtered columns; per-column "Clear all filters"; filter/sort resets pagination to page 1.
  - Menu: white panel, light gray border, soft shadow, left-aligned text; no colored highlights besides coral.
- Sort semantics: IDs/Customer/Event Type alphabetical; dates chronological; Status by pipeline (Quotes: Draft → Sent → Accepted → Rejected → Expired; Orders: Inquiry, Quoted, Confirmed, In Production, Completed, Cancelled); numerics numeric; nulls to bottom.
- Delete pattern: coral delete-only chip + "Are you sure?" confirmation pop-up — standard on Quotes, Orders, Invoices. Actions column widened with divider.
- Coral = brand accent: Create buttons, checkboxes, Delete button, Rejected badge, filter indicator dot.
- Email page: inbox-style list, no header row; checkbox → star → priority marker → from → subject → date → trash; unread bold. Priority marker: Lucide `bookmark` cycling gray outline → green → yellow → red. Select-all dropdown with Select and Show priority sections.
- Dropdowns site-wide: left-aligned text, no funnel-icon padding.
- Invoices table: column order Invoice #, Customer, Due Date, Event Type, Status, Next Payment Date, Total, Last Payment, Balance Due, Actions; Next Payment Date = next-payment-due field with due-date fallback; dates MM/DD/YYYY; coral Delete chip in Actions; clickable invoice #.

## Decisions, constraints & rationale

- **Customer column width resolved at 700px** (user directive to make all columns widest-possible/static): fits 45+45-char names; the earlier ~875px/125-char idea was superseded — name inputs are now **capped at 45 characters** on both the public inquiry form and internal customer form, which feed the Customer column as "First Last". This resolves the prior open question about table width; the ~2× width / 300–400px fallback concern is closed.
- All table columns un-shrinkable; horizontal scroll handles narrow screens; Invoices scrolls more, Orders/Quotes mostly fit.
- "Are you sure?" delete confirmation is the standard pattern on Quotes, Orders, Invoices.
- Toolbar finalized: search kept, status dropdown removed — filtering lives in column menus. Quotes "Amount" relabeled "Total". MM/DD/YYYY across Orders, Quotes, Invoices.
- Data model (user-confirmed):
  - Public inquiry form: required Event Date picker blocking unavailable dates.
  - Detailed order form: Event Date pre-filled from inquiry; fulfillment_type (pickup/delivery), pickup_or_delivery_date (due date), pickup_window (time range); address fields only for delivery.
  - Orders table stores event_date, pickup_or_delivery_date, pickup_window separately; plus internal due_date defaulting to pickup_or_delivery_date, driving calendar/tasks/workflow automations; never shown to clients.
- "Unavailable dates" = days with an existing order event; user may revise to capacity limits.
- Aqua palette used for striping/borders/hover. Pink rejected; coral chosen as brand accent. Rejected status badge color consistent across Quotes table, quote detail, customer detail (each keeps its own color-mapping copy).
- Event type normalization fixed via script across rows, filter menus, display pages; customer pages use their own types (out of scope).

## Open questions & assumptions

- Open: whether restored search should also match customer email (it previously did; column menus don't).
- Open: definition of "blocked/unavailable" dates (one event = full day vs. capacity limit).
- Open: wiring calendar/tasks/workflow automations to internal due date in same pass or follow-up.
- Assuming fixed-width columns, paired widths, aqua hover, vertical dividers, column menus, sortable columns, delete-only chip with confirmation, and MM/DD/YYYY apply to future table pages; priority/starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Invoices, Inquiries, Email; whether the 45-char cap should also apply to the order form's customer search picker (it enforces via the forms, picker itself unrestricted).