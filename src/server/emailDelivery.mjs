import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';

const BREVO_EMAIL_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GMAIL_SEND_ENDPOINT = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const SAFE_EMAIL_ERROR_CODES = new Set([
  'ABORT_ERR',
  'APP_URL_INVALID',
  'APP_URL_MUST_USE_HTTPS',
  'APP_URL_NOT_CONFIGURED',
  'EAUTH',
  'ECONNECTION',
  'ECONNREFUSED',
  'ECONNRESET',
  'EAI_AGAIN',
  'EENVELOPE',
  'EHOSTUNREACH',
  'EMAIL_PROVIDER_INVALID',
  'EMAIL_PROVIDER_NOT_CONFIGURED',
  'ENOTFOUND',
  'ESOCKET',
  'ETIMEDOUT',
  'ESMTP',
  'GMAIL_ACCESS_TOKEN_INVALID',
  'GMAIL_ACCESS_TOKEN_MISSING',
  'GMAIL_MIME_INVALID_HEADER',
  'GMAIL_REFRESH_TOKEN_REJECTED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
]);

function isEmailAddress(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isMimeMailbox(value) {
  return typeof value === 'string' &&
    /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(value.trim());
}

export function getEmailProvider(env = process.env) {
  const provider = (env.EMAIL_PROVIDER || 'smtp').trim().toLowerCase();
  if (provider === 'smtp' || provider === 'brevo' || provider === 'gmail_api') return provider;
  throw Object.assign(new Error('Unsupported email provider.'), { code: 'EMAIL_PROVIDER_INVALID' });
}

export function isEmailDeliveryConfigured(env = process.env) {
  try {
    const provider = getEmailProvider(env);
    if (provider === 'brevo') {
      return Boolean(
        env.BREVO_API_KEY?.trim() &&
        isEmailAddress(env.BREVO_SENDER_EMAIL) &&
        env.BREVO_SENDER_NAME?.trim()
      );
    }
    if (provider === 'gmail_api') {
      return Boolean(
        env.GMAIL_CLIENT_ID?.trim() &&
        env.GMAIL_CLIENT_SECRET?.trim() &&
        env.GMAIL_REFRESH_TOKEN?.trim() &&
        isMimeMailbox(env.GMAIL_SENDER_EMAIL) &&
        env.GMAIL_SENDER_NAME?.trim() &&
        !/[\r\n]/.test(env.GMAIL_SENDER_NAME)
      );
    }

    const port = Number(env.SMTP_PORT || 587);
    return Boolean(
      env.SMTP_HOST?.trim() &&
      env.SMTP_FROM?.trim() &&
      Number.isInteger(port) &&
      port > 0 &&
      port <= 65535
    );
  } catch {
    return false;
  }
}

export function getSafeEmailErrorCode(error) {
  let current = error;
  for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth++) {
    const candidate = current.code;
    if (typeof candidate === 'string') {
      const code = candidate.toUpperCase();
      if (SAFE_EMAIL_ERROR_CODES.has(code) ||
          /^(?:BREVO|GMAIL)_(?:(?:TOKEN|API)_)?HTTP_[1-5]\d{2}$/.test(code)) {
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

function createConfigurationError(code) {
  return Object.assign(
    new Error('Email delivery is not configured. Please contact the service administrator.'),
    { code, status: 503 }
  );
}

function encodeHeaderWord(value) {
  const words = [];
  let chunk = '';
  for (const character of value) {
    if (Buffer.byteLength(chunk + character, 'utf8') > 45 && chunk) {
      words.push(chunk);
      chunk = '';
    }
    chunk += character;
  }
  if (chunk) words.push(chunk);
  return words.map((word) => `=?UTF-8?B?${Buffer.from(word, 'utf8').toString('base64')}?=`).join('\r\n ');
}

function encodeMimeBody(value) {
  const base64 = Buffer.from(value, 'utf8').toString('base64');
  return base64.match(/.{1,76}/g)?.join('\r\n') || '';
}

export function createGmailRawMessage(message, senderEmail, senderName) {
  if (!isMimeMailbox(message.to) || !isMimeMailbox(senderEmail) ||
      typeof message.subject !== 'string' || /[\r\n]/.test(message.subject) ||
      typeof message.text !== 'string' || typeof message.html !== 'string' ||
      typeof senderName !== 'string' || !senderName.trim() || /[\r\n]/.test(senderName)) {
    throw Object.assign(new Error('Email headers are invalid.'), { code: 'GMAIL_MIME_INVALID_HEADER' });
  }

  const boundary = `justicehammer_${randomBytes(18).toString('hex')}`;
  const mime = [
    `From: ${encodeHeaderWord(senderName.trim())} <${senderEmail.trim()}>`,
    `To: <${message.to.trim()}>`,
    `Subject: ${encodeHeaderWord(message.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encodeMimeBody(message.text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encodeMimeBody(message.html),
    `--${boundary}--`,
    ''
  ].join('\r\n');
  return Buffer.from(mime, 'utf8').toString('base64url');
}

export function createGmailApiSender(fetchImpl = fetch, now = Date.now) {
  let cachedCredentialFingerprint = '';
  let cachedAccessToken = '';
  let accessTokenExpiresAt = 0;

  async function getAccessToken(env, forceRefresh = false) {
    const clientId = env.GMAIL_CLIENT_ID.trim();
    const clientSecret = env.GMAIL_CLIENT_SECRET.trim();
    const refreshToken = env.GMAIL_REFRESH_TOKEN.trim();
    const credentialFingerprint = createHash('sha256')
      .update(clientId)
      .update('\0')
      .update(clientSecret)
      .update('\0')
      .update(refreshToken)
      .digest('hex');
    if (forceRefresh) {
      cachedAccessToken = '';
      accessTokenExpiresAt = 0;
    }
    if (cachedCredentialFingerprint !== credentialFingerprint) {
      cachedCredentialFingerprint = credentialFingerprint;
      cachedAccessToken = '';
      accessTokenExpiresAt = 0;
    }
    if (cachedAccessToken && accessTokenExpiresAt > now() + 30_000) {
      return cachedAccessToken;
    }

    const response = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      }),
      signal: AbortSignal.timeout(10_000)
    });
    if (!response.ok) {
      let refreshRejected = false;
      if (response.status === 400 || response.status === 401) {
        try {
          const errorBody = await response.json();
          refreshRejected = errorBody?.error === 'invalid_grant';
        } catch {
          refreshRejected = false;
        }
      }
      const code = refreshRejected
        ? 'GMAIL_REFRESH_TOKEN_REJECTED'
        : `GMAIL_TOKEN_HTTP_${response.status}`;
      throw Object.assign(new Error(), { status: 502, code });
    }

    const tokenResult = await response.json();
    const accessToken = tokenResult?.access_token;
    const expiresIn = Number(tokenResult?.expires_in);
    if (typeof accessToken !== 'string' || !accessToken) {
      throw Object.assign(new Error(), { status: 502, code: 'GMAIL_ACCESS_TOKEN_MISSING' });
    }
    if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw Object.assign(new Error(), { status: 502, code: 'GMAIL_ACCESS_TOKEN_INVALID' });
    }
    cachedAccessToken = accessToken;
    accessTokenExpiresAt = now() + expiresIn * 1000;
    return cachedAccessToken;
  }

  async function sendMessage(message, env, accessToken) {
    return fetchImpl(GMAIL_SEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        raw: createGmailRawMessage(message, env.GMAIL_SENDER_EMAIL, env.GMAIL_SENDER_NAME)
      }),
      signal: AbortSignal.timeout(10_000)
    });
  }

  return async function sendGmailEmail(message, env) {
    let accessToken = await getAccessToken(env);
    let response = await sendMessage(message, env, accessToken);
    if (response.status === 401) {
      accessToken = await getAccessToken(env, true);
      response = await sendMessage(message, env, accessToken);
    }
    if (!response.ok) {
      throw Object.assign(new Error(), {
        status: 502,
        code: `GMAIL_API_HTTP_${response.status}`
      });
    }
  };
}

const gmailApiSender = createGmailApiSender();

export async function deliverEmail(message, env = process.env, dependencies = {}) {
  let provider;
  try {
    provider = getEmailProvider(env);
  } catch (error) {
    const code = getSafeEmailErrorCode(error);
    console.error(`[email-delivery] provider=configuration result=failed code=${code}`);
    throw createConfigurationError(code);
  }

  if (!isEmailDeliveryConfigured(env)) {
    const error = createConfigurationError('EMAIL_PROVIDER_NOT_CONFIGURED');
    console.error(`[email-delivery] provider=${provider} result=failed code=${error.code}`);
    throw error;
  }

  try {
    if (provider === 'brevo') {
      const sendFetch = dependencies.fetch || fetch;
      const response = await sendFetch(BREVO_EMAIL_ENDPOINT, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': env.BREVO_API_KEY.trim(),
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          sender: {
            email: env.BREVO_SENDER_EMAIL.trim(),
            name: env.BREVO_SENDER_NAME.trim()
          },
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
          htmlContent: message.html
        }),
        signal: AbortSignal.timeout(10_000)
      });
      if (!response.ok) {
        throw Object.assign(new Error(), {
          status: 502,
          code: `BREVO_HTTP_${response.status}`
        });
      }
    } else if (provider === 'gmail_api') {
      const sendGmailEmail = dependencies.gmailSender ||
        (dependencies.fetch ? createGmailApiSender(dependencies.fetch) : gmailApiSender);
      await sendGmailEmail(message, env);
    } else {
      const createTransport = dependencies.createTransport || nodemailer.createTransport;
      const transport = createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT || 587),
        secure: env.SMTP_SECURE === 'true',
        auth: env.SMTP_USER ? {
          user: env.SMTP_USER,
          pass: env.SMTP_PASSWORD || ''
        } : undefined
      });
      await transport.sendMail({ ...message, from: env.SMTP_FROM });
    }
    console.info(`[email-delivery] provider=${provider} result=sent`);
  } catch (error) {
    const code = getSafeEmailErrorCode(error);
    console.error(`[email-delivery] provider=${provider} result=failed code=${code}`);
    throw Object.assign(new Error('Email delivery failed. Please try again later.'), {
      code,
      status: 502
    });
  }
}
