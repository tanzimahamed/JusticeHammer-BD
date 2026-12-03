let csrfToken = '';
const csrfFailureMessage = 'CSRF validation failed. Reload the page and retry.';

async function getCsrfToken(forceRefresh = false) {
  if (csrfToken && !forceRefresh) return csrfToken;
  const response = await fetch('/api/auth/csrf', {
    credentials: 'same-origin',
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Unable to initialize request security.');
  const payload = await response.json();
  if (typeof payload.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(payload.csrfToken)) {
    throw new Error('Unable to initialize request security.');
  }
  csrfToken = payload.csrfToken;
  return csrfToken;
}

function canReplayBody(body) {
  if (body === undefined || body === null || typeof body === 'string') return true;
  if (typeof FormData !== 'undefined' && body instanceof FormData) return true;
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) return true;
  if (typeof Blob !== 'undefined' && body instanceof Blob) return true;
  if (typeof ArrayBuffer !== 'undefined' &&
      (body instanceof ArrayBuffer || ArrayBuffer.isView(body))) return true;
  return false;
}

async function readResponse(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  return contentType.includes('application/json')
    ? response.json()
    : response.text();
}

function createRequestError(payload, status) {
  const message = typeof payload === 'object' && payload?.error
    ? payload.error
    : 'The request could not be completed.';
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});
  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const send = async (token) => {
    const requestHeaders = new Headers(headers);
    if (mutating) requestHeaders.set('X-CSRF-Token', token);
    return fetch(path, {
      ...options,
      method,
      headers: requestHeaders,
      credentials: 'same-origin'
    });
  };
  let response = mutating
    ? await send(await getCsrfToken(true))
    : await send('');
  let payload = await readResponse(response);

  if (mutating && response.status === 403 &&
      payload?.error === csrfFailureMessage && canReplayBody(options.body)) {
    resetCsrfToken();
    response = await send(await getCsrfToken(true));
    payload = await readResponse(response);
  }

  if (!response.ok) {
    throw createRequestError(payload, response.status);
  }
  return payload;
}

export function resetCsrfToken() {
  csrfToken = '';
}

export function setCsrfToken(token) {
  csrfToken = token || '';
}
