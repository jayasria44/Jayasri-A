import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { db, createId } from '../config/db.ts';
import {
  aiLimiter,
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  analyzeDocumentWithAI,
  answerDocumentQuestionWithRAG,
  type ChatTurn,
  type DocumentChunk,
} from '../services/aiService.ts';
import {
  extractDocumentContent,
  retrieveRelevantChunks,
  type ExtractedPage,
} from '../services/documentService.ts';

const router = express.Router();

const DOC_TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function signGuestDocToken(documentId: string): string {
  return crypto.createHmac('sha256', DOC_TOKEN_SECRET).update(documentId).digest('base64url');
}

function verifyGuestDocToken(documentId: string, token: string | undefined): boolean {
  if (!token) return false;
  const expected = signGuestDocToken(documentId);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
    files: 1,
  },
});

interface DocumentRow {
  documentId: string;
  userId: string | null;
  filename: string;
  fileType: string;
  fileSize: number;
  pageCount: number;
  extractedText: string;
  pagesJson: string;
  chunksJson: string;
  analysisJson: string;
  chatHistoryJson: string;
  uploadedAt: string;
}

function authorizeDocumentAccess(
  doc: DocumentRow,
  req: AuthenticatedRequest
): boolean {
  if (doc.userId) {
    return Boolean(req.user && doc.userId === req.user.userId);
  }
  const guestToken = typeof req.headers['x-document-token'] === 'string'
    ? req.headers['x-document-token']
    : typeof req.query.docToken === 'string'
      ? req.query.docToken
      : undefined;
  return verifyGuestDocToken(doc.documentId, guestToken);
}

