# SnapReply AI

SnapReply AI is an Expo mobile app for writing replies, understanding messages, summarizing text, and translating messages.

## Current development branch

The `world-class-foundation` branch contains:
- A refreshed mobile interface with four working interaction flows.
- Loading, validation, empty-state, error, and copy-result handling.
- A server-side Vercel function at `/api/generate` that keeps the AI provider key off the mobile device.

## Mobile setup

1. Install the project dependencies with `npm install`.
2. Create a local `.env` file using `.env.example`.
3. Set `EXPO_PUBLIC_API_URL` to the origin of the deployed backend (do not add `/api/generate` to the value).
4. Run `npx expo start` and open the app with a compatible Expo Go version.

The Expo SDK, React, and React Native versions must remain aligned. Run `npx expo-doctor` after dependency changes.

## Backend setup

Deploy this repository to Vercel, then set these server-side environment variables:
- `OPENAI_API_KEY`: secret provider key. Add this only in Vercel, never in Expo or a client-side environment variable.
- `OPENAI_MODEL`: optional; defaults to `gpt-4o-mini`.

The mobile app reads `EXPO_PUBLIC_API_URL` at build/start time. Point it to the deployed Vercel origin.

## Important production requirements

The generation endpoint is an initial integration, not yet ready for public launch. Before enabling public traffic, add:
- Supabase authentication and server-side user verification.
- Persistent per-user and per-IP rate limits / usage quotas.
- Abuse monitoring, spend limits, and privacy/retention policy.
- Automated tests and a verified deployment.
- Secure account, history, subscription, and payment flows before monetization.

Never commit API keys, service-role keys, payment secrets, or real user messages to the repository.

## Planned next milestones

1. Connect and test the secure AI backend.
2. Add authentication and private saved history.
3. Add usage quotas and abuse protection.
4. Add screenshot OCR with explicit user consent.
5. Add billing only after usage tracking and security are in place.
6. Complete Android device testing and release preparation.
