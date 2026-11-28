import { useState, useMemo, type FormEvent } from 'react';
import {
  ShieldCheck, Users, Activity, CheckCircle2, XCircle, Plus, Loader2,
  Trash2, Play, Square, RefreshCw, Lock, AlertTriangle, Clock,
  Eye, EyeOff, ChevronDown, ChevronRight, Cpu,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { useAuth } from '@/lib/auth-context';
import { useVisaData } from '@/lib/data-hooks';
import {
  useClientAccounts, useMonitoringJobs, useMonitoringRuns,
  useBookingApprovals, useMonitoringActions,
} from '@/lib/data-hooks';
import { categoryLabel, categoryFullName, parentCategories, childCategories } from '@/lib/category-utils';
import type { MonitoringJobStatus, MonitoringRunStatus, BookingApprovalStatus } from '@/lib/types';

type MonitorTab = 'accounts' | 'jobs' | 'approvals';

export default function MonitoringPage() {
  const { t, lang } = useI18n();
  const { isAdmin, session } = useAuth();
  const { countries, cities, categories } = useVisaData();
  const { accounts, loading: accountsLoading, refetch: refetchAccounts } = useClientAccounts();
  const { jobs, loading: jobsLoading, refetch: refetchJobs } = useMonitoringJobs();
  const { approvals, loading: approvalsLoading, refetch: refetchApprovals } = useBookingApprovals();
  const actions = useMonitoringActions();

  const [activeTab, setActiveTab] = useState<MonitorTab>('accounts');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-navy-50 px-4">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
          <ShieldCheck className="h-8 w-8 text-red-400" />
        </div>
        <p className="text-lg font-semibold text-navy-900">Access denied</p>
        <p className="mt-2 text-sm text-navy-500">Administrator privileges required.</p>
      </div>
    );
  }

  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setError('');
    setTimeout(() => setSuccess(''), 4000);
  };

  const handleCreateAccount = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const label = formData.get('label') as string;
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const country_id = formData.get('country_id') as string;
    const city_id = formData.get('city_id') as string;
    const category_id = formData.get('category_id') as string;
    const notes = formData.get('notes') as string;

    if (!label || !email || !password || !country_id || !city_id || !category_id) return;

    setBusy(true);
    setError('');
    try {
      await actions.createAccount({ label, email, password, country_id, city_id, category_id, notes });
      showSuccess('Client account created successfully');
      form.reset();
      await refetchAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
    }
    setBusy(false);
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (!confirm('Delete this client account? This will also delete its monitoring jobs and runs.')) return;
    setBusy(true);
    try {
      await actions.deleteAccount(accountId);
      showSuccess('Account deleted');
      await refetchAccounts();
      await refetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete account');
    }
    setBusy(false);
  };

  const handleStartMonitoring = async (accountId: string) => {
    setBusy(true);
    setError('');
    try {
      await actions.startMonitoring(accountId, 300);
      showSuccess('Monitoring started');
      await refetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start monitoring');
    }
    setBusy(false);
  };

  const handleStopMonitoring = async (jobId: string) => {
    setBusy(true);
    try {
      await actions.stopMonitoring(jobId);
      showSuccess('Monitoring stopped');
      await refetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop monitoring');
    }
    setBusy(false);
  };

  const handleRunCheck = async (jobId: string) => {
    setBusy(true);
    setError('');
    try {
      const result = await actions.runCheck(jobId);
      if (result.appointment_available) {
        showSuccess('Appointment found! Check the approvals tab.');
      } else if (result.blocked_reason) {
        setError(`Blocked: ${result.blocked_reason}. Manual intervention required.`);
      } else {
        showSuccess('Check completed — no appointment available');
      }
      await refetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check failed');
    }
    setBusy(false);
  };

  const handleApproveBooking = async (approvalId: string) => {
    setBusy(true);
    try {
      await actions.approveBooking(approvalId, session?.user?.id || '', '');
      showSuccess('Booking approved. Manual booking required — no automatic booking will be performed.');
      await refetchApprovals();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve');
    }
    setBusy(false);
  };

  const handleRejectBooking = async (approvalId: string) => {
    setBusy(true);
    try {
      await actions.rejectBooking(approvalId, '');
      showSuccess('Booking rejected');
      await refetchApprovals();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject');
    }
    setBusy(false);
  };

  const tabs: { id: MonitorTab; label: string; icon: typeof Users; count?: number }[] = [
    { id: 'accounts', label: t('monitoring.clientAccounts'), icon: Users, count: accounts.length },
    { id: 'jobs', label: t('monitoring.jobs'), icon: Activity, count: jobs.length },
    { id: 'approvals', label: t('monitoring.approvals'), icon: CheckCircle2, count: approvals.filter((a) => a.status === 'pending').length },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-navy-50 animate-fade-in">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-navy-900">
            <Cpu className="h-8 w-8 text-gold-500" />
            {t('monitoring.title')}
          </h1>
          <p className="mt-2 text-navy-600">{t('monitoring.subtitle')}</p>
        </div>

        {/* Security notice */}
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm text-navy-700">
          <Lock className="mt-0.5 h-5 w-5 flex-shrink-0 text-gold-600" />
          <p>{t('monitoring.securityNotice')}</p>
        </div>

        {(error || success) && (
          <div className="mb-6">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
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

        {/* Tab navigation */}
        <div className="mb-6 flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setError(''); setSuccess(''); }}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-navy-900 text-white shadow-md'
                    : 'bg-white text-navy-600 border border-navy-100 hover:border-navy-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-xs ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-navy-100 text-navy-600'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          {activeTab === 'accounts' && (
            <AccountsTab
              accounts={accounts}
              loading={accountsLoading}
              countries={countries}
              cities={cities}
              categories={categories}
              lang={lang}
              t={t as (key: string) => string}
              busy={busy}
              onSubmit={handleCreateAccount}
              onDelete={handleDeleteAccount}
            />
          )}
          {activeTab === 'jobs' && (
            <JobsTab
              jobs={jobs}
              loading={jobsLoading}
              countries={countries}
              cities={cities}
              categories={categories}
              lang={lang}
              t={t as (key: string) => string}
              busy={busy}
              expandedJob={expandedJob}
              onToggleExpand={setExpandedJob}
              onStart={handleStartMonitoring}
              onStop={handleStopMonitoring}
              onRunCheck={handleRunCheck}
            />
          )}
          {activeTab === 'approvals' && (
            <ApprovalsTab
              approvals={approvals}
              loading={approvalsLoading}
              countries={countries}
              cities={cities}
              categories={categories}
              lang={lang}
              t={t as (key: string) => string}
              busy={busy}
              onApprove={handleApproveBooking}
              onReject={handleRejectBooking}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Accounts Tab
// ============================================================

function AccountsTab({
  accounts, loading, countries, cities, categories, lang, t, busy, onSubmit, onDelete,
}: {
  accounts: ReturnType<typeof useClientAccounts>['accounts'];
  loading: boolean;
  countries: import('@/lib/types').Country[];
  cities: import('@/lib/types').City[];
  categories: import('@/lib/types').VisaCategory[];
  lang: 'fr' | 'ar';
  t: (key: string) => string;
  busy: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onDelete: (id: string) => void;
}) {
  const [selectedCountry, setSelectedCountry] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const filteredCities = selectedCountry
    ? cities.filter((c) => c.country_id === selectedCountry)
    : cities;
  const scopedCategories = selectedCountry
    ? categories.filter((c) => c.country_id === selectedCountry)
    : categories;

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Add account form */}
      <form onSubmit={onSubmit} className="rounded-xl bg-navy-50 p-5">
        <div className="mb-4 flex items-center gap-2">
          <Plus className="h-5 w-5 text-gold-500" />
          <p className="font-semibold text-navy-900">{t('monitoring.addAccount')}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-navy-600">{t('monitoring.accountLabel')}</label>
            <input name="label" type="text" required dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-400" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-navy-600">{t('monitoring.tlscontactEmail')}</label>
            <input name="email" type="email" required dir="ltr"
              className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-400" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-navy-600">{t('monitoring.tlscontactPassword')}</label>
            <div className="relative">
              <input name="password" type={showPassword ? 'text' : 'password'} required dir="ltr"
                className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-400 ltr:pr-10 rtl:pl-10" />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                className="absolute top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 ltr:right-3 rtl:left-3">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-navy-600">{t('dashboard.country')}</label>
            <select name="country_id" required value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400">
              <option value="">{t('settings.selectCountry')}</option>
              {countries.map((c) => (
                <option key={c.id} value={c.id}>{c.flag_emoji} {c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-navy-600">{t('dashboard.city')}</label>
            <select name="city_id" required
              className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400">
              <option value="">{t('settings.selectCity')}</option>
              {filteredCities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-navy-600">{t('dashboard.category')}</label>
            <select name="category_id" required
              className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400">
              <option value="">{t('settings.selectCategory')}</option>
              {parentCategories(scopedCategories).map((parent) => {
                const children = childCategories(scopedCategories, parent.id);
                if (children.length === 0) {
                  return <option key={parent.id} value={parent.id}>{categoryLabel(parent, lang)}</option>;
                }
                return (
                  <optgroup key={parent.id} label={categoryLabel(parent, lang)}>
                    {children.map((child) => (
                      <option key={child.id} value={child.id}>{categoryLabel(child, lang)}</option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-navy-600">{t('monitoring.accountNotes')}</label>
          <input name="notes" type="text" dir={lang === 'ar' ? 'rtl' : 'ltr'}
            className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-400" />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button type="submit" disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-5 py-2.5 font-semibold text-navy-900 shadow-md transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {t('common.add')}
          </button>
          <span className="flex items-center gap-1.5 text-xs text-emerald-600">
            <Lock className="h-3 w-3" />
            {t('monitoring.credentialsEncrypted')}
          </span>
        </div>
      </form>

      {/* Accounts list */}
      {accounts.length === 0 ? (
        <EmptyState text={t('monitoring.noAccounts')} />
      ) : (
        <div className="space-y-3">
          {accounts.map((account) => {
            const country = countries.find((c) => c.id === account.country_id);
            const city = cities.find((c) => c.id === account.city_id);
            const category = categories.find((c) => c.id === account.category_id);
            const catName = category ? categoryFullName(category, categories, lang) : '—';

            return (
              <div key={account.id} className="rounded-xl border border-navy-100 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{country?.flag_emoji}</span>
                      <span className="font-semibold text-navy-900">{account.label}</span>
                      {account.is_active ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-600">Active</span>
                      ) : (
                        <span className="rounded-md bg-navy-100 px-2 py-0.5 text-xs font-medium text-navy-500">Inactive</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-navy-500">
                      <span className="flex items-center gap-1">
                        <Lock className="h-3 w-3" />
                        {account.email_masked}
                      </span>
                      <span>{country?.name} — {city?.name}</span>
                      <span>{catName}</span>
                    </div>
                    {account.notes && (
                      <p className="mt-1 text-xs text-navy-400">{account.notes}</p>
                    )}
                  </div>
                  <button
                    onClick={() => onDelete(account.id)}
                    disabled={busy}
                    className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Jobs Tab
// ============================================================

function JobsTab({
  jobs, loading, countries, cities, categories, lang, t, busy,
  expandedJob, onToggleExpand, onStart, onStop, onRunCheck,
}: {
  jobs: ReturnType<typeof useMonitoringJobs>['jobs'];
  loading: boolean;
  countries: import('@/lib/types').Country[];
  cities: import('@/lib/types').City[];
  categories: import('@/lib/types').VisaCategory[];
  lang: 'fr' | 'ar';
  t: (key: string) => string;
  busy: boolean;
  expandedJob: string | null;
  onToggleExpand: (id: string | null) => void;
  onStart: (accountId: string) => void;
  onStop: (jobId: string) => void;
  onRunCheck: (jobId: string) => void;
}) {
  if (loading) return <LoadingSpinner />;
  if (jobs.length === 0) return <EmptyState text={t('monitoring.noJobs')} />;

  return (
    <div className="space-y-3">
      {jobs.map((job) => {
        const account = job.account;
        const country = countries.find((c) => c.id === account?.country_id);
        const city = cities.find((c) => c.id === account?.city_id);
        const category = categories.find((c) => c.id === account?.category_id);
        const catName = category ? categoryFullName(category, categories, lang) : '—';
        const isExpanded = expandedJob === job.id;

        return (
          <div key={job.id} className="rounded-xl border border-navy-100 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{country?.flag_emoji}</span>
                  <span className="font-semibold text-navy-900">{account?.label}</span>
                  <JobStatusBadge status={job.status} t={t} />
                  {job.appointment_found && (
                    <span className="flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" />
                      {t('monitoring.appointmentFound')}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-navy-500">
                  <span>{country?.name} — {city?.name}</span>
                  <span>{catName}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {t('monitoring.checkInterval')}: {job.check_interval_seconds}s
                  </span>
                </div>
                {job.last_error && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-500">
                    <AlertTriangle className="h-3 w-3" />
                    {job.last_error}
                  </p>
                )}
                <div className="mt-1 text-xs text-navy-400">
                  {t('monitoring.lastRun')}: {formatDate(job.last_run_at, lang)}
                  {job.next_run_at && ` · ${t('monitoring.nextRun')}: ${formatDate(job.next_run_at, lang)}`}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {job.status === 'running' ? (
                  <button
                    onClick={() => onStop(job.id)}
                    disabled={busy}
                    className="flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
                  >
                    <Square className="h-4 w-4" />
                    {t('monitoring.stop')}
                  </button>
                ) : (
                  <button
                    onClick={() => onStart(job.client_account_id)}
                    disabled={busy}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    {t('monitoring.start')}
                  </button>
                )}
                <button
                  onClick={() => onRunCheck(job.id)}
                  disabled={busy}
                  className="flex items-center gap-1.5 rounded-lg bg-navy-100 px-3 py-2 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-200 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {t('monitoring.runCheck')}
                </button>
                <button
                  onClick={() => onToggleExpand(isExpanded ? null : job.id)}
                  className="rounded-lg p-2 text-navy-400 transition-colors hover:bg-navy-100"
                >
                  {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4 rtl:rotate-180" />}
                </button>
              </div>
            </div>

            {isExpanded && (
              <JobRunHistory jobId={job.id} t={t} lang={lang} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function JobRunHistory({ jobId, t, lang }: { jobId: string; t: (key: string) => string; lang: 'fr' | 'ar' }) {
  const { runs, loading } = useMonitoringRuns(jobId);

  if (loading) return <div className="mt-3 flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-navy-400" /></div>;
  if (runs.length === 0) return <p className="mt-3 text-sm text-navy-400">{t('monitoring.noRuns')}</p>;

  return (
    <div className="mt-3 border-t border-navy-50 pt-3">
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">{t('monitoring.runHistory')}</h4>
      <div className="space-y-2">
        {runs.map((run) => (
          <div key={run.id} className="flex items-center gap-3 rounded-lg bg-navy-50/50 px-3 py-2 text-sm">
            <RunStatusBadge status={run.status} t={t} />
            <span className="text-navy-500">{formatDate(run.started_at, lang)}</span>
            {run.duration_ms && <span className="text-xs text-navy-400">{(run.duration_ms / 1000).toFixed(1)}s</span>}
            {run.error_message && <span className="text-xs text-red-400">{run.error_message}</span>}
            {run.appointment_available && (
              <span className="text-xs font-medium text-emerald-600">{t('monitoring.appointmentFound')}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Approvals Tab
// ============================================================

function ApprovalsTab({
  approvals, loading, countries, cities, categories, lang, t, busy, onApprove, onReject,
}: {
  approvals: ReturnType<typeof useBookingApprovals>['approvals'];
  loading: boolean;
  countries: import('@/lib/types').Country[];
  cities: import('@/lib/types').City[];
  categories: import('@/lib/types').VisaCategory[];
  lang: 'fr' | 'ar';
  t: (key: string) => string;
  busy: boolean;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}) {
  if (loading) return <LoadingSpinner />;
  if (approvals.length === 0) return <EmptyState text={t('monitoring.noApprovals')} />;

  const pending = approvals.filter((a) => a.status === 'pending');
  const others = approvals.filter((a) => a.status !== 'pending');

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gold-600">
            {t('monitoring.approvalPending')} ({pending.length})
          </h3>
          <div className="space-y-3">
            {pending.map((approval) => (
              <ApprovalCard
                key={approval.id}
                approval={approval}
                countries={countries}
                cities={cities}
                categories={categories}
                lang={lang}
                t={t}
                busy={busy}
                onApprove={onApprove}
                onReject={onReject}
              />
            ))}
          </div>
        </div>
      )}

      {others.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-navy-400">History</h3>
          <div className="space-y-2">
            {others.map((approval) => (
              <ApprovalHistoryRow
                key={approval.id}
                approval={approval}
                countries={countries}
                cities={cities}
                categories={categories}
                lang={lang}
                t={t}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ApprovalCard({
  approval, countries, cities, categories, lang, t, busy, onApprove, onReject,
}: {
  approval: import('@/lib/types').BookingApproval;
  countries: import('@/lib/types').Country[];
  cities: import('@/lib/types').City[];
  categories: import('@/lib/types').VisaCategory[];
  lang: 'fr' | 'ar';
  t: (key: string) => string;
  busy: boolean;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}) {
  const account = approval.account;
  const country = countries.find((c) => c.id === account?.country_id);
  const city = cities.find((c) => c.id === account?.city_id);
  const category = categories.find((c) => c.id === account?.category_id);
  const catName = category ? categoryFullName(category, categories, lang) : '—';
  const details = approval.appointment_details;
  const expiresAt = approval.expires_at ? new Date(approval.expires_at) : null;
  const isExpired = !!(expiresAt && expiresAt < new Date());

  return (
    <div className="rounded-xl border-2 border-gold-200 bg-gold-50/30 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-lg">{country?.flag_emoji}</span>
            <span className="font-semibold text-navy-900">{account?.label}</span>
          </div>
          <div className="mt-1 text-sm text-navy-500">
            {country?.name} — {city?.name} · {catName}
          </div>

          {details && Object.keys(details).length > 0 && (
            <div className="mt-3 rounded-lg bg-white p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">{t('monitoring.appointmentDetails')}</p>
              <pre className="text-xs text-navy-600 overflow-x-auto whitespace-pre-wrap break-words" dir="ltr">
                {JSON.stringify(details, null, 2)}
              </pre>
            </div>
          )}

          {expiresAt && (
            <p className={`mt-2 text-xs ${isExpired ? 'text-red-500' : 'text-navy-400'}`}>
              {isExpired ? 'Expired' : 'Expires'}: {formatDate(approval.expires_at, lang)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <button
            onClick={() => onApprove(approval.id)}
            disabled={busy || isExpired}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {t('monitoring.approve')}
          </button>
          <button
            onClick={() => onReject(approval.id)}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
          >
            <XCircle className="h-4 w-4" />
            {t('monitoring.reject')}
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-lg bg-navy-50 p-2.5 text-xs text-navy-500">
        <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-gold-500" />
        {t('monitoring.manualBookingRequired')}
      </div>
    </div>
  );
}

function ApprovalHistoryRow({
  approval, countries, cities, categories, lang, t,
}: {
  approval: import('@/lib/types').BookingApproval;
  countries: import('@/lib/types').Country[];
  cities: import('@/lib/types').City[];
  categories: import('@/lib/types').VisaCategory[];
  lang: 'fr' | 'ar';
  t: (key: string) => string;
}) {
  const account = approval.account;
  const country = countries.find((c) => c.id === account?.country_id);
  const city = cities.find((c) => c.id === account?.city_id);

  return (
    <div className="flex items-center justify-between rounded-lg border border-navy-50 px-3 py-2 text-sm">
      <div className="flex items-center gap-2">
        <span>{country?.flag_emoji}</span>
        <span className="font-medium text-navy-700">{account?.label}</span>
        <span className="text-navy-400">{country?.name} — {city?.name}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs text-navy-400">{formatDate(approval.created_at, lang)}</span>
        <ApprovalStatusBadge status={approval.status} t={t} />
      </div>
    </div>
  );
}

// ============================================================
// Shared components
// ============================================================

function JobStatusBadge({ status, t }: { status: MonitoringJobStatus; t: (key: string) => string }) {
  const styles: Record<MonitoringJobStatus, string> = {
    idle: 'bg-navy-100 text-navy-500',
    running: 'bg-emerald-50 text-emerald-600',
    paused: 'bg-gold-50 text-gold-600',
    error: 'bg-red-50 text-red-600',
    stopped: 'bg-navy-100 text-navy-400',
  };
  const labels: Record<MonitoringJobStatus, string> = {
    idle: t('monitoring.statusIdle'),
    running: t('monitoring.statusRunning'),
    paused: t('monitoring.statusPaused'),
    error: t('monitoring.statusError'),
    stopped: t('monitoring.statusStopped'),
  };
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function RunStatusBadge({ status, t }: { status: MonitoringRunStatus; t: (key: string) => string }) {
  const styles: Record<MonitoringRunStatus, string> = {
    started: 'bg-navy-100 text-navy-500',
    success: 'bg-emerald-50 text-emerald-600',
    no_slot: 'bg-sky-50 text-sky-600',
    error: 'bg-red-50 text-red-600',
    blocked_captcha: 'bg-orange-50 text-orange-600',
    blocked_mfa: 'bg-orange-50 text-orange-600',
    login_failed: 'bg-red-50 text-red-600',
    login_required: 'bg-amber-50 text-amber-600',
    blocked_access: 'bg-orange-50 text-orange-600',
  };
  const labels: Record<MonitoringRunStatus, string> = {
    started: '...',
    success: t('monitoring.appointmentFound'),
    no_slot: t('monitoring.noAppointment'),
    error: t('common.error'),
    blocked_captcha: t('monitoring.blockedCaptcha'),
    blocked_mfa: t('monitoring.blockedMfa'),
    login_failed: t('monitoring.loginFailed'),
    login_required: t('status.loginRequired'),
    blocked_access: t('status.blockedAccess'),
  };
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function ApprovalStatusBadge({ status, t }: { status: BookingApprovalStatus; t: (key: string) => string }) {
  const styles: Record<BookingApprovalStatus, string> = {
    pending: 'bg-gold-50 text-gold-600',
    approved: 'bg-emerald-50 text-emerald-600',
    rejected: 'bg-red-50 text-red-600',
    expired: 'bg-navy-100 text-navy-400',
    booked: 'bg-blue-50 text-blue-600',
  };
  const labels: Record<BookingApprovalStatus, string> = {
    pending: t('monitoring.approvalPending'),
    approved: t('monitoring.approvalApproved'),
    rejected: t('monitoring.approvalRejected'),
    expired: t('monitoring.approvalExpired'),
    booked: t('monitoring.approvalBooked'),
  };
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function formatDate(dateStr: string | null | undefined, lang: 'fr' | 'ar'): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function LoadingSpinner() {
  return (
    <div className="flex h-32 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-gold-500" />
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="flex h-32 items-center justify-center text-sm text-navy-400">{text}</div>;
}
