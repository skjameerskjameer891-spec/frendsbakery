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

## Run locally
npm start

Then open http://localhost:3000.

## Host on GitHub Pages
The repository uses `.github/workflows/static.yml` to deploy the repository root
from the `main` branch. The public site is:
https://skjameerskjameer891-spec.github.io/frendsbakery/

## Data saving
Local mode stores data in browser localStorage on one device. For multi-device,
real customer accounts and secure staff roles, configure Supabase using
`js/config.js` and the SQL in `supabase/schema.sql`. Never expose a Supabase
service-role key in website files.
