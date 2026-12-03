import { timingSafeEqual } from 'node:crypto';

const SAFE_ERROR_CODES = new Set([
  'ABORT_ERR',
  'ACCOUNT_METHOD_CONFLICT',
  'ACCOUNT_NOT_FOUND',
  'CERT_HAS_EXPIRED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_CON_COUNT_ERROR',
  'ER_DUP_ENTRY',
  'ER_NO_REFERENCED_ROW_2',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ETIMEDOUT',
  'GOOGLE_ACCESS_TOKEN_MISSING',
  'GOOGLE_AUTHORIZATION_ERROR',
  'GOOGLE_PROFILE_INVALID',
  'GOOGLE_PROFILE_UNVERIFIED',
  'GOOGLE_USER_CANCELLED',
  'OWNER_ONLY_ADMIN',
  'PROTOCOL_CONNECTION_LOST',
  'STATE_COOKIE_MISSING',
  'STATE_MISMATCH',
  'STATE_MISSING',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_SOCKET'
]);

export function isValidGoogleOAuthState(state, cookie) {
  if (!state || !cookie || state.length !== cookie.length) return false;
  const stateBytes = Buffer.from(state);
  const cookieBytes = Buffer.from(cookie);
  return stateBytes.length === cookieBytes.length && timingSafeEqual(stateBytes, cookieBytes);
}

export function getSafeOAuthErrorCode(error) {
  let current = error;
  for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth++) {
    const candidate = current.code;
    if (typeof candidate === 'string') {
      const code = candidate.toUpperCase();
      if (SAFE_ERROR_CODES.has(code) || /^GOOGLE_(?:TOKEN|PROFILE)_HTTP_[1-5]\d{2}$/.test(code)) {
        return code;
      }
    }

    const status = current.status ?? current.statusCode;
    if (Number.isInteger(status) && status >= 400 && status <= 599) {
      return `HTTP_${status}`;
    }
    current = current.cause;
  }
  return 'UNCLASSIFIED';
}
