# SnapReply AI Privacy Policy

**Effective date:** 8 December 2026  
**App:** SnapReply AI  
**Contact:** patelshubham59@gmail.com

This policy explains how SnapReply AI handles information when you use its message-reply, message-explanation, summarization, translation, account, and optional Gmail draft features.

## Information processed

- **Account information:** Your email address and authentication data are processed by Supabase to create and secure your account.
- **Message content:** Text you submit for reply generation, explanation, summarization, or translation is sent from our server to the AI service provider (currently Groq) to produce the requested result.
- **Usage information:** The service records per-account daily AI request usage to enforce the current free allowance of 20 requests per UTC day.
- **Gmail connection information:** If you choose to connect Gmail, the app processes your Google account email and an OAuth refresh token. The refresh token is encrypted on the server before being stored in a restricted Supabase database table.
- **Draft details:** When you explicitly choose Save as Gmail draft, the recipient (if supplied), subject, and generated message body are sent to Gmail to create a draft in your Gmail account.

## How information is used

We use this information only to:
- Provide and secure account access.
- Process the text operation you request.
- Enforce usage limits and protect service availability.
- Create a Gmail draft only after you request that action.
- Diagnose service failures and maintain the app.

SnapReply AI's Gmail integration creates drafts. It does not send email on your behalf. You review and send any draft yourself.

## Service providers

SnapReply AI currently relies on:
- **Supabase** for authentication and database services.
- **Vercel** for application hosting and server-side API execution.
- **Groq** for AI text generation.
- **Google Gmail API** when you explicitly connect Gmail and request draft creation.

These providers process information as needed to provide their services and under their own applicable terms and privacy policies. Review their policies before using the app.

## Storage and retention

Authentication records and usage counters are stored by Supabase. Gmail refresh tokens are encrypted before being stored in a restricted database table. Gmail drafts are stored by Google in your Gmail account.

The current app does not provide an in-app message-history feature. Do not submit passwords, payment-card details, highly sensitive personal information, or confidential business information unless you are comfortable sharing it with the service providers needed to fulfil your request.

Specific retention periods for provider-side processing, operational logs, and backups depend on the relevant provider settings and policies. We will update this policy if the app adds persistent message history, analytics, advertising, or payments.

## Your choices and account controls

- You can choose what text to submit.
- Gmail connection is optional. You can disconnect SnapReply AI's access from your Google Account's third-party access settings.
- You can sign out of the app.
- For account deletion or privacy requests, contact **patelshubham59@gmail.com** from the email address associated with your account. We will verify the request and explain any information that must be retained for security or legal reasons.

## Security

We use server-side secrets, authenticated API requests, restricted database access, and encryption for stored Gmail refresh tokens. No internet service can guarantee absolute security. Keep your account credentials private and report suspected unauthorized access promptly.

## Children

SnapReply AI is not designed for children under 13. If you believe a child has provided personal information, contact us so we can review the request.

## Changes and contact

We may update this policy as features and providers change. The current version will be published at the privacy-policy address linked from the app and store listing.

Questions or requests: **patelshubham59@gmail.com**.

---

**Publication note:** This is the initial policy draft based on the current code and integrations. Before public release, the operator must publish it at a stable public HTTPS URL, verify provider retention settings and contact details, and ensure the app's actual data practices and Google Play Data safety declarations match this document.
