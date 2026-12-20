CREATE DATABASE IF NOT EXISTS hpstore_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hpstore_ai;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  description TEXT,
  image_url VARCHAR(1000),
  processor VARCHAR(120),
  ram_gb SMALLINT UNSIGNED,
  storage_gb SMALLINT UNSIGNED,
  camera_mp SMALLINT UNSIGNED,
  battery_mah SMALLINT UNSIGNED,
  screen_inches DECIMAL(4,1),
  os VARCHAR(80),
  price BIGINT UNSIGNED NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_products_catalog (active, brand, price),
  FULLTEXT INDEX idx_products_search (name, brand, description, processor)
);

CREATE TABLE IF NOT EXISTS price_sources (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  source_name VARCHAR(180) NOT NULL,
  source_url VARCHAR(1000),
  observed_price BIGINT UNSIGNED NOT NULL,
  observed_at DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_price_sources_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS carts (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_carts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cart_items (
  cart_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  PRIMARY KEY (cart_id, product_id),
  CONSTRAINT fk_cart_items_cart FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_product FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  status ENUM('pending', 'processing', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  total BIGINT UNSIGNED NOT NULL,
  shipping_address VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  product_name VARCHAR(180) NOT NULL,
  unit_price BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE IF NOT EXISTS rag_sources (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(180) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  source_type ENUM('product', 'manual') NOT NULL DEFAULT 'manual',
  product_id BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rag_sources_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Total terjual dan jumlah sumber harga dihitung di subquery terpisah agar baris
-- tidak berlipat ganda (join ganda ke order_items dan price_sources). Pesanan
-- berstatus 'cancelled' tidak dihitung sebagai terjual.
CREATE OR REPLACE VIEW v_product_catalog_summary AS
SELECT
  p.id,
  p.name,
  p.brand,
  p.processor,
  p.ram_gb,
  p.storage_gb,
  p.camera_mp,
  p.battery_mah,
  p.price,
  p.stock,
  p.active,
  COALESCE(sold.total_sold, 0) AS total_sold,
  COALESCE(src.price_source_count, 0) AS price_source_count
FROM products p
LEFT JOIN (
  SELECT oi.product_id, SUM(oi.quantity) AS total_sold
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
  GROUP BY oi.product_id
) sold ON sold.product_id = p.id
LEFT JOIN (
  SELECT product_id, COUNT(*) AS price_source_count
  FROM price_sources
  GROUP BY product_id
) src ON src.product_id = p.id;

DROP TRIGGER IF EXISTS trg_cart_items_touch_cart;
CREATE TRIGGER trg_cart_items_touch_cart
AFTER INSERT ON cart_items
FOR EACH ROW
UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.cart_id;

DROP TRIGGER IF EXISTS trg_cart_items_touch_cart_update;
CREATE TRIGGER trg_cart_items_touch_cart_update
AFTER UPDATE ON cart_items
FOR EACH ROW
UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.cart_id;

DROP TRIGGER IF EXISTS trg_cart_items_touch_cart_delete;
CREATE TRIGGER trg_cart_items_touch_cart_delete
AFTER DELETE ON cart_items
FOR EACH ROW
UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.cart_id;
