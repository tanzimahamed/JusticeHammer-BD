# JusticeHammer-BD

### Digital Complaint and Case Management System | DBMS Academic Project

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Railway-635bff)](https://justicehammer-bd-production.up.railway.app)
![Database](https://img.shields.io/badge/Database-MySQL%208%2B-4479a1)
![Backend](https://img.shields.io/badge/Backend-Express.js-222222)
![Frontend](https://img.shields.io/badge/Frontend-Vite%20%2B%20Bootstrap-7952b3)

JusticeHammer-BD is a web-based complaint and case management platform designed for an academic Database Management Systems project in Bangladesh. It connects litigants, lawyers, officials and an administrator through a central relational database. Users can submit complaints, provide evidence, track case progress, communicate with authorized participants and rate lawyers after a case is solved.

The application uses **MySQL as its only application data store**, including user accounts, authentication records, complaint information and uploaded evidence. The browser communicates with an Express API, while the application and MySQL database are hosted on Railway.

> Academic prototype: this project is not an official government or court service and does not provide legal advice. Use fictional test records for demonstrations.

## Table of Contents

- [Project Objectives](#project-objectives)
- [Live Application](#live-application)
- [Features and User Roles](#features-and-user-roles)
- [Case Management Workflow](#case-management-workflow)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Database Design](#database-design)
- [Repository Structure](#repository-structure)
- [API Overview](#api-overview)
- [Installation and Configuration](#installation-and-configuration)
- [Railway Deployment](#railway-deployment)
- [Testing and Database Demonstration](#testing-and-database-demonstration)
- [Security and Privacy](#security-and-privacy)
- [Team Members and Work Contribution](#team-members-and-work-contribution)
- [Limitations and Future Improvements](#limitations-and-future-improvements)

## Project Objectives

- Digitize complaint filing and case tracking through one web application.
- Implement role-based access for litigants, lawyers, officials and administrators.
- Demonstrate relational database design using primary keys, foreign keys, constraints, indexes and SQL queries.
- Preserve account, complaint and evidence data across browser sessions and application restarts.
- Support secure account authentication, email verification and password recovery.
- Provide a practical full-stack DBMS demonstration with a hosted MySQL database.

## Live Application

| Resource | Link |
| --- | --- |
| Live website | [Open JusticeHammer-BD](https://justicehammer-bd-production.up.railway.app) |
| Database health endpoint | [API health](https://justicehammer-bd-production.up.railway.app/api/health) |
| Source repository | [GitHub](https://github.com/samiul242-50-049-star/JusticeHammer-BD) |

The website can be accessed without a local MySQL installation or SSH tunnel. A Railway tunnel is needed only when connecting a local database client to the private hosted database. Availability depends on the active hosting service and its configuration. Repository access requires authorization while the repository is private.

## Features and User Roles

| Role | Main capabilities |
| --- | --- |
| **Litigant** | Register and verify an account, file complaints, upload evidence, review lawyer interests, select a lawyer, follow case progress, exchange authorized messages and rate the selected lawyer after the case is solved. |
| **Lawyer** | Register, await administrator verification, express or withdraw interest in cases, access assigned cases and authorized evidence, communicate and update case progress where permitted. |
| **Official** | Access assigned cases, review authorized case information and evidence, communicate and update permitted case statuses. Official status is granted by the owner administrator. |
| **Admin** | Manage administrative records, verify lawyers, promote officials, assign officials and perform authorized administrative case actions with audit logging. |

### Core modules

- **Authentication:** email/password registration and login, persistent sessions, email verification, password reset and optional Google OAuth sign-in.
- **Complaint management:** complaint title, description, district, priority, status and unique tracking code. The original filer may edit or delete an unassigned case while it is `Filed`.
- **Evidence:** PDF, JPG/JPEG and PNG uploads up to 5 MB, stored as binary content and metadata in MySQL. Access is restricted to the filer and authorized assigned participants. No evidence approval step is required.
- **Assignment:** lawyer interests, litigant lawyer selection, administrator official assignment and assignment history.
- **Communication:** case-scoped messages, notifications and timeline events.
- **Ratings:** one case-based rating of 1–5 by the original filer for the selected lawyer after `Solved`.
- **Administration:** owner-admin authorization, lawyer verification, official promotion and audit records.
- **District reference data:** 12 district entries seeded by a versioned migration.

## Case Management Workflow

```mermaid
flowchart TD
    A[Register and verify account] --> B[Litigant files complaint]
    B --> C[Case recorded in MySQL]
    B -. Optional .-> D[Upload evidence]
    C --> E[Verified lawyer expresses interest]
    E --> F[Litigant selects lawyer]
    C --> G[Admin may assign official]
    F --> H[Authorized case review and progress updates]
    G --> H
    H --> I[Case solved]
    I --> J[Original filer may rate selected lawyer]
    I --> K[Case closure]
```

Supported case statuses: `Filed`, `Assigned`, `Under Review`, `In Progress`, `Hearing Scheduled`, `Solved`, `Closed`. Priorities: `Low`, `Medium`, `High`, `Urgent`. The diagram illustrates a typical workflow, not a mandatory sequence of every permitted status transition. `Closed` is terminal for participant status updates.

## Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | HTML, CSS, JavaScript, Bootstrap, Bootstrap Icons | Browser UI and role-specific views |
| Visualization | Chart.js | Dashboard charts |
| Build tooling | Vite | Development middleware and production assets |
| Backend | Node.js, Express.js, TypeScript, tsx | HTTP API and business logic |
| Database | MySQL 8.0+, InnoDB, mysql2 | Relational storage, connection pooling and evidence BLOBs |
| Authentication | bcryptjs, server-side sessions, optional Google OAuth | Password hashing and account access |
| File handling | Multer | Evidence upload processing |
| Email | Nodemailer SMTP, Brevo API or Gmail API | Verification and password-reset messages |
| Hosting | Railway | Node service and hosted MySQL |
| Version control | Git and GitHub | Collaboration and source history |

## System Architecture

```mermaid
flowchart LR
    U[Litigant / Lawyer / Official / Admin] -->|HTTPS| F[Browser UI - Vite and Bootstrap]
    F -->|JSON API and uploads| B[Express API]
    B -->|mysql2 connection pool| M[(MySQL)]
    B -->|Verification and reset emails| E[Email provider]
    B <-->|Optional OAuth| G[Google Sign-In]
    subgraph Railway
      B
      M
    end
```

The frontend does not directly connect to MySQL. The backend validates sessions, permissions and inputs before executing database queries. In production, Express serves the compiled Vite assets; in development, it uses Vite middleware. Email providers deliver messages but do not replace MySQL as the application data store.

## Database Design

The initialized schema contains **17 tables**, including 15 baseline application tables, a migration ledger and an audit table. Tables use InnoDB and `utf8mb4`. The default local database is `justicehammer_bd`; the deployed Railway database is configured separately (the existing demonstration uses `railway`).

| Table | Purpose | Primary key |
| --- | --- | --- |
| `districts` | District reference data | `district_code` |
| `users` | User profiles, roles and lawyer details | `firebase_uid` |
| `user_auth` | Email verification metadata | `user_uid` |
| `auth_identities` | Password and Google authentication identities | `provider`, `provider_subject` |
| `auth_sessions` | Hashed session identifiers and expiry | `session_hash` |
| `auth_tokens` | Hashed verification and reset tokens | `token_hash` |
| `admin_grants` | Owner-admin permissions | `user_uid` |
| `cases` | Complaints, tracking, statuses and assignees | `case_id` |
| `case_assignments` | Lawyer and official assignment history | `assignment_id` |
| `case_timeline` | Case activity history | `event_id` |
| `case_evidence` | Evidence metadata and binary content | `evidence_id` |
| `case_messages` | Private case communication | `message_id` |
| `lawyer_interests` | Lawyer interest in complaints | `case_id`, `lawyer_uid` |
| `case_ratings` | Case-based lawyer rating | `case_id` |
| `notifications` | User-specific notifications | `notification_id` |
| `schema_migrations` | Applied migration versions | `version` |
| `audit_logs` | Privileged administrative actions | `audit_id` |

The legacy column name `firebase_uid` is a MySQL user identifier retained for compatibility. Firebase and Supabase are not active application dependencies.

### Entity relationships (simplified ER diagram)

```mermaid
erDiagram
    districts ||--o{ users : references
    districts ||--o{ cases : categorizes
    users ||--o| user_auth : verifies
    users ||--o{ auth_identities : authenticates
    users ||--o{ auth_sessions : owns
    users ||--o{ auth_tokens : receives
    users ||--o| admin_grants : receives
    users ||--o{ cases : files
    users |o--o{ cases : assigned_lawyer
    users |o--o{ cases : assigned_official
    cases ||--o{ case_assignments : includes
    users ||--o{ case_assignments : receives
    cases ||--o{ case_timeline : records
    cases ||--o{ case_evidence : contains
    cases ||--o{ case_messages : contains
    cases ||--o{ lawyer_interests : receives
    cases ||--o| case_ratings : receives
    users ||--o{ lawyer_interests : expresses
    users ||--o{ notifications : receives
    cases |o--o{ notifications : relates_to
    users |o--o{ audit_logs : performs
    schema_migrations {
        string version PK
        datetime applied_at
    }
```

The diagram focuses on core relationships; the complete schema includes additional user references, indexes, delete/update rules and checks. See [Database documentation](docs/database.md) for exact column definitions and keys.

### DBMS concepts implemented

- Primary keys, composite keys, foreign keys and referential integrity.
- Unique email addresses and case tracking codes.
- Generated `active_role` column and unique case/active-role constraint to prevent duplicate active assignments of the same role.
- Check constraints for evidence size, rating range and complaint tracking-code format.
- Indexed lookup columns, parameterized SQL and connection pooling.
- Binary evidence storage using `MEDIUMBLOB` and JSON fields where defined by the schema.
- Versioned, repeatable migrations and transactional operations for sensitive workflows.
- Demonstration queries using joins, grouping, aggregation and subqueries (see testing section).

### Migration files

| File | Purpose |
| --- | --- |
| [`000_base_schema.sql`](sql/000_base_schema.sql) | Base table definitions without application records |
| [`001_mysql_application.sql`](sql/001_mysql_application.sql) | Evidence content column, supporting indexes and audit logs |
| [`002_district_reference_data.sql`](sql/002_district_reference_data.sql) | 12 public district reference rows |

Always use `npm run migrate`. It verifies migration objects, records applied versions and refuses to initialize an incomplete non-empty database. It does not drop tables or delete existing application records.

## Repository Structure

```text
JusticeHammer-BD/
├── .env.example
├── .gitignore
├── README.md
├── docs/
│   └── database.md
├── index.html
├── package.json
├── package-lock.json
├── public/
│   └── favicon.ico
├── railway.json
├── security_spec.md
├── server.ts
├── tsconfig.json
├── vite.config.ts
├── scripts/
│   ├── create-owner-admin.mjs
│   ├── migrate.mjs
│   ├── csrfClient.test.mjs
│   ├── csrfServer.test.mjs
│   ├── emailDelivery.test.mjs
│   ├── googleOAuthDiagnostics.test.mjs
│   └── mysqlConnection.test.mjs
├── sql/
│   ├── 000_base_schema.sql
│   ├── 001_mysql_application.sql
│   └── 002_district_reference_data.sql
└── src/
    ├── app.js
    ├── main.js
    ├── api/
    │   └── client.js
    ├── data/
    │   └── referenceData.js
    ├── server/
    │   ├── api.ts
    │   ├── emailDelivery.mjs
    │   ├── googleOAuthDiagnostics.mjs
    │   ├── mysqlConnection.mjs
    │   └── mysqlPool.ts
    ├── state/
    │   └── appState.js
    ├── styles/
    │   └── app.css
    ├── ui/
    │   ├── charts.js
    │   └── components.js
    └── views/
        ├── adminViews.js
        ├── authView.js
        ├── caseDetailsView.js
        ├── lawyerView.js
        ├── litigantViews.js
        └── officialView.js
```

## API Overview

Representative routes from `src/server/api.ts`:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check database connectivity |
| GET | `/api/auth/csrf` | Retrieve CSRF token |
| POST | `/api/auth/register` | Register a permitted user role |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/session` | Retrieve current session |
| POST | `/api/auth/logout` | End session |
| POST | `/api/auth/verify-email` | Confirm email verification |
| POST | `/api/auth/resend-verification` | Request another verification email |
| POST | `/api/auth/password-reset` | Request password reset |
| POST | `/api/auth/password-reset/confirm` | Confirm new password |
| GET | `/api/auth/google/start` | Start optional Google OAuth |
| GET | `/api/state` | Retrieve authorized application state |
| PUT | `/api/profile` | Update user profile |
| POST | `/api/cases` | File complaint with optional evidence |
| PATCH / DELETE | `/api/cases/:caseId` | Edit or delete an eligible case |
| POST | `/api/cases/:caseId/evidence` | Upload evidence |
| GET | `/api/cases/:caseId/evidence/:evidenceId` | Download authorized evidence |
| POST / DELETE | `/api/cases/:caseId/interests` | Express or withdraw lawyer interest |
| POST | `/api/cases/:caseId/select-lawyer` | Select a lawyer |
| PATCH | `/api/cases/:caseId/status` | Update permitted case status |
| POST | `/api/cases/:caseId/messages` | Send case message |
| POST | `/api/cases/:caseId/ratings` | Submit rating |
| PATCH | `/api/notifications/:id/read` | Mark notification read |
| GET | `/api/admin/records` | Retrieve owner-admin records |
| POST | `/api/admin/lawyers/:uid/verify` | Verify lawyer |
| POST | `/api/admin/officials/:uid/promote` | Promote official |
| POST | `/api/admin/cases/:caseId/assign-official` | Assign official |

Protected routes require a valid session and appropriate authorization. State-changing requests also require CSRF protection.

## Installation and Configuration

### Prerequisites

- Node.js 20.19 or later and npm (use a version compatible with the locked dependencies).
- MySQL Server 8.0 or later for local development.
- Git and a code editor such as VS Code.
- Access to the private GitHub repository, if applicable.
- MySQL Workbench is optional for database inspection.

### 1. Clone the repository

```powershell
git clone https://github.com/tanzimahamed/JusticeHammer-BD.git
npm ci
```

### 2. Configure a local database

In your local MySQL client, create a development database if it does not exist:

```sql
CREATE DATABASE IF NOT EXISTS justicehammer_bd CHARACTER SET utf8mb4;
```

Copy the environment template:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with your own local credentials. Example (placeholders only):

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=justicehammer_bd
DB_SSL=false
DB_CREATE_DATABASE=false
PORT=3100
NODE_ENV=development
APP_URL=http://localhost:3100
TRUST_PROXY=false
```

Use a database account with permissions to initialize the development schema. Do not point development or destructive tests at production. If the database is missing and the account has permission to create it, `DB_CREATE_DATABASE=true` can be used for migration.

### 3. Initialize MySQL and bootstrap the owner

```powershell
npm run migrate
npm run create-owner-admin
```

The second command is a one-time interactive setup for a fresh database with no existing owner or Admin. It refuses to create another owner. Enter the password only at the hidden prompt; do not include it in the README, source code or command arguments.

### 4. Configure email and Google sign-in

See the sanitized [environment template](.env.example) for every variable.

| Configuration | Variables |
| --- | --- |
| MySQL | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_POOL_SIZE` |
| TLS | `DB_SSL`, `DB_SSL_CA` |
| Web server | `PORT`, `NODE_ENV`, `APP_URL`, `TRUST_PROXY` |
| Email provider | `EMAIL_PROVIDER=smtp`, `brevo` or `gmail_api` |
| SMTP | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` |
| Brevo | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` |
| Gmail API | `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL`, `GMAIL_SENDER_NAME` |
| Google sign-in (optional) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |

For local Gmail SMTP, use a Google app password rather than the normal Gmail password. For Gmail API delivery, authorize the sender for `https://www.googleapis.com/auth/gmail.send` and use credentials separate from Google sign-in. For Google sign-in, register the exact callback URI, e.g. `http://localhost:3100/api/auth/google/callback` for local use. Email verification and password-reset delivery require a valid email provider configuration.

### 5. Start the development server

```powershell
npm run dev
```

Open [http://localhost:3100](http://localhost:3100).

### Production build

```powershell
npm run lint
npm run build
npm start
```

Set `NODE_ENV=production` in the deployment environment. On Windows PowerShell, use `npm.cmd` instead of `npm` if execution policy blocks the npm PowerShell shim.

## Railway Deployment

The included [`railway.json`](railway.json) sets `npm run build`, `npm start`, `/api/health` and restart behavior. Deploy the GitHub repository as an application service and attach a MySQL service in the same Railway environment.

Use service-reference variables in the application service (replace `MySQL` if the service has a different name):

```text
MYSQLHOST=${{MySQL.MYSQLHOST}}
MYSQLPORT=${{MySQL.MYSQLPORT}}
MYSQLUSER=${{MySQL.MYSQLUSER}}
MYSQLPASSWORD=${{MySQL.MYSQLPASSWORD}}
MYSQLDATABASE=${{MySQL.MYSQLDATABASE}}
NODE_ENV=production
DB_CREATE_DATABASE=false
APP_URL=https://justicehammer-bd-production.up.railway.app
TRUST_PROXY=true
DB_SSL=true
```

Prefer verified MySQL TLS; provide `DB_SSL_CA` if a provider CA is needed. The code includes an explicit Railway-only private-network fallback (`DB_SSL=false` and `DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL=true`) for deployments where verified TLS cannot be established. This fallback is limited to production and a `*.railway.internal` host, and does not provide TLS encryption. Do not use it on public hosts or enable the local-development public-key retrieval option on Railway.

Set the email-provider and optional Google sign-in credentials using Railway service variables. For this live domain, the Google OAuth callback is `https://justicehammer-bd-production.up.railway.app/api/auth/google/callback`. Register that exact URI in the Google OAuth client.

Configure Railway's **pre-deploy command** as `npm run migrate` before serving requests. Bootstrap the initial owner only when needed on a new database. Verify the health endpoint and test with fictional accounts. Keep the database on persistent storage and configure backups independently of application deployment. Do not reset or drop tables during deployment.

## Testing and Database Demonstration

### Automated checks

```powershell
npm run lint
npm run build
node --test scripts/csrfClient.test.mjs scripts/csrfServer.test.mjs scripts/emailDelivery.test.mjs scripts/googleOAuthDiagnostics.test.mjs scripts/mysqlConnection.test.mjs
```

The repository contains focused tests for CSRF token handling, email delivery, OAuth diagnostics and MySQL connection security. A complete end-to-end integration test suite is not included. Run tests locally and record actual results rather than assuming they pass.

### Manual acceptance tests

| ID | Test | Expected result |
| --- | --- | --- |
| T01 | Register and verify email | Account and verification metadata persist |
| T02 | Login, logout, login again | Valid credentials work; data remains available |
| T03 | Password reset | New password works, old sessions are revoked |
| T04 | File a complaint with permitted evidence | Case, timeline and evidence records persist |
| T05 | Edit/delete an eligible complaint | Only the authorized filer can perform the action (owner-admin deletion is separate) |
| T06 | Verify lawyer and select lawyer | Authorized interest and assignment records appear |
| T07 | Assign official as owner admin | Assignment and audit records are created |
| T08 | Send message and read notification | Authorized users receive and read records |
| T09 | Solve case and submit rating | Valid rating is persisted for the selected lawyer |
| T10 | Attempt unauthorized case/evidence access | Backend rejects the request |
| T11 | Upload unsupported or oversized evidence | Invalid upload is rejected |
| T12 | Restart app and check stored data | Previously saved records remain available |

### Inspect the hosted database with MySQL Workbench (Windows)

After authorized Railway CLI login, project linking and SSH key setup, open a tunnel from the repository folder:

```powershell
railway.cmd connect MySQL --tunnel-only --port 13307
```

Keep the terminal open while using Workbench. Use Standard TCP/IP, hostname `127.0.0.1`, port `13307`, an authorized database username and its password, and schema `railway` for this deployment. Prefer a restricted read-only demonstration account rather than sharing root credentials. If the port is unavailable, select another free port and use that same port in Workbench. Never show connection secrets on screen or in screenshots.

### Sample read-only SQL queries

```sql
USE railway; -- For the hosted demonstration; use justicehammer_bd locally.
SHOW TABLES;
DESCRIBE cases;

-- Complaint records (avoid private descriptions and evidence during demos)
SELECT case_id, title, status, priority
FROM cases;

-- INNER JOIN: complaint and filer
SELECT c.title, u.name AS filer_name, c.status
FROM cases c
INNER JOIN users u ON c.filer_uid = u.firebase_uid;

-- LEFT JOIN: include cases without an assigned lawyer
SELECT c.title, u.name AS lawyer_name, c.status
FROM cases c
LEFT JOIN users u ON c.assigned_lawyer_uid = u.firebase_uid;

-- GROUP BY: users per role
SELECT role, COUNT(*) AS total_users
FROM users
GROUP BY role;

-- Subquery: users who have filed a complaint
SELECT name, role
FROM users
WHERE firebase_uid IN (SELECT filer_uid FROM cases);

-- Aggregation: average recorded lawyer rating
SELECT AVG(rating) AS average_rating
FROM case_ratings;

-- Database overview
SELECT
    (SELECT COUNT(*) FROM users) AS total_users,
    (SELECT COUNT(*) FROM cases) AS total_cases,
    (SELECT COUNT(*) FROM case_evidence) AS total_evidence,
    (SELECT COUNT(*) FROM case_assignments) AS total_assignments,
    (SELECT COUNT(*) FROM case_ratings) AS total_ratings;

-- Foreign-key relationships
SELECT TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND REFERENCED_TABLE_NAME IS NOT NULL;
```

For classroom demonstrations, use fictional accounts and display only non-sensitive columns. Do not display `auth_identities`, `auth_sessions`, `auth_tokens`, private message bodies or evidence contents.

## Security and Privacy

- Passwords are bcrypt-hashed. Session and verification/reset token identifiers are stored as hashes rather than raw tokens.
- Session cookies are HttpOnly, SameSite=Strict and Secure in production. Sessions expire after 30 days.
- CSRF checks protect state-changing requests; authentication routes are rate-limited.
- Verification tokens expire after 24 hours; password-reset tokens expire after one hour. Both are single-use.
- The backend enforces role and owner-admin grants, not client-supplied role values.
- SQL values are parameterized. Evidence is type- and size-checked and downloaded only through authorized routes.
- Case messages, timeline and notifications are scoped to authorized users; privileged actions are audited.
- Credentials stay in server environment variables. `.env` is excluded from Git. Production email links use HTTPS `APP_URL`.
- Use least-privilege database accounts, rotate exposed credentials and maintain regular database backups.

See [Security Specification](security_spec.md) for the detailed implementation policy. This is an academic project, not a claim of independent security certification.

## Team Members and Work Contribution

**Team size: 4 members.** The following is the proposed responsibility and file-ownership plan. Names are supplied by the team; complete the student IDs and GitHub usernames. Record only work each member genuinely performed. The planned workload is 30%, 30%, 20%, and 20% respectively; this is an allocation of upcoming work, not measured GitHub contribution or a claim of completed authorship. The numbering below follows the team's database-first allocation, which differs from the ordering in `docs/database.md` but uses the same general work areas.

| Member | Student name | Student ID | GitHub username | Assigned responsibility |
| --- | --- | --- | --- | --- |
| 01 | Md Samiul Haque | [242-50-049] | [samiulzj-maker] | Database design, MySQL and deployment |
| 02 | Tanzim Ahamed | [242-50-036] | [tanzimahamed] | Frontend and user interface |
| 03 | Najmul Islam | [242-50-037] | [Najmulislam-nj] | Backend, authentication and security |
| 04 | Shahadat Hossain | [242-50-034] | [sam7103] | API client, state management, testing and documentation |

### Member 01 — Md Samiul Haque: Database and deployment

**Branch:** `database`

- Review relational schema, keys, constraints and indexes across the 17 tables.
- Maintain migration and owner bootstrap scripts; verify data persistence.
- Configure MySQL connectivity, Railway deployment and database demonstration queries.
- Document database relationships and migration procedures.

**Assigned files:** `sql/`, `scripts/migrate.mjs`, `scripts/create-owner-admin.mjs`, `scripts/mysqlConnection.test.mjs`, `src/server/mysqlConnection.mjs`, `src/server/mysqlPool.ts`, `railway.json`, `.env.example`, `.gitignore`, `docs/database.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`.

### Member 02 — Tanzim Ahamed: Frontend and UI

**Branch:** `frontend-ui`

- Review role-specific pages, complaint forms and dashboard components.
- Improve responsive layout, navigation, accessible labels and user feedback.
- Validate form interactions and chart presentation.

**Assigned files:** `src/views/`, `src/ui/`, `src/styles/`, `src/app.js`, `src/main.js`, `index.html`, `public/`.

### Member 03 — Najmul Islam: Backend, authentication and security

**Branch:** `backend-auth`

- Review Express routes, complaint lifecycle and server-side authorization.
- Maintain login, registration, email verification, password recovery and optional Google OAuth.
- Validate evidence handling, role restrictions, case assignments and privileged operations.
- Review the security specification and coordinate database/API contract changes.

**Assigned files:** `server.ts`, `src/server/api.ts`, `src/server/emailDelivery.mjs`, `src/server/googleOAuthDiagnostics.mjs`, `security_spec.md`, `scripts/csrfServer.test.mjs`, `scripts/emailDelivery.test.mjs`, `scripts/googleOAuthDiagnostics.test.mjs`.

### Member 04 — Shahadat Hossain: API client, state, testing and documentation

**Branch:** `api-testing`

- Review API client requests, CSRF handling and frontend state management.
- Maintain reference data and client/server integration behavior.
- Run and improve focused tests, record actual acceptance-test outcomes, and maintain the README.

**Assigned files:** `src/api/`, `src/state/`, `src/data/`, `scripts/csrfClient.test.mjs`, `README.md`.

Member 01 maintains build configuration (`package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`); changes require team coordination. File assignments describe ownership for review and future work, not proof that a member originally authored those files.

### GitHub collaboration workflow

1. The repository owner invites the other three members as collaborators. Each accepts using their own GitHub account.
2. Each member clones the existing repository (or pulls the latest `main` if already cloned).
3. Each sets their own Git commit name and verified GitHub email or GitHub-provided noreply email.
4. Each creates a working branch, completes a real improvement, test or documentation task, stages only intended files, commits and pushes.
5. Each opens a pull request against `main`. The team reviews and tests changes before merging, preserving author attribution. Do not force-push or rewrite earlier history to fabricate contributions.

Example for the frontend member (substitute your own branch and file paths):

```powershell
git switch main
git pull origin main
git config user.name "Your Name"
git config user.email "Your verified GitHub email"
git switch -c frontend-ui
# Make and test an actual frontend improvement.
git status
git add src/styles/app.css
git diff --cached
git commit -m "Improve responsive layout for case dashboard"
git push -u origin frontend-ui
```

### Contribution evidence

- [Commit history](https://github.com/samiul242-50-049-star/JusticeHammer-BD/commits/main/)
- [Pull requests](https://github.com/samiul242-50-049-star/JusticeHammer-BD/pulls)
- [Contributors graph](https://github.com/samiul242-50-049-star/JusticeHammer-BD/graphs/contributors) (availability depends on repository visibility and GitHub plan)

Maintain a verified contribution log after each member completes work:

| Member | Actual completed task | Commit or PR link | Validation result |
| --- | --- | --- | --- |
| 01 | To be recorded | — | — |
| 02 | To be recorded | — | — |
| 03 | To be recorded | — | — |
| 04 | To be recorded | — | — |

## Limitations and Future Improvements

- Academic prototype; not connected to official courts or government systems.
- The current seed migration includes 12 district entries, rather than a nationwide district dataset.
- Evidence is limited to supported document/image types and 5 MB per file; database storage growth must be monitored.
- External email delivery and optional Google OAuth depend on correctly configured providers and valid credentials.
- Add comprehensive end-to-end tests, accessibility reviews, load testing and independent security review.
- Establish tested backup/restore procedures, operational monitoring and retention policies before any real-world use.

## Additional Documentation

- [Database schema and keys](docs/database.md)
- [Security specification](security_spec.md)
- [Environment configuration template](.env.example)
- [Railway configuration](railway.json)

---


## 👥 Project Team

This project was developed by a team of four
students as part of the Database Management Systems Project Course Project.

For team members, student IDs, and individual
responsibilities, see [TEAM.md](TEAM.md).
