import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter, type PageRoute } from '../context/RouterContext';

const NAV_LINKS: Array<{ label: string; to: PageRoute }> = [
  { label: 'Home', to: '/' },
  { label: 'AI Assistant', to: '/chat' },
  { label: 'Document Analyzer', to: '/documents' },
  { label: 'Legal Resources', to: '/resources' },
  { label: 'About', to: '/about' },
];

export function Navbar() {
  const { route, navigate } = useRouter();
  const { user, clearSession, notify } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  const handleLogout = () => {
    clearSession();
    notify('You have been signed out.', 'info');
    go('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F6F5F3]/95 backdrop-blur-sm border-b border-[#E2DFDA]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single text element) */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="font-display text-2xl font-semibold tracking-tight text-[#22211F] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#3F3D3A]"
        >
          LegalMate
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const active = route === item.to;
            return (
              <a
                key={item.to}
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  go(item.to);
                }}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                  active
                    ? 'text-[#22211F] border-[#3F3D3A]'
                    : 'text-[#6E6B66] border-transparent hover:text-[#22211F] hover:border-[#B8B3AC]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Action area */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => go('/dashboard')}
                className={`text-sm font-medium whitespace-nowrap shrink-0 px-2 py-1.5 transition-colors cursor-pointer ${
                  route === '/dashboard' ? 'text-[#22211F] underline underline-offset-4' : 'text-[#6E6B66] hover:text-[#22211F]'
                }`}
              >
                Dashboard
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => go('/admin')}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 px-2 py-1.5 transition-colors cursor-pointer ${
                    route === '/admin' ? 'text-[#22211F] underline underline-offset-4' : 'text-[#6E6B66] hover:text-[#22211F]'
                  }`}
                >
                  Admin
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-[#22211F] hover:bg-[#ECEAE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <a
                href="/login"
                onClick={(e) => {
                  e.preventDefault();
                  go('/login');
                }}
                className="text-sm font-medium text-[#22211F] hover:text-[#3F3D3A] transition-colors whitespace-nowrap shrink-0 px-2 py-1"
              >
                Login
              </a>
              <button
                type="button"
                onClick={() => go('/register')}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#3F3D3A] text-[#FFFFFF] hover:bg-[#2B2927] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-[#22211F] cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E2DFDA] bg-[#FFFFFF] px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => go(item.to)}
              className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                route === item.to ? 'bg-[#ECEAE6] text-[#22211F]' : 'text-[#6E6B66] hover:bg-[#F9F8F6] hover:text-[#22211F]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#E2DFDA] flex flex-col gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => go('/dashboard')}
                  className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-[#22211F] hover:bg-[#F9F8F6] cursor-pointer"
                >
                  Dashboard
                </button>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => go('/admin')}
                    className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-[#22211F] hover:bg-[#F9F8F6] cursor-pointer"
                  >
                    Admin Console
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full px-4 py-3 rounded-lg text-sm font-medium border border-[#E2DFDA] text-[#22211F] cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => go('/login')}
                  className="w-full px-4 py-3 rounded-lg text-sm font-medium border border-[#E2DFDA] text-[#22211F] cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => go('/register')}
                  className="w-full px-4 py-3 rounded-lg text-sm font-medium bg-[#3F3D3A] text-[#FFFFFF] cursor-pointer"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
