# 🔧 Rozwiązywanie problemów

## Spis treści
1. [Problemy z PayU](#problemy-z-payu)
2. [Problemy z Workerem](#problemy-z-workerem)
3. [Problemy z bazą danych](#problemy-z-bazą-danych)
4. [Problemy z emailami](#problemy-z-emailami)
5. [Problemy z deploymentem](#problemy-z-deploymentem)

---

## Problemy z PayU

### ❌ "Płatność jest niemożliwa - Brak dostępnych metod płatności"

**Przyczyny:**
1. Używasz produkcyjnych danych w sandbox (lub odwrotnie)
2. Konto PayU nieaktywne/niezweryfikowane
3. Błędny `merchantPosId`

**Rozwiązanie:**

```bash
# 1. Sprawdź konfigurację
cat backend/wrangler.toml | grep PAYU

# 2. Jeśli PAYU_SANDBOX = "true", użyj danych sandbox:
PAYU_SANDBOX_POS_ID = "300746"
PAYU_SANDBOX_CLIENT_ID = "300746"

# 3. Jeśli PAYU_SANDBOX = "false", sprawdź panel:
# https://secure.payu.com/ → Moje sklepy → Twój sklep

# 4. Sprawdź logi Worker:
wrangler tail
```

### ❌ "ERROR_SYNTAX" przy tworzeniu zamówienia

**Przyczyna:** Błędny format danych w API request

**Najczęstsze błędy:**
```javascript
// ❌ ŹLE: totalAmount jako number
totalAmount: 9999

// ✅ DOBRZE: totalAmount jako string
totalAmount: "9999"

// ❌ ŹLE: quantity jako number
quantity: 2

// ✅ DOBRZE: quantity jako string
quantity: "2"
```

**Rozwiązanie:**
```javascript
// Funkcja pomocnicza
function toGrosze(zlote) {
  return String(Math.round(zlote * 100));
}

// Użycie:
totalAmount: toGrosze(99.99)  // "9999"
```

### ❌ Webhook nie przychodzi

**Przyczyny:**
1. Worker nie odpowiada 200 OK
2. URL webhook jest błędny
3. Worker ma timeout

**Rozwiązanie:**

```bash
# 1. Sprawdź endpoint ręcznie
curl -X POST https://your-worker.workers.dev/webhook/payu \
  -H "Content-Type: application/json" \
  -d '{"test": true}'

# Powinien zwrócić 200 OK

# 2. Zobacz logi Worker w czasie rzeczywistym
wrangler tail

# 3. Wykonaj testowe zamówienie i obserwuj logi

# 4. Sprawdź czy webhook URL jest poprawny w zamówieniu PayU
# Panel PayU → Transakcje → Szczegóły zamówienia → notifyUrl
```

### ❌ "Unauthorized" przy tworzeniu zamówienia

**Przyczyna:** Błędne dane OAuth

**Rozwiązanie:**

```bash
# 1. Sprawdź czy sekrety są ustawione
wrangler secret list

# Powinny być:
# - PAYU_OAUTH_CLIENT_SECRET (lub PAYU_SANDBOX_CLIENT_SECRET)
# - PAYU_SIGNATURE_KEY (lub PAYU_SANDBOX_MD5)

# 2. Jeśli brakuje, dodaj:
wrangler secret put PAYU_OAUTH_CLIENT_SECRET
# Wklej wartość i Enter 2x

# 3. Sprawdź czy używasz właściwych danych (sandbox vs production)
cat backend/wrangler.toml | grep PAYU_SANDBOX
```

---

## Problemy z Workerem

### ❌ "wrangler: command not found"

**Rozwiązanie:**

```bash
# Zainstaluj wrangler globalnie
npm install -g wrangler

# Lub użyj npx
npx wrangler version
```

### ❌ Worker nie deployment

**Przyczyny:**
1. Nie jesteś zalogowany
2. Brak uprawnień
3. Błąd w wrangler.toml

**Rozwiązanie:**

```bash
# 1. Zaloguj się
wrangler login

# 2. Sprawdź account
wrangler whoami

# 3. Sprawdź wrangler.toml
cat backend/wrangler.toml

# 4. Sprawdź logi podczas deployment
wrangler deploy --dry-run
```

### ❌ "Error: No such module"

**Przyczyna:** Błędna ścieżka w `main` w wrangler.toml

**Rozwiązanie:**

```toml
# W backend/wrangler.toml
name = "your-worker"
main = "src/index.js"  # Ścieżka relatywna do wrangler.toml
```

### ❌ CORS errors w przeglądarce

**Objawy:** 
```
Access to fetch at 'https://worker.dev/order' from origin 'https://yoursite.com' 
has been blocked by CORS policy
```

**Rozwiązanie:**

Sprawdź czy Worker zwraca odpowiednie nagłówki:

```javascript
// W backend/src/index.js
return new Response(JSON.stringify(data), {
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',  // Lub konkretna domena
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
});
```

---

## Problemy z bazą danych

### ❌ "no such table: orders"

**Przyczyna:** Baza nie została zainicjalizowana

**Rozwiązanie:**

```bash
# 1. Sprawdź czy baza istnieje
wrangler d1 list

# 2. Jeśli nie istnieje, utwórz:
wrangler d1 create your-database-name

# 3. Zainicjalizuj schemat
wrangler d1 execute your-database-name --file=docs/schema.sql

# 4. Sprawdź tabele
wrangler d1 execute your-database-name --command="
SELECT name FROM sqlite_master WHERE type='table'
"
```

### ❌ "database_id" not found

**Przyczyna:** Nie zaktualizowano wrangler.toml po utworzeniu bazy

**Rozwiązanie:**

```bash
# 1. Utwórz bazę (jeśli jeszcze nie masz)
wrangler d1 create your-database-name

# Skopiuj zwrócone database_id

# 2. Zaktualizuj backend/wrangler.toml:
[[d1_databases]]
binding = "DB"
database_name = "your-database-name"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"  # ID z kroku 1
```

### ❌ Zamówienia się nie zapisują

**Diagnoza:**

```bash
# 1. Sprawdź logi Worker
wrangler tail

# 2. Wykonaj testowe zamówienie i obserwuj logi

# 3. Sprawdź zawartość bazy
wrangler d1 execute your-db --command="SELECT * FROM orders"

# 4. Sprawdź czy Worker ma dostęp do DB
# W backend/wrangler.toml powinno być:
[[d1_databases]]
binding = "DB"
```

---

## Problemy z emailami

### ❌ Emaile nie wysyłają się

**Przyczyny:**
1. Brak API key Resend
2. Niezweryfikowana domena
3. Błędny `EMAIL_FROM`

**Rozwiązanie:**

```bash
# 1. Sprawdź czy API key jest ustawiony
wrangler secret list | grep RESEND

# Jeśli brak:
wrangler secret put RESEND_API_KEY

# 2. Zweryfikuj domenę w panelu Resend
# https://resend.com/domains
# Dodaj rekordy DNS: SPF, DKIM

# 3. Sprawdź EMAIL_FROM w wrangler.toml
[vars]
EMAIL_FROM = "orders@yourdomain.com"  # Musi być z zweryfikowanej domeny

# 4. Sprawdź logi
wrangler tail
```

### ❌ "Resend API error: 403 Forbidden"

**Przyczyna:** Niezweryfikowana domena lub błędny FROM

**Rozwiązanie:**

```bash
# 1. Sprawdź status domeny w Resend:
# https://resend.com/domains

# 2. Dodaj rekordy DNS podane przez Resend

# 3. Użyj EMAIL_FROM z zweryfikowanej domeny:
EMAIL_FROM = "noreply@verified-domain.com"
```

---

## Problemy z deploymentem

### ❌ Cloudflare Pages nie aktualizuje się

**Przyczyny:**
1. Cache przeglądarki
2. Cloudflare CDN cache
3. Deployment w toku

**Rozwiązanie:**

```bash
# 1. Wyczyść cache przeglądarki (Ctrl+Shift+R)

# 2. Sprawdź status deployment w dashboard:
# https://dash.cloudflare.com/ → Pages → Twój projekt → Deployments

# 3. Purge cache Cloudflare:
# Dashboard → Twoja strona → Caching → Purge Everything

# 4. Lub przez API:
curl -X POST "https://api.cloudflare.com/client/v4/zones/YOUR_ZONE_ID/purge_cache" \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"purge_everything":true}'
```

### ❌ GitHub auto-deployment nie działa

**Rozwiązanie:**

```bash
# 1. Sprawdź integrację GitHub w Cloudflare Pages:
# Dashboard → Pages → Twój projekt → Settings → Builds & deployments

# 2. Sprawdź czy branch jest poprawny (main/master)

# 3. Sprawdź logi deployment w Cloudflare

# 4. Ręczny deployment:
cd frontend
wrangler pages deploy . --project-name=your-project
```

### ❌ "Build failed" w Cloudflare Pages

**Przyczyny:**
1. Błędny build command
2. Błędny output directory
3. Brak package.json (jeśli używasz build step)

**Rozwiązanie:**

```bash
# Dla statycznej strony (HTML/CSS/JS):
# Build command: (zostaw puste)
# Build output directory: /frontend

# W settings Pages:
Build configuration:
  Framework preset: None
  Build command: 
  Build output directory: /frontend
  Root directory: /
```

---

## Narzędzia debugowania

### Wrangler tail (logi na żywo)

```bash
# Wszystkie logi
wrangler tail

# Filtrowanie po statusie
wrangler tail --status error

# Filtrowanie po metodzie
wrangler tail --method POST

# Z formatowaniem JSON
wrangler tail --format json
```

### Testowanie lokalnie

```bash
# Worker
cd backend
wrangler dev --local

# Frontend
cd frontend
python3 -m http.server 8000
# lub
npx http-server -p 8000
```

### Sprawdzanie bazy danych

```bash
# Wszystkie zamówienia
wrangler d1 execute your-db --command="SELECT * FROM orders"

# Ostatnie 5 zamówień
wrangler d1 execute your-db --command="
SELECT * FROM orders ORDER BY created_at DESC LIMIT 5
"

# Zamówienia z PayU
wrangler d1 execute your-db --command="
SELECT * FROM orders WHERE payment_method='payu'
"

# Statystyki
wrangler d1 execute your-db --command="
SELECT 
  payment_method, 
  COUNT(*) as count,
  SUM(total_amount) as total
FROM orders
GROUP BY payment_method
"
```

### Testowanie PayU API

```bash
# Test OAuth token (sandbox)
curl -X POST https://secure.snd.payu.com/pl/standard/user/oauth/authorize \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&client_id=300746&client_secret=2ee86a66e5d97e3fadc400c9f19b065d"

# Powinien zwrócić:
# {"access_token": "xxx", "token_type": "bearer", "expires_in": 43199}
```

---

## Kontakt z wsparciem

### Cloudflare
- Dashboard: https://dash.cloudflare.com/
- Docs: https://developers.cloudflare.com/
- Community: https://community.cloudflare.com/

### PayU
- Email: pomoc@payu.pl
- Tel: +48 12 39 77 777
- Panel: https://secure.payu.com/
- Docs: https://developers.payu.com/

### Resend
- Email: support@resend.com
- Dashboard: https://resend.com/
- Docs: https://resend.com/docs

---

**Jeśli problem nie został rozwiązany, otwórz Issue na GitHubie z:**
- Opisem problemu
- Logami z `wrangler tail`
- Krokami do reprodukcji
- Zrzutem ekranu (jeśli dotyczy)
