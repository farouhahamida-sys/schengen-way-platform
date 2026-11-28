import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Loader2, Bell, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n-context';

export default function RegisterPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      setLoading(false);
      return;
    }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    navigate('/dashboard');
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-navy-950 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-400 to-gold-600 shadow-xl">
            <Bell className="h-7 w-7 text-navy-900" />
          </div>
          <h1 className="text-2xl font-bold text-white">{t('auth.register')}</h1>
        </div>

        <div className="rounded-2xl border border-navy-700/50 bg-navy-900/80 p-8 shadow-2xl backdrop-blur-sm">
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-100">
                {t('auth.fullName')}
              </label>
              <div className="relative">
                <User className="absolute top-1/2 h-5 w-5 -translate-y-1/2 text-navy-400 ltr:left-3 rtl:right-3" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-navy-600 bg-navy-800 py-3 text-white placeholder-navy-400 outline-none transition-colors focus:border-gold-400 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4"
                  placeholder="Ahmed Ben Ali"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-100">
                {t('auth.email')}
              </label>
              <div className="relative">
                <Mail className="absolute top-1/2 h-5 w-5 -translate-y-1/2 text-navy-400 ltr:left-3 rtl:right-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-navy-600 bg-navy-800 py-3 text-white placeholder-navy-400 outline-none transition-colors focus:border-gold-400 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4"
                  placeholder="vous@exemple.com"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-100">
                {t('auth.password')}
              </label>
              <div className="relative">
                <Lock className="absolute top-1/2 h-5 w-5 -translate-y-1/2 text-navy-400 ltr:left-3 rtl:right-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-navy-600 bg-navy-800 py-3 text-white placeholder-navy-400 outline-none transition-colors focus:border-gold-400 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 py-3 font-semibold text-navy-900 shadow-lg transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t('auth.registerButton')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-navy-200">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-gold-400 hover:text-gold-300">
              {t('auth.loginHere')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
