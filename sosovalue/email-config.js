// Email configuration for IMAP OTP fetching
export const emailConfig = {
  // Gmail IMAP settings
  gmail: {
    imap: {
      user: 'w.k.r.i.sh.a.b2@gmail.com',
      password: 'bcujasuzhrgnwmai', // Gmail App Password (16 characters, no spaces)
      host: 'imap.gmail.com',
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    }
  },
  
  // Generic IMAP settings (modify as needed)
  generic: {
    imap: {
      user: 'your_email@domain.com',
      password: 'your_password',
      host: 'imap.domain.com',
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    }
  }
};

// Auto-detect email provider and return config
export function getEmailConfig(email) {
  if (email.includes('@gmail.com')) {
    return emailConfig.gmail;
  }
  // Add more providers as needed
  return emailConfig.generic;
}
