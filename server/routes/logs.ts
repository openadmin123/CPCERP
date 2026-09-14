import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../db';
import crypto from 'crypto';

const router = Router();

const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if ((req as any).user?.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Requires admin privileges' });
  }
};

// GET /api/logs
router.get('/', async (req, res) => {
  try {
    const logs = await db('action_logs').orderBy('created_at', 'desc');
    const formatted = logs.map(l => ({
        ...l,
        timestamp: l.created_at
    }));
    res.json(formatted);
  } catch (error) {
    console.error('Fetch logs error:', error);
    res.status(500).json({ error: '获取日志失败' });
  }
});

// POST /api/logs
router.post('/', async (req, res) => {
  const { username, role, action, details } = req.body;
  try {
    const id = crypto.randomUUID();
    const newLog = {
      id,
      username: username || 'System',
      role: role || 'system',
      ip: req.socket.remoteAddress || '127.0.0.1',
      action,
      details
    };
    await db('action_logs').insert(newLog);
    res.status(201).json(newLog);
  } catch (error) {
    console.error('Create log error:', error);
    res.status(500).json({ error: '创建日志失败' });
  }
});

// DELETE /api/logs
router.delete('/', requireAdmin, async (req, res) => {
    try {
        await db('action_logs').del();
        res.json({ message: '所有日志已被清空' });
    } catch (error) {
        console.error('Clear logs error:', error);
        res.status(500).json({ error: '清空日志失败' });
    }
});

export default router;
