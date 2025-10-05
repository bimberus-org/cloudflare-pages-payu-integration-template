# ⚡ Quick Start - 10 minut do działającego sklepu!

## Krok 1: Sklonuj repo (1 min)

```bash
git clone https://github.com/your-username/cloudflare-pages-payu-integration-template.git
cd cloudflare-pages-payu-integration-template
```

## Krok 2: Konfiguracja (2 min)

```bash
# Skopiuj przykładowy plik .env
cp .env.example .env

# Edytuj .env - na razie zostaw domyślne wartości sandbox PayU
nano .env
```

## Krok 3: Zainstaluj Wrangler (1 min)

```bash
npm install -g wrangler
wrangler login
```

## Krok 4: Utwórz bazę D1 (2 min)

```bash
cd backend

# Utwórz bazę
wrangler d1 create shop-orders

# Skopiuj zwrócone database_id i zaktualizuj wrangler.toml
nano wrangler.toml

# Zainicjalizuj schemat
wrangler d1 execute shop-orders --file=../docs/schema.sql
```

## Krok 5: Ustaw sekrety sandbox (1 min)

```bash
# PayU Sandbox secrets (dla testów)
wrangler secret put PAYU_SANDBOX_CLIENT_SECRET
# Wklej: 2ee86a66e5d97e3fadc400c9f19b065d

wrangler secret put PAYU_SANDBOX_MD5
# Wklej: b6ca15b0d1020e8094d9b5f8d163db54
```

## Krok 6: Testuj lokalnie (2 min)

```bash
# Terminal 1: Worker
cd backend
wrangler dev --local

# Terminal 2: Frontend
cd frontend
python3 -m http.server 8000

# Otwórz: http://localhost:8000
```

## Krok 7: Testuj płatność (1 min)

1. Wypełnij formularz na stronie
2. Kliknij "Zapłać przez PayU"
3. Na stronie PayU użyj testowej karty:
   - **Numer:** `4444 3333 2222 1111`
   - **Data:** `12/25`
   - **CVV:** `123`
   - **3D-Secure:** `UNAVAILABLE`

## ✅ Gotowe!

Twój sklep działa lokalnie! 

## Następne kroki:

### Chcesz wdrożyć na produkcję?
📖 Zobacz: [SETUP_GUIDE.md](docs/SETUP_GUIDE.md)

### Problemy?
🔧 Zobacz: [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)

### Pytania?
❓ Zobacz: [FAQ.md](docs/FAQ.md)

---

## Szybkie wdrożenie na produkcję (bonus)

```bash
# 1. Wdróż Worker
cd backend
wrangler deploy

# 2. Zaktualizuj frontend/script.js z URL Workera
nano ../frontend/script.js
# Zmień WORKER_URL na URL z poprzedniego kroku

# 3. Wdróż Frontend
cd ../frontend
wrangler pages deploy . --project-name=my-shop

# 4. Gotowe! Twój sklep jest online 🚀
```

**URL sklepu:** `https://my-shop.pages.dev`

---

**Pro tip:** Użyj środowiska sandbox PayU dopóki nie zweryfikujesz, że wszystko działa!
