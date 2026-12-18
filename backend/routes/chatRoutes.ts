import express from 'express';
import { db, createId } from '../config/db.ts';
import {
  aiLimiter,
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  generateLegalChatResponse,
  streamLegalChatResponse,
  type ChatTurn,
} from '../services/aiService.ts';

const router = express.Router();

interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ConversationRow {
  conversationId: string;
  userId: string | null;
  title: string;
  jurisdiction: string;
  language: string;
  messages: string;
  createdAt: string;
  updatedAt: string;
}

function buildConversationTitle(message: string): string {
  const clean = message.replace(/\s+/g, ' ').trim();
  if (clean.length <= 54) return clean;
  return `${clean.slice(0, 51)}...`;
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: ChatTurn[] = [];
  for (const item of raw.slice(-16)) {
    if (
      item &&
      typeof item === 'object' &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string' &&
      item.content.trim().length > 0
    ) {
      turns.push({ role: item.role, content: item.content.slice(0, 8000) });
    }
  }
  return turns;
}

function logLegalQuery(question: string, jurisdiction: string) {
  try {
    db.prepare('INSERT INTO query_logs (question, jurisdiction, createdAt) VALUES (?, ?, ?)').run(
      question.slice(0, 200),
      jurisdiction,
      new Date().toISOString()
    );
  } catch {
    // Non-critical analytics write
  }
}

function mapAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'AI service key is not configured yet. Please check Settings > Secrets for GEMINI_API_KEY.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'The AI service is currently experiencing high traffic. Please wait a few seconds and retry.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 502,
      message: 'The AI service could not verify the configured API key. Please check Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to generate a legal explanation right now. Please try again.',
  };
}

