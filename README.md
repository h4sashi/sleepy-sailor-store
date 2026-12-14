# Sleepy Sailor Store

The current `loadout-web-v2` catalogue has 29 products, with NGN 150/200/250 takedown packs. Default Stab and Sleeper Choke are included in the game; Close Quarters sells only Reverse DDT and Karate Chop KO. `/?sku=takedown%3Ablade_work` selects that exact pack and opens its recipient form when enabled. No purchase starts automatically. Unknown SKU links are ignored, and existing receipt/pending-checkout recovery takes priority. All fiat payments use this website and Paystack; entitlement delivery remains authoritative on the backend. Apply `Commerce/deploy/loadout-website-catalogue.sql` on the existing database before expecting the new prices or enabled checkout. The API rejects new purchases while the catalogue version is stale.


The storefront at https://store.sleepysailor.xyz is served by Vercel. This repository owns the frontend, logo and character portraits previously served by the Commerce backend. It displays the API catalogue, validates the guest's Player ID, starts Paystack checkout, and checks token-protected order delivery. Prices, availability, payment verification and fulfillment remain authoritative on the backend.

## Deployment

Vercel builds this repository's `main` branch with no framework or build command and serves `public/`. `vercel.json` proxies `/api/*` to https://cold-state-backend.onrender.com/api/* and serves `/payment/callback` through the storefront. No backend keys or database credentials belong in Vercel or the browser. The frontend uses same-origin API requests; no CORS configuration is needed.

On Render, set `STORE_PUBLIC_URL=https://store.sleepysailor.xyz`. Keep the Paystack webhook at `https://cold-state-backend.onrender.com/api/webhook/paystack` and keep Unity's economy API URL pointed at Render. The backend redirects old storefront and callback URLs to Vercel, preserving reference query parameters. The old Render storefront URL in `STORE_PUBLIC_URL` is normalized for existing deployments.

The payment return must use the same browser and storefront origin used to start checkout because receipt bearer tokens stay in session storage. Without a token, the site shows purchase support information instead of disclosing the order. Test prices and payment enablement continue to come from the backend; this move does not enable live payments.

## Local development and validation

Use Node 24. Run `npm ci`, then `npm start` and open http://localhost:3000. The local server serves the frontend and proxies APIs to Render. Override `COMMERCE_API_ORIGIN` to point at a local Commerce server, for example `COMMERCE_API_ORIGIN=http://127.0.0.1:3001 npm start`.

`npm test` checks static routes, callbacks and API forwarding. `npm run test:browser` exercises the 29-product catalogue, portraits, responsive layout, category filters, guest validation, checkout, receipt tokens and delivery with a local fixture API and a mocked Paystack page. It never creates a real order or payment. It uses Chrome at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`; override `CHROME_PATH` for another Chromium executable.
