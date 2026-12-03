import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DOTENV_CONFIG_PATH = 'C:\\__csrf_test_no_env__';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_USER = 'csrf-test';
process.env.DB_PASSWORD = 'csrf-test-only';
process.env.DB_NAME = 'csrf_test';
process.env.NODE_ENV = 'test';

const [{ default: express }, { default: multer }, { csrfProtection, registerApiRoutes }] =
  await Promise.all([
    import('express'),
    import('multer'),
    import('../src/server/api.ts')
  ]);

test('CSRF endpoint is no-store, reuses the cookie token, and protection remains enforced', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', csrfProtection);
  registerApiRoutes(app, multer());
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const originalNodeEnv = process.env.NODE_ENV;
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;

  try {
    const localResponse = await fetch(`${origin}/api/auth/csrf`, { cache: 'no-store' });
    assert.equal(localResponse.headers.get('cache-control'), 'no-store');
    const localToken = (await localResponse.json()).csrfToken;
    assert.match(localToken, /^[A-Za-z0-9_-]{43}$/);
    const cookie = localResponse.headers.get('set-cookie').split(';')[0];
    assert.match(localResponse.headers.get('set-cookie'), /SameSite=Strict/);
    assert.doesNotMatch(localResponse.headers.get('set-cookie'), /; Secure/);

    process.env.NODE_ENV = 'production';
    const productionResponse = await fetch(`${origin}/api/auth/csrf`, {
      cache: 'no-store',
      headers: { Cookie: cookie }
    });
    assert.equal(productionResponse.headers.get('cache-control'), 'no-store');
    assert.equal((await productionResponse.json()).csrfToken, localToken);
    assert.match(productionResponse.headers.get('set-cookie'), /; Secure/);

    const rejected = await fetch(`${origin}/api/__csrf-test`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(rejected.status, 403);
    assert.equal((await rejected.json()).error, 'CSRF validation failed. Reload the page and retry.');

    const acceptedByCsrf = await fetch(`${origin}/api/__csrf-test`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        'Content-Type': 'application/json',
        'X-CSRF-Token': localToken
      },
      body: '{}'
    });
    assert.equal(acceptedByCsrf.status, 404);
  } finally {
    process.env.NODE_ENV = originalNodeEnv;
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
