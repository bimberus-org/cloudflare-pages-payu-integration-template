-- =============================================================================
-- CLOUDFLARE D1 DATABASE SCHEMA
-- =============================================================================
-- Tabela zamówień dla integracji PayU
-- 
-- Użycie:
-- wrangler d1 execute your-database-name --file=schema.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    
    -- Dane klienta
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    
    -- Szczegóły zamówienia
    quantity INTEGER NOT NULL,
    total_amount REAL NOT NULL,
    payment_method TEXT NOT NULL,  -- 'payu' lub 'transfer'
    
    -- Status zamówienia
    status TEXT NOT NULL DEFAULT 'pending',  -- pending, paid, cancelled, completed
    
    -- PayU
    payu_order_id TEXT,
    payu_status TEXT,
    
    -- Timestamps
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME
);

-- Index dla szybkiego wyszukiwania
CREATE INDEX IF NOT EXISTS idx_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_payu_order_id ON orders(payu_order_id);
CREATE INDEX IF NOT EXISTS idx_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_created_at ON orders(created_at);

-- =============================================================================
-- PRZYKŁADOWE ZAPYTANIA
-- =============================================================================

-- Sprawdź wszystkie zamówienia:
-- SELECT * FROM orders ORDER BY created_at DESC;

-- Znajdź zamówienie po numerze:
-- SELECT * FROM orders WHERE order_number = 'Zamówienie#200';

-- Zamówienia oczekujące na płatność:
-- SELECT * FROM orders WHERE status = 'pending' ORDER BY created_at DESC;

-- Zamówienia opłacone:
-- SELECT * FROM orders WHERE status = 'paid' ORDER BY paid_at DESC;

-- Statystyki:
-- SELECT 
--   payment_method, 
--   COUNT(*) as count, 
--   SUM(total_amount) as total 
-- FROM orders 
-- GROUP BY payment_method;
