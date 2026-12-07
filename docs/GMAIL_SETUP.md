# Gmail draft integration setup

This integration creates Gmail drafts only. It does not send email and does not read inbox messages.

## 1. Enable Gmail API and create OAuth credentials

1. Open Google Cloud Console and create/select a project for SnapReply AI.
2. Enable **Gmail API**.
3. Configure the OAuth consent screen with the app name, support email, developer contact, and required privacy information.
4. While the app is in Testing, add your own Google account under Test users.
5. Create an OAuth Client ID with application type **Web application**.
6. Add this exact Authorized redirect URI:
   `https://YOUR-VERCEL-DOMAIN/api/gmail/callback`
7. Save the Client ID and Client Secret in a password manager. Never put them in GitHub or the mobile app.

The requested scopes are `openid`, `email`, and `https://www.googleapis.com/auth/gmail.compose`. This is a compose/draft permission; the app does not request the Gmail send or read scopes. `gmail.compose` is a restricted Gmail scope. Google verification is required before public distribution, and because this server stores refresh tokens and accesses Gmail on the user's behalf, Google may require a security assessment as part of verification. Check the current Google Workspace API User Data Policy before launch. In OAuth Testing mode, authorizations and refresh tokens can expire after seven days for scopes like this.

## 2. Add server-only Vercel environment variables

Set these for the Vercel project in Production and Preview (and Development if needed):

- `GMAIL_CLIENT_ID`: OAuth Client ID from Google Cloud.
- `GMAIL_CLIENT_SECRET`: OAuth Client Secret from Google Cloud.
- `GMAIL_REDIRECT_URI`: exact callback URI configured above.
- `GMAIL_STATE_SECRET`: a random secret of at least 32 characters.
- `GMAIL_TOKEN_ENCRYPTION_KEY`: base64-encoded random 32-byte key.
- `GMAIL_APP_ORIGIN`: exact HTTPS origin of the SnapReply web app, with no trailing path.

Generate two independent secrets on a trusted local machine:

```bash
openssl rand -hex 32
openssl rand -base64 32
```

Use the first output for `GMAIL_STATE_SECRET` and the second for `GMAIL_TOKEN_ENCRYPTION_KEY`. Do not paste either secret into ChatGPT, GitHub, or a source file.

The Google callback URL is server-side and does not need a client-side environment variable.

## 3. Apply the Supabase migration

Apply `supabase/migrations/20261207090000_snapreply_gmail_connections.sql` to the dedicated SnapReply Supabase project, after the existing SnapReply quota migrations.

The migration creates private tables for one-time OAuth state and encrypted refresh tokens. Public, anonymous, and authenticated roles are denied direct table/function access; only the server-side service role can call the narrowly scoped RPC functions.

## 4. Test with a controlled account

1. Deploy the branch to a Vercel Preview deployment after the migration and environment variables are configured.
2. Use a Google account listed as a consent-screen Test user.
3. Sign in to SnapReply AI and tap **Connect Gmail securely**.
4. Approve the requested compose permission.
5. Return to SnapReply AI, generate a short test reply, enter your own email address as the recipient, and save it as a draft.
6. Open Gmail manually and confirm the draft is present. SnapReply must not send it.

## 5. Important release notes

- OAuth Testing mode may issue refresh tokens that expire after a limited period; production verification may be needed for durable external access.
- Gmail compose is a sensitive permission. Complete Google's OAuth verification requirements before onboarding the public.
- Users can revoke access from their Google Account security settings. A future in-app disconnect control should also delete the stored encrypted token.
- Keep automatic sending disabled. This milestone only saves drafts for user review.