router.post('/chat', aiLimiter, optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { message, conversationId, jurisdiction, language, history } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please enter a legal question before sending.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Question is too long. Please keep messages under 4,000 characters.' });
      return;
    }

    const activeJurisdiction =
      typeof jurisdiction === 'string' && jurisdiction.trim() ? jurisdiction.trim().slice(0, 60) : 'India';
    const activeLanguage =
      typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';

    let existingConv: ConversationRow | undefined;
    let storedMessages: StoredMessage[] = [];

    if (req.user && typeof conversationId === 'string' && conversationId.trim()) {
      existingConv = db
        .prepare('SELECT * FROM conversations WHERE conversationId = ?')
        .get(conversationId.trim()) as ConversationRow | undefined;
      if (existingConv && existingConv.userId !== req.user.userId) {
        res.status(403).json({ error: 'You do not have access to this conversation.' });
        return;
      }
      if (existingConv) {
        storedMessages = JSON.parse(existingConv.messages) as StoredMessage[];
      }
    }

    const priorTurns: ChatTurn[] =
      storedMessages.length > 0
        ? storedMessages.map((m) => ({ role: m.role, content: m.content }))
        : sanitizeHistory(history);

    logLegalQuery(message.trim(), activeJurisdiction);

    const reply = await generateLegalChatResponse({
      message: message.trim(),
      history: priorTurns,
      jurisdiction: activeJurisdiction,
      language: activeLanguage,
    });

    const now = new Date().toISOString();
    const userMsg: StoredMessage = {
      id: createId('msg'),
      role: 'user',
      content: message.trim(),
      timestamp: now,
    };
    const aiMsg: StoredMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: reply,
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...storedMessages, userMsg, aiMsg];
    let finalConvId = existingConv?.conversationId || (typeof conversationId === 'string' && conversationId ? conversationId : createId('conv'));
    let finalTitle = existingConv?.title || buildConversationTitle(message);

    if (req.user) {
      if (existingConv) {
        db.prepare(
          'UPDATE conversations SET messages = ?, jurisdiction = ?, language = ?, updatedAt = ? WHERE conversationId = ?'
        ).run(JSON.stringify(updatedMessages), activeJurisdiction, activeLanguage, now, existingConv.conversationId);
      } else {
        finalConvId = createId('conv');
        db.prepare(
          `INSERT INTO conversations (conversationId, userId, title, jurisdiction, language, messages, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          finalConvId,
          req.user.userId,
          finalTitle,
          activeJurisdiction,
          activeLanguage,
          JSON.stringify(updatedMessages),
          now,
          now
        );
      }
    }

    res.json({
      conversationId: finalConvId,
      title: finalTitle,
      jurisdiction: activeJurisdiction,
      language: activeLanguage,
      reply,
      messages: updatedMessages,
      persisted: Boolean(req.user),
    });
  } catch (err) {
    console.error('Chat error:', err);
    const mapped = mapAiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/chat/stream', aiLimiter, optionalAuth, async (req: AuthenticatedRequest, res) => {
  const { message, conversationId, jurisdiction, language, history, replaceLastAssistant } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'Please enter a legal question before sending.' });
    return;
  }
  if (message.length > 4000) {
    res.status(400).json({ error: 'Question is too long. Please keep messages under 4,000 characters.' });
    return;
  }

  const activeJurisdiction =
    typeof jurisdiction === 'string' && jurisdiction.trim() ? jurisdiction.trim().slice(0, 60) : 'India';
  const activeLanguage =
    typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';

  let existingConv: ConversationRow | undefined;
  let storedMessages: StoredMessage[] = [];

  if (req.user && typeof conversationId === 'string' && conversationId.trim()) {
    existingConv = db
      .prepare('SELECT * FROM conversations WHERE conversationId = ?')
      .get(conversationId.trim()) as ConversationRow | undefined;
    if (existingConv && existingConv.userId !== req.user.userId) {
      res.status(403).json({ error: 'You do not have access to this conversation.' });
      return;
    }
    if (existingConv) {
      storedMessages = JSON.parse(existingConv.messages) as StoredMessage[];
      if (replaceLastAssistant && storedMessages.length > 0 && storedMessages[storedMessages.length - 1].role === 'assistant') {
        storedMessages = storedMessages.slice(0, -1);
      }
    }
  }

  const priorTurns: ChatTurn[] =
    storedMessages.length > 0
      ? storedMessages
          .filter((_, idx) => !(replaceLastAssistant && idx === storedMessages.length - 1 && storedMessages[idx].role === 'user'))
          .map((m) => ({ role: m.role, content: m.content }))
      : sanitizeHistory(history);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    if (!replaceLastAssistant) {
      logLegalQuery(message.trim(), activeJurisdiction);
    }

    const fullReply = await streamLegalChatResponse(
      {
        message: message.trim(),
        history: priorTurns,
        jurisdiction: activeJurisdiction,
        language: activeLanguage,
      },
      (chunk) => {
        sendEvent('delta', { text: chunk });
      }
    );

    const now = new Date().toISOString();
    const nextMessages = [...storedMessages];
    if (!replaceLastAssistant) {
      nextMessages.push({
        id: createId('msg'),
        role: 'user',
        content: message.trim(),
        timestamp: now,
      });
    }
    nextMessages.push({
      id: createId('msg'),
      role: 'assistant',
      content: fullReply,
      timestamp: new Date().toISOString(),
    });

    let finalConvId =
      existingConv?.conversationId || (typeof conversationId === 'string' && conversationId ? conversationId : createId('conv'));
    const finalTitle = existingConv?.title || buildConversationTitle(message);

    if (req.user) {
      if (existingConv) {
        db.prepare(
          'UPDATE conversations SET messages = ?, jurisdiction = ?, language = ?, updatedAt = ? WHERE conversationId = ?'
        ).run(JSON.stringify(nextMessages), activeJurisdiction, activeLanguage, now, existingConv.conversationId);
      } else {
        finalConvId = createId('conv');
        db.prepare(
          `INSERT INTO conversations (conversationId, userId, title, jurisdiction, language, messages, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          finalConvId,
          req.user.userId,
          finalTitle,
          activeJurisdiction,
          activeLanguage,
          JSON.stringify(nextMessages),
          now,
          now
        );
      }
    }

    sendEvent('done', {
      conversationId: finalConvId,
      title: finalTitle,
      jurisdiction: activeJurisdiction,
      language: activeLanguage,
      reply: fullReply,
      messages: nextMessages,
      persisted: Boolean(req.user),
    });
    res.end();
  } catch (err) {
    console.error('Stream chat error:', err);
    const mapped = mapAiError(err);
    sendEvent('error', { error: mapped.message });
    res.end();
  }
});

router.get('/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const rows = db
    .prepare(
      'SELECT conversationId, title, jurisdiction, language, messages, createdAt, updatedAt FROM conversations WHERE userId = ? ORDER BY updatedAt DESC'
    )
    .all(req.user!.userId) as unknown as ConversationRow[];

  const mapped = rows
    .map((r) => {
      const msgs = JSON.parse(r.messages) as StoredMessage[];
      return {
        conversationId: r.conversationId,
        title: r.title,
        jurisdiction: r.jurisdiction,
        language: r.language,
        messageCount: msgs.length,
        preview: msgs[msgs.length - 1]?.content.slice(0, 120) || '',
        messages: msgs,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    })
    .filter((c) => {
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    });

  res.json({ conversations: mapped });
});

router.get('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare('SELECT * FROM conversations WHERE conversationId = ?')
    .get(req.params.id) as ConversationRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  if (row.userId !== req.user!.userId) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  res.json({
    conversation: {
      conversationId: row.conversationId,
      title: row.title,
      jurisdiction: row.jurisdiction,
      language: row.language,
      messages: JSON.parse(row.messages),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    },
  });
});

router.delete('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare('SELECT userId FROM conversations WHERE conversationId = ?')
    .get(req.params.id) as { userId: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  if (row.userId !== req.user!.userId) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  db.prepare('DELETE FROM conversations WHERE conversationId = ?').run(req.params.id);
  res.json({ deleted: true });
});

export default router;
