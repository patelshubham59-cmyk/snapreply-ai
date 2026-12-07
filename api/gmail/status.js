const { json, verifyUser, rpc } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return json(res, 405, { error: "Method not allowed." });
  }
  try {
    const user = await verifyUser(req);
    if (!user) return json(res, 401, { error: "Please sign in again." });
    const rows = await rpc("snapreply_gmail_get_connection", { p_user_id: user.id });
    const connection = Array.isArray(rows) ? rows[0] : rows;
    return json(res, 200, { connected: Boolean(connection && connection.email), email: connection && connection.email || null });
  } catch (error) {
    console.error("Gmail status lookup failed:", error.message);
    return json(res, 503, { error: "Could not check Gmail connection." });
  }
};
