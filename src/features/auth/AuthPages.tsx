import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getSupabase, supabaseConfigured } from '@/lib/supabase';
import { useUI } from '@/stores/uiStore';

/** Real Supabase Auth (email + password). Email confirmation behaviour follows the project's Auth settings. */
function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const ar = useUI((s) => s.lang) === 'ar'; const nav = useNavigate(); const [sp] = useSearchParams(); const next = sp.get('next') || '/ai';
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  const sb = getSupabase();
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!sb) return; setBusy(true); setErr(''); setInfo('');
    if (mode === 'login') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setErr(ar ? 'الإيميل أو الباسورد غلط.' : 'Wrong email or password.'); else nav(next);
    } else {
      if (password.length < 8) { setErr(ar ? 'الباسورد لازم 8 حروف على الأقل.' : 'Password must be at least 8 characters.'); setBusy(false); return; }
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) setErr(error.message); else if (data.session) nav(next); else setInfo(ar ? 'اتبعتلك إيميل تأكيد — افتحه وبعدين سجّل دخول.' : 'We emailed you a confirmation link — confirm, then sign in.');
    }
    setBusy(false);
  };
  return (
    <div className="grid min-h-screen place-items-center bg-bg p-4 text-ink">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-card border border-line bg-surface p-6 shadow-card" data-testid={`auth-${mode}`}>
        <div className="flex justify-center"><BrandLogo size="lg" /></div>
        <h1 className="text-center text-lg font-bold">{mode === 'login' ? (ar ? 'تسجيل الدخول' : 'Sign in') : (ar ? 'إنشاء حساب' : 'Create account')}</h1>
        {!supabaseConfigured && <p role="alert" className="rounded-btn border border-warning/40 bg-warning-soft p-2 text-xs text-warning-ink">{ar ? 'Supabase مش متضبط على النسخة دي (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).' : 'Supabase is not configured for this build (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).'}</p>}
        {mode === 'signup' && <label className="block text-sm">{ar ? 'الاسم' : 'Full name'}<Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>}
        <label className="block text-sm">{ar ? 'الإيميل' : 'Email'}<Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" dir="ltr" data-testid="auth-email" /></label>
        <label className="block text-sm">{ar ? 'الباسورد' : 'Password'}<Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} dir="ltr" data-testid="auth-password" /></label>
        {err && <p role="alert" className="text-sm text-danger" data-testid="auth-error">{err}</p>}{info && <p role="status" className="text-sm text-success-ink">{info}</p>}
        <Button type="submit" className="w-full" disabled={busy || !supabaseConfigured}>{mode === 'login' ? (ar ? 'دخول' : 'Sign in') : (ar ? 'إنشاء الحساب' : 'Sign up')}</Button>
        <p className="text-center text-xs text-muted">{mode === 'login' ? <>{ar ? 'ملكش حساب؟' : 'No account?'} <Link className="text-brand underline" to={`/signup?next=${encodeURIComponent(next)}`}>{ar ? 'سجّل' : 'Sign up'}</Link></> : <>{ar ? 'عندك حساب؟' : 'Have an account?'} <Link className="text-brand underline" to={`/login?next=${encodeURIComponent(next)}`}>{ar ? 'دخول' : 'Sign in'}</Link></>}</p>
      </form>
    </div>
  );
}
export const LoginPage = () => <AuthForm mode="login" />;
export const SignupPage = () => <AuthForm mode="signup" />;
