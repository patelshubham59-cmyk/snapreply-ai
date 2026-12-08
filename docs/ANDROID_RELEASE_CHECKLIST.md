# SnapReply AI — Android Release Checklist

## Current technical baseline
- Expo SDK 58 / React Native 0.88.1.
- Android application ID: `com.shubham.snapreplyai`.
- EAS build profiles exist for development, preview APK, and production.
- CI validates API tests, Expo dependencies, Android native project generation, and web export.
- Current app features: reply, explain, summarize, translate, Supabase authentication, 20-request daily quota, Android text share intent, and optional Gmail draft creation.

## Must complete before production release

### App identity and assets
- [ ] Confirm final app name and package ID.
- [ ] Add a production-quality 512×512 Play Store icon and adaptive Android icon assets.
- [ ] Prepare phone screenshots from the final production build.
- [ ] Confirm app version and release notes.

### Device testing
- [ ] Build an EAS preview APK.
- [ ] Install on a physical Android device.
- [ ] Test sign-up, email confirmation (if enabled), sign-in, sign-out, and session refresh.
- [ ] Test all four AI modes and all supported tones.
- [ ] Test empty input, maximum-length input, network loss, provider errors, and daily quota exhaustion.
- [ ] Test Android share-to-app from at least two apps and outgoing share.
- [ ] Test Gmail connect, reconnect, draft creation, and disconnect/revocation.
- [ ] Confirm no email is sent automatically.
- [ ] Test app restart and session persistence.

### Privacy, security and compliance
- [ ] Publish `PRIVACY_POLICY.md` at a stable public HTTPS URL and link it in the app and store listing.
- [ ] Verify account deletion request and fulfilment process.
- [ ] Enable Supabase leaked-password protection.
- [ ] Add and test per-IP abuse protection in addition to per-account quotas.
- [ ] Configure AI provider spend alerts and hard limits.
- [ ] Verify provider data retention and privacy terms; update the policy to match.
- [ ] Complete Google Play Data safety, content rating, target audience, and app access declarations accurately.
- [ ] Review Google OAuth verification requirements for Gmail compose scope before broad public distribution.
- [ ] Confirm the public support contact and operational ownership.

### Monetization (later release)
- [ ] Decide free limits and premium entitlements.
- [ ] Implement and test subscriptions or in-app purchases before advertising paid features.
- [ ] Implement AdMob only after privacy consent, ad disclosures, and policy compliance are ready.
- [ ] Never promise guaranteed AI accuracy or earnings.

### Release
- [ ] Confirm Google Play Console account ownership and identity verification.
- [ ] Build a signed production Android App Bundle (AAB) with EAS.
- [ ] Upload to internal testing and complete the required testing period for the account.
- [ ] Fix all review issues and submit for production review.

## Do not mark ready until
A signed production AAB has been built, a physical-device test report is complete, the public privacy policy and account-deletion process are live, and Play Console declarations match the shipped app.
