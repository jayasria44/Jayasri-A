import { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

export function RegisterPage() {
  const { setSession, notify } = useAuth();
  const { navigate } = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the terms and legal information disclaimer to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create account.');
      }

      setSession(data.token, data.user);
      notify('Account created! Welcome to LegalMate.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-14 lg:py-16 flex justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-8 sm:p-10 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#6E6B66]">Create Account</p>
          <h1 className="font-display text-3xl font-semibold text-[#22211F]">
            Get Started with LegalMate
          </h1>
          <p className="text-sm text-[#6E6B66]">
            Save AI legal conversations, store analyzed contracts, and bookmark verified legal guides.
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#22211F] bg-[#F9F8F6] px-4 py-3 text-sm text-[#22211F]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="block text-xs font-medium text-[#22211F]">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Nair"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-xs font-medium text-[#22211F]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="reg-email"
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
            <label htmlFor="reg-password" className="block text-xs font-medium text-[#22211F]">
              Password (minimum 8 characters)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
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

          <div className="space-y-1.5">
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-[#22211F]">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6E6B66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#F9F8F6] border border-[#E2DFDA] text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 pt-1 text-xs text-[#6E6B66] cursor-pointer leading-relaxed">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 rounded border-[#E2DFDA] accent-[#3F3D3A]"
            />
            <span>
              I accept the LegalMate Terms of Use and acknowledge that LegalMate provides legal information, not formal attorney-client representation.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E2DFDA] text-center text-xs text-[#6E6B66]">
          Already have an account?{' '}
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              navigate('/login');
            }}
            className="font-medium text-[#22211F] underline decoration-[#3F3D3A] underline-offset-4"
          >
            Sign in
          </a>
        </div>
      </div>
    </div>
  );
}
