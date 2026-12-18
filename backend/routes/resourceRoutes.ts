import express from 'express';
import { db, createId, type LegalResourceRecord } from '../config/db.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = express.Router();

router.get('/resources', optionalAuth, (req: AuthenticatedRequest, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const rows = db
    .prepare('SELECT * FROM legal_resources ORDER BY category ASC, title ASC')
    .all() as unknown as LegalResourceRecord[];

  let bookmarkedIds = new Set<string>();
  if (req.user) {
    const bRows = db
      .prepare('SELECT resourceId FROM bookmarks WHERE userId = ?')
      .all(req.user.userId) as Array<{ resourceId: string }>;
    bookmarkedIds = new Set(bRows.map((b) => b.resourceId));
  }

  const filtered = rows
    .filter((item) => {
      if (category && category !== 'All' && item.category !== category) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.legislation.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .map((item) => ({
      ...item,
      bookmarked: bookmarkedIds.has(item.resourceId),
    }));

  res.json({ resources: filtered });
});

router.get('/bookmarks', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, b.bookmarkId, b.createdAt as bookmarkedAt
       FROM bookmarks b
       JOIN legal_resources r ON b.resourceId = r.resourceId
       WHERE b.userId = ?
       ORDER BY b.createdAt DESC`
    )
    .all(req.user!.userId) as unknown as Array<LegalResourceRecord & { bookmarkId: string; bookmarkedAt: string }>;

  res.json({ bookmarks: rows });
});

router.post('/bookmarks/:resourceId', requireAuth, (req: AuthenticatedRequest, res) => {
  const resource = db
    .prepare('SELECT resourceId FROM legal_resources WHERE resourceId = ?')
    .get(req.params.resourceId);
  if (!resource) {
    res.status(404).json({ error: 'Legal resource not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT bookmarkId FROM bookmarks WHERE userId = ? AND resourceId = ?')
    .get(req.user!.userId, req.params.resourceId) as { bookmarkId: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM bookmarks WHERE bookmarkId = ?').run(existing.bookmarkId);
    res.json({ bookmarked: false });
    return;
  }

  db.prepare(
    'INSERT INTO bookmarks (bookmarkId, userId, resourceId, createdAt) VALUES (?, ?, ?, ?)'
  ).run(createId('bmk'), req.user!.userId, req.params.resourceId, new Date().toISOString());

  res.json({ bookmarked: true });
});

router.get('/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;

  const convCount = (
    db.prepare('SELECT COUNT(*) as count FROM conversations WHERE userId = ?').get(userId) as { count: number }
  ).count;
  const docCount = (
    db.prepare('SELECT COUNT(*) as count FROM documents WHERE userId = ?').get(userId) as { count: number }
  ).count;
  const bookmarkCount = (
    db.prepare('SELECT COUNT(*) as count FROM bookmarks WHERE userId = ?').get(userId) as { count: number }
  ).count;

  const recentConversations = (
    db
      .prepare(
        'SELECT conversationId, title, jurisdiction, language, messages, updatedAt FROM conversations WHERE userId = ? ORDER BY updatedAt DESC LIMIT 5'
      )
      .all(userId) as Array<{
        conversationId: string;
        title: string;
        jurisdiction: string;
        language: string;
        messages: string;
        updatedAt: string;
      }>
  ).map((c) => ({
    conversationId: c.conversationId,
    title: c.title,
    jurisdiction: c.jurisdiction,
    language: c.language,
    messageCount: (JSON.parse(c.messages) as unknown[]).length,
    updatedAt: c.updatedAt,
  }));

  const recentDocuments = (
    db
      .prepare(
        'SELECT documentId, filename, fileType, pageCount, analysisJson, uploadedAt FROM documents WHERE userId = ? ORDER BY uploadedAt DESC LIMIT 5'
      )
      .all(userId) as Array<{
        documentId: string;
        filename: string;
        fileType: string;
        pageCount: number;
        analysisJson: string;
        uploadedAt: string;
      }>
  ).map((d) => {
    const analysis = JSON.parse(d.analysisJson);
    return {
      documentId: d.documentId,
      filename: d.filename,
      fileType: d.fileType,
      pageCount: d.pageCount,
      documentType: analysis.documentType || 'Legal Document',
      uploadedAt: d.uploadedAt,
    };
  });

  const savedResources = db
    .prepare(
      `SELECT r.*, b.createdAt as bookmarkedAt
       FROM bookmarks b
       JOIN legal_resources r ON b.resourceId = r.resourceId
       WHERE b.userId = ?
       ORDER BY b.createdAt DESC
       LIMIT 6`
    )
    .all(userId);

  res.json({
    stats: {
      totalConversations: convCount,
      totalDocuments: docCount,
      totalBookmarks: bookmarkCount,
    },
    recentConversations,
    recentDocuments,
    savedResources,
  });
});

export default router;
