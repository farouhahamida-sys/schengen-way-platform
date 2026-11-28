import { useState, useEffect, useMemo, type FormEvent } from 'react';
import {
  Users, Globe, Tag, Activity, BarChart3, Bell, Loader2, Plus,
  Check, X, ShieldCheck, TrendingUp, AlertCircle, ChevronRight,
  CalendarPlus, Trash2, Pencil, Send, Wifi, WifiOff, MessageCircle,
  Eye, EyeOff,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { useAuth } from '@/lib/auth-context';
import { useVisaData, useAppointmentStatuses, useAllProfiles, useManualAppointments } from '@/lib/data-hooks';
import {
  categoryLabel, categoryFullName, parentCategories, childCategories,
} from '@/lib/category-utils';
import { supabase } from '@/lib/supabase';
import StatusBadge from '@/components/StatusBadge';
import type { Session } from '@supabase/supabase-js';
import type { AppointmentStatusType, AppointmentStatus, VisaCategory, Country, City, Profile, ManualAppointment, ManualAppointmentStatus } from '@/lib/types';

type AdminTab = 'statistics' | 'users' | 'countries' | 'categories' | 'statuses' | 'appointments' | 'telegram' | 'notifications';

export default function AdminPage() {
  const { t, lang } = useI18n();
  const { isAdmin, loading: authLoading, session } = useAuth();
  const { countries, cities, categories, loading: dataLoading } = useVisaData();
  const { statuses, refetch: refetchStatuses } = useAppointmentStatuses();
  const { profiles, loading: profilesLoading } = useAllProfiles();
  const { appointments, loading: aptLoading, refetch: refetchAppointments } = useManualAppointments();

  const [activeTab, setActiveTab] = useState<AdminTab>('statistics');
  const [error, setError] = useState('');

  if (authLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gold-500" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-navy-50 px-4">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
          <ShieldCheck className="h-8 w-8 text-red-400" />
        </div>
        <p className="text-lg font-semibold text-navy-900">Access denied</p>
        <p className="mt-2 text-sm text-navy-500">You need administrator privileges to access this page.</p>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: typeof Users }[] = [
    { id: 'statistics', label: t('admin.statistics'), icon: BarChart3 },
    { id: 'users', label: t('admin.users'), icon: Users },
    { id: 'countries', label: t('admin.countries'), icon: Globe },
    { id: 'categories', label: t('admin.categories'), icon: Tag },
    { id: 'statuses', label: t('admin.statuses'), icon: Activity },
    { id: 'appointments', label: t('admin.appointments'), icon: CalendarPlus },
    { id: 'telegram', label: t('admin.telegram'), icon: MessageCircle },
    { id: 'notifications', label: t('admin.notifications'), icon: Bell },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-navy-50 animate-fade-in">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900">{t('admin.title')}</h1>
          <p className="mt-2 text-navy-600">{t('admin.subtitle')}</p>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Tab navigation */}
        <div className="mb-6 flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setError(''); }}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-navy-900 text-white shadow-md'
                    : 'bg-white text-navy-600 border border-navy-100 hover:border-navy-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          {activeTab === 'statistics' && (
            <StatisticsTab
              profilesCount={profiles.length}
              statusesCount={statuses.length}
              countries={countries}
              categories={categories}
              statuses={statuses}
            />
          )}
          {activeTab === 'users' && (
            <UsersTab profiles={profiles} loading={profilesLoading} />
          )}
          {activeTab === 'countries' && (
            <CountriesTab countries={countries} cities={cities} loading={dataLoading} lang={lang} />
          )}
          {activeTab === 'categories' && (
            <CategoriesTab
              categories={categories}
              countries={countries}
              loading={dataLoading}
              lang={lang}
            />
          )}
          {activeTab === 'statuses' && (
            <StatusesTab
              statuses={statuses}
              countries={countries}
              cities={cities}
              categories={categories}
              lang={lang}
              onUpdate={refetchStatuses}
              setError={setError}
            />
          )}
          {activeTab === 'appointments' && (
            <AppointmentsTab
              appointments={appointments}
              loading={aptLoading}
              countries={countries}
              cities={cities}
              categories={categories}
              lang={lang}
              onUpdate={refetchAppointments}
              setError={setError}
              userId={session?.user?.id}
            />
          )}
          {activeTab === 'telegram' && (
            <TelegramTab setError={setError} session={session} />
          )}
          {activeTab === 'notifications' && (
            <NotificationsTab setError={setError} />
          )}
        </div>
      </div>
    </div>
  );
}

