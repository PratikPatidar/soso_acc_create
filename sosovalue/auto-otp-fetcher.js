// Automatic OTP fetcher using IMAP
import Imap from 'node-imap';
import { simpleParser } from 'mailparser';
import { getEmailConfig } from './email-config.js';
import fs from 'fs/promises';

/**
 * Fetch OTP from email automatically
 */
export async function fetchOTPFromEmail(email, maxWaitTime = 60000) {
  return new Promise((resolve, reject) => {
    console.log('\n' + '='.repeat(70));
    console.log('🤖 AUTOMATIC OTP FETCHER');
    console.log('='.repeat(70));
    console.log('📧 Starting automatic OTP fetch from email...');
    console.log('📬 Target email:', email);
    console.log('⏱️ Max wait time:', maxWaitTime / 1000, 'seconds');
    
    const config = getEmailConfig(email);
    const imap = new Imap(config.imap);
    
    let otpFound = false;
    const timeout = setTimeout(() => {
      if (!otpFound) {
        imap.end();
        reject(new Error('Timeout waiting for OTP email'));
      }
    }, maxWaitTime);
    
    imap.once('ready', () => {
      console.log('✅ Successfully connected to email server');
      console.log('🔍 Server:', config.imap.host + ':' + config.imap.port);
      
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          clearTimeout(timeout);
          reject(err);
          return;
        }
        
        console.log('🔍 Searching for recent emails from SoSoValue...');
        console.log('📅 Search timeframe: Last 5 minutes');
        
        // Search for recent emails from SoSoValue
        const searchCriteria = [
          'UNSEEN',
          ['FROM', 'sosovalue.com'],
          ['SINCE', new Date(Date.now() - 5 * 60 * 1000)] // Last 5 minutes
        ];
        
        imap.search(searchCriteria, (err, results) => {
          if (err) {
            console.log('🔍 Searching all recent emails...');
            // Fallback: search all recent emails
            imap.search(['UNSEEN', ['SINCE', new Date(Date.now() - 5 * 60 * 1000)]], handleSearchResults);
          } else {
            handleSearchResults(err, results);
          }
        });
        
        function handleSearchResults(err, results) {
          if (err) {
            clearTimeout(timeout);
            reject(err);
            return;
          }
          
          if (!results || results.length === 0) {
            console.log('\n' + '='.repeat(70));
            console.log('📝 No new emails found, retrying in 5 seconds...');
            console.log('⏳ Waiting for verification email to arrive...');
            console.log('='.repeat(70));
            // Wait and try again
            setTimeout(() => {
              if (!otpFound) {
                console.log('\n' + '='.repeat(70));
                console.log('🔄 Retrying email search...');
                console.log('='.repeat(70));
                imap.search(['UNSEEN'], handleSearchResults);
              }
            }, 5000);
            return;
          }
          
          console.log(`\n${'='.repeat(70)}`);
          console.log(`📨 Found ${results.length} new email(s), analyzing content for OTP...`);
          console.log('🔎 Scanning emails for 6-digit verification codes...');
          console.log('='.repeat(70));
          
          const fetch = imap.fetch(results, { bodies: '' });
          
          fetch.on('message', (msg) => {
            msg.on('body', (stream) => {
              simpleParser(stream, (err, parsed) => {
                if (err) return;
                
                const subject = parsed.subject || '';
                const text = parsed.text || '';
                const html = parsed.html || '';
                
                console.log('\n' + '='.repeat(70));
                console.log('📬 Processing email...');
                console.log('📋 Subject:', subject);
                console.log('🔍 Searching for OTP pattern in email content...');
                console.log('='.repeat(70));
                
                // Look for OTP in email content
                const otpRegex = /\b\d{6}\b/g;
                const content = text + ' ' + html;
                const matches = content.match(otpRegex);
                
                if (matches && matches.length > 0) {
                  const otp = matches[0];
                  console.log('\n' + '✨'.repeat(35));
                  console.log('🎯 OTP FOUND SUCCESSFULLY!');
                  console.log('🔢 Verification Code:', otp);
                  console.log('✨'.repeat(35));
                  
                  // Save OTP to file
                  fs.writeFile('./verification_code.txt', otp)
                    .then(() => {
                      console.log('\n' + '='.repeat(70));
                      console.log('💾 OTP automatically saved to verification_code.txt');
                      console.log('✅ IMAP OTP fetch completed successfully!');
                      console.log('='.repeat(70) + '\n');
                      otpFound = true;
                      clearTimeout(timeout);
                      imap.end();
                      resolve(otp);
                    })
                    .catch(reject);
                } else {
                  console.log('\n' + '='.repeat(70));
                  console.log('⚠️ No OTP pattern found in this email, continuing search...');
                  console.log('='.repeat(70));
                }
              });
            });
          });
          
          fetch.once('error', (err) => {
            clearTimeout(timeout);
            reject(err);
          });
        }
      });
    });
    
    imap.once('error', (err) => {
      console.log('\n❌ IMAP Connection Error:');
      console.log('🚨 Error details:', err.message);
      console.log('💡 Please check your email configuration and app password');
      console.log('='.repeat(70) + '\n');
      clearTimeout(timeout);
      reject(err);
    });
    
    imap.once('end', () => {
      console.log('\n' + '='.repeat(70));
      console.log('💪 Email connection closed gracefully');
      console.log('='.repeat(70));
    });
    
    console.log('\n' + '='.repeat(70));
    console.log('🔌 Establishing IMAP connection...');
    console.log('🌐 Connecting to ' + config.imap.host + '...');
    console.log('='.repeat(70));
    imap.connect();
  });
}
