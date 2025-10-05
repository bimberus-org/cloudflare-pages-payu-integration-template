# ❓ FAQ - Najczęściej zadawane pytania

## Ogólne

### Czy ten szablon jest darmowy?

**Tak!** Szablon jest całkowicie darmowy i open source (licencja MIT).

Koszty mogą wystąpić tylko jeśli przekroczysz darmowe limity:
- **Cloudflare Workers**: 100,000 requestów/dzień (Free)
- **Cloudflare Pages**: Nielimitowane (Free)
- **Cloudflare D1**: 5 GB storage, 5M read/dzień (Free)
- **PayU**: Prowizja od transakcji (~2-3%)
- **Resend**: 100 emaili/dzień, 3000/miesiąc (Free)

### Czy muszę mieć domenę?

**Nie.** Możesz używać domeny Cloudflare:
- Pages: `your-project.pages.dev`
- Worker: `your-worker.your-subdomain.workers.dev`

Ale dla profesjonalnego sklepu **zalecamy własną domenę**.

### Czy mogę używać tego do sprzedaży usług?

**Tak!** Szablon działa dla:
- Produktów fizycznych (książki, odzież, elektronika)
- Produktów cyfrowych (ebooki, kursy, oprogramowanie)
- Usług (konsultacje, rezerwacje)

Pamiętaj tylko aby dostosować opis i regulamin.

---

## PayU

### Ile kosztuje integracja PayU?

**Rejestracja i integracja:** Darmowa  
**Prowizja od transakcji:** ~2-3% (zależy od negocjacji)  
**Opłata miesięczna:** 0 zł dla małych sklepów

### Jak długo trwa aktywacja konta PayU?

**Sandbox (testowe):** Natychmiast  
**Produkcja:** 1-5 dni roboczych (wymaga weryfikacji dokumentów)

### Czy mogę testować bez rejestracji w PayU?

**Tak!** Użyj publicznego sandbox:
- POS ID: 300746
- Client Secret: (w dokumentacji)
- Testowa karta: 4444 3333 2222 1111

### Czy klienci muszą mieć konto PayU?

**Nie.** Klienci mogą płacić jako goście, bez rejestracji.

### Jakie metody płatności obsługuje PayU?

- 💳 Karty: Visa, Mastercard, Maestro
- 🏦 Przelewy online: mBank, ING, Pekao, Millennium, etc.
- 📱 BLIK
- 💰 Raty (opcjonalnie)
- ⏰ Płatności odroczone (opcjonalnie)

---

## Cloudflare

### Czy potrzebuję konta Cloudflare Pro?

**Nie.** Plan **Free** jest wystarczający dla większości sklepów.

### Ile zamówień może obsłużyć ten setup?

Z planem Free:
- **Workers:** 100,000 requestów/dzień = ~3,000 zamówień/dzień
- **D1:** 5M read/dzień = praktycznie nielimitowane dla małego sklepu
- **Pages:** Nielimitowane

Dla większych sklepów rozważ upgrade do **Workers Paid** ($5/mies) lub **Pro** ($20/mies).

### Czy mogę używać kilku domen?

**Tak.** Możesz dodać wiele domen w Cloudflare Pages (Custom Domains).

### Co się stanie jeśli przekroczę limity?

- **Free plan:** Requests będą throttled (opóźnione)
- **Paid plan:** Automatycznie naliczane dodatkowe opłaty według użycia

---

## Baza danych

### Czy D1 jest wystarczające dla sklepu?

**Tak** dla małych-średnich sklepów (do ~10,000 zamówień).

Dla większych rozważ:
- **Cloudflare D1 Paid** (gdy free limit nie wystarcza)
- **PostgreSQL** (np. Neon, Supabase)
- **MySQL** (np. PlanetScale)

### Jak zrobić backup bazy danych?

```bash
# Export wszystkich zamówień do JSON
wrangler d1 execute your-db --command="SELECT * FROM orders" --json > backup.json

# Export do CSV
wrangler d1 execute your-db --command="SELECT * FROM orders" > backup.csv
```

Zalecamy automatyczne backupy (cron job) raz dziennie.

### Czy mogę migrować do innej bazy później?

**Tak.** D1 to standard SQLite, łatwo wyeksportować dane i zaimportować gdzie indziej.

---

## Email

### Czy muszę używać Resend?

**Nie.** Możesz użyć:
- **MailChannels** (darmowy dla Cloudflare Workers)
- **SendGrid** (100 emaili/dzień darmowo)
- **Własny SMTP**

Resend jest polecany ze względu na prostotę i niezawodność.

### Czy mogę wysyłać z Gmail?

**Nie zalecamy.** Gmail ma limity i nie jest przeznaczony do transakcyjnych emaili.

### Jak dodać logo do emaili?

Edytuj template email w `backend/src/index.js`:

```javascript
const emailHTML = `
  <img src="https://yoursite.com/logo.png" alt="Logo" width="200">
  <h1>Dziękujemy za zamówienie!</h1>
  ...
`;
```

---

## Customizacja

### Jak zmienić wygląd strony?

Edytuj `frontend/style.css`:

```css
:root {
    --primary-color: #yourcolor;    /* Główny kolor */
    --secondary-color: #yourcolor;  /* Kolor akcentów */
}
```

### Jak dodać więcej produktów?

