import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerApiRoutes, csrfProtection } from './src/server/api.js';

const root = path.dirname(fileURLToPath(import.meta.url));

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === 'true');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', csrfProtection);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }
  });
  registerApiRoutes(app, upload);

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const err = error as { status?: number; code?: string; message?: string };
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Evidence files cannot exceed 5 MB.' });
      return;
    }
    const status = Number(err.status) || 500;
    if (status >= 500) {
      console.error('Request failed:', err.code || 'INTERNAL_ERROR');
    }
    res.status(status).json({
      error: status >= 500 ? 'The request could not be completed.' : err.message || 'Invalid request.'
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(root, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  const port = Number(process.env.PORT) || 3100;
  app.listen(port, '0.0.0.0', () => {
    console.log(`JusticeHammer-BD server listening on http://localhost:${port}`);
  });
}

startServer().catch((error: unknown) => {
  const err = error as { code?: string; message?: string };
  console.error('Server startup failed:', err.code || err.message || 'unknown error');
  process.exitCode = 1;
});
