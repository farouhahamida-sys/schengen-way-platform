import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, Tag, CalendarDays, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import type { ManualAppointment, VisaCategory } from '@/lib/types';
import { categoryFullName } from '@/lib/category-utils';

const MONTH_KEYS = [
  'calendar.months.january', 'calendar.months.february', 'calendar.months.march',
  'calendar.months.april', 'calendar.months.may', 'calendar.months.june',
  'calendar.months.july', 'calendar.months.august', 'calendar.months.september',
  'calendar.months.october', 'calendar.months.november', 'calendar.months.december',
] as const;

const DAY_KEYS = [
  'calendar.days.mon', 'calendar.days.tue', 'calendar.days.wed',
  'calendar.days.thu', 'calendar.days.fri', 'calendar.days.sat', 'calendar.days.sun',
] as const;

function statusColor(status: ManualAppointment['status']): string {
  if (status === 'available') return 'bg-emerald-500';
  if (status === 'unavailable') return 'bg-red-400';
  return 'bg-gold-400';
}

function statusBg(status: ManualAppointment['status']): string {
  if (status === 'available') return 'bg-emerald-50 border-emerald-200';
  if (status === 'unavailable') return 'bg-red-50 border-red-200';
  return 'bg-gold-50 border-gold-200';
}

function statusText(status: ManualAppointment['status']): string {
  if (status === 'available') return 'text-emerald-700';
  if (status === 'unavailable') return 'text-red-600';
  return 'text-gold-700';
}

function statusLabel(status: ManualAppointment['status'], t: (k: never) => string): string {
  if (status === 'available') return t('status.available' as never);
  if (status === 'unavailable') return t('status.unavailable' as never);
  return t('status.pending' as never);
}

interface AppointmentCalendarProps {
  appointments: ManualAppointment[];
  categories: VisaCategory[];
  lang: 'fr' | 'ar';
}

