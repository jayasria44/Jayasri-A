import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  FileSearch,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import type { LegalResource } from '../types/legalmate';

interface DashboardSummary {
  stats: {
    totalConversations: number;
    totalDocuments: number;
    totalBookmarks: number;
  };
  recentConversations: Array<{
    conversationId: string;
    title: string;
    jurisdiction: string;
    language: string;
    messageCount: number;
    updatedAt: string;
  }>;
  recentDocuments: Array<{
    documentId: string;
    filename: string;
    fileType: string;
    pageCount: number;
    documentType: string;
    uploadedAt: string;
  }>;
  savedResources: LegalResource[];
}

export function DashboardPage() {
  const { user, apiFetch, notify } = useAuth();
  const { navigate } = useRouter();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/api/dashboard/summary');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load dashboard');
      setSummary(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, [user]);

  const removeBookmark = async (resourceId: string) => {
    try {
      const res = await apiFetch(`/api/bookmarks/${resourceId}`, { method: 'POST' });
      if (!res.ok) throw new Error('Could not remove bookmark');
      notify('Bookmark removed.', 'info');
      loadSummary();
    } catch {
      notify('Unable to remove bookmark.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-20 flex justify-center">
        <div className="max-w-md w-full rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#22211F]">
            Sign in to View Your Dashboard
          </h1>
          <p className="text-sm text-[#6E6B66]">
            Your personal workspace stores your AI legal chat history, analyzed agreements, and saved legal guides.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-5 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="px-5 py-2.5 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-sm font-medium text-[#22211F] cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-10 space-y-8">
      {/* Welcome Header & Quick Access */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#E2DFDA]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#6E6B66]">Personal Legal Workspace</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#22211F]">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-[#6E6B66]">{user.email}</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Ask AI Assistant
          </button>
          <button
            type="button"
            onClick={() => navigate('/documents')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-[#22211F] text-sm font-medium hover:bg-[#ECEAE6] transition-colors cursor-pointer"
          >
            <FileSearch className="w-4 h-4 text-[#3F3D3A]" />
            Analyze a Document
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Total Conversations</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {loading ? '—' : summary?.stats.totalConversations ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Documents Analyzed</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {loading ? '—' : summary?.stats.totalDocuments ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Saved Legal Resources</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {loading ? '—' : summary?.stats.totalBookmarks ?? 0}
          </p>
        </div>
      </div>

      {/* Activity Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Conversations */}
        <section className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2DFDA]">
            <h2 className="font-display text-xl font-semibold text-[#22211F]">
              Recent Conversations
            </h2>
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="text-xs font-medium text-[#3F3D3A] hover:text-[#22211F] inline-flex items-center gap-1 cursor-pointer"
            >
              Open Chat <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 rounded-xl bg-[#F9F8F6] animate-pulse" />
              ))}
            </div>
          ) : !summary || summary.recentConversations.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#6E6B66]">You have not started any AI legal conversations yet.</p>
              <button
                type="button"
                onClick={() => navigate('/chat')}
                className="px-4 py-2 rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] text-xs font-medium text-[#22211F] cursor-pointer"
              >
                Start First Conversation
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E2DFDA]">
              {summary.recentConversations.map((c) => (
                <button
                  key={c.conversationId}
                  type="button"
                  onClick={() => navigate(`/chat?id=${c.conversationId}`)}
                  className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F9F8F6] px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#22211F] truncate">{c.title}</p>
                    <p className="text-xs text-[#6E6B66] mt-0.5 tabular-nums">
                      {c.jurisdiction} · {c.language} · {c.messageCount} messages
                    </p>
                  </div>
                  <span className="text-xs text-[#6E6B66] tabular-nums shrink-0">
                    {new Date(c.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Recently Uploaded Documents */}
        <section className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2DFDA]">
            <h2 className="font-display text-xl font-semibold text-[#22211F]">
              Recently Analyzed Documents
            </h2>
            <button
              type="button"
              onClick={() => navigate('/documents')}
              className="text-xs font-medium text-[#3F3D3A] hover:text-[#22211F] inline-flex items-center gap-1 cursor-pointer"
            >
              Upload New <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 rounded-xl bg-[#F9F8F6] animate-pulse" />
              ))}
            </div>
          ) : !summary || summary.recentDocuments.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#6E6B66]">No analyzed documents in your account yet.</p>
              <button
                type="button"
                onClick={() => navigate('/documents')}
                className="px-4 py-2 rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] text-xs font-medium text-[#22211F] cursor-pointer"
              >
                Upload a Document
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E2DFDA]">
              {summary.recentDocuments.map((d) => (
                <button
                  key={d.documentId}
                  type="button"
                  onClick={() => navigate(`/documents?id=${d.documentId}`)}
                  className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F9F8F6] px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#22211F] truncate">{d.filename}</p>
                    <p className="text-xs text-[#6E6B66] mt-0.5 tabular-nums">
                      {d.documentType} · {d.pageCount} page(s)
                    </p>
                  </div>
                  <span className="text-xs text-[#6E6B66] tabular-nums shrink-0">
                    {new Date(d.uploadedAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Saved Legal Resources */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2DFDA]">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#3F3D3A]" />
            <h2 className="font-display text-xl font-semibold text-[#22211F]">
              Saved Legal Resources
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/resources')}
            className="text-xs font-medium text-[#3F3D3A] hover:text-[#22211F] inline-flex items-center gap-1 cursor-pointer"
          >
            Browse Library <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="h-24 rounded-xl bg-[#F9F8F6] animate-pulse" />
        ) : !summary || summary.savedResources.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#6E6B66]">
            Bookmark helpful statutes and guides in the Legal Knowledge Base to access them quickly here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {summary.savedResources.map((res) => (
              <div
                key={res.resourceId}
                className="rounded-xl bg-[#F9F8F6] border border-[#E2DFDA] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs text-[#6E6B66]">{res.category}</p>
                  <h3 className="font-display text-base font-semibold text-[#22211F] leading-snug">
                    {res.title}
                  </h3>
                  <p className="text-xs text-[#6E6B66] line-clamp-2">{res.legislation}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E2DFDA]">
                  <button
                    type="button"
                    onClick={() => navigate('/resources')}
                    className="text-xs font-medium text-[#22211F] underline decoration-[#3F3D3A] underline-offset-4 cursor-pointer"
                  >
                    Read Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBookmark(res.resourceId)}
                    aria-label="Remove bookmark"
                    className="text-[#6E6B66] hover:text-[#22211F] p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
