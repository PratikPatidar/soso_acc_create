# Gmail IMAP Setup for Automatic OTP Fetching

## Quick Setup Steps:

### 1. Enable App Passwords in Gmail:
1. Go to [Google Account Settings](https://myaccount.google.com/)
2. Click "Security" → "2-Step Verification" 
3. Scroll down to "App passwords"
4. Generate a new app password for "Mail"
5. Copy the 16-character password

### 2. Update Email Config:
1. Open `email-config.js`
2. Replace `your_gmail_app_password` with the app password you generated
3. Save the file

### 3. Run the Script:
```bash
npm install
node index.js
```

## The script will now:
- ✅ **Automatically connect** to Gmail via IMAP
- ✅ **Fetch OTP codes** from verification emails  
- ✅ **Save OTP** to verification_code.txt
- ✅ **Complete registration** without manual intervention

## Troubleshooting:
- Make sure 2-Step Verification is enabled in Gmail
- Use App Password, not your regular Gmail password
- Check that IMAP is enabled in Gmail settings
