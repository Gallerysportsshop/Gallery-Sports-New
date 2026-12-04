import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCmsAuthService } from './src/server/cmsAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const authService = createCmsAuthService(process.env);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  const getClientIp = (req: express.Request): string =>
    req.ip || req.socket.remoteAddress || 'unknown';

  app.get('/api/cms-auth/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(authService.getStatus());
  });

  app.post('/api/cms-auth/claim', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
      confirmPassword?: unknown;
    };
    const result = authService.claimAdminPassword({
      email: typeof body.email === 'string' ? body.email : '',
      password: typeof body.password === 'string' ? body.password : '',
      confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      email: result.email,
      expiresAt: result.expiresAt,
    });
  });

  app.post('/api/cms-auth/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
    };
    const result = authService.login({
      email: typeof body.email === 'string' ? body.email : '',
      password: typeof body.password === 'string' ? body.password : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      email: result.email,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/cms-auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = authService.verifyBearerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      email: verified.payload.sub,
      expiresAt: verified.payload.exp,
    });
  });

  app.post('/api/cms-auth/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(authService.logout(req.headers.authorization));
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
