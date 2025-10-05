# 📖 Szczegółowy przewodnik konfiguracji

## Spis treści
1. [Wymagania wstępne](#1-wymagania-wstępne)
2. [Konfiguracja Cloudflare](#2-konfiguracja-cloudflare)
3. [Konfiguracja PayU](#3-konfiguracja-payu)
4. [Konfiguracja bazy danych](#4-konfiguracja-bazy-danych)
5. [Konfiguracja email](#5-konfiguracja-email)
6. [Wdrożenie](#6-wdrożenie)

---

## 1. Wymagania wstępne

### Konta i usługi

#### 1.1 Cloudflare Account
- Zarejestruj się na: https://dash.cloudflare.com/sign-up
- Wybierz plan Free (wystarczający dla większości sklepów)
- Dodaj swoją domenę (opcjonalnie)

#### 1.2 PayU Account
- Zarejestruj się na: https://www.payu.pl/
- Wybierz typ konta: Merchant (sprzedawca)
- Przejdź proces weryfikacji (może zająć 1-3 dni robocze)

#### 1.3 PayU Sandbox (środowisko testowe)
- Zarejestruj się na: https://registration-merch-prod.snd.payu.com/
- Otrzymasz natychmiastowy dostęp do testowego konta

#### 1.4 Resend.com (opcjonalnie)
- Zarejestruj się na: https://resend.com/
- Plan Free: 100 emaili/dzień, 3000/miesiąc
- Dodaj i zweryfikuj swoją domenę

### Narzędzia

```bash
# 1. Zainstaluj Node.js (jeśli nie masz)
# Pobierz z: https://nodejs.org/

# 2. Zainstaluj Wrangler CLI
npm install -g wrangler

# 3. Sprawdź instalację
wrangler --version
node --version
```

---

## 2. Konfiguracja Cloudflare

### 2.1 Logowanie

```bash
# Zaloguj się do Cloudflare
wrangler login
# Otworzy się przeglądarka - zaloguj się i zezwól na dostęp
```

### 2.2 Pobierz swoje ID

```bash
# Account ID
wrangler whoami
# Skopiuj "Account ID" do .env jako CLOUDFLARE_ACCOUNT_ID

# Zone ID (jeśli masz domenę w Cloudflare)
# 1. Wejdź na: https://dash.cloudflare.com/
# 2. Wybierz swoją domenę
# 3. Na prawej stronie znajdź "Zone ID"
# 4. Skopiuj do .env jako CLOUDFLARE_ZONE_ID
```

### 2.3 Wygeneruj API Token

```bash
# 1. Wejdź na: https://dash.cloudflare.com/profile/api-tokens
# 2. Kliknij "Create Token"
# 3. Użyj szablonu "Edit Cloudflare Workers"
# 4. Lub stwórz custom token z uprawnieniami:
#    - Account: Cloudflare Pages: Edit
#    - Account: Workers Scripts: Edit
#    - Account: D1: Edit
# 5. Skopiuj token do .env jako CLOUDFLARE_API_TOKEN
```

---

## 3. Konfiguracja PayU

### 3.1 Środowisko testowe (Sandbox)

#### Dane dostępowe (domyślne dla wszystkich):
```
POS ID: 300746
Second Key (MD5): b6ca15b0d1020e8094d9b5f8d163db54
OAuth Client ID: 300746
OAuth Client Secret: 2ee86a66e5d97e3fadc400c9f19b065d
```

#### Konfiguracja w pliku .env:
```bash
PAYU_SANDBOX=true
PAYU_SANDBOX_POS_ID=300746
PAYU_SANDBOX_MD5=b6ca15b0d1020e8094d9b5f8d163db54
PAYU_SANDBOX_CLIENT_ID=300746
PAYU_SANDBOX_CLIENT_SECRET=2ee86a66e5d97e3fadc400c9f19b065d
```

#### Testowanie płatności:
```
Numer karty: 4444 3333 2222 1111
Data ważności: dowolna przyszła (np. 12/25)
CVV: 123
Kod 3D-Secure: UNAVAILABLE (wpisz dokładnie tak)
```

### 3.2 Środowisko produkcyjne

#### Krok 1: Pobierz dane z panelu PayU

1. Zaloguj się na: https://secure.payu.com/
2. Przejdź do: **Moje sklepy → [Nazwa sklepu] → Konfiguracja → Punkty płatności (POS)**
3. Wybierz swój punkt płatności
4. W sekcji **REST API (Checkout)** znajdziesz:
   - `POS ID` 
   - `Second Key (MD5)`
   - `OAuth protocol - client_id`
   - `OAuth protocol - client_secret`

#### Krok 2: Zaktualizuj konfigurację

Plik `.env`:
```bash
PAYU_SANDBOX=false
PAYU_MERCHANT_POS_ID=your_production_pos_id
PAYU_SIGNATURE_KEY=your_second_key_md5
PAYU_OAUTH_CLIENT_ID=your_oauth_client_id
PAYU_OAUTH_CLIENT_SECRET=your_oauth_client_secret
```

Plik `backend/wrangler.toml`:
```toml
[vars]
PAYU_SANDBOX = "false"
PAYU_MERCHANT_POS_ID = "your_production_pos_id"
PAYU_OAUTH_CLIENT_ID = "your_oauth_client_id"
```

#### Krok 3: Ustaw sekrety

```bash
cd backend

# Sekret produkcyjny OAuth
wrangler secret put PAYU_OAUTH_CLIENT_SECRET
# Wklej wartość i naciśnij Enter 2x

# Sekret produkcyjny Signature Key
wrangler secret put PAYU_SIGNATURE_KEY
# Wklej wartość i naciśnij Enter 2x

# Sprawdź czy zostały ustawione
wrangler secret list
```

---

## 4. Konfiguracja bazy danych

### 4.1 Utwórz bazę D1

```bash
cd backend

# Utwórz nową bazę danych
wrangler d1 create your-database-name

# WAŻNE: Zapisz zwrócone informacje!
# Otrzymasz coś takiego:
# [[d1_databases]]
# binding = "DB"
# database_name = "your-database-name"
# database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 4.2 Zaktualizuj wrangler.toml

Otwórz `backend/wrangler.toml` i zaktualizuj:

```toml
[[d1_databases]]
binding = "DB"
database_name = "your-database-name"  # Ta sama nazwa co wyżej
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"  # ID z poprzedniego kroku
```

### 4.3 Zainicjalizuj schemat bazy

```bash
# Z katalogu backend/
wrangler d1 execute your-database-name --file=../docs/schema.sql

# Sprawdź czy tabela została utworzona
wrangler d1 execute your-database-name --command="SELECT name FROM sqlite_master WHERE type='table'"
```

### 4.4 Testuj bazę danych

```bash
# Dodaj testowe zamówienie
wrangler d1 execute your-database-name --command="
INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, customer_address, quantity, total_amount, payment_method, status)
VALUES ('TEST-001', 'Jan Kowalski', 'test@example.com', '123456789', 'ul. Testowa 1', 1, 99.99, 'test', 'pending')
"

# Pobierz zamówienia
wrangler d1 execute your-database-name --command="SELECT * FROM orders"
```

---

## 5. Konfiguracja email

### 5.1 Resend.com

#### Krok 1: Dodaj domenę

1. Zaloguj się na: https://resend.com/domains
2. Kliknij **Add Domain**
3. Wpisz swoją domenę (np. `yourdomain.com`)
4. Dodaj rekordy DNS podane przez Resend:
   - SPF (TXT)
   - DKIM (TXT)
   - DMARC (TXT, opcjonalnie)

#### Krok 2: Wygeneruj API Key

1. Przejdź do: https://resend.com/api-keys
2. Kliknij **Create API Key**
3. Nazwa: "Production"
4. Uprawnienia: "Sending access"
5. Skopiuj klucz

#### Krok 3: Dodaj do projektu

```bash
cd backend

# Ustaw API Key jako sekret
wrangler secret put RESEND_API_KEY
# Wklej klucz i naciśnij Enter 2x
```

Zaktualizuj `.env`:
```bash
EMAIL_FROM=orders@yourdomain.com
ADMIN_EMAIL_1=admin@yourdomain.com
ADMIN_EMAIL_2=admin2@yourdomain.com
```

Zaktualizuj `backend/wrangler.toml`:
```toml
[vars]
EMAIL_FROM = "orders@yourdomain.com"
ADMIN_EMAIL_1 = "admin@yourdomain.com"
ADMIN_EMAIL_2 = "admin2@yourdomain.com"
```

---

## 6. Wdrożenie

### 6.1 Testowanie lokalne

```bash
# Terminal 1: Worker (backend)
cd backend
wrangler dev --local

# Terminal 2: Frontend
cd frontend
python3 -m http.server 8000

# Otwórz przeglądarkę: http://localhost:8000
```

### 6.2 Wdrożenie Workera

```bash
cd backend

# Sprawdź konfigurację
wrangler whoami

# Wdróż Worker
wrangler deploy

# Otrzymasz URL typu:
# https://your-worker-name.your-subdomain.workers.dev

# Zapisz ten URL - będzie potrzebny dla frontend!
```

### 6.3 Zaktualizuj Frontend

Otwórz `frontend/script.js` i znajdź:

```javascript
const WORKER_URL = 'https://your-worker-name.your-subdomain.workers.dev';
```

Zmień na URL swojego Workera z poprzedniego kroku.

### 6.4 Wdrożenie Frontend na Cloudflare Pages

#### Opcja A: Przez dashboard (zalecane)

1. Wejdź na: https://dash.cloudflare.com/
2. Wybierz **Pages** → **Create a project**
3. Połącz swoje repozytorium GitHub
4. Konfiguracja:
   - Build command: (zostaw puste)
   - Build output directory: `/frontend`
5. Kliknij **Save and Deploy**

#### Opcja B: Przez CLI

```bash
cd frontend
wrangler pages deploy . --project-name=your-project-name

# Otrzymasz URL typu:
# https://your-project-name.pages.dev
```

### 6.5 Dodaj domenę własną (opcjonalnie)

1. W Cloudflare Pages, przejdź do: **Custom domains**
2. Kliknij **Set up a custom domain**
3. Wpisz swoją domenę (np. `shop.yourdomain.com`)
4. Cloudflare automatycznie skonfiguruje DNS i SSL

---

## 7. Weryfikacja PayU (tylko produkcja)

Po wdrożeniu na domenę produkcyjną, PayU wymaga weryfikacji strony.

### 7.1 Sprawdź wymagania

PayU sprawdzi czy Twoja strona zawiera:

- ✅ **Regulamin** z pełnymi danymi firmy (NIP, REGON, adres)
- ✅ **Politykę prywatności**
- ✅ **Dane kontaktowe** (telefon, email)
- ✅ **Opis produktów** z cenami
- ✅ **Informacje o dostawie** (czas realizacji)
- ✅ **Politykę zwrotów** (14 dni)

### 7.2 Odpowiedz na email PayU

Otrzymasz email od `operations@payu.pl`:

**Wzór odpowiedzi:**
```
Dzień dobry,

Potwierdzam, że nasza strona https://yourdomain.com spełnia wszystkie wymagania:

1. ✅ Opublikowany regulamin z pełnymi danymi firmy
2. ✅ Polityka prywatności dostępna dla klientów
3. ✅ Widoczne dane kontaktowe
4. ✅ Szczegółowy opis produktów z cenami
5. ✅ Informacje o czasie i sposobie dostawy
6. ✅ Procedura zwrotów (14 dni)

Proszę o weryfikację i aktywację płatności.

Pozdrawiam,
[Twoje imię]
```

### 7.3 Czekaj na aktywację

PayU zweryfikuje stronę (1-2 dni robocze) i aktywuje płatności.

---

## 8. Testowanie końcowe

### 8.1 Test pełnego procesu zamówienia

1. Otwórz swoją stronę
2. Wybierz ilość produktu
3. Wypełnij formularz
4. Kliknij "Zapłać przez PayU"
5. Sprawdź czy zostałeś przekierowany do PayU
6. Wykonaj testową płatność
7. Sprawdź czy wróciłeś na `payment-success.html`

### 8.2 Test przelewu tradycyjnego

1. Kliknij "Zamów z przelewem tradycyjnym"
2. Sprawdź czy wyświetlił się modal z danymi
3. Przetestuj przyciski "Kopiuj"
4. Sprawdź email z potwierdzeniem

### 8.3 Sprawdź zamówienia w bazie

```bash
wrangler d1 execute your-database-name --command="SELECT * FROM orders ORDER BY created_at DESC LIMIT 10"
```

### 8.4 Sprawdź logi Workera

```bash
wrangler tail
# Wykonaj testowe zamówienie i obserwuj logi w czasie rzeczywistym
```

---

## ✅ Gotowe!

Twój sklep jest teraz w pełni funkcjonalny! 🎉

### Następne kroki:

- [ ] Dodaj Google Analytics
- [ ] Skonfiguruj backup bazy danych
- [ ] Dodaj więcej produktów
- [ ] Stwórz panel administracyjny
- [ ] Dodaj tracking przesyłek

### Przydatne linki:

- [Cloudflare Dashboard](https://dash.cloudflare.com/)
- [PayU Panel](https://secure.payu.com/)
- [Resend Dashboard](https://resend.com/)
- [Wrangler Docs](https://developers.cloudflare.com/workers/wrangler/)

---

Jeśli napotkasz problemy, zobacz: [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
