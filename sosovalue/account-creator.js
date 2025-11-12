// Main account creation orchestrator
// console.log('Script started');
import { loadTokens } from './token-manager-3rdparty.js';
import { loadProxies, loadEmails, getVerificationCode, loadSuccessAccounts, saveSuccessAccounts, saveTokens } from './file-utils.js';
import { sendVerifyCode, registerAccount, checkEmailIsRegister } from './api-client.js';
import { generateSecurePassword, generateUsername } from './password-utils.js';
import { validateProxy } from './utils/proxy-validator-util.js';
import { fetchTempMailOTP } from './temp-mail-fetcher/index.js';
import { startBrowserSession, solveTurnstile, closeBrowserSession } from './browser-session.js';
import { log, warn } from './logger.js';
import { loadConfig } from './config.js';
import fs from 'fs/promises';

const config = loadConfig();

/**
 * Delay helper function
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Process a single account registration
 */
export async function processAccount(email, proxy, successAccounts) {
  // console.log('\n' + '='.repeat(70));
  // console.log('🚀 PROCESSING ACCOUNT - STRICT PROXY MODE');
  // console.log('='.repeat(70));
  // console.log('📧 Processing email:', email);
  // console.log('🌐 Using proxy:', proxy ? proxy.substring(0, 30) + '...' : 'NO PROXY - WILL FAIL');
  // console.log('📊 Max retries:', config.ACCOUNT.MAX_BUSY_RETRIES);
  // console.log('='.repeat(70));
  
  let busyRetryCount = 0;
  let currentProxy = proxy;
  let currentEmail = email;

  // Generate account details
  const password = generateSecurePassword();
  const username = generateUsername();
  
  // console.log(`👤 Username: ${username}`);
  // console.log(`🔐 Password: ${password}`);

  // Get invitation code from pool
  const invitationCodes = config.ACCOUNT.INVITATION_CODES || [config.ACCOUNT.INVITATION_CODE];
  let invitationCode = invitationCodes[Math.floor(Math.random() * invitationCodes.length)];
  log(`🔗 Using invitation code: ${invitationCode}`);

  // Start browser session with proxy and extract cookies + (re)token
  let browser = null, context = null, page = null;
  let cookieString = '';
  let turnstileToken = null;
  let extraHeaders = {};
  let verifySent = false;
  try {
    ({ browser, context, page } = await startBrowserSession(proxy));
    const tk = await solveTurnstile(page, proxy);
    cookieString = tk.cookieString || '';
    // Prefer browser-derived token, fallback to Anti-Captcha
    turnstileToken = tk.token;
    if (!turnstileToken) {
      const tokens = await loadTokens(proxy, false);
      turnstileToken = tokens['generated_token'] || tokens['cf-turnstile-response'] || Object.values(tokens)[0];
    }
    if (!turnstileToken) {
      console.error('❌ No valid Turnstile token found!');
      return null;
    }
    // Store for later calls
    extraHeaders = cookieString ? { cookie: cookieString } : {};
    // Step 0: Check if email is already registered
    const checkResult = await checkEmailIsRegister(email);
    if (checkResult?.data?.data === false) return null;
    // Step 1: Send verification code via same session headers
    const verifyResult = await sendVerifyCode(email, password, username, turnstileToken, proxy, extraHeaders);
    if (!verifyResult.success) {
      console.error(`❌ Failed to send verification code:`, verifyResult.error);
      return null;
    }
    verifySent = true;
  } catch (e) {
    console.log('⚠️ Browser flow failed. Strict mode: aborting without fallback:', e.message);
    return null;
  }
  
  // console.log('🎯 Selected token type:', turnstileToken === tokens['generated_token'] ? 'generated_token' : turnstileToken === tokens['cf-turnstile-response'] ? 'cf-turnstile-response' : 'first_available');
  
  if (!turnstileToken) {
    console.error('❌ No valid Anti-Captcha token found!');
    return null;
  }

  // Cleanup browser
  try { if (browser) await closeBrowserSession(browser); } catch {}

  // Continue to OTP phase (verification already sent above)

  // Do NOT re-send verification if already sent
  if (!verifySent) {
    const verifyResult2 = await sendVerifyCode(email, password, username, turnstileToken, proxy, extraHeaders);
    if (!verifyResult2.success) return null;
    console.log(`✅ Verification code sent successfully!`);
  } else {
    console.log(`✅ Verification code sent successfully!`);
  }

  // Step 2: Wait for OTP email
  console.log(`⏳ Waiting for OTP email (${config.ACCOUNT.WAIT_FOR_OTP_SECONDS} seconds)...`);
  await delay(config.ACCOUNT.WAIT_FOR_OTP_SECONDS * 1000);

  // Step 2.5: Automatically fetch OTP from email using IMAP
  console.log('\n' + '='.repeat(70));
  console.log('🤖 INITIATING AUTOMATIC OTP FETCH');
  console.log('='.repeat(70));
  console.log('📬 Email target:', email);
  console.log('🔄 Method: IMAP Auto-Fetch');
  console.log('='.repeat(70));
  
  let otp = null;
  
  try {
    // Prefer temp‑mail fetcher first
    otp = await fetchTempMailOTP(email, 60);
    if (!otp) {
      // Import the OTP fetcher
      const { fetchOTPFromEmail } = await import('./auto-otp-fetcher.js');
      otp = await fetchOTPFromEmail(email, 45000); // Wait up to 45 seconds
    }

    console.log('\n' + '🎆'.repeat(35));
    console.log('✅ AUTOMATIC OTP FETCH SUCCESSFUL!');
    console.log('🔢 Retrieved Code:', otp);
    console.log('🎆'.repeat(35) + '\n');

  } catch (error) {
    console.log('\n' + '='.repeat(70));
    console.log('⚠️ AUTOMATIC OTP FETCH FAILED');
    console.log('='.repeat(70));
    console.log('🚨 Error:', error.message);
    console.log('🚫 Strict mode: aborting without manual OTP fallback');
    console.log('='.repeat(70));
    return null;
  }

  // Step 3: Final check — strict mode (no manual fallback)
  if (!otp) {
    console.log('🚫 No OTP retrieved via automatic methods. Aborting in strict mode.');
    return null;
  }

  console.log(`📱 Using OTP code: ${otp}`);

  // Human-like delay before registration (20–60s)
  const humanDelayMs = 20000 + Math.floor(Math.random() * 40000);
  log(`⏳ Human-like delay before registration: ${Math.round(humanDelayMs/1000)}s`);
  await delay(humanDelayMs);

  // Step 4: Register account with busy-retry rotation
  console.log('📝 Starting account registration...');
  console.log('📊 Registration data:', { email, username, otp, invitationCode });

  let registerResult = null;
  let busyAttempts = 0;
  const maxBusy = config.ACCOUNT.MAX_BUSY_RETRIES || 0;

  do {
    registerResult = await registerAccount(email, password, username, otp, invitationCode, proxy, extraHeaders || {});
    console.log('🎯 Registration response:', registerResult.success ? '✅ Success' : '❌ Failed');
    if (registerResult.data) {
      console.log('📋 Response data:', registerResult.data);
    }

    // Parse code from string response if present
    let responseCode = null;
    if (registerResult?.data) {
      const responseStr = registerResult.data.toString();
      const codeMatch = responseStr.match(/code=([^,\)]+)/);
      responseCode = codeMatch ? parseInt(codeMatch[1]) : null;
    }

    // On server busy (code=1): rotate proxy + token + invite and backoff, then retry
    if (responseCode === 1 && busyAttempts < maxBusy) {
      busyAttempts++;
      const allProxies = await loadProxies();
      const altPool = allProxies.filter(p => p && p.trim() && p !== proxy);
      if (altPool.length > 0) {
        proxy = altPool[Math.floor(Math.random() * altPool.length)];
        log(`🔄 BUSY detected: rotating proxy to ${proxy.substring(0,30)}...`);
      }
      const tokens = await loadTokens(proxy, false);
      const turnstileToken = tokens['generated_token'] || tokens['cf-turnstile-response'] || Object.values(tokens)[0];
      invitationCode = invitationCodes[Math.floor(Math.random() * invitationCodes.length)];
      const backoff = 120000 + Math.floor(Math.random() * 60000);
      log(`⏳ Backoff ${Math.round(backoff/1000)}s before retry (${busyAttempts}/${maxBusy})`);
      await delay(Math.ceil(backoff/1000));
      continue;
    }
    break;
  } while (busyAttempts <= maxBusy);
  
  // This is now handled above in the connection failure section

  // Handle connection failures first
  if (!registerResult.success) {
    console.error('❌ Registration failed due to connection error:', registerResult.error);
    
    // If registration failed due to aborted request, will get fresh Anti-Captcha token
    if (registerResult.error?.code === 40063 || (typeof registerResult.error === 'string' && registerResult.error.includes('aborted'))) {
      console.error('🔄 Registration aborted. Will get fresh Anti-Captcha token for next attempt...');
    }
    
    return null;
  }
  
  // Parse the response data properly for successful requests
  let responseCode = null;
  let responseMsg = null;
  
  if (registerResult.data) {
    const responseStr = registerResult.data.toString();
    console.log('📋 Raw response:', responseStr);
    
    // Parse R(code=1, msg=System is currently busy...) format
    const codeMatch = responseStr.match(/code=([^,\)]+)/);
    const msgMatch = responseStr.match(/msg=([^,\)]+)/);
    
    responseCode = codeMatch ? parseInt(codeMatch[1]) : null;
    responseMsg = msgMatch ? msgMatch[1] : responseStr;
    
    console.log('📊 Parsed code:', responseCode);
    console.log('💬 Parsed message:', responseMsg);
  }
  
  if (responseCode !== 0 && responseCode !== null) {
    console.error(`❌ Registration failed with code ${responseCode}:`, responseMsg);
    
    // NO BYPASSES - Simple failure handling
    if (responseMsg && responseMsg.includes('System is currently busy')) {
      console.log('\n' + '='.repeat(70));
      console.log('🚫 SERVER BUSY - NO BYPASS ATTEMPTS');
      console.log('='.repeat(70));
      console.log('❌ Server is busy. Failing without bypass attempts.');
      console.log('💡 Use different proxy/email in next run.');
      return null;
    }
    
    // Other errors - also fail without bypass
    console.log('❌ Registration failed. No bypass attempts.');
    return null;
  }

  // Check for successful registration - ONLY if we get code=0 or success response
  if (responseCode === 0 || (responseCode === null && registerResult.data && !registerResult.data.includes('code=1'))) {
    console.log('✅ REGISTRATION TRULY SUCCESSFUL!');
    
    // Show real registration response data
    console.log('\n' + '='.repeat(70));
    console.log('📊 REGISTRATION RESPONSE DATA');
    console.log('='.repeat(70));
    console.log('📧 Email:', email);
    console.log('👤 Username:', username);
    console.log('🔐 Password:', password);
    console.log('🌐 Proxy:', proxy || 'Direct Connection');
    
    if (registerResult.data) {
      console.log('\n📋 Raw Response:');
      console.log(registerResult.data);
      
      // Try to parse JSON response if it's a string
      try {
        const responseData = typeof registerResult.data === 'string' 
          ? JSON.parse(registerResult.data) 
          : registerResult.data;
          
        console.log('\n✅ Parsed Response Data:');
        console.log(JSON.stringify(responseData, null, 2));
        
        if (responseData.data) {
          console.log('\n🎯 Account Details:');
          console.log('🆔 User ID:', responseData.data.userId || 'N/A');
          console.log('🔄 Refresh Token:', responseData.data.refreshToken || 'N/A');
          console.log('🎫 Invitation Code:', responseData.data.invitationCode || 'N/A');
        }
      } catch (e) {
        console.log('\n📄 Response (String):');
        console.log(registerResult.data);
      }
    }
    console.log('='.repeat(70));
  } else {
    console.log(`❌ Registration failed for ${email}`);
    console.log(`🚫 Response Code: ${responseCode}`);
    console.log(`🚫 Message: ${responseMsg}`);
    return null;
  }

  // Step 5: Save success - ONLY reached if truly successful
  console.log(`🎉 SUCCESS! Account ${email} registered successfully!`);
  
  const accountData = {
    email,
    password,
    username,
    proxy: proxy || 'Direct',
    refreshToken: registerResult.data?.data?.refreshToken || 'N/A',
    invitationCode: registerResult.data?.data?.invitationCode || 'N/A',
    userId: registerResult.data?.data?.userId || 'N/A',
    timestamp: new Date().toISOString()
  };

  console.log(`🎉 Account Details:`);
  console.log(`   User ID: ${accountData.userId}`);
  console.log(`   Invitation Code: ${accountData.invitationCode}`);
  console.log(`   Refresh Token: ${accountData.refreshToken.substring(0, 30)}...`);

  return accountData;
}

