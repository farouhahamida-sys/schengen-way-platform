/**
 * Cloudflare Worker — TLScontact appointment checker
 *
 * Uses the official Cloudflare Browser Rendering binding (@cloudflare/puppeteer)
 * to drive a real headless Chromium instance that can pass Cloudflare bot
 * protection on TLScontact's login pages.
 *
 * SECURITY:
 * - Credentials are received via POST body, used in-memory only, NEVER logged.
 * - The worker returns ONLY appointment availability + details — never credentials.
 * - If a CAPTCHA or MFA challenge is encountered, the worker returns a
 *   blocked_reason and does NOT attempt to bypass it.
 * - This worker performs READ-ONLY checks. It does NOT book appointments.
 *
 * DEPLOYMENT:
 *   npm install
 *   npx wrangler secret put AUTH_TOKEN
 *   npx wrangler deploy
 *
 * Required wrangler.toml binding:
 *   [browser]
 *   binding = "MYBROWSER"
 *
 * Required secrets:
 *   AUTH_TOKEN — bearer token that the Supabase edge function sends to authenticate
 *
 * No BROWSER_RUN_TOKEN or external API token is needed — the browser binding
 * is provisioned by the Cloudflare Workers Paid plan and accessed via env.MYBROWSER.
 */

import puppeteer, { type Page } from "@cloudflare/puppeteer";

// ============================================================
// Types
// ============================================================

interface CheckRequest {
  email: string;
  password: string;
  country_code: string;
  city_name: string;
  category_name: string;
  tlscontact_site: string;
}

interface CheckResult {
  appointment_available: boolean;
  appointment_details: Record<string, unknown>;
  blocked_reason?: "captcha" | "mfa" | "login_failed" | "access_denied";
  screenshot_url?: string;
  error?: string;
}

