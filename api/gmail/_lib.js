const crypto = require("node:crypto");

function json(res, status, body) {
  return res.status(status).setHeader("Content-Type", "application/json").json(body);
}

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

function stateSecret() {
  const value = process.env.GMAIL_STATE_SECRET;
  if (!value || value.length < 32) throw new Error("GMAIL_STATE_SECRET must be at least 32 characters.");
  return value;
}

function makeState(payload) {
  const encoded = base64url(JSON.stringify(payload));
  const signature = crypto.createHmac("sha256", stateSecret()).update(encoded).digest("base64url");
  return encoded + "." + signature;
}

function readState(state) {
  if (typeof state !== "string" || state.length > 3000) throw new Error("Invalid OAuth state.");
  const parts = state.split(".");
  if (parts.length !== 2) throw new Error("Invalid OAuth state.");
  const expected = crypto.createHmac("sha256", stateSecret()).update(parts[0]).digest();
  const actual = Buffer.from(parts[1], "base64url");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error("Invalid OAuth state.");
  const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  if (!payload.uid || !payload.nonce || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) throw new Error("OAuth state expired.");
  return payload;
}

function encryptToken(value) {
  const raw = process.env.GMAIL_TOKEN_ENCRYPTION_KEY || "";
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("GMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(part => part.toString("base64url")).join(".");
}

function decryptToken(value) {
  const raw = process.env.GMAIL_TOKEN_ENCRYPTION_KEY || "";
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("GMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  const parts = String(value || "").split(".");
  if (parts.length !== 3) throw new Error("Stored Gmail token is invalid.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(parts[0], "base64url"));
  decipher.setAuthTag(Buffer.from(parts[1], "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(parts[2], "base64url")), decipher.final()]).toString("utf8");
}

async function verifyUser(req) {
  const match = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase authentication is not configured.");
  const response = await fetch(url.replace(/\/$/, "") + "/auth/v1/user", {
    headers: { apikey: key, Authorization: "Bearer " + match[1] }
  });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  return user && typeof user.id === "string" ? user : null;
}

async function rpc(name, body) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase server credentials are not configured.");
  const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Gmail storage RPC failed:", name, response.status, detail.slice(0, 300));
    throw new Error("Secure Gmail storage is unavailable.");
  }
  return response.json().catch(() => null);
}

function gmailConfig() {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI } = process.env;
  if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REDIRECT_URI) {
    throw new Error("Gmail OAuth is not configured. Add the Google OAuth client ID, secret, and redirect URI.");
  }
  return { clientId: GMAIL_CLIENT_ID, clientSecret: GMAIL_CLIENT_SECRET, redirectUri: GMAIL_REDIRECT_URI };
}

async function postGoogleToken(params) {
  const config = gmailConfig();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri }).toString()
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Google OAuth token exchange failed:", response.status, data.error);
    throw new Error("Google authorization could not be completed. Please try connecting Gmail again.");
  }
  return data;
}

module.exports = { json, base64url, makeState, readState, encryptToken, decryptToken, verifyUser, rpc, gmailConfig, postGoogleToken };
