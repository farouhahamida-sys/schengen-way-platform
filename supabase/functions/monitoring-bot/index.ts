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
    let path = url.pathname;
    for (const prefix of ['/functions/v1/monitoring-bot', '/monitoring-bot']) {
      if (path.startsWith(prefix)) {
        path = path.slice(prefix.length);
        break;
      }
    }
    const segments = path.split('/').filter(Boolean);

    // ============================================================
    // GET /status — return current bot state + managed jobs
    // ============================================================
    if (req.method === 'GET' && (segments[0] === 'status' || segments.length === 0)) {
      const { data: state } = await supabase
        .from('monitoring_bot_state')
        .select('*')
        .limit(1)
        .maybeSingle();

      const { data: jobs } = await supabase
        .from('monitoring_jobs')
        .select(`
          id, status, check_interval_seconds, last_run_at, next_run_at,
          last_error, appointment_found, bot_managed,
          target_category_id, target_country_id, target_city_id,
          target_country:countries!target_country_id(name, code, flag_emoji),
          target_city:cities!target_city_id(name)
        `)
        .eq('bot_managed', true);

      const { data: recentRuns } = await supabase
        .from('monitoring_runs')
        .select('id, status, appointment_available, error_message, started_at, duration_ms')
        .order('started_at', { ascending: false })
        .limit(10);

      return json({
        bot: state || { status: 'stopped', check_interval_seconds: 300 },
        jobs: jobs || [],
        recent_runs: recentRuns || [],
        tlscontact_configured: !!Deno.env.get('TLSCONTACT_EMAIL'),
        cloudflare_worker_configured: !!(Deno.env.get('CLOUDFLARE_WORKER_URL') && Deno.env.get('CLOUDFLARE_WORKER_TOKEN')),
      }, 200);
    }

    // ============================================================
    // POST /start — start the monitoring bot
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'start') {
      const auth = await verifyAdmin(req, supabase);
      if ('error' in auth) return auth.error;

      const now = new Date().toISOString();
      const nextCheck = new Date(Date.now() + 5000).toISOString();

      const { data: state } = await supabase
        .from('monitoring_bot_state')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (state) {
        await supabase
          .from('monitoring_bot_state')
          .update({
            status: 'running',
            started_at: now,
            stopped_at: null,
            last_error: '',
            next_check_at: nextCheck,
            updated_at: now,
          })
          .eq('id', state.id);
      } else {
        await supabase
          .from('monitoring_bot_state')
          .insert({ status: 'running', started_at: now, next_check_at: nextCheck });
      }

      await supabase
        .from('monitoring_jobs')
        .update({ status: 'running', next_run_at: nextCheck, last_error: '', updated_at: now })
        .eq('bot_managed', true);

      return json({ message: 'Bot started', status: 'running', next_check_at: nextCheck }, 200);
    }

    // ============================================================
    // POST /stop — stop the monitoring bot
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'stop') {
      const auth = await verifyAdmin(req, supabase);
      if ('error' in auth) return auth.error;

      const now = new Date().toISOString();

      const { data: state } = await supabase
        .from('monitoring_bot_state')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (state) {
        await supabase
          .from('monitoring_bot_state')
          .update({ status: 'stopped', stopped_at: now, next_check_at: null, updated_at: now })
          .eq('id', state.id);
      }

      await supabase
        .from('monitoring_jobs')
        .update({ status: 'stopped', next_run_at: null, updated_at: now })
        .eq('bot_managed', true);

      return json({ message: 'Bot stopped', status: 'stopped' }, 200);
    }

    // ============================================================
    // POST /tick — execute one monitoring cycle
    // Called by pg_cron every 2 minutes. No auth required.
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'tick') {
      return await runTick(supabase);
    }

    // ============================================================
    // POST /run-check — manually trigger a check cycle (admin)
    // ============================================================
    if (req.method === 'POST' && segments[0] === 'run-check') {
      const auth = await verifyAdmin(req, supabase);
      if ('error' in auth) return auth.error;
      return await runTick(supabase);
    }

    // ============================================================
    // GET /test-connection — test TLSconnect reachability (admin)
    // ============================================================
    if (req.method === 'GET' && segments[0] === 'test-connection') {
      const auth = await verifyAdmin(req, supabase);
      if ('error' in auth) return auth.error;
      return await testConnection();
    }

    // ============================================================
    // GET /test-browser-run — test Cloudflare Browser Run REST API
    // Fetches the TLScontact login page via a real browser on
    // Cloudflare's network. Does NOT log in, does NOT touch the
    // monitoring logic, scheduler, or database. Read-only test.
    // ============================================================
    if (req.method === 'GET' && segments[0] === 'test-browser-run') {
      const auth = await verifyAdmin(req, supabase);
      if ('error' in auth) return auth.error;
      return await testBrowserRun();
    }

    return json({ error: 'Endpoint not found', method: req.method, segments }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});