interface Env {
  MYBROWSER: Fetcher;
  AUTH_TOKEN: string;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// ============================================================
// Worker entry point
// ============================================================

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 200, headers: corsHeaders });
    }

    // Authenticate the request
    const authHeader = request.headers.get("Authorization") || "";
    const expectedToken = env.AUTH_TOKEN || "";

    if (expectedToken && authHeader !== `Bearer ${expectedToken}`) {
      console.log("[worker] Unauthorized request — token mismatch");
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const url = new URL(request.url);

    if (url.pathname === "/check" && request.method === "POST") {
      return handleCheck(request, env);
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse(
        { status: "ok", browser_binding: "configured", timestamp: new Date().toISOString() },
        200,
      );
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
} satisfies ExportedHandler<Env>;

// ============================================================
// /check handler
// ============================================================

async function handleCheck(request: Request, env: Env): Promise<Response> {
  let body: CheckRequest;
  try {
    body = (await request.json()) as CheckRequest;
  } catch {
    console.log("[worker] Invalid JSON body received");
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (!body.email || !body.password || !body.tlscontact_site) {
    console.log("[worker] Missing required fields in request");
    return jsonResponse({ error: "Missing required fields (email, password, tlscontact_site)" }, 400);
  }

  console.log(`[worker] Check request: country=${body.country_code} city=${body.city_name} category=${body.category_name}`);
  console.log(`[worker] Login URL: ${body.tlscontact_site}`);

  try {
    const result = await performCheck(body, env);
    console.log(`[worker] Check complete: available=${result.appointment_available} blocked=${result.blocked_reason || "none"} error=${result.error ? "yes" : "no"}`);
    return jsonResponse(result as unknown as Record<string, unknown>, 200);
  } catch (err) {
    // NEVER include credentials in error messages
    const msg = err instanceof Error ? err.message : "Unknown error during check";
    console.log(`[worker] Check failed with exception: ${msg}`);
    return jsonResponse(
      {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "exception" },
        error: msg,
      } as unknown as Record<string, unknown>,
      200,
    );
  }
}

// ============================================================
// performCheck — drive a real browser session through TLScontact
//
// Uses the official Cloudflare Browser Rendering binding via
// @cloudflare/puppeteer. The binding (env.MYBROWSER) provides a
// DevTools endpoint to a dedicated headless Chromium instance
// provisioned by the Workers Paid plan.
//
// Steps:
// 1. Launch browser via puppeteer.launch(env.MYBROWSER)
// 2. Navigate to the TLScontact login page
// 3. Wait for the page to settle (Cloudflare challenge auto-resolves in real browser)
// 4. Check for CAPTCHA — if present, return blocked (do NOT bypass)
// 5. Fill email + password fields using multiple selector strategies
// 6. Click the submit button
// 7. Wait for navigation (login result)
// 8. Check for login errors / MFA challenges
// 9. Navigate to the appointment calendar / dashboard
// 10. Check for available appointment slots
// 11. Take a screenshot for evidence
// 12. Close the browser and return the result
// ============================================================

async function performCheck(body: CheckRequest, env: Env): Promise<CheckResult> {
  const checkedAt = new Date().toISOString();
  console.log("[browser] Launching headless Chromium via Cloudflare Browser binding...");

  const browser = await puppeteer.launch(env.MYBROWSER);
  let page: Page;

  try {
    page = await browser.newPage();

    // Set a realistic viewport and user agent
    await page.setViewport({ width: 1366, height: 768 });
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    );

    // ============================================================
    // Step 1: Navigate to the TLScontact login page
    // ============================================================
    console.log(`[browser] Navigating to login page: ${body.tlscontact_site}`);
    await page.goto(body.tlscontact_site, { waitUntil: "networkidle2", timeout: 30000 });

    const pageTitle = await page.title();
    console.log(`[browser] Page loaded — title: "${pageTitle}", URL: ${page.url()}`);

    // Wait a moment for any Cloudflare challenge to auto-resolve
    // In a real browser, Cloudflare's JS challenge runs and passes automatically
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Check if we're still on a Cloudflare challenge page
    const cloudflareChallenge = await page.evaluate(() => {
      const body = document.body;
      if (!body) return false;
      const text = body.textContent || "";
      return (
        text.includes("Checking your browser") ||
        text.includes("Please wait while we verify") ||
        text.includes("cf-challenge") ||
        !!document.querySelector("#cf-challenge-running, .cf-browser-verification")
      );
    });

    if (cloudflareChallenge) {
      console.log("[browser] Cloudflare challenge detected — waiting for auto-resolution...");
      // Wait up to 15 more seconds for the challenge to resolve
      try {
        await page.waitForNavigation({ waitUntil: "networkidle2", timeout: 15000 });
        console.log(`[browser] Challenge resolved — now at: ${page.url()}`);
      } catch {
        console.log("[browser] Cloudflare challenge did not resolve within timeout");
        return {
          appointment_available: false,
          appointment_details: { checked_at: new Date().toISOString(), phase: "cloudflare_challenge", page_title: pageTitle },
          blocked_reason: "access_denied",
          error: "Cloudflare challenge did not resolve automatically. The site may require manual verification.",
        };
      }
    }

    // ============================================================
    // Step 2: Check for CAPTCHA on the login page — do NOT bypass
    // ============================================================
    const captchaSelectors = [
      ".g-recaptcha",
      'iframe[src*="recaptcha"]',
      ".h-captcha",
      'iframe[src*="hcaptcha"]',
      ".cf-turnstile",
      'iframe[src*="turnstile"]',
    ];
    const captchaPresent = await page.evaluate((selectors: string[]) => {
      return selectors.some((s) => !!document.querySelector(s));
    }, captchaSelectors);

    if (captchaPresent) {
      console.log("[browser] CAPTCHA detected on login page — returning blocked, NOT bypassing");
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "login_captcha", page_title: pageTitle },
        blocked_reason: "captcha",
        error: "CAPTCHA detected on TLScontact login page. Manual intervention required.",
      };
    }

    // ============================================================
    // Step 3: Find and fill the email field
    // ============================================================
    console.log("[browser] Looking for email input field...");
    const emailSelectors = [
      'input[type="email"]',
      'input[name="email"]',
      "#email",
      'input[id*="email" i]',
      'input[placeholder*="email" i]',
      'input[name*="email" i]',
      "input.form-control:first-of-type",
    ];

    let emailFilled = false;
    for (const selector of emailSelectors) {
      try {
        const el = await page.$(selector);
        if (el) {
          await el.click({ clickCount: 3 });
          await el.type(body.email, { delay: 50 });
          emailFilled = true;
          console.log(`[browser] Email filled via selector: ${selector}`);
          break;
        }
      } catch {
        // try next selector
      }
    }

    if (!emailFilled) {
      // Try evaluating in-page as a fallback
      emailFilled = await page.evaluate((email: string) => {
        const inputs = Array.from(document.querySelectorAll('input[type="text"], input[type="email"]')) as HTMLInputElement[];
        const emailInput = inputs.find((i) => {
          const name = (i.name || "").toLowerCase();
          const id = (i.id || "").toLowerCase();
          const placeholder = (i.getAttribute("placeholder") || "").toLowerCase();
          return name.includes("email") || id.includes("email") || placeholder.includes("email") || name.includes("mail");
        });
        if (emailInput) {
          emailInput.value = email;
          emailInput.dispatchEvent(new Event("input", { bubbles: true }));
          emailInput.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
        return false;
      }, body.email);

      if (emailFilled) {
        console.log("[browser] Email filled via evaluate fallback");
      }
    }

    if (!emailFilled) {
      console.log("[browser] Could not find email input field on login page");
      const screenshot = await takeScreenshot(page);
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "email_field_not_found", page_title: pageTitle, page_url: page.url(), screenshot_captured: !!screenshot },
        error: "Could not locate the email input field on the TLScontact login page. The page structure may have changed.",
      };
    }

    // ============================================================
    // Step 4: Find and fill the password field
    // ============================================================
    console.log("[browser] Looking for password input field...");
    const passwordSelectors = [
      'input[type="password"]',
      'input[name="password"]',
      "#password",
      'input[id*="password" i]',
      'input[name*="password" i]',
      'input[placeholder*="password" i]',
    ];

    let passwordFilled = false;
    for (const selector of passwordSelectors) {
      try {
        const el = await page.$(selector);
        if (el) {
          await el.click({ clickCount: 3 });
          await el.type(body.password, { delay: 50 });
          passwordFilled = true;
          console.log(`[browser] Password filled via selector: ${selector}`);
          break;
        }
      } catch {
        // try next selector
      }
    }

    if (!passwordFilled) {
      console.log("[browser] Could not find password input field on login page");
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "password_field_not_found", page_title: pageTitle, page_url: page.url() },
        error: "Could not locate the password input field on the TLScontact login page.",
      };
    }

    // ============================================================
    // Step 5: Click the submit / login button
    // ============================================================
    console.log("[browser] Looking for submit button...");
    const submitSelectors = [
      'button[type="submit"]',
      'input[type="submit"]',
      "#submit",
      'button[id*="submit" i]',
      'button[name*="submit" i]',
      'button[class*="btn-primary"]',
      'input[class*="btn-primary"]',
      'button:has-text("Sign in")',
      'button:has-text("Log in")',
      'button:has-text("Se connecter")',
      'a:has-text("Se connecter")',
      'a[class*="btn-primary"]',
    ];

    let clicked = false;
    for (const selector of submitSelectors) {
      try {
        // Puppeteer doesn't support :has-text() — use evaluate for text-based matching
        if (selector.includes(":has-text(")) {
          const textMatch = selector.match(/:has-text\("([^"]+)"\)/);
          if (textMatch) {
            const buttonText = textMatch[1];
            const found = await page.evaluate((text: string) => {
              const buttons = Array.from(document.querySelectorAll("button, a, input[type='submit']")) as HTMLElement[];
              const btn = buttons.find((b) => (b.textContent || "").trim().toLowerCase().includes(text.toLowerCase()));
              if (btn) {
                btn.click();
                return true;
              }
              return false;
            }, buttonText);
            if (found) {
              clicked = true;
              console.log(`[browser] Submit clicked via text match: "${buttonText}"`);
              break;
            }
          }
        } else {
          const el = await page.$(selector);
          if (el) {
            await el.click();
            clicked = true;
            console.log(`[browser] Submit clicked via selector: ${selector}`);
            break;
          }
        }
      } catch {
        // try next selector
      }
    }

    if (!clicked) {
      // Fallback: submit the form directly
      console.log("[browser] No submit button found — trying form.submit()");
      const formSubmitted = await page.evaluate(() => {
        const form = document.querySelector("form");
        if (form) {
          form.submit();
          return true;
        }
        return false;
      });
      if (formSubmitted) {
        clicked = true;
        console.log("[browser] Form submitted via form.submit()");
      }
    }

    if (!clicked) {
      console.log("[browser] Could not find or click any submit button");
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "submit_button_not_found", page_title: pageTitle, page_url: page.url() },
        error: "Could not locate a submit button on the TLScontact login page.",
      };
    }

    // ============================================================
    // Step 6: Wait for navigation after login
    // ============================================================
    console.log("[browser] Waiting for post-login navigation...");
    try {
      await page.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 });
    } catch {
      // Maybe login failed in-page without navigation, or it's a SPA
      console.log("[browser] No navigation occurred after submit — checking current page state");
    }

    const postLoginUrl = page.url();
    const postLoginTitle = await page.title();
    console.log(`[browser] Post-login — URL: ${postLoginUrl}, title: "${postLoginTitle}"`);

    // ============================================================
    // Step 7: Check for login error messages
    // ============================================================
    const loginError = await page.evaluate(() => {
      const errorSelectors = [
        ".error",
        ".alert-danger",
        ".alert-error",
        '[class*="error"]',
        '[class*="alert"]',
        ".form-error",
        ".invalid-feedback",
      ];
      for (const sel of errorSelectors) {
        const el = document.querySelector(sel) as HTMLElement | null;
        if (el && el.offsetParent !== null) {
          const text = (el.textContent || "").trim();
          if (text.length > 0 && text.length < 300) {
            return text;
          }
        }
      }
      return null;
    });

    if (loginError) {
      console.log(`[browser] Login error detected: "${loginError}"`);
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "login_error", page_url: postLoginUrl, error_message: loginError },
        blocked_reason: "login_failed",
        error: `TLScontact login failed: ${loginError}`,
      };
    }

    // ============================================================
    // Step 8: Check for MFA challenge — do NOT bypass
    // ============================================================
    const mfaPresent = await page.evaluate(() => {
      const mfaSelectors = [
        '[class*="mfa" i]',
        '[class*="otp" i]',
        '[class*="two-factor" i]',
        '[class*="twofactor" i]',
        'input[name*="code" i]',
        'input[name*="otp" i]',
        'input[placeholder*="code" i]',
      ];
      return mfaSelectors.some((s) => !!document.querySelector(s));
    });

    if (mfaPresent) {
      console.log("[browser] MFA challenge detected — returning blocked, NOT bypassing");
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "mfa", page_url: postLoginUrl },
        blocked_reason: "mfa",
        error: "MFA/2FA challenge detected on TLScontact. Manual intervention required.",
      };
    }

    // ============================================================
    // Step 9: Check if we're actually logged in
    // Look for indicators that we're on a dashboard / account page
    // ============================================================
    const pageText = await page.evaluate(() => document.body?.textContent || "");

    const isOnLoginPage = postLoginUrl.includes("/login") || pageTitle.toLowerCase().includes("login");
    const hasDashboardIndicators =
      postLoginUrl.includes("dashboard") ||
      postLoginUrl.includes("account") ||
      postLoginUrl.includes("home") ||
      pageText.includes("prendre rendez-vous") ||
      pageText.includes("Prendre un rendez-vous") ||
      pageText.includes("Book an appointment") ||
      pageText.includes("Take an appointment") ||
      pageText.includes("My applications") ||
      pageText.includes("Mes demandes");

    if (isOnLoginPage && !hasDashboardIndicators) {
      console.log("[browser] Still on login page after submit — login likely failed");
      return {
        appointment_available: false,
        appointment_details: { checked_at: new Date().toISOString(), phase: "login_still_on_login_page", page_url: postLoginUrl, page_title: postLoginTitle },
        blocked_reason: "login_failed",
        error: "TLScontact login did not succeed — still on login page after submit. Verify credentials are correct.",
      };
    }

    console.log(`[browser] Login appears successful — now at ${postLoginUrl}`);

    // ============================================================
    // Step 10: Navigate to the appointment calendar if not already there
    // ============================================================
    if (!postLoginUrl.includes("dashboard") && !postLoginUrl.includes("appointment")) {
      console.log("[browser] Looking for appointment/calendar link on dashboard...");
      const navigatedToCalendar = await page.evaluate(() => {
        const linkSelectors = [
          'a[href*="appointment" i]',
          'a[href*="calendar" i]',
          'a[href*="dashboard" i]',
          'a:has(span:contains("appointment"))',
          'a:has(span:contains("rendez-vous"))',
        ];
        // Also search by text content
        const allLinks = Array.from(document.querySelectorAll("a")) as HTMLAnchorElement[];
        const calendarLink = allLinks.find((a) => {
          const text = (a.textContent || "").toLowerCase();
          const href = (a.href || "").toLowerCase();
          return (
            text.includes("prendre rendez-vous") ||
            text.includes("book an appointment") ||
            text.includes("take an appointment") ||
            text.includes("appointment") ||
            href.includes("appointment") ||
            href.includes("calendar") ||
            href.includes("dashboard")
          );
        });
        if (calendarLink) {
          calendarLink.click();
          return true;
        }
        return false;
      });

      if (navigatedToCalendar) {
        console.log("[browser] Clicked calendar/appointment link — waiting for navigation");
        try {
          await page.waitForNavigation({ waitUntil: "networkidle2", timeout: 15000 });
        } catch {
          console.log("[browser] Navigation after calendar click timed out — continuing with current page");
        }
      } else {
        console.log("[browser] No calendar link found — checking current page for availability");
      }
    }

    // ============================================================
    // Step 11: Check for available appointment slots on the calendar
    // ============================================================
    console.log("[browser] Checking page for available appointment slots...");
    const currentUrl = page.url();
    const currentTitle = await page.title();
    console.log(`[browser] Calendar page — URL: ${currentUrl}, title: "${currentTitle}"`);

    // Wait for calendar elements to load
    try {
      await page.waitForSelector(
        '.calendar, [class*="calendar"], [class*="slot"], [class*="appointment"], .available-dates, [id*="calendar"]',
        { timeout: 10000 },
      );
    } catch {
      console.log("[browser] No calendar elements found via selector — checking page content");
    }

    // Extract availability data from the page
    const availabilityData = await page.evaluate((category: string) => {
      // Strategy 1: Look for elements with "available" in class name
      const availableElements = document.querySelectorAll(
        '[class*="available"]:not([class*="unavailable"]), .slot-available, .day.available, [data-available="true"]',
      );

      // Strategy 2: Look for table cells or divs that represent open slots
      const slotElements = document.querySelectorAll(
        'td.available, .calendar-day.available, .appointment-slot.available, [class*="slot"][class*="open"]',
      );

      // Strategy 3: Look for any clickable date/slot elements
      const clickableDates = document.querySelectorAll(
        '[data-date][class*="available"], [data-day][class*="available"], .calendar__day--available',
      );

      const allSlots = new Set<Record<string, unknown>>();

      const extractFromElements = (els: NodeListOf<Element>) => {
        els.forEach((el: Element) => {
          const text = (el.textContent || "").trim();
          const dateAttr = el.getAttribute("data-date") || el.getAttribute("data-day") || "";
          const timeAttr = el.getAttribute("data-time") || "";
          const href = el.tagName === "A" ? (el as HTMLAnchorElement).href : "";
          allSlots.add({
            text: text.substring(0, 100),
            date: dateAttr,
            time: timeAttr,
            href: href,
          });
        });
      };

      extractFromElements(availableElements);
      extractFromElements(slotElements);
      extractFromElements(clickableDates);

      // Also check the page text for general availability indicators
      const pageText = (document.body?.textContent || "").toLowerCase();
      const hasAvailabilityText =
        pageText.includes("créneau disponible") ||
        pageText.includes("slot available") ||
        pageText.includes("appointment available") ||
        pageText.includes("disponibilité") ||
        (pageText.includes(category.toLowerCase()) && pageText.includes("prendre rendez-vous"));

      return {
        slots: Array.from(allSlots),
        has_availability_text: hasAvailabilityText,
        total_available_elements: availableElements.length + slotElements.length + clickableDates.length,
      };
    }, body.category_name);

    console.log(
      `[browser] Availability check: slots_found=${availabilityData.slots.length} ` +
        `available_elements=${availabilityData.total_available_elements} ` +
        `has_availability_text=${availabilityData.has_availability_text}`,
    );

    const appointmentAvailable =
      availabilityData.slots.length > 0 ||
      availabilityData.has_availability_text ||
      availabilityData.total_available_elements > 0;

    // ============================================================
    // Step 12: Take a screenshot for evidence
    // ============================================================
    let screenshotBase64: string | undefined;
    try {
      screenshotBase64 = await page.screenshot({ encoding: "base64", fullPage: false });
      console.log(`[browser] Screenshot captured (${screenshotBase64 ? screenshotBase64.length : 0} bytes base64)`);
    } catch (err) {
      console.log(`[browser] Screenshot failed: ${err instanceof Error ? err.message : "unknown"}`);
    }

    return {
      appointment_available: appointmentAvailable,
      appointment_details: {
        slots: availabilityData.slots,
        category: body.category_name,
        country: body.country_code,
        city: body.city_name,
        checked_at: checkedAt,
        calendar_url: currentUrl,
        page_title: currentTitle,
        available_element_count: availabilityData.total_available_elements,
        has_availability_text: availabilityData.has_availability_text,
      },
      screenshot_url: screenshotBase64 ? `data:image/png;base64,${screenshotBase64.substring(0, 100)}...` : undefined,
    };
  } finally {
    // Always close the browser to free resources
    try {
      await browser.close();
      console.log("[browser] Browser session closed");
    } catch (err) {
      console.log(`[browser] Failed to close browser: ${err instanceof Error ? err.message : "unknown"}`);
    }
  }
}

// ============================================================
// Helper: take a screenshot and return base64
// ============================================================

async function takeScreenshot(page: Page): Promise<string | undefined> {
  try {
    const screenshot = await page.screenshot({ encoding: "base64", fullPage: false });
    return screenshot as string;
  } catch {
    return undefined;
  }
}

// ============================================================
// Helper: JSON response with CORS headers
// ============================================================

function jsonResponse(data: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
