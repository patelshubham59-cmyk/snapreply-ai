# SnapReply AI — WhatsApp & Email Automation Plan

Status: implementation specification; no message is sent automatically by this document or by the current app.

## Product decision

Support both WhatsApp Personal and WhatsApp Business, plus email, with two user-selectable modes:
- **Approval mode (default):** prepare a reply; the user reviews and taps Send.
- **Automatic mode (opt-in per channel):** send only when the channel has an approved, authenticated integration and the user has explicitly enabled automation.

A global emergency pause must stop all automatic sending immediately. Each channel must have its own enable switch, allowed-contact list, quiet hours, daily send cap, and audit history.

## What already exists

- The app can generate a reply using the authenticated `POST /api/generate` endpoint.
- The result can be copied or opened as a prefilled WhatsApp, email, or SMS composer.
- Android can share text into SnapReply AI through the existing Expo share-intent integration.
- The current implementation does **not** read incoming WhatsApp/Gmail messages in the background and does **not** send messages automatically.

## Channel implementation

### 1. WhatsApp Personal (Android)

- Keep the existing Share-to-SnapReply and open-prefilled-WhatsApp flow as the reliable baseline.
- Investigate an opt-in Android notification listener only for notifications the user explicitly grants access to. Do not scrape WhatsApp databases, use accessibility-service UI automation, or bypass app/platform protections.
- If a notification exposes a supported inline-reply action, use Android's documented notification action / RemoteInput pathway. Availability depends on the specific notification and OS/app version; it is not guaranteed for every conversation.
- Approval mode: show a generated suggestion in SnapReply; user confirms via the supported notification reply action or WhatsApp composer.
- Automatic mode: only consider sending through a documented reply action that the OS and target notification expose, and only for allowlisted contacts after user opt-in. If there is no supported action, fall back to a draft/notification and require the user to send.
- Clearly explain that personal WhatsApp does not provide a general public API for arbitrary background inbox access or unrestricted auto-send. Never promise universal auto-reply.

### 2. WhatsApp Business

- Use Meta's official WhatsApp Business Platform Cloud API, webhooks, and approved business account/phone-number setup.
- Verify webhook signatures and Meta challenge tokens; store access tokens only in server-side environment/secret storage.
- Process inbound webhooks idempotently; validate sender, message ID, timestamp, and opt-in/consent state.
- Enforce Meta's current messaging window and approved-template rules before sending. Do not send outside permitted windows or to opted-out contacts.
- Approval mode: create a draft for the business operator to approve.
- Automatic mode: allow only business-configured intents and safe response templates; escalate uncertain, sensitive, financial, legal, medical, complaint, refund, or high-risk messages to a human.
- Add delivery status webhooks, retry/backoff, deduplication, rate limits, and an operator pause switch.

### 3. Email

- Keep `mailto:` prefill as the no-setup baseline.
- For connected Gmail, use Google OAuth with least-privilege scopes. Prefer draft creation first; request send permission only if the user enables automatic email sending.
- Never ask for or store a Gmail password. Encrypt OAuth refresh tokens server-side; support disconnect/revoke.
- Approval mode creates a Gmail draft or opens the user's mail composer.
- Automatic mode is opt-in, contact/rule allowlisted, rate-limited, and excludes sensitive categories. Use thread context only after the user authorizes mailbox access.
- Add duplicate-send protection, audit records, and a kill switch.

## Shared automation safety requirements

- All channels default to approval mode; automatic mode is disabled until a real provider integration is configured and tested.
- Per-channel and global pause switches.
- Per-contact allowlist and denylist; unknown contacts require approval.
- Quiet hours, per-day/per-hour send caps, cooldowns, and duplicate suppression.
- Never auto-send when confidence is low, context is incomplete, or the message asks for a commitment, payment, password, OTP, legal/medical/financial advice, or a sensitive disclosure.
- Do not auto-send attachments, links, or promises without explicit user rules.
- Store minimal metadata by default. Do not persist full message bodies unless the user explicitly enables history; provide deletion and disconnect controls.
- Keep provider secrets off-device and out of Git. Verify webhook signatures and authenticated user ownership on every backend action.
- Record an auditable event for every generated, approved, sent, failed, paused, or blocked action.

## Delivery milestones

1. **Safe composer foundation:** improve recipient-aware WhatsApp/email draft actions and add a dedicated Automation Settings screen. This can ship without mailbox or WhatsApp API credentials.
2. **Gmail approval integration:** connect Gmail, list eligible threads, generate drafts, and create drafts only. Add tests for OAuth state/CSRF, token storage, thread ownership, and duplicate drafts.
3. **WhatsApp Business approval integration:** configure Meta app/WABA/phone number, signed webhooks, inbound message queue, and operator-approved sends.
4. **Opt-in automation:** per-channel rules, allowlists, quiet hours, quotas, human escalation, emergency pause, audit history, and staged rollout.
5. **Personal WhatsApp Android experiment:** custom EAS/native build for notification access and supported inline-reply actions. Treat it as best-effort and device-dependent, not a guaranteed integration.

## External setup required before real integrations

- Gmail: user connects their Google account and approves the requested OAuth scopes; production OAuth may require Google consent-screen configuration and verification.
- WhatsApp Business: business owner supplies/authorizes a Meta Business account, WhatsApp Business Account, phone number, app/webhook configuration, and any required business verification/templates.
- Personal WhatsApp: user installs a custom Android build and explicitly grants notification access; supported reply actions vary by notification.
- Real sending must not be enabled in development or CI. Test with sandbox/test accounts and controlled recipients first.

## Acceptance criteria before enabling automatic send

- Approval mode is the default on fresh installs and after disconnect/reconnect.
- Turning on automatic mode requires a separate explicit confirmation for each channel and shows exactly what will be sent.
- Global pause blocks new sends within one request cycle; queued unsent work is cancelled.
- Duplicate webhook delivery cannot create duplicate outgoing messages.
- Allowlist, quiet hours, caps, opt-out, and high-risk escalation are covered by automated tests.
- Provider errors never silently mark a message as sent.
- No credentials, message bodies, or personal identifiers appear in logs.
- Real Android device tests and provider sandbox tests pass before public release.

## References

- Android notification direct reply: https://developer.android.com/develop/ui/compose/notifications/create-notification
- Android RemoteInput: https://developer.android.com/reference/android/app/RemoteInput
- Android NotificationListenerService: https://developer.android.com/reference/android/service/notification/NotificationListenerService
- WhatsApp Business Platform overview: https://whatsappbusiness.com/resources/faq/
- WhatsApp Business messaging rules: https://www.twilio.com/docs/whatsapp/key-concepts
