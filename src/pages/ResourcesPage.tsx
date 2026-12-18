import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  MessageSquare,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import type { LegalResource } from '../types/legalmate';

const CATEGORIES = [
  'All',
  'Constitutional Law',
  'Criminal Law',
  'Civil Law',
  'Family Law',
  'Property Law',
  'Consumer Protection',
  'Labour and Employment Law',
  'Cyber Law',
  'Contract Law',
  'Intellectual Property Law',
];

export function ResourcesPage() {
  const { user, apiFetch, notify } = useAuth();
  const { navigate } = useRouter();
  const [resources, setResources] = useState<LegalResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selected, setSelected] = useState<LegalResource | null>(null);

  const loadResources = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      const res = await apiFetch(`/api/resources?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load legal resources');
      setResources(data.resources || []);
      if (!selected && data.resources?.length > 0) {
        setSelected(data.resources[0]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load legal resources.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResources();
  }, [category, user]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadResources();
  };

  const toggleBookmark = async (resourceId: string) => {
    if (!user) {
      notify('Sign in to bookmark legal guides to your personal dashboard.', 'info');
      navigate('/login');
      return;
    }
    try {
      const res = await apiFetch(`/api/bookmarks/${resourceId}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update bookmark');
      setResources((prev) =>
        prev.map((item) =>
          item.resourceId === resourceId ? { ...item, bookmarked: data.bookmarked } : item
        )
      );
      if (selected?.resourceId === resourceId) {
        setSelected((prev) => (prev ? { ...prev, bookmarked: data.bookmarked } : null));
      }
      notify(data.bookmarked ? 'Article saved to your bookmarks.' : 'Bookmark removed.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update bookmark.', 'error');
    }
  };

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-10 lg:py-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E2DFDA]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#6E6B66]">Legal Knowledge Base</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#22211F]">
            Simplified Guides to Essential Laws
          </h1>
          <p className="text-sm sm:text-base text-[#6E6B66]">
            Browse ten foundational practice areas, read plain-language explanations, and verify details through official government repositories.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full lg:w-96">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search statutes, topics, or rights..."
              aria-label="Search legal topics"
              className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#E2DFDA] text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-[#22211F] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Category Filter Buttons */}
      <div className="py-5 flex flex-wrap gap-2 border-b border-[#E2DFDA]">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#22211F] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#6E6B66] border border-[#E2DFDA] hover:text-[#22211F] hover:bg-[#ECEAE6]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Master-Detail Content */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-xl bg-[#FFFFFF] border border-[#E2DFDA] animate-pulse"
                />
              ))}
            </div>
          ) : resources.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-8 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-[#3F3D3A] mx-auto" />
              <p className="font-display text-lg font-medium text-[#22211F]">No matching legal guides</p>
              <p className="text-sm text-[#6E6B66]">
                Try clearing your search filter or ask the AI Legal Assistant directly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-lg border border-[#E2DFDA] text-sm font-medium text-[#22211F] hover:bg-[#ECEAE6] cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            resources.map((item) => {
              const isSelected = selected?.resourceId === item.resourceId;
              return (
                <div
                  key={item.resourceId}
                  onClick={() => setSelected(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(item);
                    }
                  }}
                  className={`rounded-xl border p-5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#FFFFFF] border-[#3F3D3A]'
                      : 'bg-[#FFFFFF] border-[#E2DFDA] hover:bg-[#F9F8F6]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#6E6B66]">
                        {item.category} · {item.jurisdiction}
                      </p>
                      <h2 className="font-display text-lg font-semibold text-[#22211F] leading-snug">
                        {item.title}
                      </h2>
                      <p className="text-sm text-[#6E6B66] line-clamp-2">{item.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark(item.resourceId);
                      }}
                      aria-label={item.bookmarked ? 'Remove bookmark' : 'Bookmark article'}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-[#22211F] hover:bg-[#ECEAE6] shrink-0 cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${item.bookmarked ? 'fill-[#3F3D3A] text-[#3F3D3A]' : 'text-[#6E6B66]'}`}
                      />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-7">
          {selected ? (
            <article className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 sm:p-9 space-y-6 sticky top-24">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2DFDA]">
                <p className="text-xs text-[#6E6B66]">
                  {selected.category} · {selected.jurisdiction} · Updated{' '}
                  {new Date(selected.updatedAt).toLocaleDateString()}
                </p>
                <button
                  type="button"
                  onClick={() => toggleBookmark(selected.resourceId)}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-xs font-medium text-[#22211F] hover:bg-[#ECEAE6] cursor-pointer"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${selected.bookmarked ? 'fill-[#3F3D3A] text-[#3F3D3A]' : 'text-[#6E6B66]'}`}
                  />
                  {selected.bookmarked ? 'Saved to Bookmarks' : 'Bookmark Guide'}
                </button>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#22211F] leading-tight">
                  {selected.title}
                </h2>
                <p className="text-base text-[#6E6B66] leading-relaxed">{selected.summary}</p>
              </div>

              <div className="rounded-xl bg-[#F9F8F6] border border-[#E2DFDA] p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#6E6B66]">Relevant Legislation</p>
                <p className="text-sm font-medium text-[#22211F]">{selected.legislation}</p>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#22211F]">
                  Plain-Language Explanation
                </h3>
                <p className="text-[15px] text-[#22211F] leading-relaxed whitespace-pre-line">
                  {selected.content}
                </p>
              </div>

              <div className="pt-5 border-t border-[#E2DFDA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <a
                  href={selected.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#22211F] underline decoration-[#3F3D3A] underline-offset-4 hover:text-[#3F3D3A]"
                >
                  <ExternalLink className="w-4 h-4 text-[#3F3D3A]" />
                  {selected.officialSourceTitle}
                </a>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/chat?q=${encodeURIComponent(
                        `Explain ${selected.title} (${selected.legislation}) in simple terms with an example.`
                      )}`
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  Ask AI About This Topic
                </button>
              </div>
            </article>
          ) : (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-12 text-center text-sm text-[#6E6B66]">
              Select a legal guide from the list to read its simplified explanation and official sources.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
