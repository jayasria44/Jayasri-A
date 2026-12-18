import { useState } from 'react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

export function LoginPage() {
  const { setSession, notify } = useAuth();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSubmitted, setForgotSubmitted] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to sign in.');
      }

      setSession(data.token, data.user);
      notify(`Welcome back, ${data.user.name}.`, 'success');
      navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid email');
      setForgotSubmitted(data.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Please enter a valid email.', 'error');
    }
  };

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-14 lg:py-20 flex justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-8 sm:p-10 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#6E6B66]">Account Access</p>
          <h1 className="font-display text-3xl font-semibold text-[#22211F]">
            Sign in to LegalMate
          </h1>
          <p className="text-sm text-[#6E6B66]">
            Access your saved legal conversations, analyzed documents, and bookmarked guides.
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#22211F] bg-[#F9F8F6] px-4 py-3 text-sm text-[#22211F]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-[#22211F]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-xs font-medium text-[#22211F]">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E6B66] hover:text-[#22211F] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#6E6B66] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberEmail}
                onChange={(e) => setRememberEmail(e.target.checked)}
                className="rounded border-[#E2DFDA] accent-[#3F3D3A]"
              />
              Remember me
            </label>

            <button
              type="button"
              onClick={() => {
                setForgotOpen((prev) => !prev);
                setForgotEmail(email);
                setForgotSubmitted(null);
              }}
              className="text-xs font-medium text-[#3F3D3A] hover:text-[#22211F] cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Login'}
          </button>
        </form>

        {forgotOpen && (
          <form
            onSubmit={handleForgotSubmit}
            className="rounded-xl bg-[#F9F8F6] border border-[#E2DFDA] p-4 space-y-3"
          >
            <p className="text-xs font-medium text-[#22211F]">Reset Account Password</p>
            {forgotSubmitted ? (
              <p className="text-xs text-[#6E6B66] leading-relaxed">{forgotSubmitted}</p>
            ) : (
              <>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="w-full rounded-lg bg-[#FFFFFF] border border-[#E2DFDA] px-3 py-2 text-xs text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#22211F] text-[#FFFFFF] text-xs font-medium cursor-pointer"
                >
                  Request Reset
                </button>
              </>
            )}
          </form>
        )}

        <div className="pt-4 border-t border-[#E2DFDA] text-center text-xs text-[#6E6B66]">
          New to LegalMate?{' '}
          <a
            href="/register"
            onClick={(e) => {
              e.preventDefault();
              navigate('/register');
            }}
            className="font-medium text-[#22211F] underline decoration-[#3F3D3A] underline-offset-4"
          >
            Create an account
          </a>
        </div>
      </div>
    </div>
  );
}
