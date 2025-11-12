// File utilities for reading/writing data
import fs from 'fs/promises';
import { loadConfig } from './config.js';

const config = loadConfig();

/**
 * Load proxies from file
 */
export async function loadProxies() {
  console.log('\n' + '='.repeat(70));
  console.log('🌐 LOADING PROXY LIST');
  console.log('='.repeat(70));
  console.log('📂 Proxy file:', config.FILES.PROXIES);
  
  try {
    const data = await fs.readFile(config.FILES.PROXIES, 'utf-8');
    const proxies = data.split('\n').filter(line => line.trim() !== '');
    console.log('✅ Successfully loaded', proxies.length, 'proxies');
    console.log('='.repeat(70));
    return proxies;
  } catch (error) {
    console.log('❌ Error loading proxies:', error.message);
    console.log('='.repeat(70));
    return [];
  }
}

/**
 * Load emails from JSON file
 */
export async function loadEmails() {
  console.log('\n' + '='.repeat(70));
  console.log('📧 LOADING EMAIL LIST');
  console.log('='.repeat(70));
  console.log('📂 Email file:', config.FILES.EMAILS);
  
  try {
    const data = await fs.readFile(config.FILES.EMAILS, 'utf-8');
    const emails = JSON.parse(data);
    const emailArray = Array.isArray(emails) ? emails : [];
    console.log('✅ Successfully loaded', emailArray.length, 'emails');
    console.log('='.repeat(70));
    return emailArray;
  } catch (error) {
    console.log('❌ Error loading emails:', error.message);
    console.log('='.repeat(70));
    return [];
  }
}

/**
 * Load Cloudflare turnstile tokens
 */
export async function loadTokens() {
  console.log('\n' + '='.repeat(70));
  console.log('🔑 LOADING CLOUDFLARE TOKENS');
  console.log('='.repeat(70));
  console.log('📂 Token file:', config.FILES.TOKENS);
  
  try {
    const data = await fs.readFile(config.FILES.TOKENS, 'utf-8');
    const tokens = JSON.parse(data);
    
    console.log('📊 Available token types:', Object.keys(tokens));
    
    if (Object.keys(tokens).length === 0) {
      console.log('❌ No tokens found in file');
      console.log('='.repeat(70));
      throw new Error('Missing Cloudflare tokens');
    }
    
    console.log('✅ Successfully loaded tokens');
    console.log('='.repeat(70));
    return tokens;
  } catch (error) {
    console.log('❌ Error loading tokens:', error.message);
    console.log('='.repeat(70));
    throw error;
  }
}

/**
 * Get verification code from file
 */
export async function getVerificationCode() {
  console.log('\n' + '='.repeat(70));
  console.log('📝 LOADING VERIFICATION CODE');
  console.log('='.repeat(70));
  console.log('📂 Verification code file:', config.FILES.VERIFICATION_CODE);
  
  try {
    const code = await fs.readFile(config.FILES.VERIFICATION_CODE, 'utf-8');
    const trimmedCode = code.trim();
    
    if (!trimmedCode) {
      console.log('❌ Verification code file is empty!');
      console.log('='.repeat(70));
      console.error('💡 Please add the 6-digit OTP code to verification_code.txt');
      return null;
    }
    
    console.log('✅ Successfully loaded verification code');
    console.log('='.repeat(70));
    return trimmedCode;
  } catch (error) {
    console.log('❌ Error loading verification code:', error.message);
    console.log('='.repeat(70));
    console.error('💡 Please create verification_code.txt and add the 6-digit OTP');
    return null;
  }
}

/**
 * Load existing success accounts
 */
export async function loadSuccessAccounts() {
  console.log('\n' + '='.repeat(70));
  console.log('📈 LOADING SUCCESS ACCOUNTS');
  console.log('='.repeat(70));
  console.log('📂 Success accounts file:', config.FILES.SUCCESS_ACCOUNTS);
  
  try {
    const data = await fs.readFile(config.FILES.SUCCESS_ACCOUNTS, 'utf-8');
    const accounts = JSON.parse(data);
    console.log('✅ Successfully loaded', accounts.length, 'success accounts');
    console.log('='.repeat(70));
    return accounts;
  } catch (error) {
    console.log('❌ Error loading success accounts:', error.message);
    console.log('='.repeat(70));
    return [];
  }
}

/**
 * Save success accounts
 */
export async function saveSuccessAccounts(accounts) {
  console.log('\n' + '='.repeat(70));
  console.log('💾 SAVING SUCCESS ACCOUNTS');
  console.log('='.repeat(70));
  console.log('📂 Saving to:', config.FILES.SUCCESS_ACCOUNTS);
  console.log('📊 Account count:', accounts.length);
  
  try {
    await fs.writeFile(
      config.FILES.SUCCESS_ACCOUNTS,
      JSON.stringify(accounts, null, 2)
    );
    console.log('✅ Success accounts saved successfully');
    console.log('='.repeat(70));
  } catch (error) {
    console.log('❌ Error saving success accounts:', error.message);
    console.log('='.repeat(70));
  }
}

/**
 * Save fresh tokens
 */
export async function saveTokens(tokens) {
  console.log('\n' + '='.repeat(70));
  console.log('💾 SAVING TOKENS');
  console.log('='.repeat(70));
  console.log('📂 Saving to:', config.FILES.TOKENS);
  console.log('📊 Token count:', Object.keys(tokens).length);
  
  try {
    await fs.writeFile(config.FILES.TOKENS, JSON.stringify(tokens, null, 2));
    console.log('✅ Tokens saved successfully');
    console.log('='.repeat(70));
  } catch (error) {
    console.log('❌ Error saving tokens:', error.message);
    console.log('='.repeat(70));
    throw error;
  }
}