/**
 * Main execution function
 */
async function main() {
  console.log('Main function entered');
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🚀 SoSoValue Account Creator`);
  console.log(`${'='.repeat(70)}\n`);

  try {
    // Load resources
    console.log('📂 Loading resources...\n');
    const proxies = await loadProxies();
    const emails = await loadEmails();
    let successAccounts = await loadSuccessAccounts();

    // Validate
    if (emails.length === 0) {
      console.error('❌ No emails found. Exiting.');
      return;
    }

    const accountsToProcess = Math.min(emails.length, config.ACCOUNT.MAX_ACCOUNTS_PER_RUN);
    
    console.log(`\n📊 Configuration:`);
    console.log(`   Emails available: ${emails.length}`);
    console.log(`   Proxies available: ${proxies.length}`);
    console.log(`   Accounts to process: ${accountsToProcess}`);
    log(`   Using proxies: ${config.ACCOUNT.USE_PROXIES ? 'Yes' : 'No (Direct connection)'}`);
    console.log(`   Invitation code: ${config.ACCOUNT.INVITATION_CODE}\n`);

    // Process accounts with dynamic proxy selection
    let selectedProxy = null;
    let proxyIndex = 0;
    
    // Function to get next working proxy (random selection)
    async function getNextWorkingProxy() {
      const proxies = await loadProxies();
      const maxRetries = config.ACCOUNT.MAX_PROXY_RETRIES || 100;
      console.log(`🔍 DEBUG: MAX_PROXY_RETRIES from config = ${config.ACCOUNT.MAX_PROXY_RETRIES}`);
      console.log(`🔍 DEBUG: maxRetries value = ${maxRetries}`);
      const testCount = Math.min(proxies.length, maxRetries);
      
      console.log(`🔍 Testing up to ${testCount} proxies (random selection)...`);
      
      // Shuffle proxies for random selection
      const shuffledProxies = [...proxies].sort(() => Math.random() - 0.5);
      
      for (let i = 0; i < testCount; i++) {
        const proxy = shuffledProxies[i];
        console.log(`🔎 Testing proxy ${i + 1}/${testCount}: ${proxy.substring(0, 30)}...`);
        
        if (await validateProxy(proxy)) {
          console.log(`✅ Proxy validated successfully: ${proxy.substring(0, 30)}...`);
          return proxy;
        } else {
          console.log(`❌ Proxy failed validation: ${proxy.substring(0, 30)}...`);
        }
      }
      
      console.log(`❌ No working proxies found after testing ${testCount} proxies.`);
      return null;
    }
    // Create array of available email indices
    const availableIndices = Array.from({length: emails.length}, (_, i) => i);
    
    for (let i = 0; i < accountsToProcess; i++) {
      // Select random email index
      const randomIndex = Math.floor(Math.random() * availableIndices.length);
      const emailIndex = availableIndices.splice(randomIndex, 1)[0]; // Remove used index
      
      // Extract email string from object format
      const emailObj = emails[emailIndex];
      const email = typeof emailObj === 'object' ? emailObj.email : emailObj;
      
      console.log('\n' + '='.repeat(70));
      console.log('🎲 RANDOM EMAIL SELECTION');
      console.log('='.repeat(70));
      console.log('📧 Selected email:', email);
      console.log('📊 Email index:', emailIndex, 'of', emails.length);
      console.log('🎯 Connection: Residential Proxy');
      console.log('='.repeat(70));
      
      // Get a fresh working proxy for each attempt
      selectedProxy = await getNextWorkingProxy();
      if (!selectedProxy) {
        if (config.ACCOUNT.FALLBACK_TO_DIRECT) {
          console.log('\n' + '='.repeat(70));
          console.log('🔄 PROXY FALLBACK - All proxies failed');
          console.log('='.repeat(70));
          console.log('❌ All proxies failed authentication (407 error)');
          console.log('🔄 Falling back to direct connection...');
          console.log('📧 Processing email with direct connection:', email);
          console.log('='.repeat(70));
          selectedProxy = null; // Use direct connection
        } else {
          console.log('❌ No working proxies available. Skipping this email...');
          continue;
        }
      }
      
      const result = await processAccount(email, selectedProxy, successAccounts);
      
      if (result) {
        successAccounts.push(result);
        await saveSuccessAccounts(successAccounts);
      }

      // Delay between accounts (except for the last one)
      if (i < accountsToProcess - 1) {
        console.log(`\n⏳ Waiting ${config.ACCOUNT.DELAY_BETWEEN_ACCOUNTS_SECONDS} seconds before next account...`);
        await delay(config.ACCOUNT.DELAY_BETWEEN_ACCOUNTS_SECONDS * 1000);
      }
    }

    // Summary
    console.log(`\n${'='.repeat(70)}`);
    console.log(`🏁 Account Creation Complete!`);
    console.log(`${'='.repeat(70)}`);
    console.log(`   Total processed: ${accountsToProcess}`);
    console.log(`   Successful: ${successAccounts.length}`);
    console.log(`   Failed: ${accountsToProcess - successAccounts.filter((acc, idx) => idx >= successAccounts.length - accountsToProcess).length}`);
    console.log(`\n💡 Run again later to process more accounts and avoid rate limiting.`);
    console.log(`${'='.repeat(70)}\n`);

  } catch (error) {
    console.error('\n❌ Fatal error:', error.message);
    console.error(error.stack);
  }
}

// Run if executed directly
console.log('Calling main()...');
main().catch(console.error);

process.on('unhandledRejection', (reason, p) => {
  console.error('Unhandled Rejection:', reason);
});

export { main };
