// Browser session manager for SoSoValue account creation
import { chromium } from 'playwright';
import { log, warn } from './logger.js';
import { loadConfig } from './config.js';

const config = loadConfig();

export async function startBrowserSession(proxy) {
  const proxyOptions = proxy ? {
    server: `http://${proxy}`,
    username: proxy.split('@')[0]?.split(':')[0],
    password: proxy.split('@')[0]?.split(':')[1]
  } : undefined;

  const browser = await chromium.launch({ 
    headless: false, 
    proxy: proxyOptions,
    args: ['--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    userAgent: config.USER_AGENTS[0],
    viewport: { width: 1366, height: 768 },
    locale: 'en-US',
    extraHTTPHeaders: {
      'accept-language': 'en-US,en;q=0.9',
      'accept-encoding': 'gzip, deflate, br'
    }
  });

  const page = await context.newPage();
  
  // Add stealth measures
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
  });

  log('🌐 Browser session started');
  return { browser, context, page };
}

export async function solveTurnstile(page, proxy) {
  await page.goto('https://sosovalue.com', { waitUntil: 'networkidle' });
  
  // Wait for Turnstile to be ready
  await page.waitForSelector('[data-sitekey="0x4AAAAAAA4PZrjDa5PcluqN"]', { timeout: 30000 });
  
  // Use anti-captcha service to solve Turnstile
  const { loadTokens } = await import('./token-manager-3rdparty.js');
  const tokens = await loadTokens(proxy, false);
  const turnstileToken = tokens['generated_token'] || tokens['cf-turnstile-response'] || Object.values(tokens)[0];
  
  if (!turnstileToken) {
    throw new Error('Failed to obtain Turnstile token');
  }

  // Extract cookies after Turnstile is solved
  const cookies = await page.context().cookies();
  const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ');
  
  log('🔑 Turnstile solved, token & cookies extracted');
  return { token: turnstileToken, cookieString };
}

export async function closeBrowserSession(browser) {
  await browser.close();
  log('🔒 Browser session closed');
}
