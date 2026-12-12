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

The webhook saves paid transactions as private Sanity documents and shows the latest 100 in Studio under Transactions. The server requires `SANITY_API_WRITE_TOKEN`; the token must have write access to the dataset. The webhook sends separate purchase-confirmation and download emails. Download links expire after seven days. Studio can resend fresh links for orders with a saved recording list; older records without that list require manual handling. Resends require the original files to remain in storage. Before accepting real payments, the test-only guards must be reviewed and replaced, live credentials and webhook configured, and fulfillment recovery and duplicate prevention implemented and tested. The transaction list does not currently track refunds.

## Background fulfillment setup

The webhook continues to fulfill synchronously unless the background retry worker has been configured. To enable the faster response on a hosted site:

1. Set a long, random `FULFILLMENT_CRON_SECRET` in the hosting environment and set the identical value as a GitHub Actions secret of the same name. Never commit or share the value.
2. Set the GitHub Actions variable `FULFILLMENT_SITE_URL` to the site's HTTPS origin (without a trailing slash). Enable Actions and put the retry workflow on the repository's default branch.
3. Verify the workflow can reach the deployed `/api/fulfillment/retry` endpoint, then set `FULFILLMENT_QUEUE_ENABLED=true` in the hosting environment and redeploy.
4. Test a paid test checkout and verify both emails, the transaction, the GitHub workflow, and recovery after a simulated failure. Monitor failures: GitHub schedules can be delayed or disabled. The webhook should remain synchronous if the retry worker is not running.

The webhook writes a private job before acknowledging Stripe. Next.js `after()` attempts the job immediately; the scheduled workflow retries unfinished jobs if that attempt fails. Jobs use a five-minute lease to avoid simultaneous processing. Prepared download links are retained for retries; successful emails use a session-based idempotency key. Stripe and email-provider outages require monitoring and may require manual intervention; provider idempotency does not last indefinitely.
