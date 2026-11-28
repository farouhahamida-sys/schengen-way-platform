import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface MonitoringResult {
  appointment_available: boolean;
  appointment_details: Record<string, unknown>;
  blocked_reason?: 'captcha' | 'mfa' | 'login_failed' | 'access_denied';
  screenshot_url?: string;
  error?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const encryptionKey = Deno.env.get('CREDENTIAL_ENCRYPTION_KEY') || 'fallback_dev_key_replace_in_production';
    const cloudflareWorkerUrl = Deno.env.get('CLOUDFLARE_WORKER_URL') || '';
    const cloudflareWorkerToken = Deno.env.get('CLOUDFLARE_WORKER_TOKEN') || '';

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const url = new URL(req.url);
    const path = url.pathname.replace('/functions/v1/monitoring-orchestrator', '');
    const segments = path.split('/').filter(Boolean);

    // ============================================================
    // POST /create-account — create a client account with encrypted creds
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'create-account') {
      const body = await req.json();
      const { label, email, password, country_id, city_id, category_id, notes } = body;

      if (!label || !email || !password || !country_id || !city_id || !category_id) {
        return json({ error: 'Missing required fields' }, 400);
      }

      const { data, error } = await supabase.rpc('create_client_account', {
        p_label: label,
        p_email: email,
        p_password: password,
        p_country_id: country_id,
        p_city_id: city_id,
        p_category_id: category_id,
        p_notes: notes || '',
        p_encryption_key: encryptionKey,
      });

      if (error) return json({ error: error.message }, 500);

      return json({ id: data, message: 'Client account created' }, 200);
    }

    // ============================================================
    // POST /update-credentials — update email/password for an account
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'update-credentials') {
      const body = await req.json();
      const { account_id, email, password } = body;

      if (!account_id) return json({ error: 'Missing account_id' }, 400);

      const { error } = await supabase.rpc('update_client_credentials', {
        p_account_id: account_id,
        p_email: email || null,
        p_password: password || null,
        p_encryption_key: encryptionKey,
      });

      if (error) return json({ error: error.message }, 500);

      return json({ message: 'Credentials updated' }, 200);
    }

    // ============================================================
    // DELETE /account/:id — delete a client account
    // ============================================================
    if (req.method === 'DELETE' && segments[0] === 'account' && segments[1]) {
      const { error } = await supabase.rpc('delete_client_account', {
        p_account_id: segments[1],
      });

      if (error) return json({ error: error.message }, 500);

      return json({ message: 'Account deleted' }, 200);
    }

    // ============================================================
    // POST /start — start monitoring for a client account
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'start') {
      const body = await req.json();
      const { client_account_id, check_interval_seconds } = body;

      if (!client_account_id) return json({ error: 'Missing client_account_id' }, 400);

      const interval = check_interval_seconds || 300;

      // Create or update monitoring job
      const { data: existingJob } = await supabase
        .from('monitoring_jobs')
        .select('id')
        .eq('client_account_id', client_account_id)
        .maybeSingle();

      let jobId: string;

      if (existingJob) {
        await supabase
          .from('monitoring_jobs')
          .update({
            status: 'running',
            check_interval_seconds: interval,
            next_run_at: new Date().toISOString(),
            last_error: '',
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingJob.id);
        jobId = existingJob.id;
      } else {
        const { data: newJob, error: jobError } = await supabase
          .from('monitoring_jobs')
          .insert({
            client_account_id,
            status: 'running',
            check_interval_seconds: interval,
            next_run_at: new Date().toISOString(),
          })
          .select('id')
          .single();
        if (jobError) return json({ error: jobError.message }, 500);
        jobId = newJob.id;
      }

      return json({ job_id: jobId, message: 'Monitoring started' }, 200);
    }

    // ============================================================
    // POST /stop — stop monitoring for a job
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'stop') {
      const body = await req.json();
      const { job_id } = body;

      if (!job_id) return json({ error: 'Missing job_id' }, 400);

      await supabase
        .from('monitoring_jobs')
        .update({
          status: 'stopped',
          next_run_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', job_id);

      return json({ message: 'Monitoring stopped' }, 200);
    }

    // ============================================================
    // POST /run-check — execute a monitoring check for a job.
    // This decrypts credentials server-side and calls the Cloudflare
    // Worker which drives the Browser Run session. Credentials are
    // NEVER returned to the caller.
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'run-check') {
      const body = await req.json();
      const { job_id } = body;

      if (!job_id) return json({ error: 'Missing job_id' }, 400);

      // Get the job and its client account
      const { data: job, error: jobError } = await supabase
        .from('monitoring_jobs')
        .select(`
          *,
          account:client_accounts(*)
        `)
        .eq('id', job_id)
        .maybeSingle();

      if (jobError || !job) return json({ error: 'Job not found' }, 404);
      if (!job.account) return json({ error: 'Client account not found' }, 404);

      const account = job.account;

      // Create a monitoring run record
      const { data: run, error: runError } = await supabase
        .from('monitoring_runs')
        .insert({
          job_id: job_id,
          status: 'started',
          started_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (runError) return json({ error: runError.message }, 500);

      const runId = run.id;
      const startTime = Date.now();

      try {
        // Decrypt credentials server-side using pgcrypto
        const { data: decrypted, error: decError } = await supabase.rpc('decrypt_credentials', {
          p_account_id: account.id,
          p_encryption_key: encryptionKey,
        });

        if (decError || !decrypted || decrypted.length === 0) {
          throw new Error('Failed to decrypt credentials');
        }

        const creds = decrypted[0];

        // Get country/city/category info for the monitoring target
        const { data: country } = await supabase
          .from('countries')
          .select('*')
          .eq('id', account.country_id)
          .maybeSingle();

        const { data: city } = await supabase
          .from('cities')
          .select('*')
          .eq('id', account.city_id)
          .maybeSingle();

        const { data: category } = await supabase
          .from('visa_categories')
          .select('*')
          .eq('id', account.category_id)
          .maybeSingle();

        // Call the Cloudflare Worker to run the Browser Run session.
        // Credentials are sent ONLY to our own worker, never logged,
        // never returned.
        let result: MonitoringResult;

        if (cloudflareWorkerUrl) {
          const workerResponse = await fetch(`${cloudflareWorkerUrl}/check`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${cloudflareWorkerToken}`,
            },
            body: JSON.stringify({
              email: creds.email,
              password: creds.password,
              country_code: country?.code,
              city_name: city?.name,
              category_name: category?.name_fr,
              tlscontact_site: getTlscontactUrl(country?.code, city?.name),
            }),
          });

          if (!workerResponse.ok) {
            const errBody = await workerResponse.text();
            throw new Error(`Worker error: ${workerResponse.status} ${errBody}`);
          }

          result = await workerResponse.json() as MonitoringResult;
        } else {
          // No worker configured — return a placeholder result
          result = {
            appointment_available: false,
            appointment_details: {},
            error: 'Cloudflare Worker not configured. Set CLOUDFLARE_WORKER_URL.',
          };
        }

        const durationMs = Date.now() - startTime;

        // Determine run status
        let runStatus: string;
        if (result.blocked_reason === 'captcha') runStatus = 'blocked_captcha';
        else if (result.blocked_reason === 'mfa') runStatus = 'blocked_mfa';
        else if (result.blocked_reason === 'login_failed') runStatus = 'login_failed';
        else if (result.error) runStatus = 'error';
        else if (result.appointment_available) runStatus = 'success';
        else runStatus = 'no_slot';

        // Update the run record
        await supabase.from('monitoring_runs').update({
          status: runStatus,
          appointment_available: result.appointment_available,
          appointment_details: result.appointment_details,
          error_message: result.error || '',
          screenshot_url: result.screenshot_url || null,
          duration_ms: durationMs,
          completed_at: new Date().toISOString(),
        }).eq('id', runId);

        // Update the job
        await supabase.from('monitoring_jobs').update({
          last_run_at: new Date().toISOString(),
          next_run_at: new Date(Date.now() + job.check_interval_seconds * 1000).toISOString(),
          appointment_found: result.appointment_available,
          appointment_details: result.appointment_details,
          last_error: result.error || '',
          status: runStatus === 'error' || runStatus === 'login_failed' ? 'error' : 'running',
          updated_at: new Date().toISOString(),
        }).eq('id', job_id);

        // If appointment found, create a booking approval request
        if (result.appointment_available) {
          await supabase.from('booking_approvals').insert({
            client_account_id: account.id,
            monitoring_run_id: runId,
            appointment_details: result.appointment_details,
            status: 'pending',
            expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          });

          // Also trigger the existing notification system
          // Find matching appointment_status and update it
          const { data: apptStatus } = await supabase
            .from('appointment_statuses')
            .select('id')
            .eq('country_id', account.country_id)
            .eq('city_id', account.city_id)
            .eq('category_id', account.category_id)
            .maybeSingle();

          if (apptStatus) {
            await supabase.from('appointment_statuses').update({
              status: 'available',
              last_checked_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }).eq('id', apptStatus.id);

            // Trigger notification edge function
            await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceRoleKey}`,
              },
              body: JSON.stringify({
                appointment_status_id: apptStatus.id,
                status: 'available',
              }),
            });
          }

          // Send Telegram alerts to all admin profiles with Telegram configured
          // The send-telegram function checks telegram_alerts_log to prevent duplicates
          const { data: telegramSettings } = await supabase
            .from('notification_settings')
            .select('telegram_enabled')
            .limit(1)
            .maybeSingle();

          if (telegramSettings?.telegram_enabled) {
            const { data: adminProfiles } = await supabase
              .from('profiles')
              .select('id, telegram_chat_id, telegram_notifications_enabled')
              .eq('is_admin', true)
              .eq('telegram_notifications_enabled', true)
              .not('telegram_chat_id', 'is', null)
              .neq('telegram_chat_id', '');

            if (adminProfiles && adminProfiles.length > 0) {
              for (const admin of adminProfiles) {
                await fetch(`${supabaseUrl}/functions/v1/send-telegram/send-alert`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${serviceRoleKey}`,
                  },
                  body: JSON.stringify({
                    country_id: account.country_id,
                    city_id: account.city_id,
                    category_id: account.category_id,
                    country_name: country?.name || '',
                    city_name: city?.name || '',
                    category_name: category?.name_fr || '',
                    appointment_details: result.appointment_details,
                    chat_id: admin.telegram_chat_id,
                  }),
                });
              }
            }
          }
        }

        // Never include credentials in the response
        return json({
          run_id: runId,
          status: runStatus,
          appointment_available: result.appointment_available,
          appointment_details: result.appointment_details,
          blocked_reason: result.blocked_reason || null,
          duration_ms: durationMs,
        }, 200);

      } catch (err) {
        const durationMs = Date.now() - startTime;
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';

        await supabase.from('monitoring_runs').update({
          status: 'error',
          error_message: errorMsg,
          duration_ms: durationMs,
          completed_at: new Date().toISOString(),
        }).eq('id', runId);

        await supabase.from('monitoring_jobs').update({
          last_error: errorMsg,
          status: 'error',
          next_run_at: new Date(Date.now() + job.check_interval_seconds * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        }).eq('id', job_id);

        return json({ run_id: runId, error: errorMsg }, 500);
      }
    }

    // ============================================================
    // POST /approve-booking — approve a booking request
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'approve-booking') {
      const body = await req.json();
      const { approval_id, admin_user_id, notes } = body;

      if (!approval_id) return json({ error: 'Missing approval_id' }, 400);

      await supabase.from('booking_approvals').update({
        status: 'approved',
        approved_by: admin_user_id,
        approved_at: new Date().toISOString(),
        admin_notes: notes || '',
        updated_at: new Date().toISOString(),
      }).eq('id', approval_id);

      return json({ message: 'Booking approved. Manual booking required.' }, 200);
    }

    // ============================================================
    // POST /reject-booking — reject a booking request
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'reject-booking') {
      const body = await req.json();
      const { approval_id, notes } = body;

      if (!approval_id) return json({ error: 'Missing approval_id' }, 400);

      await supabase.from('booking_approvals').update({
        status: 'rejected',
        admin_notes: notes || '',
        updated_at: new Date().toISOString(),
      }).eq('id', approval_id);

      return json({ message: 'Booking rejected' }, 200);
    }

    return json({ error: 'Endpoint not found' }, 404);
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

function getTlscontactUrl(countryCode: string | undefined, cityName: string | undefined): string {
  if (!countryCode) return '';
  const city = (cityName || '').toLowerCase();
  // TLScontact URLs follow a pattern like:
  // https://visa.tlscontact.com/visa/tn/FR/TN2fr/login.php
  // The exact URL structure varies by country/city. This is a placeholder
  // that the Cloudflare Worker uses as a starting point.
  const countryPath = countryCode === 'FR' ? 'FR' : countryCode === 'DE' ? 'DE' : countryCode;
  return `https://visa.tlscontact.com/visa/tn/${countryPath}/tn/login.php`;
}
/* monitoring-orchestrator v1.1.0 */
