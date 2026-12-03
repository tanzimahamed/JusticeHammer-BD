import { randomBytes, randomUUID, createHash, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { mysqlPool } from './mysqlPool.js';
import {
  deliverEmail,
  getSafeEmailErrorCode,
  isEmailDeliveryConfigured
} from './emailDelivery.mjs';
import {
  getSafeOAuthErrorCode,
  isValidGoogleOAuthState
} from './googleOAuthDiagnostics.mjs';

const SESSION_COOKIE = 'jh_session';
const CSRF_COOKIE = 'jh_csrf';
const SESSION_DAYS = 30;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const VALID_ROLES = ['Litigant', 'Lawyer', 'Official', 'Admin'] as const;
const VALID_STATUSES = [
  'Filed', 'Assigned', 'Under Review', 'In Progress',
  'Hearing Scheduled', 'Solved', 'Closed'
] as const;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

interface UserRow extends RowDataPacket {
  firebase_uid: string;
  name: string;
  email: string;
  role: typeof VALID_ROLES[number];
  district_code: string;
  district: string;
  verified: number;
  phone: string | null;
  email_verified: number;
  bar_council_id: string | null;
  specialization: string | null;
  designation: string | null;
  rating_sum: number;
  rating_count: number;
  is_owner?: number;
}

interface AuthedRequest extends Request {
  currentUser?: UserRow;
}

interface UploadFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cookieValue(req: Request, name: string): string | undefined {
  return req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

function setCookie(res: Response, name: string, value: string, options: {
  httpOnly: boolean; maxAge?: number; sameSite?: 'Strict' | 'Lax';
}): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const age = options.maxAge ? `; Max-Age=${Math.floor(options.maxAge / 1000)}` : '';
  res.append('Set-Cookie',
    `${name}=${encodeURIComponent(value)}; Path=/; SameSite=${options.sameSite || 'Strict'}${age}${secure}${options.httpOnly ? '; HttpOnly' : ''}`);
}

function clearCookie(
  res: Response,
  name: string,
  httpOnly: boolean,
  sameSite: 'Strict' | 'Lax' = 'Strict'
): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append('Set-Cookie',
    `${name}=; Path=/; SameSite=${sameSite}; Max-Age=0${secure}${httpOnly ? '; HttpOnly' : ''}`);
}

function logGoogleOAuthStage(
  requestId: string,
  stage: string,
  result: string,
  error?: unknown
): void {
  const code = error === undefined ? '' : ` code=${getSafeOAuthErrorCode(error)}`;
  console.info(`[google-oauth] request=${requestId} stage=${stage} result=${result}${code}`);
}

