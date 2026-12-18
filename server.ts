import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { apiLimiter } from './backend/middleware/auth.ts';
import authRoutes from './backend/routes/authRoutes.ts';
import chatRoutes from './backend/routes/chatRoutes.ts';
import documentRoutes from './backend/routes/documentRoutes.ts';
import resourceRoutes from './backend/routes/resourceRoutes.ts';
import adminRoutes from './backend/routes/adminRoutes.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'LegalMate API' });
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api', chatRoutes);
  app.use('/api', documentRoutes);
  app.use('/api', resourceRoutes);
  app.use('/api', adminRoutes);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LegalMate server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LegalMate server:', err);
  process.exit(1);
});
