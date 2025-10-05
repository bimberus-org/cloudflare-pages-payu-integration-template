# 🚀 Cloudflare Pages + PayU Integration Template

**Gotowy szablon do wdrożenia sklepu internetowego na Cloudflare Pages z integracją płatności PayU**

Ten szablon umożliwia szybkie uruchomienie w pełni funkcjonalnego sklepu internetowego z obsługą płatności online przez PayU oraz tradycyjnych przelewów bankowych.

---

## 📋 Spis treści

- [Cechy](#-cechy)
- [Wymagania](#-wymagania)
- [Szybki start](#-szybki-start)
- [Konfiguracja PayU](#-konfiguracja-payu)
- [Wdrożenie](#-wdrożenie)
- [Dostosowanie](#-dostosowanie)
- [Wsparcie](#-wsparcie)

---

## ✨ Cechy

### Frontend
- ✅ Responsywny design (mobile-first)
- ✅ Kalkulator ilości z dynamicznym obliczaniem ceny
- ✅ Formularz zamówienia z walidacją
- ✅ Integracja z PayU (przekierowanie na stronę płatności)
- ✅ Opcja tradycyjnego przelewu bankowego
- ✅ Modal z danymi do przelewu
- ✅ Funkcja kopiowania danych do schowka
- ✅ Strony: Regulamin, Polityka Prywatności
- ✅ Zgodność z wymogami PayU

### Backend (Cloudflare Worker)
- ✅ Obsługa zamówień przez PayU
- ✅ Obsługa zamówień z przelewem tradycyjnym
- ✅ Baza danych D1 (SQLite)
- ✅ Automatyczne generowanie numerów zamówień
- ✅ Email notifications (Resend.com)
- ✅ Webhook PayU dla potwierdzenia płatności
- ✅ Środowisko testowe (sandbox) i produkcyjne
- ✅ CORS handling

---

## 📦 Wymagania

### Konieczne konta:
1. **Cloudflare Account** - [Zarejestruj się](https://dash.cloudflare.com/sign-up)
2. **PayU Account** - [Zarejestruj się](https://www.payu.pl/)
3. **PayU Sandbox** (dla testów) - [Zarejestruj się](https://registration-merch-prod.snd.payu.com/)
4. **Resend.com** (opcjonalnie, dla email) - [Zarejestruj się](https://resend.com/)

### Narzędzia:
- Node.js (v16 lub nowszy)
- npm lub yarn
- Git
- Wrangler CLI: `npm install -g wrangler`

---

## 🚀 Szybki start

### 1. Sklonuj szablon

```bash
git clone https://github.com/your-username/cloudflare-pages-payu-integration-template.git
cd cloudflare-pages-payu-integration-template
```

### 2. Zainstaluj zależności

```bash
cd backend
npm install
```

### 3. Skonfiguruj zmienne środowiskowe

```bash
# Skopiuj plik przykładowy
cp .env.example .env

# Edytuj plik .env i wypełnij swoje dane
nano .env  # lub użyj swojego edytora
```

### 4. Utwórz bazę danych D1

```bash
# Zaloguj się do Cloudflare
wrangler login

# Utwórz bazę danych
wrangler d1 create your-database-name

# Zapisz zwrócone database_id i zaktualizuj wrangler.toml
```

### 5. Zainicjalizuj bazę danych

```bash
# Utwórz tabelę zamówień
wrangler d1 execute your-database-name --file=../docs/schema.sql
```

### 6. Ustaw sekrety Wrangler

```bash
# PayU Production
wrangler secret put PAYU_OAUTH_CLIENT_SECRET
wrangler secret put PAYU_SIGNATURE_KEY

# PayU Sandbox (dla testów)
wrangler secret put PAYU_SANDBOX_CLIENT_SECRET
wrangler secret put PAYU_SANDBOX_MD5

# Resend API (opcjonalnie)
wrangler secret put RESEND_API_KEY
```

### 7. Testuj lokalnie

```bash
# Worker (backend)
cd backend
wrangler dev --local

# Frontend (w osobnym terminalu)
cd frontend
python3 -m http.server 8000
# Otwórz: http://localhost:8000
```

### 8. Wdróż na produkcję

```bash
# Wdróż Worker
cd backend
wrangler deploy

# Wdróż Frontend na Cloudflare Pages
# Opcja 1: Przez dashboard Cloudflare Pages (polecane)
# Opcja 2: Przez Wrangler
wrangler pages deploy ../frontend --project-name=your-project-name
```

---

## 💳 Konfiguracja PayU

### 1. Sandbox (Testowanie)

Domyślnie szablon używa środowiska testowego:

```toml
# backend/wrangler.toml
PAYU_SANDBOX = "true"
PAYU_SANDBOX_POS_ID = "300746"
PAYU_SANDBOX_CLIENT_ID = "300746"
```

**Dane testowe kart:**
- Numer karty: `4444 3333 2222 1111`
- Data ważności: dowolna przyszła data
- CVV: `123`

### 2. Produkcja

Aby przełączyć się na konto produkcyjne:

1. Zaloguj się do panelu PayU: https://secure.payu.com/
2. Przejdź do: **Ustawienia → POS → Twój sklep → REST API (Checkout)**
3. Skopiuj dane:
   - `POS ID` → `PAYU_MERCHANT_POS_ID`
   - `OAuth Client ID` → `PAYU_OAUTH_CLIENT_ID`
   - `Second Key (MD5)` → `PAYU_SIGNATURE_KEY` (jako secret)
   - `OAuth Client Secret` → `PAYU_OAUTH_CLIENT_SECRET` (jako secret)

4. Zaktualizuj `backend/wrangler.toml`:

```toml
PAYU_SANDBOX = "false"
PAYU_MERCHANT_POS_ID = "your_production_pos_id"
PAYU_OAUTH_CLIENT_ID = "your_production_client_id"
```

5. Ustaw sekrety produkcyjne:

```bash
wrangler secret put PAYU_OAUTH_CLIENT_SECRET
# (wklej wartość, Enter 2x)

wrangler secret put PAYU_SIGNATURE_KEY
# (wklej wartość, Enter 2x)
```

### 3. Weryfikacja przez PayU

Po wdrożeniu strony na domenę produkcyjną, PayU wymaga weryfikacji:

1. Upewnij się, że strona zawiera:
   - ✅ Regulamin z pełnymi danymi firmy
   - ✅ Politykę prywatności
   - ✅ Dane kontaktowe
   - ✅ Opis produktów z cenami
   - ✅ Informacje o dostawie i zwrotach

2. Odpowiedz na email weryfikacyjny od PayU, potwierdzając spełnienie wymogów

---

## 🎨 Dostosowanie

### Zmiana wyglądu

Edytuj `frontend/style.css`:

```css
:root {
    --primary-color: #2c3e50;    /* Główny kolor */
    --secondary-color: #3498db;  /* Kolor akcentujący */
    --success-color: #27ae60;    /* Kolor sukcesu */
}
```

### Zmiana produktu

Edytuj `frontend/index.html` i `frontend/script.js`:

```javascript
// script.js - linia ~10
const PRODUCT_PRICE = 99.99;  // Zmień cenę

// script.js - funkcja calculateTotal()
// Dostosuj logikę rabatów/promocji
```

### Zmiana danych firmy

1. Zaktualizuj `.env`:
```bash
COMPANY_NAME="Twoja Firma"
COMPANY_NIP="XXX-XXX-XX-XX"
# ... itp
```

2. Zaktualizuj `frontend/regulamin.html` i `frontend/polityka-prywatnosci.html`

3. Zaktualizuj stopkę w `frontend/index.html`

### Dodanie nowych produktów

Możesz rozbudować szablon o:
- Katalog produktów
- Koszyk zakupowy
- Panel administracyjny

Zobacz dokumentację w katalogu `docs/` dla szczegółów.

---

## 📊 Struktura projektu

```
cloudflare-pages-payu-integration-template/
├── frontend/                    # Strona internetowa
│   ├── index.html              # Główna strona
│   ├── style.css               # Style CSS
│   ├── script.js               # JavaScript
│   ├── payment-success.html    # Strona sukcesu płatności
│   ├── regulamin.html          # Regulamin
│   └── polityka-prywatnosci.html  # Polityka prywatności
├── backend/                     # Cloudflare Worker
│   ├── src/
│   │   ├── index.js            # Główny plik Worker
│   │   └── payu-api.js         # Integracja PayU
│   ├── package.json            # Zależności
│   └── wrangler.toml           # Konfiguracja Worker
├── docs/                        # Dokumentacja
│   ├── schema.sql              # Schema bazy danych
│   ├── SETUP_GUIDE.md          # Szczegółowy przewodnik
│   ├── PAYU_GUIDE.md           # Dokumentacja PayU
│   └── TROUBLESHOOTING.md      # Rozwiązywanie problemów
├── .env.example                # Przykład konfiguracji
├── .gitignore                  # Ignorowane pliki
└── README.md                   # Ten plik
```

---

## 🔧 Komendy

```bash
# Backend
wrangler dev              # Uruchom lokalnie
wrangler deploy           # Wdróż na produkcję
wrangler tail             # Zobacz logi na żywo
wrangler d1 execute DB    # Wykonaj SQL

# Frontend
python3 -m http.server 8000  # Lokalny serwer
wrangler pages deploy     # Wdróż na Pages
```

---

## 🐛 Rozwiązywanie problemów

### Płatność PayU nie działa

1. Sprawdź logi Worker:
```bash
wrangler tail
```

2. Zweryfikuj dane PayU w panelu: https://secure.payu.com/

3. Sprawdź czy sekrety są ustawione:
```bash
wrangler secret list
```

4. Zobacz więcej w: `docs/TROUBLESHOOTING.md`

### Zamówienia nie zapisują się w bazie

1. Sprawdź czy baza została utworzona:
```bash
wrangler d1 list
```

2. Sprawdź zawartość bazy:
```bash
wrangler d1 execute your-database-name --command="SELECT * FROM orders"
```

### Email nie wysyła się

1. Sprawdź API key Resend:
```bash
wrangler secret put RESEND_API_KEY
```

2. Zweryfikuj domenę w panelu Resend: https://resend.com/domains

---

## 📚 Dokumentacja

- [Szczegółowy przewodnik konfiguracji](docs/SETUP_GUIDE.md)
- [Dokumentacja PayU](docs/PAYU_GUIDE.md)
- [Rozwiązywanie problemów](docs/TROUBLESHOOTING.md)
- [FAQ](docs/FAQ.md)

---

## 🤝 Wsparcie

Jeśli masz pytania lub problemy:

1. Sprawdź [FAQ](docs/FAQ.md)
2. Przeczytaj [Troubleshooting](docs/TROUBLESHOOTING.md)
3. Otwórz Issue na GitHubie

---

## 📝 Licencja

MIT License - zobacz plik [LICENSE](LICENSE)

---

## 🙏 Podziękowania

- [Cloudflare](https://cloudflare.com) - za infrastrukturę
- [PayU](https://www.payu.pl/) - za system płatności
- [Resend](https://resend.com/) - za obsługę email

---

**Powodzenia w sprzedaży! 🎉**
