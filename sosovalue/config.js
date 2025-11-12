// Configuration file for SoSoValue account creation
export function loadConfig() {
  return {
    // API Configuration
    API: {
      BASE_URL: 'https://gw.sosovalue.com',
      ENDPOINTS: {
        CHECK_EMAIL: '/usercenter/user/anno/checkEmailIsRegister/V2',
        SEND_VERIFY_CODE: '/usercenter/email/anno/sendRegisterVerifyCode/V2',
        REGISTER: '/usercenter/user/anno/v3/register'
      }
    },

    // File paths
    FILES: {
      PROXIES: '../proxyGenerator/working_proxies.txt',
      EMAILS: '../mutlimail_Genrator/generated_emails.json',
      TOKENS: './fresh_tokens.json',
      SUCCESS_ACCOUNTS: './success_accounts.json',
      VERIFICATION_CODE: './verification_code.txt'
    },

    // Account settings - STRICT PROXY MODE
    ACCOUNT: {
      INVITATION_CODES: [
        '3O64071M',
        '6P86G6MGS7N',
        'X7492D0Y',
        '4566B1Y6',
        '1VKVQN3P'
      ], // Pool of invitation codes to rotate
      INVITATION_CODE: '3O64071M', // Fallback for compatibility
      MAX_ACCOUNTS_PER_RUN: 3, // Reduced to avoid rate limiting
      PASSWORD_LENGTH: 12, // Secure password length
      WAIT_FOR_OTP_SECONDS: 15, // Faster OTP fetch
      DELAY_BETWEEN_ACCOUNTS_SECONDS: 60, // Increased delay to avoid rate limiting
      RANDOM_DELAY_RANGE: [30, 90], // Random delay 30-90 seconds
      // Strict proxy settings - NO BYPASSES
      USE_PROXIES: true, // Enable proxy usage
      ROTATE_PROXY_ON_BUSY: true, // Rotate proxy on server busy
      ROTATE_EMAIL_ON_BUSY: false, // No email rotation
      MAX_BUSY_RETRIES: 3, // Allow 3 retries on busy responses
      FRESH_TOKEN_ON_BUSY: true, // Get fresh token on server busy
      CONSERVE_API_FUNDS: true, // Reuse tokens to save Anti-Captcha funds
      FALLBACK_TO_DIRECT: false, // Never use direct connection - proxies only
      MAX_PROXY_RETRIES: 155 // Test all available proxies before fallback
    },

    // Request settings - NO RETRIES
    REQUEST: {
      TIMEOUT: 30000, // 30 second timeout
      MAX_RETRIES: 0, // NO RETRIES
      RETRY_DELAYS: [] // NO RETRY DELAYS
    },

    // User agents for rotation
    USER_AGENTS: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
    ],

    // Headers template
    HEADERS: {
      'accept': 'application/json, text/plain, */*',
      'accept-encoding': 'gzip, deflate, br, zstd',
      'accept-language': 'en',
      'content-type': 'application/json;charset=UTF-8',
      'origin': 'https://sosovalue.com',
      'referer': 'https://sosovalue.com/',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-site',
      'x-current-platform': 'pc'
    }
  };
}
