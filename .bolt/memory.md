# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Inquiries (CRM/ERP-adjacent).
- Includes an email/inbox page with inbox-style message list.
- Quotes and Orders currently driven by sample data (no quotes in the database); Orders are stored.
- Audience: internal/business users managing records and communications.
- Workflow preference: work page-by-page — Quotes first, then Orders and Invoices later.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout.
  - Row/header padding: `px-4 py-2`; column gap: `space-x-4`.
  - ID columns ~160px; actions columns ~80px.
  - Include checkbox selection columns and clickable ID/link columns; delete button as last column.
- Quotes table final target: column order Quote #, Customer, Due Date, Event Type, Status, Total (relabeled from "Amount"); no Fulfillment or Event Date columns. Fulfillment details remain on quote detail page only.
  - Status column data (badge) left-aligned, matching its left-aligned header.
  - Customer column widened; remaining column widths rebalanced to fit cleanly in the frame.
- Orders table: has Due Date column; keep Event Date. Do not modify further until user makes additional planned changes.
- Email page: inbox-style list (distinct from table pages).
  - No column header row; select-all checkbox stays at top.
  - Row order: checkbox → star → priority marker → from name → subject → date → trash.
  - From column: sender/recipient name only; Subject: subject text only, full available width.
  - Date format: "MMM DD" (e.g., "Jan 15"). Unread emails bold.
  - Priority marker: Lucide `bookmark` icon cycling on click: gray outline → green filled (normal) → yellow filled (high) → red filled (urgent).
  - Select-all dropdown: stacked **Select** (All, None) and **Show priority** (colored markers as filters, plus "All") sections.
  - Menu marker colors/icon match row marker exactly; trash icon far right; reply/archive live in expanded view.
- Dropdowns site-wide: text left-aligned in closed state and open menu; no leftover funnel-icon padding.

## Decisions, constraints & rationale

- "Amount" relabeled to "Total" on Quotes (user-confirmed; matches Orders naming).
- Due date is a new field on quotes (and orders, already added); event date retained on orders only; sample data uses sensible values (e.g., due date one week before event).
- Quotes table dropped Fulfillment and Event Date to reduce clutter and focus on actionable info.
- Email list simplified: removed email-address subline, customer-name subline, Status column, column headings.
- Priority uses color-cycling bookmark (4 states) — compact and visual.
- "Starred Only"/"Unread Only" checkboxes removed; Select dropdown section covers filtering.
- Shared table padding/widths reduce friction across pages; all dropdowns left-aligned for consistency.
- Orders table frozen until user specifies their planned changes; Invoices table also pending user direction.
- Global `.bolt/prompt` instructions exist for beautiful production-worthy design, JSX + Tailwind, Lucide React icons only.

## Open questions & assumptions

- Resolved: Quotes "Amount" → "Total".
- Open: what additional changes user plans for Orders; what's needed for the Invoices table.
- Assuming table-page standards (Orders & Inquiries) apply to future table pages.
- Assuming priority toggle and starring persist per-session.
- Unknown: full page inventory beyond Quotes, Orders, Inquiries, and Email.