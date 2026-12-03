-- Additive migration for legacy schemas. The migration runner inspects
-- information_schema and applies each missing object safely, including when
-- the base export already contains some or all of these changes.
-- Do not execute this file directly; use `npm run migrate`.
ALTER TABLE users
  ADD UNIQUE KEY uq_users_email (email),
  ADD KEY idx_users_role_district (role, district_code);

ALTER TABLE cases
  ADD KEY idx_cases_status_priority (status, priority);

ALTER TABLE case_evidence
  ADD COLUMN content MEDIUMBLOB NULL AFTER file_size_bytes;

CREATE TABLE IF NOT EXISTS audit_logs (
  audit_id varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  actor_uid varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  action varchar(120) NOT NULL,
  target_type varchar(60) NOT NULL,
  target_id varchar(128) DEFAULT NULL,
  details json DEFAULT NULL,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (audit_id),
  KEY idx_audit_logs_actor (actor_uid, created_at),
  KEY idx_audit_logs_target (target_type, target_id, created_at),
  CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_uid)
    REFERENCES users (firebase_uid) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