function StatisticsTab({
  profilesCount, statusesCount, countries, categories, statuses,
}: {
  profilesCount: number;
  statusesCount: number;
  countries: Country[];
  categories: VisaCategory[];
  statuses: { id: string; status: string }[];
}) {
  const { t } = useI18n();

  const availableCount = statuses.filter((s) => s.status === 'available').length;
  const checkingCount = statuses.filter((s) => s.status === 'checking').length;

  const stats = [
    { label: t('admin.totalUsers'), value: profilesCount, icon: Users, color: 'from-blue-500 to-blue-600' },
    { label: t('admin.totalSubscriptions'), value: '—', icon: Bell, color: 'from-gold-400 to-gold-600' },
    { label: t('admin.totalAlerts'), value: '—', icon: TrendingUp, color: 'from-emerald-500 to-emerald-600' },
    { label: t('admin.activeStatuses'), value: statusesCount, icon: Activity, color: 'from-navy-600 to-navy-800' },
  ];

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-2xl border border-navy-100 bg-gradient-to-br from-white to-navy-50/50 p-5">
              <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${stat.color} text-white`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold text-navy-900">{stat.value}</div>
              <div className="mt-1 text-sm text-navy-500">{stat.label}</div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-emerald-50 p-4">
          <p className="text-sm text-emerald-600">{t('status.available')}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{availableCount}</p>
        </div>
        <div className="rounded-xl bg-gold-50 p-4">
          <p className="text-sm text-gold-600">{t('status.checking')}</p>
          <p className="mt-1 text-2xl font-bold text-gold-700">{checkingCount}</p>
        </div>
        <div className="rounded-xl bg-navy-50 p-4">
          <p className="text-sm text-navy-600">{t('visaTypes.title')}</p>
          <p className="mt-1 text-2xl font-bold text-navy-700">{categories.length}</p>
        </div>
      </div>
    </div>
  );
}

function UsersTab({ profiles, loading }: { profiles: Profile[]; loading: boolean }) {
  if (loading) return <LoadingSpinner />;
  if (profiles.length === 0) return <EmptyState text="No users registered yet." />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-navy-100 text-left text-xs uppercase tracking-wide text-navy-400">
            <th className="pb-3 pr-4 font-medium">Name</th>
            <th className="pb-3 pr-4 font-medium">Phone</th>
            <th className="pb-3 pr-4 font-medium">Language</th>
            <th className="pb-3 font-medium">Admin</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-50">
          {profiles.map((p) => (
            <tr key={p.id} className="hover:bg-navy-50/50">
              <td className="py-3 pr-4">
                <div className="font-medium text-navy-900">{p.full_name || '—'}</div>
              </td>
              <td className="py-3 pr-4 text-navy-600" dir="ltr">{p.phone || '—'}</td>
              <td className="py-3 pr-4 text-navy-600 uppercase">{p.preferred_language}</td>
              <td className="py-3">
                {p.is_admin ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-gold-50 px-2 py-0.5 text-xs font-medium text-gold-700">
                    <ShieldCheck className="h-3 w-3" /> Admin
                  </span>
                ) : (
                  <span className="text-navy-300">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CountriesTab({
  countries, cities, loading, lang,
}: {
  countries: Country[];
  cities: City[];
  loading: boolean;
  lang: 'fr' | 'ar';
}) {
  const { t } = useI18n();
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryCode, setNewCountryCode] = useState('');
  const [newCountryFlag, setNewCountryFlag] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAddCountry = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCountryName || !newCountryCode) return;
    setAdding(true);
    await supabase.from('countries').insert({
      name: newCountryName,
      code: newCountryCode.toUpperCase(),
      flag_emoji: newCountryFlag,
    });
    setNewCountryName('');
    setNewCountryCode('');
    setNewCountryFlag('');
    setAdding(false);
    window.location.reload();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Add country form */}
      <form onSubmit={handleAddCountry} className="rounded-xl bg-navy-50 p-4">
        <p className="mb-3 text-sm font-medium text-navy-700">{t('admin.addCountry')}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder={t('admin.countryName')}
            value={newCountryName}
            onChange={(e) => setNewCountryName(e.target.value)}
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-400"
          />
          <input
            type="text"
            placeholder={t('admin.countryCode')}
            value={newCountryCode}
            onChange={(e) => setNewCountryCode(e.target.value)}
            maxLength={3}
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm uppercase outline-none focus:border-gold-400"
          />
          <input
            type="text"
            placeholder="🇫🇷"
            value={newCountryFlag}
            onChange={(e) => setNewCountryFlag(e.target.value)}
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-400"
          />
        </div>
        <button type="submit" disabled={adding} className="mt-3 flex items-center gap-2 rounded-lg bg-navy-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {t('common.add')}
        </button>
      </form>

      {/* Countries list with cities */}
      <div className="space-y-4">
        {countries.map((country) => {
          const countryCities = cities.filter((c) => c.country_id === country.id);
          return (
            <div key={country.id} className="rounded-xl border border-navy-100 p-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{country.flag_emoji}</span>
                <span className="text-lg font-semibold text-navy-900">{country.name}</span>
                <span className="text-xs text-navy-400">({country.code})</span>
                <ToggleActiveButton table="countries" id={country.id} active={country.is_active} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2 ltr:ml-8 rtl:mr-8">
                {countryCities.map((city) => (
                  <div key={city.id} className="flex items-center gap-2 rounded-lg bg-navy-50 px-3 py-1.5 text-sm">
                    <span className="font-medium text-navy-700">{city.name}</span>
                    <ToggleActiveButton table="cities" id={city.id} active={city.is_active} small />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CategoriesTab({
  categories, countries, loading, lang,
}: {
  categories: VisaCategory[];
  countries: Country[];
  loading: boolean;
  lang: 'fr' | 'ar';
}) {
  const { t } = useI18n();
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameFr, setNewNameFr] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newParent, setNewParent] = useState('');
  const [adding, setAdding] = useState(false);

  const newCountryCats = useMemo(
    () => newCountry ? categories.filter((c) => c.country_id === newCountry && !c.parent_id) : [],
    [categories, newCountry],
  );

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newNameAr || !newNameFr || !newCountry) return;
    setAdding(true);
    await supabase.from('visa_categories').insert({
      name: newNameFr,
      name_ar: newNameAr,
      name_fr: newNameFr,
      description: newDesc,
      country_id: newCountry,
      parent_id: newParent || null,
    });
    setNewNameAr('');
    setNewNameFr('');
    setNewDesc('');
    setNewCountry('');
    setNewParent('');
    setAdding(false);
    window.location.reload();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="rounded-xl bg-navy-50 p-4">
        <p className="mb-3 text-sm font-medium text-navy-700">{t('admin.addCategory')}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={newCountry}
            onChange={(e) => { setNewCountry(e.target.value); setNewParent(''); }}
            required
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
          >
            <option value="">{t('settings.selectCountry')}</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>{c.flag_emoji} {c.name}</option>
            ))}
          </select>
          <select
            value={newParent}
            onChange={(e) => setNewParent(e.target.value)}
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
          >
            <option value="">{lang === 'ar' ? 'فئة رئيسية' : 'Catégorie parente'}</option>
            {newCountryCats.map((c) => (
              <option key={c.id} value={c.id}>{categoryLabel(c, lang)}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder={t('admin.categoryNameFr')}
            value={newNameFr}
            onChange={(e) => setNewNameFr(e.target.value)}
            dir="ltr"
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-400"
          />
        </div>
        <input
          type="text"
          placeholder={t('admin.categoryNameAr')}
          value={newNameAr}
          onChange={(e) => setNewNameAr(e.target.value)}
          dir="rtl"
          className="mt-3 w-full rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-400"
        />
        <input
          type="text"
          placeholder="Description"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          className="mt-3 w-full rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-400"
        />
        <button type="submit" disabled={adding} className="mt-3 flex items-center gap-2 rounded-lg bg-navy-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {t('common.add')}
        </button>
      </form>

      {/* Group categories by country */}
      <div className="space-y-6">
        {countries.map((country) => {
          const countryCats = categories.filter((c) => c.country_id === country.id);
          if (countryCats.length === 0) return null;
          const parents = parentCategories(countryCats);
          return (
            <div key={country.id} className="rounded-xl border border-navy-100 p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-2xl">{country.flag_emoji}</span>
                <span className="text-lg font-semibold text-navy-900">{country.name}</span>
              </div>
              <div className="grid gap-3 ltr:ml-8 rtl:mr-8 sm:grid-cols-2">
                {parents.map((parent) => {
                  const children = childCategories(countryCats, parent.id);
                  return (
                    <div key={parent.id} className="rounded-lg border border-navy-100 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-navy-900" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                          {categoryLabel(parent, lang)}
                        </p>
                        <ToggleActiveButton table="visa_categories" id={parent.id} active={parent.is_active} small />
                      </div>
                      {children.length > 0 && (
                        <ul className="mt-2 space-y-1.5 border-t border-navy-50 pt-2">
                          {children.map((child) => (
                            <li key={child.id} className="flex items-center justify-between gap-2 text-sm text-navy-600">
                              <span className="flex items-center gap-1.5">
                                <ChevronRight className="h-3 w-3 text-gold-500 rtl:rotate-180" />
                                {categoryLabel(child, lang)}
                              </span>
                              <ToggleActiveButton table="visa_categories" id={child.id} active={child.is_active} small />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusesTab({
  statuses, countries, cities, categories, lang, onUpdate, setError,
}: {
  statuses: AppointmentStatus[];
  countries: Country[];
  cities: City[];
  categories: VisaCategory[];
  lang: 'fr' | 'ar';
  onUpdate: () => void;
  setError: (s: string) => void;
}) {
  const { t } = useI18n();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState('');

  const handleStatusChange = async (statusId: string, newStatus: AppointmentStatusType) => {
    setUpdatingId(statusId);
    setError('');

    const { error: updateError } = await supabase
      .from('appointment_statuses')
      .update({
        status: newStatus,
        last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        notes: newStatus === 'available' ? 'Rendez-vous signalé manuellement par un administrateur' : '',
      })
      .eq('id', statusId);

    if (updateError) {
      setError(updateError.message);
      setUpdatingId(null);
      return;
    }

    await supabase.from('status_history').insert({
      appointment_status_id: statusId,
      status: newStatus,
      checked_at: new Date().toISOString(),
      notes: newStatus === 'available' ? 'Manual verification by admin' : null,
    });

    setUpdatingId(null);
    onUpdate();
  };

  const handleReportAvailable = async (statusId: string, countryName: string, cityName: string, categoryName: string) => {
    setReportingId(statusId);
    setError('');
    setReportSuccess('');

    const { error: updateError } = await supabase
      .from('appointment_statuses')
      .update({
        status: 'available',
        last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        notes: 'Rendez-vous signalé manuellement — vérification visuelle par un administrateur',
      })
      .eq('id', statusId);

    if (updateError) {
      setError(updateError.message);
      setReportingId(null);
      return;
    }

    await supabase.from('status_history').insert({
      appointment_status_id: statusId,
      status: 'available',
      checked_at: new Date().toISOString(),
      notes: 'Manual verification by admin — appointment available',
    });

    // Trigger Telegram alert to all subscribers
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-notification/manual-alert`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${sessionData.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            appointment_status_id: statusId,
            country: countryName,
            city: cityName,
            category: categoryName,
            source: 'manual_verification',
          }),
        },
      );
      const result = await resp.json();
      if (result.sent) {
        setReportSuccess(`Alerte envoyée à ${result.successCount || 0} destinataire(s) sur Telegram`);
      } else if (result.error) {
        setReportSuccess(`Statut mis à jour — alerte Telegram: ${result.error}`);
      } else {
        setReportSuccess('Statut mis à jour');
      }
    } catch {
      setReportSuccess('Statut mis à jour — alerte Telegram non envoyée (vérifiez la configuration)');
    }

    setReportingId(null);
    onUpdate();
    setTimeout(() => setReportSuccess(''), 6000);
  };

  if (statuses.length === 0) return <EmptyState text={t('dashboard.noData')} />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-navy-100 text-left text-xs uppercase tracking-wide text-navy-400">
            <th className="pb-3 pr-4 font-medium">{t('dashboard.country')}</th>
            <th className="pb-3 pr-4 font-medium">{t('dashboard.city')}</th>
            <th className="pb-3 pr-4 font-medium">{t('dashboard.category')}</th>
            <th className="pb-3 pr-4 font-medium">{t('dashboard.status')}</th>
            <th className="pb-3 pr-4 font-medium">{t('dashboard.lastChecked')}</th>
            <th className="pb-3 font-medium">{t('admin.updateStatus')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-50">
          {statuses.map((s) => {
            const country = countries.find((c) => c.id === s.country_id);
            const city = cities.find((c) => c.id === s.city_id);
            const category = categories.find((c) => c.id === s.category_id);

            return (
              <tr key={s.id} className="hover:bg-navy-50/50">
                <td className="py-3 pr-4">
                  <span className="font-medium text-navy-900">{country?.flag_emoji} {country?.name}</span>
                </td>
                <td className="py-3 pr-4 text-navy-600">{city?.name}</td>
                <td className="py-3 pr-4 text-navy-600">
                  {category ? categoryFullName(category, categories, lang) : '—'}
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge status={s.status} size="sm" />
                  {s.notes && (
                    <div className="mt-1 max-w-[200px] truncate text-xs text-navy-400" title={s.notes}>
                      {s.notes}
                    </div>
                  )}
                </td>
                <td className="py-3 pr-4 text-xs text-navy-400">
                  {s.last_checked_at
                    ? new Date(s.last_checked_at).toLocaleString(lang === 'ar' ? 'ar-TN' : 'fr-FR')
                    : '—'}
                </td>
                <td className="py-3">
                  <div className="flex flex-col gap-1.5">
                    <select
                      value={s.status}
                      disabled={updatingId === s.id || reportingId === s.id}
                      onChange={(e) => handleStatusChange(s.id, e.target.value as AppointmentStatusType)}
                      className="rounded-lg border border-navy-200 bg-white px-2 py-1.5 text-xs text-navy-900 outline-none focus:border-gold-400 disabled:opacity-50"
                    >
                      <option value="checking">{t('status.checking')}</option>
                      <option value="available">{t('status.available')}</option>
                      <option value="not_available">{t('status.notAvailable')}</option>
                      <option value="blocked_access">{t('status.blockedAccess')}</option>
                      <option value="error">{t('status.errorStatus')}</option>
                    </select>
                    {s.status !== 'available' && (
                      <button
                        onClick={() => handleReportAvailable(
                          s.id,
                          country?.name || '',
                          city?.name || '',
                          category ? categoryFullName(category, categories, lang) : '',
                        )}
                        disabled={reportingId === s.id}
                        className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:from-emerald-400 hover:to-emerald-500 disabled:opacity-50"
                      >
                        {reportingId === s.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        Signaler disponible
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {reportSuccess && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <Check className="h-4 w-4 flex-shrink-0" />
          {reportSuccess}
        </div>
      )}
      <p className="mt-4 text-xs text-navy-400">
        Note: Status updates are logged to the status history for monitoring transparency. "Signaler disponible" sends a Telegram alert to all subscribed users.
      </p>
    </div>
  );
}

function NotificationsTab({ setError }: { setError: (s: string) => void }) {
  const { t } = useI18n();
  const [settings, setSettings] = useState<{
    telegram_bot_token: string;
    telegram_enabled: boolean;
    sms_provider: string;
    email_from: string;
    push_enabled: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [settingsId, setSettingsId] = useState('');

  useEffect(() => {
    let mounted = true;
    supabase.from('notification_settings').select('*').limit(1).maybeSingle().then(({ data, error }) => {
      if (!mounted) return;
      if (error) { setError(error.message); setLoading(false); return; }
      if (data) {
        setSettings({
          telegram_bot_token: data.telegram_bot_token || '',
          telegram_enabled: data.telegram_enabled || false,
          sms_provider: data.sms_provider || '',
          email_from: data.email_from || '',
          push_enabled: data.push_enabled || false,
        });
        setSettingsId(data.id);
      }
      setLoading(false);
    });
    return () => { mounted = false; };
  }, [setError]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    const { error: updateError } = await supabase
      .from('notification_settings')
      .update({
        telegram_bot_token: settings.telegram_bot_token,
        telegram_enabled: settings.telegram_enabled,
        sms_provider: settings.sms_provider,
        email_from: settings.email_from,
        push_enabled: settings.push_enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', settingsId);

    if (updateError) setError(updateError.message);
    else { setSaved(true); setTimeout(() => setSaved(false), 3000); }
    setSaving(false);
  };

  if (loading) return <LoadingSpinner />;
  if (!settings) return <EmptyState text="No notification settings found." />;

  return (
    <form onSubmit={handleSave} className="max-w-lg space-y-4">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-navy-700">Telegram Bot Token</label>
        <input
          type="text"
          value={settings.telegram_bot_token}
          onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })}
          dir="ltr"
          className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400"
          placeholder="123456:ABC-DEF..."
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-navy-700">SMS Provider</label>
        <input
          type="text"
          value={settings.sms_provider}
          onChange={(e) => setSettings({ ...settings, sms_provider: e.target.value })}
          dir="ltr"
          className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400"
          placeholder="twilio / ovh / local"
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-navy-700">Email From Address</label>
        <input
          type="email"
          value={settings.email_from}
          onChange={(e) => setSettings({ ...settings, email_from: e.target.value })}
          dir="ltr"
          className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400"
          placeholder="alerts@tunisiavisaalert.com"
        />
      </div>
      <div>
        <label className="flex cursor-pointer items-center gap-3">
          <button
            type="button"
            onClick={() => setSettings({ ...settings, push_enabled: !settings.push_enabled })}
            className={`relative h-6 w-11 rounded-full transition-colors ${settings.push_enabled ? 'bg-emerald-500' : 'bg-navy-200'}`}
          >
            <span
              className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
              style={{ transform: settings.push_enabled ? 'translateX(20px)' : 'translateX(0)' }}
            />
          </button>
          <span className="text-sm font-medium text-navy-700">Push notifications enabled</span>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-5 py-2.5 font-semibold text-navy-900 shadow-md transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {t('admin.save')}
        </button>
        {saved && <span className="text-sm font-medium text-emerald-600">{t('settings.saved')}</span>}
      </div>
    </form>
  );
}

function ToggleActiveButton({ table, id, active, small }: { table: string; id: string; active: boolean; small?: boolean }) {
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    setLoading(true);
    await supabase.from(table).update({ is_active: !active }).eq('id', id);
    setLoading(false);
    window.location.reload();
  };

  if (small) {
    return (
      <button
        onClick={handleToggle}
        disabled={loading}
        className={`flex h-5 w-5 items-center justify-center rounded ${active ? 'bg-emerald-100 text-emerald-600' : 'bg-navy-100 text-navy-400'}`}
      >
        {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      </button>
    );
  }

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`ml-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
          : 'bg-navy-100 text-navy-500 hover:bg-navy-200'
      }`}
    >
      {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      {active ? 'Active' : 'Inactive'}
    </button>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex h-32 items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-navy-200 border-t-gold-500" />
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex h-32 items-center justify-center text-sm text-navy-400">{text}</div>
  );
}

function TelegramTab({
  setError, session,
}: {
  setError: (s: string) => void;
  session: Session | null;
}) {
  const { t } = useI18n();
  const [settings, setSettings] = useState<{
    telegram_bot_token: string;
    telegram_chat_ids: string;
    telegram_enabled: boolean;
    sms_provider: string;
    email_from: string;
    push_enabled: boolean;
  } | null>(null);
  const [settingsId, setSettingsId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Test connection state
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<{
    success: boolean;
    message: string;
    bot_username?: string;
  } | null>(null);

  // Test alert state
  const [testingAlert, setTestingAlert] = useState(false);
  const [alertResult, setAlertResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  // Connection status banner
  const [connectionStatus, setConnectionStatus] = useState<{
    connected: boolean;
    bot_username?: string;
    bot_name?: string;
    telegram_enabled?: boolean;
    chat_ids_count?: number;
    reason?: string;
  } | null>(null);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [showToken, setShowToken] = useState(false);

  // Load settings + check connection on mount
  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data, error } = await supabase
        .from('notification_settings')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (!mounted) return;
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
      if (data) {
        setSettings({
          telegram_bot_token: data.telegram_bot_token || '',
          telegram_chat_ids: data.telegram_chat_ids || '',
          telegram_enabled: data.telegram_enabled || false,
          sms_provider: data.sms_provider || '',
          email_from: data.email_from || '',
          push_enabled: data.push_enabled || false,
        });
        setSettingsId(data.id);
      }
      setLoading(false);

      // Check connection if we have a token
      if (data?.telegram_bot_token && session?.user?.id) {
        setCheckingConnection(true);
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const resp = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-telegram/check-connection`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${sessionData.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
              },
            },
          );
          const result = await resp.json();
          if (mounted) setConnectionStatus(result);
        } catch {
          if (mounted) setConnectionStatus({ connected: false, reason: 'network_error' });
        }
        if (mounted) setCheckingConnection(false);
      }
    })();

    return () => { mounted = false; };
  }, [setError, session]);

  // Helper for auth headers
  const getAuthHeaders = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${sessionData.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
    };
  };

  // 1. Save settings
  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError('');
    setSaved(false);

    // Validate chat IDs format if not empty
    const chatIdsRaw = settings.telegram_chat_ids.trim();
    if (chatIdsRaw) {
      const ids = chatIdsRaw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
      const invalid = ids.filter((id) => !/^\d+$/.test(id));
      if (invalid.length > 0) {
        setError(t('telegram.invalidChatIds'));
        setSaving(false);
        return;
      }
    }

    const { error: updateError } = await supabase
      .from('notification_settings')
      .update({
        telegram_bot_token: settings.telegram_bot_token,
        telegram_chat_ids: settings.telegram_chat_ids.trim(),
        telegram_enabled: settings.telegram_enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', settingsId);

    if (updateError) {
      setError(updateError.message);
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    }
    setSaving(false);
  };

  // 2. Test connection button
  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionResult(null);
    setError('');

    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-telegram/check-connection`,
        { method: 'POST', headers },
      );
      const result = await resp.json();

      if (result.connected) {
        setConnectionResult({
          success: true,
          message: `${t('telegram.connectionSuccess')} — @${result.bot_username}`,
          bot_username: result.bot_username,
        });
        setConnectionStatus(result);
      } else {
        const msg = result.reason === 'no_bot_token'
          ? t('telegram.noToken')
          : result.reason === 'invalid_token'
          ? t('telegram.invalidToken')
          : result.error || t('telegram.connectionFailed');
        setConnectionResult({ success: false, message: msg });
        setConnectionStatus(result);
      }
    } catch {
      setConnectionResult({ success: false, message: t('telegram.connectionFailed') });
    }
    setTestingConnection(false);
  };

  // 3. Test alert button — sends a realistic visa appointment notification
  const handleTestAlert = async () => {
    setTestingAlert(true);
    setAlertResult(null);
    setError('');

    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-telegram/test-alert`,
        { method: 'POST', headers },
      );
      const result = await resp.json();

      if (result.sent) {
        const count = result.successCount || 1;
        const total = result.totalChats || 1;
        setAlertResult({
          success: true,
          message: `${t('telegram.testAlertSuccess')} (${count}/${total} ${t('telegram.recipients')})`,
        });
      } else {
        setAlertResult({
          success: false,
          message: result.error || t('telegram.testAlertFailed'),
        });
      }
    } catch {
      setAlertResult({ success: false, message: t('telegram.testAlertFailed') });
    }
    setTestingAlert(false);
  };

  // 4. Refresh connection status banner
  const handleRefreshConnection = async () => {
    setCheckingConnection(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-telegram/check-connection`,
        { method: 'POST', headers },
      );
      const result = await resp.json();
      setConnectionStatus(result);
    } catch {
      setConnectionStatus({ connected: false, reason: 'network_error' });
    }
    setCheckingConnection(false);
  };

  if (loading) return <LoadingSpinner />;
  if (!settings) return <EmptyState text={t('telegram.noSettings')} />;

  return (
    <div className="max-w-2xl space-y-6">
      {/* Section header */}
      <div className="flex items-center gap-3 border-b border-navy-100 pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-sky-600 text-white">
          <MessageCircle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-navy-900">{t('telegram.title')}</h2>
          <p className="text-sm text-navy-500">{t('telegram.subtitle')}</p>
        </div>
      </div>

      {/* Connection status banner (feature 8) */}
      <div className={`flex items-center gap-3 rounded-xl border p-4 ${
        connectionStatus?.connected
          ? 'border-emerald-200 bg-emerald-50'
          : 'border-navy-200 bg-navy-50'
      }`}>
        {connectionStatus?.connected ? (
          <Wifi className="h-6 w-6 flex-shrink-0 text-emerald-600" />
        ) : (
          <WifiOff className="h-6 w-6 flex-shrink-0 text-navy-400" />
        )}
        <div className="flex-1">
          <p className={`text-sm font-semibold ${
            connectionStatus?.connected ? 'text-emerald-700' : 'text-navy-600'
          }`}>
            {connectionStatus?.connected
              ? `${t('telegram.connected')} — @${connectionStatus.bot_username}`
              : t('telegram.disconnected')}
          </p>
          <p className="text-xs text-navy-400">
            {connectionStatus?.connected
              ? `${connectionStatus.bot_name} — ${t('telegram.botActive')} (${connectionStatus.chat_ids_count || 0} ${t('telegram.recipients')})`
              : connectionStatus?.reason === 'no_bot_token'
              ? t('telegram.noToken')
              : connectionStatus?.reason === 'invalid_token'
              ? t('telegram.invalidToken')
              : t('telegram.checkConfig')}
          </p>
        </div>
        <button
          onClick={handleRefreshConnection}
          disabled={checkingConnection}
          className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-navy-600 transition-colors hover:bg-navy-100 disabled:opacity-50"
        >
          {checkingConnection ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t('telegram.refresh')}
        </button>
      </div>

      {/* Telegram settings form */}
      <form onSubmit={handleSave} className="space-y-5">
        {/* Feature 1: Bot Token input */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-navy-700">
            {t('telegram.botToken')}
          </label>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              value={settings.telegram_bot_token}
              onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })}
              dir="ltr"
              className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-900 outline-none transition-colors focus:border-gold-400 ltr:pr-10 rtl:pl-10"
              placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz..."
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute top-1/2 -translate-y-1/2 text-navy-400 transition-colors hover:text-navy-600 ltr:right-3 rtl:left-3"
            >
              {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-navy-400">{t('telegram.botTokenHelp')}</p>
        </div>

        {/* Features 2 & 3: Chat ID input with multiple chat ID support */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-navy-700">
            {t('telegram.chatIds')}
          </label>
          <input
            type="text"
            value={settings.telegram_chat_ids}
            onChange={(e) => setSettings({ ...settings, telegram_chat_ids: e.target.value })}
            dir="ltr"
            className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-900 outline-none transition-colors focus:border-gold-400"
            placeholder="123456789,987654321..."
          />
          <p className="mt-1.5 text-xs text-navy-400">{t('telegram.chatIdsHelp')}</p>
        </div>

        {/* Feature 4: Enable/Disable toggle */}
        <label className="flex cursor-pointer items-center gap-3">
          <button
            type="button"
            onClick={() => setSettings({ ...settings, telegram_enabled: !settings.telegram_enabled })}
            className={`relative h-6 w-11 rounded-full transition-colors ${settings.telegram_enabled ? 'bg-emerald-500' : 'bg-navy-200'}`}
          >
            <span
              className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
              style={{ transform: settings.telegram_enabled ? 'translateX(20px)' : 'translateX(0)' }}
            />
          </button>
          <span className="text-sm font-medium text-navy-700">{t('telegram.enableNotifications')}</span>
        </label>

        {/* Feature 5: Save Settings button */}
        <div className="flex flex-wrap items-center gap-3 border-t border-navy-50 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-5 py-2.5 font-semibold text-navy-900 shadow-md transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {saving ? t('telegram.saving') : t('telegram.saveSettings')}
          </button>

          {/* Feature 6: Test Connection button */}
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testingConnection || !settings.telegram_bot_token}
            className="flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-5 py-2.5 font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-50"
          >
            {testingConnection ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}
            {testingConnection ? t('telegram.checking') : t('telegram.testConnection')}
          </button>

          {/* Feature 7: Test Alert button */}
          <button
            type="button"
            onClick={handleTestAlert}
            disabled={testingAlert || !settings.telegram_bot_token || !settings.telegram_chat_ids.trim()}
            className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-5 py-2.5 font-semibold text-sky-700 transition-colors hover:bg-sky-100 disabled:opacity-50"
          >
            {testingAlert ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {testingAlert ? t('telegram.testing') : t('telegram.testAlert')}
          </button>

          {/* Feature: Saved confirmation */}
          {saved && (
            <span className="flex items-center gap-1 text-sm font-medium text-emerald-600">
              <Check className="h-4 w-4" />
              {t('telegram.savedSuccess')}
            </span>
          )}
        </div>

        {/* Feature 9: Test connection result */}
        {connectionResult && (
          <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            connectionResult.success
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}>
            {connectionResult.success ? <Check className="mt-0.5 h-4 w-4 flex-shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />}
            <span>{connectionResult.message}</span>
          </div>
        )}

        {/* Feature 9: Test alert result */}
        {alertResult && (
          <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            alertResult.success
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}>
            {alertResult.success ? <Check className="mt-0.5 h-4 w-4 flex-shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />}
            <span>{alertResult.message}</span>
          </div>
        )}
      </form>

      {/* Info section */}
      <div className="rounded-xl border border-gold-200 bg-gold-50 p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-800">
          <ShieldCheck className="h-4 w-4 text-gold-600" />
          {t('telegram.securityTitle')}
        </h3>
        <ul className="space-y-1.5 text-xs text-navy-600">
          <li>• {t('telegram.securityPoint1')}</li>
          <li>• {t('telegram.securityPoint2')}</li>
          <li>• {t('telegram.securityPoint3')}</li>
          <li>• {t('telegram.securityPoint4')}</li>
        </ul>
      </div>
    </div>
  );
}

function AppointmentsTab({
  appointments, loading, countries, cities, categories, lang, onUpdate, setError, userId,
}: {
  appointments: ManualAppointment[];
  loading: boolean;
  countries: Country[];
  cities: City[];
  categories: VisaCategory[];
  lang: 'fr' | 'ar';
  onUpdate: () => void;
  setError: (s: string) => void;
  userId: string | undefined;
}) {
  const { t } = useI18n();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    country_id: '',
    city_id: '',
    category_id: '',
    appointment_date: '',
    appointment_time: '',
    center_name: '',
    status: 'available' as ManualAppointmentStatus,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const filteredCities = form.country_id
    ? cities.filter((c) => c.country_id === form.country_id)
    : cities;

  const scopedCategories = useMemo(
    () => form.country_id ? categories.filter((c) => c.country_id === form.country_id) : categories,
    [categories, form.country_id],
  );

  const resetForm = () => {
    setForm({
      country_id: '', city_id: '', category_id: '',
      appointment_date: '', appointment_time: '',
      center_name: '', status: 'available', notes: '',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.country_id || !form.city_id || !form.category_id || !form.appointment_date || !form.center_name) return;
    setSaving(true);
    setError('');

    const payload = {
      country_id: form.country_id,
      city_id: form.city_id,
      category_id: form.category_id,
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time || null,
      center_name: form.center_name,
      status: form.status,
      notes: form.notes || null,
      updated_at: new Date().toISOString(),
    };

    let result;
    if (editingId) {
      result = await supabase.from('manual_appointments').update(payload).eq('id', editingId);
    } else {
      result = await supabase.from('manual_appointments').insert({
        ...payload,
        created_by: userId || null,
      });
    }

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    resetForm();
    setSaving(false);
    onUpdate();
  };

  const handleEdit = (apt: ManualAppointment) => {
    setEditingId(apt.id);
    setForm({
      country_id: apt.country_id,
      city_id: apt.city_id,
      category_id: apt.category_id,
      appointment_date: apt.appointment_date,
      appointment_time: apt.appointment_time || '',
      center_name: apt.center_name,
      status: apt.status,
      notes: apt.notes || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('admin.confirmDeleteAppointment'))) return;
    await supabase.from('manual_appointments').delete().eq('id', id);
    onUpdate();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Add/Edit button */}
      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 rounded-xl bg-navy-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-800"
        >
          <Plus className="h-4 w-4" />
          {t('admin.addAppointment')}
        </button>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-xl bg-navy-50 p-4">
          <p className="mb-3 text-sm font-medium text-navy-700">
            {editingId ? t('admin.editAppointment') : t('admin.addAppointment')}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <select
              value={form.country_id}
              onChange={(e) => setForm({ ...form, country_id: e.target.value, city_id: '', category_id: '' })}
              required
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            >
              <option value="">{t('settings.selectCountry')}</option>
              {countries.map((c) => (
                <option key={c.id} value={c.id}>{c.flag_emoji} {c.name}</option>
              ))}
            </select>
            <select
              value={form.city_id}
              onChange={(e) => setForm({ ...form, city_id: e.target.value })}
              required
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            >
              <option value="">{t('settings.selectCity')}</option>
              {filteredCities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              required
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            >
              <option value="">{t('settings.selectCategory')}</option>
              {parentCategories(scopedCategories).map((parent) => {
                const children = childCategories(scopedCategories, parent.id);
                if (children.length === 0) {
                  return (
                    <option key={parent.id} value={parent.id}>{categoryLabel(parent, lang)}</option>
                  );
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
            <input
              type="date"
              value={form.appointment_date}
              onChange={(e) => setForm({ ...form, appointment_date: e.target.value })}
              required
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            />
            <input
              type="time"
              value={form.appointment_time}
              onChange={(e) => setForm({ ...form, appointment_time: e.target.value })}
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            />
            <input
              type="text"
              value={form.center_name}
              onChange={(e) => setForm({ ...form, center_name: e.target.value })}
              placeholder={t('admin.appointmentCenter')}
              required
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ManualAppointmentStatus })}
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            >
              <option value="available">{t('status.available')}</option>
              <option value="pending">{t('status.pending')}</option>
              <option value="unavailable">{t('status.unavailable')}</option>
            </select>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={t('admin.appointmentNotes')}
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-gold-400"
            />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-gold-400 to-gold-600 px-4 py-2 text-sm font-semibold text-navy-900 shadow-md transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {t('admin.save')}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-100"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {/* Appointments list */}
      {appointments.length === 0 ? (
        <EmptyState text={t('admin.noAppointments')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-navy-100 text-left text-xs uppercase tracking-wide text-navy-400">
                <th className="pb-3 pr-4 font-medium">{t('calendar.date')}</th>
                <th className="pb-3 pr-4 font-medium">{t('calendar.time')}</th>
                <th className="pb-3 pr-4 font-medium">{t('calendar.center')}</th>
                <th className="pb-3 pr-4 font-medium">{t('calendar.category')}</th>
                <th className="pb-3 pr-4 font-medium">{t('calendar.status')}</th>
                <th className="pb-3 font-medium">{t('common.edit')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-50">
              {appointments.map((apt) => {
                const country = countries.find((c) => c.id === apt.country_id);
                const city = cities.find((c) => c.id === apt.city_id);
                const category = categories.find((c) => c.id === apt.category_id);
                return (
                  <tr key={apt.id} className="hover:bg-navy-50/50">
                    <td className="py-3 pr-4 font-medium text-navy-900">
                      {new Date(apt.appointment_date + 'T00:00:00').toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')}
                    </td>
                    <td className="py-3 pr-4 text-navy-600">
                      {apt.appointment_time ? apt.appointment_time.slice(0, 5) : '—'}
                    </td>
                    <td className="py-3 pr-4 text-navy-600">
                      <div className="font-medium">{apt.center_name}</div>
                      <div className="text-xs text-navy-400">{country?.flag_emoji} {country?.name} — {city?.name}</div>
                    </td>
                    <td className="py-3 pr-4 text-navy-600">
                      {category ? categoryFullName(category, categories, lang) : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={apt.status} size="sm" />
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEdit(apt)}
                          className="rounded-lg p-2 text-navy-500 transition-colors hover:bg-navy-50 hover:text-navy-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(apt.id)}
                          className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
