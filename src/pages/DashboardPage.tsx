import { useState, useMemo } from 'react';
import { Calendar, Clock, History, X, Image as ImageIcon, Filter, MapPin } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { useAppointmentStatuses, useStatusHistory, useVisaData, useManualAppointments } from '@/lib/data-hooks';
import { categoryLabel, categoryFullName } from '@/lib/category-utils';
import StatusBadge from '@/components/StatusBadge';
import AppointmentCalendar from '@/components/AppointmentCalendar';
import BotControlPanel from '@/components/BotControlPanel';
import type { AppointmentStatus, VisaCategory } from '@/lib/types';

export default function DashboardPage() {
  const { t, lang } = useI18n();
  const { countries, cities, categories } = useVisaData();
  const { statuses, loading } = useAppointmentStatuses();
  const { appointments, loading: aptLoading } = useManualAppointments();

  const [filterCountry, setFilterCountry] = useState<string>('all');
  const [filterCity, setFilterCity] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<AppointmentStatus | null>(null);

  const filteredCities = useMemo(() => {
    if (filterCountry === 'all') return cities;
    return cities.filter((c) => c.country_id === filterCountry);
  }, [cities, filterCountry]);

  const filteredStatuses = useMemo(() => {
    return statuses.filter((s) => {
      if (filterCountry !== 'all' && s.country_id !== filterCountry) return false;
      if (filterCity !== 'all' && s.city_id !== filterCity) return false;
      if (filterCategory !== 'all' && s.category_id !== filterCategory) return false;
      return true;
    });
  }, [statuses, filterCountry, filterCity, filterCategory]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (filterCountry !== 'all' && a.country_id !== filterCountry) return false;
      if (filterCity !== 'all' && a.city_id !== filterCity) return false;
      if (filterCategory !== 'all' && a.category_id !== filterCategory) return false;
      return true;
    });
  }, [appointments, filterCountry, filterCity, filterCategory]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—';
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
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900">{t('dashboard.title')}</h1>
          <p className="mt-2 text-navy-600">{t('dashboard.subtitle')}</p>
        </div>

        {/* Bot Control Panel */}
        <BotControlPanel />

        {/* Filters */}
        <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
          <div className="flex items-center gap-2 text-sm font-medium text-navy-700">
            <Filter className="h-4 w-4 text-gold-500" />
            {t('common.search')}:
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <FilterSelect
              value={filterCountry}
              onChange={(v) => { setFilterCountry(v); setFilterCity('all'); setFilterCategory('all'); }}
              allLabel={t('dashboard.allCountries')}
              options={countries.map((c) => ({ value: c.id, label: `${c.flag_emoji} ${c.name}` }))}
            />
            <FilterSelect
              value={filterCity}
              onChange={setFilterCity}
              allLabel={t('dashboard.allCities')}
              options={filteredCities.map((c) => ({ value: c.id, label: c.name }))}
            />
            <CategoryFilterSelect
              value={filterCategory}
              onChange={setFilterCategory}
              allLabel={t('dashboard.allCategories')}
              categories={categories}
              countryId={filterCountry === 'all' ? null : filterCountry}
              lang={lang}
            />
          </div>
        </div>

        {/* Monthly calendar */}
        {aptLoading ? (
          <div className="mb-8 flex h-64 items-center justify-center rounded-2xl border border-navy-100 bg-white">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-navy-200 border-t-gold-500" />
          </div>
        ) : (
          <div className="mb-8">
            <AppointmentCalendar
              appointments={filteredAppointments}
              categories={categories}
              lang={lang}
            />
          </div>
        )}

        {/* Status grid */}
        <div className="mb-4 flex items-center gap-2">
          <h2 className="text-lg font-bold text-navy-900">{t('dashboard.status')}</h2>
          <span className="text-sm text-navy-400">({filteredStatuses.length})</span>
        </div>
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-navy-200 border-t-gold-500" />
          </div>
        ) : filteredStatuses.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-navy-100 bg-white">
            <p className="text-navy-400">{t('dashboard.noData')}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredStatuses.map((status) => (
              <StatusCard
                key={status.id}
                status={status}
                categories={categories}
                lang={lang}
                onHistory={() => setSelectedStatus(status)}
                formatDate={formatDate}
              />
            ))}
          </div>
        )}
      </div>

      {/* History modal */}
      {selectedStatus && (
        <HistoryModal
          status={selectedStatus}
          categories={categories}
          onClose={() => setSelectedStatus(null)}
          formatDate={formatDate}
        />
      )}
    </div>
  );
}

function FilterSelect({
  value, onChange, allLabel, options,
}: {
  value: string;
  onChange: (v: string) => void;
  allLabel: string;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm text-navy-900 outline-none transition-colors focus:border-gold-400"
    >
      <option value="all">{allLabel}</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  );
}

