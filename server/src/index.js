import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';

import healthRouter from './routes/health.js';
import jobsRouter from './routes/jobs.js';
import profileRouter from './routes/profile.js';
import authorizedAtsRouter from './routes/authorizedAts.js';
import browserRouter from './routes/browser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env when running locally or from server/
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const corsOrigin = (process.env.CORS_ORIGIN || '').trim();
app.use(
  cors({
    origin: corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : true,
    credentials: false,
  })
);

app.use(express.json({ limit: '2mb' }));

// Stateless API routes
app.use('/api/health', healthRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/profile', profileRouter);
app.use('/api/authorized-ats', authorizedAtsRouter);
app.use('/api/browser', browserRouter);

// Serve built React frontend in production (single-service Render deployment)
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  res.status(err.statusCode || 500).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`Remote Job Applier stateless API listening on port ${PORT}`);
});
