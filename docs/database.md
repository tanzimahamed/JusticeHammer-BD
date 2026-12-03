# JusticeHammer-BD MySQL schema

The application stores all account, case, evidence, message, assignment, notification, and audit data in MySQL. The default database name is `justicehammer_bd`; database selection is controlled by `DB_NAME` or Railway's `MYSQLDATABASE`.

The schema is split by version:

- `sql/000_base_schema.sql`: 15 application tables and the `schema_migrations` ledger. All tables use InnoDB and `utf8mb4`. It is DDL-only, contains no `DROP` statements or application records, and uses `CREATE TABLE IF NOT EXISTS`.
- `sql/001_mysql_application.sql`: nullable evidence `MEDIUMBLOB`, supporting indexes, and `audit_logs`.
- `sql/002_district_reference_data.sql`: 12 public district reference rows, inserted with `INSERT IGNORE`.

Use `npm run migrate`; do not execute the SQL files directly. The runner checks `information_schema`, refuses to apply a base schema to a non-empty database missing baseline tables, validates existing migration objects, and records successful versions. It does not delete or rewrite user records. If an existing email duplicate prevents the unique email index, migration stops and reports the database error; do not delete or merge users to bypass it.

## Tables and columns

The base schema has the 15 application tables below plus `schema_migrations`. Migration 001 adds `audit_logs`, bringing the initialized schema to 17 tables.

| Table | Columns |
|---|---|
| `districts` | `district_code`, `name`, `division` |
| `users` | `firebase_uid`, `name`, `email`, `phone`, `nid_last4`, `role`, `district_code`, `verified`, `bar_council_id`, `specialization`, `designation`, `rating_sum`, `rating_count`, `created_at`, `updated_at` |
| `user_auth` | `user_uid`, `email_verified`, `email_verified_at`, `created_at`, `updated_at` |
| `auth_identities` | `provider`, `provider_subject`, `user_uid`, `password_hash`, `password_reset_required`, `created_at`, `updated_at` |
| `auth_sessions` | `session_hash`, `user_uid`, `session_data`, `expires_at`, `created_at` |
| `auth_tokens` | `token_hash`, `user_uid`, `purpose`, `expires_at`, `consumed_at`, `created_at` |
| `admin_grants` | `user_uid`, `granted_by_uid`, `created_at` |
| `cases` | `case_id`, `tracking_code`, `title`, `description`, `district_code`, `status`, `priority`, `filer_uid`, `assigned_lawyer_uid`, `assigned_official_uid`, `rating`, `rating_comment`, `created_at`, `updated_at` |
| `case_assignments` | `assignment_id`, `case_id`, `assignee_uid`, `assignee_role`, `assigned_by_uid`, `note`, `is_active`, generated `active_role`, `created_at` |
| `case_timeline` | `event_id`, `case_id`, `actor_uid`, `actor_name`, `actor_role`, `action`, `note`, `created_at` |
| `case_evidence` | `evidence_id`, `case_id`, `file_name`, `file_type`, `file_size_bytes`, `storage_path`, `content_type`, `uploaded_by_uid`, `uploaded_by_name`, `verified`, `created_at`; migration 001 adds nullable `content MEDIUMBLOB` |
| `case_messages` | `message_id`, `case_id`, `sender_uid`, `sender_name`, `sender_role`, `message_text`, `created_at` |
| `lawyer_interests` | `case_id`, `lawyer_uid`, `litigant_uid`, `lawyer_name`, `bar_council_id`, `district`, `specialization`, `note`, `created_at` |
| `case_ratings` | `case_id`, `litigant_uid`, `lawyer_uid`, `rating`, `rating_comment`, `created_at` |
| `notifications` | `notification_id`, `target_uid`, `sender_uid`, `case_id`, `title`, `message`, `is_read`, `created_at` |
| `schema_migrations` | `version`, `applied_at` |
| `audit_logs` | `audit_id`, `actor_uid`, `action`, `target_type`, `target_id`, `details`, `created_at` |

`firebase_uid` is a retained legacy-named MySQL user identifier; the active application does not connect to Firebase. Archived Firebase integration files and Google AI Studio metadata are not part of the project. `password_hash` stores bcrypt hashes, while session and token tables store hashes rather than raw credentials/tokens. The base export contains table definitions only—no users, passwords, authentication tokens, cases, or credentials.

## Keys, indexes, foreign keys, and checks

