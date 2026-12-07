const crypto = require("node:crypto");
const { json, makeState, verifyUser, rpc, gmailConfig } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed." });
  }
  try {
    const user = await verifyUser(req);
    if (!user) return json(res, 401, { error: "Please sign in before connecting Gmail." });
    const config = gmailConfig();
    const body = req.body || {};
    const returnTo = typeof body.returnTo === "string" ? body.returnTo : "";
    const nativeReturn = returnTo === "snapreplyai://gmail-connected";
    const webOrigin = process.env.GMAIL_APP_ORIGIN;
    let webReturn = false;
    if (!nativeReturn && webOrigin) {
      try { webReturn = new URL(returnTo).origin === new URL(webOrigin).origin && new URL(returnTo).protocol === "https:"; } catch {}
    }
    if (!nativeReturn && !webReturn) return json(res, 400, { error: "Invalid app return address." });

    const nonce = crypto.randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const nonceHash = crypto.createHash("sha256").update(nonce).digest("hex");
    await rpc("snapreply_gmail_create_state", {
      p_user_id: user.id, p_nonce_hash: nonceHash, p_expires_at: expiresAt
    });

    const state = makeState({
      uid: user.id, nonce, exp: Math.floor(Date.now() / 1000) + 600, returnTo
    });
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: "code",
      scope: "openid email https://www.googleapis.com/auth/gmail.compose",
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state
    });
    return json(res, 200, { authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString() });
  } catch (error) {
    console.error("Gmail connect setup failed:", error.message);
    return json(res, 503, { error: error.message || "Gmail connection is unavailable." });
  }
};
