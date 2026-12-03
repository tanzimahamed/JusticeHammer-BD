import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { getMysqlConnectionOptions } from '../src/server/mysqlConnection.mjs';

function readHidden(label) {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this setup command in an interactive terminal.'));
      return;
    }
    stdout.write(label);
    let value = '';
    const finish = (error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const char of chunk.toString()) {
        if (char === '\u0003') return finish(new Error('Cancelled.'));
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

const prompt = createInterface({ input: stdin, output: stdout });
const pool = mysql.createPool({
  ...getMysqlConnectionOptions(),
  connectionLimit: 1
});

try {
  const name = (await prompt.question('Owner full name: ')).trim();
  const email = (await prompt.question('Owner email: ')).trim().toLowerCase();
  prompt.close();
  const password = await readHidden('New password (12+ characters): ');
  const confirm = await readHidden('Confirm password: ');
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid name and email address.');
  }
  if (password.length < 12 || password.length > 128 || password !== confirm) {
    throw new Error('Passwords must match and be 12–128 characters long.');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const uid = randomUUID();
  const connection = await pool.getConnection();
  let lockAcquired = false;
  try {
    const [lockRows] = await connection.query(
      "SELECT GET_LOCK('justicehammer_bd_owner_bootstrap', 10) AS acquired"
    );
    lockAcquired = Number(lockRows[0].acquired) === 1;
    if (!lockAcquired) throw new Error('Could not acquire the owner setup lock.');
    const [admins] = await connection.query('SELECT COUNT(*) AS count FROM admin_grants');
    if (Number(admins[0].count) > 0) {
      throw new Error('An owner admin already exists. This bootstrap script cannot create another admin.');
    }
    const [occupied] = await connection.query("SELECT COUNT(*) AS count FROM users WHERE role='Admin'");
    if (Number(occupied[0].count) > 0) {
      throw new Error('An Admin account already exists; investigate the database before bootstrapping.');
    }
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO users (firebase_uid,name,email,role,district_code,verified,designation)
       VALUES (?, ?, ?, 'Admin', 'DHK', 1, 'System Owner & Administrator')`,
      [uid, name.slice(0, 120), email]
    );
    await connection.execute(
      "INSERT INTO auth_identities (provider,provider_subject,user_uid,password_hash) VALUES ('password',?,?,?)",
      [email, uid, passwordHash]
    );
    await connection.execute(
      'INSERT INTO user_auth (user_uid,email_verified,email_verified_at) VALUES (?,1,UTC_TIMESTAMP(6))',
      [uid]
    );
    await connection.execute(
      'INSERT INTO admin_grants (user_uid,granted_by_uid) VALUES (?,NULL)', [uid]
    );
    await connection.execute(
      `INSERT INTO audit_logs (audit_id,actor_uid,action,target_type,target_id,details)
       VALUES (?,?,'owner.bootstrap','user',?,JSON_OBJECT('method','interactive setup'))`,
      [randomUUID(), uid, uid]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    if (lockAcquired) {
      await connection.query("SELECT RELEASE_LOCK('justicehammer_bd_owner_bootstrap')");
    }
    connection.release();
  }
  console.log(`Owner administrator created for ${email}. Keep the credentials private.`);
} catch (error) {
  console.error('Owner setup failed:', error.message);
  process.exitCode = 1;
} finally {
  prompt.close();
  await pool.end();
}
