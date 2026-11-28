import { useState, useEffect, useMemo, type FormEvent } from 'react';
import {
  User, Phone, Send, Globe, Plus, Trash2, Bell, Check, Loader2,
  AlertCircle, MessageCircle, Wifi, WifiOff, Eye, EyeOff, ShieldCheck,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { useAuth } from '@/lib/auth-context';
import { useVisaData, useUserSubscriptions } from '@/lib/data-hooks';
import { categoryLabel, categoryFullName, parentCategories, childCategories } from '@/lib/category-utils';
import { supabase } from '@/lib/supabase';
import type { Language } from '@/lib/types';

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const { profile, session, refreshProfile } = useAuth();
  const { countries, cities, categories } = useVisaData();
  const { subscriptions, loading: subsLoading, refetch: refetchSubs } = useUserSubscriptions(session?.user?.id);

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [telegramId, setTelegramId] = useState(profile?.telegram_chat_id || '');
  const [telegramEnabled, setTelegramEnabled] = useState(profile?.telegram_notifications_enabled || false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [error, setError] = useState('');

  // === Telegram bot configuration state ===
  const [botToken, setBotToken] = useState('');
  const [chatIds, setChatIds] = useState('');
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [settingsId, setSettingsId] = useState('');
  const [tgLoading, setTgLoading] = useState(true);
  const [tgSaving, setTgSaving] = useState(false);
  const [tgSaved, setTgSaved] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [showChatIdInfo, setShowChatIdInfo] = useState(false);

  // Test connection state
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<{ success: boolean; message: string } | null>(null);

  // Test alert state
  const [testingAlert, setTestingAlert] = useState(false);
  const [alertResult, setAlertResult] = useState<{ success: boolean; message: string } | null>(null);

  // Browser Run test state
  const [testingBrowserRun, setTestingBrowserRun] = useState(false);
  const [browserRunResult, setBrowserRunResult] = useState<{
    success: boolean;
    verdict: string;
    httpStatus: number | string;
    details: string[];
  } | null>(null);

  // Connection status banner
  const [connectionStatus, setConnectionStatus] = useState<{
    connected: boolean;
    bot_username?: string;
    bot_name?: string;
    chat_ids_count?: number;
    reason?: string;
  } | null>(null);
  const [checkingConnection, setCheckingConnection] = useState(false);

  // Load Telegram bot settings on mount
  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data, error: fetchError } = await supabase
        .from('notification_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (!mounted) return;

      if (fetchError) {
        console.error('Error fetching telegram settings:', fetchError);
        setTgLoading(false);
        return;
      }

      if (data) {
        setBotToken(data.telegram_bot_token || '');
        setChatIds(data.telegram_chat_ids || '');
        setAlertsEnabled(data.telegram_enabled || false);
        setSettingsId(data.id);
      }
      setTgLoading(false);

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
  }, [session]);

  // Helper for auth headers
  const getAuthHeaders = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${sessionData.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
    };
  };

  // Save Telegram bot settings
  const handleSaveTelegram = async (e: FormEvent) => {
    e.preventDefault();
    setTgSaving(true);
    setTgSaved(false);
    setError('');

    // Validate chat IDs format
    const chatIdsRaw = chatIds.trim();
    if (chatIdsRaw) {
      const ids = chatIdsRaw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
      const invalid = ids.filter((id) => !/^\d+$/.test(id));
      if (invalid.length > 0) {
        setError(t('telegram.invalidChatIds'));
        setTgSaving(false);
        return;
      }
    }

    if (!settingsId) {
      // Insert if no row exists
      const { error: insertError } = await supabase
        .from('notification_settings')
        .insert({
          telegram_bot_token: botToken,
          telegram_chat_ids: chatIds.trim(),
          telegram_enabled: alertsEnabled,
        });
      if (insertError) {
        setError(insertError.message);
      } else {
        setTgSaved(true);
        setTimeout(() => setTgSaved(false), 4000);
      }
    } else {
      // Update existing row
      const { error: updateError } = await supabase
        .from('notification_settings')
        .update({
          telegram_bot_token: botToken,
          telegram_chat_ids: chatIds.trim(),
          telegram_enabled: alertsEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq('id', settingsId);

      if (updateError) {
        setError(updateError.message);
      } else {
        setTgSaved(true);
        setTimeout(() => setTgSaved(false), 4000);
      }
    }
    setTgSaving(false);
  };

  // Test connection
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

  // Test alert — sends realistic visa appointment notification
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

  // Test Browser Run — fetch TLScontact login page via Cloudflare Browser Run
  const handleTestBrowserRun = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setTestingBrowserRun(true);
    setBrowserRunResult(null);
    setError('');
    console.log('[BrowserRun] Button clicked, starting test...');
    try {
      const headers = await getAuthHeaders();
      console.log('[BrowserRun] Auth headers ready, calling edge function...');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/monitoring-bot/test-browser-run`,
        { method: 'GET', headers, signal: controller.signal },
      );
      clearTimeout(timeoutId);
      console.log('[BrowserRun] Response received:', resp.status, resp.statusText);
      const text = await resp.text();
      console.log('[BrowserRun] Raw response length:', text.length);
      let result: Record<string, unknown>;
      try {
        result = JSON.parse(text);
      } catch {
        console.error('[BrowserRun] Response is not JSON:', text.substring(0, 200));
        setBrowserRunResult({
          success: false,
          verdict: 'Réponse non valide',
          httpStatus: resp.status,
          details: [`L'edge function a renvoyé une réponse non-JSON (HTTP ${resp.status}).`, text.substring(0, 150)],
        });
        setTestingBrowserRun(false);
        return;
      }

      if (result.error && result.secrets_configured) {
        setBrowserRunResult({
          success: false,
          verdict: 'Erreur API Cloudflare',
          httpStatus: 'n/a',
          details: [String(result.error)],
        });
      } else if (result.error && resp.status === 403) {
        setBrowserRunResult({
          success: false,
          verdict: 'Accès refusé — administrateur requis',
          httpStatus: resp.status,
          details: ['Seuls les administrateurs peuvent lancer ce test.'],
        });
      } else if (result.error && resp.status === 401) {
        setBrowserRunResult({
          success: false,
          verdict: 'Non authentifié',
          httpStatus: resp.status,
          details: ['Vous devez être connecté pour lancer ce test.'],
        });
      } else if (result.error) {
        const sec = result.secrets_configured as Record<string, boolean> | undefined;
        const detail = sec
          ? `Token API: ${sec.api_token ? 'configuré' : 'manquant'} | Account ID: ${sec.account_id ? 'configuré' : 'manquant'}`
          : String(result.error);
        setBrowserRunResult({
          success: false,
          verdict: 'Secrets Cloudflare manquants',
          httpStatus: resp.status,
          details: [detail, 'Ajoutez CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID dans les secrets Edge Functions de Supabase.'],
        });
      } else {
        const a = (result.analysis || {}) as Record<string, boolean>;
        const verdict = String(result.verdict || result.message || 'INCONCLUSIVE');
        const triggers = (result.block_triggers || []) as string[];
        const details: string[] = [
          `--- Indicateurs de blocage Cloudflare ---`,
          `cf-error-details: ${a.has_cf_error_details ? 'Oui' : 'Non'}`,
          `cf-error-code: ${a.has_cf_error_code ? 'Oui' : 'Non'}`,
          `"Sorry, you have been blocked": ${a.has_sorry_blocked ? 'Oui' : 'Non'}`,
          `"Attention Required": ${a.has_attention_required ? 'Oui' : 'Non'}`,
          `Ray ID détecté: ${a.has_ray_id ? 'Oui' : 'Non'}`,
          `Avis de sécurité: ${a.has_security_notice_text ? 'Oui' : 'Non'}`,
          `"Access denied" + TLScontact: ${a.has_access_denied_tls ? 'Oui' : 'Non'}`,
          triggers.length > 0 ? `>>> Déclencheurs: ${triggers.join(', ')}` : `>>> Aucun déclencheur de blocage`,
          `--- Autres signaux ---`,
          `Champ email: ${a.has_email_input ? 'Oui' : 'Non'}`,
          `Champ mot de passe: ${a.has_password_input ? 'Oui' : 'Non'}`,
          `CAPTCHA: ${a.has_captcha ? 'Oui' : 'Non'}`,
          `Challenge Cloudflare: ${a.has_cloudflare_challenge ? 'Oui' : 'Non'}`,
          `Marque TLScontact: ${a.has_tlscontact_brand ? 'Oui' : 'Non'}`,
          `Texte de connexion: ${a.has_login_text ? 'Oui' : 'Non'}`,
          `Structure HTML: ${a.has_html_structure ? 'Oui' : 'Non'}`,
          `Taille de la page: ${result.page_content_length || 0} caractères`,
        ];
        setBrowserRunResult({
          success: result.success || false,
          verdict,
          httpStatus: result.http_status || resp.status,
          details,
        });
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      console.error('[BrowserRun] Error:', err);
      setBrowserRunResult({
        success: false,
        verdict: isAbort ? 'Délai dépassé' : 'Échec du test',
        httpStatus: 'n/a',
        details: [
          isAbort
            ? 'L\'edge function n\'a pas répondu dans les 90 secondes. Le test Browser Run peut prendre du temps.'
            : 'Impossible de joindre l\'edge function. Vérifiez votre connexion et que vous êtes connecté.',
        ],
      });
    }
    setTestingBrowserRun(false);
  };

  // Refresh connection status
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

  // === Profile handlers ===
  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        full_name: fullName,
        phone,
        telegram_chat_id: telegramId,
        telegram_notifications_enabled: telegramEnabled,
        preferred_language: lang,
        updated_at: new Date().toISOString(),
      })
      .eq('id', session?.user?.id);

    if (updateError) {
      setError(updateError.message);
      setSavingProfile(false);
      return;
    }

    await refreshProfile();
    setProfileSaved(true);
    setSavingProfile(false);
    setTimeout(() => setProfileSaved(false), 3000);
  };

  const handleAddSubscription = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCountry || !newCity || !newCategory || !session?.user?.id) return;
    setAddingSub(true);
    setError('');

    const { error: insertError } = await supabase
      .from('user_subscriptions')
      .insert({
        user_id: session.user.id,
        country_id: newCountry,
        city_id: newCity,
        category_id: newCategory,
        is_active: true,
        notify_email: true,
        notify_push: true,
      });

    if (insertError) {
      setError(insertError.message);
      setAddingSub(false);
      return;
    }

    setNewCountry('');
    setNewCity('');
    setNewCategory('');
    await refetchSubs();
    setAddingSub(false);
  };

  const handleToggleSub = async (id: string, currentActive: boolean) => {
    await supabase
      .from('user_subscriptions')
      .update({ is_active: !currentActive, updated_at: new Date().toISOString() })
      .eq('id', id);
    refetchSubs();
  };

  const handleToggleChannel = async (id: string, channel: string, current: boolean) => {
    await supabase
      .from('user_subscriptions')
      .update({ [channel]: !current, updated_at: new Date().toISOString() })
      .eq('id', id);
    refetchSubs();
  };

  const handleDeleteSub = async (id: string) => {
    await supabase.from('user_subscriptions').delete().eq('id', id);
    refetchSubs();
  };

  // New subscription form
  const [newCountry, setNewCountry] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [addingSub, setAddingSub] = useState(false);

  const filteredCities = newCountry
    ? cities.filter((c) => c.country_id === newCountry)
    : cities;

  const scopedCategories = useMemo(
    () => newCountry ? categories.filter((c) => c.country_id === newCountry) : categories,
    [categories, newCountry],
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-navy-50 animate-fade-in">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900">{t('settings.title')}</h1>
          <p className="mt-2 text-navy-600">{t('settings.subtitle')}</p>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Profile section */}
        <div className="mb-6 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-navy-900">
            <User className="h-5 w-5 text-gold-500" />
            {t('settings.profile')}
          </h2>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-700">{t('settings.fullName')}</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-900 outline-none transition-colors focus:border-gold-400"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-700">{t('settings.phone')}</label>
                <div className="relative">
                  <Phone className="absolute top-1/2 h-5 w-5 -translate-y-1/2 text-navy-400 ltr:left-3 rtl:right-3" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-navy-200 py-2.5 text-navy-900 outline-none transition-colors focus:border-gold-400 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4"
                    placeholder="+216 ..."
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-700">{t('settings.language')}</label>
                <div className="flex gap-2">
                  <LangButton active={lang === 'fr'} onClick={() => setLang('fr')} icon={<Globe className="h-4 w-4" />} label="Français" />
                  <LangButton active={lang === 'ar'} onClick={() => setLang('ar' as Language)} icon={<Globe className="h-4 w-4" />} label="العربية" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-5 py-2.5 font-semibold text-navy-900 shadow-md transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60"
              >
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {t('settings.save')}
              </button>
              {profileSaved && (
                <span className="text-sm font-medium text-emerald-600">{t('settings.saved')}</span>
              )}
            </div>
          </form>
        </div>

        {/* ============================================================ */}
        {/* Full Telegram configuration section                         */}
        {/* ============================================================ */}
        <div className="mb-6 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          {/* Section header */}
          <div className="mb-4 flex items-center gap-3 border-b border-navy-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-sky-600 text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-navy-900">{t('telegram.title')}</h2>
              <p className="text-sm text-navy-500">{t('telegram.subtitle')}</p>
            </div>
          </div>

          {tgLoading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-navy-200 border-t-gold-500" />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Connection status banner */}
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

              <form onSubmit={handleSaveTelegram} className="space-y-5">
                {/* Bot Token input with show/hide */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-700">
                    {t('telegram.botToken')}
                  </label>
                  <div className="relative">
                    <input
                      type={showToken ? 'text' : 'password'}
                      value={botToken}
                      onChange={(e) => setBotToken(e.target.value)}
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

                {/* Chat IDs input (multiple, comma-separated) */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-700">
                    {t('telegram.chatIds')}
                  </label>
                  <input
                    type="text"
                    value={chatIds}
                    onChange={(e) => setChatIds(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-900 outline-none transition-colors focus:border-gold-400"
                    placeholder="123456789,987654321..."
                  />
                  <p className="mt-1.5 text-xs text-navy-400">{t('telegram.chatIdsHelp')}</p>
                  <button
                    type="button"
                    onClick={() => setShowChatIdInfo(!showChatIdInfo)}
                    className="mt-1 text-xs font-medium text-sky-600 hover:text-sky-700"
                  >
                    {showChatIdInfo ? '−' : '+'} Comment obtenir mon Chat ID?
                  </button>
                  {showChatIdInfo && (
                    <div className="mt-2 rounded-lg bg-sky-50 p-3 text-xs text-navy-600">
                      1. Ouvrez Telegram et recherchez <strong>@userinfobot</strong><br />
                      2. Envoyez /start au bot<br />
                      3. Le bot répondra avec votre Chat ID (un nombre)<br />
                      4. Copiez ce nombre et collez-le ci-dessus<br />
                      5. Pour plusieurs destinataires, séparez les IDs par des virgules
                    </div>
                  )}
                </div>

                {/* Enable/Disable toggle */}
                <label className="flex cursor-pointer items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAlertsEnabled(!alertsEnabled)}
                    className={`relative h-6 w-11 rounded-full transition-colors ${alertsEnabled ? 'bg-emerald-500' : 'bg-navy-200'}`}
                  >
                    <span
                      className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                      style={{ transform: alertsEnabled ? 'translateX(20px)' : 'translateX(0)' }}
                    />
                  </button>
                  <span className="text-sm font-medium text-navy-700">{t('telegram.enableNotifications')}</span>
                </label>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-3 border-t border-navy-50 pt-4">
                  {/* Save Settings */}
                  <button
                    type="submit"
                    disabled={tgSaving}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-5 py-2.5 font-semibold text-navy-900 shadow-md transition-all hover:from-gold-300 hover:to-gold-500 disabled:opacity-60"
                  >
                    {tgSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    {tgSaving ? t('telegram.saving') : t('telegram.saveSettings')}
                  </button>

                  {/* Test Connection */}
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingConnection || !botToken}
                    className="flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-5 py-2.5 font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-50"
                  >
                    {testingConnection ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}
                    {testingConnection ? t('telegram.checking') : t('telegram.testConnection')}
                  </button>

                  {/* Test Alert */}
                  <button
                    type="button"
                    onClick={handleTestAlert}
                    disabled={testingAlert || !botToken || !chatIds.trim()}
                    className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-5 py-2.5 font-semibold text-sky-700 transition-colors hover:bg-sky-100 disabled:opacity-50"
                  >
                    {testingAlert ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {testingAlert ? t('telegram.testing') : t('telegram.testAlert')}
                  </button>

                  {/* Test Browser Run */}
                  <button
                    type="button"
                    onClick={handleTestBrowserRun}
                    disabled={testingBrowserRun}
                    className="flex items-center gap-2 rounded-xl border border-gold-300 bg-gold-50 px-5 py-2.5 font-semibold text-gold-800 transition-colors hover:bg-gold-100 disabled:opacity-50"
                  >
                    {testingBrowserRun ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                    {testingBrowserRun ? 'Test en cours...' : 'Tester Browser Run'}
                  </button>

                  {/* Saved confirmation */}
                  {tgSaved && (
                    <span className="flex items-center gap-1 text-sm font-medium text-emerald-600">
                      <Check className="h-4 w-4" />
                      {t('telegram.savedSuccess')}
                    </span>
                  )}
                </div>

                {/* Test connection result */}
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

                {/* Test alert result */}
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

                {/* Browser Run loading indicator */}
                {testingBrowserRun && (
                  <div className="flex items-center gap-3 rounded-xl border border-gold-300 bg-gold-50 px-4 py-3 text-sm text-gold-800">
                    <Loader2 className="h-5 w-5 animate-spin flex-shrink-0" />
                    <div>
                      <div className="font-semibold">Test Browser Run en cours...</div>
                      <div className="text-xs text-gold-700">Chargement de la page TLScontact via un navigateur Cloudflare — peut prendre jusqu'à 60 secondes.</div>
                    </div>
                  </div>
                )}

                {/* Browser Run test result */}
                {browserRunResult && (() => {
                  const v = browserRunResult.verdict.toUpperCase();
                  const isAccessible = v.includes('PAGE ACCESSIBLE');
                  const isBlocked = v.includes('CLOUDFLARE BLOCKED');
                  const isCaptcha = v.includes('CAPTCHA');
                  const isInconclusive = v.includes('INCONCLUSIVE');
                  const colorClass = isAccessible
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : isBlocked
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : isCaptcha
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : isInconclusive
                    ? 'border-navy-200 bg-navy-50 text-navy-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800';
                  return (
                    <div className={`rounded-xl border px-4 py-3 text-sm ${colorClass}`}>
                      <div className="flex items-start gap-2">
                        {isAccessible
                          ? <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />
                          : isBlocked
                          ? <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                          : <Globe className="mt-0.5 h-4 w-4 flex-shrink-0" />}
                        <div className="flex-1">
                          <div className="font-semibold">{browserRunResult.verdict}</div>
                          <div className="mt-0.5 text-xs">HTTP {browserRunResult.httpStatus}</div>
                          <ul className="mt-1 space-y-0.5 text-xs">
                            {browserRunResult.details.map((d, i) => (
                              <li key={i}>• {d}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </form>

              {/* Security info */}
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
          )}
        </div>

        {/* Subscriptions section */}
        <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-navy-900">
            <Bell className="h-5 w-5 text-gold-500" />
            {t('settings.subscriptions')}
          </h2>

          {/* Add subscription form */}
          <form onSubmit={handleAddSubscription} className="mb-6 rounded-xl bg-navy-50 p-4">
            <p className="mb-3 text-sm font-medium text-navy-700">{t('settings.addSubscription')}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={newCountry}
                onChange={(e) => { setNewCountry(e.target.value); setNewCity(''); }}
                required
                className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400"
              >
                <option value="">{t('settings.selectCountry')}</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>{c.flag_emoji} {c.name}</option>
                ))}
              </select>
              <select
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                required
                className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400"
              >
                <option value="">{t('settings.selectCity')}</option>
                {filteredCities.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                required
                className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 outline-none focus:border-gold-400"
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
            </div>
            <button
              type="submit"
              disabled={addingSub}
              className="mt-3 flex items-center gap-2 rounded-lg bg-navy-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
            >
              {addingSub ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {t('common.add')}
            </button>
          </form>

          {/* Subscriptions list */}
          {subsLoading ? (
            <div className="flex h-24 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-200 border-t-gold-500" />
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="flex h-24 items-center justify-center rounded-xl bg-navy-50 text-sm text-navy-400">
              {t('settings.noSubscriptions')}
            </div>
          ) : (
            <div className="space-y-3">
              {subscriptions.map((sub) => {
                const country = countries.find((c) => c.id === sub.country_id);
                const city = cities.find((c) => c.id === sub.city_id);
                const category = categories.find((c) => c.id === sub.category_id);

                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-navy-100 p-4 transition-colors hover:border-navy-200"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{country?.flag_emoji}</span>
                          <span className="font-semibold text-navy-900">
                            {country?.name} — {city?.name}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm text-navy-500">
                          {category ? categoryFullName(category, categories, lang) : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <ToggleSwitch
                          checked={sub.is_active}
                          onChange={() => handleToggleSub(sub.id, sub.is_active)}
                          label={t('settings.alertActive')}
                        />
                        <button
                          onClick={() => handleDeleteSub(sub.id)}
                          className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Channel toggles */}
                    <div className="mt-3 flex flex-wrap gap-4 border-t border-navy-50 pt-3">
                      <ChannelToggle
                        label={t('settings.channelTelegram')}
                        checked={sub.notify_telegram}
                        onChange={() => handleToggleChannel(sub.id, 'notify_telegram', sub.notify_telegram)}
                      />
                      <ChannelToggle
                        label={t('settings.channelSms')}
                        checked={sub.notify_sms}
                        onChange={() => handleToggleChannel(sub.id, 'notify_sms', sub.notify_sms)}
                      />
                      <ChannelToggle
                        label={t('settings.channelEmail')}
                        checked={sub.notify_email}
                        onChange={() => handleToggleChannel(sub.id, 'notify_email', sub.notify_email)}
                      />
                      <ChannelToggle
                        label={t('settings.channelPush')}
                        checked={sub.notify_push}
                        onChange={() => handleToggleChannel(sub.id, 'notify_push', sub.notify_push)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LangButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium transition-colors ${
        active
          ? 'border-gold-400 bg-gold-50 text-navy-900'
          : 'border-navy-200 bg-white text-navy-600 hover:border-navy-300'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function ToggleSwitch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <button
        type="button"
        onClick={onChange}
        className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-gold-500' : 'bg-navy-200'}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'ltr:left-5.5 rtl:right-5.5' : 'ltr:left-0.5 rtl:right-0.5'
          }`}
          style={{ transform: checked ? 'translateX(20px)' : 'translateX(0)' }}
        />
      </button>
      <span className="text-xs font-medium text-navy-600">{label}</span>
    </label>
  );
}

function ChannelToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <button
        type="button"
        onClick={onChange}
        className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-navy-200'}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform`}
          style={{ transform: checked ? 'translateX(18px)' : 'translateX(0)' }}
        />
      </button>
      <span className="text-xs text-navy-600">{label}</span>
    </label>
  );
}
