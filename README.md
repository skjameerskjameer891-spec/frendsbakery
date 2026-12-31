# Friends Bakery Sales Analytics — Website Files

## What is inside
- index.html ............ main page
- css/style.css ......... design (dark/light, mobile responsive)
- js/app.js ............. ALL features
- js/config.js .......... UPI and Supabase settings
- js/safe.js ............ printable receipt safety helper
- manifest.webmanifest ... installable PWA metadata
- sw.js ................. offline caching
- supabase/schema.sql ... database schema
- vercel.json ........... Vercel hosting config
- netlify.toml .......... Netlify hosting config
- package.json .......... local run command

## Features
Dashboard, sales, refunds, printable receipts, products, inventory, stock ledger,
low-stock alerts, customers, loyalty tiers, expenses, profit/loss, reports,
CSV import/export, JSON backup, AI recommendations, branches, staff, UPI payment
submission, manual license verification, audit log, business settings and dark/light mode.

The dashboard offers rolling 7-day analysis, calendar-month daily analysis
(including the selected month's actual number of days), and year selection with
month-wise sales totals. Each period includes previous-period comparisons,
sales trends, profit, expenses, top products, payment breakdown, and low-stock
alerts.

The **Import / Export** page exports sales and expenses by optional date range
and branch, plus customer, product, and full JSON backup files. Sales CSV imports
continue to report invalid rows instead of silently discarding them.

## Run locally
npm start

Then open http://localhost:3000.

## Host on GitHub Pages
The repository uses `.github/workflows/static.yml` to deploy the repository root
from the `main` branch. The public site is:
https://skjameerskjameer891-spec.github.io/frendsbakery/

## Data saving and branches
Before the record-level migration, Supabase stores the app data in one shared
`app_state` record. After migration, records sync individually through
`app_data_records`. Open **Branches & Staff**, enter a saved branch name, and
choose **Open branch** on another device. Cloud syncing runs in the background
while local data remains available.

This branch-name-only mode is public, not authentication: anyone who knows the
branch name can access the shared data. Use Supabase Auth and row-level
security before storing private customer or business data. Never expose a
Supabase service-role key in website files.

## Record-level storage migration
The updated sync client uses one Supabase `app_data_records` row per saved
record, with tombstones for explicit deletion, instead of replacing the whole
business JSON document on every save. The client falls back to the legacy
`app_state` sync until this migration has been applied:

1. Deploy the updated site and reload it on each device.
2. In Supabase, open **SQL Editor** and run
   [`supabase/record_storage_migration.sql`](./supabase/record_storage_migration.sql).
3. Reload the website; record-level sync becomes active automatically.

This improves record-level synchronization but does not increase the Supabase
plan's storage quota. Database records have no expiry configured. Check the
Supabase dashboard for actual usage and plan limits.

Sync runs on startup, after saved changes, and while the page is visible; network failures back off while local
browser data remains available for retry.

Branches can be renamed without changing their IDs. Permanent deletion requires
confirmation and removes the branch's sales, expenses, and assigned staff; keep
at least one branch. Branch creation and rename timestamps are shown in the
branch list when available.

Products can be archived and restored from the Products page. Archived products
remain in saved data and historical reports but are excluded from new sales.
Use **Delete** on a product to permanently remove it from the catalog; prior
sale details remain intact, and a deletion marker prevents the product from
returning during cloud synchronization.

The **Inventory** page provides product creation, stock summaries, low-stock
alerts, search and status filters, quantity-based restocking and wastage
adjustments, an activity ledger, and export. Items can be archived/restored or
permanently deleted with confirmation; deleting an item keeps prior sale details
and sync deletion markers intact. Stock activity can be deleted entry by entry
or cleared as a whole; this only removes ledger entries and leaves product
quantities, product records, and sales unchanged.

Expenses can be permanently deleted from Expenses & P&L. Confirmation is
required; deleted expenses and matching archived-expense details are removed
from saved data and profit and loss totals.

Delete, archive, refund, and branch/price edit actions use the in-site dialog
instead of browser-generated confirmation or prompt popups.

On the **Sales Transactions** page, the customer filter lists only customers
with linked sales; selecting one shows their saved details and filters their
invoices. The **Customers & Loyalty** page lists every saved customer, including
customers with no sales, and provides a **Delete Customer** action on each
customer card. Confirming deletion permanently removes that customer and all
linked sales across branches. Product stock is not adjusted by this deletion.
Invoice/customer/product search and payment filters remain available.
