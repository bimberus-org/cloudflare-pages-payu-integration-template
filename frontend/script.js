// Stałe cenowe
const BOOK_PRICE = 97.00;
const SHIPPING_COST = 11.99;
const WORKER_URL = 'https://gbook-worker-simple.glichocki.workers.dev';

// Inicjalizacja po załadowaniu DOM
document.addEventListener('DOMContentLoaded', function() {
    updateCalculation();
    setupQuantityControls();
    setupPaymentButtons();
});

// Obsługa zmiany ilości w rozwijanej liście
function setupQuantityControls() {
    const quantitySelect = document.getElementById('quantity');
    
    // Zmiana w liście rozwijanej
    quantitySelect.addEventListener('change', function() {
        updateCalculation();
    });
}

// Funkcja przeliczająca kwoty
function updateCalculation() {
    const quantity = parseInt(document.getElementById('quantity').value) || 1;
    
    // Oblicz kwoty
    const booksTotal = quantity * BOOK_PRICE;
    const grandTotal = booksTotal + SHIPPING_COST;
    
    // Aktualizuj wyświetlanie
    document.getElementById('displayQuantity').textContent = quantity;
    document.getElementById('booksTotal').textContent = booksTotal.toFixed(2).replace('.', ',') + ' zł';
    document.getElementById('grandTotal').innerHTML = '<strong>' + grandTotal.toFixed(2).replace('.', ',') + ' zł</strong>';
}

// Funkcja pobierająca dane zamówienia z formularza
function getOrderData() {
    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const address = document.getElementById('address').value;
    const quantity = parseInt(document.getElementById('quantity').value);
    
    // Oblicz kwoty
    const booksTotal = quantity * BOOK_PRICE;
    const grandTotal = booksTotal + SHIPPING_COST;
    
    return {
        name: name,
        email: email,
        address: address,
        bookTitle: 'Tamtego Mazowsza już nie ma',
        quantity: quantity,
        book_price: BOOK_PRICE,
        books_total: booksTotal,
        shipping_cost: SHIPPING_COST,
        grand_total: grandTotal,
        amount: grandTotal,
        price: `${quantity} szt. × ${BOOK_PRICE.toFixed(2).replace('.', ',')} zł + ${SHIPPING_COST.toFixed(2).replace('.', ',')} zł wysyłki = ${grandTotal.toFixed(2).replace('.', ',')} zł`
    };
}

// Konfiguracja przycisków płatności
function setupPaymentButtons() {
    // Obsługa przycisku PayU - płatność online
    const payuButton = document.getElementById('payuButton');
    if (payuButton) {
        payuButton.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Walidacja formularza
            const form = document.getElementById('orderForm');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            
            createPayUPayment();
        });
    }
    
    // Obsługa przycisku przelewu tradycyjnego
    const traditionalButton = document.getElementById('traditionalTransferButton');
    if (traditionalButton) {
        traditionalButton.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Walidacja formularza
            const form = document.getElementById('orderForm');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            
            // Obsługa submit formularza
            const orderData = getOrderData();
            console.log('Wysyłam zamówienie (przelew tradycyjny):', orderData);
            
            // Wysyłanie danych zamówienia na Cloudflare Worker
            fetch(`${WORKER_URL}/send-order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(orderData)
            })
            .then(response => response.json())
            .then(data => {
                if (data.success && data.transferDetails) {
                    // Resetowanie formularza
                    document.getElementById('orderForm').reset();
                    document.getElementById('quantity').value = '1';
                    updateCalculation();
                    
                    // Pokaż modal z danymi do przelewu
                    showTransferModal(data.transferDetails);
                } else {
                    alert('Wystąpił błąd podczas przetwarzania zamówienia. Proszę spróbować ponownie.');
                }
            })
            .catch(error => {
                console.error('Błąd:', error);
                alert('Wystąpił błąd podczas przetwarzania zamówienia. Proszę spróbować ponownie.');
            });
        });
    }
}

/**
 * Tworzy płatność PayU i przekierowuje na stronę PayU
 */
function createPayUPayment() {
    const orderData = getOrderData();
    
    console.log('Tworzenie płatności PayU:', orderData);
    
    const payuButton = document.getElementById('payuButton');
    const originalText = payuButton.innerHTML;
    payuButton.innerHTML = '⏳ Przekierowywanie...';
    payuButton.style.opacity = '0.6';
    payuButton.disabled = true;
    
    // Utwórz płatność PayU
    fetch(`${WORKER_URL}/create-payment`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(orderData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success && data.paymentUrl) {
            console.log('Płatność utworzona, przekierowuję:', data);
            // Przekieruj do PayU
            window.location.href = data.paymentUrl;
        } else {
            payuButton.innerHTML = originalText;
            payuButton.style.opacity = '';
            payuButton.disabled = false;
            alert('Wystąpił błąd podczas tworzenia płatności. Proszę spróbować ponownie.');
            console.error('Payment error:', data);
        }
    })
    .catch(error => {
        payuButton.innerHTML = originalText;
        payuButton.style.opacity = '';
        payuButton.disabled = false;
        console.error('Błąd:', error);
        alert('Wystąpił błąd podczas łączenia z systemem płatności. Proszę spróbować ponownie.');
    });
}
/**
 * Ładuje dostępne metody płatności z PayU
 */
/**
 * Pokazuje modal z danymi do przelewu
 */
function showTransferModal(transferDetails) {
    const modal = document.getElementById('transferModal');
    
    // Wypełnij dane
    document.getElementById('accountNumber').textContent = transferDetails.accountNumber;
    document.getElementById('accountHolder').textContent = transferDetails.accountHolder;
    document.getElementById('transferAmount').textContent = transferDetails.amount + ' zł';
    document.getElementById('transferTitle').textContent = transferDetails.title;
    
    // Pokaż modal
    modal.style.display = 'block';
    
    // Obsługa zamknięcia
    const closeBtn = modal.querySelector('.modal-close');
    closeBtn.onclick = closeTransferModal;
    
    // Zamknij po kliknięciu poza modalem
    window.onclick = function(event) {
        if (event.target == modal) {
            closeTransferModal();
        }
    }
}

/**
 * Zamyka modal
 */
function closeTransferModal() {
    const modal = document.getElementById('transferModal');
    modal.style.display = 'none';
}

/**
 * Kopiuje tekst do schowka
 */
function copyToClipboard(elementId, event) {
    const element = document.getElementById(elementId);
    const text = element.textContent;
    
    // Użyj Clipboard API
    navigator.clipboard.writeText(text).then(() => {
        // Pokaż wizualny feedback
        const btn = event.target;
        const originalText = btn.textContent;
        btn.textContent = '✓ Skopiowano!';
        btn.style.background = '#229954';
        
        setTimeout(() => {
            btn.textContent = originalText;
            btn.style.background = '';
        }, 2000);
    }).catch(err => {
        console.error('Błąd kopiowania:', err);
        alert('Nie udało się skopiować. Proszę skopiować ręcznie.');
    });
}
