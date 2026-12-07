const crypto = require("node:crypto");
const { readState, rpc, postGoogleToken, encryptToken, gmailConfig } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed.");
  }
  let returnTo = "snapreplyai://gmail-connected";
  try {
    if (req.query.error) throw new Error("Gmail permission was not granted. You can try connecting again.");
    const state = readState(req.query.state);
    returnTo = state.returnTo || returnTo;
    const config = gmailConfig();
    const nonceHash = crypto.createHash("sha256").update(state.nonce).digest("hex");
    const userId = await rpc("snapreply_gmail_consume_state", { p_nonce_hash: nonceHash });
    if (userId !== state.uid) throw new Error("This Gmail connection request has expired. Please try again.");

    const tokens = await postGoogleToken({ code: String(req.query.code || ""), grant_type: "authorization_code" });
    if (!tokens.refresh_token) {
      throw new Error("Google did not return a refresh token. Please disconnect SnapReply AI in your Google Account settings, then connect again.");
    }
    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token }
    });
    if (!profileResponse.ok) throw new Error("Could not verify the connected Google account.");
    const profile = await profileResponse.json();
    if (!profile || typeof profile.email !== "string" || !profile.email_verified) {
      throw new Error("Google did not provide a verified email address.");
    }
    await rpc("snapreply_gmail_save_connection", {
      p_user_id: state.uid,
      p_email: profile.email.toLowerCase(),
      p_encrypted_refresh_token: encryptToken(tokens.refresh_token)
    });
    const separator = returnTo.includes("?") ? "&" : "?";
    return res.redirect(302, returnTo + separator + "status=connected");
  } catch (error) {
    console.error("Gmail OAuth callback failed:", error.message);
    const safeMessage = encodeURIComponent(error.message || "Gmail connection failed.");
    const separator = returnTo.includes("?") ? "&" : "?";
    return res.redirect(302, returnTo + separator + "status=error&message=" + safeMessage);
  }
};
