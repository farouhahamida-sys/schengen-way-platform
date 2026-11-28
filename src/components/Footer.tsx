import { Link } from 'react-router-dom';
import { Bell, ShieldAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="border-t border-navy-700/50 bg-navy-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold-400 to-gold-600">
              <Bell className="h-4 w-4 text-navy-900" />
            </div>
            <span className="text-base font-bold text-white">
              Tunisia Visa <span className="text-gold-400">Alert</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-navy-200">
            <Link to="/" className="transition-colors hover:text-gold-400">{t('nav.home')}</Link>
            <Link to="/dashboard" className="transition-colors hover:text-gold-400">{t('nav.dashboard')}</Link>
            <Link to="/login" className="transition-colors hover:text-gold-400">{t('nav.login')}</Link>
            <Link to="/register" className="transition-colors hover:text-gold-400">{t('nav.register')}</Link>
          </div>
        </div>

        <div className="mt-8 flex items-start gap-2 rounded-lg bg-navy-800/40 p-4 text-xs text-navy-300">
          <ShieldAlert className="h-4 w-4 flex-shrink-0 text-gold-400" />
          <p>{t('footer.disclaimer')}</p>
        </div>

        <p className="mt-6 text-center text-sm text-navy-300">
          © {new Date().getFullYear()} Tunisia Visa Alert. {t('footer.rights')}.
        </p>
      </div>
    </footer>
  );
}
