import { useState, useEffect, useCallback } from 'react';
import {
  Bot, Play, Square, RefreshCw, Loader2, AlertCircle,
  CheckCircle2, Clock, Activity, Zap, Wifi, Globe,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';

interface BotState {
  status: 'running' | 'stopped' | 'error';
  check_interval_seconds: number;
  last_check_at: string | null;
  next_check_at: string | null;
  last_error: string;
  total_checks: number;
  total_appointments_found: number;
  started_at: string | null;
}

interface BotJob {
  id: string;
  status: string;
  check_interval_seconds: number;
  last_run_at: string | null;
  next_run_at: string | null;
  last_error: string;
  appointment_found: boolean;
  target_category_id: string;
  target_country?: { name: string; code: string; flag_emoji: string } | null;
  target_city?: { name: string } | null;
}

interface BotStatusResponse {
  bot: BotState;
  jobs: BotJob[];
  tlscontact_configured?: boolean;
  cloudflare_worker_configured?: boolean;
}

export default function BotControlPanel() {
  const { t, lang } = useI18n();
  const { session, isAdmin } = useAuth();
  const [botState, setBotState] = useState<BotState | null>(null);
  const [jobs, setJobs] = useState<BotJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [tlsConfigured, setTlsConfigured] = useState(false);
  const [workerConfigured, setWorkerConfigured] = useState(false);
  const [connResult, setConnResult] = useState('');
  const [browserRunResult, setBrowserRunResult] = useState('');
  const [browserRunLoading, setBrowserRunLoading] = useState(false);

  const fetchBotStatus = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/status`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${sessionData.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
        },
      );
      const data: BotStatusResponse = await resp.json();
      setBotState(data.bot);
      setJobs(data.jobs || []);
      setTlsConfigured(data.tlscontact_configured ?? false);
      setWorkerConfigured(data.cloudflare_worker_configured ?? false);
    } catch {
      // Fallback: read directly from table
      const { data } = await supabase
        .from('monitoring_bot_state')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (data) setBotState(data as BotState);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchBotStatus();
    const interval = setInterval(fetchBotStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchBotStatus]);

  const getAuthHeaders = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${sessionData.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
    };
  };

  const handleStart = async () => {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/start`,
        { method: 'POST', headers },
      );
      const result = await resp.json();
      if (resp.ok) {
        setSuccess(t('bot.startSuccess'));
        await fetchBotStatus();
        setTimeout(() => setSuccess(''), 4000);
      } else {
        setError(result.error || t('bot.startError'));
      }
    } catch {
      setError(t('bot.startError'));
    }
    setActionLoading(false);
  };

  const handleStop = async () => {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/stop`,
        { method: 'POST', headers },
      );
      const result = await resp.json();
      if (resp.ok) {
        setSuccess(t('bot.stopSuccess'));
        await fetchBotStatus();
        setTimeout(() => setSuccess(''), 4000);
      } else {
        setError(result.error || t('bot.stopError'));
      }
    } catch {
      setError(t('bot.stopError'));
    }
    setActionLoading(false);
  };

  const handleTestConnection = async () => {
    setActionLoading(true);
    setError('');
    setSuccess('');
    setConnResult('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/test-connection`,
        { method: 'GET', headers },
      );
      const result = await resp.json();
      if (resp.ok) {
        const lines: string[] = [];
        for (const r of result.results || []) {
          const status = r.reachable ? `HTTP ${r.status}` : r.error;
          lines.push(`${r.target}: ${status}`);
        }
        if (result.credentials_configured) {
          lines.push(`Credentials: ${result.credentials_email}`);
        } else {
          lines.push('Credentials: not configured');
        }
        if (result.cloudflare_worker_configured) {
          lines.push('Cloudflare Worker: configured');
        } else {
          lines.push('Cloudflare Worker: not configured — Cloudflare bot protection will block direct login');
        }
        setConnResult(lines.join(' | '));
        setTlsConfigured(result.credentials_configured ?? false);
        setWorkerConfigured(result.cloudflare_worker_configured ?? false);
      } else {
        setError(result.error || 'Connection test failed');
      }
    } catch {
      setError('Connection test failed');
    }
    setActionLoading(false);
  };

  const handleTestBrowserRun = async () => {
    setBrowserRunLoading(true);
    setError('');
    setBrowserRunResult('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/test-browser-run`,
        { method: 'GET', headers },
      );
      const result = await resp.json();
      if (result.error && result.secrets_configured) {
        setBrowserRunResult(`Erreur: ${result.error}`);
      } else if (result.error) {
        setBrowserRunResult('Secrets Cloudflare manquants — ajoutez CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID dans les secrets Supabase Edge Functions.');
      } else {
        const verdict = result.verdict || result.message || 'Test terminé';
        const lines = [
          `Verdict: ${verdict}`,
          `HTTP: ${result.http_status || 'n/a'}`,
          `Page length: ${result.page_content_length || 0} chars`,
        ];
        if (result.analysis) {
          lines.push(`Login form: ${result.analysis.has_login_form ? 'yes' : 'no'}`);
          lines.push(`Cloudflare block: ${result.analysis.has_cloudflare_block ? 'yes' : 'no'}`);
          lines.push(`Cloudflare challenge: ${result.analysis.has_cloudflare_challenge ? 'yes' : 'no'}`);
          lines.push(`CAPTCHA: ${result.analysis.has_captcha ? 'yes' : 'no'}`);
          lines.push(`TLScontact content: ${result.analysis.has_tlscontact_content ? 'yes' : 'no'}`);
        }
        setBrowserRunResult(lines.join(' | '));
      }
    } catch {
      setBrowserRunResult('Test échec — vérifiez que les secrets Cloudflare sont configurés.');
    }
    setBrowserRunLoading(false);
  };

  const handleRunCheckNow = async () => {
    setActionLoading(true);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/run-check`,
        { method: 'POST', headers },
      );
      const result = await resp.json();
      if (resp.ok) {
        const found = result.appointments_found || 0;
        const checked = result.checked || 0;
        setSuccess(found > 0
          ? `${checked} catégories vérifiées — ${found} rendez-vous trouvé(s)!`
          : `${checked} catégories vérifiées — aucun rendez-vous disponible`);
        await fetchBotStatus();
        setTimeout(() => setSuccess(''), 6000);
      } else {
        setError(result.error || 'Check failed');
      }
    } catch {
      setError('Check failed');
    }
    setActionLoading(false);
  };

  if (loading) {
    return (
      <div className="mb-8 flex h-32 items-center justify-center rounded-2xl border border-navy-100 bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-gold-500" />
      </div>
    );
  }

  const isRunning = botState?.status === 'running';
  const isError = botState?.status === 'error';

  const statusConfig = {
    running: { color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CheckCircle2, label: t('bot.running') },
    stopped: { color: 'text-navy-500', bg: 'bg-navy-50', border: 'border-navy-200', icon: Square, label: t('bot.stopped') },
    error: { color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200', icon: AlertCircle, label: t('bot.error') },
  };
  const currentStatus = statusConfig[botState?.status || 'stopped'];
  const StatusIcon = currentStatus.icon;

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  };

  return (
    <div className="mb-8 overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-sm">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-navy-50 bg-gradient-to-r from-navy-900 to-navy-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${isRunning ? 'bg-emerald-500/20' : 'bg-white/10'}`}>
            <Bot className={`h-6 w-6 ${isRunning ? 'text-emerald-400' : 'text-gold-400'}`} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{t('bot.title')}</h2>
            <p className="text-xs text-navy-300">{t('bot.subtitle')}</p>
          </div>
        </div>
        <div className={`flex items-center gap-2 rounded-lg ${currentStatus.bg} ${currentStatus.border} border px-3 py-1.5`}>
          <StatusIcon className={`h-4 w-4 ${currentStatus.color}`} />
          <span className={`text-sm font-semibold ${currentStatus.color}`}>{currentStatus.label}</span>
          {isRunning && (
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-6">
        {/* Alerts */}
        {(error || success) && (
          <div className="mb-4 space-y-2">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}
            {success && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                {success}
              </div>
            )}
          </div>
        )}

        {/* Stats row */}
        <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard
            icon={Clock}
            label={t('bot.lastCheck')}
            value={formatDate(botState?.last_check_at || null)}
          />
          <StatCard
            icon={Activity}
            label={t('bot.nextCheck')}
            value={formatDate(botState?.next_check_at || null)}
          />
          <StatCard
            icon={Zap}
            label={t('bot.totalChecks')}
            value={String(botState?.total_checks || 0)}
          />
          <StatCard
            icon={CheckCircle2}
            label={t('bot.totalAppointments')}
            value={String(botState?.total_appointments_found || 0)}
          />
        </div>

        {/* Monitored categories */}
        <div className="mb-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">
            {t('bot.monitoredCategories')} ({jobs.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {jobs.length === 0 ? (
              <span className="text-sm text-navy-400">{t('bot.noJobsConfigured')}</span>
            ) : (
              jobs.map((job) => (
                <div
                  key={job.id}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                    job.appointment_found
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : job.status === 'running'
                      ? 'border-navy-200 bg-navy-50 text-navy-700'
                      : 'border-navy-100 bg-white text-navy-500'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${
                    job.status === 'running' ? 'bg-emerald-500' :
                    job.status === 'error' ? 'bg-red-500' : 'bg-navy-300'
                  }`} />
                  <span>{getJobLabel(job)}</span>
                  {job.appointment_found && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Error display */}
        {isError && botState?.last_error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <div>
              <span className="font-semibold">{t('bot.lastError')}: </span>
              {botState.last_error}
            </div>
          </div>
        )}

        {/* TLScontact credentials status */}
        <div className={`mb-3 flex items-start gap-2 rounded-lg p-3 text-sm ${
          tlsConfigured
            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border border-amber-200 bg-amber-50 text-amber-700'
        }`}>
          {tlsConfigured
            ? <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
            : <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />}
          <div>
            {tlsConfigured ? t('bot.credsConfigured') : t('bot.credsNotConfigured')}
          </div>
        </div>

        {/* Cloudflare Worker status */}
        <div className={`mb-4 flex items-start gap-2 rounded-lg p-3 text-sm ${
          workerConfigured
            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border border-amber-200 bg-amber-50 text-amber-700'
        }`}>
          {workerConfigured
            ? <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
            : <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />}
          <div>
            {workerConfigured
              ? 'Cloudflare Worker configuré — navigation par navigateur réel activée'
              : 'Cloudflare Worker non configuré — TLScontact utilise la protection bot Cloudflare qui bloque les requêtes automatiques. Déployez le Worker avec Browser Run pour activer la vérification réelle. Voir MONITORING_DEPLOYMENT.md.'}
          </div>
        </div>

        {/* Connection test result */}
        {connResult && (
          <div className="mb-4 rounded-lg border border-navy-200 bg-navy-50 p-3 text-xs text-navy-600">
            <div className="mb-1 font-semibold text-navy-700">TLScontact connection test:</div>
            {connResult}
          </div>
        )}

        {/* Browser Run test result */}
        {browserRunResult && (
          <div className="mb-4 rounded-lg border border-gold-200 bg-gold-50 p-3 text-xs text-gold-700">
            <div className="mb-1 font-semibold text-gold-800">Cloudflare Browser Run test:</div>
            {browserRunResult}
          </div>
        )}

        {/* Info banners */}
        <div className="mb-5 space-y-2">
          <div className="flex items-start gap-2 rounded-lg bg-navy-50 p-2.5 text-xs text-navy-500">
            <Activity className="mt-0.5 h-4 w-4 flex-shrink-0 text-gold-500" />
            {t('bot.continuesRunning')}
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-600">
            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
            {t('bot.realAlertsOnly')}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {isRunning ? (
            <button
              onClick={handleStop}
              disabled={actionLoading}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-500 to-red-600 px-6 py-3 font-semibold text-white shadow-md transition-all hover:from-red-400 hover:to-red-500 disabled:opacity-60"
            >
              {actionLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Square className="h-5 w-5" />}
              {actionLoading ? t('bot.stopping') : t('bot.stop')}
            </button>
          ) : (
            <button
              onClick={handleStart}
              disabled={actionLoading || !isAdmin}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-6 py-3 font-semibold text-white shadow-md transition-all hover:from-emerald-400 hover:to-emerald-500 disabled:opacity-60"
            >
              {actionLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
              {actionLoading ? t('bot.starting') : t('bot.start')}
            </button>
          )}
          <button
            onClick={handleRunCheckNow}
            disabled={actionLoading}
            className="flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-5 py-3 font-medium text-navy-700 transition-colors hover:border-navy-300 hover:bg-navy-50 disabled:opacity-60"
          >
            {actionLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <RefreshCw className="h-5 w-5" />}
            {t('bot.runCheckNow')}
          </button>
          <button
            onClick={handleTestConnection}
            disabled={actionLoading || !isAdmin}
            className="flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-5 py-3 font-medium text-navy-700 transition-colors hover:border-navy-300 hover:bg-navy-50 disabled:opacity-60"
          >
            {actionLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wifi className="h-5 w-5" />}
            {t('bot.testConnection')}
          </button>
          <button
            onClick={handleTestBrowserRun}
            disabled={browserRunLoading || !isAdmin}
            className="flex items-center gap-2 rounded-xl border border-gold-200 bg-gold-50 px-5 py-3 font-medium text-gold-700 transition-colors hover:border-gold-300 hover:bg-gold-100 disabled:opacity-60"
          >
            {browserRunLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Globe className="h-5 w-5" />}
            Tester Browser Run
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
      <div className="mb-1 flex items-center gap-1.5 text-xs text-navy-400">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="text-sm font-semibold text-navy-800">{value}</p>
    </div>
  );
}

const categoryNames: Record<string, { fr: string; ar: string }> = {
  // Tunisia (France) categories
  '908d8717-cfc8-4471-9dec-7f24d5138d63': { fr: 'Tourisme – Primo', ar: 'سياحة - أولى' },
  '5ff8c434-3442-43fd-aca5-c2b74eb44531': { fr: 'Tourisme – Visé', ar: 'سياحة - ممنوحة' },
  '08091ba3-f397-4a19-b33a-bfe099886ff4': { fr: 'Visite familiale – Primo', ar: 'زيارة عائلية - أولى' },
  '56fd0cfc-b62e-4275-9c6e-70447f296f15': { fr: 'Visite familiale – Visé', ar: 'زيارة عائلية - ممنوحة' },
  '1c151367-0866-4dc0-8591-cd6435ea0594': { fr: 'Regroupement familial', ar: 'لم شمل عائلي' },
  'a844b150-4b3b-421d-b66b-c64c1f8e86eb': { fr: 'Embauche et Détachement salarié', ar: 'توظيف وإنتقال العمال' },
  // Germany categories
  '86819dd0-d8fd-49d1-9117-78fdee9b355b': { fr: 'Visa touristique', ar: 'تأشيرة سياحية' },
  '888d9a96-2913-4898-a05a-833b7c2a6ba0': { fr: 'Regroupement familial', ar: 'لم شمل عائلي' },
};

function getCategoryName(categoryId: string): string {
  const entry = categoryNames[categoryId];
  if (!entry) return '—';
  return document.documentElement.dir === 'rtl' ? entry.ar : entry.fr;
}

function getJobLabel(job: BotJob): string {
  const catName = getCategoryName(job.target_category_id);
  const cityName = job.target_city?.name || '';
  const flag = job.target_country?.flag_emoji || '';
  return `${flag} ${catName} — ${cityName}`;
}
