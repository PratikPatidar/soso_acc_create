// Proxy validation functions
import axios from 'axios';
import { log, warn } from '../logger.js';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';

function createProxyAgent(proxy) {
  // Create proxy agent based on proxy type
  let agent;
  
  if (proxy.startsWith('http://')) {
    const proxyUrl = proxy.startsWith('http://') ? proxy : `http://${proxy}`;
    agent = new HttpsProxyAgent(proxyUrl);
  } else if (proxy.startsWith('socks4://')) {
    agent = new SocksProxyAgent(proxy);
  } else if (proxy.startsWith('socks5://')) {
    agent = new SocksProxyAgent(proxy);
  } else if (proxy.includes('@') && proxy.includes(':')) {
    // Residential proxy format: username:password@host:port
    const proxyUrl = `http://${proxy}`;
    agent = new HttpsProxyAgent(proxyUrl);
    console.log('🏠 Using residential proxy format:', proxyUrl.substring(0, 50) + '...');
  } else {
    console.log('❌ Unsupported proxy format:', proxy);
    console.log('💡 Supported formats: http://, socks4://, socks5://, or username:password@host:port');
    console.log('='.repeat(70));
    return false;
  }
  return agent;
}

export async function validateProxy(proxy) {
  const TEST_URLS = [
    'https://sosovalue.com',
    'https://gw.sosovalue.com/usercenter/common/health'
  ];

  log('\n' + '='.repeat(60));
  log(' PROXY VALIDATION');
  log('='.repeat(60));
  log('🔍 Testing proxy:', proxy.substring(0, 40) + '...');

  const agent = createProxyAgent(proxy);
  if (!agent) {
    warn('Failed to create proxy agent');
    return false;
  }

  for (const testUrl of TEST_URLS) {
    try {
      const res = await axios.get(testUrl, {
        httpsAgent: agent,
        timeout: 15000,
        validateStatus: s => (s >= 200 && s < 400) || s === 401 || s === 403 // 401/403 prove reachability
      });
      log(`✅ ${testUrl} -> ${res.status}`);
    } catch (err) {
      const msg = err?.response?.status === 407 || String(err).includes('407') ? 'Proxy auth (407)' : err.message;
      warn(`❌ ${testUrl} failed: ${msg}`);
      return false;
    }
  }

  log('✅ Proxy passed all tests');
  return true;
}

export function loadProxies() {
    console.log('Loading proxies...');
    return [];
}
