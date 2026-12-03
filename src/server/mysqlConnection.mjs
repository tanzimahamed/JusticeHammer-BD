const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const RAILWAY_PRIVATE_HOST = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.railway\.internal$/i;

function readBooleanSetting(env, name) {
  const value = env[name]?.trim().toLowerCase();
  if (!value) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${name} must be either true or false.`);
}

export function getMysqlConnectionOptions(env = process.env) {
  const host = env.DB_HOST || env.MYSQLHOST;
  const user = env.DB_USER || env.MYSQLUSER;
  const database = env.DB_NAME || env.MYSQLDATABASE;
  const port = Number(env.DB_PORT || env.MYSQLPORT || 3306);

  if (!host?.trim()) throw new Error('Missing required database setting: DB_HOST or MYSQLHOST.');
  if (!user?.trim()) throw new Error('Missing required database setting: DB_USER or MYSQLUSER.');
  if (!database?.trim()) throw new Error('Missing required database setting: DB_NAME or MYSQLDATABASE.');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT or MYSQLPORT must be a valid TCP port.');
  }

  const normalizedHost = host.trim().toLowerCase();
  const localHost = LOCAL_HOSTS.has(normalizedHost);
  const railwayPrivateHost = RAILWAY_PRIVATE_HOST.test(normalizedHost);
  const requestedTls = readBooleanSetting(env, 'DB_SSL');
  const sslEnabled = requestedTls ?? !localHost;
  const allowRailwayPrivateKeyRetrieval =
    readBooleanSetting(env, 'DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL') ?? false;
  const allowLocalPublicKeyRetrieval = readBooleanSetting(env, 'DB_ALLOW_PUBLIC_KEY_RETRIEVAL');

  if (allowRailwayPrivateKeyRetrieval && !railwayPrivateHost) {
    throw new Error(
      'DB_ALLOW_RAILWAY_PRIVATE_KEY_RETRIEVAL is permitted only for a *.railway.internal database hostname.'
    );
  }
  if (allowRailwayPrivateKeyRetrieval && sslEnabled) {
    throw new Error(
      'Set DB_SSL=false to use the Railway private-network public-key retrieval fallback.'
    );
  }
  if (!localHost && !sslEnabled && !allowRailwayPrivateKeyRetrieval) {
    throw new Error(
      'TLS is required for remote MySQL. Enable verified TLS with DB_SSL=true, or use the explicit Railway private-network fallback.'
    );
  }
  if (allowRailwayPrivateKeyRetrieval && !env.NODE_ENV) {
    throw new Error('Set NODE_ENV=production when using the Railway private-network fallback.');
  }
  if (allowRailwayPrivateKeyRetrieval && env.NODE_ENV !== 'production') {
    throw new Error('The Railway private-network fallback is permitted only when NODE_ENV=production.');
  }
  if (allowLocalPublicKeyRetrieval &&
      (!localHost || env.NODE_ENV === 'production' || sslEnabled || allowRailwayPrivateKeyRetrieval)) {
    throw new Error(
      'DB_ALLOW_PUBLIC_KEY_RETRIEVAL is permitted only for unencrypted local development MySQL.'
    );
  }

  const sslCa = env.DB_SSL_CA?.replace(/\\n/g, '\n');
  if (sslCa && !sslEnabled) {
    throw new Error('DB_SSL_CA requires verified TLS; set DB_SSL=true.');
  }

  return {
    host: host.trim(),
    port,
    user,
    password: env.DB_PASSWORD ?? env.MYSQLPASSWORD ?? '',
    database,
    allowPublicKeyRetrieval:
      allowRailwayPrivateKeyRetrieval ||
      (allowLocalPublicKeyRetrieval ??
        (localHost && env.NODE_ENV !== 'production' && !sslEnabled)),
    ssl: sslEnabled
      ? { rejectUnauthorized: true, verifyIdentity: true, ...(sslCa ? { ca: sslCa } : {}) }
      : undefined
  };
}
