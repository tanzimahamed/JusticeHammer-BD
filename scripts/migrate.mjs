import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { getMysqlConnectionOptions } from '../src/server/mysqlConnection.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { database, ...connectionOptions } = getMysqlConnectionOptions();
const baselineTables = [
  'admin_grants', 'auth_identities', 'auth_sessions', 'auth_tokens', 'case_assignments',
  'case_evidence', 'case_messages', 'case_ratings', 'case_timeline', 'cases', 'districts',
  'lawyer_interests', 'notifications', 'user_auth', 'users'
];
const districts = [
  ['DHK', 'Dhaka', 'Dhaka'],
  ['CTG', 'Chattogram', 'Chattogram'],
  ['RAJ', 'Rajshahi', 'Rajshahi'],
  ['KHL', 'Khulna', 'Khulna'],
  ['SYL', 'Sylhet', 'Sylhet'],
  ['BAR', 'Barishal', 'Barishal'],
  ['RNG', 'Rangpur', 'Rangpur'],
  ['MYM', 'Mymensingh', 'Mymensingh'],
  ['COM', 'Cumilla', 'Chattogram'],
  ['NAR', 'Narayanganj', 'Dhaka'],
  ['GAZ', 'Gazipur', 'Dhaka'],
  ['BOG', 'Bogura', 'Rajshahi']
];

if (!/^[A-Za-z0-9_]+$/.test(database)) {
  throw new Error('DB_NAME must contain only letters, numbers, and underscores.');
}

