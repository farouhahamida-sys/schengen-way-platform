import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Globe, User, LayoutDashboard, Bell, Settings, ShieldCheck, Home as HomeIcon, Cpu } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useI18n } from '@/lib/i18n-context';
import type { Language } from '@/lib/types';

interface NavbarProps {
  onNavigate?: () => void;
}

export default function Navbar({ onNavigate }: NavbarProps) {
  const { session, profile, isAdmin, signOut } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
    setMobileOpen(false);
  };

  const closeAndNavigate = () => {
    setMobileOpen(false);
    onNavigate?.();
  };

  const navLinks = [
    { to: '/', label: t('nav.home'), icon: HomeIcon, show: true },
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, show: true },
    { to: '/settings', label: t('nav.settings'), icon: Settings, show: !!session },
    { to: '/alerts', label: t('nav.alerts'), icon: Bell, show: !!session },
    { to: '/admin', label: t('nav.admin'), icon: ShieldCheck, show: isAdmin },
    { to: '/monitoring', label: t('nav.monitoring'), icon: Cpu, show: isAdmin },
  ];

  const LangToggle = () => (
    <button
      onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
      className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-navy-100 transition-colors hover:bg-navy-700/60 hover:text-gold-400"
      aria-label="Toggle language"
    >
      <Globe className="h-4 w-4" />
      {lang === 'fr' ? 'العربية' : 'Français'}
    </button>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-navy-700/50 bg-navy-900/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link to="/" onClick={closeAndNavigate} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 shadow-lg">
            <Bell className="h-5 w-5 text-navy-900" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white">
            Tunisia Visa <span className="text-gold-400">Alert</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.filter((l) => l.show).map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-navy-100 transition-colors hover:bg-navy-700/60 hover:text-gold-400"
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right side */}
        <div className="hidden items-center gap-2 lg:flex">
          <LangToggle />
          {session ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-2 rounded-lg bg-navy-700/40 px-3 py-2 text-sm text-navy-100">
                <User className="h-4 w-4 text-gold-400" />
                {profile?.full_name || session.user.email}
              </span>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-navy-100 transition-colors hover:bg-red-500/20 hover:text-red-300"
              >
                <LogOut className="h-4 w-4" />
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-4 py-2 text-sm font-medium text-navy-100 transition-colors hover:text-gold-400"
              >
                {t('nav.login')}
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-gradient-to-r from-gold-400 to-gold-600 px-4 py-2 text-sm font-semibold text-navy-900 shadow-md transition-all hover:shadow-gold-500/30 hover:from-gold-300 hover:to-gold-500"
              >
                {t('nav.register')}
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          className="rounded-lg p-2 text-navy-100 lg:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-navy-700/50 bg-navy-900 lg:hidden">
          <div className="space-y-1 px-4 py-3">
            {navLinks.filter((l) => l.show).map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeAndNavigate}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy-100 transition-colors hover:bg-navy-700/60 hover:text-gold-400"
                >
                  <Icon className="h-5 w-5" />
                  {link.label}
                </Link>
              );
            })}
            <div className="flex items-center gap-3 pt-2">
              <LangToggle />
            </div>
            {session ? (
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20"
              >
                <LogOut className="h-5 w-5" />
                {t('nav.logout')}
              </button>
            ) : (
              <div className="flex flex-col gap-2 pt-2">
                <Link
                  to="/login"
                  onClick={closeAndNavigate}
                  className="rounded-lg border border-navy-600 px-4 py-2.5 text-center text-sm font-medium text-navy-100"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  onClick={closeAndNavigate}
                  className="rounded-lg bg-gradient-to-r from-gold-400 to-gold-600 px-4 py-2.5 text-center text-sm font-semibold text-navy-900"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function LanguageToggle({ lang, setLang }: { lang: Language; setLang: (l: Language) => void }) {
  return (
    <button
      onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
      className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-navy-100 transition-colors hover:bg-navy-700/60 hover:text-gold-400"
    >
      <Globe className="h-4 w-4" />
      {lang === 'fr' ? 'العربية' : 'Français'}
    </button>
  );
}
