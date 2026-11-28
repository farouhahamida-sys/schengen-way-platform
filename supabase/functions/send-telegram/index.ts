import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const url = new URL(req.url);
    // The pathname may be "/functions/v1/send-telegram/check-connection"
    // or just "/check-connection" depending on the Supabase routing layer.
    // Strip any known prefix, then take the remaining segments.
    let path = url.pathname;
    for (const prefix of ['/functions/v1/send-telegram', '/send-telegram']) {
      if (path.startsWith(prefix)) {
        path = path.slice(prefix.length);
        break;
      }
    }
    const segments = path.split('/').filter(Boolean);

    // ============================================================
    // Helper: verify admin auth
    // ============================================================
    async function verifyAdmin(req: Request) {
      const authHeader = req.headers.get('Authorization') || '';
      const token = authHeader.replace('Bearer ', '');

      const { data: userData, error: userError } = await supabase.auth.getUser(token);
      if (userError || !userData.user) {
        return { error: json({ error: 'Unauthorized' }, 401) };
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('is_admin, full_name')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (!profile?.is_admin) {
        return { error: json({ error: 'Admin access required' }, 403) };
      }

      return { userId: userData.user.id, profile };
    }

    // ============================================================
    // Helper: parse chat IDs from comma-separated string
    // ============================================================
    function parseChatIds(raw: string | null | undefined): string[] {
      if (!raw) return [];
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && /^\d+$/.test(s));
    }

    // ============================================================
    // Helper: send Telegram message to a chat ID
    // ============================================================
    async function sendTelegramMessage(
      botToken: string,
      chatId: string,
      text: string,
    ): Promise<{ ok: boolean; error?: string }> {
      const tgResponse = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
          }),
        },
      );

      const tgResult = await tgResponse.json();

      if (!tgResponse.ok || !tgResult.ok) {
        return { ok: false, error: tgResult.description || tgResponse.statusText };
      }

      return { ok: true };
    }

    // ============================================================
    // Helper: get bot settings
    // ============================================================
    async function getSettings() {
      return await supabase
        .from('notification_settings')
        .select('telegram_bot_token, telegram_enabled, telegram_chat_ids')
        .limit(1)
        .maybeSingle();
    }

    // ============================================================
    // POST /test — send a test connection message to all chat IDs
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'test') {
      const auth = await verifyAdmin(req);
      if ('error' in auth) return auth.error;

      const { data: settings } = await getSettings();

      if (!settings?.telegram_bot_token) {
        return json({ error: 'Bot token not configured. Set it in the Telegram settings tab.', connected: false }, 200);
      }

      const chatIds = parseChatIds(settings.telegram_chat_ids);
      if (chatIds.length === 0) {
        return json({ error: 'No chat IDs configured. Add at least one chat ID in the Telegram settings tab.', connected: false }, 200);
      }

      const testMessage = [
        '🇫🇷 Tunisia Visa Alert — Test de connexion',
        '',
        '✅ Votre bot Telegram est correctement configuré !',
        `👤 Utilisateur: ${auth.profile?.full_name || 'Admin'}`,
        `🕒 Envoyé le: ${new Date().toLocaleString('fr-FR')}`,
        '',
        'Vous recevrez automatiquement des notifications ici dès qu\'un nouveau rendez-vous sera disponible.',
      ].join('\n');

      let successCount = 0;
      const errors: string[] = [];

      for (const chatId of chatIds) {
        const result = await sendTelegramMessage(settings.telegram_bot_token, chatId, testMessage);
        if (result.ok) {
          successCount++;
        } else {
          errors.push(`Chat ${chatId}: ${result.error}`);
        }
      }

      if (successCount > 0) {
        return json({
          message: `Test message sent to ${successCount}/${chatIds.length} chat(s)`,
          connected: true,
          successCount,
          totalChats: chatIds.length,
          errors: errors.length > 0 ? errors : undefined,
        }, 200);
      }

      return json({
        error: errors[0] || 'Failed to send test message',
        connected: false,
        errors,
      }, 200);
    }

    // ============================================================
    // POST /check-connection — verify bot token via Telegram getMe
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'check-connection') {
      const auth = await verifyAdmin(req);
      if ('error' in auth) return auth.error;

      const { data: settings } = await getSettings();

      if (!settings?.telegram_bot_token) {
        return json({ connected: false, reason: 'no_bot_token' }, 200);
      }

      const tgResponse = await fetch(
        `https://api.telegram.org/bot${settings.telegram_bot_token}/getMe`,
      );
      const tgResult = await tgResponse.json();

      if (!tgResponse.ok || !tgResult.ok) {
        return json({
          connected: false,
          reason: 'invalid_token',
          error: tgResult.description || 'Token verification failed',
        }, 200);
      }

      const chatIds = parseChatIds(settings.telegram_chat_ids);

      return json({
        connected: true,
        bot_username: tgResult.result?.username,
        bot_name: tgResult.result?.first_name,
        telegram_enabled: settings.telegram_enabled,
        chat_ids_count: chatIds.length,
      }, 200);
    }

    // ============================================================
    // POST /test-alert — send a realistic visa appointment alert
    // to all configured chat IDs (admin-initiated test)
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'test-alert') {
      const auth = await verifyAdmin(req);
      if ('error' in auth) return auth.error;

      const { data: settings } = await getSettings();

      if (!settings?.telegram_bot_token) {
        return json({ error: 'Bot token not configured', sent: false }, 200);
      }

      const chatIds = parseChatIds(settings.telegram_chat_ids);
      if (chatIds.length === 0) {
        return json({ error: 'No chat IDs configured', sent: false }, 200);
      }

      // Build a realistic test alert message
      const testDate = new Date();
      testDate.setDate(testDate.getDate() + 7);
      const formattedDate = testDate.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      const alertMessage = [
        '🇫🇷 Tunisia Visa Alert — Alerte de rendez-vous',
        '',
        '✅ Nouveau rendez-vous disponible !',
        '',
        `📌 Catégorie: Tourisme – Primo`,
        `📅 Date: ${formattedDate}`,
        `🕒 Heure: 09:30`,
        `📍 Centre: TLScontact Tunis`,
        '',
        'Connectez-vous rapidement sur TLScontact pour réserver votre créneau.',
        '',
        '━ ━ ━ ━ ━ ━ ━ ━ ━ ━',
        '⚡ Ceci est un message test envoyé depuis le panneau d\'administration.',
      ].join('\n');

      let successCount = 0;
      const errors: string[] = [];

      for (const chatId of chatIds) {
        const result = await sendTelegramMessage(settings.telegram_bot_token, chatId, alertMessage);
        if (result.ok) {
          successCount++;
        } else {
          errors.push(`Chat ${chatId}: ${result.error}`);
        }
      }

      if (successCount > 0) {
        return json({
          message: `Test alert sent to ${successCount}/${chatIds.length} chat(s)`,
          sent: true,
          successCount,
          totalChats: chatIds.length,
          errors: errors.length > 0 ? errors : undefined,
        }, 200);
      }

      return json({
        error: errors[0] || 'Failed to send test alert',
        sent: false,
        errors,
      }, 200);
    }

    // ============================================================
    // POST /send-alert — send an appointment alert via Telegram
    // Called internally by the monitoring orchestrator (service role).
    // Prevents duplicates by checking telegram_alerts_log.
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'send-alert') {
      const body = await req.json();
      const {
        country_id, city_id, category_id,
        country_name, city_name, category_name,
        appointment_details, chat_id,
      } = body;

      if (!country_id || !city_id || !category_id || !chat_id) {
        return json({ error: 'Missing required fields' }, 400);
      }

      const { data: settings } = await getSettings();

      if (!settings?.telegram_bot_token) {
        return json({ error: 'No bot token configured', sent: false }, 200);
      }

      if (!settings.telegram_enabled) {
        return json({ error: 'Telegram notifications disabled', sent: false }, 200);
      }

      // Build a unique signature for duplicate prevention
      const details = appointment_details || {};
      const dateKey = details.checked_at || new Date().toISOString().slice(0, 10);
      const alertSignature = `${country_id}|${city_id}|${category_id}|${dateKey}`;

      const { data: existing } = await supabase
        .from('telegram_alerts_log')
        .select('id')
        .eq('alert_signature', alertSignature)
        .maybeSingle();

      if (existing) {
        return json({ message: 'Duplicate alert prevented', sent: false, duplicate: true }, 200);
      }

      // Format the alert message
      const flag = country_name === 'France' ? '🇫🇷' : country_name === 'Germany' ? '🇩🇪' : '🌍';
      const slots = Array.isArray(details.slots) ? details.slots : [];
      const firstSlot = slots.length > 0 ? slots[0] : null;

      const lines: string[] = [
        `${flag} Tunisia Visa Alert — ${country_name}`,
        '',
        '✅ Nouveau rendez-vous disponible !',
        `📌 Catégorie: ${category_name}`,
      ];

      if (firstSlot) {
        if (firstSlot.date) lines.push(`📅 Date: ${firstSlot.date}`);
        if (firstSlot.time) lines.push(`🕒 Heure: ${firstSlot.time}`);
      } else if (details.checked_at) {
        lines.push(`📅 Détecté le: ${new Date(details.checked_at).toLocaleDateString('fr-FR')}`);
      }

      lines.push(`📍 Centre: ${city_name}`);
      lines.push('');
      lines.push('Connectez-vous rapidement sur TLScontact pour réserver votre créneau.');

      const messageText = lines.join('\n');

      const result = await sendTelegramMessage(settings.telegram_bot_token, chat_id, messageText);

      if (!result.ok) {
        return json({
          error: `Telegram API error: ${result.error}`,
          sent: false,
        }, 200);
      }

      // Log the alert to prevent duplicates
      await supabase.from('telegram_alerts_log').insert({
        alert_signature: alertSignature,
        country_id,
        city_id,
        category_id,
        appointment_details: details,
        chat_id,
        message_text: messageText,
      });

      return json({ message: 'Alert sent', sent: true }, 200);
    }

    return json({ error: 'Endpoint not found', method: req.method, segments, rawPath: url.pathname }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});

function json(data: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
