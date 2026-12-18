import crypto from 'node:crypto';
import express from 'express';
import { db, createId, type LegalResourceRecord } from '../config/db.ts';
import {
  authLimiter,
  hashPassword,
  requireAdmin,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function verifyEnvPasscode(candidate: string): boolean {
  const configured = getEnvPasscode();
  if (!configured) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(configured);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.get('/admin/bootstrap-status', (_req, res) => {
  const adminCount = (
    db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get() as { count: number }
  ).count;
  const envPasscodeConfigured = Boolean(getEnvPasscode());
  res.json({
    hasAdminAccount: adminCount > 0,
    envPasscodeConfigured,
    needsAdminSetup: adminCount === 0 && !envPasscodeConfigured,
  });
});

// One-time first-run admin setup (locks once an admin exists, or requires ADMIN_PASSCODE if configured)
router.post('/admin/claim', authLimiter, (req, res) => {
  try {
    const { name, email, password, passcode } = req.body ?? {};
    const adminCount = (
      db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get() as { count: number }
    ).count;
    const envPasscodeConfigured = Boolean(getEnvPasscode());

    if (envPasscodeConfigured) {
      if (typeof passcode !== 'string' || !verifyEnvPasscode(passcode)) {
        res.status(403).json({ error: 'Invalid administrator passcode.' });
        return;
      }
    } else if (adminCount > 0) {
      res.status(403).json({
        error: 'An administrator account has already been configured. Please sign in with your administrator credentials.',
      });
      return;
    }

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Please enter a valid full name.' });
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
    const existing = db.prepare('SELECT userId FROM users WHERE email = ?').get(normalizedEmail) as
      | { userId: string }
      | undefined;

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    if (existing) {
      db.prepare('UPDATE users SET name = ?, passwordHash = ?, role = ? WHERE userId = ?').run(
        name.trim(),
        passwordHash,
        'admin',
        existing.userId
      );
      const token = signAuthToken({ userId: existing.userId, role: 'admin' });
      res.json({
        token,
        user: {
          userId: existing.userId,
          name: name.trim(),
          email: normalizedEmail,
          role: 'admin',
          createdAt: now,
        },
      });
      return;
    }

    const userId = createId('adm');
    db.prepare(
      'INSERT INTO users (userId, name, email, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, name.trim(), normalizedEmail, passwordHash, 'admin', now);

    const token = signAuthToken({ userId, role: 'admin' });
    res.status(201).json({
      token,
      user: { userId, name: name.trim(), email: normalizedEmail, role: 'admin', createdAt: now },
    });
  } catch (err) {
    console.error('Admin claim error:', err);
    res.status(500).json({ error: 'Unable to configure administrator access.' });
  }
});

router.get('/admin/overview', requireAdmin, (_req, res) => {
  const totalUsers = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
  const totalConversations = (
    db.prepare('SELECT COUNT(*) as count FROM conversations').get() as { count: number }
  ).count;
  const totalDocuments = (
    db.prepare('SELECT COUNT(*) as count FROM documents').get() as { count: number }
  ).count;
  const totalResources = (
    db.prepare('SELECT COUNT(*) as count FROM legal_resources').get() as { count: number }
  ).count;
  const totalQueriesLogged = (
    db.prepare('SELECT COUNT(*) as count FROM query_logs').get() as { count: number }
  ).count;

  const topQuestions = db
    .prepare(
      `SELECT question, jurisdiction, COUNT(*) as count, MAX(createdAt) as lastAsked
       FROM query_logs
       GROUP BY LOWER(TRIM(question)), jurisdiction
       ORDER BY count DESC, lastAsked DESC
       LIMIT 10`
    )
    .all();

  const jurisdictionBreakdown = db
    .prepare(
      `SELECT jurisdiction, COUNT(*) as count
       FROM query_logs
       GROUP BY jurisdiction
       ORDER BY count DESC
       LIMIT 8`
    )
    .all();

  const users = db
    .prepare('SELECT userId, name, email, role, createdAt FROM users ORDER BY createdAt DESC')
    .all();

  const resources = db
    .prepare('SELECT * FROM legal_resources ORDER BY updatedAt DESC')
    .all() as unknown as LegalResourceRecord[];

  res.json({
    stats: {
      totalUsers,
      totalConversations,
      totalDocuments,
      totalResources,
      totalQueriesLogged,
    },
    topQuestions,
    jurisdictionBreakdown,
    users,
    resources,
  });
});

router.patch('/admin/users/:userId/role', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { role } = req.body ?? {};
  if (role !== 'user' && role !== 'admin') {
    res.status(400).json({ error: 'Role must be either "user" or "admin".' });
    return;
  }
  if (req.params.userId === req.user!.userId && role !== 'admin') {
    res.status(400).json({ error: 'You cannot remove your own administrator role.' });
    return;
  }

  const existing = db.prepare('SELECT userId FROM users WHERE userId = ?').get(req.params.userId);
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  db.prepare('UPDATE users SET role = ? WHERE userId = ?').run(role, req.params.userId);
  res.json({ updated: true, userId: req.params.userId, role });
});

router.post('/admin/resources', requireAdmin, (req, res) => {
  const { title, category, summary, content, legislation, officialSourceTitle, officialSourceUrl, jurisdiction } =
    req.body ?? {};

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    typeof category !== 'string' ||
    !category.trim() ||
    typeof summary !== 'string' ||
    !summary.trim() ||
    typeof content !== 'string' ||
    !content.trim() ||
    typeof legislation !== 'string' ||
    !legislation.trim() ||
    typeof officialSourceTitle !== 'string' ||
    !officialSourceTitle.trim() ||
    typeof officialSourceUrl !== 'string' ||
    !isSafeHttpUrl(officialSourceUrl.trim())
  ) {
    res.status(400).json({
      error: 'All resource fields are required, and the official source URL must start with https:// or http://.',
    });
    return;
  }

  const resourceId = createId('res');
  const updatedAt = new Date().toISOString();
  const activeJurisdiction =
    typeof jurisdiction === 'string' && jurisdiction.trim() ? jurisdiction.trim() : 'India';

  db.prepare(
    `INSERT INTO legal_resources (
      resourceId, title, category, summary, content, legislation,
      officialSourceTitle, officialSourceUrl, jurisdiction, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    resourceId,
    title.trim(),
    category.trim(),
    summary.trim(),
    content.trim(),
    legislation.trim(),
    officialSourceTitle.trim(),
    officialSourceUrl.trim(),
    activeJurisdiction,
    updatedAt
  );

  res.status(201).json({
    resource: {
      resourceId,
      title: title.trim(),
      category: category.trim(),
      summary: summary.trim(),
      content: content.trim(),
      legislation: legislation.trim(),
      officialSourceTitle: officialSourceTitle.trim(),
      officialSourceUrl: officialSourceUrl.trim(),
      jurisdiction: activeJurisdiction,
      updatedAt,
    },
  });
});

router.put('/admin/resources/:resourceId', requireAdmin, (req, res) => {
  const existing = db
    .prepare('SELECT resourceId FROM legal_resources WHERE resourceId = ?')
    .get(req.params.resourceId);
  if (!existing) {
    res.status(404).json({ error: 'Legal resource not found.' });
    return;
  }

  const { title, category, summary, content, legislation, officialSourceTitle, officialSourceUrl, jurisdiction } =
    req.body ?? {};

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    typeof category !== 'string' ||
    !category.trim() ||
    typeof summary !== 'string' ||
    !summary.trim() ||
    typeof content !== 'string' ||
    !content.trim() ||
    typeof legislation !== 'string' ||
    !legislation.trim() ||
    typeof officialSourceTitle !== 'string' ||
    !officialSourceTitle.trim() ||
    typeof officialSourceUrl !== 'string' ||
    !isSafeHttpUrl(officialSourceUrl.trim())
  ) {
    res.status(400).json({ error: 'All fields and a valid http/https official source URL are required.' });
    return;
  }

  const updatedAt = new Date().toISOString();
  const activeJurisdiction =
    typeof jurisdiction === 'string' && jurisdiction.trim() ? jurisdiction.trim() : 'India';

  db.prepare(
    `UPDATE legal_resources
     SET title = ?, category = ?, summary = ?, content = ?, legislation = ?,
         officialSourceTitle = ?, officialSourceUrl = ?, jurisdiction = ?, updatedAt = ?
     WHERE resourceId = ?`
  ).run(
    title.trim(),
    category.trim(),
    summary.trim(),
    content.trim(),
    legislation.trim(),
    officialSourceTitle.trim(),
    officialSourceUrl.trim(),
    activeJurisdiction,
    updatedAt,
    req.params.resourceId
  );

  res.json({ updated: true });
});

router.delete('/admin/resources/:resourceId', requireAdmin, (req, res) => {
  const existing = db
    .prepare('SELECT resourceId FROM legal_resources WHERE resourceId = ?')
    .get(req.params.resourceId);
  if (!existing) {
    res.status(404).json({ error: 'Legal resource not found.' });
    return;
  }
  db.prepare('DELETE FROM bookmarks WHERE resourceId = ?').run(req.params.resourceId);
  db.prepare('DELETE FROM legal_resources WHERE resourceId = ?').run(req.params.resourceId);
  res.json({ deleted: true });
});

export default router;
