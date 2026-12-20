USE hpstore_ai;

-- DEMO ONLY: illustrative products, not live inventory or verified market prices.
INSERT INTO products
(name, brand, description, image_url, processor, ram_gb, storage_gb, camera_mp, battery_mah, screen_inches, price, stock, is_demo)
VALUES
('Nova X Pro 5G', 'Nova', 'DEMO ONLY. Contoh ponsel serbaguna dengan layar AMOLED.', 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=900', 'Astra 8 Gen 3', 12, 256, 50, 5000, 6.7, 12999000, 12, TRUE),
('PixelWave 9', 'PixelWave', 'DEMO ONLY. Contoh ponsel ringkas dengan kamera utama resolusi tinggi.', '/images/phone-fallback.svg', 'Tensor Q2', 8, 128, 48, 4600, 6.2, 8999000, 8, TRUE),
('Titan A5', 'Titan', 'DEMO ONLY. Contoh ponsel dengan baterai besar untuk pemakaian harian.', 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=900', 'Helio G99 Ultra', 8, 256, 64, 6000, 6.6, 5499000, 20, TRUE),
('One Core 12', 'One', 'DEMO ONLY. Contoh ponsel performa tinggi dengan pengisian cepat.', 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=900', 'Snapdragon 8s Gen 3', 16, 512, 50, 5400, 6.8, 10999000, 5, TRUE);

INSERT INTO price_sources (product_id, source_name, source_url, observed_price, observed_at)
SELECT id, 'Demo sample — not a market source', NULL, price, CURRENT_DATE FROM products WHERE is_demo = TRUE;
