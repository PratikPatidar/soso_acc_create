// Password generation utilities

/**
 * Generate a secure random password
 * Requirements: At least 1 lowercase, 1 uppercase, 1 number, 1 symbol
 */
export function generateSecurePassword(length = 12) {
  console.log('\n' + '='.repeat(70));
  console.log('🔐 GENERATING SECURE PASSWORD');
  console.log('='.repeat(70));
  
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*';
  
  console.log('📊 Password length:', length);
  console.log('🔢 Character set size:', lowercase.length + uppercase.length + numbers.length + symbols.length);
  
  let password = '';
  
  // Ensure at least one character from each category
  password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
  password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
  password += numbers.charAt(Math.floor(Math.random() * numbers.length));
  password += symbols.charAt(Math.floor(Math.random() * symbols.length));
  
  // Fill remaining characters
  const allChars = lowercase + uppercase + numbers + symbols;
  for (let i = 4; i < length; i++) {
    password += allChars.charAt(Math.floor(Math.random() * allChars.length));
  }
  
  // Shuffle the password
  password = password.split('').sort(() => Math.random() - 0.5).join('');
  
  console.log('✅ Secure password generated successfully');
  console.log('='.repeat(70));
  
  return password;
}

/**
 * Generate a username
 */
export function generateUsername(prefix = 'User') {
  console.log('\n' + '='.repeat(70));
  console.log('👤 GENERATING USERNAME');
  console.log('='.repeat(70));
  
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  const username = `${prefix}_${timestamp}_${random}`;
  
  console.log('🕰️ Timestamp:', timestamp);
  console.log('🎲 Random number:', random);
  console.log('👤 Generated username:', username);
  console.log('✅ Username generated successfully');
  console.log('='.repeat(70));
  
  return username;
}
