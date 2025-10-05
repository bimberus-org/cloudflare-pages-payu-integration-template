#!/usr/bin/env node

/**
 * 🧪 Test PayU Sandbox API
 * 
 * Ten skrypt testuje połączenie z PayU Sandbox i tworzy przykładowe zamówienie.
 * Użyj go aby sprawdzić czy Twoja konfiguracja PayU jest poprawna.
 * 
 * Użycie:
 *   node test-payu-sandbox.js
 */

const SANDBOX_CONFIG = {
  merchantPosId: '300746',
  clientId: '300746',
  clientSecret: '2ee86a66e5d97e3fadc400c9f19b065d',
  secondKey: 'b6ca15b0d1020e8094d9b5f8d163db54',
  apiUrl: 'https://secure.snd.payu.com'
};

async function getOAuthToken() {
  console.log('🔐 Pobieranie OAuth token...');
  
  const params = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: SANDBOX_CONFIG.clientId,
    client_secret: SANDBOX_CONFIG.clientSecret
  });

  const response = await fetch(`${SANDBOX_CONFIG.apiUrl}/pl/standard/user/oauth/authorize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: params
  });

  if (!response.ok) {
    throw new Error(`OAuth failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  console.log('✅ Token otrzymany:', data.access_token.substring(0, 20) + '...');
  return data.access_token;
}

async function createTestOrder(accessToken) {
  console.log('\n📦 Tworzenie testowego zamówienia...');
  
  const orderData = {
    notifyUrl: 'https://your-worker.workers.dev/webhook/payu',
    continueUrl: 'https://yoursite.com/payment-success',
    customerIp: '127.0.0.1',
    merchantPosId: SANDBOX_CONFIG.merchantPosId,
    description: 'Test Order #1',
    currencyCode: 'PLN',
    totalAmount: '9999', // 99.99 PLN
    buyer: {
      email: 'test@example.com',
      phone: '123456789',
      firstName: 'Jan',
      lastName: 'Testowy'
    },
    products: [
      {
        name: 'Testowy Produkt',
        unitPrice: '9999',
        quantity: '1'
      }
    ]
  };

  const response = await fetch(`${SANDBOX_CONFIG.apiUrl}/api/v2_1/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    },
    body: JSON.stringify(orderData)
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Create order failed: ${response.status}\n${error}`);
  }

  const data = await response.json();
  return data;
}

async function main() {
  console.log('╔═══════════════════════════════════════════════════════╗');
  console.log('║       🧪 PayU Sandbox API Test                       ║');
  console.log('╚═══════════════════════════════════════════════════════╝\n');
  
  try {
    // Step 1: Get OAuth token
    const token = await getOAuthToken();
    
    // Step 2: Create test order
    const order = await createTestOrder(token);
    
    console.log('\n✅ SUKCES! Zamówienie utworzone:');
    console.log('─────────────────────────────────────────────────────');
    console.log(`Order ID: ${order.orderId}`);
    console.log(`Status: ${order.status.statusCode}`);
    console.log(`\nURL płatności:`);
    console.log(`${order.redirectUri}`);
    console.log('─────────────────────────────────────────────────────');
    
    console.log('\n📝 Dane testowe karty:');
    console.log('   Numer: 4444 3333 2222 1111');
    console.log('   Data: 12/25');
    console.log('   CVV: 123');
    console.log('   3D-Secure: UNAVAILABLE');
    
    console.log('\n🌍 Możesz teraz otworzyć URL w przeglądarce i przetestować płatność!');
    
  } catch (error) {
    console.error('\n❌ BŁĄD:', error.message);
    process.exit(1);
  }
}

// Run test
main();
