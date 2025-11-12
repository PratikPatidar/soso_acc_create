import imap from 'node-imap';
import { log, warn } from '../logger.js';

// Simple OTP extractor from email body
function extractOTP(text) {
  const match = text.match(/\b(\d{6})\b/);
  return match ? match[1] : null;
}

// Connect to a temp‑mail IMAP server (example: maildrop.cc)
export async function fetchTempMailOTP(email, maxWait = 60) {
  const [user, domain] = email.split('@');
  const imapConfig = {
    user: email,
    password: 'any', // many temp‑mail services accept any password
    host: `imap.${domain}`,
    port: 993,
    tls: true,
    tlsOptions: { rejectUnauthorized: false }
  };

  return new Promise((resolve, reject) => {
    const imapClient = imap.create(imapConfig);
    let otp = null;
    let timer = setTimeout(() => {
      imapClient.end();
      reject(new Error('OTP not received within timeout'));
    }, maxWait * 1000);

    imapClient.once('ready', () => {
      imapClient.openBox('INBOX', false, (err) => {
        if (err) return reject(err);
        log(`📬 Watching ${email} for OTP...`);
        // Poll every 5s
        const poll = setInterval(() => {
          imapClient.search(['UNSEEN'], (err, results) => {
            if (err) return;
            if (!results.length) return;
            const fetch = imapClient.fetch(results, { bodies: 'TEXT' });
            fetch.on('message', (msg) => {
              msg.on('body', (stream) => {
                let buffer = '';
                stream.on('data', (chunk) => (buffer += chunk.toString('utf8')));
                stream.once('end', () => {
                  otp = extractOTP(buffer);
                  if (otp) {
                    clearTimeout(timer);
                    clearInterval(poll);
                    imapClient.end();
                    resolve(otp);
                  }
                });
              });
            });
          });
        }, 5000);
      });
    });

    imapClient.once('error', reject);
    imapClient.connect();
  });
}
