import { useEffect, useState } from 'react';
import { Pencil, Plus, Shield, Trash2, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import type { LegalResource } from '../types/legalmate';

interface AdminBootstrapStatus {
  hasAdminAccount: boolean;
  envPasscodeConfigured: boolean;
  needsAdminSetup: boolean;
}

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalConversations: number;
    totalDocuments: number;
    totalResources: number;
    totalQueriesLogged: number;
  };
  topQuestions: Array<{
    question: string;
    jurisdiction: string;
    count: number;
    lastAsked: string;
  }>;
  jurisdictionBreakdown: Array<{
    jurisdiction: string;
    count: number;
  }>;
  users: Array<{
    userId: string;
    name: string;
    email: string;
    role: 'user' | 'admin';
    createdAt: string;
  }>;
  resources: LegalResource[];
}

const CATEGORIES = [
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

export function AdminPage() {
  const { user, setSession, apiFetch, notify } = useAuth();
  const { navigate } = useRouter();

  const [bootstrap, setBootstrap] = useState<AdminBootstrapStatus | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);

  // First-run admin claim form state
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);

  // Resource editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resCategory, setResCategory] = useState(CATEGORIES[0]);
  const [resSummary, setResSummary] = useState('');
  const [resContent, setResContent] = useState('');
  const [resLegislation, setResLegislation] = useState('');
  const [resSourceTitle, setResSourceTitle] = useState('');
  const [resSourceUrl, setResSourceUrl] = useState('https://www.indiacode.nic.in/');
  const [resJurisdiction, setResJurisdiction] = useState('India');
  const [savingResource, setSavingResource] = useState(false);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const statusRes = await fetch('/api/admin/bootstrap-status');
      const statusData = (await statusRes.json()) as AdminBootstrapStatus;
      setBootstrap(statusData);

      if (user?.role === 'admin') {
        const ovRes = await apiFetch('/api/admin/overview');
        const ovData = await ovRes.json();
        if (ovRes.ok) {
          setOverview(ovData);
        }
      }
    } catch {
      notify('Unable to load administrator console.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [user]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: claimName.trim(),
          email: claimEmail.trim(),
          password: claimPassword,
          passcode: claimPasscode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not claim administrator access.');
      setSession(data.token, data.user);
      notify('Administrator access configured.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Admin setup failed.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  const handleRoleToggle = async (targetUserId: string, nextRole: 'user' | 'admin') => {
    try {
      const res = await apiFetch(`/api/admin/users/${targetUserId}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Role update failed');
      notify(`User role updated to ${nextRole}.`, 'success');
      loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update user role.', 'error');
    }
  };

  const resetResourceForm = () => {
    setEditingId(null);
    setResTitle('');
    setResCategory(CATEGORIES[0]);
    setResSummary('');
    setResContent('');
    setResLegislation('');
    setResSourceTitle('');
    setResSourceUrl('https://www.indiacode.nic.in/');
    setResJurisdiction('India');
  };

  const startEditResource = (r: LegalResource) => {
    setEditingId(r.resourceId);
    setResTitle(r.title);
    setResCategory(r.category);
    setResSummary(r.summary);
    setResContent(r.content);
    setResLegislation(r.legislation);
    setResSourceTitle(r.officialSourceTitle);
    setResSourceUrl(r.officialSourceUrl);
    setResJurisdiction(r.jurisdiction);
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingResource(true);
    try {
      const payload = {
        title: resTitle,
        category: resCategory,
        summary: resSummary,
        content: resContent,
        legislation: resLegislation,
        officialSourceTitle: resSourceTitle,
        officialSourceUrl: resSourceUrl,
        jurisdiction: resJurisdiction,
      };
      const endpoint = editingId ? `/api/admin/resources/${editingId}` : '/api/admin/resources';
      const method = editingId ? 'PUT' : 'POST';
      const res = await apiFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save resource');
      notify(editingId ? 'Legal guide updated.' : 'Legal guide added.', 'success');
      resetResourceForm();
      loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save legal guide.', 'error');
    } finally {
      setSavingResource(false);
    }
  };

  const handleDeleteResource = async (resourceId: string) => {
    try {
      const res = await apiFetch(`/api/admin/resources/${resourceId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      notify('Legal guide deleted.', 'info');
      if (editingId === resourceId) resetResourceForm();
      loadAdminData();
    } catch {
      notify('Unable to delete legal guide.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-12 space-y-6">
        <div className="h-12 w-64 rounded-xl bg-[#ECEAE6] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  // Non-admin gate: show inline first-run admin setup/claim if unconfigured, or authorization gate
  if (!user || user.role !== 'admin') {
    const canClaimFirstAdmin =
      bootstrap?.needsAdminSetup || bootstrap?.envPasscodeConfigured;

    return (
      <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-14 flex justify-center">
        <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[#6E6B66]">
              <Shield className="w-4 h-4 text-[#3F3D3A]" />
              <span>Administrator Authorization</span>
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#22211F]">
              {canClaimFirstAdmin
                ? 'Configure Administrator Access'
                : 'Administrator Access Required'}
            </h1>
            <p className="text-sm text-[#6E6B66] leading-relaxed">
              {bootstrap?.needsAdminSetup
                ? 'No administrator account exists yet. Complete this one-time setup to claim the first administrator account.'
                : bootstrap?.envPasscodeConfigured
                  ? 'Enter your configured administrator passcode along with account details to unlock the Admin Console.'
                  : 'This area is restricted to authorized administrators. Please sign in with an administrator account.'}
            </p>
          </div>

          {canClaimFirstAdmin ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3.5">
              {bootstrap?.envPasscodeConfigured && (
                <div>
                  <label className="block text-xs font-medium text-[#22211F] mb-1">
                    Administrator Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={claimPasscode}
                    onChange={(e) => setClaimPasscode(e.target.value)}
                    placeholder="Enter ADMIN_PASSCODE"
                    className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3.5 py-2.5 text-sm text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#22211F] mb-1">
                  Administrator Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3.5 py-2.5 text-sm text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#22211F] mb-1">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  placeholder="admin@legalmate-platform.org"
                  className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3.5 py-2.5 text-sm text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#22211F] mb-1">
                  Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Choose a strong password"
                  className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3.5 py-2.5 text-sm text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
                />
              </div>
              <button
                type="submit"
                disabled={claiming}
                className="w-full py-3 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors cursor-pointer"
              >
                {claiming ? 'Configuring...' : 'Claim Administrator Access'}
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium cursor-pointer"
              >
                Sign In as Administrator
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full py-2.5 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-sm font-medium text-[#22211F] cursor-pointer"
              >
                Return Home
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const maxJurisdictionCount = Math.max(
    1,
    ...(overview?.jurisdictionBreakdown.map((j) => j.count) || [1])
  );

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-[#E2DFDA] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6E6B66]">Administrator Console</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#22211F]">
            Platform Analytics &amp; Knowledge Management
          </h1>
        </div>
        <p className="text-xs text-[#6E6B66]">Signed in as {user.email}</p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Registered Users</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {overview?.stats.totalUsers ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Chatbot Conversations</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {overview?.stats.totalConversations ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Documents Processed</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {overview?.stats.totalDocuments ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-1">
          <p className="text-xs text-[#6E6B66]">Legal Articles</p>
          <p className="font-display text-3xl font-semibold text-[#22211F] tabular-nums">
            {overview?.stats.totalResources ?? 0}
          </p>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#22211F]">
            Most Frequently Asked Legal Questions
          </h2>
          {!overview || overview.topQuestions.length === 0 ? (
            <p className="text-sm text-[#6E6B66] py-4">
              Questions asked in the AI Legal Assistant will appear here in real time.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2DFDA] text-xs text-[#6E6B66]">
                    <th className="py-2 pr-4 font-medium">Question</th>
                    <th className="py-2 px-3 font-medium">Jurisdiction</th>
                    <th className="py-2 pl-3 font-medium text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DFDA]">
                  {overview.topQuestions.map((q, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-4 text-[#22211F]">{q.question}</td>
                      <td className="py-2.5 px-3 text-xs text-[#6E6B66]">{q.jurisdiction}</td>
                      <td className="py-2.5 pl-3 text-right font-mono text-xs tabular-nums text-[#22211F]">
                        {q.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#22211F]">
            System Usage by Jurisdiction
          </h2>
          <p className="text-xs text-[#6E6B66] tabular-nums">
            Total AI queries processed: {overview?.stats.totalQueriesLogged ?? 0}
          </p>
          {!overview || overview.jurisdictionBreakdown.length === 0 ? (
            <p className="text-sm text-[#6E6B66] py-4">No query activity recorded yet.</p>
          ) : (
            <div className="space-y-3 pt-2">
              {overview.jurisdictionBreakdown.map((item) => (
                <div key={item.jurisdiction} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#22211F]">{item.jurisdiction}</span>
                    <span className="font-mono text-[#6E6B66] tabular-nums">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#ECEAE6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3F3D3A]"
                      style={{ width: `${Math.round((item.count / maxJurisdictionCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* User Management */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E2DFDA]">
          <Users className="w-4 h-4 text-[#3F3D3A]" />
          <h2 className="font-display text-xl font-semibold text-[#22211F]">User Management</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2DFDA] text-xs text-[#6E6B66]">
                <th className="py-2.5 pr-4 font-medium">Name</th>
                <th className="py-2.5 px-3 font-medium">Email</th>
                <th className="py-2.5 px-3 font-medium">Role</th>
                <th className="py-2.5 px-3 font-medium">Joined</th>
                <th className="py-2.5 pl-3 font-medium text-right">Access Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFDA]">
              {overview?.users.map((u) => (
                <tr key={u.userId}>
                  <td className="py-3 pr-4 font-medium text-[#22211F]">{u.name}</td>
                  <td className="py-3 px-3 text-[#6E6B66]">{u.email}</td>
                  <td className="py-3 px-3 text-xs font-mono text-[#22211F]">{u.role}</td>
                  <td className="py-3 px-3 text-xs text-[#6E6B66] tabular-nums">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    {u.userId === user.userId ? (
                      <span className="text-xs text-[#6E6B66]">Current Admin</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleRoleToggle(u.userId, u.role === 'admin' ? 'user' : 'admin')
                        }
                        className="px-3 py-1.5 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-xs font-medium text-[#22211F] hover:bg-[#ECEAE6] cursor-pointer"
                      >
                        {u.role === 'admin' ? 'Set as User' : 'Promote to Admin'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Knowledge Base & Content Management */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveResource}
          className="lg:col-span-5 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#E2DFDA]">
            <h2 className="font-display text-xl font-semibold text-[#22211F]">
              {editingId ? 'Edit Legal Article' : 'Add Legal Article'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetResourceForm}
                className="text-xs text-[#6E6B66] hover:text-[#22211F] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#22211F] mb-1">Title</label>
              <input
                type="text"
                required
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
                placeholder="e.g., Rights Under RERA Homebuyer Rules"
                className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-sm text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#22211F] mb-1">Category</label>
                <select
                  value={resCategory}
                  onChange={(e) => setResCategory(e.target.value)}
                  className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-xs text-[#22211F]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#22211F] mb-1">Jurisdiction</label>
                <input
                  type="text"
                  required
                  value={resJurisdiction}
                  onChange={(e) => setResJurisdiction(e.target.value)}
                  className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-xs text-[#22211F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#22211F] mb-1">Summary</label>
              <input
                type="text"
                required
                value={resSummary}
                onChange={(e) => setResSummary(e.target.value)}
                placeholder="One-sentence plain-language summary"
                className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-sm text-[#22211F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#22211F] mb-1">
                Relevant Legislation
              </label>
              <input
                type="text"
                required
                value={resLegislation}
                onChange={(e) => setResLegislation(e.target.value)}
                placeholder="Act name and key sections"
                className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-sm text-[#22211F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#22211F] mb-1">
                Simplified Explanation Content
              </label>
              <textarea
                rows={4}
                required
                value={resContent}
                onChange={(e) => setResContent(e.target.value)}
                placeholder="Clear, structured legal explanation..."
                className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-sm text-[#22211F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#22211F] mb-1">
                Official Source Title
              </label>
              <input
                type="text"
                required
                value={resSourceTitle}
                onChange={(e) => setResSourceTitle(e.target.value)}
                placeholder="India Code — Official Repository"
                className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-sm text-[#22211F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#22211F] mb-1">
                Official Source URL (https://)
              </label>
              <input
                type="url"
                required
                value={resSourceUrl}
                onChange={(e) => setResSourceUrl(e.target.value)}
                className="w-full rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] px-3 py-2 text-sm text-[#22211F]"
              />
            </div>

            <button
              type="submit"
              disabled={savingResource}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {savingResource
                ? 'Saving...'
                : editingId
                  ? 'Update Legal Resource'
                  : 'Publish Legal Resource'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#22211F] pb-3 border-b border-[#E2DFDA]">
            Manage Legal Knowledge Base ({overview?.resources.length ?? 0})
          </h2>

          <div className="divide-y divide-[#E2DFDA] max-h-[560px] overflow-y-auto">
            {overview?.resources.map((r) => (
              <div key={r.resourceId} className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs text-[#6E6B66]">
                    {r.category} · {r.jurisdiction}
                  </p>
                  <p className="text-sm font-medium text-[#22211F]">{r.title}</p>
                  <p className="text-xs text-[#6E6B66] truncate">{r.legislation}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditResource(r)}
                    aria-label={`Edit ${r.title}`}
                    className="p-2 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-[#22211F] hover:bg-[#ECEAE6] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteResource(r.resourceId)}
                    aria-label={`Delete ${r.title}`}
                    className="p-2 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-[#6E6B66] hover:text-[#22211F] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
