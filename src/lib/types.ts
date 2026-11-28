export type Language = 'fr' | 'ar';

export interface Country {
  id: string;
  name: string;
  code: string;
  flag_emoji: string;
  is_active: boolean;
}

export interface City {
  id: string;
  country_id: string;
  name: string;
  is_active: boolean;
}

export interface VisaCategory {
  id: string;
  name: string;
  name_ar: string;
  name_fr: string;
  description: string;
  is_active: boolean;
  country_id: string | null;
  parent_id: string | null;
  sort_order: number;
}

export type AppointmentStatusType =
  | 'available' | 'not_available' | 'checking'
  | 'unavailable' | 'blocked_captcha' | 'blocked_mfa'
  | 'login_required' | 'blocked_access' | 'login_failed' | 'error';

export type ManualAppointmentStatus = 'available' | 'unavailable' | 'pending';

export interface ManualAppointment {
  id: string;
  country_id: string;
  city_id: string;
  category_id: string;
  appointment_date: string;
  appointment_time: string | null;
  center_name: string;
  status: ManualAppointmentStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  country?: Country;
  city?: City;
  category?: VisaCategory;
}

export interface AppointmentStatus {
  id: string;
  country_id: string;
  city_id: string;
  category_id: string;
  status: AppointmentStatusType;
  last_checked_at: string | null;
  next_check_at: string | null;
  notes: string;
  updated_at: string;
  country?: Country;
  city?: City;
  category?: VisaCategory;
}

export interface StatusHistoryEntry {
  id: string;
  appointment_status_id: string;
  status: AppointmentStatusType;
  checked_at: string;
  screenshot_url: string | null;
  notes: string | null;
}

export interface Profile {
  id: string;
  full_name: string;
  phone: string;
  telegram_chat_id: string;
  telegram_notifications_enabled: boolean;
  preferred_language: Language;
  is_admin: boolean;
}

export interface UserSubscription {
  id: string;
  user_id: string;
  country_id: string;
  city_id: string;
  category_id: string;
  is_active: boolean;
  notify_telegram: boolean;
  notify_sms: boolean;
  notify_email: boolean;
  notify_push: boolean;
  created_at: string;
  updated_at: string;
}

export interface AlertHistoryEntry {
  id: string;
  user_id: string;
  subscription_id: string | null;
  appointment_status_id: string | null;
  status: string;
  channels: string[];
  sent_at: string;
  success: boolean;
}

export interface NotificationSettings {
  id: string;
  telegram_bot_token: string;
  sms_provider: string;
  email_from: string;
  push_enabled: boolean;
}

// ============================================================
// Monitoring automation types
// ============================================================

export interface ClientAccount {
  id: string;
  label: string;
  email_masked: string;
  country_id: string | null;
  city_id: string | null;
  category_id: string | null;
  is_active: boolean;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type MonitoringJobStatus = 'idle' | 'running' | 'paused' | 'error' | 'stopped';

export interface MonitoringJob {
  id: string;
  client_account_id: string;
  status: MonitoringJobStatus;
  check_interval_seconds: number;
  last_run_at: string | null;
  next_run_at: string | null;
  last_error: string;
  appointment_found: boolean;
  appointment_details: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  account?: ClientAccount;
}

export type MonitoringRunStatus =
  | 'started' | 'success' | 'no_slot' | 'error'
  | 'blocked_captcha' | 'blocked_mfa' | 'login_failed'
  | 'login_required' | 'blocked_access';

export interface MonitoringRun {
  id: string;
  job_id: string;
  status: MonitoringRunStatus;
  appointment_available: boolean;
  appointment_details: Record<string, unknown>;
  error_message: string;
  screenshot_url: string | null;
  duration_ms: number | null;
  started_at: string;
  completed_at: string | null;
}

export type BookingApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'booked';

export interface BookingApproval {
  id: string;
  client_account_id: string;
  monitoring_run_id: string | null;
  appointment_details: Record<string, unknown>;
  status: BookingApprovalStatus;
  admin_notes: string;
  approved_by: string | null;
  approved_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  account?: ClientAccount;
}
