# SETEMI Cakes

A React storefront for SETEMI Cakes and Varieties.

## Overview

- Customer-facing menu and cart experience
- Checkout flow for pickup or delivery
- Order tracking support
- Admin area for managing products and content

## Tech stack

- React + Vite
- Supabase for data, auth, and storage

## Run locally

```bash
npm install
npm run dev
```

Then open the local Vite URL shown in the terminal.

## Paystack checkout

Checkout creates the order using current Supabase product prices, then initializes a hosted Paystack payment for the product subtotal in NGN. The delivery fee is not charged and must be confirmed separately. Never use the sample catalog prices for live sales; update product prices in the admin area first.

Before using the Vercel checkout, apply the database migration that allows the server-side checkout to call the order-creation RPC:

```bash
supabase db push
```

Add these environment variables in **Vercel → Project → Settings → Environment Variables**:

| Variable | Value |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | Paystack **test** secret key (`sk_test_...`) to start; use the live secret only after successful test transactions |
| `SUPABASE_URL` | Supabase project URL (same URL as `VITE_SUPABASE_URL`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role/secret key; keep server-only and never prefix with `VITE_` |
| `SITE_URL` | Exact public site origin, such as `https://www.example.com` (no trailing slash); Vercel's production domain is also allowed automatically |

Keep `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured for the storefront. Do not put Paystack or Supabase service-role keys in client-prefixed variables or source files. Redeploy after setting environment variables.

In the Paystack dashboard, configure the webhook URL as `https://your-domain.example/api/paystack/webhook`. The checkout callback is set automatically to `/payment/callback`. Test with Paystack test keys and test cards before changing `PAYSTACK_SECRET_KEY` to a live key.

## Order alerts (Email & WhatsApp) and contact emails

Order, payment, status-update, and contact emails are sent by the existing Supabase Edge Functions through Resend, and new-order alerts are also sent to WhatsApp (`+2347036379443` by default) via the Meta WhatsApp Cloud API. Add the following **Supabase Edge Function secrets** (not Vercel variables):

```text
RESEND_API_KEY
RESEND_FROM_EMAIL
ADMIN_NOTIFICATION_EMAIL
SITE_URL
WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
ADMIN_WHATSAPP_NUMBER
```

`RESEND_FROM_EMAIL` must be an address on a domain verified with Resend. Set `ADMIN_NOTIFICATION_EMAIL` to the inbox that should receive new orders and website messages. Set `ADMIN_WHATSAPP_NUMBER` to `+2347036379443` (also the default if omitted) and provide your Meta WhatsApp Cloud API `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`.

> **WhatsApp 24-hour window note:** Meta's Cloud API only delivers free-form `text` messages if the recipient messaged your WhatsApp Business number within the last 24 hours. For reliable automated order alerts at any time, create an approved utility template in Meta Business Manager (with 6 body variables: reference, customer name, phone, fulfilment, total, items summary) and set `WHATSAPP_ORDER_TEMPLATE_NAME` (and optionally `WHATSAPP_ORDER_TEMPLATE_LANG`, default `en`). Supabase supplies its URL and service-role key to Edge Functions automatically.

Deploy or redeploy all three functions after setting the secrets:

```bash
supabase functions deploy send-order-email
supabase functions deploy send-admin-notification
supabase functions deploy send-contact-email
```

Checkout now triggers order email functions server-side, and Paystack verification triggers the payment-status email. The contact form and admin status updates use the same Resend configuration.

## Search and AI discovery

- Set `VITE_SITE_URL` to the public production origin (for example, `https://www.example.com`) in the hosting provider's build environment. This is used for page canonicals and prerendered metadata.
  - Set `SITE_URL` to the same origin in the hosting provider's runtime environment. The Vercel SEO endpoints use it for `robots.txt` and `sitemap.xml`.
- The build generates route-specific HTML metadata for the public pages. After deployment, verify `/robots.txt`, `/sitemap.xml`, and `/llms.txt` on the production domain.
- Submit the sitemap URL to Google Search Console and Bing Webmaster Tools, and verify the site ownership there.
- Add only verified business details (public address, service area, telephone, opening hours and official social profiles) before expanding the structured data or local search listings. These details are not currently configured, so the site intentionally does not publish guessed location or contact information.