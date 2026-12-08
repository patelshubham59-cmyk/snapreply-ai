const { json, verifyUser, rpc, decryptToken, postGoogleToken } = require("./_lib");

function encodeMessage({ to, subject, body }) {
  const headers = [];
  if (to) headers.push("To: " + to.replace(/[\r\n]/g, ""));
  headers.push("Subject: " + subject.replace(/[\r\n]/g, ""));
  headers.push("MIME-Version: 1.0");
  headers.push('Content-Type: text/plain; charset="UTF-8"');
  headers.push("Content-Transfer-Encoding: 8bit");
  const raw = headers.join("\r\n") + "\r\n\r\n" + body.replace(/\r?\n/g, "\r\n");
  return Buffer.from(raw, "utf8").toString("base64url");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed." });
  }
  try {
    const user = await verifyUser(req);
    if (!user) return json(res, 401, { error: "Please sign in again." });
    const { to = "", subject = "", body = "" } = req.body || {};
    if (typeof to !== "string" || typeof subject !== "string" || typeof body !== "string") return json(res, 400, { error: "Invalid draft details." });
    if (to.length > 254 || subject.trim().length < 1 || subject.length > 200 || body.trim().length < 1 || body.length > 12000) return json(res, 400, { error: "Add a subject and message. Keep the subject under 200 characters and message under 12,000 characters." });
    if (to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) return json(res, 400, { error: "Enter a valid recipient email address, or leave it blank." });

    const rows = await rpc("snapreply_gmail_get_connection", { p_user_id: user.id });
    const connection = Array.isArray(rows) ? rows[0] : rows;
    if (!connection || !connection.encrypted_refresh_token) return json(res, 409, { error: "Connect Gmail before creating a draft." });
    const refreshToken = decryptToken(connection.encrypted_refresh_token);
    const tokens = await postGoogleToken({ refresh_token: refreshToken, grant_type: "refresh_token" });
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/drafts", {
      method: "POST",
      headers: { Authorization: "Bearer " + tokens.access_token, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { raw: encodeMessage({ to: to.trim(), subject: subject.trim(), body }) } })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Gmail draft creation failed:", response.status, data.error && data.error.status, data.error && data.error.message, Array.isArray(data.error && data.error.errors) ? data.error.errors.map(item => item.reason).join(",") : "");
      return json(res, 502, { error: "Gmail could not create the draft. Please reconnect Gmail and try again." });
    }
    return json(res, 201, { created: true, draftId: data.id });
  } catch (error) {
    console.error("Gmail draft request failed:", error.message);
    return json(res, 503, { error: "Gmail draft service is temporarily unavailable." });
  }
};
