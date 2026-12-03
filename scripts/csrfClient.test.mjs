import assert from 'node:assert/strict';
import test from 'node:test';
import { apiRequest, resetCsrfToken } from '../src/api/client.js';

const csrfPath = '/api/auth/csrf';
const csrfError = 'CSRF validation failed. Reload the page and retry.';

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

test('each mutating request fetches a fresh no-store CSRF token', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const tokens = ['A'.repeat(43), 'B'.repeat(43)];
  globalThis.fetch = async (path, options) => {
    if (path === csrfPath) {
      assert.equal(options.credentials, 'same-origin');
      assert.equal(options.cache, 'no-store');
      return jsonResponse({ csrfToken: tokens.shift() });
    }
    requests.push({ path, options });
    return jsonResponse({ ok: true });
  };

  try {
    resetCsrfToken();
    await apiRequest('/api/auth/register', { method: 'POST', body: '{}' });
    await apiRequest('/api/auth/password-reset', { method: 'POST', body: '{}' });
    assert.deepEqual(
      requests.map(({ options }) => options.headers.get('X-CSRF-Token')),
      ['A'.repeat(43), 'B'.repeat(43)]
    );
    assert.equal(requests.every(({ options }) => options.credentials === 'same-origin'), true);
  } finally {
    globalThis.fetch = originalFetch;
    resetCsrfToken();
  }
});

test('a stale CSRF rejection refreshes the token and retries once', async () => {
  const originalFetch = globalThis.fetch;
  let tokenRequestCount = 0;
  const postRequests = [];
  globalThis.fetch = async (path, options) => {
    if (path === csrfPath) {
      tokenRequestCount += 1;
      return jsonResponse({ csrfToken: tokenRequestCount === 1 ? 'A'.repeat(43) : 'B'.repeat(43) });
    }
    postRequests.push(options);
    return postRequests.length === 1
      ? jsonResponse({ error: csrfError }, 403)
      : jsonResponse({ ok: true });
  };

  try {
    resetCsrfToken();
    const result = await apiRequest('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({ token: 'opaque-reset-token' })
    });
    assert.deepEqual(result, { ok: true });
    assert.equal(tokenRequestCount, 2);
    assert.deepEqual(
      postRequests.map((options) => options.headers.get('X-CSRF-Token')),
      ['A'.repeat(43), 'B'.repeat(43)]
    );
  } finally {
    globalThis.fetch = originalFetch;
    resetCsrfToken();
  }
});

test('non-CSRF forbidden responses are not retried', async () => {
  const originalFetch = globalThis.fetch;
  let csrfRequests = 0;
  let postRequests = 0;
  globalThis.fetch = async (path) => {
    if (path === csrfPath) {
      csrfRequests += 1;
      return jsonResponse({ csrfToken: 'C'.repeat(43) });
    }
    postRequests += 1;
    return jsonResponse({ error: 'Please sign in to continue.' }, 403);
  };

  try {
    resetCsrfToken();
    await assert.rejects(
      apiRequest('/api/auth/logout', { method: 'POST' }),
      (error) => error.status === 403 && error.message === 'Please sign in to continue.'
    );
    assert.equal(csrfRequests, 1);
    assert.equal(postRequests, 1);
  } finally {
    globalThis.fetch = originalFetch;
    resetCsrfToken();
  }
});