// ============================================================
// verifyAdmin — check that the caller is an admin
// ============================================================
async function verifyAdmin(req: Request, supabase: ReturnType<typeof createClient>) {
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace('Bearer ', '');

  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if (token === serviceRoleKey) {
    return { userId: 'service_role', profile: { is_admin: true, full_name: 'System' } };
  }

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
// testConnection — probe TLScontact reachability without login
// ============================================================
async function testConnection(): Promise<Response> {
  console.log('[test-connection] Starting TLScontact reachability test');
  const results: Record<string, unknown>[] = [];
  const testUrls = [
    { label: 'France/Tunis', url: 'https://visas-fr.tlscontact.com/fr-fr/country/tn/vac/tnTUN2fr' },
    { label: 'France/Sfax', url: 'https://visas-fr.tlscontact.com/fr-fr/country/tn/vac/tnSFA2fr' },
    { label: 'Germany/Tunis', url: 'https://visas-de.tlscontact.com/en-us/country/tn/vac/tnTUN2de' },
  ];

  for (const target of testUrls) {
    try {
      console.log(`[test-connection] Probing ${target.label}: ${target.url}`);
      const resp = await fetch(target.url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      const hasCaptcha = resp.ok ? (await resp.clone().text()).includes('g-recaptcha') || (await resp.clone().text()).includes('h-captcha') : false;
      console.log(`[test-connection] ${target.label}: HTTP ${resp.status}, reachable=true, captcha=${hasCaptcha}`);
      results.push({
        target: target.label,
        url: target.url,
        status: resp.status,
        ok: resp.ok,
        reachable: true,
        captcha: hasCaptcha,
        content_type: resp.headers.get('content-type'),
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unknown error';
      console.log(`[test-connection] ${target.label}: reachable=false, error=${errMsg}`);
      results.push({
        target: target.label,
        url: target.url,
        reachable: false,
        error: errMsg,
      });
    }
  }

  const email = Deno.env.get('TLSCONTACT_EMAIL') || '';
  const password = Deno.env.get('TLSCONTACT_PASSWORD') || '';
  const workerUrl = Deno.env.get('CLOUDFLARE_WORKER_URL') || '';
  const workerToken = Deno.env.get('CLOUDFLARE_WORKER_TOKEN') || '';
  const credsConfigured = !!email && !!password;
  const workerConfigured = !!workerUrl && !!workerToken;
  console.log(`[test-connection] Credentials configured: ${credsConfigured}`);
  console.log(`[test-connection] Cloudflare Worker configured: ${workerConfigured}`);
  console.log(`[test-connection] Test complete: ${results.length} centers probed`);

  return json({
    results,
    credentials_configured: credsConfigured,
    credentials_email: email ? `${email.substring(0, 2)}***@${email.split('@')[1] || '***'}` : 'not set',
    cloudflare_worker_configured: workerConfigured,
    cloudflare_worker_url: workerUrl || 'not set',
    summary: results.map((r: Record<string, unknown>) =>
      `${r.target}: ${r.reachable ? `HTTP ${r.status}` : r.error}`
    ).join(' | '),
  }, 200);
}

// ============================================================
// testBrowserRun — test Cloudflare Browser Run REST API
//
// Calls the Cloudflare Browser Run /content endpoint to fetch
// the TLScontact login page using a real headless Chromium on
// Cloudflare's network. This is a READ-ONLY test:
//   - Does NOT log in
//   - Does NOT fill any form
//   - Does NOT touch the monitoring scheduler or database
//   - Does NOT use TLScontact credentials
//
// Required edge function secrets:
//   CLOUDFLARE_API_TOKEN   — API token with "Browser Run - Edit" permission
//   CLOUDFLARE_ACCOUNT_ID  — your Cloudflare account ID
//
// Returns whether the page loaded successfully and whether it
// contains a login form or a Cloudflare security block.
// ============================================================
async function testBrowserRun(): Promise<Response> {
  const apiToken = Deno.env.get('CLOUDFLARE_API_TOKEN') || '';
  const accountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID') || '';

  console.log('[test-browser-run] Starting Cloudflare Browser Run REST API test');

  if (!apiToken || !accountId) {
    console.log('[test-browser-run] Missing CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID');
    return json({
      error: 'CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID secrets are required.',
      secrets_configured: {
        api_token: !!apiToken,
        account_id: !!accountId,
      },
    }, 400);
  }

  const loginUrl = 'https://visas-fr.tlscontact.com/fr-fr/login';
  const apiUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/browser-run/content`;

  console.log(`[test-browser-run] Calling Browser Run /content endpoint for: ${loginUrl}`);

  try {
    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: loginUrl }),
      signal: AbortSignal.timeout(60000),
    });

    console.log(`[test-browser-run] Cloudflare API response: HTTP ${resp.status}`);

    if (!resp.ok) {
      const errBody = await resp.text();
      console.log(`[test-browser-run] API error: HTTP ${resp.status}`);
      return json({
        test: 'browser_run_content',
        success: false,
        verdict: 'CLOUDFLARE API ERROR',
        http_status: resp.status,
        error: `Cloudflare API returned HTTP ${resp.status}`,
        target_url: loginUrl,
      }, 200);
    }

    const data = await resp.json() as Record<string, unknown>;
    const html = (data.content || data.html || data.result || '') as string;
    const actualHtml = typeof html === 'string' ? html : JSON.stringify(html);

    console.log(`[test-browser-run] Received content, length=${actualHtml.length}`);

    // ============================================================
    // Precise detection — no raw HTML sent to frontend or logs
    // ============================================================
    const lower = actualHtml.toLowerCase();

    // --- Individual Cloudflare block indicators (reported separately) ---
    const hasCfErrorDetails = lower.includes('cf-error-details');
    const hasCfErrorCode = lower.includes('cf-error-code');
    const hasSorryBlocked = lower.includes('sorry, you have been blocked');
    const hasAttentionRequired = lower.includes('attention required');
    const hasRayId = lower.includes('ray id:');
    const hasSecurityNoticeText = lower.includes('security notice') ||
      lower.includes('please try connecting again later');
    const hasAccessDeniedTls = lower.includes('access denied') && lower.includes('tlscontact');

    // Aggregate: true only if a genuine CF block page is detected
    const hasCloudflareBlockTitle = hasSorryBlocked || hasAttentionRequired ||
      (hasRayId && lower.includes('blocked'));
    const hasCfErrorElement = hasCfErrorDetails || hasCfErrorCode;
    const isCloudflareBlocked = hasCloudflareBlockTitle || hasCfErrorElement;
    const hasSecurityNotice = hasSecurityNoticeText || hasAccessDeniedTls;

    // --- Cloudflare challenge / interstitial ---
    const hasCloudflareChallenge =
      lower.includes('cf-challenge') ||
      lower.includes('cf-browser-verification') ||
      lower.includes('checking your browser before accessing') ||
      lower.includes('please wait while we verify');

    // --- CAPTCHA ---
    const hasCaptcha =
      lower.includes('g-recaptcha') ||
      lower.includes('h-captcha') ||
      lower.includes('cf-turnstile') ||
      lower.includes('data-sitekey');

    // --- Login form: broadened for modern JS-rendered pages ---
    const hasEmailInput =
      lower.includes('type="email"') ||
      lower.includes("type='email'") ||
      lower.includes('name="email"') ||
      lower.includes("name='email'") ||
      lower.includes('name="username"') ||
      lower.includes("name='username'") ||
      lower.includes('id="email"') ||
      lower.includes("id='email'") ||
      lower.includes('id="username"') ||
      lower.includes("id='username'");
    const hasPasswordInput =
      lower.includes('type="password"') ||
      lower.includes("type='password'") ||
      lower.includes('name="password"') ||
      lower.includes("name='password'") ||
      lower.includes('id="password"') ||
      lower.includes("id='password'");
    const hasLoginForm = hasEmailInput || hasPasswordInput;

    // --- TLScontact content markers ---
    const hasTlscontactBrand =
      lower.includes('tlscontact') ||
      lower.includes('tls contact');
    const hasLoginText =
      lower.includes('se connecter') ||
      lower.includes('log in') ||
      lower.includes('sign in') ||
      lower.includes('mot de passe') ||
      lower.includes('identifier') ||
      lower.includes('connectez-vous');
    const hasTlscontactContent = hasTlscontactBrand || hasLoginText;

    // --- Page structure signals ---
    const hasHtmlDoctype = lower.includes('<!doctype html') || lower.includes('<html');
    const hasBody = lower.includes('<body');
    const hasScript = lower.includes('<script');
    const pageContentSize = actualHtml.length;

    // --- Which exact indicators triggered the BLOCKED verdict ---
    const blockTriggers: string[] = [];
    if (hasCfErrorDetails) blockTriggers.push('cf-error-details');
    if (hasCfErrorCode) blockTriggers.push('cf-error-code');
    if (hasSorryBlocked) blockTriggers.push('sorry-you-have-been-blocked');
    if (hasAttentionRequired) blockTriggers.push('attention-required');
    if (hasRayId && lower.includes('blocked')) blockTriggers.push('ray-id-with-blocked');
    if (hasSecurityNoticeText) blockTriggers.push('security-notice-text');
    if (hasAccessDeniedTls) blockTriggers.push('access-denied-tlscontact');

    console.log(`[test-browser-run] isCloudflareBlocked=${isCloudflareBlocked} hasSecurityNotice=${hasSecurityNotice} hasCloudflareChallenge=${hasCloudflareChallenge} hasCaptcha=${hasCaptcha} hasLoginForm=${hasLoginForm} hasTlscontactContent=${hasTlscontactContent} blockTriggers=[${blockTriggers.join(',')}]`);

    // ============================================================
    // Verdict — clear four-way classification
    // ============================================================
    let verdict: string;
    let success: boolean;

    if (isCloudflareBlocked) {
      verdict = 'CLOUDFLARE BLOCKED';
      success = false;
    } else if (hasCaptcha && !hasLoginForm) {
      verdict = 'CAPTCHA DETECTED';
      success = false;
    } else if (hasLoginForm && hasTlscontactContent) {
      verdict = 'PAGE ACCESSIBLE';
      success = true;
    } else if (hasLoginForm) {
      verdict = 'PAGE ACCESSIBLE';
      success = true;
    } else if (hasTlscontactContent && !hasSecurityNotice) {
      // TLScontact content present but no login form detected.
      // The page may be JS-rendered and the form hasn't loaded yet,
      // or it could be a non-login TLScontact page.
      verdict = 'INCONCLUSIVE';
      success = false;
    } else if (hasSecurityNotice) {
      verdict = 'CLOUDFLARE BLOCKED';
      success = false;
    } else if (hasCloudflareChallenge) {
      verdict = 'INCONCLUSIVE';
      success = false;
    } else if (pageContentSize < 500) {
      // Extremely short response — likely an error or empty page
      verdict = 'INCONCLUSIVE';
      success = false;
    } else {
      verdict = 'INCONCLUSIVE';
      success = false;
    }

    console.log(`[test-browser-run] Verdict: ${verdict}`);

    // ============================================================
    // Safe response — no raw HTML, no credentials, no tokens
    // Only send boolean flags and sanitized structural signals
    // ============================================================
    return json({
      test: 'browser_run_content',
      success,
      verdict,
      http_status: resp.status,
      target_url: loginUrl,
      page_content_length: pageContentSize,
      block_triggers: blockTriggers,
      analysis: {
        has_login_form: hasLoginForm,
        has_email_input: hasEmailInput,
        has_password_input: hasPasswordInput,
        has_cloudflare_block: isCloudflareBlocked,
        has_cloudflare_challenge: hasCloudflareChallenge,
        has_captcha: hasCaptcha,
        has_tlscontact_content: hasTlscontactContent,
        has_tlscontact_brand: hasTlscontactBrand,
        has_login_text: hasLoginText,
        has_security_notice: hasSecurityNotice,
        has_html_structure: hasHtmlDoctype && hasBody,
        has_scripts: hasScript,
        // Individual CF block indicators
        has_cf_error_details: hasCfErrorDetails,
        has_cf_error_code: hasCfErrorCode,
        has_sorry_blocked: hasSorryBlocked,
        has_attention_required: hasAttentionRequired,
        has_ray_id: hasRayId,
        has_security_notice_text: hasSecurityNoticeText,
        has_access_denied_tls: hasAccessDeniedTls,
      },
      message: verdict,
    }, 200);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown error during Browser Run test';
    console.log(`[test-browser-run] Exception: ${errMsg}`);
    return json({
      test: 'browser_run_content',
      success: false,
      verdict: 'INCONCLUSIVE',
      error: errMsg,
      target_url: loginUrl,
    }, 200);
  }
}

// ============================================================
// runTick — the core monitoring cycle
// ============================================================
async function runTick(supabase: ReturnType<typeof createClient>): Promise<Response> {
  const now = new Date();
  const nowIso = now.toISOString();
  console.log(`[tick] Starting monitoring cycle at ${nowIso}`);

  const { data: botState } = await supabase
    .from('monitoring_bot_state')
    .select('*')
    .limit(1)
    .maybeSingle();

  if (!botState || botState.status !== 'running') {
    console.log(`[tick] Bot is not running (status=${botState?.status || 'none'}), skipping`);
    return json({ message: 'Bot is not running, skipping tick', checked: 0 }, 200);
  }

  const interval = botState.check_interval_seconds || 300;

  const { data: jobs } = await supabase
    .from('monitoring_jobs')
    .select('*')
    .eq('bot_managed', true)
    .eq('status', 'running');

  if (!jobs || jobs.length === 0) {
    console.log('[tick] No active monitoring jobs found');
    return json({ message: 'No active jobs', checked: 0 }, 200);
  }

  const dueJobs = jobs.filter((job: Record<string, unknown>) => {
    const nextRun = job.next_run_at as string | null;
    return !nextRun || new Date(nextRun) <= now;
  });

  console.log(`[tick] ${jobs.length} total jobs, ${dueJobs.length} due for check`);

  if (dueJobs.length === 0) {
    console.log('[tick] No jobs due, skipping cycle');
    return json({ message: 'No jobs due', checked: 0 }, 200);
  }

  const { data: tgSettings } = await supabase
    .from('notification_settings')
    .select('telegram_bot_token, telegram_enabled, telegram_chat_ids')
    .limit(1)
    .maybeSingle();

  // Read TLScontact credentials from edge function secrets
  const tlsEmail = Deno.env.get('TLSCONTACT_EMAIL') || '';
  const tlsPassword = Deno.env.get('TLSCONTACT_PASSWORD') || '';
  console.log(`[tick] TLScontact credentials: ${tlsEmail ? 'configured' : 'NOT configured'}`);

  let totalChecks = 0;
  let appointmentsFound = 0;
  const errors: string[] = [];

  for (const job of dueJobs) {
    const jobId = job.id as string;
    const categoryId = job.target_category_id as string;
    const countryId = job.target_country_id as string;
    const cityId = job.target_city_id as string;

    totalChecks++;

    const { data: run } = await supabase
      .from('monitoring_runs')
      .insert({ job_id: jobId, status: 'started', started_at: nowIso })
      .select('id')
      .single();

    const runId = run?.id;
    const startTime = Date.now();

    // Set 'checking' status on the appointment_statuses row BEFORE starting
    // the actual verification, so the dashboard can show "verification in
    // progress" accurately — not after Cloudflare has already blocked us.
    try {
      const { data: preCheckStatus } = await supabase
        .from('appointment_statuses')
        .select('id')
        .eq('country_id', countryId)
        .eq('city_id', cityId)
        .eq('category_id', categoryId)
        .maybeSingle();

      if (preCheckStatus) {
        await supabase.from('appointment_statuses').update({
          status: 'checking',
          updated_at: nowIso,
        }).eq('id', preCheckStatus.id);
      }
    } catch (preErr) {
      console.log(`[check] Pre-check status update failed: ${preErr instanceof Error ? preErr.message : 'unknown'}`);
    }

    try {
      const { data: category } = await supabase
        .from('visa_categories')
        .select('name_fr, name_ar')
        .eq('id', categoryId)
        .maybeSingle();

      const { data: country } = await supabase
        .from('countries')
        .select('name, code, flag_emoji')
        .eq('id', countryId)
        .maybeSingle();

      const { data: city } = await supabase
        .from('cities')
        .select('name')
        .eq('id', cityId)
        .maybeSingle();

      const categoryName = category?.name_fr || 'Unknown';
      const countryName = country?.name || 'Unknown';
      const countryCode = country?.code || '';
      const cityName = city?.name || 'Unknown';
      const flag = country?.flag_emoji || '🌍';

      console.log(`[tick] Job ${totalChecks}/${dueJobs.length}: country=${countryCode} city=${cityName} category=${categoryName}`);

      const checkResult = await checkTlscontactAvailability(
        countryCode, cityName, categoryName, tlsEmail, tlsPassword,
      );

      const durationMs = Date.now() - startTime;
      const phase = (checkResult.appointment_details?.phase as string) || 'unknown';
      const loginStatus = checkResult.appointment_details?.login_status as number | undefined;
      console.log(`[check] ${countryCode}/${cityName}/${categoryName}: available=${checkResult.appointment_available} status=${checkResult.blocked_reason || (checkResult.error ? 'error' : 'ok')} phase=${phase} loginStatus=${loginStatus ?? 'n/a'} duration=${durationMs}ms`);
      if (checkResult.error) {
        console.log(`[check] Error detail: ${checkResult.error}`);
      }

      // Determine run status honestly:
      // - Only 'success'/'no_slot' when we actually reached the dashboard
      // - Network errors and unexpected errors map to 'error', NOT 'no_slot'
      // - 'no_slot' means: login succeeded, dashboard reached, no slots found
      let runStatus: string;
      const isNetworkError = checkResult.error && (
        checkResult.error.includes('dns error') ||
        checkResult.error.includes('Name or service not known') ||
        checkResult.error.includes('error sending request') ||
        checkResult.error.includes('connection refused') ||
        checkResult.error.includes('timeout') ||
        checkResult.error.includes('All TLScontact URLs returned non-OK status')
      );
      const isCloudflareBlocked = checkResult.blocked_reason === 'access_denied' &&
        !!checkResult.appointment_details?.cloudflare_blocked;
      const isLoginFailure = checkResult.blocked_reason === 'login_failed';
      // A genuine "no slot" result only occurs when:
      // 1. No blocked_reason (not Cloudflare/CAPTCHA/MFA/login)
      // 2. No error (no network/timeout/worker failure)
      // 3. No appointment found
      // 4. We actually reached the dashboard (login succeeded)
      const reachedDashboard = !checkResult.blocked_reason &&
        !checkResult.error &&
        !isNetworkError &&
        checkResult.appointment_details?.login === 'success';

      if (checkResult.blocked_reason === 'captcha') runStatus = 'blocked_captcha';
      else if (checkResult.blocked_reason === 'mfa') runStatus = 'blocked_mfa';
      else if (checkResult.blocked_reason === 'login_required') runStatus = 'login_required';
      else if (checkResult.blocked_reason === 'access_denied') runStatus = 'blocked_access';
      else if (checkResult.appointment_available) runStatus = 'success';
      else if (isLoginFailure) runStatus = 'login_failed';
      else if (reachedDashboard) runStatus = 'no_slot';
      else if (isNetworkError) runStatus = 'error';
      else if (checkResult.error) runStatus = 'error';
      else runStatus = 'error'; // Unknown outcome — never claim "no slot" without proof
      console.log(`[check] Run status: ${runStatus} (reachedDashboard=${reachedDashboard}, blocked=${checkResult.blocked_reason || 'none'}, networkError=${!!isNetworkError})`);
      // Structured log for operator diagnosis: exact failure reason per category
      console.log(`[check] SUMMARY ${countryCode}/${cityName}/${categoryName} → runStatus=${runStatus} blocked=${checkResult.blocked_reason || 'none'} reachedDashboard=${reachedDashboard} phase=${phase} loginStatus=${loginStatus ?? 'n/a'} duration=${durationMs}ms error=${checkResult.error ? checkResult.error.substring(0, 150) : 'none'}`);

      if (runId) {
        await supabase.from('monitoring_runs').update({
          status: runStatus,
          appointment_available: checkResult.appointment_available,
          appointment_details: checkResult.appointment_details,
          error_message: checkResult.error || '',
          duration_ms: durationMs,
          completed_at: new Date().toISOString(),
        }).eq('id', runId);
      }

      // Always store the error message for operator visibility, even for
      // Cloudflare blocks and network errors — the operator needs to see WHY
      const jobError = checkResult.error || '';
      const jobStatus = (runStatus === 'error') ? 'error' : 'running';

      await supabase.from('monitoring_jobs').update({
        last_run_at: nowIso,
        next_run_at: new Date(Date.now() + interval * 1000).toISOString(),
        appointment_found: checkResult.appointment_available,
        appointment_details: checkResult.appointment_details,
        last_error: jobError,
        status: jobStatus,
        updated_at: nowIso,
      }).eq('id', jobId);

      // ============================================================
      // Always update the individual appointment_statuses row for
      // this country/city/category — regardless of outcome.
      // This ensures every visa type has its own accurate
      // last_checked_at timestamp, independent of the general
      // verification counter.
      // ============================================================
      // Map to appointment_statuses — honestly:
      // 'available' = verified, slots found
      // 'not_available' = verified (login succeeded, dashboard reached), no slots
      // 'blocked_*' = access blocked by Cloudflare/CAPTCHA/MFA
      // 'login_required'/'login_failed' = credential issues
      // 'error' = network failure, timeout, or unexpected error
      // NEVER use 'unavailable' for errors — that implies a successful check
      const individualStatus = checkResult.appointment_available
        ? 'available'
        : checkResult.blocked_reason === 'captcha' ? 'blocked_captcha'
        : checkResult.blocked_reason === 'mfa' ? 'blocked_mfa'
        : checkResult.blocked_reason === 'login_required' ? 'login_required'
        : checkResult.blocked_reason === 'access_denied' ? 'blocked_access'
        : checkResult.blocked_reason === 'login_failed' ? 'login_failed'
        : reachedDashboard ? 'not_available'
        : 'error';

      // Build detailed notes for operator diagnosis: phase, HTTP status, reason
      const errorNotes = checkResult.error
        ? `[${phase}] ${checkResult.error.substring(0, 180)}`
        : checkResult.blocked_reason
        ? `[${phase}] blocked: ${checkResult.blocked_reason}${loginStatus ? ` (HTTP ${loginStatus})` : ''}`
        : reachedDashboard
        ? `[dashboard] verified — no slots found`
        : '';

      const { data: apptStatus } = await supabase
        .from('appointment_statuses')
        .select('id')
        .eq('country_id', countryId)
        .eq('city_id', cityId)
        .eq('category_id', categoryId)
        .maybeSingle();

      if (apptStatus) {
        await supabase.from('appointment_statuses').update({
          status: individualStatus,
          last_checked_at: nowIso,
          next_check_at: new Date(Date.now() + interval * 1000).toISOString(),
          notes: errorNotes,
          updated_at: nowIso,
        }).eq('id', apptStatus.id);
        console.log(`[check] Updated appointment_statuses: ${countryCode}/${cityName}/${categoryName} → ${individualStatus} at ${nowIso}`);
      } else {
        const { error: insertErr } = await supabase.from('appointment_statuses').insert({
          country_id: countryId,
          city_id: cityId,
          category_id: categoryId,
          status: individualStatus,
          last_checked_at: nowIso,
          next_check_at: new Date(Date.now() + interval * 1000).toISOString(),
          notes: errorNotes,
        });
        if (insertErr) {
          console.log(`[check] Failed to insert appointment_statuses: ${insertErr.message}`);
        } else {
          console.log(`[check] Created appointment_statuses: ${countryCode}/${cityName}/${categoryName} → ${individualStatus} at ${nowIso}`);
        }
      }

      if (checkResult.appointment_available) {
        appointmentsFound++;
        console.log(`[tick] APPOINTMENT FOUND! ${countryCode}/${cityName}/${categoryName} — sending alerts`);

        if (tgSettings?.telegram_enabled && tgSettings?.telegram_bot_token) {
          const chatIds = (tgSettings.telegram_chat_ids || '')
            .split(',')
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0 && /^\d+$/.test(s));

          for (const chatId of chatIds) {
            try {
              await sendTelegramAlert(tgSettings.telegram_bot_token, chatId, {
                flag, countryName, categoryName, cityName,
                appointmentDetails: checkResult.appointment_details,
              });
            } catch (err) {
              errors.push(`Telegram alert to ${chatId} failed: ${err instanceof Error ? err.message : 'unknown'}`);
            }
          }
        }
      }

    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      errors.push(`Job ${jobId}: ${errorMsg}`);
      console.log(`[check] Job ${jobId} crashed: ${errorMsg}`);

      if (runId) {
        await supabase.from('monitoring_runs').update({
          status: 'error',
          error_message: errorMsg,
          duration_ms: Date.now() - startTime,
          completed_at: new Date().toISOString(),
        }).eq('id', runId);
      }

      await supabase.from('monitoring_jobs').update({
        last_error: errorMsg,
        status: 'error',
        next_run_at: new Date(Date.now() + interval * 1000).toISOString(),
        updated_at: nowIso,
      }).eq('id', jobId);

      // Still update the individual appointment_statuses timestamp
      // so this visa type shows it was attempted, even on crash
      try {
        const { data: crashedAppt } = await supabase
          .from('appointment_statuses')
          .select('id')
          .eq('country_id', countryId)
          .eq('city_id', cityId)
          .eq('category_id', categoryId)
          .maybeSingle();

        if (crashedAppt) {
          await supabase.from('appointment_statuses').update({
            status: 'error',
            last_checked_at: nowIso,
            next_check_at: new Date(Date.now() + interval * 1000).toISOString(),
            notes: errorMsg.substring(0, 200),
            updated_at: nowIso,
          }).eq('id', crashedAppt.id);
          console.log(`[check] Updated appointment_statuses on crash: ${countryId}/${cityId}/${categoryId} → error`);
        }
      } catch (updateErr) {
        console.log(`[check] Failed to update appointment_statuses on crash: ${updateErr instanceof Error ? updateErr.message : 'unknown'}`);
      }
    }
  }

  const { data: currentState } = await supabase
    .from('monitoring_bot_state')
    .select('id, total_checks, total_appointments_found')
    .limit(1)
    .maybeSingle();

  if (currentState) {
    await supabase
      .from('monitoring_bot_state')
      .update({
        last_check_at: nowIso,
        next_check_at: new Date(Date.now() + interval * 1000).toISOString(),
        total_checks: (currentState.total_checks || 0) + totalChecks,
        total_appointments_found: (currentState.total_appointments_found || 0) + appointmentsFound,
        last_error: errors.length > 0 ? errors.join('; ') : '',
        updated_at: nowIso,
      })
      .eq('id', currentState.id);
  }

  console.log(`[tick] Cycle complete: checked=${totalChecks} appointments_found=${appointmentsFound} errors=${errors.length}`);
  if (errors.length > 0) {
    console.log(`[tick] Errors: ${errors.join('; ')}`);
  }

  return json({
    message: 'Tick completed',
    checked: totalChecks,
    appointments_found: appointmentsFound,
    errors: errors.length > 0 ? errors : undefined,
  }, 200);
}

// ============================================================
// TLScontact center configuration
// Maps our country code + city name to the correct TLScontact
// visa application centre (VAC) URL path.
//
// TLScontact operates two subdomains:
//   visas-fr.tlscontact.com  — France visa applications
//   visas-de.tlscontact.com  — Germany visa applications
//
// Each center has:
//   - a public VAC page at /{lang}/country/{dest}/vac/{vacPath}
//   - a login page at /{lang}/login
//   - after login, the dashboard with appointment calendar
//
// Tunisia centers:
//   France/Tunis = tnTUN2fr   France/Sfax = tnSFA2fr
//   Germany/Tunis = tnTUN2de  (no Sfax for Germany)
// ============================================================
interface TlsCenter {
  vacPath: string;     // e.g. tnTUN2fr
  site: string;        // visas-fr or visas-de
  vacUrl: string;      // public VAC info page
  loginUrl: string;    // login page
  dashboardUrl: string; // post-login dashboard (appointment booking)
  apiBaseUrl: string;  // JSON API base for appointment queries
}

function getTlscontactCenter(countryCode: string, cityName: string): TlsCenter | null {
  const city = cityName.toLowerCase();

  if (countryCode === 'FR') {
    // France visas processed via TLScontact Tunisia
    // Domain: visas-fr.tlscontact.com
    if (city === 'tunis') {
      const site = 'visas-fr.tlscontact.com';
      const vacPath = 'tnTUN2fr';
      return {
        vacPath,
        site,
        vacUrl: `https://${site}/fr-fr/country/tn/vac/${vacPath}`,
        loginUrl: `https://${site}/fr-fr/login`,
        dashboardUrl: `https://${site}/fr-fr/country/tn/vac/${vacPath}/dashboard`,
        apiBaseUrl: `https://${site}`,
      };
    }
    if (city === 'sfax') {
      const site = 'visas-fr.tlscontact.com';
      const vacPath = 'tnSFA2fr';
      return {
        vacPath,
        site,
        vacUrl: `https://${site}/fr-fr/country/tn/vac/${vacPath}`,
        loginUrl: `https://${site}/fr-fr/login`,
        dashboardUrl: `https://${site}/fr-fr/country/tn/vac/${vacPath}/dashboard`,
        apiBaseUrl: `https://${site}`,
      };
    }
  }

  if (countryCode === 'DE') {
    // Germany visas processed via TLScontact Tunisia (Tunis center only)
    // Domain: visas-de.tlscontact.com
    if (city === 'tunis' || city === 'berlin') {
      const site = 'visas-de.tlscontact.com';
      const vacPath = 'tnTUN2de';
      return {
        vacPath,
        site,
        vacUrl: `https://${site}/en-us/country/tn/vac/${vacPath}`,
        loginUrl: `https://${site}/en-us/login`,
        dashboardUrl: `https://${site}/en-us/country/tn/vac/${vacPath}/dashboard`,
        apiBaseUrl: `https://${site}`,
      };
    }
  }

  return null;
}

// ============================================================
// checkTlscontactAvailability — check TLScontact for slots
// Performs a real HTTP connection to TLScontact.
// If credentials are provided, attempts login to access the
// appointment calendar. If not, probes the public page only.
// Does NOT bypass CAPTCHA/MFA. Does NOT book appointments.
// ============================================================
interface CheckResult {
  appointment_available: boolean;
  appointment_details: Record<string, unknown>;
  blocked_reason?: 'captcha' | 'mfa' | 'login_required' | 'login_failed' | 'access_denied';
  error?: string;
}

async function checkTlscontactAvailability(
  countryCode: string,
  cityName: string,
  categoryName: string,
  tlsEmail: string,
  tlsPassword: string,
): Promise<CheckResult> {
  const center = getTlscontactCenter(countryCode, cityName);
  if (!center) {
    console.log(`[check] No TLScontact center for country=${countryCode} city=${cityName}`);
    return {
      appointment_available: false,
      appointment_details: { checked_at: new Date().toISOString() },
      error: `No TLScontact center configured for country=${countryCode} city=${cityName}`,
    };
  }

  console.log(`[check] Using center: ${center.vacPath} site=${center.site} login=${center.loginUrl}`);

  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  // Step 1: Fetch the public VAC page to verify the center is reachable.
  // This page is public (no login) and confirms the TLScontact site is up.
  let sessionCookies = '';
  let captchaDetected = false;
  let vacPageOk = false;

  try {
    const vacResp = await fetch(center.vacUrl, {
      method: 'GET',
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    sessionCookies = vacResp.headers.get('set-cookie') || '';
    console.log(`[check] VAC page: HTTP ${vacResp.status}, cookies=${sessionCookies ? 'yes' : 'no'}, url=${center.vacUrl}`);

    if (vacResp.ok) {
      vacPageOk = true;
      const vacHtml = await vacResp.text();
      if (vacHtml.includes('g-recaptcha') || vacHtml.includes('h-captcha') || vacHtml.includes('cf-turnstile')) {
        captchaDetected = true;
        console.log('[check] CAPTCHA detected on VAC page');
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to reach TLScontact VAC page';
    console.log(`[check] VAC page error: ${msg}`);
    return {
      appointment_available: false,
      appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'vac_page', url: center.vacUrl },
      error: msg,
    };
  }

  if (captchaDetected) {
    return {
      appointment_available: false,
      appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, captcha: true, phase: 'vac_page' },
      blocked_reason: 'captcha',
      error: 'CAPTCHA detected on TLScontact page. Cannot proceed automatically — manual check required.',
    };
  }

  // Step 2: Fetch the login page to get additional session cookies and check for CAPTCHA
  try {
    const loginPageResp = await fetch(center.loginUrl, {
      method: 'GET',
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        'Cookie': sessionCookies,
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    const loginPageCookies = loginPageResp.headers.get('set-cookie') || '';
    if (loginPageCookies) {
      sessionCookies = [sessionCookies, loginPageCookies].filter(c => c).join('; ');
    }
    console.log(`[check] Login page: HTTP ${loginPageResp.status}, cookies=${loginPageCookies ? 'yes' : 'no'}`);

    if (loginPageResp.ok) {
      const loginPageHtml = await loginPageResp.text();
      if (loginPageHtml.includes('g-recaptcha') || loginPageHtml.includes('h-captcha') || loginPageHtml.includes('cf-turnstile')) {
        captchaDetected = true;
        console.log('[check] CAPTCHA detected on login page');
      }
      // Extract any CSRF token or hidden form field from the login page
      const csrfMatch = loginPageHtml.match(/name=["'](?:_csrf|csrf_token|_token|authenticity_token)["']\s+value=["']([^"']+)["']/i);
      if (csrfMatch) {
        console.log(`[check] Found CSRF token on login page`);
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to reach TLScontact login page';
    console.log(`[check] Login page error: ${msg}`);
    return {
      appointment_available: false,
      appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'login_page', url: center.loginUrl, vac_page_ok: vacPageOk },
      error: msg,
    };
  }

  if (captchaDetected) {
    return {
      appointment_available: false,
      appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, captcha: true, phase: 'login_page' },
      blocked_reason: 'captcha',
      error: 'CAPTCHA detected on TLScontact login page. Cannot proceed automatically — manual check required.',
    };
  }

  // Step 3: If no credentials, report login_required
  if (!tlsEmail || !tlsPassword) {
    console.log('[check] No TLScontact credentials configured — returning login_required');
    return {
      appointment_available: false,
      appointment_details: {
        checked_at: new Date().toISOString(),
        center: center.vacPath,
        vac_page_reachable: vacPageOk,
        login_page_reachable: true,
      },
      blocked_reason: 'login_required',
      error: 'TLScontact credentials not configured. Set TLSCONTACT_EMAIL and TLSCONTACT_PASSWORD edge function secrets.',
    };
  }

  // Step 4: Check if the Cloudflare Worker (Browser Run) is configured.
  // TLScontact uses Cloudflare bot protection that blocks automated POST requests
  // with HTTP 403. A real browser (via Cloudflare Worker + Browser Run) is required
  // to solve the Cloudflare JavaScript challenge and perform login.
  // See: cloudflare-worker/src/index.ts and MONITORING_DEPLOYMENT.md
  const workerUrl = Deno.env.get('CLOUDFLARE_WORKER_URL') || '';
  const workerToken = Deno.env.get('CLOUDFLARE_WORKER_TOKEN') || '';

  if (workerUrl && workerToken) {
    // Route through the Cloudflare Worker which uses a real browser
    console.log(`[check] Cloudflare Worker configured — routing through Worker at ${workerUrl}`);
    try {
      const workerResp = await fetch(`${workerUrl}/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${workerToken}`,
        },
        body: JSON.stringify({
          email: tlsEmail,
          password: tlsPassword,
          country_code: countryCode,
          city_name: cityName,
          category_name: categoryName,
          tlscontact_site: center.loginUrl,
        }),
        signal: AbortSignal.timeout(90000), // Browser rendering takes time
      });

      if (workerResp.ok) {
        const workerResult = await workerResp.json() as CheckResult;
        console.log(`[check] Worker result: available=${workerResult.appointment_available} blocked=${workerResult.blocked_reason || 'none'} error=${workerResult.error || 'none'}`);
        return workerResult;
      } else {
        const errBody = await workerResp.text();
        console.log(`[check] Worker returned HTTP ${workerResp.status}: ${errBody.substring(0, 200)}`);
        return {
          appointment_available: false,
          appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'worker', worker_status: workerResp.status },
          error: `Cloudflare Worker returned HTTP ${workerResp.status}`,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to call Cloudflare Worker';
      console.log(`[check] Worker exception: ${msg}`);
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'worker' },
        error: msg,
      };
    }
  }

  // Step 5: No Cloudflare Worker configured — attempt direct login.
  // This will likely fail with 403 due to Cloudflare bot protection on POST.
  // We still try because TLScontact may not always have Cloudflare enabled.
  try {
    console.log(`[check] No Cloudflare Worker configured — attempting direct login POST to ${center.loginUrl}`);
    const loginResp = await fetch(center.loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        'Origin': `https://${center.site}`,
        'Referer': center.loginUrl,
        'Cookie': sessionCookies,
      },
      body: new URLSearchParams({
        email: tlsEmail,
        password: tlsPassword,
      }).toString(),
      redirect: 'manual',
      signal: AbortSignal.timeout(20000),
    });

    const loginSetCookie = loginResp.headers.get('set-cookie') || '';
    const allCookies = [sessionCookies, loginSetCookie].filter(c => c).join('; ');
    const loginStatus = loginResp.status;
    const loginBody = await loginResp.text();
    console.log(`[check] Login response: HTTP ${loginStatus}, body length=${loginBody.length}, cookies=${loginSetCookie ? 'yes' : 'no'}`);

    // HTTP 403 = Cloudflare bot protection blocking the POST
    if (loginStatus === 403) {
      console.log('[check] 403 from TLScontact — Cloudflare bot protection blocking direct POST');
      return {
        appointment_available: false,
        appointment_details: {
          checked_at: new Date().toISOString(),
          center: center.vacPath,
          phase: 'login',
          login_status: 403,
          vac_page_reachable: vacPageOk,
          cloudflare_blocked: true,
        },
        blocked_reason: 'access_denied',
        error: 'TLScontact returned HTTP 403 — Cloudflare bot protection is blocking automated login. Deploy the Cloudflare Worker with Browser Run to enable real browser-based checking. See MONITORING_DEPLOYMENT.md.',
      };
    }

    // Check for security block
    if (loginBody.includes('TLScontact | Security Notice') || loginBody.includes('Please try connecting again later')) {
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'login', login_status: loginStatus },
        blocked_reason: 'access_denied',
        error: 'TLScontact security block detected. Try again later or check manually.',
      };
    }

    // Check for CAPTCHA on login response
    if (loginBody.includes('g-recaptcha') || loginBody.includes('h-captcha') || loginBody.includes('cf-turnstile')) {
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'login' },
        blocked_reason: 'captcha',
        error: 'CAPTCHA required on TLScontact login. Cannot proceed automatically.',
      };
    }

    // Login success: 302 redirect (to dashboard) or 200 with dashboard content.
    const isRedirect = loginStatus >= 300 && loginStatus < 400;
    const hasAppContent = loginBody.includes('dashboard') || loginBody.includes('appointment') ||
      loginBody.includes('prendre rendez-vous') || loginBody.includes('book') ||
      loginBody.includes('Take an appointment') || loginBody.includes('Prendre un rendez-vous');
    console.log(`[check] Login result: redirect=${isRedirect} hasAppContent=${hasAppContent} status=${loginStatus}`);

    if (isRedirect || (loginStatus === 200 && hasAppContent)) {
      console.log('[check] Login succeeded — fetching dashboard page');
      const dashResp = await fetch(center.dashboardUrl, {
        method: 'GET',
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
          'Cookie': allCookies,
          'Referer': center.loginUrl,
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });

      if (dashResp.ok) {
        const dashBody = await dashResp.text();
        console.log(`[check] Dashboard: HTTP ${dashResp.status}, body length=${dashBody.length}`);

        if (dashBody.includes('TLScontact | Security Notice') || dashBody.includes('Please try connecting again later')) {
          return {
            appointment_available: false,
            appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'dashboard' },
            blocked_reason: 'access_denied',
            error: 'TLScontact security block on dashboard. Try again later.',
          };
        }

        if (dashBody.includes('g-recaptcha') || dashBody.includes('h-captcha') || dashBody.includes('cf-turnstile')) {
          return {
            appointment_available: false,
            appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'dashboard' },
            blocked_reason: 'captcha',
            error: 'CAPTCHA on dashboard page. Manual check required.',
          };
        }

        const hasSlots = checkHtmlForAvailability(dashBody, categoryName);
        const slotDetails = extractSlotDetails(dashBody);
        console.log(`[check] Dashboard parsed: hasSlots=${hasSlots} slotCount=${slotDetails.length} pageSize=${dashBody.length}`);

        return {
          appointment_available: hasSlots,
          appointment_details: {
            checked_at: new Date().toISOString(),
            center: center.vacPath,
            login: 'success',
            dashboard_url: center.dashboardUrl,
            country: countryCode,
            city: cityName,
            category: categoryName,
            slots: slotDetails,
            page_size: dashBody.length,
          },
        };
      } else {
        console.log(`[check] Dashboard returned HTTP ${dashResp.status}`);
        return {
          appointment_available: false,
          appointment_details: {
            checked_at: new Date().toISOString(),
            center: center.vacPath,
            login: 'success',
            dashboard_status: dashResp.status,
          },
          error: `Dashboard page returned HTTP ${dashResp.status}`,
        };
      }
    }

    // Login failed — credentials rejected
    if (loginStatus === 200 && !hasAppContent) {
      console.log('[check] Login failed — credentials rejected by TLScontact');
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'login', login_status: loginStatus },
        blocked_reason: 'login_failed',
        error: 'TLScontact login failed — credentials rejected. Verify TLSCONTACT_EMAIL and TLSCONTACT_PASSWORD are correct for the TLScontact Tunisia portal.',
      };
    }

    return {
      appointment_available: false,
      appointment_details: {
        checked_at: new Date().toISOString(),
        center: center.vacPath,
        login_status: loginStatus,
        phase: 'login',
      },
      error: `TLScontact login returned unexpected status ${loginStatus}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed during TLScontact login/check';
    console.log(`[check] Login exception: ${msg}`);
    return {
      appointment_available: false,
      appointment_details: { checked_at: new Date().toISOString(), center: center.vacPath, phase: 'login' },
      error: msg,
    };
  }
}

function checkHtmlForAvailability(html: string, categoryName: string): boolean {
  const lowerHtml = html.toLowerCase();

  const availabilityPatterns = [
    'class="available"',
    'class="slot-available"',
    'class="day available"',
    'data-available="true"',
    'appointment available',
    'créneau disponible',
    'disponibilité',
    'rdv disponible',
    'prendre rendez-vous',
    'slot open',
    'book appointment',
    'data-slot',
    'calendar__day--available',
  ];

  for (const pattern of availabilityPatterns) {
    if (lowerHtml.includes(pattern.toLowerCase())) return true;
  }

  if (lowerHtml.includes(categoryName.toLowerCase()) && lowerHtml.includes('prendre rendez-vous')) {
    return true;
  }

  return false;
}

function extractSlotDetails(html: string): Record<string, unknown>[] {
  const slots: Record<string, unknown>[] = [];
  const datePattern = /data-date="([^"]+)"/g;
  const timePattern = /data-time="([^"]+)"/g;
  const dates: string[] = [];
  const times: string[] = [];

  let match;
  while ((match = datePattern.exec(html)) !== null) dates.push(match[1]);
  while ((match = timePattern.exec(html)) !== null) times.push(match[1]);

  const maxLen = Math.max(dates.length, times.length);
  for (let i = 0; i < maxLen; i++) {
    slots.push({ date: dates[i] || '', time: times[i] || '' });
  }

  return slots;
}

// ============================================================
// sendTelegramAlert — send a real appointment alert via Telegram
// ============================================================
async function sendTelegramAlert(
  botToken: string,
  chatId: string,
  data: {
    flag: string;
    countryName: string;
    categoryName: string;
    cityName: string;
    appointmentDetails: Record<string, unknown>;
  },
): Promise<void> {
  const details = data.appointmentDetails;
  const slots = Array.isArray(details.slots) ? details.slots : [];
  const firstSlot = slots.length > 0 ? slots[0] as Record<string, unknown> : null;
  const center = (details.center as string) || '';

  const alertTitle = data.countryName === 'Germany'
    ? `${data.flag} Visa Alert — ${data.countryName}`
    : `${data.flag} Tunisia Visa Alert — ${data.countryName}`;

  const lines: string[] = [
    alertTitle,
    '',
    '✅ Nouveau rendez-vous disponible !',
    `📌 Catégorie: ${data.categoryName}`,
  ];

  if (firstSlot) {
    if (firstSlot.date) lines.push(`📅 Date: ${firstSlot.date}`);
    if (firstSlot.time) lines.push(`🕒 Heure: ${firstSlot.time}`);
  } else {
    const checkedAt = details.checked_at as string;
    if (checkedAt) {
      lines.push(`📅 Détecté le: ${new Date(checkedAt).toLocaleDateString('fr-FR')}`);
    }
  }

  lines.push(`📍 Centre: TLScontact ${data.cityName}${center ? ` (${center})` : ''}`);
  lines.push('');
  lines.push('Connectez-vous rapidement sur TLScontact pour réserver votre créneau.');
  lines.push(`🔗 https://${data.countryName === 'Germany' ? 'visas-de' : 'visas-fr'}.tlscontact.com`);
  lines.push('');
  lines.push('━ ━ ━ ━ ━ ━ ━ ━ ━ ━');
  lines.push('🤖 Alerte automatique envoyée par le robot de surveillance.');

  const messageText = lines.join('\n');

  const tgResponse = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageText,
        parse_mode: 'HTML',
      }),
    },
  );

  if (!tgResponse.ok) {
    const err = await tgResponse.json().catch(() => ({}));
    throw new Error(`Telegram API error: ${err.description || tgResponse.statusText}`);
  }
}

function json(data: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
