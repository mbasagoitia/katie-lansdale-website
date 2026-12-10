# Stripe test checkout setup

The store currently accepts test payments only. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, Supabase server credentials, and `ORDER_FROM_EMAIL` (or `CONTACT_FROM_EMAIL`) in the server environment. Checkout collects the customer's email. Use Stripe's test card `4242 4242 4242 4242` with a future expiration and any three-digit CVC.

## Local testing

Run the website and, in a second terminal, run:

```sh
stripe listen --forward-to localhost:3000/api/stripe/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded
```

Set `STRIPE_WEBHOOK_SECRET` in `.env.local` to the signing secret printed by that listener, and restart the website if necessary. The listener must stay running while testing. Stripe CLI's local secret differs from a hosted endpoint's secret; never commit either secret.

## Hosted webhook

Configure an HTTPS endpoint at `/api/stripe/webhook` in the appropriate Stripe account and mode for `checkout.session.completed` and `checkout.session.async_payment_succeeded`, and set that endpoint's own signing secret in the hosting environment. Stripe sends events directly to the hosted site; the local CLI listener is not involved. Monitor delivery failures in Stripe and email delivery in Resend. Stripe retries failed webhook deliveries, but monitoring and recovery remain necessary.

The webhook sends separate purchase-confirmation and download emails. Order identifiers are stored in Checkout Session metadata. Download links expire after seven days. Before accepting real payments, the test-only guards must be reviewed and replaced, live credentials and webhook configured, and durable order and fulfillment records and duplicate prevention implemented and tested.
