import assert from 'node:assert/strict';
import test from 'node:test';
import { getMysqlConnectionOptions } from '../src/server/mysqlConnection.mjs';

function productionEnv(overrides = {}) {
  return {
    MYSQLHOST: 'mysql.railway.internal',
    MYSQLPORT: '3306',
    MYSQLUSER: 'app',
    MYSQLPASSWORD: '',
    MYSQLDATABASE: 'justicehammer_bd',
    NODE_ENV: 'production',
    ...overrides
  };
}

test('remote MySQL defaults to verified TLS without public-key retrieval', () => {
  const options = getMysqlConnectionOptions(productionEnv());
  assert.deepEqual(options.ssl, { rejectUnauthorized: true, verifyIdentity: true });
  assert.equal(options.allowPublicKeyRetrieval, false);
});

test('custom CA is passed to verified TLS after decoding escaped newlines', () => {
  const options = getMysqlConnectionOptions(productionEnv({
    DB_SSL: 'true',
    DB_SSL_CA: 'first-line\\nsecond-line'
  }));
  assert.deepEqual(options.ssl, {
    rejectUnauthorized: true,
    verifyIdentity: true,
    ca: 'first-line\nsecond-line'
  });
});

test('public remote MySQL cannot disable TLS', () => {
  assert.throws(
    () => getMysqlConnectionOptions(productionEnv({
      MYSQLHOST: 'db.example.com',
      DB_SSL: 'false'
    })),
    /TLS is required for remote MySQL/
  );
});

test('legacy public-key retrieval cannot be enabled for remote MySQL', () => {
  assert.throws(
    () => getMysqlConnectionOptions(productionEnv({
      MYSQLHOST: 'db.example.com',
      DB_SSL: 'true',
      DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true'
    })),
    /permitted only for unencrypted local development MySQL/
  );
});

test('Railway private fallback requires explicit TLS disablement and production', () => {
  const options = getMysqlConnectionOptions(productionEnv({
    DB_SSL: 'false',
    DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL: 'true'
  }));
  assert.equal(options.ssl, undefined);
  assert.equal(options.allowPublicKeyRetrieval, true);
});

test('Railway private fallback rejects public and lookalike hosts', () => {
  for (const host of ['db.example.com', 'mysql.railway.internal.example', 'evilrailway.internal']) {
    assert.throws(
      () => getMysqlConnectionOptions(productionEnv({
        MYSQLHOST: host,
        DB_SSL: 'false',
        DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL: 'true'
      })),
      /only for a \*\.railway\.internal database hostname/
    );
  }
});

test('Railway private fallback cannot be combined with TLS or used outside production', () => {
  assert.throws(
    () => getMysqlConnectionOptions(productionEnv({
      DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL: 'true'
    })),
    /Set DB_SSL=false/
  );
  assert.throws(
    () => getMysqlConnectionOptions(productionEnv({
      NODE_ENV: 'development',
      DB_SSL: 'false',
      DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL: 'true'
    })),
    /only when NODE_ENV=production/
  );
});

test('localhost development keeps its unencrypted MySQL compatibility', () => {
  const options = getMysqlConnectionOptions({
    DB_HOST: 'localhost',
    DB_USER: 'app',
    DB_PASSWORD: '',
    DB_NAME: 'justicehammer_bd',
    NODE_ENV: 'development'
  });
  assert.equal(options.ssl, undefined);
  assert.equal(options.allowPublicKeyRetrieval, true);
});
