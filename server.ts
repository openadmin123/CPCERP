import dotenv from 'dotenv';
dotenv.config({ override: true });
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initDb } from './server/db';
import materialsRouter from './server/routes/materials';
import productsRouter from './server/routes/products';
import ordersRouter from './server/routes/orders';
import outboundRouter from './server/routes/outbound';
import dashboardRouter from './server/routes/dashboard';
import authRouter from './server/routes/auth';
import logsRouter from './server/routes/logs';
import usersRouter from './server/routes/users';
import plmRouter from './server/routes/plm';

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

const logSystemError = (entry: Record<string, unknown>) => {
  console.error(`[SYSTEM_ERROR] ${JSON.stringify({ timestamp: new Date().toISOString(), ...entry })}`);
};

app.use((req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode < 400 || req.path === '/api/errors') return;
    logSystemError({
      source: 'http',
      method: req.method,
      path: req.path,
      status: res.statusCode,
      username: (req as any).user?.username,
      ip: req.ip
    });
  });
  next();
});

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Public API
app.use('/api/auth', authRouter);

// Auth Middleware
import jwt from 'jsonwebtoken';
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET process environment variable is not defined');
}

const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未授权访问' });
  }
  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: '未授权访问' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    (req as any).user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: '未授权访问' });
  }
};

app.post('/api/errors', requireAuth, (req, res) => {
  const { source, message, stack, url, method, status } = req.body || {};
  logSystemError({
    source: 'client',
    clientSource: typeof source === 'string' ? source.slice(0, 80) : 'unknown',
    message: typeof message === 'string' ? message.slice(0, 1000) : 'Unknown client error',
    stack: typeof stack === 'string' ? stack.slice(0, 4000) : undefined,
    url: typeof url === 'string' ? url.slice(0, 300) : undefined,
    method: typeof method === 'string' ? method.slice(0, 20) : undefined,
    status: Number.isInteger(status) ? status : undefined,
    username: (req as any).user?.username,
    ip: req.ip
  });
  res.status(204).end();
});

// Protected API Routes
app.use('/api/materials', requireAuth, materialsRouter);
app.use('/api/products', requireAuth, productsRouter);
app.use('/api/orders', requireAuth, ordersRouter);
app.use('/api/outbound', requireAuth, outboundRouter);
app.use('/api/dashboard', requireAuth, dashboardRouter);
app.use('/api/logs', requireAuth, logsRouter);
app.use('/api/users', requireAuth, usersRouter);
app.use('/api/plm', requireAuth, plmRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'HELLO THERE 999', 
    dbClient: process.env.DB_CLIENT, 
    jwtSecretLen: process.env.JWT_SECRET ? process.env.JWT_SECRET.length : 0 
  });
});

// Import fs for error logging
import fs from 'fs';

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] - [${req.method} ${req.url}] - [${err.message}] \n ${err.stack} \n\n`;
  logSystemError({ source: 'express', method: req.method, path: req.path, message: err.message, stack: err.stack });
  
  fs.stat('error.log', (errStat, stats) => {
    if (!errStat && stats.size > 5 * 1024 * 1024) {
      fs.writeFile('error.log', logMessage, (fsErr) => {
        if (fsErr) console.error('Failed to write to error.log:', fsErr);
      });
    } else {
      fs.appendFile('error.log', logMessage, (fsErr) => {
        if (fsErr) console.error('Failed to write to error.log:', fsErr);
      });
    }
  });

  res.status(500).json({ error: '系统内部错误', message: err.message });
});

async function startServer() {
  // Use process.env.PORT in production (for Baota/Vercel/Docker), but hardcode 3000 in dev (for Sandbox)
  const PORT = process.env.NODE_ENV === 'production' ? parseInt(process.env.PORT || '3000', 10) : 3000;

  // Initialize DB Schema
  await initDb();
  console.log('Database initialized');

  // Vite Middleware for Development / Dist for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // production mode
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch(console.error);