export default function AppointmentCalendar({ appointments, categories, lang }: AppointmentCalendarProps) {
  const { t } = useI18n();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const appointmentsByDate = useMemo(() => {
    const map: Record<string, ManualAppointment[]> = {};
    for (const apt of appointments) {
      const dateKey = apt.appointment_date;
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(apt);
    }
    return map;
  }, [appointments]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();

    const days: (Date | null)[] = [];
    for (let i = 0; i < startWeekday; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(new Date(year, month, d));
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }, [year, month]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const goPrevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const goNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToday = () => { setCurrentDate(new Date()); setSelectedDate(null); };

  const formatDateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const selectedAppointments = selectedDate ? appointmentsByDate[selectedDate] || [] : [];

  const formatLongDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
  };

  const formatTime = (timeStr: string | null) => {
    if (!timeStr) return '—';
    return timeStr.slice(0, 5);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      {/* Calendar grid */}
      <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
        {/* Calendar header */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy-900 capitalize">
            {t(MONTH_KEYS[month])} {year}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={goToday}
              className="rounded-lg bg-navy-50 px-3 py-1.5 text-xs font-medium text-navy-700 transition-colors hover:bg-navy-100"
            >
              {t('calendar.today')}
            </button>
            <button
              onClick={goPrevMonth}
              className="rounded-lg p-2 text-navy-600 transition-colors hover:bg-navy-50"
              aria-label={t('calendar.prevMonth')}
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button
              onClick={goNextMonth}
              className="rounded-lg p-2 text-navy-600 transition-colors hover:bg-navy-50"
              aria-label={t('calendar.nextMonth')}
            >
              <ChevronRight className="h-5 w-5 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Day headers */}
        <div className="mb-2 grid grid-cols-7 gap-1">
          {DAY_KEYS.map((dayKey) => (
            <div key={dayKey} className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-navy-400">
              {t(dayKey)}
            </div>
          ))}
        </div>

        {/* Calendar days */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day, idx) => {
            if (!day) return <div key={idx} className="min-h-[72px] rounded-lg bg-navy-50/30" />;
            const dateKey = formatDateKey(day);
            const dayAppointments = appointmentsByDate[dateKey] || [];
            const isToday = dateKey === todayStr;
            const isSelected = dateKey === selectedDate;
            const hasAvailable = dayAppointments.some(a => a.status === 'available');
            const hasPending = dayAppointments.some(a => a.status === 'pending');

            return (
              <button
                key={idx}
                onClick={() => setSelectedDate(dateKey)}
                className={`min-h-[72px] rounded-lg border p-1.5 text-left transition-all hover:shadow-md ${
                  isSelected
                    ? 'border-gold-400 bg-gold-50 shadow-sm'
                    : isToday
                    ? 'border-navy-300 bg-navy-50/50'
                    : 'border-navy-100 bg-white hover:border-navy-200'
                }`}
              >
                <div className={`mb-1 flex items-center justify-between ${isToday ? 'text-navy-900 font-bold' : 'text-navy-600'}`}>
                  <span className={`text-sm ${isToday ? 'flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-white' : ''}`}>
                    {day.getDate()}
                  </span>
                  {dayAppointments.length > 0 && (
                    <span className="text-[10px] font-semibold text-navy-400">{dayAppointments.length}</span>
                  )}
                </div>
                {dayAppointments.length > 0 && (
                  <div className="space-y-0.5">
                    {dayAppointments.slice(0, 3).map((apt) => (
                      <div key={apt.id} className={`flex items-center gap-1 rounded px-1 py-0.5 text-[10px] ${statusBg(apt.status)}`}>
                        <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${statusColor(apt.status)}`} />
                        <span className={`truncate ${statusText(apt.status)}`}>
                          {apt.appointment_time ? apt.appointment_time.slice(0, 5) : apt.center_name.slice(0, 8)}
                        </span>
                      </div>
                    ))}
                    {dayAppointments.length > 3 && (
                      <div className="px-1 text-[10px] text-navy-400">+{dayAppointments.length - 3}</div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex items-center gap-4 border-t border-navy-50 pt-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="text-xs text-navy-600">{t('status.available')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-gold-400" />
            <span className="text-xs text-navy-600">{t('status.pending')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="text-xs text-navy-600">{t('status.unavailable')}</span>
          </div>
        </div>
      </div>

      {/* Appointment details panel */}
      <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
        {selectedDate ? (
          <>
            <div className="mb-4 flex items-start justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-gold-500" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-navy-900 capitalize">
                  {t('calendar.appointmentsOn')}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDate(null)}
                className="rounded-lg p-1.5 text-navy-400 transition-colors hover:bg-navy-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-lg font-semibold capitalize text-navy-700">
              {formatLongDate(selectedDate)}
            </p>

            {selectedAppointments.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-navy-400">
                {t('calendar.noAppointments')}
              </div>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto scrollbar-thin">
                {selectedAppointments.map((apt) => {
                  const category = categories.find(c => c.id === apt.category_id);
                  return (
                    <div
                      key={apt.id}
                      className={`rounded-xl border p-4 ${statusBg(apt.status)}`}
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusText(apt.status)}`}>
                          <span className={`h-2 w-2 rounded-full ${statusColor(apt.status)}`} />
                          {statusLabel(apt.status, t)}
                        </span>
                        <span className="text-xs text-navy-400">
                          {apt.country?.flag_emoji} {apt.country?.name}
                        </span>
                      </div>

                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-navy-700">
                          <Clock className="h-4 w-4 text-navy-400" />
                          <span className="font-medium">{formatTime(apt.appointment_time)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-navy-700">
                          <MapPin className="h-4 w-4 text-navy-400" />
                          <span className="font-medium">{apt.center_name}</span>
                          <span className="text-navy-400">— {apt.city?.name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-navy-700">
                          <Tag className="h-4 w-4 text-navy-400" />
                          <span className="font-medium">
                            {category ? categoryFullName(category, categories, lang) : '—'}
                          </span>
                        </div>
                        {apt.notes && (
                          <div className="rounded-lg bg-white/60 p-2 text-xs text-navy-600">
                            {apt.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <CalendarDays className="mb-3 h-12 w-12 text-navy-200" />
            <p className="text-sm font-medium text-navy-400">
              {t('calendar.noAppointments')}
            </p>
            <p className="mt-1 text-xs text-navy-300">
              {t('calendar.today')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
