const { test } = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/generate');

function mockResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    json(value) { this.body = value; return this; },
  };
}

function request(body, method = 'POST', authorization = 'Bearer test-user-token') {
  return { method, headers: authorization ? { authorization } : {}, body };
}

function setServerEnv() {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'test-publishable-key';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test-key';
  process.env.GROQ_API_KEY = 'test-groq-key';
  delete process.env.GROQ_MODEL;
}

test('rejects non-POST requests', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => { throw new Error('fetch should not run'); };
  const res = mockResponse();
  try {
    await handler(request({}, 'GET'), res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers.Allow, 'POST');
  } finally {
    global.fetch = originalFetch;
  }
});

test('requires a bearer token before calling external services', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => { throw new Error('fetch should not run'); };
  const res = mockResponse();
  try {
    await handler(request({}, 'POST', ''), res);
    assert.equal(res.statusCode, 401);
  } finally {
    global.fetch = originalFetch;
  }
});

test('returns a generated reply after authentication and quota approval', async () => {
  setServerEnv();
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'user-123' }) };
    }
    if (String(url).endsWith('/rest/v1/rpc/consume_snapreply_quota')) {
      return { ok: true, status: 200, json: async () => true };
    }
    if (String(url).includes('api.groq.com')) {
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Thanks for letting me know!' } }] }) };
    }
    throw new Error('Unexpected URL: ' + url);
  };
  const res = mockResponse();
  try {
    await handler(request({ mode: 'reply', tone: 'Friendly', message: 'I will be late.' }), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.result, 'Thanks for letting me know!');
    assert.equal(calls.length, 3);
    assert.equal(calls[2].options.headers.Authorization, 'Bearer test-groq-key');
    assert.equal(calls[1].options.headers.apikey, 'sb_secret_test-key');
    assert.equal(calls[1].options.headers.Authorization, undefined);
    assert.equal(JSON.parse(calls[1].options.body).p_user_id, 'user-123');
  } finally {
    global.fetch = originalFetch;
  }
});

test('stops generation when the daily quota is exhausted', async () => {
  setServerEnv();
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'user-123' }) };
    }
    if (String(url).endsWith('/rest/v1/rpc/consume_snapreply_quota')) {
      return { ok: true, status: 200, json: async () => false };
    }
    throw new Error('AI provider must not be called after quota rejection');
  };
  const res = mockResponse();
  try {
    await handler(request({ mode: 'reply', message: 'Hello' }), res);
    assert.equal(res.statusCode, 429);
    assert.equal(calls.length, 2);
  } finally {
    global.fetch = originalFetch;
  }
});

test('keeps bearer auth for legacy Supabase service-role JWT keys', async () => {
  setServerEnv();
  const legacyKey = 'eyJheader.eyJpayload.signature';
  process.env.SUPABASE_SECRET_KEY = legacyKey;
  const originalFetch = global.fetch;
  let quotaHeaders;
  global.fetch = async (url, options = {}) => {
    if (String(url).endsWith('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'user-123' }) };
    }
    if (String(url).endsWith('/rest/v1/rpc/consume_snapreply_quota')) {
      quotaHeaders = options.headers;
      return { ok: true, status: 200, json: async () => true };
    }
    if (String(url).includes('api.groq.com')) {
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Done.' } }] }) };
    }
    throw new Error('Unexpected URL: ' + url);
  };
  const res = mockResponse();
  try {
    await handler(request({ mode: 'reply', message: 'Hello' }), res);
    assert.equal(res.statusCode, 200);
    assert.equal(quotaHeaders.Authorization, 'Bearer ' + legacyKey);
  } finally {
    global.fetch = originalFetch;
  }
});
