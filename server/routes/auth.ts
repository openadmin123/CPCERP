import { Router } from 'express';
import { db } from '../db';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is missing');
}

const router = Router();

function hashPassword(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return 'hash_' + Math.abs(hash).toString(16);
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password, turnstileToken } = req.body;

  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (secretKey) {
    if (!turnstileToken) {
       return res.status(403).json({ error: '请完成人机验证' });
    }
    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `secret=${encodeURIComponent(secretKey)}&response=${encodeURIComponent(turnstileToken)}`
    });
    const verifyData = await verifyRes.json();
    if (!verifyData.success) {
       return res.status(403).json({ error: '人机验证失败，请重试' });
    }
  }

  try {
    const user = await db('users').where({ username }).first();
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    // Check if new bcrypt hash or old format hash
    const isBcrypt = user.password_hash.startsWith('$2a$') || user.password_hash.startsWith('$2b$');
    let isMatch = false;
    
    if (isBcrypt) {
       isMatch = await bcrypt.compare(password, user.password_hash);
    } else {
       isMatch = user.password_hash === hashPassword(password);
    }

    if (!isMatch) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: '系统异常，登录失败', debug: error instanceof Error ? error.message : String(error) });
  }
});

export default router;
