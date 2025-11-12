// API client for SoSoValue requests
import axios from 'axios';
import { log, warn } from './logger.js';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import crypto from 'crypto';
import { loadConfig } from './config.js';
import { validateProxy } from './utils/proxy-validator-util.js';

const config = loadConfig();

/**
 * Check if email is already registered
 */
export async function checkEmailIsRegister(email, proxy = null) {
  console.log('\n' + '='.repeat(70));
  console.log('🔍 EMAIL REGISTRATION CHECK');
  console.log('='.repeat(70));
  console.log('📬 Checking Email:', email);
  console.log('='.repeat(70));

  const url = `${config.API.BASE_URL}${config.API.ENDPOINTS.CHECK_EMAIL}?email=${encodeURIComponent(email)}`;
  const headers = {
    'accept': 'application/json, text/plain, */*',
    'origin': 'https://sosovalue.com',
    'referer': 'https://sosovalue.com/',
    'user-agent': config.USER_AGENTS[0],
  };
  console.log('='.repeat(70));

  return await axios.post(url, null, { headers });
}

/**
 * Create proxy agent based on proxy URL
 */
function createProxyAgent(proxy) {
  // Handle residential proxy format: username:password@host:port
  if (proxy.includes('@') && !proxy.startsWith('http') && !proxy.startsWith('socks')) {
    const formattedProxy = `http://${proxy}`;
    console.log('🏠 Using residential proxy:', formattedProxy.substring(0, 30) + '...');
    return new HttpsProxyAgent(formattedProxy);
  }
  
  if (proxy.startsWith('socks4://') || proxy.startsWith('socks5://')) {
    return new SocksProxyAgent(proxy);
  }
  if (proxy.startsWith('http://') || proxy.startsWith('https://')) {
    return new HttpsProxyAgent(proxy);
  }
  return new HttpsProxyAgent('http://' + proxy);
}

/**
 * Generate request headers
 */
function generateHeaders(userAgent, additionalHeaders = {}) {
  const timestamp = Date.now().toString();
  const anonymousId = crypto.randomBytes(16).toString('hex');

  return {
    ...config.HEADERS,
    'user-agent': userAgent,
    'user-device': `Chrome/142.0.0.0#Windows/10`,
    'x-anonymous-id': anonymousId,
    'x-timestamp': timestamp,
    ...additionalHeaders
  };
}

/**
 * Make HTTP request with retry logic and proxy support
 */
export async function makeRequest(method, url, data = null, proxy = null, additionalHeaders = {}, retryCount = 0) {
  console.log('\n' + '='.repeat(70));
  console.log('🌐 MAKING REQUEST');
  console.log('='.repeat(70));
  console.log('🌐 Request URL:', url.substring(0, 100) + '...');
  console.log('='.repeat(70));

  const userAgent = config.USER_AGENTS[Math.floor(Math.random() * config.USER_AGENTS.length)];
  const headers = generateHeaders(userAgent, additionalHeaders);

  const options = {
    method,
    url,
    headers,
    data,
    timeout: config.REQUEST.TIMEOUT,
    maxRedirects: 5,
    validateStatus: function (status) {
      return status < 500; // Accept all status codes less than 500
    },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    // Add better connection settings
    httpAgent: false,
    httpsAgent: false,
    maxSockets: 1,
    keepAlive: false
  };

  // MANDATORY PROXY USAGE - throw error if no proxy
  if (!proxy) {
    throw new Error('🚫 PROXY IS MANDATORY - No proxy provided!');
  }
  
  if (!config.ACCOUNT.USE_PROXIES) {
    throw new Error('🚫 PROXY IS MANDATORY - USE_PROXIES is disabled in config!');
  }

  // Add proxy if provided and enabled
  const agent = createProxyAgent(proxy);
  if (!agent) {
    throw new Error(`🚫 PROXY IS MANDATORY - Failed to create proxy agent for: ${proxy}`);
  }
  
  options.httpsAgent = agent;
  log('✅ PROXY ENFORCED:', proxy.substring(0, 30) + '...');

  try {
    // Standard request timing - no bypasses
    log('🚀 Making request to:', url.substring(0, 100) + '...');
    const response = await axios(options);
    log(`✅ Request completed (${response.status})`);
    log('='.repeat(60));

    const isSuccess = response.status < 400 && (response.data?.code === 0 || response.data?.code === undefined);
    return { success: isSuccess, data: response.data, status: response.status };
  } catch (error) {
    console.log('⚠️ Request error occurred:', error.code || error.message);
    const msg = error.message || '';

    // NO FALLBACK, NO RETRIES - PROXY IS MANDATORY
    console.error(`❌ PROXY FAILED (${proxy}): ${msg}`);
    console.log('🚫 IMMEDIATE FAILURE - NO RETRIES, NO FALLBACKS');
    console.log('='.repeat(70));
    
    return { success: false, error: `PROXY MANDATORY - Failed immediately: ${msg}` };
  }
}

