const test = require("node:test");
const assert = require("node:assert/strict");

process.env.GMAIL_STATE_SECRET = "test-state-secret-with-at-least-thirty-two-characters";
process.env.GMAIL_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

const { makeState, readState, encryptToken, decryptToken } = require("../api/gmail/_lib");

test("Gmail OAuth state round-trips and includes a user-bound nonce", () => {
  const payload = { uid: "00000000-0000-4000-8000-000000000001", nonce: "random-once", exp: Math.floor(Date.now() / 1000) + 300, returnTo: "snapreplyai://gmail-connected" };
  assert.deepEqual(readState(makeState(payload)), payload);
});

test("Gmail OAuth state rejects tampering", () => {
  const state = makeState({ uid: "user-1", nonce: "n", exp: Math.floor(Date.now() / 1000) + 300 });
  const tampered = (state[0] === "a" ? "b" : "a") + state.slice(1);
  assert.throws(() => readState(tampered), /Invalid OAuth state/);
});

test("Gmail OAuth state rejects expired payloads", () => {
  const state = makeState({ uid: "user-1", nonce: "n", exp: Math.floor(Date.now() / 1000) - 1 });
  assert.throws(() => readState(state), /expired/);
});

test("Gmail refresh tokens are encrypted and decrypt only with the right key", () => {
  const token = "google-refresh-token-private";
  const encrypted = encryptToken(token);
  assert.notEqual(encrypted, token);
  assert.equal(decryptToken(encrypted), token);
  process.env.GMAIL_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64");
  assert.throws(() => decryptToken(encrypted));
});
