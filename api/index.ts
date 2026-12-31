import express from 'express';
import path from 'node:path';
import { registerApiRoutes } from '../src/server/apiRouter.ts';

const app = express();
registerApiRoutes(app, {
  dataDir: path.resolve('/tmp', 'gallery-sports-data'),
  requireDurableAuthStorage: true,
});

export default app;
