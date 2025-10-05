/**
 * PayU API Client dla Cloudflare Workers
 */
class PayUClient {
  constructor(env) {
    // Sprawdź czy używamy sandbox
    const useSandbox = env.PAYU_SANDBOX === 'true';
    
    if (useSandbox) {
      console.log('Using PayU SANDBOX environment');
      this.posId = env.PAYU_SANDBOX_POS_ID || env.PAYU_MERCHANT_POS_ID;
      this.clientId = env.PAYU_SANDBOX_CLIENT_ID || env.PAYU_OAUTH_CLIENT_ID;
      this.clientSecret = env.PAYU_SANDBOX_CLIENT_SECRET || env.PAYU_OAUTH_CLIENT_SECRET;
      this.signatureKey = env.PAYU_SANDBOX_MD5 || env.PAYU_SIGNATURE_KEY;
      this.apiUrl = 'https://secure.snd.payu.com/api/v2_1';
    } else {
      console.log('Using PayU PRODUCTION environment');
      this.posId = env.PAYU_MERCHANT_POS_ID;
      this.clientId = env.PAYU_OAUTH_CLIENT_ID;
      this.clientSecret = env.PAYU_OAUTH_CLIENT_SECRET;
      this.signatureKey = env.PAYU_SIGNATURE_KEY;
      this.apiUrl = 'https://secure.payu.com/api/v2_1';
    }
  }

  async getAccessToken() {
    // PayU OAuth endpoint - używamy /pl/standard/user/oauth/authorize
    const oauthUrl = this.apiUrl.replace('/api/v2_1', '') + '/pl/standard/user/oauth/authorize';

    console.log('PayU OAuth request:', {
      url: oauthUrl,
      clientId: this.clientId,
      posId: this.posId
    });

    const response = await fetch(oauthUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.clientId,
        client_secret: this.clientSecret
      })
    });

    console.log('PayU OAuth response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('PayU OAuth error:', errorText);
      throw new Error(`PayU OAuth error: ${response.status} - ${errorText.substring(0, 200)}`);
    }

    const data = await response.json();
    console.log('PayU OAuth success, got token');
    return data.access_token;
  }

  async createOrder(orderData) {
    const accessToken = await this.getAccessToken();
    
    const payuOrder = {
      notifyUrl: `${orderData.workerUrl}/webhook/payu`,  // webhook do workera
      continueUrl: `${orderData.shopUrl}/payment-success?order=${orderData.orderNumber}`,  // return do frontendu
      customerIp: orderData.customerIp || '127.0.0.1',
      merchantPosId: this.posId,
      description: `Zamówienie ${orderData.orderNumber} - ${orderData.bookTitle}`,
      currencyCode: 'PLN',
      totalAmount: Math.round(orderData.amount * 100), // grosze
      extOrderId: orderData.orderNumber.toString(),
      buyer: {
        email: orderData.email,
        firstName: orderData.name.split(' ')[0] || 'Klient',
        lastName: orderData.name.split(' ').slice(1).join(' ') || '',
        language: 'pl'
      },
      products: [{
        name: orderData.bookTitle,
        unitPrice: Math.round(orderData.amount * 100),
        quantity: 1
      }]
    };

    console.log('Creating PayU order:', {
      url: `${this.apiUrl}/orders`,
      amount: payuOrder.totalAmount,
      extOrderId: payuOrder.extOrderId,
      merchantPosId: payuOrder.merchantPosId
    });
    console.log('Full PayU order payload:', JSON.stringify(payuOrder, null, 2));

    const response = await fetch(`${this.apiUrl}/orders`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payuOrder),
      redirect: 'manual'  // Nie podążaj za redirectami - PayU zwraca 302 z JSON
    });

    console.log('PayU order response status:', response.status);
    console.log('PayU order response content-type:', response.headers.get('content-type'));

    // PayU zwraca 302 (redirect) przy sukcesie lub 201
    // Sprawdźmy najpierw status code
    if (response.status !== 201 && response.status !== 302) {
      const errorText = await response.text();
      console.error('PayU order error:', errorText.substring(0, 500));
      throw new Error(`PayU order failed: ${response.status} - ${errorText.substring(0, 200)}`);
    }

    // Spróbuj sparsować JSON
    const result = await response.json();
    console.log('PayU order created successfully:', result.orderId);
    
    return {
      success: true,
      orderId: result.orderId,
      redirectUri: result.redirectUri,
      status: result.status
    };
  }

  async verifyNotification(signature, body) {
    // W Cloudflare Workers używamy Web Crypto API zamiast Node.js crypto
    const encoder = new TextEncoder();
    const data = encoder.encode(body + this.signatureKey);
    const hashBuffer = await crypto.subtle.digest('MD5', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return signature === hash;
  }

  async getOrderStatus(orderId) {
    const accessToken = await this.getAccessToken();
    
    const response = await fetch(`${this.apiUrl}/orders/${orderId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error(`PayU get order failed: ${response.status}`);
    }

    const result = await response.json();
    return result.orders[0];
  }

  /**
   * Pobiera dostępne metody płatności
   */
}

export { PayUClient };
