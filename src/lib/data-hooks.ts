import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type {
  Country, City, VisaCategory, AppointmentStatus,
  StatusHistoryEntry, UserSubscription, AlertHistoryEntry, Profile,
  ClientAccount, MonitoringJob, MonitoringRun, BookingApproval,
  ManualAppointment,
} from './types';

// ============================================================
// Monitoring automation hooks
// ============================================================

export function useClientAccounts() {
  const [accounts, setAccounts] = useState<ClientAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    const { data, error } = await supabase.rpc('list_client_accounts');
    if (error) {
      console.error('Error fetching client accounts:', error);
    } else {
      setAccounts(data as ClientAccount[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { accounts, loading, refetch };
}

export function useMonitoringJobs() {
  const [jobs, setJobs] = useState<MonitoringJob[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    const { data, error } = await supabase
      .from('monitoring_jobs')
      .select(`
        *,
        account:client_accounts(
          id, label, email_masked, country_id, city_id, category_id, is_active, notes
        )
      `)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching monitoring jobs:', error);
    } else {
      setJobs(data as unknown as MonitoringJob[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { jobs, loading, refetch };
}

export function useMonitoringRuns(jobId: string | null, limit = 20) {
  const [runs, setRuns] = useState<MonitoringRun[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!jobId) {
      setRuns([]);
      return;
    }
    setLoading(true);
    supabase
      .from('monitoring_runs')
      .select('*')
      .eq('job_id', jobId)
      .order('started_at', { ascending: false })
      .limit(limit)
      .then(({ data, error }) => {
        if (error) {
          console.error('Error fetching runs:', error);
        } else {
          setRuns(data as MonitoringRun[]);
        }
        setLoading(false);
      });
  }, [jobId, limit]);

  return { runs, loading };
}

export function useBookingApprovals() {
  const [approvals, setApprovals] = useState<BookingApproval[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    const { data, error } = await supabase
      .from('booking_approvals')
      .select(`
        *,
        account:client_accounts(
          id, label, email_masked, country_id, city_id, category_id, is_active, notes
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching booking approvals:', error);
    } else {
      setApprovals(data as unknown as BookingApproval[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { approvals, loading, refetch };
}

async function callOrchestrator(endpoint: string, body?: Record<string, unknown>) {
  const { data: session } = await supabase.auth.getSession();
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-orchestrator/${endpoint}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Orchestrator request failed');
  return result;
}

export function useMonitoringActions() {
  return {
    createAccount: (params: {
      label: string; email: string; password: string;
      country_id: string; city_id: string; category_id: string; notes?: string;
    }) => callOrchestrator('create-account', params),

    updateCredentials: (account_id: string, email?: string, password?: string) =>
      callOrchestrator('update-credentials', { account_id, email, password }),

    deleteAccount: (accountId: string) =>
      callOrchestrator(`account/${accountId}`),

    startMonitoring: (client_account_id: string, check_interval_seconds?: number) =>
      callOrchestrator('start', { client_account_id, check_interval_seconds }),

    stopMonitoring: (job_id: string) =>
      callOrchestrator('stop', { job_id }),

    runCheck: (job_id: string) =>
      callOrchestrator('run-check', { job_id }),

    approveBooking: (approval_id: string, admin_user_id: string, notes?: string) =>
      callOrchestrator('approve-booking', { approval_id, admin_user_id, notes }),

    rejectBooking: (approval_id: string, notes?: string) =>
      callOrchestrator('reject-booking', { approval_id, notes }),
  };
}

export function useVisaData() {
  const [countries, setCountries] = useState<Country[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [categories, setCategories] = useState<VisaCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [countriesRes, citiesRes, categoriesRes] = await Promise.all([
        supabase.from('countries').select('*').eq('is_active', true).order('name'),
        supabase.from('cities').select('*').eq('is_active', true).order('name'),
        supabase.from('visa_categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      ]);

      if (countriesRes.data) setCountries(countriesRes.data as Country[]);
      if (citiesRes.data) setCities(citiesRes.data as City[]);
      if (categoriesRes.data) setCategories(categoriesRes.data as VisaCategory[]);
      setLoading(false);
    })();
  }, []);

  return { countries, cities, categories, loading };
}

export function useAppointmentStatuses() {
  const [statuses, setStatuses] = useState<AppointmentStatus[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStatuses = useCallback(async () => {
    const { data, error } = await supabase
      .from('appointment_statuses')
      .select(`
        *,
        country:countries(*),
        city:cities(*),
        category:visa_categories(*)
      `)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching statuses:', error);
      setLoading(false);
      return;
    }

    setStatuses(data as unknown as AppointmentStatus[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  return { statuses, loading, refetch: fetchStatuses };
}

export function useStatusHistory(appointmentStatusId: string | null) {
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!appointmentStatusId) {
      setHistory([]);
      return;
    }

    setLoading(true);
    supabase
      .from('status_history')
      .select('*')
      .eq('appointment_status_id', appointmentStatusId)
      .order('checked_at', { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (error) {
          console.error('Error fetching history:', error);
        } else {
          setHistory(data as StatusHistoryEntry[]);
        }
        setLoading(false);
      });
  }, [appointmentStatusId]);

  return { history, loading };
}

export function useUserSubscriptions(userId: string | undefined) {
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!userId) {
      setSubscriptions([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('user_subscriptions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching subscriptions:', error);
    } else {
      setSubscriptions(data as UserSubscription[]);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { subscriptions, loading, refetch };
}

export function useAlertHistory(userId: string | undefined) {
  const [alerts, setAlerts] = useState<AlertHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setAlerts([]);
      setLoading(false);
      return;
    }
    supabase
      .from('alert_history')
      .select('*')
      .eq('user_id', userId)
      .order('sent_at', { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) {
          console.error('Error fetching alerts:', error);
        } else {
          setAlerts(data as AlertHistoryEntry[]);
        }
        setLoading(false);
      });
  }, [userId]);

  return { alerts, loading };
}

export function useAllProfiles() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          console.error('Error fetching profiles:', error);
        } else {
          setProfiles(data as Profile[]);
        }
        setLoading(false);
      });
  }, []);

  return { profiles, loading };
}

// ============================================================
// Manual appointments hooks
// ============================================================

export function useManualAppointments() {
  const [appointments, setAppointments] = useState<ManualAppointment[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    const { data, error } = await supabase
      .from('manual_appointments')
      .select(`
        *,
        country:countries(*),
        city:cities(*),
        category:visa_categories(*)
      `)
      .order('appointment_date', { ascending: true });

    if (error) {
      console.error('Error fetching manual appointments:', error);
    } else {
      setAppointments(data as unknown as ManualAppointment[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { appointments, loading, refetch };
}