| Table | Primary key | Unique/index definitions | Foreign keys and other constraints |
|---|---|---|---|
| `districts` | `district_code` | Unique `uq_districts_name(name)` | — |
| `users` | `firebase_uid` | Migration 001: unique `uq_users_email(email)` and `idx_users_role_district(role,district_code)`; base: `fk_users_district(district_code)` index | `district_code` → `districts.district_code`, delete restricted, update cascades |
| `user_auth` | `user_uid` | — | `user_uid` → `users.firebase_uid`, delete cascades, update cascades |
| `auth_identities` | `(provider, provider_subject)` | Unique `uq_auth_identity_user_provider(user_uid,provider)` | `user_uid` → `users.firebase_uid`, delete cascades, update cascades |
| `auth_sessions` | `session_hash` | `idx_auth_sessions_expiry(expires_at)`, `idx_auth_sessions_user(user_uid)` | `user_uid` → `users.firebase_uid`, delete cascades, update cascades |
| `auth_tokens` | `token_hash` | `idx_auth_tokens_user_purpose(user_uid,purpose,expires_at)` | `user_uid` → `users.firebase_uid`, delete cascades, update cascades |
| `admin_grants` | `user_uid` | `fk_admin_grants_granted_by(granted_by_uid)` | `user_uid` → `users.firebase_uid`, delete cascades; `granted_by_uid` → users, delete sets null; both update cascade |
| `cases` | `case_id` | Unique `uq_cases_tracking_code(tracking_code)`; indexes on `district_code`, `filer_uid`, `assigned_lawyer_uid`, `assigned_official_uid`; migration 001: `idx_cases_status_priority(status,priority)` | District and user references; filer/assignee deletes restricted; updates cascade. Checks: description length ≤ 4000; tracking code matches the `JH-YYYY-XXX-NNNN` pattern. |
| `case_assignments` | `assignment_id` | Unique `(case_id, active_role)`; `idx_case_assignments_assignee(assignee_uid,assignee_role)`; index on `assigned_by_uid` | Case deletes cascade; assignee deletes restricted; assigned-by deletes set null; updates cascade |
| `case_timeline` | `event_id` | `idx_case_timeline_case(case_id,created_at)`; actor index | Case deletes cascade; actor deletes restricted; updates cascade |
| `case_evidence` | `evidence_id` | `idx_case_evidence_case(case_id,created_at)`; uploader index | Case deletes cascade; uploader deletes restricted; updates cascade. Check: file size is 1–5,242,880 bytes. |
| `case_messages` | `message_id` | `idx_case_messages_case(case_id,created_at)`; sender index | Case deletes cascade; sender deletes restricted; updates cascade |
| `lawyer_interests` | `(case_id, lawyer_uid)` | Lawyer and litigant indexes | Case and lawyer deletes cascade; litigant deletes restricted; updates cascade |
| `case_ratings` | `case_id` | Lawyer and litigant indexes | Case deletes cascade; lawyer deletes set null; litigant deletes restricted; updates cascade. Check: rating is 1–5. |
| `notifications` | `notification_id` | `idx_notifications_target(target_uid,is_read,created_at)`, `idx_notifications_case(case_id)`; sender index | Case deletes set null; sender deletes restricted; target deletes cascade; updates cascade |
| `schema_migrations` | `version` | — | — |
| `audit_logs` | `audit_id` | `idx_audit_logs_actor(actor_uid,created_at)`, `idx_audit_logs_target(target_type,target_id,created_at)` | `actor_uid` → `users.firebase_uid`, delete sets null, update cascades |

All foreign-key column definitions in the export use matching types/collations. MySQL 8.0 is required for the exported check constraints, generated `active_role` column, JSON fields, and `utf8mb4_0900_as_cs` identifiers.

## District reference data

Migration 002 inserts these non-sensitive code/name/division tuples without overwriting existing rows:

`DHK/Dhaka/Dhaka`, `CTG/Chattogram/Chattogram`, `RAJ/Rajshahi/Rajshahi`, `KHL/Khulna/Khulna`, `SYL/Sylhet/Sylhet`, `BAR/Barishal/Barishal`, `RNG/Rangpur/Rangpur`, `MYM/Mymensingh/Mymensingh`, `COM/Cumilla/Chattogram`, `NAR/Narayanganj/Dhaka`, `GAZ/Gazipur/Dhaka`, `BOG/Bogura/Rajshahi`.

The runner verifies that these codes resolve to the expected names/divisions. A conflicting existing row stops the migration for manual review rather than replacing that row.

## Initialization and idempotence

`npm run migrate` uses `DB_NAME` or `MYSQLDATABASE`.

- If the database is absent, the runner only creates it when `DB_CREATE_DATABASE=true`; the MySQL account must have `CREATE DATABASE` permission.
- If the database has no tables, the runner applies the non-destructive base DDL, then migrations 001 and 002.
- If the database is non-empty, the runner requires all 15 baseline application tables and refuses to apply a base schema to an incomplete database.
- Each migration checks the required column, index, table, constraint, and seed values before applying missing objects. Existing mismatched definitions fail explicitly.
- Running the command repeatedly verifies schema and seed data and does not duplicate indexes, columns, tables, or district rows.

To test initialization without touching `justicehammer_bd`, use a dedicated database such as `justicehammer_test`, confirm it has no tables, run `npm run migrate` twice with `DB_NAME=justicehammer_test`, and inspect `information_schema` and `schema_migrations`. Do not drop or reset a database as part of routine deployment.

## Recommended four-member work division

The file sets are independent and non-overlapping. Agree on the frontend API shape and environment contract before parallel work.

| Member | Work area | Exact files | Dependencies |
|---|---|---|---|
| 1 | Browser UI, accessibility, and presentation | `src/app.js`, `src/main.js`, `src/ui/components.js`, `src/ui/charts.js`, `src/styles/app.css`, `src/views/authView.js`, `src/views/litigantViews.js`, `src/views/caseDetailsView.js`, `src/views/lawyerView.js`, `src/views/officialView.js`, `src/views/adminViews.js`, `index.html` | Existing frontend state/API contract from Member 2; preserve current visual design unless approved. |
| 2 | Frontend state, API client, and role workflows | `src/api/client.js`, `src/state/appState.js`, `src/data/referenceData.js` | Existing backend API contract from Member 3. |
| 3 | Express API, authentication, and authorization | `server.ts`, `src/server/api.ts`, `src/server/mysqlPool.ts` | Existing MySQL schema and Member 4's environment/deployment contract. |
| 4 | Database operations, deployment, documentation, and validation | `sql/000_base_schema.sql`, `sql/001_mysql_application.sql`, `sql/002_district_reference_data.sql`, `scripts/migrate.mjs`, `scripts/create-owner-admin.mjs`, `.env.example`, `.gitignore`, `railway.json`, `package.json`, `package-lock.json`, `README.md`, `docs/database.md` | Preserve existing records; coordinate API and connection contracts with Members 2–3. |
