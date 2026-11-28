import { Bell, Clock, CheckCircle2, XCircle, Mail, MessageSquare, Send, Smartphone } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { useAuth } from '@/lib/auth-context';
import { useAlertHistory } from '@/lib/data-hooks';
import StatusBadge from '@/components/StatusBadge';
import type { AlertHistoryEntry } from '@/lib/types';

const channelIcons: Record<string, typeof Mail> = {
  telegram: Send,
  sms: Smartphone,
  email: Mail,
  push: Bell,
};

export default function AlertsPage() {
  const { t, lang } = useI18n();
  const { session } = useAuth();
  const { alerts, loading } = useAlertHistory(session?.user?.id);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-navy-50 animate-fade-in">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900">{t('alerts.title')}</h1>
          <p className="mt-2 text-navy-600">{t('alerts.subtitle')}</p>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-navy-200 border-t-gold-500" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-navy-100 bg-white p-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-navy-50">
              <Bell className="h-8 w-8 text-navy-300" />
            </div>
            <p className="max-w-sm text-navy-400">{t('alerts.empty')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert: AlertHistoryEntry) => (
              <div
                key={alert.id}
                className="flex items-start gap-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm transition-all hover:shadow-md"
              >
                <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${
                  alert.success ? 'bg-emerald-50 text-emerald-500' : 'bg-red-50 text-red-500'
                }`}>
                  {alert.success ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <StatusBadge status={alert.status as 'available' | 'not_available' | 'checking'} size="sm" />
                    <span className="flex items-center gap-1 text-xs text-navy-400">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDate(alert.sent_at)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {alert.channels.map((channel) => {
                      const Icon = channelIcons[channel] || Bell;
                      return (
                        <span
                          key={channel}
                          className="inline-flex items-center gap-1 rounded-md bg-navy-50 px-2 py-1 text-xs font-medium capitalize text-navy-600"
                        >
                          <Icon className="h-3 w-3" />
                          {channel}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
