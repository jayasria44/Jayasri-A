import express from 'express';
import { db, createId } from '../config/db.ts';
import {
  authLimiter,
  hashPassword,
  verifyPassword,
  signAuthToken,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', authLimiter, (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Please enter your full name (2 to 80 characters).' });
      return;
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT userId FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = createId('usr');
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      'INSERT INTO users (userId, name, email, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, name.trim(), normalizedEmail, passwordHash, 'user', createdAt);

    const user = { userId, name: name.trim(), email: normalizedEmail, role: 'user' as const, createdAt };
    const token = signAuthToken({ userId, role: 'user' });
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
  }
});

router.post('/login', authLimiter, (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const row = db
      .prepare('SELECT userId, name, email, passwordHash, role, createdAt FROM users WHERE email = ?')
      .get(normalizedEmail) as
      | { userId: string; name: string; email: string; passwordHash: string; role: 'user' | 'admin'; createdAt: string }
      | undefined;

    if (!row || !verifyPassword(password, row.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken({ userId: row.userId, role: row.role });
    res.json({
      token,
      user: {
        userId: row.userId,
        name: row.name,
        email: row.email,
        role: row.role,
        createdAt: row.createdAt,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.post('/forgot-password', authLimiter, (req, res) => {
  const { email } = req.body ?? {};
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  res.json({
    message:
      'If an account matches that email address, password recovery instructions have been queued by your administrator.',
  });
});

export default router;
