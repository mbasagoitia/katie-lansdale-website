# Contact form email setup

The contact form sends messages through [Resend](https://resend.com/). Add these server-only values to `.env.local` for local testing and to the production hosting environment before publishing:

```bash
RESEND_API_KEY=re_...
CONTACT_FROM_EMAIL="Katie Lansdale Website <contact@your-verified-domain.com>"
CONTACT_RECIPIENT_EMAIL=ktlansdale@gmail.com
```

The Contact page's `contactRecipientEmail` setting in Sanity takes precedence over `CONTACT_RECIPIENT_EMAIL`; both should be Katie's address. The fallback is also Katie's address. Resend's `onboarding@resend.dev` sender can send only to its account owner, so messages to Katie will fail until a sender domain is verified. Do not use `NEXT_PUBLIC_` for these values. See [the launch checklist](launch-checklist.md) for setup and verification.
