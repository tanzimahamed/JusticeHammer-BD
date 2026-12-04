<div align="center">

# ⚖️ JusticeHammer-BD

### Digital Complaint and Case Management System

**Database Management Systems — Academic Project**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Railway-635BFF?style=for-the-badge&logo=railway)](https://justicehammer-bd-production.up.railway.app)
![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)

![Tests](https://img.shields.io/badge/Tests-26%2F26_Passed-success?style=flat-square)
![Database Tables](https://img.shields.io/badge/Database_Tables-17-blue?style=flat-square)
![Team](https://img.shields.io/badge/Team_Members-4-orange?style=flat-square)
![Build](https://img.shields.io/badge/Build-Passed-success?style=flat-square)
![GitHub contributors](https://img.shields.io/github/contributors/tanzimahamed/JusticeHammer-BD)
![GitHub last commit](https://img.shields.io/github/last-commit/tanzimahamed/JusticeHammer-BD)

[Live Application](https://justicehammer-bd-production.up.railway.app) •
[Source Code](https://github.com/tanzimahamed/JusticeHammer-BD) •
[Contributors](https://github.com/tanzimahamed/JusticeHammer-BD/graphs/contributors) •
[Project Team](#18-project-team)

</div>

---

## Table of Contents

| No. | Section |
|:---:|---|
| 01 | [Project Overview](#1-project-overview) |
| 02 | [Project Objectives](#2-project-objectives) |
| 03 | [Live Application](#3-live-application) |
| 04 | [Core Features](#4-core-features) |
| 05 | [User Roles](#5-user-roles) |
| 06 | [Technology Stack](#6-technology-stack) |
| 07 | [System Architecture](#7-system-architecture) |
| 08 | [Case Management Workflow](#8-case-management-workflow) |
| 09 | [Database Design](#9-database-design) |
| 10 | [Repository Structure](#10-repository-structure) |
| 11 | [REST API Overview](#11-rest-api-overview) |
| 12 | [Installation and Setup](#12-installation-and-setup) |
| 13 | [Cloud Deployment](#13-cloud-deployment) |
| 14 | [Database Connection and Demonstration](#14-database-connection-and-demonstration) |
| 15 | [SQL Query Demonstration](#15-sql-query-demonstration) |
| 16 | [Software Testing and Validation](#16-software-testing-and-validation) |
| 17 | [Security and Privacy](#17-security-and-privacy) |
| 18 | [Project Team](#18-project-team) |
| 19 | [GitHub Collaboration](#19-github-collaboration) |
| 20 | [Future Improvements](#20-future-improvements) |
| 21 | [Additional Documentation](#21-additional-documentation) |
| 22 | [Academic Disclaimer](#22-academic-disclaimer) |

---

## 1. Project Overview

JusticeHammer-BD is a full-stack, role-based digital complaint and case management platform developed as part of an academic Database Management Systems project in Bangladesh.

The platform connects litigants, lawyers, officials and administrators through a centralized relational database. It provides a structured digital environment for complaint submission, evidence management, lawyer selection, case assignment, progress tracking and communication.

The application uses MySQL as its only application data store, including user accounts, authentication records, complaint information, messages and uploaded evidence.

The frontend communicates with an Express REST API, while both the application server and MySQL database are hosted on Railway.

> JusticeHammer-BD is an academic prototype designed to demonstrate practical database management, full-stack application development and cloud deployment.

---

## 2. Project Objectives

- Digitize complaint submission and case management.
- Implement role-based authentication and authorization.
- Demonstrate relational database design and management.
- Ensure persistent and structured database storage.
- Improve communication between litigants, lawyers and officials.
- Implement authorized evidence management.
- Demonstrate practical SQL operations.
- Maintain database integrity through primary keys, foreign keys and constraints.
- Implement secure account authentication and password recovery.
- Demonstrate full-stack development and cloud deployment.

---

## 3. Live Application

| Resource | Access |
|---|---|
| Live Website | [Launch JusticeHammer-BD](https://justicehammer-bd-production.up.railway.app) |
| API Health | [Check Database Connectivity](https://justicehammer-bd-production.up.railway.app/api/health) |
| Source Code | [GitHub Repository](https://github.com/tanzimahamed/JusticeHammer-BD) |
| Contributors | [Team Contributions](https://github.com/tanzimahamed/JusticeHammer-BD/graphs/contributors) |
| Commit History | [View Development History](https://github.com/tanzimahamed/JusticeHammer-BD/commits/main/) |

The live application can be accessed through a web browser without installing a local MySQL server or running the project locally.

Availability depends on the active Railway hosting service.

---

## 4. Core Features

### Authentication and Account Management

- User registration and login.
- Email verification.
- Password recovery and reset.
- Optional Google OAuth authentication.
- Persistent user sessions.
- Role-based access control.

### Complaint Management

- Digital complaint submission.
- Unique complaint tracking codes.
- District-based complaint classification.
- Complaint priority selection.
- Authorized complaint editing and deletion.
- Case status tracking.

### Evidence Management

- PDF, JPG, JPEG and PNG support.
- Maximum evidence file size of 5 MB.
- Evidence metadata and binary storage in MySQL.
- Authorized evidence access and download.
- Evidence submission without a separate approval requirement.

### Lawyer and Official Management

- Lawyer registration and verification.
- Lawyer interest submission.
- Litigant-based lawyer selection.
- Administrator-controlled official assignment.
- Assignment history management.

### Communication and Tracking

- Case-based messaging.
- User notifications.
- Case activity timeline.
- Progress and status updates.
- Lawyer rating system.

### Administration

- Owner-admin authorization.
- Lawyer verification.
- Official promotion.
- Administrative case management.
- Audit logging.
- Administrative dashboard.

---

## 5. User Roles

| Role | Responsibilities |
|---|---|
| Litigant | Register, verify an account, submit complaints, upload evidence, select lawyers, track case progress and submit ratings. |
| Lawyer | Register, obtain verification, express interest in complaints, review assigned cases, access authorized evidence and update permitted case statuses. |
| Official | Review assigned complaints, communicate with authorized participants and perform permitted case management operations. |
| Administrator | Verify lawyers, manage official permissions, assign officials, review administrative records and supervise authorized administrative activities. |

Each role has specific permissions enforced by the backend.

---

## 6. Technology Stack

| Category | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| UI Framework | Bootstrap |
| Icons | Bootstrap Icons |
| Data Visualization | Chart.js |
| Build Tool | Vite |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| Backend Language | TypeScript |
| Database | MySQL 8.0+ |
| Database Engine | InnoDB |
| Database Driver | mysql2 |
| Password Security | bcryptjs |
| Authentication | Server-side sessions and Google OAuth |
| File Management | Multer |
| Email Services | Gmail API, SMTP, Brevo API |
| Cloud Hosting | Railway |
| Version Control | Git and GitHub |
| Development Environment | Visual Studio Code |
| Database Management | MySQL Workbench |

---

## 7. System Architecture

```mermaid
flowchart TD
    A[Litigant]
    B[Lawyer]
    C[Official]
    D[Administrator]

    A --> E[Frontend Application]
    B --> E
    C --> E
    D --> E

    E --> F[Express REST API]

    F --> G[Authentication and Authorization]
    F --> H[Case Management]
    F --> I[Evidence Management]
    F --> J[Communication]
    F --> K[Email Services]
    F --> L[Google OAuth]

    G --> M[(MySQL Database)]
    H --> M
    I --> M
    J --> M
```

### Architecture Description

The application follows a client-server architecture consisting of three primary layers.

| Layer | Description |
|---|---|
| Presentation Layer | User interfaces, forms, dashboards and visual components. |
| Application Layer | Express API, authentication, authorization and business logic. |
| Data Layer | MySQL database, relational tables, constraints and persistent storage. |

The browser does not communicate directly with the MySQL database. All database operations are performed through the backend API.

---

## 8. Case Management Workflow

```mermaid
flowchart TD
    A[User Registration] --> B[Email Verification]
    B --> C[User Login]
    C --> D[Complaint Submission]
    D --> E[Case Recorded in MySQL]
    D -. Optional .-> F[Evidence Upload]
    E --> G[Verified Lawyer Interest]
    G --> H[Litigant Selects Lawyer]
    E --> I[Optional Official Assignment]
    H --> J[Case Review]
    I --> J
    J --> K[Case Progress]
    K --> L[Case Solved]
    L --> M[Lawyer Rating]
    L --> N[Case Closure]
```

The diagram represents a typical case workflow rather than every possible permitted status transition.

### Supported Case Statuses

| Status | Description |
|---|---|
| Filed | Complaint has been submitted. |
| Assigned | Case has been assigned. |
| Under Review | Case information is being reviewed. |
| In Progress | Case-related activities are ongoing. |
| Hearing Scheduled | A hearing has been scheduled within the case record. |
| Solved | Case has been marked as solved. |
| Closed | Case has been closed. |

### Priority Levels

- Low
- Medium
- High
- Urgent

---

## 9. Database Design

JusticeHammer-BD implements a centralized relational database consisting of 17 tables.

### Database Information

| Property | Value |
|---|---|
| Database Management System | MySQL |
| Local Database | justicehammer_bd |
| Cloud Database | railway |
| Storage Engine | InnoDB |
| Character Set | utf8mb4 |
| Total Tables | 17 |
| Database Model | Relational |
| Cloud Storage | Railway Persistent Volume |

### Database Tables

| No. | Table Name | Primary Key | Purpose |
|:---:|---|---|---|
| 01 | districts | district_code | District reference information |
| 02 | users | firebase_uid | User profiles and account roles |
| 03 | user_auth | user_uid | Email verification information |
| 04 | auth_identities | provider, provider_subject | Authentication identities |
| 05 | auth_sessions | session_hash | User session management |
| 06 | auth_tokens | token_hash | Verification and password reset tokens |
| 07 | admin_grants | user_uid | Administrative authorization |
| 08 | cases | case_id | Complaint and case information |
| 09 | case_assignments | assignment_id | Lawyer and official assignments |
| 10 | case_timeline | event_id | Case activity history |
| 11 | case_evidence | evidence_id | Evidence content and metadata |
| 12 | case_messages | message_id | Case-based communication |
| 13 | lawyer_interests | case_id, lawyer_uid | Lawyer interest records |
| 14 | case_ratings | case_id | Lawyer ratings |
| 15 | notifications | notification_id | User notifications |
| 16 | schema_migrations | version | Database migration history |
| 17 | audit_logs | audit_id | Administrative activity records |

### Entity Relationship Diagram

```mermaid
erDiagram
    DISTRICTS ||--o{ USERS : references
    DISTRICTS ||--o{ CASES : categorizes

    USERS ||--o{ CASES : files
    USERS |o--o{ CASES : assigned_lawyer
    USERS |o--o{ CASES : assigned_official

    USERS ||--o| USER_AUTH : verifies
    USERS ||--o{ AUTH_IDENTITIES : authenticates
    USERS ||--o{ AUTH_SESSIONS : maintains
    USERS ||--o{ AUTH_TOKENS : receives
    USERS ||--o| ADMIN_GRANTS : authorizes

    CASES ||--o{ CASE_ASSIGNMENTS : includes
    CASES ||--o{ CASE_TIMELINE : tracks
    CASES ||--o{ CASE_EVIDENCE : contains
    CASES ||--o{ CASE_MESSAGES : contains
    CASES ||--o{ LAWYER_INTERESTS : receives
    CASES ||--o| CASE_RATINGS : receives

    USERS ||--o{ CASE_ASSIGNMENTS : receives
    USERS ||--o{ LAWYER_INTERESTS : expresses
    USERS ||--o{ NOTIFICATIONS : receives
    CASES |o--o{ NOTIFICATIONS : relates_to
    USERS |o--o{ AUDIT_LOGS : performs

    SCHEMA_MIGRATIONS {
        string version PK
        datetime applied_at
    }
```

This diagram illustrates the principal relationships within the database. Detailed column definitions, indexes and constraints are available in the SQL schema files.

### DBMS Concepts Implemented

- Primary Keys
- Foreign Keys
- Composite Keys
- Referential Integrity
- Unique Constraints
- Check Constraints
- Database Indexing
- Data Definition Language (DDL)
- Data Manipulation Language (DML)
- Data Query Language (DQL)
- SQL Joins
- Aggregate Functions
- GROUP BY and HAVING
- Subqueries and Nested Queries
- Database Transactions
- Parameterized SQL Queries
- Connection Pooling
- Database Migrations
- BLOB Storage

The legacy column `firebase_uid` is retained as a MySQL user identifier for compatibility. Firebase and Supabase are not active application dependencies.

### Database Migration Files

| File | Description |
|---|---|
| [000_base_schema.sql](sql/000_base_schema.sql) | Base relational database schema |
| [001_mysql_application.sql](sql/001_mysql_application.sql) | Application schema extensions, indexes and audit logging |
| [002_district_reference_data.sql](sql/002_district_reference_data.sql) | District reference data initialization |

Database migrations are executed through:

```bash
npm run migrate
```

The migration process preserves existing application data and records completed migration versions.

---

## 10. Repository Structure

```text
JusticeHammer-BD/
│
├── docs/
│   └── database.md
│
├── public/
│   └── favicon.ico
│
├── scripts/
│   ├── create-owner-admin.mjs
│   ├── migrate.mjs
│   ├── csrfClient.test.mjs
│   ├── csrfServer.test.mjs
│   ├── emailDelivery.test.mjs
│   ├── googleOAuthDiagnostics.test.mjs
│   └── mysqlConnection.test.mjs
│
├── sql/
│   ├── 000_base_schema.sql
│   ├── 001_mysql_application.sql
│   └── 002_district_reference_data.sql
│
├── src/
│   ├── api/
│   │   └── client.js
│   │
│   ├── data/
│   │   └── referenceData.js
│   │
│   ├── server/
│   │   ├── api.ts
│   │   ├── emailDelivery.mjs
│   │   ├── googleOAuthDiagnostics.mjs
│   │   ├── mysqlConnection.mjs
│   │   └── mysqlPool.ts
│   │
│   ├── state/
│   │   └── appState.js
│   │
│   ├── styles/
│   │   └── app.css
│   │
│   ├── ui/
│   │   ├── charts.js
│   │   └── components.js
│   │
│   ├── views/
│   │   ├── adminViews.js
│   │   ├── authView.js
│   │   ├── caseDetailsView.js
│   │   ├── lawyerView.js
│   │   ├── litigantViews.js
│   │   └── officialView.js
│   │
│   ├── app.js
│   └── main.js
│
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── railway.json
├── README.md
├── security_spec.md
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

### Directory Responsibilities

| Directory | Purpose |
|---|---|
| docs/ | Database documentation |
| public/ | Static application assets |
| scripts/ | Database initialization, migrations and automated tests |
| sql/ | Database schema and reference data |
| src/api/ | Client-side API communication |
| src/data/ | Reference data |
| src/server/ | Backend API and database connectivity |
| src/state/ | Application state management |
| src/styles/ | Application styling |
| src/ui/ | Reusable UI components and charts |
| src/views/ | Authentication pages and role-based dashboards |

---

## 11. REST API Overview

### Authentication Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Database connectivity |
| GET | /api/auth/csrf | Retrieve CSRF token |
| POST | /api/auth/register | Register user |
| POST | /api/auth/login | Authenticate user |
| POST | /api/auth/logout | End user session |
| GET | /api/auth/session | Retrieve current session |
| POST | /api/auth/verify-email | Verify email address |
| POST | /api/auth/resend-verification | Resend verification email |
| POST | /api/auth/password-reset | Request password reset |
| POST | /api/auth/password-reset/confirm | Confirm password reset |
| GET | /api/auth/google/start | Start Google authentication |

### Application Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/state | Retrieve authorized application data |
| PUT | /api/profile | Update user profile |
| POST | /api/cases | Submit complaint |
| PATCH | /api/cases/:caseId | Edit eligible complaint |
| DELETE | /api/cases/:caseId | Delete eligible complaint |
| POST | /api/cases/:caseId/evidence | Upload evidence |
| GET | /api/cases/:caseId/evidence/:evidenceId | Download authorized evidence |
| POST | /api/cases/:caseId/interests | Express lawyer interest |
| DELETE | /api/cases/:caseId/interests | Withdraw lawyer interest |
| POST | /api/cases/:caseId/select-lawyer | Select lawyer |
| PATCH | /api/cases/:caseId/status | Update case status |
| POST | /api/cases/:caseId/messages | Send message |
| POST | /api/cases/:caseId/ratings | Submit rating |
| PATCH | /api/notifications/:id/read | Mark notification as read |

### Administrative Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/admin/records | Retrieve administrative records |
| POST | /api/admin/lawyers/:uid/verify | Verify lawyer |
| POST | /api/admin/officials/:uid/promote | Promote official |
| POST | /api/admin/cases/:caseId/assign-official | Assign official |

Protected endpoints require valid authentication and appropriate authorization. State-changing requests require CSRF protection.

---

## 12. Installation and Setup

### Prerequisites

Before running the project locally, install:

- Node.js 20.19+ or a compatible newer version
- npm
- MySQL Server 8.0+
- Git
- Visual Studio Code
- MySQL Workbench (optional)

### Step 1: Clone the Repository

```bash
git clone https://github.com/tanzimahamed/JusticeHammer-BD.git
cd JusticeHammer-BD
```

### Step 2: Install Dependencies

```bash
npm ci
```

### Step 3: Configure Environment Variables

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure your local database credentials:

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

### Environment Configuration

| Category | Variables |
|---|---|
| MySQL | DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME |
| Database Security | DB_SSL, DB_SSL_CA |
| Application | PORT, NODE_ENV, APP_URL, TRUST_PROXY |
| Email Provider | EMAIL_PROVIDER |
| SMTP | SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD |
| Gmail API | GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN |
| Brevo | BREVO_API_KEY, BREVO_SENDER_EMAIL |
| Google OAuth | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL |

Refer to [.env.example](.env.example) for the complete configuration.

Never commit actual credentials to GitHub.

### Step 4: Create Development Database

```sql
CREATE DATABASE IF NOT EXISTS justicehammer_bd
CHARACTER SET utf8mb4;
```

### Step 5: Run Database Migrations

```bash
npm run migrate
```

### Step 6: Initialize Owner Administrator

For a fresh database only:

```bash
npm run create-owner-admin
```

This command initializes the owner administrator when an existing owner is not present.

### Step 7: Start Development Server

```bash
npm run dev
```

Open the application:

http://localhost:3100

### Production Build

```bash
npm run lint
npm run build
npm start
```

### Windows PowerShell Alternative

If PowerShell restricts npm scripts, use:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```

Local development should use a separate development database rather than the production database.

---

## 13. Cloud Deployment

JusticeHammer-BD is deployed on Railway with a hosted MySQL database.

```mermaid
flowchart LR
    A[Production GitHub Repository] --> B[Railway Deployment]
    B --> C[Express Application]
    C --> D[(Railway MySQL)]
    E[Web Browser] --> C
    F[MySQL Workbench] --> G[Authorized SSH Tunnel]
    G --> D
```

### Deployment Configuration

| Property | Configuration |
|---|---|
| Hosting Platform | Railway |
| Application Server | Node.js and Express |
| Database Server | Railway MySQL |
| Database Storage | Persistent Volume |
| Environment | Production |
| Build Command | npm run build |
| Start Command | npm start |
| Pre-deploy Command | npm run migrate |
| Health Check | /api/health |

### Railway Database Variables

The application service can reference the MySQL service through Railway environment variables:

```text
MYSQLHOST=${{MySQL.MYSQLHOST}}
MYSQLPORT=${{MySQL.MYSQLPORT}}
MYSQLUSER=${{MySQL.MYSQLUSER}}
MYSQLPASSWORD=${{MySQL.MYSQLPASSWORD}}
MYSQLDATABASE=${{MySQL.MYSQLDATABASE}}
```

### Production Configuration

```dotenv
NODE_ENV=production
DB_CREATE_DATABASE=false
APP_URL=https://justicehammer-bd-production.up.railway.app
TRUST_PROXY=true
```

Verified TLS is preferred for database connections.

The project also includes an explicitly restricted Railway private-network compatibility option for environments where verified TLS cannot be established. This option does not provide TLS encryption and must not be used on public database hosts.

Email provider and Google OAuth credentials are configured privately through Railway service variables.

### Google OAuth Callback

```text
https://justicehammer-bd-production.up.railway.app/api/auth/google/callback
```

The team repository and production deployment repository may be separate. Changes to the team repository do not automatically update the live application unless that repository is connected to Railway.

---

## 14. Database Connection and Demonstration

Authorized users can inspect the hosted MySQL database using Railway CLI and MySQL Workbench.

### Railway Tunnel

After installing Railway CLI, completing authorized login, linking the production project and registering an SSH key, run:

```powershell
railway.cmd connect MySQL --tunnel-only --port 13307
```

### MySQL Workbench Configuration

| Parameter | Value |
|---|---|
| Connection Name | JusticeHammer-BD Cloud |
| Connection Method | Standard TCP/IP |
| Hostname | 127.0.0.1 |
| Port | 13307 |
| Username | Authorized database user |
| Password | Authorized database password |
| Default Schema | railway |

Keep the tunnel terminal running while using MySQL Workbench.

A restricted read-only database account is recommended for classroom demonstrations.

The live website does not require the SSH tunnel. The tunnel is only required for authorized local database inspection.

---

## 15. SQL Query Demonstration

The project demonstrates practical implementation of relational database operations.

### Database Selection

```sql
USE railway;
```

### Display Database Tables

```sql
SHOW TABLES;
```

### Display Table Structure

```sql
DESCRIBE users;
DESCRIBE cases;
DESCRIBE case_evidence;
```

### SELECT

```sql
SELECT case_id, title, status, priority
FROM cases;
```

### WHERE

```sql
SELECT name, role, verified
FROM users
WHERE role = 'Lawyer';
```

### ORDER BY

```sql
SELECT case_id, title, status, created_at
FROM cases
ORDER BY created_at DESC;
```

### LIKE

```sql
SELECT case_id, title
FROM cases
WHERE title LIKE '%Complaint%';
```

### COUNT

```sql
SELECT COUNT(*) AS total_cases
FROM cases;
```

### SUM

```sql
SELECT SUM(rating) AS total_rating_points
FROM case_ratings;
```

### AVG

```sql
SELECT AVG(rating) AS average_rating
FROM case_ratings;
```

### MIN and MAX

```sql
SELECT
    MIN(rating) AS minimum_rating,
    MAX(rating) AS maximum_rating
FROM case_ratings;
```

### GROUP BY

```sql
SELECT role, COUNT(*) AS total_users
FROM users
GROUP BY role;
```

### GROUP BY and HAVING

```sql
SELECT status, COUNT(*) AS total_cases
FROM cases
GROUP BY status
HAVING COUNT(*) > 1;
```

### INNER JOIN

```sql
SELECT
    c.title,
    u.name AS filer_name,
    c.status
FROM cases c
INNER JOIN users u
ON c.filer_uid = u.firebase_uid;
```

### LEFT JOIN

```sql
SELECT
    c.title,
    u.name AS lawyer_name,
    c.status
FROM cases c
LEFT JOIN users u
ON c.assigned_lawyer_uid = u.firebase_uid;
```

### RIGHT JOIN

```sql
SELECT
    u.name,
    c.title,
    c.status
FROM cases c
RIGHT JOIN users u
ON c.filer_uid = u.firebase_uid;
```

### Subquery

```sql
SELECT name, role
FROM users
WHERE firebase_uid IN (
    SELECT filer_uid
    FROM cases
);
```

### Scalar Subquery

```sql
SELECT rating
FROM case_ratings
WHERE rating > (
    SELECT AVG(rating)
    FROM case_ratings
);
```

### Database Summary

```sql
SELECT
    (SELECT COUNT(*) FROM users)
        AS total_users,

    (SELECT COUNT(*) FROM cases)
        AS total_cases,

    (SELECT COUNT(*) FROM case_evidence)
        AS total_evidence,

    (SELECT COUNT(*) FROM case_assignments)
        AS total_assignments,

    (SELECT COUNT(*) FROM case_messages)
        AS total_messages,

    (SELECT COUNT(*) FROM notifications)
        AS total_notifications,

    (SELECT COUNT(*) FROM case_ratings)
        AS total_ratings;
```

### Foreign Key Relationships

```sql
SELECT
    TABLE_NAME,
    COLUMN_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
AND REFERENCED_TABLE_NAME IS NOT NULL;
```

### Total Database Tables

```sql
SELECT COUNT(*) AS total_tables
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
AND TABLE_TYPE = 'BASE TABLE';
```

### DDL and DML Demonstration

The following examples use an isolated practice table in a development database.

Do not execute these statements against the live production database.

```sql
USE justicehammer_bd;

-- CREATE
CREATE TABLE assignment_demo_cases (
    case_id INT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    status VARCHAR(30) NOT NULL
);

-- ALTER
ALTER TABLE assignment_demo_cases
ADD priority VARCHAR(20);

-- INSERT
INSERT INTO assignment_demo_cases
(case_id, title, status, priority)
VALUES
(1, 'Sample Complaint', 'Filed', 'Medium');

-- UPDATE
UPDATE assignment_demo_cases
SET status = 'Under Review'
WHERE case_id = 1;

-- SELECT
SELECT *
FROM assignment_demo_cases;

-- DELETE
DELETE FROM assignment_demo_cases
WHERE case_id = 1;

-- DROP
DROP TABLE assignment_demo_cases;
```

These practice queries illustrate DDL and DML concepts using the project's complaint management context. The production schema is maintained through versioned migration files.

---

## 16. Software Testing and Validation

### Testing Commands

```bash
npm ci
npm test
npm run lint
npm run build
```

### Windows PowerShell

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

### Recorded Test Results

| Test Category | Result |
|---|---|
| Dependency Installation | Passed |
| Automated Tests | 26/26 Passed |
| Failed Tests | 0 |
| TypeScript Validation | Passed |
| Production Build | Passed |
| Modules Transformed | 81 |
| Reported npm Vulnerabilities | 0 |

### Automated Test Files

| Test File | Purpose |
|---|---|
| csrfClient.test.mjs | Client-side CSRF protection |
| csrfServer.test.mjs | Server-side CSRF protection |
| emailDelivery.test.mjs | Email delivery configuration |
| googleOAuthDiagnostics.test.mjs | Google OAuth diagnostics |
| mysqlConnection.test.mjs | MySQL connection and TLS configuration |

### Manual Acceptance Testing

| Test ID | Operation | Expected Result |
|---|---|---|
| T01 | User Registration | Account successfully created |
| T02 | Email Verification | User verification recorded |
| T03 | User Login | Valid credentials accepted |
| T04 | Password Reset | Password successfully updated |
| T05 | Complaint Submission | Complaint stored in MySQL |
| T06 | Evidence Upload | Authorized evidence stored |
| T07 | Lawyer Verification | Lawyer verification updated |
| T08 | Lawyer Selection | Assignment recorded |
| T09 | Official Assignment | Official assignment recorded |
| T10 | Case Status Update | Updated status stored |
| T11 | Case Messaging | Message successfully recorded |
| T12 | Lawyer Rating | Rating stored in database |
| T13 | Unauthorized Access | Request rejected |
| T14 | Invalid Evidence Upload | Upload rejected |
| T15 | Data Persistence | Records preserved after restart |

### Testing Summary

The team repository passed all 26 automated tests, TypeScript validation and production build during the recorded test run on December 3, 2026.

These results demonstrate successful focused automated testing and production asset generation. They do not constitute comprehensive end-to-end testing or independent security certification.

---

## 17. Security and Privacy

JusticeHammer-BD implements multiple application and database security mechanisms.

### Authentication Security

- Password hashing using bcryptjs.
- Server-side session management.
- Email verification.
- Password recovery tokens.
- Authentication rate limiting.
- Optional Google OAuth authentication.

### Authorization Security

- Role-based access control.
- Owner-admin authorization.
- Authorized complaint management.
- Restricted evidence access.
- Server-side permission validation.

### Database Security

- Parameterized SQL queries.
- Primary and foreign key constraints.
- Referential integrity.
- Database connection pooling.
- Environment-based credentials.
- Transactional operations.
- Administrative audit logging.

### File Security

- Evidence file type validation.
- Evidence file size validation.
- Authorized evidence downloads.
- Database-based binary storage.

### Security Guidelines

- Never upload the actual `.env` file.
- Never expose database passwords.
- Never publish OAuth client secrets.
- Never share email provider refresh tokens.
- Never expose SSH private keys.
- Use restricted database accounts.
- Rotate exposed credentials.
- Maintain database backups.
- Use fictional records for academic demonstrations.

For detailed implementation information, see the [Security Specification](security_spec.md).

---

## 18. Project Team

<div align="center">

### Development Team

**Database Management Systems Academic Project**

</div>

| Member | Student Name | Student ID | GitHub Profile | Assigned Responsibility | Workload |
|:---:|---|---|---|---|:---:|
| 01 | Md Samiul Haque | 242-50-049 | [@samiulzj-maker](https://github.com/samiulzj-maker) | Database, Deployment and Integration | 30% |
| 02 | Tanzim Ahamed | 242-50-036 | [@tanzimahamed](https://github.com/tanzimahamed) | Frontend, UI/UX and Dashboard | 30% |
| 03 | Najmul Islam | 242-50-037 | [@Najmulislam-nj](https://github.com/Najmulislam-nj) | Backend, Authentication and Security | 20% |
| 04 | Shahadat Hossain | 242-50-034 | [@sam7103](https://github.com/sam7103) | API Integration, Testing and Documentation | 20% |

### Assigned Workload Distribution

```mermaid
pie showData
    title Team Workload Allocation
    "Md Samiul Haque" : 30
    "Tanzim Ahamed" : 30
    "Najmul Islam" : 20
    "Shahadat Hossain" : 20
```

The percentages represent the assigned project workload, not measured GitHub commit percentages or verified individual authorship.

---

### Member 01 — Md Samiul Haque

[![GitHub](https://img.shields.io/badge/GitHub-samiulzj--maker-181717?logo=github)](https://github.com/samiulzj-maker)

**Student ID:** 242-50-049

**Assigned Workload:** 30%

**Role:** Database Administration, Cloud Deployment and Project Integration

#### Responsibilities

- Relational database design.
- MySQL schema management.
- Primary and foreign key relationships.
- Database constraints and indexing.
- Database migrations.
- District reference data management.
- MySQL connection pooling.
- Owner administrator initialization.
- Railway cloud deployment.
- Database documentation.
- SQL query demonstration.
- Database connectivity testing.
- Project integration.
- Build and environment configuration.

#### Assigned Files and Directories

```text
sql/
docs/database.md
scripts/migrate.mjs
scripts/create-owner-admin.mjs
scripts/mysqlConnection.test.mjs
src/server/mysqlConnection.mjs
src/server/mysqlPool.ts
railway.json
.env.example
.gitignore
package.json
package-lock.json
tsconfig.json
vite.config.ts
```

---

### Member 02 — Tanzim Ahamed

[![GitHub](https://img.shields.io/badge/GitHub-tanzimahamed-181717?logo=github)](https://github.com/tanzimahamed)

**Student ID:** 242-50-036

**Assigned Workload:** 30%

**Role:** Frontend Development, UI/UX and Dashboard Design

#### Responsibilities

- Frontend application development.
- User interface and experience design.
- Responsive application layout.
- Role-based dashboard design.
- Litigant dashboard.
- Lawyer dashboard.
- Official dashboard.
- Administrator dashboard.
- Complaint submission interface.
- Authentication views.
- Case details interface.
- Reusable UI components.
- Dashboard charts and visualization.
- CSS styling.
- Frontend navigation.

#### Assigned Files and Directories

```text
public/
src/styles/
src/ui/
src/views/
src/app.js
src/main.js
index.html
```

---

### Member 03 — Najmul Islam

[![GitHub](https://img.shields.io/badge/GitHub-Najmulislam--nj-181717?logo=github)](https://github.com/Najmulislam-nj)

**Student ID:** 242-50-037

**Assigned Workload:** 20%

**Role:** Backend Development, Authentication and Security

#### Responsibilities

- Express backend architecture.
- REST API development.
- Server-side business logic.
- User authentication.
- Role-based authorization.
- Google OAuth integration.
- Email verification.
- Password recovery.
- Evidence access validation.
- Administrative access control.
- Server-side CSRF protection.
- Authentication and security testing.
- Security documentation.

#### Assigned Files and Directories

```text
server.ts
src/server/api.ts
src/server/emailDelivery.mjs
src/server/googleOAuthDiagnostics.mjs
scripts/csrfServer.test.mjs
scripts/emailDelivery.test.mjs
scripts/googleOAuthDiagnostics.test.mjs
security_spec.md
```

---

### Member 04 — Shahadat Hossain

[![GitHub](https://img.shields.io/badge/GitHub-sam7103-181717?logo=github)](https://github.com/sam7103)

**Student ID:** 242-50-034

**Assigned Workload:** 20%

**Role:** API Integration, Application State, Testing and Documentation

#### Responsibilities

- Client-side API integration.
- Application state management.
- Frontend and backend communication.
- Reference data management.
- Client-side CSRF protection.
- API request handling.
- Client-side security testing.
- Application testing and validation.
- Project documentation.
- README maintenance.

#### Assigned Files and Directories

```text
src/api/
src/state/
src/data/
scripts/csrfClient.test.mjs
README.md
```

The responsibilities above describe the team's assigned work areas and file ownership. Actual completed contributions are reflected in verified changes, testing records and GitHub history.

---

## 19. GitHub Collaboration

GitHub is used for source code management, version control and team collaboration.

### Collaboration Workflow

```mermaid
flowchart TD
    A[Md Samiul Haque] --> E[Database and Deployment]
    B[Tanzim Ahamed] --> F[Frontend and UI]
    C[Najmul Islam] --> G[Backend and Security]
    D[Shahadat Hossain] --> H[API and Documentation]

    E --> I[Team Repository]
    F --> I
    G --> I
    H --> I

    I --> J[Code Review and Testing]
    J --> K[Main Branch]
```

### Repository Information

| Resource | Link |
|---|---|
| Main Repository | [JusticeHammer-BD](https://github.com/tanzimahamed/JusticeHammer-BD) |
| Contributors | [View Contributors](https://github.com/tanzimahamed/JusticeHammer-BD/graphs/contributors) |
| Commit History | [View Commits](https://github.com/tanzimahamed/JusticeHammer-BD/commits/main/) |
| Pull Requests | [View Pull Requests](https://github.com/tanzimahamed/JusticeHammer-BD/pulls) |
| Issues | [View Issues](https://github.com/tanzimahamed/JusticeHammer-BD/issues) |

### Contributors

<div align="center">

[![Contributors](https://contrib.rocks/image?repo=tanzimahamed/JusticeHammer-BD)](https://github.com/tanzimahamed/JusticeHammer-BD/graphs/contributors)

</div>

GitHub commit counts represent recorded commits and should not be treated as a complete measure of individual development effort.

---

## 20. Future Improvements

- Expand district coverage throughout Bangladesh.
- Introduce advanced complaint search and filtering.
- Implement enhanced analytics and reporting.
- Improve accessibility and responsive design.
- Introduce mobile application integration.
- Improve notification delivery.
- Implement comprehensive end-to-end testing.
- Introduce automated deployment testing.
- Improve database backup and recovery procedures.
- Optimize application and database performance.
- Implement advanced operational monitoring.
- Conduct independent security assessment.

The current application is an academic prototype with 12 seeded district entries and a limited automated test suite.

---

## 21. Additional Documentation

| Document | Description |
|---|---|
| [Database Documentation](docs/database.md) | Database structure, relationships and migration details |
| [Security Specification](security_spec.md) | Authentication, authorization and security implementation |
| [Environment Template](.env.example) | Application configuration variables |
| [Railway Configuration](railway.json) | Cloud deployment configuration |
| [Package Configuration](package.json) | Dependencies and project scripts |
| [SQL Schema](sql/) | Database definition and reference data |
| [Testing Scripts](scripts/) | Automated tests and initialization scripts |

---

## 22. Academic Disclaimer

JusticeHammer-BD has been developed exclusively for academic and educational purposes as part of a Database Management Systems course project.

The project demonstrates:

- Relational database design.
- Practical SQL implementation.
- Database integrity and constraints.
- Full-stack web application development.
- Authentication and authorization.
- Application security.
- Cloud database integration.
- Software testing.
- Team collaboration.
- GitHub version control.

JusticeHammer-BD is not an official government, judicial or legal service and is not intended to replace professional legal advice.

Only fictional or authorized test records should be used for academic demonstrations.

---

<div align="center">

# ⚖️ JusticeHammer-BD

### Technology for Accessible and Organized Case Management

**Database Management Systems Academic Project**

Developed and maintained by the JusticeHammer-BD Project Team.

**Md Samiul Haque**

**Tanzim Ahamed**

**Najmul Islam**

**Shahadat Hossain**

[![Live Demo](https://img.shields.io/badge/Visit_Live_Application-635BFF?style=for-the-badge&logo=railway)](https://justicehammer-bd-production.up.railway.app)

[![GitHub](https://img.shields.io/badge/View_Source_Code-181717?style=for-the-badge&logo=github)](https://github.com/tanzimahamed/JusticeHammer-BD)

© 2026 JusticeHammer-BD Project Team

[Back to Top](#-justicehammer-bd)

</div>
