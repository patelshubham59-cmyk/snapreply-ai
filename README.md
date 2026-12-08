# SnapReply AI

SnapReply AI is an Expo mobile app for writing replies, understanding messages, summarizing text, and translating messages.

## Current development branch

The `world-class-foundation` branch targets Expo SDK 58 / React Native 0.88.1 and includes:
- A refreshed mobile interface with four interaction modes.
- Loading, validation, error, and copy-result handling.
- A Vercel server-side AI endpoint; provider secrets never belong in the mobile app.
- Supabase email/password sign-up and sign-in, secure device session storage, token refresh, and authenticated AI requests.
- Supabase user-token verification and an atomic, persistent daily quota check (20 requests per user per UTC day).
- Android share-intent integration for receiving shared text and sharing generated replies. Native share-intent behavior requires a custom development/preview build and device testing; Expo Go alone cannot validate it.
- A web-specific share-intent fallback keeps the browser build independent of the native-only share module. Incoming share-to-app is Android-only in this release; iOS share extension is intentionally disabled.

## Mobile setup

1. Install dependencies with `npm install`.
2. Create a local `.env` from `.env.example`.
3. Set `EXPO_PUBLIC_API_URL` to the deployed backend origin only (no `/api/generate` suffix).
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to values from the dedicated SnapReply Supabase project.
5. Run `npx expo-doctor` after dependency changes and use an Expo Go version compatible with the Expo SDK in `package.json`. Android share-intent testing requires an EAS/custom development build, not Expo Go.

## Backend environment variables

Configure these on the Vercel server project:
- `GROQ_API_KEY`: Groq provider secret; server-side only, never put it in Expo or GitHub.
- `GROQ_MODEL`: optional Groq model name; defaults to `openai/gpt-oss-20b`.
- `SUPABASE_URL`: dedicated SnapReply Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable/anon key, used to verify user sessions.
- `SUPABASE_SECRET_KEY`: Supabase secret/service-role key; server-side only, never expose to the app.

The mobile app uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for sign-up and sign-in, stores session tokens with Expo SecureStore, refreshes expired sessions, and sends the access token in the `Authorization: Bearer` header. Configure Supabase email confirmation according to your desired onboarding flow.

## Database migration

Apply the migrations in timestamp order to the dedicated SnapReply Supabase project. `20261206053550_snapreply_daily_quota.sql` creates the initial quota table; `20261206103448_snapreply_quota_private_schema.sql` moves the existing table and its usage rows into the private schema and restricts the RPC to service_role. The quota is 20 requests per user per UTC day. Each request accepted by the quota check consumes a slot, including requests where the upstream AI provider later fails. The function fails closed if the quota service is unavailable.

Do not run this migration against the separate FilmForge project unless you explicitly decide to share the projects.

## Release preparation documents

- [Privacy Policy](https://snapreply-ai.vercel.app/privacy-policy.html) — publish this page and keep it aligned with actual data practices.
- [Android release checklist](docs/ANDROID_RELEASE_CHECKLIST.md) — device testing, security, compliance, and Play Store release gates.
- [Play Store listing draft](docs/PLAY_STORE_LISTING.md) — draft store copy; not a claim that the app is published.

## Before public launch

This is still a development build, not a production-ready public service. Before enabling public traffic:
- Complete and test Supabase sign-in, sign-out, session refresh, and secure token storage in the mobile app.
- Add per-IP abuse controls and monitoring in addition to per-user quotas.
- Configure provider spend alerts/limits and test quota enforcement.
- Publish a privacy and retention policy; avoid storing message content unless users explicitly choose to save it.
- Keep expanding automated tests; the Vercel build now runs API tests, Expo dependency validation, Android native-project generation, and the web export before deployment.
- Complete a real Android device test of incoming share intents, sign-in, AI generation, and outgoing sharing before public launch.
- Implement secure account, history, subscription, and payment flows before monetization.

Never commit API keys, Supabase secret keys, payment secrets, or real user messages.