function sendGoogleOAuthError(res: Response, status: number, requestId: string): void {
  res.status(status)
    .set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    .type('html')
    .send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Google sign-in unavailable</title>
    <style>
      body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f4f6f8;color:#18212b}
      main{max-width:34rem;margin:12vh auto;padding:2rem;background:#fff;border-radius:1rem}
      a{display:inline-block;margin:1rem 1rem 0 0;color:#155eef}
      small{display:block;margin-top:1.5rem;color:#596579}
    </style>
  </head>
  <body>
    <main>
      <h1>Google sign-in couldn't be completed</h1>
      <p>Please try again. If you already have an account, use the sign-in method you registered with.</p>
      <a href="/api/auth/google/start">Try Google sign-in again</a>
      <a href="/">Return to JusticeHammer-BD</a>
      <small>Support reference: <code>${requestId}</code></small>
    </main>
  </body>
</html>`);
}

function rateLimit(
  limit: number,
  windowMs: number,
  keyForRequest: (req: Request) => string = (req) => `${req.ip}:${req.path}`,
  hideLimit: boolean = false
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyForRequest(req);
    const now = Date.now();
    let bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      rateBuckets.set(key, bucket);
    }
    if (rateBuckets.size > 5000) {
      for (const [bucketKey, value] of rateBuckets) {
        if (value.resetAt <= now) rateBuckets.delete(bucketKey);
      }
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      if (hideLimit) {
        res.status(202).json({ ok: true });
        return;
      }
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      res.status(429).json({ error: 'Too many requests. Please try again later.' });
      return;
    }
    next();
  };
}

export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const cookie = cookieValue(req, CSRF_COOKIE);
  const header = req.get('x-csrf-token');
  if (!cookie || !header || cookie.length !== header.length ||
    !timingSafeEqual(Buffer.from(cookie), Buffer.from(header))) {
    res.status(403).json({ error: 'CSRF validation failed. Reload the page and retry.' });
    return;
  }
  next();
}

async function findUser(uid: string): Promise<UserRow | undefined> {
  const [rows] = await mysqlPool.execute<UserRow[]>(
    `SELECT u.*, d.name AS district, ua.email_verified,
            (SELECT COUNT(*) FROM admin_grants ag WHERE ag.user_uid=u.firebase_uid
              AND ag.granted_by_uid IS NULL) AS is_owner
       FROM users u JOIN districts d ON d.district_code=u.district_code
       JOIN user_auth ua ON ua.user_uid=u.firebase_uid WHERE u.firebase_uid=?`,
    [uid]
  );
  return rows[0];
}

function publicUser(user: UserRow) {
  return {
    id: user.firebase_uid,
    uid: user.firebase_uid,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    district: user.district,
    verified: Boolean(user.verified),
    barCouncilId: user.bar_council_id || '',
    specialization: user.specialization || '',
    designation: user.designation || '',
    ratingSum: Number(user.rating_sum),
    ratingCount: Number(user.rating_count)
  };
}

async function createSession(user: UserRow, res: Response): Promise<string> {
  const raw = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(raw).digest();
  const csrf = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await mysqlPool.execute(
    'INSERT INTO auth_sessions (session_hash,user_uid,session_data,expires_at) VALUES (?,?,?,?)',
    [hash, user.firebase_uid, JSON.stringify({ csrf }), expiresAt]
  );
  setCookie(res, SESSION_COOKIE, raw, { httpOnly: true, maxAge: SESSION_DAYS * 86400000 });
  setCookie(res, CSRF_COOKIE, csrf, { httpOnly: false, maxAge: SESSION_DAYS * 86400000 });
  return csrf;
}

export async function requireUser(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const raw = cookieValue(req, SESSION_COOKIE);
  if (!raw) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  try {
    const hash = createHash('sha256').update(decodeURIComponent(raw)).digest();
    const [sessions] = await mysqlPool.execute<RowDataPacket[]>(
      'SELECT user_uid FROM auth_sessions WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6)',
      [hash]
    );
    const uid = sessions[0]?.user_uid as string | undefined;
    if (!uid) {
      clearCookie(res, SESSION_COOKIE, true);
      res.status(401).json({ error: 'Your session expired. Please sign in again.' });
      return;
    }
    const user = await findUser(uid);
    if (!user || (!user.email_verified && Number(user.is_owner) !== 1)) {
      res.status(403).json({ error: 'Verify your email address before continuing.' });
      return;
    }
    if (user.role === 'Admin' && Number(user.is_owner) !== 1) {
      await mysqlPool.execute('DELETE FROM auth_sessions WHERE session_hash=?', [hash]);
      clearCookie(res, SESSION_COOKIE, true);
      res.status(403).json({ error: 'This administrator is not the authorized owner account.' });
      return;
    }
    req.currentUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireOwner(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.currentUser?.role !== 'Admin' || Number(req.currentUser.is_owner) !== 1) {
    res.status(403).json({ error: 'This action is restricted to the owner administrator.' });
    return;
  }
  next();
}

function requireCurrentUser(req: AuthedRequest): UserRow {
  if (!req.currentUser) throw new Error('Authentication middleware was not applied.');
  return req.currentUser;
}

function validateFile(file: UploadFile): { type: 'PDF' | 'JPG' | 'PNG'; mime: string } {
  if (!file || file.size < 1 || file.size > MAX_FILE_BYTES || file.buffer.length !== file.size) {
    throw Object.assign(new Error('Evidence files must be between 1 byte and 5 MB.'), { status: 400 });
  }
  const signatures = [
    { type: 'PDF' as const, mime: 'application/pdf', valid: file.buffer.subarray(0, 5).toString() === '%PDF-' },
    { type: 'JPG' as const, mime: 'image/jpeg', valid: file.buffer[0] === 0xff && file.buffer[1] === 0xd8 && file.buffer[2] === 0xff },
    { type: 'PNG' as const, mime: 'image/png', valid: file.buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) }
  ];
  const detected = signatures.find((entry) => entry.valid);
  const extension = file.originalname.split('.').pop()?.toLowerCase();
  const extensionMatches = detected?.type === 'PDF' ? extension === 'pdf'
    : detected?.type === 'JPG' ? ['jpg', 'jpeg'].includes(extension || '')
      : extension === 'png';
  if (!detected || !extensionMatches ||
      detected.mime !== file.mimetype) {
    throw Object.assign(new Error('Evidence content must match a PDF, JPG, or PNG file.'), { status: 400 });
  }
  return { type: detected.type, mime: detected.mime };
}

async function caseAccess(caseId: string, user: UserRow): Promise<RowDataPacket | undefined> {
  const [rows] = await mysqlPool.execute<RowDataPacket[]>(
    `SELECT c.*, d.name AS district, d.district_code,
       EXISTS(SELECT 1 FROM case_assignments ca WHERE ca.case_id=c.case_id AND ca.assignee_uid=? AND ca.is_active=1) AS is_assigned
     FROM cases c JOIN districts d ON d.district_code=c.district_code WHERE c.case_id=?`,
    [user.firebase_uid, caseId]
  );
  const row = rows[0];
  if (!row) return undefined;
  const isOwner = user.role === 'Admin' && Number(user.is_owner) === 1;
  if (!isOwner && row.filer_uid !== user.firebase_uid &&
      row.assigned_lawyer_uid !== user.firebase_uid &&
      row.assigned_official_uid !== user.firebase_uid) return undefined;
  return row;
}

async function writeAudit(
  connection: { execute: typeof mysqlPool.execute },
  actor: string | null,
  action: string,
  type: string,
  target: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  await connection.execute(
    'INSERT INTO audit_logs (audit_id,actor_uid,action,target_type,target_id,details) VALUES (?,?,?,?,?,?)',
    [randomUUID(), actor, action, type, target, JSON.stringify(details)]
  );
}

async function issueToken(uid: string, purpose: 'email_verification' | 'password_reset'): Promise<string> {
  const raw = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(raw).digest();
  const expiry = purpose === 'email_verification'
    ? 'DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 DAY)'
    : 'DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR)';
  await transaction(async (connection) => {
    await connection.execute(
      `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
       WHERE user_uid=? AND purpose=? AND consumed_at IS NULL`,
      [uid, purpose]
    );
    await connection.execute(
      `INSERT INTO auth_tokens (token_hash,user_uid,purpose,expires_at,created_at)
       VALUES (?,?,?,${expiry},UTC_TIMESTAMP(6))`,
      [hash, uid, purpose]
    );
  });
  return raw;
}

function getAppUrl(): string {
  const configuredUrl = process.env.APP_URL?.trim();
  const appUrl = configuredUrl || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3100');
  if (!appUrl) {
    throw Object.assign(new Error('Email link URL is not configured.'), {
      code: 'APP_URL_NOT_CONFIGURED',
      status: 503
    });
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(appUrl);
  } catch {
    throw Object.assign(new Error('Email link URL is invalid.'), {
      code: 'APP_URL_INVALID',
      status: 503
    });
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw Object.assign(new Error('Email link URL must use HTTP or HTTPS.'), {
      code: 'APP_URL_INVALID',
      status: 503
    });
  }
  if (process.env.NODE_ENV === 'production' && parsedUrl.protocol !== 'https:') {
    throw Object.assign(new Error('Email link URL must use HTTPS in production.'), {
      code: 'APP_URL_MUST_USE_HTTPS',
      status: 503
    });
  }
  return parsedUrl.toString().replace(/\/+$/, '');
}

function isAppUrlConfigured(): boolean {
  try {
    getAppUrl();
    return true;
  } catch {
    return false;
  }
}

type VerificationPageState = 'confirm' | 'already-verified' | 'invalid' | 'unavailable';

function renderVerificationPage(pageState: VerificationPageState, token: string = ''): string {
  const pageContent = pageState === 'confirm'
    ? `<h1>Verify your email</h1>
       <p>Click below to verify your JusticeHammer-BD account. This link is valid for 24 hours.</p>
       <form id="verifyEmailForm">
         <input type="hidden" name="token" value="${token}">
         <button class="button" type="submit">Verify My Email</button>
       </form>
       <p id="verificationStatus" class="status" role="status" aria-live="polite"></p>`
    : pageState === 'already-verified'
      ? `<h1>Email already verified</h1>
         <p>Your email address is already verified. You can sign in to JusticeHammer-BD.</p>
         <a class="button" href="/">Sign In</a>`
      : pageState === 'unavailable'
        ? `<h1>Verification temporarily unavailable</h1>
           <p>We could not load this verification link right now. Please try again later.</p>
           <a class="button" href="/">Sign In</a>`
        : `<h1>Verification link invalid or expired</h1>
           <p>This link may have expired or already been used. Sign in and request a new verification email.</p>
           <a class="button" href="/">Sign In</a>`;
  const script = pageState === 'confirm'
    ? `<script>
        const form = document.getElementById('verifyEmailForm');
        const status = document.getElementById('verificationStatus');
        function showResult(title, message) {
          document.getElementById('verificationContent').innerHTML =
            '<h1>' + title + '</h1><p>' + message + '</p><a class="button" href="/">Sign In</a>';
        }
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const button = form.querySelector('button[type="submit"]');
          button.disabled = true;
          status.textContent = 'Verifying your email...';
          try {
            const csrfResponse = await fetch('/api/auth/csrf', {
              credentials: 'same-origin',
              cache: 'no-store'
            });
            if (!csrfResponse.ok) throw new Error('SECURITY_INITIALIZATION_FAILED');
            const csrf = await csrfResponse.json();
            const response = await fetch('/api/auth/verify-email', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.csrfToken },
              body: JSON.stringify({ token: form.elements.token.value })
            });
            if (!response.ok) {
              showResult(
                response.status === 400 ? 'Verification link invalid or expired' : 'Verification unavailable',
                response.status === 400
                  ? 'This link may have expired or already been used. Sign in and request a new verification email.'
                  : 'We could not verify your email right now. Please try again later.'
              );
              return;
            }
            const result = await response.json();
            showResult(
              result.state === 'already-verified' ? 'Email already verified' : 'Email verified',
              result.state === 'already-verified'
                ? 'Your email address is already verified. You can sign in to JusticeHammer-BD.'
                : 'Your email address is verified. You can now sign in to JusticeHammer-BD.'
            );
          } catch {
            showResult('Verification unavailable', 'We could not verify your email right now. Please try again later.');
          }
        });
      </script>`
    : '';

  return `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Email verification - JusticeHammer-BD</title>
        <style>
          :root { color-scheme: light; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #0f233c; background: #f1f5f9; }
          body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 1.25rem; box-sizing: border-box; }
          main { width: min(100%, 32rem); padding: 2rem; background: #fff; border: 1px solid #e2e8f0; border-radius: 1rem; box-shadow: 0 12px 32px rgb(15 35 60 / 10%); }
          h1 { margin: 0 0 .75rem; font-size: 1.5rem; }
          p { color: #475569; line-height: 1.6; }
          .button { display: inline-flex; align-items: center; justify-content: center; min-height: 2.75rem; padding: .65rem 1.15rem; border: 0; border-radius: .5rem; background: #0f233c; color: #fff; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
          .button:hover { background: #193553; color: #fff; }
          .button:disabled { opacity: .7; cursor: wait; }
          .status:empty { display: none; }
        </style>
      </head>
      <body>
        <main id="verificationContent">${pageContent}</main>
        ${script}
      </body>
    </html>`;
}

type PasswordResetPageState = 'form' | 'success' | 'invalid' | 'unavailable';

function renderPasswordResetPage(pageState: PasswordResetPageState, token: string = ''): string {
  const appUrl = getAppUrl();
  const forgotUrl = `${appUrl}/?auth=forgot`;
  const signInUrl = `${appUrl}/`;
  const content = pageState === 'form'
    ? `<div class="brand-mark" aria-hidden="true">JH</div>
       <p class="eyebrow">SECURE ACCOUNT RECOVERY</p>
       <h1>Choose a new password</h1>
       <p class="intro">Create a new password for your JusticeHammer-BD account. This reset link can be used once and expires in 1 hour.</p>
       <form id="passwordResetForm" novalidate>
         <div class="field">
           <label for="newPassword">New Password</label>
           <input id="newPassword" name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required>
         </div>
         <div class="field">
           <label for="confirmPassword">Confirm New Password</label>
           <input id="confirmPassword" name="confirmPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password" required>
         </div>
         <button class="toggle" type="button" id="togglePassword" aria-pressed="false">Show Passwords</button>
         <div class="requirements" aria-label="Password requirements">
           <p>Your password must:</p>
           <ul>
             <li id="lengthRequirement">Be between 12 and 128 characters</li>
             <li id="matchRequirement">Match the confirmation field</li>
           </ul>
         </div>
         <p id="resetStatus" class="status" role="status" aria-live="polite"></p>
         <button class="button primary" id="resetSubmit" type="submit">Reset Password</button>
       </form>
       <a class="back-link" href="${signInUrl}">Back to Sign In</a>`
    : pageState === 'success'
      ? `<div class="brand-mark success-mark" aria-hidden="true">&#10003;</div>
         <p class="eyebrow">ACCOUNT SECURED</p>
         <h1>Password reset successful</h1>
         <p class="intro">Your password has been updated and all existing sign-in sessions have been signed out. Sign in with your new password to continue.</p>
         <a class="button primary" href="${signInUrl}">Sign In</a>`
      : pageState === 'unavailable'
        ? `<div class="brand-mark warning-mark" aria-hidden="true">!</div>
           <p class="eyebrow">TEMPORARY ISSUE</p>
           <h1>We could not load this reset link</h1>
           <p class="intro">Please try again later, or request a new password reset link.</p>
           <a class="button primary" href="${forgotUrl}">Request New Reset Link</a>
           <a class="back-link" href="${signInUrl}">Back to Sign In</a>`
        : `<div class="brand-mark warning-mark" aria-hidden="true">!</div>
           <p class="eyebrow">LINK NO LONGER AVAILABLE</p>
           <h1>This reset link is invalid or expired</h1>
           <p class="intro">Reset links can only be used once and expire after 1 hour. Request a new link to continue.</p>
           <a class="button primary" href="${forgotUrl}">Request New Reset Link</a>
           <a class="back-link" href="${signInUrl}">Back to Sign In</a>`;
  const invalidContent = `<div class="brand-mark warning-mark" aria-hidden="true">!</div>
    <p class="eyebrow">LINK NO LONGER AVAILABLE</p>
    <h1>This reset link is invalid or expired</h1>
    <p class="intro">Reset links can only be used once and expire after 1 hour. Request a new link to continue.</p>
    <a class="button primary" href="${forgotUrl}">Request New Reset Link</a>
    <a class="back-link" href="${signInUrl}">Back to Sign In</a>`;
  const script = pageState === 'form'
    ? `<script>
        const form = document.getElementById('passwordResetForm');
        const password = document.getElementById('newPassword');
        const confirmPassword = document.getElementById('confirmPassword');
        const status = document.getElementById('resetStatus');
        const submitButton = document.getElementById('resetSubmit');
        const lengthRequirement = document.getElementById('lengthRequirement');
        const matchRequirement = document.getElementById('matchRequirement');
        const token = ${JSON.stringify(token)};
        function updateRequirements() {
          lengthRequirement.classList.toggle('met', password.value.length >= 12 && password.value.length <= 128);
          matchRequirement.classList.toggle('met', Boolean(password.value) && password.value === confirmPassword.value);
        }
        password.addEventListener('input', updateRequirements);
        confirmPassword.addEventListener('input', updateRequirements);
        document.getElementById('togglePassword').addEventListener('click', (event) => {
          const reveal = password.type === 'password';
          password.type = reveal ? 'text' : 'password';
          confirmPassword.type = reveal ? 'text' : 'password';
          event.currentTarget.textContent = reveal ? 'Hide Passwords' : 'Show Passwords';
          event.currentTarget.setAttribute('aria-pressed', String(reveal));
        });
        function showInvalidPage() {
          document.getElementById('resetContent').innerHTML = ${JSON.stringify(invalidContent)};
        }
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          status.className = 'status';
          if (password.value.length < 12 || password.value.length > 128) {
            status.textContent = 'Choose a password between 12 and 128 characters.';
            password.focus();
            return;
          }
          if (password.value !== confirmPassword.value) {
            status.textContent = 'The passwords do not match. Please check both fields.';
            confirmPassword.focus();
            return;
          }
          submitButton.disabled = true;
          submitButton.textContent = 'Updating Password...';
          status.textContent = 'Securing your new password...';
          try {
            const csrfResponse = await fetch('/api/auth/csrf', {
              credentials: 'same-origin',
              cache: 'no-store'
            });
            if (!csrfResponse.ok) throw new Error('SECURITY_INITIALIZATION_FAILED');
            const csrf = await csrfResponse.json();
            const response = await fetch('/api/auth/password-reset/confirm', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.csrfToken },
              body: JSON.stringify({ token, password: password.value, confirmPassword: confirmPassword.value })
            });
            const result = await response.json();
            if (response.ok) {
              document.getElementById('resetContent').innerHTML =
                '<div class="brand-mark success-mark" aria-hidden="true">&#10003;</div>' +
                '<p class="eyebrow">ACCOUNT SECURED</p>' +
                '<h1>Password reset successful</h1>' +
                '<p class="intro">Your password has been updated and all existing sign-in sessions have been signed out. Sign in with your new password to continue.</p>' +
                '<a class="button primary" href="' + ${JSON.stringify(signInUrl)} + '">Sign In</a>';
              return;
            }
            if (response.status === 400 && /invalid|expired|already used|unavailable/i.test(result.error || '')) {
              showInvalidPage();
              return;
            }
            status.textContent = result.error || 'We could not reset your password. Please try again.';
            submitButton.disabled = false;
            submitButton.textContent = 'Reset Password';
          } catch {
            status.textContent = 'We could not complete the request. Check your connection and try again.';
            submitButton.disabled = false;
            submitButton.textContent = 'Reset Password';
          }
        });
      </script>`
    : '';

  return `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="referrer" content="no-referrer">
        <title>${pageState === 'form' ? 'Reset Password' : pageState === 'success' ? 'Password Reset Successful' : 'Password Reset'} - JusticeHammer-BD</title>
        <style>
          :root { color-scheme: light; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #0f233c; background: #f1f5f9; }
          * { box-sizing: border-box; }
          body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 1.25rem; }
          main { width: min(100%, 30rem); padding: clamp(1.5rem, 6vw, 2.5rem); background: #fff; border: 1px solid #e2e8f0; border-radius: 1rem; box-shadow: 0 16px 42px rgb(15 35 60 / 11%); }
          .brand-mark { width: 3rem; height: 3rem; display: grid; place-items: center; margin-bottom: 1.25rem; border-radius: .75rem; background: #0f233c; color: #99f6e4; font-weight: 800; letter-spacing: .04em; }
          .success-mark { background: #ccfbf1; color: #0f766e; font-size: 1.4rem; }
          .warning-mark { background: #fef3c7; color: #92400e; font-size: 1.4rem; }
          .eyebrow { margin: 0 0 .45rem; color: #0f766e; font-size: .72rem; font-weight: 800; letter-spacing: .1em; }
          h1 { margin: 0 0 .65rem; font-size: clamp(1.55rem, 5vw, 1.9rem); line-height: 1.25; }
          .intro { margin: 0 0 1.5rem; color: #475569; font-size: .96rem; line-height: 1.65; }
          .field { margin-bottom: 1rem; }
          label { display: block; margin-bottom: .4rem; font-size: .9rem; font-weight: 700; }
          input { width: 100%; min-height: 2.9rem; padding: .7rem .8rem; border: 1px solid #cbd5e1; border-radius: .5rem; color: #0f233c; font: inherit; }
          input:focus { outline: 3px solid rgb(13 148 136 / 20%); border-color: #0f766e; }
          .toggle { margin: -.25rem 0 1rem; padding: 0; border: 0; background: none; color: #0f766e; font: inherit; font-size: .87rem; font-weight: 700; cursor: pointer; }
          .requirements { margin: 0 0 1rem; padding: .9rem 1rem; border-radius: .5rem; background: #f8fafc; color: #475569; font-size: .84rem; }
          .requirements p { margin: 0 0 .35rem; font-weight: 700; }
          .requirements ul { margin: 0; padding-left: 1.25rem; }
          .requirements li { padding: .1rem 0; }
          .requirements li.met { color: #0f766e; }
          .status { min-height: 1.2rem; margin: 0 0 .75rem; color: #b42318; font-size: .88rem; }
          .button { display: flex; width: 100%; align-items: center; justify-content: center; min-height: 2.9rem; padding: .7rem 1rem; border: 0; border-radius: .5rem; color: #fff; font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; }
          .primary { background: #0f233c; }
          .primary:hover { background: #193553; color: #fff; }
          .button:disabled { opacity: .7; cursor: wait; }
          .back-link { display: block; margin-top: 1rem; color: #0f766e; font-size: .9rem; font-weight: 700; text-align: center; text-decoration: none; }
          .back-link:hover { text-decoration: underline; }
          @media (max-width: 420px) { body { padding: .75rem; } main { padding: 1.35rem; } }
        </style>
      </head>
      <body><main id="resetContent">${content}</main>${script}</body>
    </html>`;
}

async function deliverToken(type: string, email: string, token: string): Promise<void> {
  const link = `${getAppUrl()}/api/auth/${type}?token=${encodeURIComponent(token)}`;
  const isPasswordReset = type === 'password-reset/confirm';
  const safeLink = link.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const message: { to: string; subject: string; text: string; html: string } = {
    to: email,
    subject: isPasswordReset ? 'Reset your JusticeHammer-BD password' : 'Verify your JusticeHammer-BD account',
    text: isPasswordReset
      ? `Reset your JusticeHammer-BD password within 1 hour: ${link}\n\nIf you did not request this, you can ignore this email.`
      : `Verify your JusticeHammer-BD account within 24 hours: ${link}`,
    html: isPasswordReset
      ? `<!doctype html>
        <html lang="en"><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f233c">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
            <tr><td style="padding:28px 32px 12px">
              <table role="presentation" cellspacing="0" cellpadding="0"><tr>
                <td style="width:42px;height:42px;text-align:center;vertical-align:middle;border-radius:10px;background:#0f233c;color:#99f6e4;font-size:15px;font-weight:bold">JH</td>
                <td style="padding-left:12px;font-size:20px;font-weight:bold;color:#0f233c">JusticeHammer-BD</td>
              </tr></table>
            </td></tr>
            <tr><td style="padding:20px 32px 32px">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0f233c">Reset your password</h1>
              <p style="margin:0 0 22px;color:#475569;font-size:15px;line-height:1.7">We received a request to reset the password for your JusticeHammer-BD account. Use the secure button below to choose a new password.</p>
              <p style="margin:0 0 24px">
                <a href="${safeLink}" style="display:inline-block;padding:13px 22px;border-radius:7px;background:#0f766e;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">Reset Password</a>
              </p>
              <p style="margin:0 0 12px;color:#475569;font-size:14px;line-height:1.6"><strong>This link expires in 1 hour</strong> and can only be used once.</p>
              <p style="margin:0 0 12px;color:#475569;font-size:14px;line-height:1.6">If the button does not work, copy and paste this address into your browser:</p>
              <p style="margin:0 0 24px;word-break:break-all;font-size:13px;line-height:1.6"><a href="${safeLink}" style="color:#0f766e">${safeLink}</a></p>
              <div style="padding-top:18px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px;line-height:1.6">
                If you did not request a password reset, ignore this email. Your password will not change unless the link is used. For your security, do not forward or share this link.
              </div>
            </td></tr>
          </table>
        </body></html>`
      : `<!doctype html>
        <html lang="en"><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f233c">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
            <tr><td style="padding:28px 32px 12px">
              <table role="presentation" cellspacing="0" cellpadding="0"><tr>
                <td style="width:42px;height:42px;text-align:center;vertical-align:middle;border-radius:10px;background:#0f233c;color:#99f6e4;font-size:15px;font-weight:bold">JH</td>
                <td style="padding-left:12px;font-size:20px;font-weight:bold;color:#0f233c">JusticeHammer-BD</td>
              </tr></table>
            </td></tr>
            <tr><td style="padding:20px 32px 32px">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0f233c">Verify your email address</h1>
              <p style="margin:0 0 22px;color:#475569;font-size:15px;line-height:1.7">Confirm your email address to activate your JusticeHammer-BD account.</p>
              <p style="margin:0 0 24px">
                <a href="${safeLink}" style="display:inline-block;padding:13px 22px;border-radius:7px;background:#0f766e;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">Verify Email</a>
              </p>
              <p style="margin:0 0 12px;color:#475569;font-size:14px;line-height:1.6"><strong>This link expires in 24 hours</strong> and can only be used once.</p>
              <p style="margin:0 0 12px;color:#475569;font-size:14px;line-height:1.6">If the button does not work, copy and paste this address into your browser:</p>
              <p style="margin:0 0 24px;word-break:break-all;font-size:13px;line-height:1.6"><a href="${safeLink}" style="color:#0f766e">${safeLink}</a></p>
              <div style="padding-top:18px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px;line-height:1.6">
                If you did not create this account, you can ignore this email.
              </div>
            </td></tr>
          </table>
        </body></html>`
  };
  await deliverEmail(message);
}

async function ensureParticipant(caseId: string, user: UserRow): Promise<RowDataPacket> {
  const row = await caseAccess(caseId, user);
  if (!row || (user.role === 'Admin' && !row.is_assigned && row.filer_uid !== user.firebase_uid)) {
    throw Object.assign(new Error('You are not an authorized participant in this case.'), { status: 404 });
  }
  return row;
}

async function transaction<T>(callback: (connection: Awaited<ReturnType<typeof mysqlPool.getConnection>>) => Promise<T>): Promise<T> {
  const connection = await mysqlPool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function registerApiRoutes(app: import('express').Express, upload: import('multer').Multer): void {
  app.get('/api/auth/csrf', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const existingToken = cookieValue(req, CSRF_COOKIE);
    const token = existingToken && /^[A-Za-z0-9_-]{43}$/.test(existingToken)
      ? existingToken
      : randomBytes(32).toString('base64url');
    setCookie(res, CSRF_COOKIE, token, { httpOnly: false, maxAge: SESSION_DAYS * 86400000 });
    res.json({ csrfToken: token });
  });

  const authLimit = rateLimit(10, 15 * 60 * 1000);
  const resendLimit = rateLimit(
    3,
    15 * 60 * 1000,
    (req) => `${req.path}:${createHash('sha256').update(text(req.body?.email, 180).toLowerCase()).digest('hex')}`,
    true
  );
  const passwordResetLimit = rateLimit(
    3,
    15 * 60 * 1000,
    (req) => `${req.path}:${createHash('sha256').update(text(req.body?.email, 180).toLowerCase()).digest('hex')}`,
    true
  );
  app.post('/api/auth/resend-verification', authLimit, resendLimit, async (req, res, next) => {
    try {
      const email = text(req.body?.email, 180).toLowerCase();
      const issued = await transaction(async (connection) => {
        const [rows] = await connection.execute<RowDataPacket[]>(
          `SELECT u.firebase_uid,ua.email_verified FROM users u
           JOIN user_auth ua ON ua.user_uid=u.firebase_uid WHERE u.email=? FOR UPDATE`, [email]
        );
        if (!rows[0] || rows[0].email_verified) return null;

        const uid = rows[0].firebase_uid as string;
        const token = randomBytes(32).toString('base64url');
        const tokenHash = createHash('sha256').update(token).digest();
        await connection.execute(
          `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
           WHERE user_uid=? AND purpose='email_verification' AND consumed_at IS NULL`,
          [uid]
        );
        await connection.execute(
          `INSERT INTO auth_tokens (token_hash,user_uid,purpose,expires_at,created_at)
           VALUES (?,?,'email_verification',DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 DAY),UTC_TIMESTAMP(6))`,
          [tokenHash, uid]
        );
        return { uid, token, tokenHash };
      });

      if (issued) {
        try {
          await deliverToken('verify-email', email, issued.token);
        } catch (error) {
          console.error(
            `[email-delivery] purpose=verification result=failed code=${getSafeEmailErrorCode(error)}`
          );
          try {
            await mysqlPool.execute(
              `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
               WHERE token_hash=? AND user_uid=? AND purpose='email_verification' AND consumed_at IS NULL`,
              [issued.tokenHash, issued.uid]
            );
          } catch (cleanupError) {
            console.error(
              `[email-delivery] purpose=verification token_cleanup=failed code=${getSafeEmailErrorCode(cleanupError)}`
            );
          }
        }
      }
      res.status(202).json({ ok: true });
    } catch (error) { next(error); }
  });
  app.post('/api/auth/register', authLimit, async (req, res, next) => {
    try {
      const emailDeliveryConfigured = isEmailDeliveryConfigured();
      const appUrlConfigured = isAppUrlConfigured();
      if (process.env.NODE_ENV === 'production' && (!emailDeliveryConfigured || !appUrlConfigured)) {
        const code = !emailDeliveryConfigured
          ? 'EMAIL_PROVIDER_NOT_CONFIGURED'
          : 'APP_URL_NOT_CONFIGURED';
        console.error(
          `[email-delivery] provider=configuration result=failed code=${code}`
        );
        res.status(503).json({
          error: 'Account registration is temporarily unavailable because email delivery is not configured. Please try again later.'
        });
        return;
      }
      const body = isRecord(req.body) ? req.body : {};
      const name = text(body.name, 120);
      const email = text(body.email, 180).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const phone = text(body.phone, 32);
      const role = body.role;
      const district = text(body.district, 60);
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          password.length < 12 || password.length > 128 || phone.length < 6 ||
          (role !== 'Litigant' && role !== 'Lawyer')) {
        res.status(400).json({ error: 'Provide valid account details. Passwords must be at least 12 characters.' });
        return;
      }
      const [districtRows] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT district_code FROM districts WHERE name=?', [district]
      );
      if (!districtRows[0]) {
        res.status(400).json({ error: 'Select a supported district.' });
        return;
      }
      if (role === 'Lawyer' && !text(body.barCouncilId, 60)) {
        res.status(400).json({ error: 'A Bar Council ID is required for lawyer registration.' });
        return;
      }
      const uid = randomUUID();
      const hash = await bcrypt.hash(password, 12);
      const verificationToken = await transaction(async (connection) => {
        await connection.execute(
          `INSERT INTO users (firebase_uid,name,email,phone,role,district_code,verified,bar_council_id,specialization)
           VALUES (?,?,?,?,?,?,?, ?,?)`,
          [uid, name, email, phone, role, districtRows[0].district_code, role === 'Litigant' ? 1 : 0,
            role === 'Lawyer' ? text(body.barCouncilId, 60) : null,
            role === 'Lawyer' ? text(body.specialization, 120) || 'General Practice' : null]
        );
        await connection.execute(
          'INSERT INTO auth_identities (provider,provider_subject,user_uid,password_hash) VALUES (?,?,?,?)',
          ['password', email, uid, hash]
        );
        await connection.execute('INSERT INTO user_auth (user_uid,email_verified) VALUES (?,0)', [uid]);
        const token = randomBytes(32).toString('base64url');
        const tokenHash = createHash('sha256').update(token).digest();
        await connection.execute(
          `INSERT INTO auth_tokens (token_hash,user_uid,purpose,expires_at,created_at)
           VALUES (?,?,'email_verification',DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 DAY),UTC_TIMESTAMP(6))`,
          [tokenHash, uid]
        );
        return token;
      });
      try {
        await deliverToken('verify-email', email, verificationToken);
      } catch (deliveryError) {
        const tokenHash = createHash('sha256').update(verificationToken).digest();
        console.error(
          `[email-delivery] purpose=verification result=failed code=${getSafeEmailErrorCode(deliveryError)}`
        );
        try {
          await mysqlPool.execute(
            `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
             WHERE token_hash=? AND purpose='email_verification' AND consumed_at IS NULL`,
            [tokenHash]
          );
        } catch (cleanupError) {
          console.error(
            `[email-delivery] purpose=verification token_cleanup=failed code=${getSafeEmailErrorCode(cleanupError)}`
          );
        }
        res.status(503).json({
          error: 'Your account was created, but the verification email could not be sent. Request a new verification email before signing in.'
        });
        return;
      }
      res.status(201).json({ emailVerificationRequired: true });
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        res.status(409).json({ error: 'An account already exists for this email.' });
        return;
      }
      next(error);
    }
  });

  app.post('/api/auth/login', authLimit, async (req, res, next) => {
    try {
      const email = text(req.body?.email, 180).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT ai.password_hash, ai.provider, u.firebase_uid, u.role
         FROM auth_identities ai JOIN users u ON u.firebase_uid=ai.user_uid
         WHERE ai.provider='password' AND ai.provider_subject=?`,
        [email]
      );
      const row = rows[0];
      if (!row?.password_hash || !(await bcrypt.compare(password, row.password_hash))) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const user = await findUser(row.firebase_uid);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (user.role === 'Admin' && Number(user.is_owner) !== 1) {
        res.status(403).json({ error: 'This administrator is not the authorized owner account.' });
        return;
      }
      if (!user.email_verified) {
        res.status(403).json({ error: 'Verify your email address using the link sent to your inbox before signing in.' });
        return;
      }
      const csrfToken = await createSession(user, res);
      const [providers] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT provider FROM auth_identities WHERE user_uid=?', [user.firebase_uid]
      );
      res.json({ user: { ...publicUser(user), providerIds: providers.map((item) => item.provider) }, csrfToken });
    } catch (error) { next(error); }
  });

  app.get('/api/auth/session', async (req, res) => {
    try {
      const raw = cookieValue(req, SESSION_COOKIE);
      if (!raw) { res.json({ user: null }); return; }
      const hash = createHash('sha256').update(decodeURIComponent(raw)).digest();
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT user_uid FROM auth_sessions WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6)', [hash]
      );
      const user = rows[0] ? await findUser(rows[0].user_uid as string) : undefined;
      if (user && (!user.email_verified || (user.role === 'Admin' && Number(user.is_owner) !== 1))) {
        await mysqlPool.execute('DELETE FROM auth_sessions WHERE session_hash=?', [hash]);
        clearCookie(res, SESSION_COOKIE, true);
        res.json({ user: null });
        return;
      }
      let providers: RowDataPacket[] = [];
      if (user) {
        [providers] = await mysqlPool.execute<RowDataPacket[]>(
          'SELECT provider FROM auth_identities WHERE user_uid=?', [user.firebase_uid]
        );
      }
      res.json({
        user: user ? { ...publicUser(user), providerIds: providers.map((item) => item.provider) } : null
      });
    } catch (error) { res.status(503).json({ error: 'Unable to verify login session.' }); }
  });

  app.post('/api/auth/logout', async (req, res, next) => {
    try {
      const raw = cookieValue(req, SESSION_COOKIE);
      if (raw) {
        const hash = createHash('sha256').update(decodeURIComponent(raw)).digest();
        await mysqlPool.execute('DELETE FROM auth_sessions WHERE session_hash=?', [hash]);
      }
      clearCookie(res, SESSION_COOKIE, true);
      clearCookie(res, CSRF_COOKIE, false);
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.get('/api/auth/verify-email', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = text(req.query.token, 128);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      res.status(400).type('html').send(renderVerificationPage('invalid'));
      return;
    }

    try {
      const hash = createHash('sha256').update(token).digest();
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT ua.email_verified,at.consumed_at,
           (at.expires_at>UTC_TIMESTAMP(6)) AS is_unexpired
         FROM auth_tokens at JOIN user_auth ua ON ua.user_uid=at.user_uid
         WHERE at.token_hash=? AND at.purpose='email_verification' LIMIT 1`,
        [hash]
      );
      const row = rows[0];
      if (!row) {
        res.status(400).type('html').send(renderVerificationPage('invalid'));
      } else if (Number(row.email_verified) === 1) {
        res.type('html').send(renderVerificationPage('already-verified'));
      } else if (row.consumed_at || !Number(row.is_unexpired)) {
        res.status(400).type('html').send(renderVerificationPage('invalid'));
      } else {
        res.type('html').send(renderVerificationPage('confirm', token));
      }
    } catch (error) {
      const code = getSafeEmailErrorCode(error);
      console.error('Unable to load email verification page:', code);
      res.status(503).type('html').send(renderVerificationPage('unavailable'));
    }
  });

  app.post('/api/auth/verify-email', authLimit, async (req, res, next) => {
    try {
      const token = text(req.body?.token, 128);
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        res.status(400).json({ error: 'This verification link is invalid or expired.' });
        return;
      }
      const hash = createHash('sha256').update(token).digest();
      const result = await transaction(async (connection) => {
        const [tokenOwners] = await connection.execute<RowDataPacket[]>(
          `SELECT user_uid FROM auth_tokens
           WHERE token_hash=? AND purpose='email_verification' LIMIT 1`,
          [hash]
        );
        if (!tokenOwners[0]) {
          throw Object.assign(new Error('This verification link is invalid or expired.'), { status: 400 });
        }

        const uid = tokenOwners[0].user_uid as string;
        const [userRows] = await connection.execute<RowDataPacket[]>(
          'SELECT email_verified FROM user_auth WHERE user_uid=? FOR UPDATE',
          [uid]
        );
        if (!userRows[0]) {
          throw Object.assign(new Error('This verification link is invalid or expired.'), { status: 400 });
        }

        const [tokenRows] = await connection.execute<RowDataPacket[]>(
          `SELECT consumed_at,(expires_at>UTC_TIMESTAMP(6)) AS is_unexpired FROM auth_tokens
           WHERE token_hash=? AND user_uid=? AND purpose='email_verification' FOR UPDATE`,
          [hash, uid]
        );
        if (!tokenRows[0]) {
          throw Object.assign(new Error('This verification link is invalid or expired.'), { status: 400 });
        }

        if (Number(userRows[0].email_verified) === 1) {
          await connection.execute(
            `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
             WHERE user_uid=? AND purpose='email_verification' AND consumed_at IS NULL`,
            [uid]
          );
          return 'already-verified';
        }
        if (tokenRows[0].consumed_at || !Number(tokenRows[0].is_unexpired)) {
          throw Object.assign(new Error('This verification link is invalid or expired.'), { status: 400 });
        }

        const [updated] = await connection.execute<ResultSetHeader>(
          `UPDATE user_auth SET email_verified=1,email_verified_at=UTC_TIMESTAMP(6)
           WHERE user_uid=? AND email_verified=0`,
          [uid]
        );
        if (updated.affectedRows !== 1) {
          throw Object.assign(new Error('Email verification could not be completed.'), { status: 409 });
        }
        await connection.execute(
          `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
           WHERE user_uid=? AND purpose='email_verification' AND consumed_at IS NULL`,
          [uid]
        );
        return 'verified';
      });
      res.json({ state: result });
    } catch (error) { next(error); }
  });

  app.post('/api/auth/password-reset', authLimit, passwordResetLimit, async (req, res, next) => {
    try {
      const email = text(req.body?.email, 180).toLowerCase();
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT u.firebase_uid FROM users u
         JOIN auth_identities ai ON ai.user_uid=u.firebase_uid AND ai.provider='password'
         WHERE u.email=? LIMIT 1`, [email]
      );
      if (rows[0]) {
        const uid = rows[0].firebase_uid as string;
        const token = await issueToken(uid, 'password_reset');
        try {
          await deliverToken('password-reset/confirm', email, token);
        } catch (deliveryError) {
          console.error(
            `[email-delivery] purpose=password_reset result=failed code=${getSafeEmailErrorCode(deliveryError)}`
          );
          try {
            await mysqlPool.execute(
              `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
               WHERE token_hash=? AND purpose='password_reset' AND consumed_at IS NULL`,
              [createHash('sha256').update(token).digest()]
            );
          } catch (cleanupError) {
            console.error(
               `[email-delivery] purpose=password_reset token_cleanup=failed code=${getSafeEmailErrorCode(cleanupError)}`
            );
          }
        }
      }
      res.status(202).json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post('/api/auth/password-reset/confirm', authLimit, async (req, res, next) => {
    try {
      const token = text(req.body?.token, 128);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        res.status(400).json({ error: 'This reset link is invalid or expired.' });
        return;
      }
      if (password.length < 12 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 12 and 128 characters.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'The passwords do not match.' });
        return;
      }
      const hash = createHash('sha256').update(token).digest();
      const passwordHash = await bcrypt.hash(password, 12);
      await transaction(async (connection) => {
        const [tokenRows] = await connection.execute<RowDataPacket[]>(
          `SELECT user_uid FROM auth_tokens WHERE token_hash=? AND purpose='password_reset'`,
          [hash]
        );
        if (!tokenRows[0]) throw Object.assign(new Error('This reset link is invalid or expired.'), { status: 400 });
        const uid = tokenRows[0].user_uid as string;
        await connection.execute<RowDataPacket[]>(
          'SELECT firebase_uid FROM users WHERE firebase_uid=? FOR UPDATE', [uid]
        );
        const [activeToken] = await connection.execute<RowDataPacket[]>(
          `SELECT user_uid FROM auth_tokens WHERE token_hash=? AND purpose='password_reset'
           AND consumed_at IS NULL AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE`, [hash]
        );
        if (!activeToken[0]) throw Object.assign(new Error('This reset link is invalid or expired.'), { status: 400 });
        const [identity] = await connection.execute<RowDataPacket[]>(
          `SELECT provider_subject FROM auth_identities WHERE user_uid=? AND provider='password'`, [uid]
        );
        if (!identity[0]) throw Object.assign(new Error('Password reset is unavailable for this account.'), { status: 400 });
        const [updatedIdentity] = await connection.execute<ResultSetHeader>(
          `UPDATE auth_identities SET password_hash=?,password_reset_required=0
           WHERE user_uid=? AND provider='password'`, [passwordHash, uid]
        );
        if (updatedIdentity.affectedRows !== 1) {
          throw Object.assign(new Error('Password reset is unavailable for this account.'), { status: 400 });
        }
        await connection.execute(
          `UPDATE auth_tokens SET consumed_at=UTC_TIMESTAMP(6)
           WHERE user_uid=? AND purpose='password_reset' AND consumed_at IS NULL`, [uid]
        );
        await connection.execute('DELETE FROM auth_sessions WHERE user_uid=?', [uid]);
      });
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.get('/api/auth/password-reset/confirm', async (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    const token = text(req.query.token, 128);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      res.status(400).type('html').send(renderPasswordResetPage('invalid'));
      return;
    }
    try {
      const hash = createHash('sha256').update(token).digest();
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT 1 AS valid FROM auth_tokens WHERE token_hash=? AND purpose='password_reset'
         AND consumed_at IS NULL AND expires_at>UTC_TIMESTAMP(6) LIMIT 1`,
        [hash]
      );
      if (!rows[0]) {
        res.status(400).type('html').send(renderPasswordResetPage('invalid'));
        return;
      }
      res.type('html').send(renderPasswordResetPage('form', token));
    } catch (error) {
      console.error(
        `Unable to load the password reset page. code=${getSafeEmailErrorCode(error)}`
      );
      res.status(503).type('html').send(renderPasswordResetPage('unavailable'));
    }
  });

  app.get('/api/auth/google/start', (_req, res) => {
    const { GOOGLE_CLIENT_ID, GOOGLE_CALLBACK_URL } = process.env;
    if (!GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !GOOGLE_CALLBACK_URL) {
      res.status(503).send('Google OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_CALLBACK_URL.');
      return;
    }
    const state = randomBytes(24).toString('base64url');
    setCookie(res, 'jh_oauth_state', state, {
      httpOnly: true, maxAge: 10 * 60 * 1000, sameSite: 'Lax'
    });
    const query = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: GOOGLE_CALLBACK_URL,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account'
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${query}`);
  });

  app.get('/api/auth/google/callback', async (req, res) => {
    const requestId = randomUUID();
    let stage = 'state_validation';
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    logGoogleOAuthStage(
      requestId,
      'callback',
      req.secure ? 'started_https' : 'started_not_https'
    );

    try {
      const state = text(req.query.state, 128);
      const stateCookie = cookieValue(req, 'jh_oauth_state');
      if (!state || !/^[A-Za-z0-9_-]{32}$/.test(state)) {
        logGoogleOAuthStage(requestId, stage, 'failed', { code: 'STATE_MISSING' });
        sendGoogleOAuthError(res, 400, requestId);
        return;
      }
      if (!stateCookie) {
        logGoogleOAuthStage(requestId, stage, 'failed', { code: 'STATE_COOKIE_MISSING' });
        sendGoogleOAuthError(res, 400, requestId);
        return;
      }
      if (!isValidGoogleOAuthState(state, stateCookie)) {
        logGoogleOAuthStage(requestId, stage, 'failed', { code: 'STATE_MISMATCH' });
        sendGoogleOAuthError(res, 400, requestId);
        return;
      }
      logGoogleOAuthStage(requestId, stage, 'succeeded');
      clearCookie(res, 'jh_oauth_state', true, 'Lax');

      const providerError = text(req.query.error, 64);
      if (providerError) {
        const errorCode = providerError === 'access_denied'
          ? 'GOOGLE_USER_CANCELLED'
          : 'GOOGLE_AUTHORIZATION_ERROR';
        logGoogleOAuthStage(
          requestId,
          'authorization',
          providerError === 'access_denied' ? 'cancelled' : 'failed',
          { code: errorCode }
        );
        sendGoogleOAuthError(res, 400, requestId);
        return;
      }

      const authorizationCode = typeof req.query.code === 'string' ? req.query.code : '';
      if (!authorizationCode || authorizationCode.length > 2048) {
        stage = 'authorization';
        logGoogleOAuthStage(requestId, stage, 'failed', { code: 'GOOGLE_AUTHORIZATION_ERROR' });
        sendGoogleOAuthError(res, 400, requestId);
        return;
      }

      stage = 'token_exchange';
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: authorizationCode,
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          redirect_uri: process.env.GOOGLE_CALLBACK_URL || '',
          grant_type: 'authorization_code'
        }),
        signal: AbortSignal.timeout(10_000)
      });
      if (!response.ok) {
        throw Object.assign(new Error(), {
          status: 502,
          code: `GOOGLE_TOKEN_HTTP_${response.status}`
        });
      }
      const tokenResult = await response.json() as { access_token?: unknown };
      if (typeof tokenResult.access_token !== 'string' || !tokenResult.access_token) {
        throw Object.assign(new Error(), { status: 502, code: 'GOOGLE_ACCESS_TOKEN_MISSING' });
      }
      logGoogleOAuthStage(requestId, stage, 'succeeded');

      stage = 'profile_retrieval';
      const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenResult.access_token}` },
        signal: AbortSignal.timeout(10_000)
      });
      if (!profileResponse.ok) {
        throw Object.assign(new Error(), {
          status: 502,
          code: `GOOGLE_PROFILE_HTTP_${profileResponse.status}`
        });
      }
      const profile = await profileResponse.json() as {
        sub?: unknown; email?: unknown; email_verified?: unknown; name?: unknown;
      };
      const googleSubject = typeof profile.sub === 'string' ? profile.sub : '';
      const email = typeof profile.email === 'string' ? profile.email.trim().toLowerCase() : '';
      if (!googleSubject || googleSubject.length > 255 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180) {
        throw Object.assign(new Error(), { status: 502, code: 'GOOGLE_PROFILE_INVALID' });
      }
      if (profile.email_verified !== true) {
        throw Object.assign(new Error(), { status: 403, code: 'GOOGLE_PROFILE_UNVERIFIED' });
      }
      logGoogleOAuthStage(requestId, stage, 'succeeded');

      stage = 'account_lookup';
      let [identities] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT user_uid FROM auth_identities WHERE provider='google' AND provider_subject=?`, [googleSubject]
      );
      let uid = identities[0]?.user_uid as string | undefined;
      logGoogleOAuthStage(requestId, stage, 'succeeded');

      if (!uid) {
        const [matching] = await mysqlPool.execute<RowDataPacket[]>(
          'SELECT firebase_uid FROM users WHERE email=?', [email]
        );
        if (matching[0]) {
          throw Object.assign(new Error(), {
            status: 409,
            code: 'ACCOUNT_METHOD_CONFLICT'
          });
        }
        const newUid = randomUUID();
        stage = 'account_creation';
        await transaction(async (connection) => {
          await connection.execute(
            `INSERT INTO users (firebase_uid,name,email,role,district_code,verified)
             VALUES (?,?,?,'Litigant','DHK',1)`,
            [newUid, text(profile.name, 120) || email, email]
          );
          await connection.execute(
            'INSERT INTO user_auth (user_uid,email_verified,email_verified_at) VALUES (?,1,UTC_TIMESTAMP(6))', [newUid]
          );
          await connection.execute(
            'INSERT INTO auth_identities (provider,provider_subject,user_uid) VALUES (?,?,?)',
            ['google', googleSubject, newUid]
          );
        });
        uid = newUid;
        logGoogleOAuthStage(requestId, stage, 'succeeded');
      }

      stage = 'account_load';
      const user = await findUser(uid);
      if (!user) throw Object.assign(new Error(), { code: 'ACCOUNT_NOT_FOUND' });
      if (user.role === 'Admin' && Number(user.is_owner) !== 1) {
        throw Object.assign(new Error(), { status: 403, code: 'OWNER_ONLY_ADMIN' });
      }
      logGoogleOAuthStage(requestId, stage, 'succeeded');

      stage = 'session_creation';
      await createSession(user, res);
      logGoogleOAuthStage(requestId, stage, 'succeeded');
      logGoogleOAuthStage(requestId, 'callback', 'completed');
      res.redirect('/');
    } catch (error) {
      logGoogleOAuthStage(requestId, stage, 'failed', error);
      const errorStatus = typeof error === 'object' && error && 'status' in error
        ? Number(error.status)
        : 500;
      const status = Number.isInteger(errorStatus) && errorStatus >= 400 && errorStatus <= 599
        ? errorStatus
        : stage === 'token_exchange' || stage === 'profile_retrieval' ? 502 : 500;
      sendGoogleOAuthError(res, status, requestId);
    }
  });

  app.get('/api/health', async (_req, res) => {
    try {
      const [rows] = await mysqlPool.query<RowDataPacket[]>('SELECT 1 AS connected, DATABASE() AS database_name');
      res.json({ ok: rows[0]?.connected === 1, database: rows[0]?.database_name, provider: 'mysql' });
    } catch {
      res.status(503).json({ ok: false, provider: 'mysql', error: 'Database unavailable.' });
    }
  });

  app.get('/api/state', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const [districts] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT district_code AS code,name,division FROM districts ORDER BY name'
      );
      const isOwner = user.role === 'Admin' && Number(user.is_owner) === 1;
      const [users] = await mysqlPool.execute<UserRow[]>(
        `SELECT u.*,d.name AS district,ua.email_verified,
          (SELECT COUNT(*) FROM admin_grants ag WHERE ag.user_uid=u.firebase_uid
            AND ag.granted_by_uid IS NULL) AS is_owner
         FROM users u JOIN districts d ON d.district_code=u.district_code
         JOIN user_auth ua ON ua.user_uid=u.firebase_uid
         WHERE ${isOwner ? '1=1' : "u.role IN ('Lawyer','Official')"}
         ORDER BY u.name`
      );
      let caseRows: RowDataPacket[];
      if (isOwner) {
        [caseRows] = await mysqlPool.execute<RowDataPacket[]>(
          'SELECT c.*,d.name AS district,d.district_code FROM cases c JOIN districts d ON d.district_code=c.district_code ORDER BY c.updated_at DESC'
        );
      } else if (user.role === 'Litigant') {
        [caseRows] = await mysqlPool.execute<RowDataPacket[]>(
          `SELECT c.*,d.name AS district,d.district_code FROM cases c JOIN districts d ON d.district_code=c.district_code
           WHERE c.filer_uid=? ORDER BY c.updated_at DESC`, [user.firebase_uid]
        );
      } else {
        [caseRows] = await mysqlPool.execute<RowDataPacket[]>(
          `SELECT c.*,d.name AS district,d.district_code FROM cases c JOIN districts d ON d.district_code=c.district_code
           WHERE c.assigned_lawyer_uid=? OR c.assigned_official_uid=? OR
             (?='Lawyer' AND (c.assigned_lawyer_uid IS NULL OR c.assigned_lawyer_uid=''))
           ORDER BY c.updated_at DESC`, [user.firebase_uid, user.firebase_uid, user.role]
        );
      }
      const privateCaseIds = caseRows.filter((row) =>
        row.filer_uid === user.firebase_uid ||
        row.assigned_lawyer_uid === user.firebase_uid || row.assigned_official_uid === user.firebase_uid
      ).map((row) => row.case_id as string);
      let timeline: RowDataPacket[] = [], evidence: RowDataPacket[] = [], messages: RowDataPacket[] = [], interests: RowDataPacket[] = [];
      if (privateCaseIds.length) {
        const marks = privateCaseIds.map(() => '?').join(',');
        [timeline] = await mysqlPool.execute<RowDataPacket[]>(
          `SELECT event_id AS id,case_id AS caseId,actor_uid AS actorUid,actor_name AS actorName,
             actor_role AS actorRole,action,note,created_at AS timestamp FROM case_timeline WHERE case_id IN (${marks}) ORDER BY created_at`,
          privateCaseIds
        );
        [evidence] = await mysqlPool.execute<RowDataPacket[]>(
          `SELECT evidence_id AS id,case_id AS caseId,file_name AS fileName,file_type AS fileType,
             file_size_bytes AS fileSizeBytes,uploaded_by_uid AS uploadedByUid,
             uploaded_by_name AS uploadedByName,verified,created_at AS createdAt
           FROM case_evidence WHERE case_id IN (${marks}) ORDER BY created_at`, privateCaseIds
        );
        [messages] = await mysqlPool.execute<RowDataPacket[]>(
          `SELECT message_id AS id,case_id AS caseId,sender_uid AS senderUid,sender_name AS senderName,
             sender_role AS senderRole,message_text AS text,created_at AS timestamp
           FROM case_messages WHERE case_id IN (${marks}) ORDER BY created_at`, privateCaseIds
        );
        if (user.role === 'Litigant') {
          const ownIds = caseRows.filter((r) =>
            r.filer_uid === user.firebase_uid).map((r) => r.case_id as string);
          if (ownIds.length) {
            [interests] = await mysqlPool.execute<RowDataPacket[]>(
              `SELECT case_id AS caseId,lawyer_uid AS lawyerUid,litigant_uid AS litigantUid,
                lawyer_name AS lawyerName,bar_council_id AS barCouncilId,district,specialization,note,created_at AS createdAt
               FROM lawyer_interests WHERE case_id IN (${ownIds.map(() => '?').join(',')}) ORDER BY created_at DESC`, ownIds
            );
          }
        } else if (user.role === 'Lawyer') {
          [interests] = await mysqlPool.execute<RowDataPacket[]>(
            'SELECT case_id AS caseId,lawyer_uid AS lawyerUid,litigant_uid AS litigantUid,lawyer_name AS lawyerName,bar_council_id AS barCouncilId,district,specialization,note,created_at AS createdAt FROM lawyer_interests WHERE lawyer_uid=?',
            [user.firebase_uid]
          );
        }
      }
      const [notifications] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT notification_id AS id,target_uid AS targetUid,sender_uid AS senderUid,case_id AS caseId,
          title,message,is_read AS \`read\`,created_at AS createdAt FROM notifications
         WHERE target_uid=? ORDER BY created_at DESC LIMIT 200`, [user.firebase_uid]
      );
      const [ratingRows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT lawyer_uid AS lawyerUid,AVG(rating) AS avg,COUNT(*) AS count
         FROM case_ratings WHERE lawyer_uid IS NOT NULL GROUP BY lawyer_uid`
      );
      const mappedCases = caseRows.map((row) => ({
        id: row.case_id, trackingCode: row.tracking_code, title: row.title, description: row.description,
        district: row.district, districtCode: row.district_code, status: row.status, priority: row.priority,
        litigantUid: row.filer_uid, litigantId: row.filer_uid,
        officialUid: row.assigned_official_uid || '', officialId: row.assigned_official_uid || '',
        lawyerUid: row.assigned_lawyer_uid || '', lawyerId: row.assigned_lawyer_uid || '',
        rating: Number(row.rating) || null, ratingComment: row.rating_comment,
        createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString()
      }));
      const normalizedUsers = users.map((entry) => ({
        ...publicUser(entry),
        email: '',
        phone: null
      }));
      const profile = publicUser(user);
      const needsOnboarding = user.role !== 'Admin' && (!profile.name || String(profile.name).length < 2 ||
        !profile.role || String(profile.role).length === 0 || !profile.phone ||
        String(profile.phone).length < 6);
      res.json({
        profile, privateInfo: { phone: profile.phone, email: profile.email },
        users: normalizedUsers, cases: mappedCases,
        timeline: timeline.map((row) => ({ ...row, timestamp: new Date(row.timestamp).toISOString() })),
        evidence: evidence.map((row) => ({ ...row, uploadedBy: row.uploadedByName, verified: Boolean(row.verified) })),
        messages: messages.map((row) => ({ ...row, timestamp: new Date(row.timestamp).toISOString() })),
        lawyerInterests: interests.map((row) => ({ ...row, id: row.lawyerUid, createdAt: new Date(row.createdAt).toISOString() })),
        notifications: notifications.map((row) => ({ ...row, read: Boolean(row.read), createdAt: new Date(row.createdAt).toISOString() })),
        districts, ratingStats: ratingRows, needsOnboarding,
        auth: { emailVerified: Boolean(user.email_verified), provider: 'mysql' }
      });
    } catch (error) { next(error); }
  });

  app.put('/api/profile', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const body = isRecord(req.body) ? req.body : {};
      const name = text(body.name, 120), phone = text(body.phone, 32), district = text(body.district, 60);
      if (name.length < 2 || phone.length < 6) {
        res.status(400).json({ error: 'Name and phone number are required.' }); return;
      }
      const [districtRows] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT district_code FROM districts WHERE name=?', [district]
      );
      if (!districtRows[0]) { res.status(400).json({ error: 'Select a supported district.' }); return; }
      await transaction(async (connection) => {
        const [currentRows] = await connection.execute<UserRow[]>(
          'SELECT * FROM users WHERE firebase_uid=? FOR UPDATE', [user.firebase_uid]
        );
        const current = currentRows[0];
        const allowedRole = body.role === 'Lawyer' ? 'Lawyer' : 'Litigant';
        const canChooseRole = !current.phone && current.role === 'Litigant';
        const role = canChooseRole ? allowedRole : current.role;
        const isLawyer = role === 'Lawyer';
        const barId = isLawyer ? text(body.barCouncilId, 60) || current.bar_council_id : null;
        if (isLawyer && !barId) throw Object.assign(new Error('A Bar Council ID is required.'), { status: 400 });
        await connection.execute(
          `UPDATE users SET name=?,phone=?,district_code=?,role=?,bar_council_id=?,
            specialization=?,updated_at=UTC_TIMESTAMP(6) WHERE firebase_uid=?`,
          [name, phone, districtRows[0].district_code, role, barId,
            isLawyer ? text(body.specialization, 120) || 'General Practice' : null, user.firebase_uid]
        );
      });
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post('/api/cases', requireUser, upload.single('evidence'), async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      if (user.role !== 'Litigant') { res.status(403).json({ error: 'Only litigants can file a case.' }); return; }
      const title = text(req.body.title, 160), description = text(req.body.description, 4000);
      const district = text(req.body.district, 60);
      const priority = text(req.body.priority, 20);
      if (title.length < 6 || description.length < 20 || !['Low','Medium','High','Urgent'].includes(priority)) {
        res.status(400).json({ error: 'Provide a case title, description, and valid priority.' }); return;
      }
      const [districtRows] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT district_code FROM districts WHERE name=?', [district]
      );
      if (!districtRows[0]) { res.status(400).json({ error: 'Select a supported district.' }); return; }
      const file = (req.file || undefined) as UploadFile | undefined;
      const fileInfo = file ? validateFile(file) : undefined;
      const caseId = randomUUID();
      let trackingCode = '';
      await transaction(async (connection) => {
        for (let attempt = 0; attempt < 10; attempt += 1) {
          trackingCode = `JH-${new Date().getFullYear()}-${districtRows[0].district_code}-${String(randomInt(1000, 10000))}`;
          const [existing] = await connection.execute<RowDataPacket[]>(
            'SELECT case_id FROM cases WHERE tracking_code=?', [trackingCode]
          );
          if (!existing.length) break;
          trackingCode = '';
        }
        if (!trackingCode) throw new Error('Unable to allocate a unique tracking code.');
        await connection.execute(
          `INSERT INTO cases (case_id,tracking_code,title,description,district_code,status,priority,filer_uid)
           VALUES (?,?,?,?,?,'Filed',?,?)`,
          [caseId, trackingCode, title, description, districtRows[0].district_code, priority, user.firebase_uid]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Case Filed',?)`,
          [randomUUID(), caseId, user.firebase_uid, user.name, user.role,
            `Filed new ${priority.toLowerCase()} priority case in ${district}.`]
        );
        if (file && fileInfo) {
          await connection.execute(
            `INSERT INTO case_evidence
             (evidence_id,case_id,file_name,file_type,file_size_bytes,content,content_type,uploaded_by_uid,uploaded_by_name)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [randomUUID(), caseId, text(file.originalname, 200), fileInfo.type, file.size,
              file.buffer, fileInfo.mime, user.firebase_uid, user.name]
          );
        }
      });
      res.status(201).json({ id: caseId, trackingCode });
    } catch (error) { next(error); }
  });

  app.patch('/api/cases/:caseId', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const result = await transaction(async (connection) => {
        const [rows] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE', [req.params.caseId]
        );
        const row = rows[0];
        if (!row || row.filer_uid !== user.firebase_uid) {
          throw Object.assign(new Error('Case not found or you are not its filer.'), { status: 404 });
        }
        if (row.status !== 'Filed' || row.assigned_lawyer_uid || row.assigned_official_uid) {
          throw Object.assign(new Error('Case details can only be edited while status is Filed and before assignment.'), { status: 409 });
        }
        const body = isRecord(req.body) ? req.body : {};
        const title = text(body.title, 160), description = text(body.description, 4000);
        const district = text(body.district, 60);
        if (title.length < 6 || description.length < 20) {
          throw Object.assign(new Error('Title must be at least 6 characters and description 20 characters.'), { status: 400 });
        }
        const [districts] = await connection.execute<RowDataPacket[]>(
          'SELECT district_code FROM districts WHERE name=?', [district]
        );
        if (!districts[0]) throw Object.assign(new Error('Select a supported district.'), { status: 400 });
        await connection.execute(
          'UPDATE cases SET title=?,description=?,district_code=?,updated_at=UTC_TIMESTAMP(6) WHERE case_id=?',
          [title, description, districts[0].district_code, row.case_id]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Case Details Updated','Filer updated title, description, or district.')`,
          [randomUUID(), row.case_id, user.firebase_uid, user.name, user.role]
        );
        return { ok: true };
      });
      res.json(result);
    } catch (error) { next(error); }
  });

  app.delete('/api/cases/:caseId', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      await transaction(async (connection) => {
        const [rows] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE', [req.params.caseId]
        );
        const row = rows[0];
        const owner = user.role === 'Admin' && Number(user.is_owner) === 1;
        if (!row || (!owner && row.filer_uid !== user.firebase_uid)) {
          throw Object.assign(new Error('Case not found or you are not authorized.'), { status: 404 });
        }
        if (!owner && (row.status !== 'Filed' || row.assigned_lawyer_uid || row.assigned_official_uid)) {
          throw Object.assign(new Error('Only unassigned cases in Filed status may be deleted by the filer.'), { status: 409 });
        }
        await writeAudit(connection, user.firebase_uid, owner ? 'admin.case.delete' : 'filer.case.delete',
          'case', row.case_id, { trackingCode: row.tracking_code, status: row.status });
        await connection.execute('DELETE FROM cases WHERE case_id=?', [row.case_id]);
      });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.post('/api/cases/:caseId/evidence', requireUser, upload.single('evidence'), async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const file = req.file as UploadFile | undefined;
      if (!file) { res.status(400).json({ error: 'Select an evidence file.' }); return; }
      const info = validateFile(file);
      const caseRow = await ensureParticipant(req.params.caseId, user);
      await transaction(async (connection) => {
        await connection.execute(
          `INSERT INTO case_evidence
            (evidence_id,case_id,file_name,file_type,file_size_bytes,content,content_type,uploaded_by_uid,uploaded_by_name)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [randomUUID(), req.params.caseId, text(file.originalname, 200), info.type, file.size,
            file.buffer, info.mime, user.firebase_uid, user.name]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Evidence Added',?)`,
          [randomUUID(), req.params.caseId, user.firebase_uid, user.name, user.role,
            `Attached ${text(file.originalname, 200)} (${Math.round(file.size / 1024)} KB).`]
        );
        await writeAudit(connection, user.firebase_uid, 'case.evidence.upload', 'case', req.params.caseId, { fileName: text(file.originalname, 200) });
      });
      res.status(201).json({ ok: true, trackingCode: caseRow.tracking_code });
    } catch (error) { next(error); }
  });

  app.get('/api/cases/:caseId/evidence/:evidenceId', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      await ensureParticipant(req.params.caseId, user);
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT file_name,content_type,content FROM case_evidence
         WHERE case_id=? AND evidence_id=?`, [req.params.caseId, req.params.evidenceId]
      );
      const row = rows[0];
      if (!row?.content) { res.status(404).json({ error: 'Evidence content not found.' }); return; }
      res.type(row.content_type as string);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(String(row.file_name))}`);
      res.send(row.content);
    } catch (error) { next(error); }
  });

  app.post('/api/cases/:caseId/interests', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      if (user.role !== 'Lawyer' || !user.verified) throw Object.assign(new Error('Only verified lawyers may express interest.'), { status: 403 });
      await transaction(async (connection) => {
        const [cases] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE', [req.params.caseId]
        );
        const c = cases[0];
        if (!c || c.assigned_lawyer_uid || ['Solved','Closed'].includes(c.status)) {
          throw Object.assign(new Error('This case is not open for lawyer interest.'), { status: 409 });
        }
        await connection.execute(
          `INSERT INTO lawyer_interests
           (case_id,lawyer_uid,litigant_uid,lawyer_name,bar_council_id,district,specialization,note)
           VALUES (?,?,?,?,?,?,?,?)`,
          [c.case_id, user.firebase_uid, c.filer_uid, user.name, user.bar_council_id || '',
            user.district, user.specialization || '', text(req.body?.note, 800)]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Expressed Interest',?)`,
          [randomUUID(), c.case_id, user.firebase_uid, user.name, user.role, text(req.body?.note, 1000)]
        );
        await connection.execute(
          `INSERT INTO notifications (notification_id,target_uid,sender_uid,case_id,title,message)
           VALUES (?,?,?,?,?,?)`,
          [randomUUID(), c.filer_uid, user.firebase_uid, c.case_id,
            `Lawyer interested in ${c.tracking_code}`, `${user.name} expressed interest in representing your case.`]
        );
      });
      res.status(201).json({ ok: true });
    } catch (error) { next(error); }
  });

  app.delete('/api/cases/:caseId/interests', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const [result] = await mysqlPool.execute<ResultSetHeader>(
        'DELETE FROM lawyer_interests WHERE case_id=? AND lawyer_uid=?', [req.params.caseId, user.firebase_uid]
      );
      if (!result.affectedRows) { res.status(404).json({ error: 'Interest not found.' }); return; }
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.post('/api/cases/:caseId/select-lawyer', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      await transaction(async (connection) => {
        const [cases] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE', [req.params.caseId]
        );
        const c = cases[0];
        if (!c || c.filer_uid !== user.firebase_uid || c.assigned_lawyer_uid ||
            ['Solved','Closed'].includes(c.status)) {
          throw Object.assign(new Error('You cannot select a lawyer for this case.'), { status: 403 });
        }
        const [lawyers] = await connection.execute<RowDataPacket[]>(
          `SELECT * FROM users WHERE firebase_uid=? AND role='Lawyer' AND verified=1`, [req.body?.lawyerId]
        );
        const lawyer = lawyers[0];
        if (!lawyer) throw Object.assign(new Error('Verified lawyer not found.'), { status: 404 });
        const [interest] = await connection.execute<RowDataPacket[]>(
          'SELECT 1 FROM lawyer_interests WHERE case_id=? AND lawyer_uid=?', [c.case_id, lawyer.firebase_uid]
        );
        if (!interest.length) throw Object.assign(new Error('The lawyer has not expressed interest in this case.'), { status: 403 });
        await connection.execute(
          `UPDATE cases SET assigned_lawyer_uid=?,status='In Progress',updated_at=UTC_TIMESTAMP(6)
           WHERE case_id=?`, [lawyer.firebase_uid, c.case_id]
        );
        await connection.execute(
          `INSERT INTO case_assignments (assignment_id,case_id,assignee_uid,assignee_role,assigned_by_uid,note)
           VALUES (?,?,?,'Lawyer',?,'Selected by the original filer')`,
          [randomUUID(), c.case_id, lawyer.firebase_uid, user.firebase_uid]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Selected Lawyer',?)`,
          [randomUUID(), c.case_id, user.firebase_uid, user.name, user.role, `Selected ${lawyer.name} as legal counsel.`]
        );
        await connection.execute(
          `INSERT INTO notifications (notification_id,target_uid,sender_uid,case_id,title,message)
           VALUES (?,?,?,?,?,?)`,
          [randomUUID(), lawyer.firebase_uid, user.firebase_uid, c.case_id,
            `Selected for ${c.tracking_code}`, `${user.name} selected you to represent "${c.title}".`]
        );
      });
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.patch('/api/cases/:caseId/status', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const status = text(req.body?.status, 40);
      if (!(VALID_STATUSES as readonly string[]).includes(status)) {
        res.status(400).json({ error: 'Select a valid case status.' }); return;
      }
      await transaction(async (connection) => {
        const [cases] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE', [req.params.caseId]
        );
        const c = cases[0];
        if (!c) throw Object.assign(new Error('Case not found.'), { status: 404 });
        const canUpdate = user.role === 'Admin' && Number(user.is_owner) === 1 ||
          user.role === 'Official' && c.assigned_official_uid === user.firebase_uid ||
          user.role === 'Lawyer' && c.assigned_lawyer_uid === user.firebase_uid && status === 'Solved';
        if (!canUpdate || c.status === 'Closed') {
          throw Object.assign(new Error('You may not change this case status.'), { status: 403 });
        }
        await connection.execute(
          'UPDATE cases SET status=?,updated_at=UTC_TIMESTAMP(6) WHERE case_id=?', [status,c.case_id]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,?,?)`,
          [randomUUID(),c.case_id,user.firebase_uid,user.name,user.role,`Status Updated to ${status}`,
            text(req.body?.remark,1000) || `Status updated to ${status}.`]
        );
        await connection.execute(
          `INSERT INTO notifications (notification_id,target_uid,sender_uid,case_id,title,message)
           VALUES (?,?,?,?,?,?)`,
          [randomUUID(), c.filer_uid, user.firebase_uid, c.case_id,
            `${c.tracking_code} status: ${status}`, `${user.name} updated case status to ${status}.`]
        );
      });
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post('/api/cases/:caseId/ratings', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const rating = Number(req.body?.rating);
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) { res.status(400).json({ error: 'Rating must be 1–5.' }); return; }
      await transaction(async (connection) => {
        const [rows] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE', [req.params.caseId]
        );
        const c = rows[0];
        if (!c || c.filer_uid !== user.firebase_uid || c.status !== 'Solved' || !c.assigned_lawyer_uid) {
          throw Object.assign(new Error('Only the original filer can rate the selected lawyer after resolution.'), { status: 403 });
        }
        await connection.execute(
          `INSERT INTO case_ratings (case_id,litigant_uid,lawyer_uid,rating,rating_comment)
           VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE rating=VALUES(rating),rating_comment=VALUES(rating_comment),created_at=UTC_TIMESTAMP(6)`,
          [c.case_id,user.firebase_uid,c.assigned_lawyer_uid,rating,text(req.body?.comment,1000)]
        );
        await connection.execute(
          'UPDATE cases SET rating=?,rating_comment=?,updated_at=UTC_TIMESTAMP(6) WHERE case_id=?',
          [rating,text(req.body?.comment,1000),c.case_id]
        );
        await connection.execute(
          `UPDATE users SET rating_sum=(SELECT COALESCE(SUM(rating),0) FROM case_ratings WHERE lawyer_uid=?),
            rating_count=(SELECT COUNT(*) FROM case_ratings WHERE lawyer_uid=?) WHERE firebase_uid=?`,
          [c.assigned_lawyer_uid,c.assigned_lawyer_uid,c.assigned_lawyer_uid]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Rating Submitted',?)`,
          [randomUUID(),c.case_id,user.firebase_uid,user.name,user.role,`Submitted ${rating}/5 rating.`]
        );
      });
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post('/api/cases/:caseId/messages', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const message = text(req.body?.message, 2000);
      if (!message) { res.status(400).json({ error: 'Message cannot be empty.' }); return; }
      const c = await ensureParticipant(req.params.caseId, user);
      await mysqlPool.execute(
        `INSERT INTO case_messages (message_id,case_id,sender_uid,sender_name,sender_role,message_text)
         VALUES (?,?,?,?,?,?)`,
        [randomUUID(),c.case_id,user.firebase_uid,user.name,user.role,message]
      );
      res.status(201).json({ ok: true });
    } catch (error) { next(error); }
  });

  app.patch('/api/notifications/:id/read', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const [result] = await mysqlPool.execute<ResultSetHeader>(
        'UPDATE notifications SET is_read=1 WHERE notification_id=? AND target_uid=?',
        [req.params.id,user.firebase_uid]
      );
      if (!result.affectedRows) { res.status(404).json({ error: 'Notification not found.' }); return; }
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post('/api/notifications/read-all', requireUser, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      await mysqlPool.execute('UPDATE notifications SET is_read=1 WHERE target_uid=? AND is_read=0', [user.firebase_uid]);
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.get('/api/admin/records', requireUser, requireOwner, async (_req, res, next) => {
    try {
      const [users] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT u.firebase_uid AS id,u.name,u.email,u.phone,u.role,u.verified,u.bar_council_id AS barCouncilId,
          u.specialization,u.designation,d.name AS district,u.created_at AS createdAt
         FROM users u JOIN districts d ON d.district_code=u.district_code ORDER BY u.created_at DESC`
      );
      const [cases] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT c.case_id AS id,c.tracking_code AS trackingCode,c.status,c.priority,c.title,d.name AS district,
          c.created_at AS createdAt FROM cases c JOIN districts d ON d.district_code=c.district_code ORDER BY c.created_at DESC`
      );
      const [audit] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT audit_id AS id,actor_uid AS actorUid,action,target_type AS targetType,target_id AS targetId,details,created_at AS createdAt FROM audit_logs ORDER BY created_at DESC LIMIT 500'
      );
      res.json({ users,cases,audit });
    } catch (error) { next(error); }
  });

  app.post('/api/admin/lawyers/:uid/verify', requireUser, requireOwner, async (req, res, next) => {
    try {
      const user = requireCurrentUser(req as AuthedRequest);
      const verified = req.body?.verified === true;
      await transaction(async (connection) => {
        const [result] = await connection.execute<ResultSetHeader>(
          `UPDATE users SET verified=?,updated_at=UTC_TIMESTAMP(6)
           WHERE firebase_uid=? AND role='Lawyer'`, [verified ? 1 : 0, req.params.uid]
        );
        if (!result.affectedRows) throw Object.assign(new Error('Lawyer not found.'), { status: 404 });
        await connection.execute(
          `INSERT INTO notifications (notification_id,target_uid,sender_uid,title,message)
           VALUES (?,?,?,?,?)`,
          [randomUUID(),req.params.uid,user.firebase_uid,
            verified ? 'Bar Council verification approved' : 'Lawyer verification revoked',
            verified ? 'Your advocate account is verified.' : 'Your advocate verification was paused by Admin.']
        );
        await writeAudit(connection,user.firebase_uid,'admin.lawyer.verify','user',req.params.uid,{verified});
      });
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post('/api/admin/officials/:uid/promote', requireUser, requireOwner, async (req, res, next) => {
    try {
      const actor = requireCurrentUser(req as AuthedRequest);
      const district = text(req.body?.district,60), designation = text(req.body?.designation,120);
      const [districtRows] = await mysqlPool.execute<RowDataPacket[]>(
        'SELECT district_code FROM districts WHERE name=?',[district]
      );
      if (!districtRows[0]) { res.status(400).json({error:'Select a supported district.'}); return; }
      await transaction(async (connection) => {
        const [result] = await connection.execute<ResultSetHeader>(
          `UPDATE users SET role='Official',district_code=?,designation=?,verified=1,updated_at=UTC_TIMESTAMP(6)
           WHERE firebase_uid=? AND role IN ('Litigant','Lawyer')`,
          [districtRows[0].district_code,designation || `District Legal Aid Officer, ${district}`,req.params.uid]
        );
        if (!result.affectedRows) throw Object.assign(new Error('Only an existing public account can be promoted.'),{status:404});
        await writeAudit(connection,actor.firebase_uid,'admin.official.promote','user',req.params.uid,{district,designation});
      });
      res.json({ok:true});
    } catch(error) { next(error); }
  });

  app.post('/api/admin/cases/:caseId/assign-official', requireUser, requireOwner, async (req, res, next) => {
    try {
      const actor = requireCurrentUser(req as AuthedRequest);
      await transaction(async (connection) => {
        const [cases] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM cases WHERE case_id=? FOR UPDATE',[req.params.caseId]
        );
        const c=cases[0];
        if (c && ['Solved', 'Closed'].includes(c.status)) {
          throw Object.assign(new Error('Solved or closed cases cannot be reassigned.'), { status: 409 });
        }
        const [officials]=await connection.execute<RowDataPacket[]>(
          `SELECT u.*,d.name AS district FROM users u JOIN districts d ON d.district_code=u.district_code
           WHERE u.firebase_uid=? AND u.role='Official'`,[req.body?.officialId]
        );
        const official=officials[0];
        if(!c||!official) throw Object.assign(new Error('Case or Official was not found.'),{status:404});
        if(official.district!==c.district_code && official.district_code!==c.district_code) {
          throw Object.assign(new Error('Official must belong to the case district.'),{status:400});
        }
        await connection.execute(
          `UPDATE case_assignments SET is_active=0 WHERE case_id=? AND assignee_role='Official' AND is_active=1`,[c.case_id]
        );
        await connection.execute(
          'UPDATE cases SET assigned_official_uid=?,status=IF(status="Filed","Assigned",status),updated_at=UTC_TIMESTAMP(6) WHERE case_id=?',
          [official.firebase_uid,c.case_id]
        );
        await connection.execute(
          `INSERT INTO case_assignments (assignment_id,case_id,assignee_uid,assignee_role,assigned_by_uid,note)
           VALUES (?,?,?,'Official',?,?)`,
          [randomUUID(),c.case_id,official.firebase_uid,actor.firebase_uid,text(req.body?.note,1000)]
        );
        await connection.execute(
          `INSERT INTO case_timeline (event_id,case_id,actor_uid,actor_name,actor_role,action,note)
           VALUES (?,?,?,?,?,'Official Assigned',?)`,
          [randomUUID(),c.case_id,actor.firebase_uid,actor.name,'Admin',`Assigned ${official.name}. ${text(req.body?.note,800)}`]
        );
        for (const [target,title,message] of [
          [official.firebase_uid,`Assigned to ${c.tracking_code}`,`You were assigned to review "${c.title}".`],
          [c.filer_uid,`Official assigned to ${c.tracking_code}`,`${official.name} is now assigned to this case.`]
        ]) {
          await connection.execute(
            'INSERT INTO notifications (notification_id,target_uid,sender_uid,case_id,title,message) VALUES (?,?,?,?,?,?)',
            [randomUUID(),target,actor.firebase_uid,c.case_id,title,message]
          );
        }
        await writeAudit(connection,actor.firebase_uid,'admin.case.assign_official','case',c.case_id,{officialUid:official.firebase_uid});
      });
      res.json({ok:true});
    } catch(error) { next(error); }
  });
}

