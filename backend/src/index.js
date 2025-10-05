/**
 * Cloudflare Worker z integracją PayU
 * Obsługuje płatności online i zapisuje zamówienia w D1
 */

import { PayUClient } from './payu-api.js';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request, env, ctx) {
    // Obsługa preflight CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 200,
        headers: corsHeaders,
      });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      switch (path) {
        case '/create-payment':
          if (request.method === 'POST') {
            return await handleCreatePayment(request, env);
          }
          break;
        
        case '/send-order':
          if (request.method === 'POST') {
            return await handleSendOrder(request, env);
          }
          break;
        
        case '/webhook/payu':
          if (request.method === 'POST') {
            return await handlePayUWebhook(request, env);
          }
          break;

        case '/payment-status':
          if (request.method === 'GET') {
            return await handlePaymentStatus(url, env);
          }
          break;
        
        case '/orders':
          if (request.method === 'GET') {
            return await handleGetOrders(env);
          }
          break;

        case '/health':
          return new Response('OK - PayU Integration Active', { 
            headers: { ...corsHeaders, 'Content-Type': 'text/plain' } 
          });

        default:
          return new Response('Not Found', { 
            status: 404, 
            headers: corsHeaders 
          });
      }
    } catch (error) {
      console.error('Worker error:', error);
      return new Response(JSON.stringify({ 
        success: false, 
        message: 'Internal server error',
        error: error.message 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response('Method not allowed', { 
      status: 405, 
      headers: corsHeaders 
    });
  },
};

/**
 * Obsługuje zamówienie z przelewem tradycyjnym
 */
async function handleSendOrder(request, env) {
  try {
    const orderData = await request.json();
    
    // Walidacja danych
    if (!orderData.name || !orderData.email || !orderData.address) {
      return new Response(JSON.stringify({
        success: false,
        message: 'Wszystkie pola są wymagane.'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Processing traditional transfer order:', orderData);

    // Zapisz zamówienie w D1 - najpierw pobierz następny numer
    const orderNumber = await getNextOrderNumber(env);
    
    await env.DB.prepare(`
      INSERT INTO orders 
      (order_number, name, email, address, book_title, quantity, grand_total, price, payment_method, payment_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).bind(
      orderNumber,
      orderData.name,
      orderData.email,
      orderData.address,
      orderData.bookTitle || 'Tamtego Mazowsza już nie ma',
      orderData.quantity,
      orderData.grand_total,
      `${orderData.quantity} szt. × 97,00 zł + 11,99 zł = ${orderData.grand_total} zł`,
      'traditional_transfer',
      'pending'
    ).run();

    console.log(`Order ${orderNumber} saved to database`);

    // Wyślij email z potwierdzeniem (jeśli Resend jest skonfigurowany)
    try {
      await sendEmailNotification(orderData, orderNumber, env);
      console.log('Email notification sent');
    } catch (emailError) {
      console.error('Email error (non-critical):', emailError);
      // Nie przerywamy - zamówienie jest zapisane
    }

    // Zwróć dane do przelewu
    return new Response(JSON.stringify({
      success: true,
      message: 'Zamówienie zostało przyjęte',
      orderNumber: orderNumber,
      transferDetails: {
        accountNumber: '52 1160 2202 0000 0001 2197 2130',
        accountHolder: 'Zolla Studio',
        amount: orderData.grand_total,
        title: `Zamówienie #${orderNumber}`,
        bankName: 'Bank Millennium'
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error handling send order:', error);
    return new Response(JSON.stringify({
      success: false,
      message: 'Wystąpił błąd podczas wysyłania zamówienia.',
      error: error.message
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

/**
 * Pobiera dostępne metody płatności z PayU
 */
/**
 * Tworzy płatność PayU i zapisuje zamówienie
 */
async function handleCreatePayment(request, env) {
  try {
    const orderData = await request.json();
    
    // Walidacja danych
    if (!orderData.name || !orderData.email || !orderData.address) {
      return new Response(JSON.stringify({
        success: false,
        message: 'Wszystkie pola są wymagane.'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generuj numer zamówienia
    const orderNumber = await getNextOrderNumber(env);
    
    // Zapisz zamówienie w D1 ze statusem oczekiwania na płatność
    const orderId = await saveOrderToD1(orderData, orderNumber, env);

    // Przygotuj dane dla PayU
    const customerIp = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
    // Używamy URL frontendu, nie workera
    const frontendUrl = 'https://zollastudio.org';
    
    const payuOrderData = {
      orderNumber: orderNumber,
      name: orderData.name,
      email: orderData.email,
      bookTitle: orderData.bookTitle || 'Tamtego Mazowsza już nie ma',
      amount: parseFloat(orderData.amount) || orderData.grand_total || 108.99,
      customerIp: customerIp,
      shopUrl: frontendUrl,
      workerUrl: new URL(request.url).origin  // URL workera dla webhook
    };

    // Utwórz płatność w PayU
    const payuClient = new PayUClient(env);
    const paymentResult = await payuClient.createOrder(payuOrderData);

    // Zaktualizuj zamówienie z danymi płatności PayU
    await env.DB.prepare(`
      UPDATE orders 
      SET payu_order_id = ?, 
          payment_url = ?,
          payment_method = 'payu',
          payment_amount = ?
      WHERE order_number = ?
    `).bind(
      paymentResult.orderId,
      paymentResult.redirectUri,
      Math.round(payuOrderData.amount * 100),
      orderNumber
    ).run();

    console.log('Payment created:', {
      orderNumber,
      orderId: paymentResult.orderId,
      redirectUri: paymentResult.redirectUri
    });

    return new Response(JSON.stringify({
      success: true,
      orderNumber: orderNumber,
      orderId: orderId,
      paymentUrl: paymentResult.redirectUri,
      payuOrderId: paymentResult.orderId
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error creating payment:', error);
    return new Response(JSON.stringify({
      success: false,
      message: 'Wystąpił błąd podczas tworzenia płatności.',
      error: error.message
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

/**
 * Webhook od PayU - powiadomienie o zmianie statusu płatności
 */
async function handlePayUWebhook(request, env) {
  try {
    const body = await request.text();
    const notification = JSON.parse(body);
    
    console.log('PayU webhook received:', notification);

    // Weryfikacja podpisu
    const signature = request.headers.get('OpenPayu-Signature');
    if (signature) {
      // TODO: Zweryfikuj podpis używając PAYU_SIGNATURE_KEY
      console.log('Signature:', signature);
    }

    const order = notification.order;
    const extOrderId = order.extOrderId; // nasz order_number
    const status = order.status;

    // Mapowanie statusów PayU na nasze statusy
    let paymentStatus = 'pending';
    if (status === 'COMPLETED') {
      paymentStatus = 'paid';
    } else if (status === 'CANCELED') {
      paymentStatus = 'cancelled';
    } else if (status === 'PENDING') {
      paymentStatus = 'pending';
    }

    // Aktualizuj status płatności w bazie
    const result = await env.DB.prepare(`
      UPDATE orders 
      SET payment_status = ?,
          paid_at = ?
      WHERE order_number = ?
    `).bind(
      paymentStatus,
      paymentStatus === 'paid' ? new Date().toISOString() : null,
      parseInt(extOrderId)
    ).run();

    console.log('Order updated:', {
      extOrderId,
      paymentStatus,
      rowsAffected: result.meta.changes
    });

    // Jeśli płatność została zrealizowana, wyślij email
    if (paymentStatus === 'paid') {
      const orderDetails = await env.DB.prepare(`
        SELECT * FROM orders WHERE order_number = ?
      `).bind(parseInt(extOrderId)).first();

      if (orderDetails) {
        await sendPaymentConfirmationEmail(orderDetails, env);
      }
    }

    return new Response('OK', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' }
    });

  } catch (error) {
    console.error('Webhook error:', error);
    return new Response('Error processing webhook', {
      status: 500,
      headers: { 'Content-Type': 'text/plain' }
    });
  }
}

/**
 * Sprawdza status płatności dla zamówienia
 */
async function handlePaymentStatus(url, env) {
  try {
    const orderNumber = url.searchParams.get('order');
    
    if (!orderNumber) {
      return new Response(JSON.stringify({
        success: false,
        message: 'Brak numeru zamówienia'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const order = await env.DB.prepare(`
      SELECT payment_status, payu_order_id, paid_at 
      FROM orders 
      WHERE order_number = ?
    `).bind(parseInt(orderNumber)).first();

    if (!order) {
      return new Response(JSON.stringify({
        success: false,
        message: 'Zamówienie nie znalezione'
      }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      status: order.payment_status,
      payuOrderId: order.payu_order_id,
      paidAt: order.paid_at
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error checking payment status:', error);
    return new Response(JSON.stringify({
      success: false,
      message: 'Błąd sprawdzania statusu płatności'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

/**
 * Pobiera listę zamówień z D1
 */
async function handleGetOrders(env) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT * FROM orders ORDER BY created_at DESC LIMIT 100
    `).all();

    return new Response(JSON.stringify({
      success: true,
      orders: results
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error getting orders:', error);
    return new Response(JSON.stringify({
      success: false,
      message: 'Błąd pobierania zamówień'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

/**
 * Zapisuje zamówienie do bazy danych D1
 */
async function saveOrderToD1(orderData, orderNumber, env) {
  const orderId = crypto.randomUUID();
  const now = new Date().toISOString();
  
  await env.DB.prepare(`
    INSERT INTO orders (
      id, order_number, name, email, address, 
      book_title, price, quantity, book_price,
      books_total, shipping_cost, grand_total,
      created_at, status, payment_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    orderId,
    orderNumber,
    orderData.name,
    orderData.email,
    orderData.address,
    orderData.bookTitle || 'Tamtego Mazowsza już nie ma',
    orderData.price || '108,99 zł',
    orderData.quantity || 1,
    orderData.book_price || 97.00,
    orderData.books_total || 97.00,
    orderData.shipping_cost || 11.99,
    orderData.grand_total || orderData.amount || 108.99,
    now,
    'pending',
    'pending'
  ).run();

  return orderId;
}

/**
 * Pobiera kolejny numer zamówienia - używa timestamp + losowy suffix dla unikalności
 * Format: YYYYMMDDHHMMSS + 3 cyfry losowe = 17 cyfr (np. 20251005143025123)
 */
async function getNextOrderNumber(env) {
  const now = new Date();
  const timestamp = now.getFullYear() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0');
  
  // Dodaj 3 losowe cyfry dla dodatkowej unikalności
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  
  const orderNumber = parseInt(timestamp + random);
  
  return orderNumber;
}

/**
 * Wysyła email potwierdzający płatność
 */
async function sendPaymentConfirmationEmail(orderDetails, env) {
  try {
    // Używamy Resend do wysyłki emaili
    if (!env.RESEND_API_KEY) {
      console.log('Resend API key not configured');
      return;
    }

    const emailHtml = `
      <h2>✅ Płatność potwierdzona!</h2>
      <p>Zamówienie nr <strong>${orderDetails.order_number}</strong></p>
      <p>Książka: <strong>${orderDetails.book_title}</strong></p>
      <p>Kwota: <strong>${orderDetails.grand_total} zł</strong></p>
      <p>Data płatności: <strong>${new Date(orderDetails.paid_at).toLocaleString('pl-PL')}</strong></p>
      <hr>
      <p>📦 Twoja książka zostanie wysłana w ciągu 1-2 dni roboczych.</p>
      <p>📧 Otrzymasz email z numerem przesyłki.</p>
      <p>Dziękujemy za zakup!</p>
    `;

    // Email do klienta
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: orderDetails.email,
        subject: `✅ Płatność potwierdzona - Zamówienie #${orderDetails.order_number}`,
        html: emailHtml,
      }),
    });

    // Email do admina
    const adminEmailHtml = `
      <h2>💰 Nowa płatność PayU</h2>
      <p>Zamówienie: <strong>#${orderDetails.order_number}</strong></p>
      <p>Klient: <strong>${orderDetails.name}</strong></p>
      <p>Email: <strong>${orderDetails.email}</strong></p>
      <p>Adres: <strong>${orderDetails.address}</strong></p>
      <p>Kwota: <strong>${orderDetails.grand_total} zł</strong></p>
      <p>Status: <strong>OPŁACONE</strong></p>
    `;

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [env.ADMIN_EMAIL_1, env.ADMIN_EMAIL_2],
        subject: `💰 Nowa płatność PayU - Zamówienie #${orderDetails.order_number}`,
        html: adminEmailHtml,
      }),
    });

    console.log('Confirmation emails sent for order:', orderDetails.order_number);

  } catch (error) {
    console.error('Error sending confirmation email:', error);
  }
}

/**
 * Wysyła powiadomienie email o zamówieniu z przelewem tradycyjnym
 */
async function sendEmailNotification(orderData, orderNumber, env) {
  if (!env.RESEND_API_KEY) {
    console.log('Resend API key not configured, skipping email');
    return;
  }

  try {
    // Email do klienta z danymi do przelewu
    const customerEmailHtml = `
      <h2>✅ Dziękujemy za zamówienie!</h2>
      <p>Witaj <strong>${orderData.name}</strong>,</p>
      <p>Otrzymaliśmy Twoje zamówienie na książkę <em>"Tamtego Mazowsza już nie ma"</em>.</p>
      
      <h3>📦 Szczegóły zamówienia:</h3>
      <ul>
        <li><strong>Numer zamówienia:</strong> ${orderNumber}</li>
        <li><strong>Ilość:</strong> ${orderData.quantity} szt.</li>
        <li><strong>Kwota:</strong> ${orderData.grand_total} zł (w tym wysyłka)</li>
        <li><strong>Adres wysyłki:</strong> ${orderData.address}</li>
      </ul>
      
      <h3>💰 Dane do przelewu:</h3>
      <ul>
        <li><strong>Numer konta:</strong> 52 1160 2202 0000 0001 2197 2130</li>
        <li><strong>Odbiorca:</strong> Zolla Studio</li>
        <li><strong>Kwota:</strong> ${orderData.grand_total} zł</li>
        <li><strong>Tytuł przelewu:</strong> <span style="color: red;">Zamówienie #${orderNumber}</span></li>
      </ul>
      
      <p><strong>⚠️ WAŻNE:</strong> W tytule przelewu koniecznie podaj numer zamówienia <strong>#${orderNumber}</strong></p>
      <p>📦 Wysyłka nastąpi po zaksięgowaniu wpłaty (zazwyczaj 1-2 dni robocze).</p>
      
      <p>Pozdrawiamy,<br>Zespół Zolla Studio</p>
    `;

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || 'order@zollastudio.org',
        to: orderData.email,
        subject: `✅ Potwierdzenie zamówienia #${orderNumber} - Dane do przelewu`,
        html: customerEmailHtml,
      }),
    });

    // Email do administratora
    const adminEmailHtml = `
      <h2>📧 Nowe zamówienie (przelew tradycyjny)</h2>
      <p>Zamówienie: <strong>#${orderNumber}</strong></p>
      <p>Klient: <strong>${orderData.name}</strong></p>
      <p>Email: <strong>${orderData.email}</strong></p>
      <p>Adres: <strong>${orderData.address}</strong></p>
      <p>Ilość: <strong>${orderData.quantity} szt.</strong></p>
      <p>Kwota: <strong>${orderData.grand_total} zł</strong></p>
      <p>Status: <strong>Oczekuje na wpłatę</strong></p>
    `;

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || 'order@zollastudio.org',
        to: [env.ADMIN_EMAIL_1, env.ADMIN_EMAIL_2].filter(Boolean),
        subject: `📧 Nowe zamówienie #${orderNumber} (przelew)`,
        html: adminEmailHtml,
      }),
    });

    console.log('Email notifications sent for order:', orderNumber);

  } catch (error) {
    console.error('Error sending email notification:', error);
    throw error;
  }
}