async function ensureDatabaseExists() {
  const connection = await mysql.createConnection(connectionOptions);
  try {
    const [schemas] = await connection.execute(
      'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',
      [database]
    );
    if (schemas.length) return;
    if (process.env.DB_CREATE_DATABASE !== 'true') {
      throw new Error(
        `Database "${database}" does not exist. Create it first or set DB_CREATE_DATABASE=true for an account permitted to create databases.`
      );
    }
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`
    );
    console.log(`Created empty database "${database}".`);
  } finally {
    await connection.end();
  }
}

async function listTables(connection) {
  const [rows] = await connection.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=?',
    [database, 'BASE TABLE']
  );
  return new Set(rows.map((row) => row.TABLE_NAME));
}

async function requireBaselineTables(connection) {
  const tables = await listTables(connection);
  const missing = baselineTables.filter((table) => !tables.has(table));
  if (missing.length) {
    throw new Error(
      `Refusing to apply a base schema to a non-empty database. Missing required application tables: ${missing.join(', ')}.`
    );
  }
}

async function ensureMigrationLedger(connection) {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version varchar(120) NOT NULL PRIMARY KEY,
      applied_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);
}

async function recordMigration(connection, version) {
  await connection.execute(
    'INSERT IGNORE INTO schema_migrations (version) VALUES (?)',
    [version]
  );
}

async function isMigrationRecorded(connection, version) {
  const [rows] = await connection.execute(
    'SELECT version FROM schema_migrations WHERE version=?',
    [version]
  );
  return rows.length > 0;
}

async function ensureIndex(connection, { table, name, columns, unique, sql }) {
  const [rows] = await connection.execute(
    `SELECT COLUMN_NAME, SEQ_IN_INDEX, NON_UNIQUE
       FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND INDEX_NAME=?
      ORDER BY SEQ_IN_INDEX`,
    [database, table, name]
  );
  if (rows.length) {
    const actualColumns = rows.map((row) => row.COLUMN_NAME);
    const isUnique = Number(rows[0].NON_UNIQUE) === 0;
    if (JSON.stringify(actualColumns) !== JSON.stringify(columns) || isUnique !== unique) {
      throw new Error(`Existing index ${table}.${name} does not match the migration definition.`);
    }
    return;
  }
  await connection.query(sql);
}

async function ensureEvidenceContent(connection) {
  const [rows] = await connection.execute(
    `SELECT DATA_TYPE, IS_NULLABLE FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA=? AND TABLE_NAME='case_evidence' AND COLUMN_NAME='content'`,
    [database]
  );
  if (rows.length) {
    if (rows[0].DATA_TYPE.toLowerCase() !== 'mediumblob' || rows[0].IS_NULLABLE !== 'YES') {
      throw new Error('Existing case_evidence.content does not match the nullable MEDIUMBLOB migration definition.');
    }
    return;
  }
  await connection.query(
    'ALTER TABLE case_evidence ADD COLUMN content MEDIUMBLOB NULL AFTER file_size_bytes'
  );
}

async function ensureAuditLogSchema(connection, migrationSql) {
  const [tables] = await connection.execute(
    `SELECT TABLE_NAME FROM information_schema.TABLES
      WHERE TABLE_SCHEMA=? AND TABLE_NAME='audit_logs' AND TABLE_TYPE='BASE TABLE'`,
    [database]
  );
  if (!tables.length) {
    const auditDdl = migrationSql.match(
      /CREATE TABLE IF NOT EXISTS audit_logs\s*\([\s\S]*?\)\s*ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci\s*;/i
    );
    if (!auditDdl) throw new Error('Could not locate audit_logs DDL in sql/001_mysql_application.sql.');
    await connection.query(auditDdl[0]);
  }

  const expectedColumns = new Map([
    ['audit_id', ['varchar(128)', 'NO']],
    ['actor_uid', ['varchar(128)', 'YES']],
    ['action', ['varchar(120)', 'NO']],
    ['target_type', ['varchar(60)', 'NO']],
    ['target_id', ['varchar(128)', 'YES']],
    ['details', ['json', 'YES']],
    ['created_at', ['datetime(6)', 'NO']]
  ]);
  const [columns] = await connection.execute(
    `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA=? AND TABLE_NAME='audit_logs'`,
    [database]
  );
  for (const [name, [type, nullable]] of expectedColumns) {
    const column = columns.find((row) => row.COLUMN_NAME === name);
    if (!column || column.COLUMN_TYPE.toLowerCase() !== type || column.IS_NULLABLE !== nullable) {
      throw new Error(`Existing audit_logs.${name} does not match the migration definition.`);
    }
  }

  await ensureIndex(connection, {
    table: 'audit_logs', name: 'PRIMARY', columns: ['audit_id'], unique: true,
    sql: 'ALTER TABLE audit_logs ADD PRIMARY KEY (audit_id)'
  });
  await ensureIndex(connection, {
    table: 'audit_logs', name: 'idx_audit_logs_actor', columns: ['actor_uid', 'created_at'], unique: false,
    sql: 'CREATE INDEX idx_audit_logs_actor ON audit_logs (actor_uid, created_at)'
  });
  await ensureIndex(connection, {
    table: 'audit_logs', name: 'idx_audit_logs_target',
    columns: ['target_type', 'target_id', 'created_at'], unique: false,
    sql: 'CREATE INDEX idx_audit_logs_target ON audit_logs (target_type, target_id, created_at)'
  });

  const [foreignKeys] = await connection.execute(
    `SELECT kcu.REFERENCED_TABLE_NAME, kcu.REFERENCED_COLUMN_NAME,
            rc.DELETE_RULE, rc.UPDATE_RULE
       FROM information_schema.KEY_COLUMN_USAGE kcu
       JOIN information_schema.REFERENTIAL_CONSTRAINTS rc
         ON rc.CONSTRAINT_SCHEMA=kcu.CONSTRAINT_SCHEMA
        AND rc.TABLE_NAME=kcu.TABLE_NAME
        AND rc.CONSTRAINT_NAME=kcu.CONSTRAINT_NAME
      WHERE kcu.CONSTRAINT_SCHEMA=? AND kcu.TABLE_NAME='audit_logs'
        AND kcu.CONSTRAINT_NAME='fk_audit_logs_actor' AND kcu.COLUMN_NAME='actor_uid'`,
    [database]
  );
  if (foreignKeys.length) {
    const fk = foreignKeys[0];
    if (fk.REFERENCED_TABLE_NAME !== 'users' || fk.REFERENCED_COLUMN_NAME !== 'firebase_uid' ||
        fk.DELETE_RULE !== 'SET NULL' || fk.UPDATE_RULE !== 'CASCADE') {
      throw new Error('Existing audit_logs.fk_audit_logs_actor does not match the migration definition.');
    }
  } else {
    await connection.query(
      `ALTER TABLE audit_logs ADD CONSTRAINT fk_audit_logs_actor
       FOREIGN KEY (actor_uid) REFERENCES users (firebase_uid)
       ON DELETE SET NULL ON UPDATE CASCADE`
    );
  }
}

async function applyApplicationMigration(connection) {
  const version = '001_mysql_application.sql';
  const migrationSql = await fs.readFile(path.join(root, 'sql', version), 'utf8');
  await ensureIndex(connection, {
    table: 'users', name: 'uq_users_email', columns: ['email'], unique: true,
    sql: 'CREATE UNIQUE INDEX uq_users_email ON users (email)'
  });
  await ensureIndex(connection, {
    table: 'users', name: 'idx_users_role_district',
    columns: ['role', 'district_code'], unique: false,
    sql: 'CREATE INDEX idx_users_role_district ON users (role, district_code)'
  });
  await ensureIndex(connection, {
    table: 'cases', name: 'idx_cases_status_priority',
    columns: ['status', 'priority'], unique: false,
    sql: 'CREATE INDEX idx_cases_status_priority ON cases (status, priority)'
  });
  await ensureEvidenceContent(connection);
  await ensureAuditLogSchema(connection, migrationSql);
  const alreadyRecorded = await isMigrationRecorded(connection, version);
  await recordMigration(connection, version);
  console.log(alreadyRecorded ? `${version} already applied; schema verified.` : `${version} applied.`);
}

async function applyDistrictReferenceData(connection) {
  const version = '002_district_reference_data.sql';
  const sql = await fs.readFile(path.join(root, 'sql', version), 'utf8');
  const alreadyRecorded = await isMigrationRecorded(connection, version);
  await connection.query(sql);

  const [rows] = await connection.execute(
    `SELECT district_code, name, division FROM districts WHERE district_code IN (${districts.map(() => '?').join(',')})`,
    districts.map(([code]) => code)
  );
  const byCode = new Map(rows.map((row) => [row.district_code, row]));
  const mismatches = districts.filter(([code, name, division]) => {
    const row = byCode.get(code);
    return !row || row.name !== name || row.division !== division;
  });
  if (mismatches.length) {
    throw new Error(`District reference values conflict with existing rows for: ${mismatches.map(([code]) => code).join(', ')}.`);
  }
  await recordMigration(connection, version);
  console.log(alreadyRecorded ? `${version} already applied; reference data verified.` : `${version} applied.`);
}

async function main() {
  await ensureDatabaseExists();
  const connection = await mysql.createConnection({
    ...connectionOptions,
    database,
    multipleStatements: true
  });
  try {
    let tables = await listTables(connection);
    if (!tables.size) {
      const baseSql = await fs.readFile(path.join(root, 'sql', '000_base_schema.sql'), 'utf8');
      if (/\bDROP\s+TABLE\b/i.test(baseSql) ||
          !/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS/i.test(baseSql)) {
        throw new Error('Base schema must use CREATE TABLE IF NOT EXISTS and must not drop tables.');
      }
      await connection.query(baseSql);
      await requireBaselineTables(connection);
      await recordMigration(connection, '000_base_schema.sql');
      console.log('000_base_schema.sql initialized an empty database.');
      tables = await listTables(connection);
    } else {
      await requireBaselineTables(connection);
      await ensureMigrationLedger(connection);
    }

    if (!tables.has('schema_migrations')) await ensureMigrationLedger(connection);
    await applyApplicationMigration(connection);
    await applyDistrictReferenceData(connection);
    console.log(`Database initialization complete for "${database}".`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  const code = error?.code;
  console.error('Database initialization failed:', code || error.message || 'unknown error');
  process.exitCode = 1;
});
