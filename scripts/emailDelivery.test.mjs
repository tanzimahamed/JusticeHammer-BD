import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGmailApiSender,
  createGmailRawMessage,
  deliverEmail,
  getEmailProvider,
  getSafeEmailErrorCode,
  isEmailDeliveryConfigured
} from '../src/server/emailDelivery.mjs';  

const message = {
  to: 'recipient@example.test',
  subject: 'Test message',
  text: 'Test body',
  html: '<p>Test body</p>'
};
const gmailEnv = {
  EMAIL_PROVIDER: 'gmail_api',
  GMAIL_CLIENT_ID: 'mail-client-id',
  GMAIL_CLIENT_SECRET: 'mail-client-secret',
  GMAIL_REFRESH_TOKEN: 'mail-refresh-token',
  GMAIL_SENDER_EMAIL: 'sender@gmail.test',
  GMAIL_SENDER_NAME: 'JusticeHammer Mail'
};

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

test('SMTP remains the default provider and accepts existing local SMTP settings', () => {
  const env = {
    SMTP_HOST: 'smtp.example.test',
    SMTP_PORT: '587',
    SMTP_FROM: 'JusticeHammer <no-reply@example.test>'
  };
  assert.equal(getEmailProvider(env), 'smtp');
  assert.equal(isEmailDeliveryConfigured(env), true);
});

test('Brevo requires API key and a verified sender identity configuration', () => {
  assert.equal(isEmailDeliveryConfigured({ EMAIL_PROVIDER: 'brevo' }), false);
  assert.equal(isEmailDeliveryConfigured({
    EMAIL_PROVIDER: 'brevo',
    BREVO_API_KEY: 'test-key',
    BREVO_SENDER_EMAIL: 'sender@example.test',
    BREVO_SENDER_NAME: 'JusticeHammer-BD'
  }), true);
});

test('Brevo sends the transactional payload over HTTPS with the API-key header', async () => {
  const env = {
    EMAIL_PROVIDER: 'brevo',
    BREVO_API_KEY: 'test-key',
    BREVO_SENDER_EMAIL: 'sender@example.test',
    BREVO_SENDER_NAME: 'JusticeHammer-BD'
  };
  let capturedUrl;
  let capturedOptions;
  await deliverEmail(message, env, {
    fetch: async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return { ok: true, status: 201 };
    }
  });
  assert.equal(capturedUrl, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(capturedOptions.method, 'POST');
  assert.equal(capturedOptions.headers['api-key'], 'test-key');
  assert.deepEqual(JSON.parse(capturedOptions.body), {
    sender: { email: 'sender@example.test', name: 'JusticeHammer-BD' },
    to: [{ email: 'recipient@example.test' }],
    subject: 'Test message',
    textContent: 'Test body',
    htmlContent: '<p>Test body</p>'
  });
});

test('SMTP delivery keeps the configured transport and message sender', async () => {
  const env = {
    EMAIL_PROVIDER: 'smtp',
    SMTP_HOST: 'smtp.example.test',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
    SMTP_USER: 'smtp-user',
    SMTP_PASSWORD: 'test-password',
    SMTP_FROM: 'JusticeHammer <no-reply@example.test>'
  };
  let transportOptions;
  let sentMessage;
  await deliverEmail(message, env, {
    createTransport: (options) => {
      transportOptions = options;
      return { sendMail: async (value) => { sentMessage = value; } };
    }
  });
  assert.equal(transportOptions.host, 'smtp.example.test');
  assert.deepEqual(transportOptions.auth, { user: 'smtp-user', pass: 'test-password' });
  assert.equal(sentMessage.from, env.SMTP_FROM);
});

test('Brevo failures expose only a sanitized status code', async () => {
  const env = {
    EMAIL_PROVIDER: 'brevo',
    BREVO_API_KEY: 'test-key',
    BREVO_SENDER_EMAIL: 'sender@example.test',
    BREVO_SENDER_NAME: 'JusticeHammer-BD'
  };
  await assert.rejects(
    deliverEmail(message, env, {
      fetch: async () => ({ ok: false, status: 401 })
    }),
    (error) => error.code === 'BREVO_HTTP_401' &&
      !error.message.includes(env.BREVO_API_KEY)
  );
  assert.equal(getSafeEmailErrorCode({ code: 'api-key-in-error-message' }), 'UNCLASSIFIED');
});

test('Gmail API configuration uses its own OAuth credentials', () => {
  assert.equal(getEmailProvider(gmailEnv), 'gmail_api');
  assert.equal(isEmailDeliveryConfigured(gmailEnv), true);
  assert.equal(isEmailDeliveryConfigured({
    EMAIL_PROVIDER: 'gmail_api',
    GMAIL_CLIENT_ID: 'client',
    GMAIL_CLIENT_SECRET: 'secret',
    GMAIL_REFRESH_TOKEN: 'refresh',
    GMAIL_SENDER_EMAIL: 'sender@gmail.test'
  }), false);
});

