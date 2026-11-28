import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

function json(data: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const url = new URL(req.url);
    let path = url.pathname;
    for (const prefix of ['/functions/v1/send-notification', '/send-notification']) {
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
    // POST /manual-alert — admin manually reports availability,
    // sends Telegram alerts to all subscribed users.
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'manual-alert') {
      const auth = await verifyAdmin(req);
      if ('error' in auth) return auth.error;

      const body = await req.json();
      const { appointment_status_id, country, city, category, source } = body;

      if (!appointment_status_id) {
        return json({ error: 'Missing appointment_status_id', sent: false }, 400);
      }

      // Get the appointment status with relations
      const { data: apptStatus, error: statusError } = await supabase
        .from('appointment_statuses')
        .select(`
          *,
          country:countries(*),
          city:cities(*),
          category:visa_categories(*)
        `)
        .eq('id', appointment_status_id)
        .maybeSingle();

      if (statusError || !apptStatus) {
        return json({ error: 'Appointment status not found', sent: false }, 404);
      }

      // Find all active subscriptions matching this country/city/category
      const { data: subscriptions, error: subError } = await supabase
        .from('user_subscriptions')
        .select(`
          *,
          profile:profiles(*)
        `)
        .eq('country_id', apptStatus.country_id)
        .eq('city_id', apptStatus.city_id)
        .eq('category_id', apptStatus.category_id)
        .eq('is_active', true);

      if (subError) {
        return json({ error: subError.message, sent: false }, 500);
      }

      // Get notification settings for bot token
      const { data: notifSettings } = await supabase
        .from('notification_settings')
        .select('telegram_bot_token, telegram_enabled, telegram_chat_ids')
        .limit(1)
        .maybeSingle();

      if (!notifSettings?.telegram_bot_token) {
        return json({ error: 'Bot token not configured', sent: false }, 200);
      }

      if (!notifSettings.telegram_enabled) {
        return json({ error: 'Telegram notifications disabled', sent: false }, 200);
      }

      // Build alert message
      const countryName = country || apptStatus.country?.name || '—';
      const cityName = city || apptStatus.city?.name || '—';
      const categoryName = category || apptStatus.category?.name_fr || '—';

      const alertMessage = [
        '🟢 Tunisia Visa Alert — Alerte de rendez-vous',
        '',
        '✅ Nouveau rendez-vous disponible !',
        '',
        `🌍 Pays: ${countryName}`,
        `📍 Centre: ${cityName}`,
        `📌 Catégorie: ${categoryName}`,
        '',
        `👤 Vérifié manuellement par un administrateur`,
        `🕒 ${new Date().toLocaleString('fr-FR')}`,
        '',
        'Connectez-vous rapidement sur TLScontact pour réserver votre créneau.',
      ].join('\n');

      let successCount = 0;
      const errors: string[] = [];
      const alertsLogged: { userId: string; channels: string[] }[] = [];

      // Send to all subscribed users via their profile telegram_chat_id
      for (const sub of subscriptions || []) {
        const profile = sub.profile;
        if (!profile) continue;

        if (sub.notify_telegram && profile.telegram_chat_id) {
          try {
            const tgResponse = await fetch(
              `https://api.telegram.org/bot${notifSettings.telegram_bot_token}/sendMessage`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: profile.telegram_chat_id,
                  text: alertMessage,
                  parse_mode: 'HTML',
                }),
              },
            );
            const tgResult = await tgResponse.json();
            if (tgResponse.ok && tgResult.ok) {
              successCount++;
              alertsLogged.push({ userId: sub.user_id, channels: ['telegram'] });
            } else {
              errors.push(`User ${sub.user_id}: ${tgResult.description || tgResponse.statusText}`);
            }
          } catch (err) {
            errors.push(`User ${sub.user_id}: ${err instanceof Error ? err.message : 'Telegram error'}`);
          }
        }
      }

      // Also send to global chat IDs configured in notification_settings
      const globalChatIds = (notifSettings.telegram_chat_ids || '')
        .split(',')
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 0 && /^\d+$/.test(s));

      for (const chatId of globalChatIds) {
        // Skip if this chat_id belongs to a user already notified above
        const alreadyNotified = (subscriptions || []).some(
          (s) => s.profile?.telegram_chat_id === chatId,
        );
        if (alreadyNotified) continue;

        try {
          const tgResponse = await fetch(
            `https://api.telegram.org/bot${notifSettings.telegram_bot_token}/sendMessage`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: chatId,
                text: alertMessage,
                parse_mode: 'HTML',
              }),
            },
          );
          const tgResult = await tgResponse.json();
          if (tgResponse.ok && tgResult.ok) {
            successCount++;
          } else {
            errors.push(`Chat ${chatId}: ${tgResult.description || tgResponse.statusText}`);
          }
        } catch (err) {
          errors.push(`Chat ${chatId}: ${err instanceof Error ? err.message : 'Telegram error'}`);
        }
      }

      // Log alerts to alert_history
      for (const entry of alertsLogged) {
        await supabase.from('alert_history').insert({
          user_id: entry.userId,
          appointment_status_id: apptStatus.id,
          status: 'available',
          channels: entry.channels,
          sent_at: new Date().toISOString(),
          success: true,
        });
      }

      if (successCount > 0) {
        return json({
          message: `Manual alert sent to ${successCount} recipient(s)`,
          sent: true,
          successCount,
          source: source || 'manual_verification',
          errors: errors.length > 0 ? errors : undefined,
        }, 200);
      }

      return json({
        error: errors[0] || 'No recipients reached (no active subscriptions with Telegram enabled)',
        sent: false,
        errors: errors.length > 0 ? errors : undefined,
      }, 200);
    }

    // ============================================================
    // POST (root) — existing behavior for monitoring orchestrator
    // Sends alerts when a status transitions to "available".
    // ============================================================
    if (req.method === 'POST' && segments.length === 0) {
      const body = await req.json();
      const { appointment_status_id, status } = body;

      if (!appointment_status_id || !status) {
        return json({ error: 'Missing appointment_status_id or status' }, 400);
      }

      // Get the appointment status with relations
      const { data: apptStatus, error: statusError } = await supabase
        .from('appointment_statuses')
        .select(`
          *,
          country:countries(*),
          city:cities(*),
          category:visa_categories(*)
        `)
        .eq('id', appointment_status_id)
        .maybeSingle();

      if (statusError || !apptStatus) {
        return json({ error: 'Appointment status not found' }, 404);
      }

      // Only send alerts when status is "available"
      if (status !== 'available') {
        return json({ message: "Status not 'available', no alerts sent", sent: 0 }, 200);
      }

      // Find all active subscriptions matching this country/city/category
      const { data: subscriptions, error: subError } = await supabase
        .from('user_subscriptions')
        .select(`
          *,
          profile:profiles(*)
        `)
        .eq('country_id', apptStatus.country_id)
        .eq('city_id', apptStatus.city_id)
        .eq('category_id', apptStatus.category_id)
        .eq('is_active', true);

      if (subError) {
        return json({ error: subError.message }, 500);
      }

      if (!subscriptions || subscriptions.length === 0) {
        return json({ message: 'No active subscriptions for this combination', sent: 0 }, 200);
      }

      // Get notification settings
      const { data: notifSettings } = await supabase
        .from('notification_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      const alertsSent: { userId: string; channels: string[] }[] = [];

      for (const sub of subscriptions) {
        const profile = sub.profile;
        if (!profile) continue;

        const channels: string[] = [];
        const message = `🟢 Appointment available!\n${apptStatus.country?.name} - ${apptStatus.city?.name}\nCategory: ${apptStatus.category?.name_fr}\nCheck now to book your slot.`;

        // Telegram notification
        if (sub.notify_telegram && profile.telegram_chat_id && notifSettings?.telegram_bot_token) {
          try {
            await fetch(
              `https://api.telegram.org/bot${notifSettings.telegram_bot_token}/sendMessage`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: profile.telegram_chat_id,
                  text: message,
                }),
              }
            );
            channels.push('telegram');
          } catch (err) {
            console.error('Telegram error:', err);
          }
        }

        // Email notification (architecture ready — requires email provider configuration)
        if (sub.notify_email) {
          channels.push('email');
        }

        // SMS notification (architecture ready — requires SMS provider configuration)
        if (sub.notify_sms && profile.phone) {
          channels.push('sms');
        }

        // Push notification (architecture ready — requires push service configuration)
        if (sub.notify_push && notifSettings?.push_enabled) {
          channels.push('push');
        }

        if (channels.length > 0) {
          // Log the alert
          await supabase.from('alert_history').insert({
            user_id: sub.user_id,
            subscription_id: sub.id,
            appointment_status_id: apptStatus.id,
            status: status,
            channels: channels,
            sent_at: new Date().toISOString(),
            success: true,
          });

          alertsSent.push({ userId: sub.user_id, channels });
        }
      }

      return json({
        message: 'Alerts processed',
        sent: alertsSent.length,
        details: alertsSent,
      }, 200);
    }

    return json({ error: 'Endpoint not found', method: req.method, segments }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
/* send-notification v2.0.0 — added /manual-alert endpoint for manual verification flow */
