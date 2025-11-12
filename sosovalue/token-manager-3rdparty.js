// anti-captcha-token-manager.js
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 2Captcha configuration - Best Turnstile support
export const TWOCAPTCHA_CONFIG = {
  clientKey: 'd3dec0ae9d5b03861195442fb2b0fdd5', // Use same API key
  siteKey: '0x4AAAAAAA4PZrjDa5PcluqN',         // CORRECT SoSoValue Turnstile site key
  pageUrl: 'https://sosovalue.com',
  maxRetries: 3,
  retryDelay: 2000,
  pollInterval: 1000,
  timeout: 60000,
  proxy: null
};

// Helper: delay function
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Helper: resolve domain to IP address
async function resolveDomainToIP(host) {
  try {
    // Use Node's DNS to resolve the domain
    const dns = await import('dns');
    const { promisify } = await import('util');
    const resolve4 = promisify(dns.resolve4);
    const ips = await resolve4(host);
    return ips[0]; // Return first IP
  } catch (err) {
    console.log(`⚠️  Could not resolve ${host} to IP:`, err.message);
    return null;
  }
}

// Helper: parse proxy string into fields Anti-Captcha expects
async function parseProxyString(proxy) {
  if (!proxy) return null;
  try {
    console.log(`🔍 DEBUG: Parsing proxy: ${proxy}`);
    let temp = proxy;
    if (!/^[a-zA-Z]+:\/\//.test(proxy)) temp = `http://${proxy}`;
    const u = new URL(temp);
    let [host, port] = u.host.split(':');

    console.log(`🔍 DEBUG: URL protocol: ${u.protocol}, host: ${u.host}, parsed host: ${host}, port: ${port}`);

    // Optional DNS resolve for domains; if it fails, still use the domain
    if (/^[a-zA-Z]/.test(host)) {
      try {
        console.log(`🔍 Resolving domain ${host} to IP for Anti-Captcha (optional)...`);
        const resolvedIP = await resolveDomainToIP(host);
        if (resolvedIP) {
          console.log(`✅ Resolved ${host} → ${resolvedIP}`);
          host = resolvedIP;
        }
      } catch {}
    }

    const result = {
      proxyType: (u.protocol.replace(':', '') || 'http').toLowerCase(),
      proxyAddress: host,
      proxyPort: Number(port),
      proxyLogin: u.username || undefined,
      proxyPassword: u.password || undefined
    };

    console.log(`🔍 DEBUG: Parsed proxy result:`, result);
    return result;
  } catch (err) {
    console.warn('⚠️  Invalid proxy string, ignoring:', proxy, err.message);
    return null;
  }
}

// Build createTask payload for Anti-Captcha
function buildCreateTaskPayload(config, parsedProxy) {
  const basePayload = {
    clientKey: config.clientKey,
    task: {
      type: "TurnstileTaskProxyless", // Anti-Captcha task type
      websiteURL: config.pageUrl,
      websiteKey: config.siteKey
    }
  };

  if (parsedProxy && parsedProxy.proxyAddress && parsedProxy.proxyPort) {
    basePayload.task.type = "TurnstileTask";
    // Anti-Captcha expects lowercase: http | https | socks4 | socks5
    basePayload.task.proxyType = (parsedProxy.proxyType || 'http').toLowerCase();
    basePayload.task.proxyAddress = parsedProxy.proxyAddress;
    basePayload.task.proxyPort = parsedProxy.proxyPort;
    if (parsedProxy.proxyLogin) {
      basePayload.task.proxyLogin = parsedProxy.proxyLogin;
      basePayload.task.proxyPassword = parsedProxy.proxyPassword;
    }
  }

  console.log(`🔍 DEBUG: Final payload being sent to Anti-Captcha:`, JSON.stringify(basePayload, null, 2));
  return basePayload;
}

// Simple POST helper with better error handling
async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  
  const text = await res.text();
  
  // Try to parse as JSON first
  try {
    const data = JSON.parse(text);
    return data;
  } catch (e) {
    // If not JSON, return raw text for debugging
    console.log('🔍 Raw response from', url, ':', text.substring(0, 200));
    throw new Error(`Invalid JSON response. Raw text: ${text.substring(0, 100)}`);
  }
}

