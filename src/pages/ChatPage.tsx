import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  History,
  Languages,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import type { ChatMessage, ConversationItem } from '../types/legalmate';

const WELCOME_MESSAGE =
  "Hello! I'm LegalMate AI, your legal information assistant. I can help explain legal concepts, answer general legal questions, and simplify complicated legal documents. What would you like to know today?";

const SUGGESTED_QUESTIONS = [
  'What are my basic consumer rights?',
  'Explain the difference between civil and criminal law.',
  'What should I know before signing a rental agreement?',
  'How can I file a consumer complaint?',
  'Explain the process of filing an FIR in India.',
  'What are the basic rights of an employee?',
];

const JURISDICTIONS = [
  'India',
  'United States',
  'United Kingdom',
  'European Union',
  'Singapore',
  'Canada',
  'Australia',
];

const LANGUAGES = [
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Bengali',
  'Marathi',
  'Kannada',
  'Malayalam',
  'Gujarati',
  'Punjabi',
];

export function ChatPage() {
  const { user, apiFetch, notify } = useAuth();
  const { query, navigate } = useRouter();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [jurisdiction, setJurisdiction] = useState('India');
  const [language, setLanguage] = useState('English');

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const initialQueryHandledRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingText, isStreaming]);

  const loadConversations = async (searchTerm = '') => {
    if (!user) return;
    setHistoryLoading(true);
    try {
      const qs = searchTerm.trim() ? `?q=${encodeURIComponent(searchTerm.trim())}` : '';
      const res = await apiFetch(`/api/conversations${qs}`);
      const data = await res.json();
      if (res.ok) {
        setConversations(data.conversations || []);
      }
    } catch {
      // Quietly handle transient sidebar load failure
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadConversations(historySearch);
    } else {
      setConversations([]);
    }
  }, [user]);

  useEffect(() => {
    const convIdParam = query.get('id');
    const qParam = query.get('q');
    const autoParam = query.get('auto');

    if (convIdParam && user) {
      apiFetch(`/api/conversations/${convIdParam}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.conversation) {
            setActiveConvId(data.conversation.conversationId);
            setMessages(data.conversation.messages || []);
            setJurisdiction(data.conversation.jurisdiction || 'India');
            setLanguage(data.conversation.language || 'English');
          }
        })
        .catch(() => {});
    } else if (qParam && !initialQueryHandledRef.current) {
      initialQueryHandledRef.current = true;
      if (autoParam === '1') {
        sendQuestion(qParam);
      } else {
        setInput(qParam);
      }
    }
  }, [query, user]);

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setStreamingText('');
    setErrorBanner(null);
    setSidebarOpen(false);
  };

  const selectConversation = (conv: ConversationItem) => {
    setActiveConvId(conv.conversationId);
    setMessages(conv.messages || []);
    setJurisdiction(conv.jurisdiction || 'India');
    setLanguage(conv.language || 'English');
    setErrorBanner(null);
    setSidebarOpen(false);
  };

  const deleteConversation = async (convId: string) => {
    if (!user) {
      setConversations((prev) => prev.filter((c) => c.conversationId !== convId));
      if (activeConvId === convId) startNewChat();
      return;
    }
    try {
      const res = await apiFetch(`/api/conversations/${convId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete conversation');
      setConversations((prev) => prev.filter((c) => c.conversationId !== convId));
      if (activeConvId === convId) startNewChat();
      notify('Conversation deleted.', 'info');
    } catch {
      notify('Unable to delete conversation.', 'error');
    }
  };

  const applyCompletedReply = (donePayload: {
    conversationId: string;
    title: string;
    messages: ChatMessage[];
  }) => {
    setActiveConvId(donePayload.conversationId);
    setMessages(donePayload.messages);
    setStreamingText('');

    if (user) {
      loadConversations(historySearch);
    } else {
      setConversations((prev) => {
        const existingIdx = prev.findIndex(
          (c) => c.conversationId === donePayload.conversationId
        );
        const item: ConversationItem = {
          conversationId: donePayload.conversationId,
          title: donePayload.title,
          jurisdiction,
          language,
          messages: donePayload.messages,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = item;
          return copy;
        }
        return [item, ...prev];
      });
    }
  };

  const sendQuestion = async (questionText: string, options?: { regenerate?: boolean }) => {
    const trimmed = questionText.trim();
    if (!trimmed || isStreaming) return;

    setErrorBanner(null);
    setIsStreaming(true);
    setStreamingText('');

    const isRegen = Boolean(options?.regenerate);
    let baseMessages = [...messages];

    if (isRegen && baseMessages.length > 0 && baseMessages[baseMessages.length - 1].role === 'assistant') {
      baseMessages = baseMessages.slice(0, -1);
      setMessages(baseMessages);
    } else if (!isRegen) {
      const optimisticUser: ChatMessage = {
        id: `local_${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      baseMessages = [...baseMessages, optimisticUser];
      setMessages(baseMessages);
      setInput('');
    }

    const historyPayload = baseMessages
      .slice(0, -1)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await apiFetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          conversationId: activeConvId,
          jurisdiction,
          language,
          history: historyPayload,
          replaceLastAssistant: isRegen,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'The AI legal assistant could not complete your request.');
      }

      const reader = res.body?.getReader();
      let donePayload: {
        conversationId: string;
        title: string;
        messages: ChatMessage[];
        persisted: boolean;
      } | null = null;

      if (reader) {
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const lines = frame.split('\n');
            let eventType = 'message';
            let dataRaw = '';
            for (const line of lines) {
              if (line.startsWith('event: ')) eventType = line.slice(7).trim();
              if (line.startsWith('data: ')) dataRaw = line.slice(6).trim();
            }
            if (!dataRaw) continue;
            const payload = JSON.parse(dataRaw);
            if (eventType === 'delta' && payload.text) {
              accumulated += payload.text;
              setStreamingText(accumulated);
            } else if (eventType === 'done') {
              donePayload = payload;
            } else if (eventType === 'error') {
              throw new Error(payload.error || 'Streaming failed.');
            }
          }
        }
      }

      if (donePayload) {
        applyCompletedReply(donePayload);
      } else {
        // Fallback to standard JSON /api/chat if SSE stream closed early
        const fallbackRes = await apiFetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            conversationId: activeConvId,
            jurisdiction,
            language,
            history: historyPayload,
          }),
        });
        const fallbackData = await fallbackRes.json();
        if (!fallbackRes.ok) {
          throw new Error(fallbackData.error || 'Unable to reach LegalMate AI.');
        }
        applyCompletedReply(fallbackData);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to LegalMate AI.';
      setErrorBanner(msg);
      setStreamingText('');
    } finally {
      setIsStreaming(false);
    }
  };

  const handleRegenerate = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      sendQuestion(lastUserMsg.content, { regenerate: true });
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      notify('Response copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify('Unable to copy text.', 'error');
    }
  };

  const filteredLocalConversations = conversations.filter((c) => {
    if (!historySearch.trim()) return true;
    const q = historySearch.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  return (
    <div className="page-enter mx-auto max-w-[1440px] px-0 sm:px-6 lg:px-8 py-0 sm:py-6">
      <div className="flex h-[calc(100vh-5rem)] min-h-[600px] sm:rounded-2xl border-y sm:border border-[#E2DFDA] bg-[#FFFFFF] overflow-hidden relative">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-[#22211F]/30 z-30 lg:hidden"
          />
        )}

        {/* Left Sidebar: Conversation History */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-40 w-[280px] shrink-0 bg-[#F9F8F6] border-r border-[#E2DFDA] flex flex-col transition-transform duration-150`}
        >
          <div className="p-4 border-b border-[#E2DFDA] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={startNewChat}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" />
                New Chat
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-[#22211F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#6E6B66] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search conversations..."
                aria-label="Search previous conversations"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E2DFDA] text-xs text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {historyLoading ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 rounded-lg bg-[#ECEAE6] animate-pulse" />
                ))}
              </div>
            ) : filteredLocalConversations.length === 0 ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-[#6E6B66]">
                  {historySearch
                    ? 'No matching conversations found.'
                    : 'Your legal Q&A threads appear here.'}
                </p>
                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="text-xs font-medium text-[#3F3D3A] underline underline-offset-4 cursor-pointer"
                  >
                    Sign in to save history permanently
                  </button>
                )}
              </div>
            ) : (
              filteredLocalConversations.map((conv) => {
                const isActive = conv.conversationId === activeConvId;
                return (
                  <div
                    key={conv.conversationId}
                    className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-[#ECEAE6] text-[#22211F]'
                        : 'text-[#6E6B66] hover:bg-[#FFFFFF] hover:text-[#22211F]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectConversation(conv)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-xs font-medium text-[#22211F] truncate">{conv.title}</p>
                      <p className="text-[11px] text-[#6E6B66] truncate mt-0.5">
                        {conv.jurisdiction} · {conv.language}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteConversation(conv.conversationId)}
                      aria-label={`Delete conversation ${conv.title}`}
                      className="opacity-70 hover:opacity-100 p-1 rounded text-[#6E6B66] hover:text-[#22211F] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3.5 border-t border-[#E2DFDA] text-[11px] text-[#6E6B66] leading-relaxed">
            General legal information only. Consult a qualified advocate for case-specific advice.
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#FFFFFF]">
          {/* Chat Top Toolbar */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-[#E2DFDA] bg-[#F9F8F6] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open conversation history"
                className="lg:hidden min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-xs font-medium text-[#22211F]"
              >
                <History className="w-4 h-4 text-[#3F3D3A]" />
                History
              </button>
              <div>
                <h1 className="font-display text-lg font-semibold text-[#22211F]">
                  AI Legal Assistant
                </h1>
                <p className="text-xs text-[#6E6B66]">
                  Plain-language legal guidance · Dynamic multi-turn context
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-xs text-[#22211F]">
                <Globe className="w-3.5 h-3.5 text-[#3F3D3A]" />
                <span className="sr-only">Jurisdiction</span>
                <select
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  aria-label="Select jurisdiction"
                  className="bg-transparent text-xs font-medium text-[#22211F] focus:outline-none cursor-pointer"
                >
                  {JURISDICTIONS.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-xs text-[#22211F]">
                <Languages className="w-3.5 h-3.5 text-[#3F3D3A]" />
                <span className="sr-only">Language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label="Select response language"
                  className="bg-transparent text-xs font-medium text-[#22211F] focus:outline-none cursor-pointer"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={startNewChat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-xs font-medium text-[#6E6B66] hover:text-[#22211F] hover:bg-[#ECEAE6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Conversation
                </button>
              )}
            </div>
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-6">
            {/* Welcome Bubble */}
            <div className="max-w-3xl mx-auto">
              <div className="rounded-2xl bg-[#F9F8F6] border border-[#E2DFDA] p-5 sm:p-6 space-y-3">
                <p className="text-xs font-medium text-[#6E6B66]">
                  LegalMate AI · {jurisdiction} Law · {language}
                </p>
                <p className="text-[15px] text-[#22211F] leading-relaxed">{WELCOME_MESSAGE}</p>
              </div>
            </div>

            {/* Suggested Questions when thread is empty */}
            {messages.length === 0 && !isStreaming && (
              <div className="max-w-3xl mx-auto space-y-3">
                <p className="text-xs font-medium text-[#6E6B66]">Suggested Legal Questions</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendQuestion(q)}
                      className="text-left p-3.5 rounded-xl border border-[#E2DFDA] bg-[#FFFFFF] hover:bg-[#F9F8F6] hover:border-[#3F3D3A] text-sm text-[#22211F] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Thread Messages */}
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const isLastAssistant =
                  !isUser && idx === messages.length - 1 && !isStreaming;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-5 py-4 ${
                        isUser
                          ? 'bg-[#ECEAE6] text-[#22211F]'
                          : 'bg-[#FFFFFF] border border-[#E2DFDA] text-[#22211F]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] text-[#6E6B66]">
                        <span className="font-medium text-[#22211F]">
                          {isUser ? user?.name || 'You' : 'LegalMate AI'}
                        </span>
                        <span className="tabular-nums">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      {isUser ? (
                        <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        <MarkdownRenderer content={msg.content} />
                      )}
                    </div>

                    {!isUser && (
                      <div className="mt-2 flex items-center gap-2 pl-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-[#6E6B66] hover:text-[#22211F] hover:bg-[#F9F8F6] transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#3F3D3A]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                        {isLastAssistant && (
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-[#6E6B66] hover:text-[#22211F] hover:bg-[#F9F8F6] transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Regenerate
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Live Streaming / Typing Bubble */}
              {isStreaming && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[92%] sm:max-w-[85%] rounded-2xl px-5 py-4 bg-[#FFFFFF] border border-[#E2DFDA] text-[#22211F]">
                    <div className="flex items-center gap-2 mb-2 text-[11px] text-[#6E6B66]">
                      <span className="font-medium text-[#22211F]">LegalMate AI</span>
                      <span>·</span>
                      <span>Drafting explanation</span>
                    </div>
                    {streamingText ? (
                      <MarkdownRenderer content={streamingText} />
                    ) : (
                      <div className="flex items-center gap-1.5 py-2" aria-label="AI is typing">
                        <span className="w-2 h-2 rounded-full bg-[#3F3D3A] typing-dot-1" />
                        <span className="w-2 h-2 rounded-full bg-[#3F3D3A] typing-dot-2" />
                        <span className="w-2 h-2 rounded-full bg-[#3F3D3A] typing-dot-3" />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* API Error Banner */}
              {errorBanner && (
                <div className="rounded-xl border border-[#22211F] bg-[#F9F8F6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-[#22211F]">Unable to complete request</p>
                    <p className="text-xs text-[#6E6B66]">{errorBanner}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
                      if (lastUser) sendQuestion(lastUser.content, { regenerate: true });
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#22211F] text-[#FFFFFF] text-xs font-medium hover:bg-[#2B2927] shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Chat Composer */}
          <div className="p-4 sm:px-8 sm:py-4 border-t border-[#E2DFDA] bg-[#F9F8F6]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="max-w-3xl mx-auto flex items-end gap-2.5"
            >
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendQuestion(input);
                  }
                }}
                placeholder={`Ask any legal question (${jurisdiction} · ${language})...`}
                aria-label="Legal question input"
                className="flex-1 resize-none rounded-xl bg-[#FFFFFF] border border-[#E2DFDA] px-4 py-3 text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A] min-h-[48px] max-h-36"
              />
              <button
                type="submit"
                disabled={isStreaming || !input.trim()}
                aria-label="Send message"
                className="min-h-[48px] px-5 rounded-xl bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