**Opcja 1:** Duplikuj szablon dla każdego produktu (prosta metoda)  
**Opcja 2:** Stwórz katalog produktów z dynamicznym ładowaniem (zaawansowane)

Przykład prostej metody:
```
/product1.html
/product2.html
/product3.html
```

### Jak dodać rabaty/promocje?

Edytuj `frontend/script.js`:

```javascript
function calculateTotal() {
  const quantity = parseInt(quantityInput.value) || 1;
  let total = PRODUCT_PRICE * quantity;
  
  // Rabat 10% przy zakupie 5+ sztuk
  if (quantity >= 5) {
    total = total * 0.9;
  }
  
  totalPriceElement.textContent = total.toFixed(2) + ' zł';
}
```

### Jak dodać śledzenie zamówień?

Potrzebujesz:
1. Dodać pole `tracking_number` do bazy danych
2. Stworzyć stronę `/track-order.html`
3. Dodać endpoint w Worker: `/track/:order_number`

---

## Bezpieczeństwo

### Czy płatności są bezpieczne?

**Tak.** Płatności są obsługiwane przez PayU (certyfikat PCI DSS Level 1).  
Twoja strona **nie** przechowuje danych kart.

### Jak chronić webhook przed fałszywymi requestami?

Worker automatycznie weryfikuje podpis `OpenPayu-Signature` z PayU.

### Czy muszę mieć SSL?

**Tak, automatycznie.** Cloudflare zapewnia darmowe SSL dla wszystkich stron.

### Jak zabezpieczyć panel administracyjny?

Szablon nie zawiera panelu admina. Możesz:
1. Używać `wrangler d1 execute` do przeglądania zamówień
2. Dodać Cloudflare Access dla ochrony dashboardu
3. Stworzyć panel z uwierzytelnianiem (np. Auth0)

---

## Wydajność

### Jak szybko działa ten setup?

**Bardzo szybko!** Cloudflare Workers działa w 300+ lokalizacjach worldwide:
- Worker response time: <50ms
- PayU redirect: <200ms
- Total time to payment: <1s

### Czy mogę użyć CDN dla obrazków?

**Tak.** Cloudflare automatycznie cache'uje obrazki.

Dodatkowo możesz użyć:
- **Cloudflare Images** ($5/mies)
- **Imgix**
- **Cloudinary** (darmowy tier)

### Jak zoptymalizować stronę?

```bash
# 1. Zminifikuj CSS/JS
npm install -g terser cssnano-cli

terser frontend/script.js -o frontend/script.min.js
cssnano frontend/style.css frontend/style.min.css

# 2. Skompresuj obrazki
# Użyj: https://tinypng.com/ lub https://squoosh.app/

# 3. Włącz Cloudflare optimization:
# Dashboard → Speed → Optimization → Auto Minify (CSS, JS, HTML)
```

---

## Rozwój

### Jak dodać Google Analytics?

Dodaj do `<head>` w `frontend/index.html`:

```html
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

### Jak dodać Facebook Pixel?

Podobnie, dodaj kod Pixela do `<head>`.

### Jak dodać czat na żywo?

Możesz użyć:
- **Tawk.to** (darmowy)
- **Crisp** (darmowy plan)
- **Intercom** (płatny)

Wystarczy dodać ich snippet do HTML.

### Jak stworzyć panel administracyjny?

Rekomendujemy:
1. **Cloudflare Workers Dashboard** - do zarządzania Workerem
2. **Retool** - do budowy custom admin panelu
3. **Custom React app** - dla pełnej kontroli

---

## Migracja

### Jak przenieść z innej platformy?

**Z WooCommerce/Shopify:**
1. Wyeksportuj zamówienia do CSV
2. Zaimportuj do D1 używając `wrangler d1 execute --file=import.sql`

**Z Node.js/Express:**
Ten szablon został stworzony właśnie z takiej migracji! 🎉

### Jak zachować stare zamówienia?

```sql
-- Import starych zamówień
INSERT INTO orders (order_number, customer_name, customer_email, ...)
VALUES 
  ('OLD-001', 'Jan Kowalski', 'jan@example.com', ...),
  ('OLD-002', 'Anna Nowak', 'anna@example.com', ...);
```

---

## Wsparcie i rozwój

### Gdzie mogę zgłosić bug?

Otwórz Issue na GitHubie z:
- Opisem problemu
- Krokami do reprodukcji
- Logami (jeśli możliwe)

### Czy mogę przyczynić się do rozwoju?

**Tak!** Pull requesty są mile widziane. Zobacz CONTRIBUTING.md.

### Czy mogę użyć tego komercyjnie?

**Tak!** Licencja MIT pozwala na komercyjne użycie.

### Czy oferujecie płatne wsparcie?

Obecnie nie, ale możesz:
1. Sprawdzić dokumentację
2. Zadać pytanie na GitHub Issues
3. Skontaktować się z społecznością Cloudflare

---

## Dodatkowe pytania?

Jeśli nie znalazłeś odpowiedzi:
1. Sprawdź [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
2. Przeczytaj [SETUP_GUIDE.md](SETUP_GUIDE.md)
3. Zobacz [PayU dokumentację](https://developers.payu.com/)
4. Otwórz Issue na GitHubie

**Powodzenia! 🚀**