function CategoryFilterSelect({
  value, onChange, allLabel, categories, countryId, lang,
}: {
  value: string;
  onChange: (v: string) => void;
  allLabel: string;
  categories: VisaCategory[];
  countryId: string | null;
  lang: 'fr' | 'ar';
}) {
  const scoped = useMemo(() => {
    const list = countryId
      ? categories.filter((c) => c.country_id === countryId)
      : categories;
    return list;
  }, [categories, countryId]);

  const parents = scoped.filter((c) => !c.parent_id);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm text-navy-900 outline-none transition-colors focus:border-gold-400"
    >
      <option value="all">{allLabel}</option>
      {parents.map((parent) => {
        const children = scoped.filter((c) => c.parent_id === parent.id);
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
  );
}

function StatusCard({
  status, categories, lang, onHistory, formatDate,
}: {
  status: AppointmentStatus;
  categories: VisaCategory[];
  lang: 'fr' | 'ar';
  onHistory: () => void;
  formatDate: (d: string | null) => string;
}) {
  const { t } = useI18n();
  const countryName = status.country?.name || '';
  const cityName = status.city?.name || '';
  const category = categories.find((c) => c.id === status.category_id);
  const catName = category ? categoryFullName(category, categories, lang) : '';

  return (
    <div className="group rounded-2xl border border-navy-100 bg-white p-5 shadow-sm transition-all hover:border-gold-300 hover:shadow-md">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{status.country?.flag_emoji}</span>
          <div>
            <h3 className="font-semibold text-navy-900">{countryName} — {cityName}</h3>
            <p className="text-sm text-navy-500">{catName}</p>
          </div>
        </div>
      </div>

      <div className="mb-4">
        <StatusBadge status={status.status} size="lg" />
      </div>

      <div className="space-y-2 border-t border-navy-50 pt-3 text-sm">
        <div className="flex items-center gap-2 text-navy-600">
          <Clock className="h-4 w-4 text-navy-400" />
          <span className="text-navy-400">{t('dashboard.lastChecked')}:</span>
          <span className="font-medium text-navy-700">{formatDate(status.last_checked_at)}</span>
        </div>
        <div className="flex items-center gap-2 text-navy-600">
          <Calendar className="h-4 w-4 text-navy-400" />
          <span className="text-navy-400">{t('dashboard.nextCheck')}:</span>
          <span className="font-medium text-navy-700">{formatDate(status.next_check_at)}</span>
        </div>
        {status.notes && (
          <div className="mt-2 rounded-lg bg-navy-50/70 px-3 py-2 text-xs text-navy-500">
            {status.notes}
          </div>
        )}
      </div>

      <button
        onClick={onHistory}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-navy-50 py-2 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-100 hover:text-navy-900"
      >
        <History className="h-4 w-4" />
        {t('dashboard.history')}
      </button>
    </div>
  );
}

function HistoryModal({
  status, categories, onClose, formatDate,
}: {
  status: AppointmentStatus;
  categories: VisaCategory[];
  onClose: () => void;
  formatDate: (d: string | null) => string;
}) {
  const { t, lang } = useI18n();
  const { history, loading } = useStatusHistory(status.id);
  const category = categories.find((c) => c.id === status.category_id);
  const catName = category ? categoryFullName(category, categories, lang) : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-navy-700/50 bg-navy-900 p-6 shadow-2xl scrollbar-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <MapPin className="h-6 w-6 text-gold-400" />
            <div>
              <h2 className="text-xl font-bold text-white">
                {status.country?.flag_emoji} {status.country?.name} — {status.city?.name}
              </h2>
              <p className="text-sm text-navy-300">{catName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-navy-300 transition-colors hover:bg-navy-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex items-center gap-3">
          <StatusBadge status={status.status} size="lg" />
          <span className="text-sm text-navy-400">
            {t('dashboard.lastChecked')}: {formatDate(status.last_checked_at)}
          </span>
        </div>

        {status.notes && (
          <div className="mb-4 rounded-lg bg-navy-800/50 p-3 text-sm text-navy-200">
            {status.notes}
          </div>
        )}

        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gold-400">
          {t('dashboard.history')}
        </h3>

        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-600 border-t-gold-400" />
          </div>
        ) : history.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-sm text-navy-400">
            {t('dashboard.noData')}
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-3 rounded-lg border border-navy-700/40 bg-navy-800/40 p-3"
              >
                <StatusBadge status={entry.status} size="sm" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-navy-100">{formatDate(entry.checked_at)}</p>
                  {entry.notes && <p className="mt-1 text-xs text-navy-300">{entry.notes}</p>}
                  {entry.screenshot_url && (
                    <a
                      href={entry.screenshot_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-gold-400 hover:text-gold-300"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      {t('dashboard.screenshot')}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
