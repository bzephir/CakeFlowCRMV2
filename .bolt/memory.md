# Project memory

## Product intent & audience

- Business management application with list/table pages: Quotes, Orders, Inquiries (CRM/ERP-adjacent).
- Includes an email/inbox page with inbox-style message list.
- Quotes and Orders currently driven by sample data (no quotes in the database); Orders are stored.
- Audience: internal/business users managing records and communications.

## Brand personality & voice

- Professional, utility-focused internal tool aesthetic.

## Visual design & UX direction

- Table pages: consistent table-grid layout.
  - Row/header padding: `px-4 py-2`; column gap: `space-x-4`.
  - ID columns ~160px; actions columns ~80px.
  - Include checkbox selection columns and clickable ID/link columns; delete button as last column.
- Quotes table target column order: Quote #, Customer, Due Date, Event Type, Status, Amount; no Fulfillment or Event Date columns. Fulfillment details remain on the quote detail page only.
- Orders table gains a Due Date column; keeps its Event Date.
- Email page: inbox-style list (distinct from table pages).
  - No column header row; select-all checkbox stays at top.
  - Row order: checkbox → star → priority marker → from name → subject → date → trash.
  - From column: sender/recipient name only (no email address).
  - Subject: subject text only; full available width.
  - Date format: "MMM DD" (e.g., "Jan 15").
  - Unread emails rendered in bold.
  - Priority marker: Lucide `bookmark` icon cycling on click through: gray outline (no priority) → green filled (normal) → yellow filled (high) → red filled (urgent).
  - Select-all dropdown has stacked sections: **Select** (All, None) and **Show priority** (colored markers as filters, plus "All" to clear).
  - Menu marker colors/icon match row marker exactly.
  - Trash icon far right (per-row delete to Trash folder); reply/archive live in expanded view, not inline.
- Dropdowns site-wide: text left-aligned in closed state and open menu; no leftover funnel-icon padding.

## Decisions, constraints & rationale

- Due date is a new field on both quotes and orders (data definitions, sample data with sensible values like N days before event, and create/edit forms); event date retained on orders only.
- Quotes table dropped Fulfillment and Event Date to reduce clutter and focus on actionable info (due date).
- Email list simplified: removed email-address subline, customer-name subline, Status column, column headings.
- Priority uses color-cycling bookmark (4 states) instead of text labels/badges — compact and visual.
- "Starred Only"/"Unread Only" checkboxes removed; Select dropdown section covers filtering.
- Shared table padding/widths reduce friction across pages.
- All dropdowns left-aligned for consistency.
- Global `.bolt/prompt` instructions exist for beautiful production-worthy design, JSX + Tailwind, Lucide React icons only.

## Open questions & assumptions

- Open: whether the Quotes table "Amount" column should be relabeled "Total" to match Orders naming (kept as "Amount" pending user answer).
- Assuming table-page standards (Orders & Inquiries) apply to all current/future table pages.
- Assuming priority toggle and starring persist per-session (same as current starring behavior).
- Unknown: full page inventory beyond Quotes, Orders, Inquiries, and Email.