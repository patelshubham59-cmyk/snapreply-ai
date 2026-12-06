# SnapReply AI

SnapReply AI is an Expo mobile app for writing replies, understanding messages, summarizing text, and translating messages.

## Current development branch

The `world-class-foundation` branch includes:
- A refreshed mobile interface with four interaction modes.
- Loading, validation, error, and copy-result handling.
- A Vercel server-side AI endpoint; provider secrets never belong in the mobile app.
- Supabase user-token verification and an atomic, persistent daily quota check (20 requests per user by default).

## Mobile setup

1. Install dependencies with `npm install`.
2. Create a local `.env` from `.env.example`.
3. Set `EXPO_PUBLIC_API_URL` to the deployed backend origin only (no `/api/generate` suffix).
4. Run `npx expo start` with a compatible Expo Go version.

Run `npx expo-doctor` after dependency changes and keep Expo, React, and React Native versions aligned.

## Backend environment variables

Configure these on the Vercel server project:
- `OPENAI_API_KEY`: provider secret; never put it in Expo or GitHub.
- `OPENAI_MODEL`: optional; defaults to `gpt-4o-mini`.
- `SUPABASE_URL`: dedicated SnapReply Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable/anon key, used only to verify user sessions.
- `SUPABASE_SECRET_KEY`: Supabase secret/service-role key; server-side only, never expose to the app.

The app must send a valid Supabase access token in the `Authorization: Bearer` header before generation will work. The current mobile UI still needs its sign-in flow and token wiring; until that is implemented, generation will correctly return an authentication error.

## Database migration

Apply `supabase/migrations/202612060001_snapreply_daily_quota.sql` to a dedicated SnapReply Supabase project. It creates a private per-user daily usage table and a service-role-only RPC. The quota is 20 successful generation attempts per UTC day. The function fails closed if the quota service is unavailable.

Do not run this migration against the separate FilmForge project unless you explicitly decide to share the projects.

## Before public launch

This is still a development build, not a production-ready public service. Before enabling public traffic:
- Complete and test Supabase sign-in, sign-out, session refresh, and secure token storage in the mobile app.
- Add per-IP abuse controls and monitoring in addition to per-user quotas.
- Configure provider spend alerts/limits and test quota enforcement.
- Publish a privacy and retention policy; avoid storing message content unless users explicitly choose to save it.
- Add automated tests, verify a deployment, and complete Android device testing.
- Implement secure account, history, subscription, and payment flows before monetization.

Never commit API keys, Supabase secret keys, payment secrets, or real user messages.
