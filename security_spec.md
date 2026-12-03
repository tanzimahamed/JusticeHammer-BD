# JusticeHammer-BD Security Specification

## Identity and sessions

- The backend is the only component with database credentials. Passwords are bcrypt-hashed before storage in `auth_identities`; plaintext is never persisted.
- Login sessions use cryptographically random opaque cookies. Only a SHA-256 digest is stored in `auth_sessions`; cookies are HttpOnly, SameSite=Strict, and Secure in production. Sessions persist across server restarts and expire after 30 days.
- State-changing requests require matching double-submit CSRF cookie and header values. The no-store token endpoint reuses a valid current cookie token; clients fetch it before mutations and retry at most once only after the middleware's explicit CSRF rejection. Auth routes are rate-limited. User-facing errors do not reveal whether an email address exists during reset requests.
- Verification and reset tokens are random, single-use, time-limited, and stored as hashes in `auth_tokens`.
- Email-verification GET links only display a confirmation page; a CSRF-protected POST consumes the token. Token creation and expiry checks use UTC database timestamps, and verification tokens expire after 24 hours.
- Password-reset GET links only display the reset form; a CSRF-protected POST validates both password fields and atomically updates the password, consumes active reset tokens, and revokes existing sessions. Reset tokens expire after one hour, are stored as SHA-256 hashes with UTC timestamps, and a new request invalidates earlier reset links.
- Production verification and reset URLs are generated from HTTPS `APP_URL`; token values are never written to application logs.
- Password-reset requests are rate-limited and return the same success response whether or not a password account exists for the submitted email. Verification and reset email use the explicitly configured SMTP, Brevo, or Gmail API provider; development-only links are never written to logs.
- Brevo delivery uses HTTPS and sends its API key only in the `api-key` request header. Gmail API credentials are isolated from Google Sign In credentials; Gmail refresh/access tokens are held only in server memory/request headers and are never logged.
- Email logs contain only provider, purpose, outcome, and sanitized error codes—never recipient addresses, API keys, OAuth credentials/tokens, passwords, message bodies, or verification/reset tokens. Revoked or invalid Gmail refresh tokens fail closed; email verification is never bypassed.
- Google OAuth uses a server-side authorization-code exchange and validates the callback state. Google client secrets remain server-side.

## Roles and authorization

- Public self-registration is limited to Litigant and Lawyer. New Lawyers are unverified until the owner Admin approves them.
- Official promotion, lawyer verification, case assignment, and administrative deletion require the owner Admin grant in `admin_grants`; a client-supplied role is never sufficient.
- The interactive bootstrap script creates the initial owner only when no Admin or owner grant exists. It never writes a hard-coded account or password.
- Protected API routes authenticate from the MySQL session cookie. SQL values use bound parameters; dynamic `IN` placeholders are generated only from server-owned array lengths.
- Notifications are queried and updated by the authenticated target UID. Private case messages, timeline, and evidence are scoped to the filer and assigned participants.

## Case lifecycle and evidence

- Case create/update/delete, assignment, lawyer interest, status changes, ratings, messages, and notifications are validated and authorized on the backend.
- Filers can edit only while a case is `Filed` and unassigned; filers can delete only their own unassigned `Filed` cases. The owner Admin can delete cases through an audited endpoint.
- `Closed` is terminal for participant status updates. Ratings are accepted only from the original filer after `Solved`, for the selected lawyer.
- Evidence accepts only PDF, JPG/JPEG, and PNG signatures that match the declared content type and filename extension, with a 5 MB maximum. File bytes and metadata are stored together in MySQL. Downloads require filer or active case assignment authorization.
- Evidence verification is intentionally not required and is not exposed as an administrative action.

## Database and operations

- The root `.env` is ignored by Git; `.env.example` contains placeholders only. Never log database credentials, password hashes, session cookies, or verification/reset tokens in production.
- Schema changes are versioned and additive. Do not drop existing tables, truncate tables, or delete existing data as part of migrations.
- Audit entries record owner bootstrap and privileged case, lawyer, and official administration actions.
- Health checks execute a real `SELECT 1` against MySQL and return a non-success status when the database is unavailable.
- TLS termination is required in production so session cookies can be marked Secure. Set `TRUST_PROXY=true` only when deployed behind a trusted reverse proxy.

## Migration boundary

The active application uses MySQL and has no Firebase or Supabase client or rules/configuration. This cleanup does not remove remote records. Any required legacy Firebase export must be independently backed up, reviewed, and reconciled with `users`, `cases`, and their related MySQL tables before remote retirement. The historical `firebase_uid` column name remains in the MySQL schema for compatibility.
