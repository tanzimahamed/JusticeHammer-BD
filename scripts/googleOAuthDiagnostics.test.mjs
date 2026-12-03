import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSafeOAuthErrorCode,
  isValidGoogleOAuthState
} from '../src/server/googleOAuthDiagnostics.mjs';

test('OAuth state comparison accepts exact matches only', () => {
  assert.equal(isValidGoogleOAuthState('state-value', 'state-value'), true);
  assert.equal(isValidGoogleOAuthState('state-value', 'other-value'), false);
  assert.equal(isValidGoogleOAuthState('state-value', 'state'), false);
  assert.equal(isValidGoogleOAuthState('', ''), false);
});

test('OAuth diagnostics retain known safe codes and HTTP status only', () => {
  assert.equal(getSafeOAuthErrorCode({ code: 'ER_DUP_ENTRY' }), 'ER_DUP_ENTRY');
  assert.equal(getSafeOAuthErrorCode({ code: 'ERR_TLS_CERT_ALTNAME_INVALID' }), 'ERR_TLS_CERT_ALTNAME_INVALID');
  assert.equal(getSafeOAuthErrorCode({ status: 502 }), 'HTTP_502');
  assert.equal(
    getSafeOAuthErrorCode({ cause: { code: 'ECONNRESET', message: 'do not log this' } }),
    'ECONNRESET'
  );
});

test('OAuth diagnostics never return arbitrary error text or unknown codes', () => {
  assert.equal(getSafeOAuthErrorCode(new Error('private data')), 'UNCLASSIFIED');
  assert.equal(getSafeOAuthErrorCode({ code: 'oauth-secret-value' }), 'UNCLASSIFIED');
});
