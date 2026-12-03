-- JusticeHammer-BD base schema (MySQL 8.0+).
-- Defines pre-001 tables only. It contains no DROP statements or application records.
--
-- Apply through `npm run migrate` so non-empty databases are checked first.
-- ------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `admin_grants`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `admin_grants` (
  `user_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `granted_by_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`user_uid`),
  KEY `fk_admin_grants_granted_by` (`granted_by_uid`),
  CONSTRAINT `fk_admin_grants_granted_by` FOREIGN KEY (`granted_by_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_admin_grants_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `auth_identities`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `auth_identities` (
  `provider` enum('password','google') NOT NULL,
  `provider_subject` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `user_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `password_hash` varchar(255) DEFAULT NULL,
  `password_reset_required` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`provider`,`provider_subject`),
  UNIQUE KEY `uq_auth_identity_user_provider` (`user_uid`,`provider`),
  CONSTRAINT `fk_auth_identities_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `auth_sessions`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `auth_sessions` (
  `session_hash` binary(32) NOT NULL,
  `user_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `session_data` json NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`session_hash`),
  KEY `idx_auth_sessions_expiry` (`expires_at`),
  KEY `idx_auth_sessions_user` (`user_uid`),
  CONSTRAINT `fk_auth_sessions_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `auth_tokens`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `auth_tokens` (
  `token_hash` binary(32) NOT NULL,
  `user_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `purpose` enum('email_verification','password_reset') NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `consumed_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`token_hash`),
  KEY `idx_auth_tokens_user_purpose` (`user_uid`,`purpose`,`expires_at`),
  CONSTRAINT `fk_auth_tokens_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `case_assignments`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `case_assignments` (
  `assignment_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `assignee_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `assignee_role` enum('Lawyer','Official') NOT NULL,
  `assigned_by_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `note` varchar(1000) NOT NULL DEFAULT '',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `active_role` enum('Lawyer','Official') GENERATED ALWAYS AS (if(`is_active`,`assignee_role`,NULL)) STORED,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`assignment_id`),
  UNIQUE KEY `uq_case_assignments_active_role` (`case_id`,`active_role`),
  KEY `idx_case_assignments_assignee` (`assignee_uid`,`assignee_role`),
  KEY `fk_case_assignments_assigned_by` (`assigned_by_uid`),
  CONSTRAINT `fk_case_assignments_assigned_by` FOREIGN KEY (`assigned_by_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_case_assignments_assignee` FOREIGN KEY (`assignee_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_case_assignments_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `case_evidence`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `case_evidence` (
  `evidence_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `file_name` varchar(200) NOT NULL,
  `file_type` enum('PDF','JPG','PNG') NOT NULL,
  `file_size_bytes` int unsigned NOT NULL,
  `storage_path` varchar(512) DEFAULT NULL,
  `content_type` enum('application/pdf','image/jpeg','image/png') DEFAULT NULL,
  `uploaded_by_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `uploaded_by_name` varchar(120) NOT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`evidence_id`),
  KEY `idx_case_evidence_case` (`case_id`,`created_at`),
  KEY `fk_case_evidence_uploader` (`uploaded_by_uid`),
  CONSTRAINT `fk_case_evidence_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_case_evidence_uploader` FOREIGN KEY (`uploaded_by_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_case_evidence_size` CHECK ((`file_size_bytes` between 1 and 5242880))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `case_messages`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `case_messages` (
  `message_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `sender_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `sender_name` varchar(120) NOT NULL,
  `sender_role` enum('Litigant','Lawyer','Official','Admin') NOT NULL,
  `message_text` varchar(2000) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`message_id`),
  KEY `idx_case_messages_case` (`case_id`,`created_at`),
  KEY `fk_case_messages_sender` (`sender_uid`),
  CONSTRAINT `fk_case_messages_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_case_messages_sender` FOREIGN KEY (`sender_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `case_ratings`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `case_ratings` (
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `litigant_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `lawyer_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `rating` decimal(2,1) unsigned NOT NULL,
  `rating_comment` varchar(1000) NOT NULL DEFAULT '',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`case_id`),
  KEY `idx_case_ratings_lawyer` (`lawyer_uid`),
  KEY `fk_case_ratings_litigant` (`litigant_uid`),
  CONSTRAINT `fk_case_ratings_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_case_ratings_lawyer` FOREIGN KEY (`lawyer_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_case_ratings_litigant` FOREIGN KEY (`litigant_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_case_ratings_value` CHECK ((`rating` between 1 and 5))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `case_timeline`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `case_timeline` (
  `event_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `actor_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `actor_name` varchar(120) NOT NULL,
  `actor_role` enum('Litigant','Lawyer','Official','Admin') NOT NULL,
  `action` varchar(120) NOT NULL,
  `note` varchar(1000) NOT NULL DEFAULT '',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`event_id`),
  KEY `idx_case_timeline_case` (`case_id`,`created_at`),
  KEY `fk_case_timeline_actor` (`actor_uid`),
  CONSTRAINT `fk_case_timeline_actor` FOREIGN KEY (`actor_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_case_timeline_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `cases`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `cases` (
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `tracking_code` varchar(32) NOT NULL,
  `title` varchar(160) NOT NULL,
  `description` text NOT NULL,
  `district_code` char(3) NOT NULL,
  `status` enum('Filed','Assigned','Under Review','In Progress','Hearing Scheduled','Solved','Closed') NOT NULL,
  `priority` enum('Low','Medium','High','Urgent') NOT NULL,
  `filer_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `assigned_lawyer_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `assigned_official_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `rating` decimal(2,1) unsigned NOT NULL DEFAULT '0.0',
  `rating_comment` varchar(1000) NOT NULL DEFAULT '',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`case_id`),
  UNIQUE KEY `uq_cases_tracking_code` (`tracking_code`),
  KEY `idx_cases_district_code` (`district_code`),
  KEY `idx_cases_filer_uid` (`filer_uid`),
  KEY `idx_cases_assigned_lawyer_uid` (`assigned_lawyer_uid`),
  KEY `idx_cases_assigned_official_uid` (`assigned_official_uid`),
  CONSTRAINT `fk_cases_assigned_lawyer` FOREIGN KEY (`assigned_lawyer_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cases_assigned_official` FOREIGN KEY (`assigned_official_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cases_district` FOREIGN KEY (`district_code`) REFERENCES `districts` (`district_code`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cases_filer` FOREIGN KEY (`filer_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_cases_description_length` CHECK ((char_length(`description`) <= 4000)),
  CONSTRAINT `chk_cases_tracking_code` CHECK (regexp_like(`tracking_code`,_utf8mb4'^JH-[0-9]{4}-[A-Z]{3}-[0-9]{4}$'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `districts`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `districts` (
  `district_code` char(3) NOT NULL,
  `name` varchar(60) NOT NULL,
  `division` varchar(60) NOT NULL,
  PRIMARY KEY (`district_code`),
  UNIQUE KEY `uq_districts_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `lawyer_interests`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `lawyer_interests` (
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `lawyer_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `litigant_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `lawyer_name` varchar(120) NOT NULL,
  `bar_council_id` varchar(60) NOT NULL DEFAULT '',
  `district` varchar(60) NOT NULL DEFAULT '',
  `specialization` varchar(120) NOT NULL DEFAULT '',
  `note` varchar(800) NOT NULL DEFAULT '',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`case_id`,`lawyer_uid`),
  KEY `idx_lawyer_interests_lawyer` (`lawyer_uid`),
  KEY `fk_lawyer_interests_litigant` (`litigant_uid`),
  CONSTRAINT `fk_lawyer_interests_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_lawyer_interests_lawyer` FOREIGN KEY (`lawyer_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_lawyer_interests_litigant` FOREIGN KEY (`litigant_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `notifications`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `notifications` (
  `notification_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `target_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `sender_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `case_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs DEFAULT NULL,
  `title` varchar(160) NOT NULL,
  `message` varchar(500) NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`notification_id`),
  KEY `idx_notifications_target` (`target_uid`,`is_read`,`created_at`),
  KEY `idx_notifications_case` (`case_id`),
  KEY `fk_notifications_sender` (`sender_uid`),
  CONSTRAINT `fk_notifications_case` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_sender` FOREIGN KEY (`sender_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_target` FOREIGN KEY (`target_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `schema_migrations`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `version` varchar(120) NOT NULL,
  `applied_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `user_auth`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `user_auth` (
  `user_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `email_verified` tinyint(1) NOT NULL DEFAULT '0',
  `email_verified_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`user_uid`),
  CONSTRAINT `fk_user_auth_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`firebase_uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE IF NOT EXISTS `users` (
  `firebase_uid` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
  `name` varchar(120) NOT NULL,
  `email` varchar(180) NOT NULL,
  `phone` varchar(32) DEFAULT NULL,
  `nid_last4` varchar(4) DEFAULT NULL,
  `role` enum('Litigant','Lawyer','Official','Admin') NOT NULL,
  `district_code` char(3) NOT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT '0',
  `bar_council_id` varchar(60) DEFAULT NULL,
  `specialization` varchar(120) DEFAULT NULL,
  `designation` varchar(120) DEFAULT NULL,
  `rating_sum` decimal(10,2) unsigned NOT NULL DEFAULT '0.00',
  `rating_count` int unsigned NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`firebase_uid`),
  KEY `fk_users_district` (`district_code`),
  CONSTRAINT `fk_users_district` FOREIGN KEY (`district_code`) REFERENCES `districts` (`district_code`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-03  2:29:18
