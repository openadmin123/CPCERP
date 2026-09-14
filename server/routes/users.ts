import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../db';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const router = Router();

const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if ((req as any).user?.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Requires admin privileges' });
  }
};

const requireAdminOrSelf = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user;
  if (user?.role === 'admin' || user?.id === req.params.id) next();
  else res.status(403).json({ error: '只能修改自己的密码或由管理员重置' });
};

async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

// GET /api/users
router.get('/', async (req, res) => {
  try {
    const users = await db('users').select('id', 'username', 'name', 'role', 'created_at as createdAt');
    res.json(users);
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ error: '获取用户列表失败' });
  }
});

// POST /api/users
router.post('/', requireAdmin, async (req, res) => {
  const { username, password, name, role } = req.body;
  try {
    const existing = await db('users').where({ username }).first();
    if (existing) {
      return res.status(400).json({ error: '该用户名已经存在，不可重复注册' });
    }

    const id = `u-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newUser = {
      id,
      username,
      password_hash: await hashPassword(password),
      name,
      role
    };

    await db('users').insert(newUser);
    res.status(201).json({ id, username, name, role });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: '创建用户失败' });
  }
});

// PUT /api/users/:id/password
router.put('/:id/password', requireAdminOrSelf, async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;
  try {
    const newHash = await hashPassword(password);
    await db('users').where({ id }).update({ password_hash: newHash });
    res.json({ message: '密码更新成功' });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({ error: '重置密码失败' });
  }
});

export default router;