/**
 * Send verification code to email
 */
export async function sendVerifyCode(email, password, username, turnstileToken, proxy = null, extraHeaders = {}) {
  console.log('\n' + '='.repeat(70));
  console.log('📤 SENDING VERIFICATION CODE');
  console.log('='.repeat(70));
  console.log('📬 Target Email:', email);
  console.log('👤 Username:', username);
  console.log('🔐 Token Preview:', turnstileToken.substring(0, 50) + '...');
  console.log('='.repeat(70));

  console.log('🔧 Building verification code request...');

  const url = `${config.API.BASE_URL}${config.API.ENDPOINTS.SEND_VERIFY_CODE}?cf-turnstile-response=${encodeURIComponent(turnstileToken)}`;
  console.log('🌐 Request URL:', url.substring(0, 100) + '...');

  const payload = {
    password,
    rePassword: password,
    username,
    email
  };

  console.log('📦 Request payload:', {
    username,
    email,
    password: '***'
  });
  console.log('='.repeat(70));

  console.log(`📤 Sending verification code to ${email}...`);
  const result = await makeRequest('POST', url, payload, proxy, extraHeaders);
  console.log('📬 Verification response received:', result.success ? '✅' : '❌');
  console.log('='.repeat(70));

  return result;
}

/**
 * Register new account
 */
export async function registerAccount(email, password, username, verifyCode, invitationCode, proxy = null, extraHeaders = {}) {
  console.log('\n' + '='.repeat(70));
  console.log('📋 ACCOUNT REGISTRATION');
  console.log('='.repeat(70));
  console.log('📬 Email:', email);
  console.log('👤 Username:', username);
  console.log('🔢 Verify Code:', verifyCode);
  console.log('🔗 Invitation Code:', invitationCode);
  console.log('='.repeat(70));

  console.log('🔧 Building registration request...');

  const url = `${config.API.BASE_URL}${config.API.ENDPOINTS.REGISTER}`;
  console.log('🌐 Registration URL:', url);

  // Generate request signature headers
  console.log('🔐 Generating security headers...');
  const timestamp = Date.now().toString();
  const regHash = crypto.createHash('md5').update(email + timestamp).digest('hex');
  const signData = `${email}${password}${timestamp}`;
  const signHash = crypto.createHash('sha256').update(signData).digest('hex');
  console.log('🔒 Security hashes generated:', { regHash: regHash.substring(0, 10) + '...', signHash: signHash.substring(0, 10) + '...' });
  console.log('='.repeat(70));

  const additionalHeaders = {
    'x-reg': regHash,
    'x-sign': signHash,
    'channel-track-id': `soso-invite-share-${invitationCode}`,
    ...extraHeaders
  };
  console.log('📋 Additional headers:', Object.keys(additionalHeaders));

  const payload = {
    password,
    rePassword: password,
    username,
    email,
    verifyCode,
    invitationCode,
    invitationFrom: null
  };
  console.log('📦 Registration payload:', { username, email, verifyCode, invitationCode, password: '***' });

  console.log(`📝 Registering account for ${email}...`);
  const result = await makeRequest('POST', url, payload, proxy, additionalHeaders);
  console.log('🎯 Registration response received:', result.success ? '✅' : '❌');
  return result;
}
