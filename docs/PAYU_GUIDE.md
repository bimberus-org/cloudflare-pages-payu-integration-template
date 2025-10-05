# 💳 PayU - Szczegółowy przewodnik

## Wprowadzenie

PayU to jeden z najpopularniejszych operatorów płatności w Polsce, oferujący:
- Płatności kartą (Visa, Mastercard, itp.)
- Przelewy online (mBank, ING, Pekao, itp.)
- BLIK
- Raty, płatności odroczone

Ten przewodnik opisuje integrację PayU z Cloudflare Workers.

---

## 1. Rodzaje integracji PayU

### 1.1 Przekierowanie na stronę PayU (Redirect)

**To rozwiązanie używamy w tym szablonie!**

**Zalety:**
- ✅ Najprostsza integracja
- ✅ Nie musisz obsługiwać danych karty
- ✅ PayU obsługuje PCI DSS compliance
- ✅ Automatyczna obsługa 3D-Secure
- ✅ Responsywna strona płatności

**Jak działa:**
1. Klient wypełnia formularz na Twojej stronie
2. Worker tworzy zamówienie w PayU via API
3. PayU zwraca `redirectUri`
4. Klient jest przekierowywany na stronę PayU
5. Klient wybiera metodę płatności i płaci
6. Po płatności PayU przekierowuje na Twoją stronę sukcesu
7. PayU wysyła webhook z potwierdzeniem płatności

### 1.2 Własna strona płatności (Custom Checkout)

**Nie używamy w tym szablonie (bardziej skomplikowane)**

Wymaga:
- Pobierania listy metod płatności z PayU
- Wyświetlania metod na własnej stronie
- Obsługi wybranej metody płatności
- Więcej kodu i konfiguracji

---

## 2. Środowiska PayU

### 2.1 Sandbox (testowe)

**Endpoint:** `https://secure.snd.payu.com/api/v2_1/`

**Dane dostępowe (publiczne, dla wszystkich):**
```
POS ID: 300746
Second Key (MD5): b6ca15b0d1020e8094d9b5f8d163db54
OAuth Client ID: 300746
OAuth Client Secret: 2ee86a66e5d97e3fadc400c9f19b065d
```

**Testowe karty:**
```
Sukces płatności:
Karta: 4444 3333 2222 1111
Data: 12/25 (dowolna przyszła)
CVV: 123
3D-Secure: UNAVAILABLE

Odrzucenie płatności:
Karta: 4012 0010 3714 1112
```

**Rejestracja:** https://registration-merch-prod.snd.payu.com/

### 2.2 Produkcja

**Endpoint:** `https://secure.payu.com/api/v2_1/`

**Dane dostępowe:** pobierz z panelu PayU (każdy merchant ma unikalne)

**Rejestracja:** https://www.payu.pl/

---

## 3. Flow płatności (Redirect)

### Schemat procesu:

```
[Twoja strona]
      ↓ (1) Klient wypełnia formularz
      ↓
[Cloudflare Worker]
      ↓ (2) POST /api/v2_1/orders
      ↓
[PayU API]
      ↓ (3) Zwraca redirectUri
      ↓
[Cloudflare Worker]
      ↓ (4) Zwraca redirectUri do przeglądarki
      ↓
[Przeglądarka]
      ↓ (5) Przekierowanie na stronę PayU
      ↓
[Strona PayU]
      ↓ (6) Klient płaci
      ↓ (7) Przekierowanie na continueUrl
      ↓
[Twoja strona sukcesu]

Równolegle:
[PayU] → (8) Webhook → [Cloudflare Worker] → (9) Aktualizacja statusu w DB
```

### Szczegóły kroków:

#### Krok 1-2: Utworzenie zamówienia
```javascript
// Frontend → Worker
POST https://your-worker.workers.dev/order
Body: {
  name: "Jan Kowalski",
  email: "jan@example.com",
  phone: "123456789",
  address: "ul. Testowa 1",
  quantity: 2,
  payment_method: "payu"
}
```