// Solve Turnstile once
async function solveTurnstileOnce(config) {
  // Accept either a proxy string or an already-parsed object
  const parsedProxy = typeof config.proxy === 'string' || config.proxy instanceof String
    ? await parseProxyString(config.proxy)
    : (config.proxy || null);
  const payload = buildCreateTaskPayload(config, parsedProxy);

  const create = await postJson('https://api.anti-captcha.com/createTask', payload);
  if (create.errorId !== 0)
    throw new Error(`Create task failed: ${create.errorDescription}`);

  const taskId = create.taskId;
  const start = Date.now();

  while (Date.now() - start < config.timeout) {
    await new Promise(r => setTimeout(r, config.pollInterval));
    const res = await postJson('https://api.anti-captcha.com/getTaskResult', {
      clientKey: config.clientKey,
      taskId
    });

    if (res.errorId !== 0)
      throw new Error(`getTaskResult failed: ${res.errorDescription}`);

    if (res.status === 'ready') {
      const sol = res.solution || {};
      const token = sol.token || sol.gRecaptchaResponse || sol.response || null;
      if (!token) throw new Error('No token in Anti-Captcha solution');
      return token;
    }
  }
  throw new Error('Anti-Captcha timeout');
}

// Token cache to reuse tokens and conserve API funds
let cachedToken = null;
let tokenUseCount = 0;
const MAX_TOKEN_USES = 5; // Reuse token up to 5 times before getting fresh one

// Public entry
export async function loadTokens(proxy = null, forceFresh = false) {
  console.log('\n' + '='.repeat(70));
  console.log('🔑 ANTI-CAPTCHA TOKEN MANAGER');
  console.log('🎯 Source: Anti-Captcha Turnstile Solver');
  console.log('='.repeat(70));

  // Reuse cached token if available and not forced to get fresh
  if (cachedToken && !forceFresh && tokenUseCount < MAX_TOKEN_USES) {
    tokenUseCount++;
    console.log(`♻️  Reusing cached token (use ${tokenUseCount}/${MAX_TOKEN_USES})`);
    console.log('💰 Saving API funds - reusing existing token!');
    return {
      'cf-turnstile-response': cachedToken,
      'generated_token': cachedToken,
      extracted_at: new Date().toISOString(),
      source: `anti_captcha_cached_${tokenUseCount}`
    };
  }

  // Try with proxy - NO FALLBACK, proxy is mandatory
  try {
    console.log('🔄 Attempting token generation with proxy (MANDATORY)...');
    const result = await generateTokensWithProxy(proxy);
    // Cache the successful result
    cachedToken = result['cf-turnstile-response'] || result['generated_token'] || Object.values(result)[0];
    tokenUseCount = 1;
    return result;
  } catch (proxyError) {
    console.log(`❌ Proxy method failed: ${proxyError.message}`);
    console.log('🚫 NO FALLBACK - Proxy is mandatory for this operation');
    throw new Error(`Proxy is required but failed: ${proxyError.message}`);
  }
}

// Helper: extract tokens from Anti-Captcha solution
function extractTokens(solution) {
  if (!solution) {
    throw new Error('No solution provided');
  }
  
  // Anti-Captcha returns the token in the solution field
  const token = solution.solution || solution;
  
  return {
    'generated_token': token,
    'cf-turnstile-response': token
  };
}

// Helper function for token generation
async function generateTokensWithProxy(proxy) {
  const config = { ...TWOCAPTCHA_CONFIG };
  // Pass the ORIGINAL proxy string through; let the solver handle parsing.
  const proxyInput = proxy || null;

  if (proxyInput) {
    console.log('🔄 Using Anti-Captcha — proxy ENABLED');
  } else {
    console.log('🔄 Using Anti-Captcha — proxy DISABLED');
  }
  
  // Generate fresh token
  for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
    try {
      console.log(`🔄 Attempt ${attempt}/${config.maxRetries}`);
      
      const solution = await solveTurnstileOnce({ ...config, proxy: proxyInput });
      
      // Extract tokens
      const tokens = extractTokens(solution);
      console.log('✅ Solved successfully!');
      console.log('📊 Available token keys:', Object.keys(tokens));
      
      return tokens;
    } catch (err) {
      console.log(`❌ Attempt ${attempt} failed: ${err.message}`);
      if (attempt < config.maxRetries) {
        console.log(`⏳ Retrying in ${config.retryDelay/1000}s...`);
        await delay(config.retryDelay);
      } else {
        throw new Error(`All Anti-Captcha attempts failed after ${config.maxRetries} tries: ${err.message}`);
      }
    }
  }
}

// Disable manual token editing
export function addToken() {
  console.log('🚫 Manual token addition disabled.');
  return false;
}
export function listTokens() {
  return ['anti_captcha_service'];
}
export function updateToken() {
  console.log('🚫 Manual backup updates disabled.');
  return false;
}
