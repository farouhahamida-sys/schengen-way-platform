import { CheckCircle2, XCircle, Loader2, Clock, ShieldAlert, Lock, Ban, AlertTriangle, Search } from 'lucide-react';
import type { AppointmentStatusType, ManualAppointmentStatus } from '@/lib/types';
import { useI18n } from '@/lib/i18n-context';

interface StatusBadgeProps {
  status: AppointmentStatusType | ManualAppointmentStatus;
  size?: 'sm' | 'md' | 'lg';
}

export default function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const { t } = useI18n();

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs gap-1',
    md: 'px-2.5 py-1 text-xs gap-1.5',
    lg: 'px-3 py-1.5 text-sm gap-2',
  };

  const iconSize = size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  // Available — appointment slots found (green, pulsing)
  if (status === 'available') {
    return (
      <span className={`inline-flex items-center rounded-full bg-emerald-500/15 font-semibold text-emerald-400 ${sizeClasses[size]}`}>
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        {t('status.available')}
      </span>
    );
  }

  // Verification successful — we reached the dashboard and confirmed no slots.
  // This is a NEUTRAL/positive outcome (the check worked), NOT an error.
  if (status === 'not_available') {
    return (
      <span className={`inline-flex items-center rounded-full bg-sky-500/15 font-semibold text-sky-600 ${sizeClasses[size]}`}>
        <CheckCircle2 className={iconSize} />
        {t('status.verificationSuccessful')}
      </span>
    );
  }

  // Access unavailable — the check could not complete due to access issues.
  // This is distinct from "not_available" (which means the check succeeded).
  if (status === 'unavailable') {
    return (
      <span className={`inline-flex items-center rounded-full bg-orange-500/15 font-semibold text-orange-500 ${sizeClasses[size]}`}>
        <Ban className={iconSize} />
        {t('status.accessUnavailable')}
      </span>
    );
  }

  // Verification in progress — check is currently running
  if (status === 'checking') {
    return (
      <span className={`inline-flex items-center rounded-full bg-gold-500/15 font-semibold text-gold-500 ${sizeClasses[size]}`}>
        <Loader2 className={`${iconSize} animate-spin`} />
        {t('status.checking')}
      </span>
    );
  }

  // Pending (manual appointment status)
  if (status === 'pending') {
    return (
      <span className={`inline-flex items-center rounded-full bg-gold-500/15 font-semibold text-gold-600 ${sizeClasses[size]}`}>
        <Clock className={iconSize} />
        {t('status.pending')}
      </span>
    );
  }

  // Cloudflare blocked — access denied by bot protection
  if (status === 'blocked_access') {
    return (
      <span className={`inline-flex items-center rounded-full bg-orange-500/15 font-semibold text-orange-600 ${sizeClasses[size]}`}>
        <Ban className={iconSize} />
        {t('status.blockedAccess')}
      </span>
    );
  }

  // CAPTCHA blocked — manual intervention required
  if (status === 'blocked_captcha') {
    return (
      <span className={`inline-flex items-center rounded-full bg-orange-500/15 font-semibold text-orange-500 ${sizeClasses[size]}`}>
        <ShieldAlert className={iconSize} />
        {t('status.blockedCaptcha')}
      </span>
    );
  }

  // MFA blocked — manual intervention required
  if (status === 'blocked_mfa') {
    return (
      <span className={`inline-flex items-center rounded-full bg-orange-500/15 font-semibold text-orange-500 ${sizeClasses[size]}`}>
        <ShieldAlert className={iconSize} />
        {t('status.blockedMfa')}
      </span>
    );
  }

  // Login required — credentials not configured
  if (status === 'login_required') {
    return (
      <span className={`inline-flex items-center rounded-full bg-amber-500/15 font-semibold text-amber-600 ${sizeClasses[size]}`}>
        <Lock className={iconSize} />
        {t('status.loginRequired')}
      </span>
    );
  }

  // Login failed — credentials rejected
  if (status === 'login_failed') {
    return (
      <span className={`inline-flex items-center rounded-full bg-red-500/15 font-semibold text-red-500 ${sizeClasses[size]}`}>
        <XCircle className={iconSize} />
        {t('status.loginFailed')}
      </span>
    );
  }

  // Error — network failure, timeout, or unexpected error
  if (status === 'error') {
    return (
      <span className={`inline-flex items-center rounded-full bg-red-500/15 font-semibold text-red-500 ${sizeClasses[size]}`}>
        <AlertTriangle className={iconSize} />
        {t('status.errorStatus')}
      </span>
    );
  }

  // Fallback — unknown status
  return (
    <span className={`inline-flex items-center rounded-full bg-navy-500/15 font-semibold text-navy-500 ${sizeClasses[size]}`}>
      <Search className={iconSize} />
      {status}
    </span>
  );
}