#### Krok 2-3: Worker → PayU
```javascript
// Najpierw pobierz OAuth token
POST https://secure.payu.com/pl/standard/user/oauth/authorize
Headers: {
  Content-Type: application/x-www-form-urlencoded
}
Body: 
  grant_type=client_credentials
  &client_id=4409372
  &client_secret=xxx

// Odpowiedź:
{
  "access_token": "3e5cac39-7e38-4139-8fd6-30adc06a61bd",
  "token_type": "bearer",
  "expires_in": 43199
}

// Następnie utwórz zamówienie
POST https://secure.payu.com/api/v2_1/orders
Headers: {
  Authorization: Bearer 3e5cac39-7e38-4139-8fd6-30adc06a61bd,
  Content-Type: application/json
}
Body: {
  "notifyUrl": "https://your-worker.workers.dev/webhook/payu",
  "continueUrl": "https://yoursite.com/payment-success",
  "customerIp": "127.0.0.1",
  "merchantPosId": "4409372",
  "description": "Zamówienie #200",
  "currencyCode": "PLN",
  "totalAmount": "19998",  // W groszach! (199.98 PLN)
  "buyer": {
    "email": "jan@example.com",
    "phone": "123456789",
    "firstName": "Jan",
    "lastName": "Kowalski"
  },
  "products": [
    {
      "name": "Produkt",
      "unitPrice": "9999",  // W groszach!
      "quantity": "2"
    }
  ]
}

// Odpowiedź:
{
  "status": {
    "statusCode": "SUCCESS"
  },
  "redirectUri": "https://secure.payu.com/...unikalna-sesja...",
  "orderId": "WZHF5FFDRJ140731GUEST000P01"
}
```

#### Krok 4-5: Przekierowanie
```javascript
// Worker → Frontend
Response: {
  "redirectUrl": "https://secure.payu.com/...unikalna-sesja..."
}

// Frontend wykonuje:
window.location.href = redirectUrl;
```

#### Krok 6-7: Płatność i powrót

Klient:
1. Widzi stronę PayU z dostępnymi metodami płatności
2. Wybiera metodę (np. BLIK, karta, przelew)
3. Płaci
4. PayU przekierowuje na `continueUrl` (np. `/payment-success.html`)

#### Krok 8-9: Webhook (ważne!)

PayU wysyła powiadomienie o zmianie statusu:

```javascript
// PayU → Worker
POST https://your-worker.workers.dev/webhook/payu
Headers: {
  OpenPayu-Signature: sha256=xxxxx
}
Body: {
  "order": {
    "orderId": "WZHF5FFDRJ140731GUEST000P01",
    "extOrderId": "Zamówienie#200",
    "orderCreateDate": "2025-01-10T10:30:00",
    "notifyUrl": "https://your-worker.workers.dev/webhook/payu",
    "customerIp": "127.0.0.1",
    "merchantPosId": "4409372",
    "description": "Zamówienie #200",
    "currencyCode": "PLN",
    "totalAmount": "19998",
    "status": "COMPLETED",  // lub PENDING, CANCELED
    "products": [...]
  },
  "localReceiptDateTime": "2025-01-10T10:35:00",
  "properties": [...]
}
```

**Worker musi:**
1. Zweryfikować podpis `OpenPayu-Signature`
2. Sprawdzić `status` zamówienia
3. Zaktualizować status w bazie danych
4. Wysłać email do klienta (opcjonalnie)

---

## 4. Statusy zamówień PayU

| Status | Znaczenie | Akcja |
|--------|-----------|-------|
| `NEW` | Zamówienie utworzone | Czekaj na płatność |
| `PENDING` | Płatność w trakcie | Czekaj na potwierdzenie |
| `WAITING_FOR_CONFIRMATION` | Płatność wymaga potwierdzenia | Potwierdź w panelu PayU |
| `COMPLETED` | Płatność zrealizowana ✅ | Wysłać towar! |
| `CANCELED` | Płatność anulowana ❌ | Informuj klienta |

**W Workerze:**
```javascript
if (status === 'COMPLETED') {
  // Płatność udana - wysłać towar
  await updateOrderStatus(orderId, 'paid');
  await sendEmailToCustomer(orderId);
  await sendEmailToAdmin(orderId);
}
```

---

## 5. Weryfikacja podpisu webhook

**Bardzo ważne dla bezpieczeństwa!**

PayU podpisuje każdy webhook używając `Second Key (MD5)`:

```javascript
// Nagłówek:
OpenPayu-Signature: sender=checkout;algorithm=SHA-256;signature=e7a5...

// Weryfikacja:
function verifySignature(body, signatureHeader, secondKey) {
  const bodyString = JSON.stringify(body);
  const dataToSign = bodyString + secondKey;
  const hash = await crypto.subtle.digest('SHA-256', 
    new TextEncoder().encode(dataToSign)
  );
  const signature = Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  
  // Porównaj z signature z nagłówka
  return signature === extractedSignature;
}
```

**Jeśli podpis się nie zgadza = odrzuć webhook!**

---

## 6. URLs w PayU