router.post(
  '/documents/analyze',
  aiLimiter,
  optionalAuth,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'File exceeds the 10 MB upload limit.' });
          return;
        }
        res.status(400).json({ error: err.message });
        return;
      }
      if (err) {
        res.status(400).json({ error: 'File upload failed.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF, DOCX, or TXT file to analyze.' });
        return;
      }

      const jurisdiction =
        typeof req.body?.jurisdiction === 'string' && req.body.jurisdiction.trim()
          ? req.body.jurisdiction.trim().slice(0, 60)
          : 'India';

      const extracted = await extractDocumentContent(
        file.buffer,
        file.originalname,
        file.mimetype
      );

      const analysis = await analyzeDocumentWithAI(
        extracted.filename,
        extracted.pages,
        jurisdiction
      );

      const documentId = createId('doc');
      const uploadedAt = new Date().toISOString();

      db.prepare(
        `INSERT INTO documents (
          documentId, userId, filename, fileType, fileSize, pageCount,
          extractedText, pagesJson, chunksJson, analysisJson, chatHistoryJson, uploadedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        documentId,
        req.user?.userId || null,
        extracted.filename,
        extracted.fileType,
        file.size,
        extracted.pageCount,
        extracted.extractedText,
        JSON.stringify(extracted.pages),
        JSON.stringify(extracted.chunks),
        JSON.stringify(analysis),
        JSON.stringify([]),
        uploadedAt
      );

      const docToken = req.user ? undefined : signGuestDocToken(documentId);

      res.status(201).json({
        document: {
          documentId,
          filename: extracted.filename,
          fileType: extracted.fileType,
          fileSize: file.size,
          pageCount: extracted.pageCount,
          pages: extracted.pages,
          extractedText: extracted.extractedText,
          analysis,
          chatHistory: [],
          uploadedAt,
          persistedToAccount: Boolean(req.user),
        },
        docToken,
      });
    } catch (err) {
      console.error('Document analyze error:', err);
      const message = err instanceof Error ? err.message : 'Unable to analyze this document.';
      const status =
        message.includes('Unsupported file') || message.includes('No readable text') || message.includes('Invalid MIME')
          ? 400
          : message.includes('GEMINI_API_KEY')
            ? 503
            : 500;
      res.status(status).json({ error: message });
    }
  }
);

router.get('/documents', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      'SELECT documentId, filename, fileType, fileSize, pageCount, analysisJson, uploadedAt FROM documents WHERE userId = ? ORDER BY uploadedAt DESC'
    )
    .all(req.user!.userId) as Array<{
      documentId: string;
      filename: string;
      fileType: string;
      fileSize: number;
      pageCount: number;
      analysisJson: string;
      uploadedAt: string;
    }>;

  const documents = rows.map((r) => {
    const analysis = JSON.parse(r.analysisJson);
    return {
      documentId: r.documentId,
      filename: r.filename,
      fileType: r.fileType,
      fileSize: r.fileSize,
      pageCount: r.pageCount,
      documentType: analysis.documentType || 'Legal Document',
      summary: analysis.plainLanguageSummary || '',
      uploadedAt: r.uploadedAt,
    };
  });

  res.json({ documents });
});

router.get('/documents/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const doc = db
    .prepare('SELECT * FROM documents WHERE documentId = ?')
    .get(req.params.id) as DocumentRow | undefined;

  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (!authorizeDocumentAccess(doc, req)) {
    res.status(403).json({ error: 'You do not have permission to view this document.' });
    return;
  }

  res.json({
    document: {
      documentId: doc.documentId,
      filename: doc.filename,
      fileType: doc.fileType,
      fileSize: doc.fileSize,
      pageCount: doc.pageCount,
      pages: JSON.parse(doc.pagesJson) as ExtractedPage[],
      extractedText: doc.extractedText,
      analysis: JSON.parse(doc.analysisJson),
      chatHistory: JSON.parse(doc.chatHistoryJson),
      uploadedAt: doc.uploadedAt,
      persistedToAccount: Boolean(doc.userId),
    },
  });
});

router.post('/documents/:id/ask', aiLimiter, optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const doc = db
      .prepare('SELECT * FROM documents WHERE documentId = ?')
      .get(req.params.id) as DocumentRow | undefined;

    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (!authorizeDocumentAccess(doc, req)) {
      res.status(403).json({ error: 'You do not have permission to query this document.' });
      return;
    }

    const { question, jurisdiction } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Please enter a question about your document.' });
      return;
    }
    if (question.length > 2000) {
      res.status(400).json({ error: 'Question is too long (maximum 2,000 characters).' });
      return;
    }

    const chunks = JSON.parse(doc.chunksJson) as DocumentChunk[];
    const analysis = JSON.parse(doc.analysisJson);
    const history = JSON.parse(doc.chatHistoryJson) as Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      citedPages?: number[];
      timestamp: string;
    }>;

    const relevantChunks = retrieveRelevantChunks(chunks, question.trim(), 5);
    const citedPages = Array.from(new Set(relevantChunks.map((c) => c.pageNumber))).sort((a, b) => a - b);

    const chatTurns: ChatTurn[] = history.map((h) => ({ role: h.role, content: h.content }));
    const activeJurisdiction =
      typeof jurisdiction === 'string' && jurisdiction.trim() ? jurisdiction.trim() : 'India';

    const answer = await answerDocumentQuestionWithRAG({
      filename: doc.filename,
      question: question.trim(),
      retrievedChunks: relevantChunks,
      summary: analysis.plainLanguageSummary || '',
      history: chatTurns,
      jurisdiction: activeJurisdiction,
    });

    const updatedHistory = [
      ...history,
      {
        id: createId('dmsg'),
        role: 'user' as const,
        content: question.trim(),
        timestamp: new Date().toISOString(),
      },
      {
        id: createId('dmsg'),
        role: 'assistant' as const,
        content: answer,
        citedPages,
        timestamp: new Date().toISOString(),
      },
    ];

    db.prepare('UPDATE documents SET chatHistoryJson = ? WHERE documentId = ?').run(
      JSON.stringify(updatedHistory),
      doc.documentId
    );

    res.json({
      answer,
      citedPages,
      chatHistory: updatedHistory,
    });
  } catch (err) {
    console.error('Document Q&A error:', err);
    const message = err instanceof Error ? err.message : 'Unable to answer your document question.';
    res.status(500).json({ error: message });
  }
});

router.delete('/documents/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const doc = db
    .prepare('SELECT userId FROM documents WHERE documentId = ?')
    .get(req.params.id) as { userId: string | null } | undefined;

  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (doc.userId !== req.user!.userId) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  db.prepare('DELETE FROM documents WHERE documentId = ?').run(req.params.id);
  res.json({ deleted: true });
});

export default router;
