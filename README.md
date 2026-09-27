# ⚖️ JusticeHammer-BD

A role-based case reporting and legal assistance platform (PHP/MySQL) connecting **litigants**, **lawyers**, and **officials** — featuring real-time notifications, priority-based case triage, full-text search, an analytics dashboard, multi-lawyer bidding, and ML-powered case severity prediction.

> **Course:** ICE 3244 — Database Management Systems (L-3/T-1) <b>
> **Department:** Information & Communication Engineering, Daffodil International University <b>
> **Term:** Fall 2026 <b>
>
> This project is inspired by the original **JusticeHammer** system and has been independently extended by our team with additional database features, workflows, and machine learning integration as part of our DBMS term project.

---

## 📌 Table of Contents
- [Overview](#-overview)
- [Team](#-team)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Repository Structure](#-repository-structure)
- [Entity Relationship Diagram (ERD)](#-entity-relationship-diagram-erd)
- [Setup & Installation](#-setup--installation)
- [How the System Works](#-how-the-system-works)
- [Database Design Highlights](#-database-design-highlights)
- [Rubric Compliance Checklist](#-rubric-compliance-checklist)
- [Roadmap / What We Are Building](#-roadmap--what-we-are-building)
- [Individual Contribution](#-individual-contribution)

---

## 🧭 Overview

In Bangladesh, reporting incidents (crime, land disputes, corruption, gender-based violence, etc.) and tracking their progress is often difficult — the process is paper-based, fragmented, and not transparent. **JusticeHammer-BD** is a centralized, web-based, database-driven system that connects four types of users on a single platform so that a case can be reported, assigned, worked on, and resolved with full transparency and traceability.

### Problem it solves
- No centralized, trackable system to report cases
- Litigants don't know who is handling their case or its current status
- No way to verify evidence authenticity/tampering
- Lawyer verification and case assignment is manual and non-transparent
- No accountability/feedback mechanism after case resolution

### Objectives
- Design a secure, role-based case management system
- Let litigants easily file and track cases
- Let admins automate district-based official/lawyer assignment
- Ensure evidence integrity using SHA-256 hashing
- Maintain a complete audit trail (timeline) for every case
- Enable lawyer–litigant communication and a post-resolution rating system

---

## 👥 Team

| Name | Student ID | Responsibility |
|---|---|---|
| _Member 1_ | _ID_ | _e.g. Schema design, triggers & procedures_ |
| _Member 2_ | _ID_ | _e.g. Advanced queries, analytics dashboard_ |
| _Member 3_ | _ID_ | _e.g. Multi-lawyer bidding, DB roles/security_ |
| _Member 4_ | _ID_ | _e.g. ML-based severity prediction, notifications_ |

> Fill in actual names/IDs. Each member is individually accountable for the queries, triggers, and procedures they authored (see [Individual Contribution](#-individual-contribution)).

---

## ✨ Features

### Core (existing)
- Role-based access: Litigant, Lawyer, Official, Admin
- Case filing with auto-generated tracking codes
- District-based case assignment to officials
- Lawyer verification workflow and case assignment/acceptance
- Evidence upload with SHA-256 hash-based integrity verification
- Case-based chat between litigant and lawyer
- Case resolution marking and 1–5 star lawyer rating
- Full audit trail via a `timeline` table with JSON metadata

### Added by our team
- 🔔 **Real-time notifications** — users are notified on case status changes, assignments, and messages
- 🚦 **Priority-based case triage** — cases are auto-flagged (LOW/MEDIUM/HIGH) based on type/severity
- 🔍 **Full-text search** — search cases by keywords using MySQL `FULLTEXT` indexing
- 📊 **Analytics dashboard** — district-wise case counts, status distribution, and monthly trends (Chart.js)
- 🤝 **Multi-lawyer bidding** — multiple lawyers can express interest in a case; litigant/admin selects one (many-to-many relationship)
- 🤖 **ML-powered severity prediction** — a Flask microservice (TF-IDF + Logistic Regression) predicts case severity from the description text and auto-sets priority

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Backend | PHP (native, PDO — no ORM) |
| Database | MySQL / PostgreSQL |
| Frontend | HTML, CSS, JavaScript (PHP-rendered pages) |
| ML Service | Python, Flask, Scikit-learn |
| Charts | Chart.js |
| Security | Password hashing (bcrypt), SHA-256 file integrity, parameterized queries, DB roles (GRANT/REVOKE) |

> **Note on DBMS choice:** Per course rubric guidelines, no ORM/query builder is used — all schema, queries, triggers, procedures, and functions are written in plain SQL.

---

## 📂 Repository Structure

```
JusticeHammer-BD/
├── schema/              # DDL — CREATE TABLE statements, constraints, indexes
│   └── schema.sql
├── seed/                # Data generation / seed scripts (thousands of realistic rows)
│   └── seed.sql
├── queries/             # All basic & advanced SQL queries, organized by purpose
│   ├── basic_insert.sql
│   ├── basic_update.sql
│   ├── basic_delete.sql
│   └── advanced_queries.sql
├── routines/            # Triggers, stored procedures, functions
│   ├── triggers.sql
│   ├── procedures.sql
│   └── functions.sql
├── api/                 # PHP endpoints (application logic calling the DB)
├── includes/            # Shared PHP (db connection, auth, helpers)
├── pages/               # User-facing PHP pages (UI)
├── ml_service/          # Flask app for severity prediction
├── uploads/             # Evidence file storage (gitignored)
├── Documentation/        # Project proposal, ERD, reports
├── .gitignore
└── README.md
```

---

## 🗺 Entity Relationship Diagram (ERD)

> _To be added — diagram built with draw.io / dbdiagram.io, approved by the supervisor._
>
> Core entities: `users`, `cases`, `evidence`, `timeline`, `chat_messages`, `lawyer_ratings`, `admin_actions`, `case_lawyer_interests` (many-to-many), `notifications`.

_(Insert ERD image here once finalized: `![ERD](Documentation/erd.png)`)_

---

## ⚙️ Setup & Installation

### Prerequisites
- XAMPP / Laragon (PHP + MySQL + Apache)
- Python 3.9+ (for the ML service)
- A code editor (VS Code / Cursor)

### Steps
1. **Clone the repository**
   ```bash
   git clone https://github.com/tanzimahamed/JusticeHammer-BD.git
   cd JusticeHammer-BD
   ```

2. **Set up the database**
   Open phpMyAdmin (or `psql`) and run, in order:
   ```
   schema/schema.sql
   seed/seed.sql
   routines/triggers.sql
   routines/procedures.sql
   routines/functions.sql
   ```

3. **Configure environment**
   - Copy `.env.example` to `.env`
   - Set your DB host, username, password, and database name

4. **Set folder permissions**
   ```bash
   mkdir -p uploads
   chmod -R 775 uploads
   ```

5. **Run the ML service** (for severity prediction)
   ```bash
   cd ml_service
   pip install -r requirements.txt
   python app.py
   ```

6. **Start the PHP application**
   Place the project in `htdocs`/`www` and visit:
   ```
   http://localhost/JusticeHammer-BD/public/index.php
   ```

---

## 🔄 How the System Works

1. A **Litigant** registers/logs in → files a case → receives a tracking code → uploads evidence
2. The **Admin** assigns the case to a verified **Official** based on district, and optionally assigns/opens it to lawyers
3. A verified **Lawyer** shows interest or accepts the case (multi-lawyer bidding)
4. The Litigant and Lawyer communicate via case-based chat, sharing evidence as needed
5. The Lawyer marks the case **Solved**
6. The Litigant rates the Lawyer (1–5 stars)
7. Every step is logged in the `timeline` table, and relevant users receive notifications

---

## 🧩 Database Design Highlights

- **Composite primary key** — e.g. `case_lawyer_interests(case_id, lawyer_id)`
- **Audit columns** — `created_on` / `last_updated_on` (auto-maintained via `BEFORE UPDATE` trigger) on key tables
- **Triggers** — status-change logging (AFTER), timestamp maintenance (BEFORE), notification generation
- **Stored procedures** — including a bulk-processing routine (e.g. recalculating average lawyer ratings across the system)
- **Functions** — reusable calculations/validations called from the application layer
- **Constraints** — `CHECK` (e.g. rating between 1–5), `NOT NULL`, `UNIQUE` where appropriate
- **Indexes** — on foreign keys and frequently searched columns; `FULLTEXT` index for case search
- **Transactions** — multi-table operations wrapped in transactions with demonstrated rollback on failure
- **Security** — parameterized queries throughout, hashed passwords, at least two DB roles with different privileges (GRANT/REVOKE)

---

## ✅ Rubric Compliance Checklist

| # | Item | Marks | Status |
|---|---|---|---|
| 1 | ERD Diagram (approved, cardinality/participation correct) | 15 | ⬜ In progress |
| 2 | Schema & DB creation (keys, defaults, timestamps, constraints) | 15 | ⬜ In progress |
| 3 | Representative data (thousands of realistic rows) | 5 | ⬜ In progress |
| 4 | Basic queries (INSERT/UPDATE/DELETE, transactions, rollback) | 10 | ⬜ In progress |
| 5 | Advanced queries (joins, subqueries, aggregates) | 15 | ⬜ In progress |
| 6 | Triggers, procedures, functions | 20 | ⬜ In progress |
| 7 | Indexing, performance & security (roles, parameterization) | 5 | ⬜ In progress |
| 8 | Overall functionality, UI/UX & viva | 15 | ⬜ In progress |
| 🎁 | Bonus (admin analytics, history/audit table, real data) | +5 | ⬜ Planned |

> Update this table as each item is completed.

---

## 🚧 Roadmap / What We Are Building

- [ ] Finalize DBMS choice (MySQL vs PostgreSQL) with supervisor
- [ ] Restructure SQL into `schema/`, `seed/`, `queries/`, `routines/`
- [ ] Add composite key, audit timestamps, and extra constraints
- [ ] Generate large-scale realistic seed data
- [ ] Write and wire up all required basic & advanced queries
- [ ] Implement additional triggers, stored procedures, and functions
- [ ] Set up DB roles and permissions (GRANT/REVOKE)
- [ ] Build notification system
- [ ] Build priority-based case triage
- [ ] Build full-text search
- [ ] Build analytics dashboard
- [ ] Build multi-lawyer bidding (many-to-many)
- [ ] Build ML-based severity prediction (Flask microservice)
- [ ] Finalize ERD and get supervisor approval
- [ ] Prepare documentation and viva readiness for each member

---

## 🙋 Individual Contribution

Per course rules, each member is assessed individually via **viva** and **commit history**. Every member must be able to explain and live-modify their own queries, triggers, and procedures.

| Member | Queries / Routines Authored |
|---|---|
| _Member 1_ | _list files/queries here_ |
| _Member 2_ | _list files/queries here_ |
| _Member 3_ | _list files/queries here_ |
| _Member 4_ | _list files/queries here_ |

---

## 📜 Credits

Base concept inspired by the original **JusticeHammer** project. This repository (**JusticeHammer-BD**) is an independently extended implementation created for academic purposes as part of the ICE 3244 DBMS term project.