### notifyUrl (webhook)
URL gdzie PayU wyśle powiadomienie o zmianie statusu:
```
https://your-worker.workers.dev/webhook/payu
```

**Ważne:**
- Musi być HTTPS
- Musi być publiczny (nie localhost)
- Musi odpowiadać 200 OK w <2 sekundy

### continueUrl (redirect po płatności)
URL gdzie klient wróci po płatności:
```
https://yoursite.com/payment-success
```

**Ważne:**
- Może być przekazany w API lub ustawiony w panelu PayU
- Klient widzi ten URL po udanej/nieudanej płatności
- PayU **nie** dodaje parametrów do URL (sprawdź status przez webhook!)

---

## 7. Kwoty w PayU

**UWAGA:** PayU operuje na **groszach**, nie złotych!

```javascript
// ❌ ŹLE
totalAmount: 99.99

// ✅ DOBRZE
totalAmount: "9999"  // String! 99.99 PLN = 9999 groszy
```

**Funkcja pomocnicza:**
```javascript
function toGrosze(zlote) {
  return String(Math.round(zlote * 100));
}

// Przykład:
toGrosze(99.99)  // "9999"
toGrosze(199.98) // "19998"
toGrosze(50)     // "5000"
```

---

## 8. Errors & troubleshooting

### ERROR_VALUE_MISSING
```json
{
  "status": {
    "statusCode": "ERROR_VALUE_MISSING",
    "code": "MISSING_REQUIRED_PARAMETER"
  }
}
```
**Rozwiązanie:** Sprawdź czy wszystkie wymagane pola są wypełnione

### ERROR_SYNTAX
```json
{
  "status": {
    "statusCode": "ERROR_SYNTAX"
  }
}
```
**Rozwiązanie:** Sprawdź format JSON, szczególnie `totalAmount` (String!)

### Płatność jest niemożliwa - Brak dostępnych metod płatności
**Przyczyny:**
1. Błędne `merchantPosId` (produkcja vs sandbox)
2. Konto PayU nieaktywne
3. Kwota poza limitem (min. 1 PLN)
4. Niewłaściwa waluta

**Rozwiązanie:**
1. Sprawdź `PAYU_SANDBOX` w konfiguracji
2. Zobacz panel PayU - czy konto aktywne?
3. Sprawdź logi PayU w panelu

### Webhook nie działa
**Przyczyny:**
1. URL jest niepoprawny
2. Worker nie odpowiada 200 OK
3. Worker zwraca błąd (timeout, exception)

**Rozwiązanie:**
1. Przetestuj endpoint ręcznie: `curl -X POST https://your-worker.workers.dev/webhook/payu`
2. Zobacz logi Worker: `wrangler tail`
3. Sprawdź czy webhook jest zapisany w zamówieniu PayU

---

## 9. Testowanie

### Test Sandbox

```bash
# 1. Ustaw PAYU_SANDBOX = true
# 2. Utwórz zamówienie na stronie
# 3. Na stronie PayU użyj:
Karta: 4444 3333 2222 1111
Data: 12/25
CVV: 123
3D-Secure: UNAVAILABLE

# 4. Sprawdź webhook w logach:
wrangler tail

# 5. Sprawdź zamówienie w bazie:
wrangler d1 execute your-db --command="SELECT * FROM orders WHERE payment_method='payu'"
```

---

## 10. Przejście na produkcję

**Checklist:**

- [ ] Zarejestrowano konto produkcyjne PayU
- [ ] Pobrano dane z panelu PayU (POS ID, keys)
- [ ] Zaktualizowano zmienne w `.env` i `wrangler.toml`
- [ ] Ustawiono sekrety: `wrangler secret put`
- [ ] Zmieniono `PAYU_SANDBOX = "false"`
- [ ] Wdrożono Worker: `wrangler deploy`
- [ ] Przetestowano zamówienie testową kartą na produkcji
- [ ] Strona zawiera Regulamin i Politykę Prywatności
- [ ] Odpowiedziano na email weryfikacyjny PayU
- [ ] PayU aktywował konto

---

## 11. Przydatne linki

### Dokumentacja
- [PayU REST API](https://developers.payu.com/europe/pl/docs/)
- [PayU Sandbox](https://developers.payu.com/europe/pl/docs/sandbox.html)
- [Statusy zamówień](https://developers.payu.com/europe/pl/docs/order-status.html)

### Panele
- [PayU Production](https://secure.payu.com/)
- [PayU Sandbox](https://secure.snd.payu.com/)

### Wsparcie
- Email: pomoc@payu.pl
- Tel: +48 12 39 77 777

---

**Powodzenia z integracją! 💪**