test('Gmail API refreshes access and sends a base64url multipart MIME message', async () => {
  const calls = [];
  const send = async (url, options) => {
    calls.push({ url, options });
    if (url === 'https://oauth2.googleapis.com/token') {
      return jsonResponse({ access_token: 'mock-access-token', expires_in: 3600 });
    }
    return jsonResponse({ id: 'mock-message-id' });
  };

  await deliverEmail(message, {
    ...gmailEnv,
    GOOGLE_CLIENT_ID: 'signin-client-id',
    GOOGLE_CLIENT_SECRET: 'signin-client-secret'
  }, { fetch: send });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://oauth2.googleapis.com/token');
  assert.equal(calls[0].options.method, 'POST');
  const tokenRequest = new URLSearchParams(calls[0].options.body);
  assert.equal(tokenRequest.get('grant_type'), 'refresh_token');
  assert.equal(tokenRequest.get('client_id'), gmailEnv.GMAIL_CLIENT_ID);
  assert.equal(tokenRequest.get('client_secret'), gmailEnv.GMAIL_CLIENT_SECRET);
  assert.equal(tokenRequest.get('refresh_token'), gmailEnv.GMAIL_REFRESH_TOKEN);

  assert.equal(
    calls[1].url,
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
  );
  assert.equal(calls[1].options.headers.Authorization, 'Bearer mock-access-token');
  const raw = JSON.parse(calls[1].options.body).raw;
  assert.match(raw, /^[A-Za-z0-9_-]+$/);
  const mime = Buffer.from(raw, 'base64url').toString('utf8');
  assert.match(mime, /Content-Type: multipart\/alternative; boundary=/);
  assert.match(mime, /Content-Type: text\/plain; charset=UTF-8/);
  assert.match(mime, /Content-Type: text\/html; charset=UTF-8/);
  assert.match(mime, /sender@gmail\.test/);
  assert.ok(mime.includes(Buffer.from(message.text).toString('base64')));
  assert.ok(mime.includes(Buffer.from(message.html).toString('base64')));
  assert.equal(mime.includes(gmailEnv.GMAIL_CLIENT_SECRET), false);
});

test('Gmail API access tokens are cached until expiry and then refreshed', async () => {
  let now = 1_000;
  let tokenRequests = 0;
  const sender = createGmailApiSender(async (url) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      tokenRequests += 1;
      return jsonResponse({ access_token: `access-${tokenRequests}`, expires_in: 120 });
    }
    return jsonResponse({ id: 'mock-message-id' });
  }, () => now);

  await sender(message, gmailEnv);
  await sender(message, gmailEnv);
  assert.equal(tokenRequests, 1);
  now += 100_000;
  await sender(message, gmailEnv);
  assert.equal(tokenRequests, 2);
});

test('Gmail API retries once after an expired access token', async () => {
  let tokenRequests = 0;
  let sendRequests = 0;
  const sender = createGmailApiSender(async (url) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      tokenRequests += 1;
      return jsonResponse({ access_token: `access-${tokenRequests}`, expires_in: 3600 });
    }
    sendRequests += 1;
    return sendRequests === 1
      ? jsonResponse({ error: { status: 'UNAUTHENTICATED' } }, 401)
      : jsonResponse({ id: 'mock-message-id' });
  });

  await sender(message, gmailEnv);
  assert.equal(tokenRequests, 2);
  assert.equal(sendRequests, 2);
});

test('Gmail API handles revoked refresh tokens without exposing credentials', async () => {
  const loggedErrors = [];
  const originalConsoleError = console.error;
  console.error = (...args) => loggedErrors.push(args.join(' '));
  try {
    await assert.rejects(
      deliverEmail(message, gmailEnv, {
        fetch: async () => jsonResponse({ error: 'invalid_grant' }, 400)
      }),
      (error) => error.code === 'GMAIL_REFRESH_TOKEN_REJECTED' &&
        !error.message.includes(gmailEnv.GMAIL_CLIENT_SECRET) &&
        !error.message.includes(gmailEnv.GMAIL_REFRESH_TOKEN)
    );
  } finally {
    console.error = originalConsoleError;
  }
  assert.equal(loggedErrors.join(' ').includes(gmailEnv.GMAIL_CLIENT_SECRET), false);
  assert.equal(loggedErrors.join(' ').includes(gmailEnv.GMAIL_REFRESH_TOKEN), false);
});

test('Gmail MIME rejects header injection', () => {
  assert.throws(
    () => createGmailRawMessage({ ...message, subject: 'hello\r\nBcc: other@example.test' },
      gmailEnv.GMAIL_SENDER_EMAIL, gmailEnv.GMAIL_SENDER_NAME),
    (error) => error.code === 'GMAIL_MIME_INVALID_HEADER'
  );
});
