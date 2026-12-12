# Sleepy Sailor Store
Responsive vanilla HTML/CSS/JS storefront and Node 22+ backend. No dependencies. Run `npm start` and open http://localhost:3000. Without a key, checkout creates a demo order without charging. Catalogue is illustrative.

## Paystack sandbox
Copy `.env.example` to `.env`, add your own `sk_test_` key and a public HTTPS base URL (for callbacks). Set the Paystack test webhook to `https://YOUR-HOST/api/webhook`. Restart. The server initializes checkout, verifies callback and signed webhook events against the stored order amount, currency, reference and test domain. Test payment records live in `data/`. Never share keys. Live keys are deliberately rejected.

## Before production
This is not a live store: player IDs are self-entered, not authenticated; no currency is granted. Integrate actual Cold State authentication, derive player ID from server-verified token, replace local JSON with PostgreSQL, use unique transaction references and atomic idempotent fulfillment, add rate limits and request logging, reconciliation, refund handling, data retention, support and legal policies, and verify platform billing rules. Add a protected wallet/inventory API for Unity. Replace text branding and abstract graphic with approved studio assets. Set final products/prices. Deploy behind HTTPS and protect secrets. No repository or existing website was modified. Test integration requires your own Paystack key; no real payment was attempted.

## Expanded catalogue
Four categories: bundles (character + takedown + coins), characters, takedowns and coins. All sample unlock IDs and prices need mapping to actual game assets. Orders snapshot the server-side grant definitions and unit prices; they do not deliver entitlements yet. Non-currency SKUs are limited to one per order; ownership and overlapping bundle/standalone entitlements must be checked at production checkout. Abstract icons are placeholders.
# sleepy-sailor-store
