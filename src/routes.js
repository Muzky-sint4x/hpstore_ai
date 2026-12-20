const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const db = require('./db');
const { authenticate, requireAdmin } = require('./auth');
const rag = require('./rag');
const { rateLimit } = require('./rateLimit');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Terlalu banyak percobaan masuk/daftar. Coba lagi dalam beberapa menit.'
});
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Terlalu banyak pertanyaan ke HPStore AI. Coba lagi sebentar lagi.'
});

const imageUrlSchema = z.string().trim().max(1000).refine(
  (value) => value.startsWith('/') || /^https?:\/\//i.test(value),
  'URL gambar harus berupa path lokal (/images/...) atau URL http/https.'
);

const productSchema = z.object({
  name: z.string().trim().min(2).max(180),
  brand: z.string().trim().min(1).max(80),
  description: z.string().max(10000).optional().nullable(),
  image_url: imageUrlSchema.optional().nullable(),
  processor: z.string().max(120).optional().nullable(),
  ram_gb: z.coerce.number().int().min(1).max(128).optional().nullable(),
  storage_gb: z.coerce.number().int().min(1).max(8192).optional().nullable(),
  camera_mp: z.coerce.number().int().min(1).max(1000).optional().nullable(),
  battery_mah: z.coerce.number().int().min(1).max(50000).optional().nullable(),
  screen_inches: z.coerce.number().min(1).max(20).optional().nullable(),
  os: z.string().max(80).optional().nullable(),
  price: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  stock: z.coerce.number().int().min(0).max(100000),
  is_demo: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true)
});
const idParam = z.coerce.number().int().positive();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const insertProduct = `INSERT INTO products
 (name, brand, description, image_url, processor, ram_gb, storage_gb, camera_mp, battery_mah, screen_inches, os, price, stock, is_demo, active)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const productFields = (product) => [
  product.name, product.brand, product.description ?? null, product.image_url ?? null,
  product.processor ?? null, product.ram_gb ?? null, product.storage_gb ?? null,
  product.camera_mp ?? null, product.battery_mah ?? null, product.screen_inches ?? null,
  product.os ?? null, product.price, product.stock, product.is_demo, product.active
];

function processorTierScore(processor) {
  const text = String(processor || '').toLowerCase();
  if (!text) return 0.4;
  if (/8 gen 3|a17 pro|dimensity 9300|8 gen 4/.test(text)) return 1.0;
  if (/8s gen 3|8 gen 2|a16|dimensity 8300|dimensity 9200/.test(text)) return 0.9;
  if (/7\+ gen|7 gen 3|a15|dimensity 8200|8\+ gen 1|8 gen 1/.test(text)) return 0.8;
  if (/7s gen 2|exynos 1480|dimensity 7200|dimensity 7050|778g/.test(text)) return 0.68;
  if (/dimensity 6|helio g99|695|685/.test(text)) return 0.52;
  return 0.55;
}

function buildSmartMatchResult(product, input) {
  const ramNorm = Math.min((Number(product.ram_gb) || 0) / 16, 1);
  const storageNorm = Math.min((Number(product.storage_gb) || 0) / 512, 1);
  const cameraNorm = Math.min((Number(product.camera_mp) || 0) / 200, 1);
  const batteryNorm = Math.min((Number(product.battery_mah) || 0) / 6000, 1);
  const cpuNorm = processorTierScore(product.processor);
  const screenNorm = Math.min((Number(product.screen_inches) || 6.1) / 6.8, 1);

  const priority = input.priority || 'balanced';
  const weights = {
    camera: { camera: 0.48, cpu: 0.18, ram: 0.14, storage: 0.1, battery: 0.1, screen: 0 },
    gaming: { cpu: 0.42, ram: 0.28, battery: 0.16, storage: 0.08, screen: 0.06, camera: 0 },
    performance: { cpu: 0.45, ram: 0.3, storage: 0.15, battery: 0.1, camera: 0, screen: 0 },
    battery: { battery: 0.52, ram: 0.18, storage: 0.14, cpu: 0.16, camera: 0, screen: 0 },
    multitasking: { ram: 0.42, storage: 0.28, cpu: 0.2, battery: 0.1, camera: 0, screen: 0 },
    balanced: { cpu: 0.24, ram: 0.22, storage: 0.18, camera: 0.18, battery: 0.18, screen: 0 }
  }[priority] || { cpu: 0.24, ram: 0.22, storage: 0.18, camera: 0.18, battery: 0.18, screen: 0 };

  let raw =
    cpuNorm * weights.cpu +
    ramNorm * weights.ram +
    storageNorm * weights.storage +
    cameraNorm * weights.camera +
    batteryNorm * weights.battery +
    screenNorm * weights.screen;

  if (input.processor && String(product.processor || '').toLowerCase().includes(input.processor.toLowerCase())) {
    raw = Math.min(raw + 0.08, 1);
  }
  const score = Math.max(45, Math.min(99, Math.round(raw * 100)));

  const reasons = [];
  if (priority === 'camera' && product.camera_mp) reasons.push(`Kamera ${product.camera_mp} MP`);
  if ((priority === 'gaming' || priority === 'performance') && product.processor) reasons.push(`Chipset kencang ${product.processor}`);
  if (priority === 'battery' && product.battery_mah) reasons.push(`Baterai besar ${product.battery_mah} mAh`);
  if (priority === 'multitasking' && product.ram_gb) reasons.push(`RAM lega ${product.ram_gb} GB`);
  if (!reasons.length) {
    if (product.processor) reasons.push(product.processor);
    if (product.ram_gb && product.storage_gb) reasons.push(`${product.ram_gb}/${product.storage_gb} GB`);
    if (product.battery_mah) reasons.push(`${product.battery_mah} mAh`);
  }
  reasons.push(`sesuai budget`);

  return {
    ...product,
    smartMatchScore: score,
    matchReason: `Unggul karena ${reasons.join(' · ')}`
  };
}

router.get('/health', asyncRoute(async (_req, res) => {
  await db.query('SELECT 1');
  const chromadb = await rag.checkChromaHealth();
  res.json({ status: 'ok', database: 'connected', chromadb });
}));

router.post('/auth/register', authLimiter, asyncRoute(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(190),
    password: z.string().min(8).max(100)
  }).parse(req.body);
  const [result] = await db.execute(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    [input.name, input.email.toLowerCase(), await bcrypt.hash(input.password, 12)]
  );
  const user = { id: String(result.insertId), name: input.name, email: input.email.toLowerCase(), role: 'customer' };
  res.status(201).json({ user, token: jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' }) });
}));

router.post('/auth/login', authLimiter, asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const [users] = await db.execute('SELECT id, name, email, password_hash, role FROM users WHERE email = ?', [input.email.toLowerCase()]);
  if (!users.length || !(await bcrypt.compare(input.password, users[0].password_hash))) {
    return res.status(401).json({ error: 'Email atau kata sandi salah.' });
  }
  const row = users[0];
  const user = { id: String(row.id), name: row.name, email: row.email, role: row.role };
  res.json({ user, token: jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' }) });
}));

router.get('/products', asyncRoute(async (req, res) => {
  const filters = z.object({
    q: z.string().trim().max(120).optional(),
    brand: z.string().trim().max(80).optional(),
    processor: z.string().trim().max(120).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    minRam: z.coerce.number().int().min(1).optional(),
    minStorage: z.coerce.number().int().min(1).optional(),
    minCamera: z.coerce.number().int().min(1).optional(),
    minBattery: z.coerce.number().int().min(1).optional(),
    sort: z.enum(['price_asc', 'price_desc', 'newest', 'popular']).optional()
  }).parse(req.query);
  const where = ['p.active = TRUE'];
  const values = [];
  for (const [field, column, operator] of [
    ['brand', 'p.brand', '='], ['processor', 'p.processor', 'LIKE'],
    ['minPrice', 'p.price', '>='], ['maxPrice', 'p.price', '<='],
    ['minRam', 'p.ram_gb', '>='], ['minStorage', 'p.storage_gb', '>='],
    ['minCamera', 'p.camera_mp', '>='], ['minBattery', 'p.battery_mah', '>=']
  ]) {
    if (filters[field] !== undefined) {
      where.push(`${column} ${operator} ?`);
      values.push(operator === 'LIKE' ? `%${filters[field]}%` : filters[field]);
    }
  }
  if (filters.q) {
    where.push('(p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR p.processor LIKE ?)');
    values.push(...Array(4).fill(`%${filters.q}%`));
  }
  const order = filters.sort === 'price_asc' ? 'p.price ASC' :
    filters.sort === 'price_desc' ? 'p.price DESC' :
      filters.sort === 'popular' ? 'sold_count DESC, p.stock DESC, p.created_at DESC' :
        'p.created_at DESC';
  const [products] = await db.execute(
    `SELECT p.*, COALESCE(sold.total_sold, 0) AS sold_count
     FROM products p
     LEFT JOIN (
       SELECT oi.product_id, SUM(oi.quantity) AS total_sold
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
       GROUP BY oi.product_id
     ) sold ON sold.product_id = p.id
     WHERE ${where.join(' AND ')}
     ORDER BY ${order}
     LIMIT 100`,
    values
  );
  const [brandRows] = await db.query('SELECT DISTINCT brand FROM products WHERE active = TRUE ORDER BY brand ASC');
  res.json({ products, brands: brandRows.map((row) => row.brand) });
}));

router.get('/products/:id', asyncRoute(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const [products] = await db.execute('SELECT * FROM products WHERE id = ? AND active = TRUE', [id]);
  if (!products.length) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
  const [prices] = await db.execute(
    'SELECT source_name, source_url, observed_price, observed_at FROM price_sources WHERE product_id = ? ORDER BY observed_at DESC',
    [id]
  );
  res.json({ product: products[0], priceSources: prices });
}));

router.post('/ai/ask', aiLimiter, asyncRoute(async (req, res) => {
  const { question, history } = z.object({
    question: z.string().trim().min(3).max(1000),
    history: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().max(4000)
    })).max(20).optional()
  }).parse(req.body);
  const matches = await rag.retrieve(question);
  res.json(await rag.answer(question, matches, history));
}));

router.post('/ai/smart-match', asyncRoute(async (req, res) => {
  const input = z.object({
    budget: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    ram: z.coerce.number().int().min(1).optional(),
    storage: z.coerce.number().int().min(1).optional(),
    camera: z.coerce.number().int().min(1).optional(),
    battery: z.coerce.number().int().min(1).optional(),
    processor: z.string().max(120).optional(),
    priority: z.enum(['', 'balanced', 'gaming', 'camera', 'performance', 'battery', 'multitasking']).optional()
  }).parse(req.body);

  const where = ['active = TRUE', 'price <= ?'];
  const values = [input.budget];
  if (input.ram !== undefined) {
    where.push('ram_gb >= ?');
    values.push(input.ram);
  }
  if (input.storage !== undefined) {
    where.push('storage_gb >= ?');
    values.push(input.storage);
  }
  if (input.processor?.trim()) {
    where.push('processor LIKE ?');
    values.push(`%${input.processor.trim()}%`);
  }

  const [products] = await db.execute(
    `SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY price DESC LIMIT 100`,
    values
  );

  const ranked = products
    .map((product) => buildSmartMatchResult(product, input))
    .sort((a, b) => b.smartMatchScore - a.smartMatchScore || Number(a.price) - Number(b.price));

  let alternatives = [];
  if (!ranked.length) {
    const [altRows] = await db.execute(
      'SELECT * FROM products WHERE active = TRUE AND price <= ? ORDER BY price ASC LIMIT 6',
      [Math.round(input.budget * 1.25)]
    );
    alternatives = altRows.map((product) => buildSmartMatchResult(product, input)).slice(0, 3);
  }

  res.json({ products: ranked, alternatives });
}));

router.post('/ai/compare', asyncRoute(async (req, res) => {
  const { ids } = z.object({ ids: z.array(idParam).min(2).max(4) }).parse(req.body);
  const placeholders = ids.map(() => '?').join(',');
  const [products] = await db.execute(
    `SELECT * FROM products WHERE active = TRUE AND id IN (${placeholders})`, ids
  );
  const byId = new Map(products.map((item) => [String(item.id), item]));
  res.json({ products: ids.map((id) => byId.get(String(id))).filter(Boolean) });
}));

router.post('/ai/upgrade', asyncRoute(async (req, res) => {
  const input = z.object({
    currentProductId: idParam,
    budget: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER).optional()
  }).parse(req.body);
  const [currentRows] = await db.execute('SELECT * FROM products WHERE id = ? AND active = TRUE', [input.currentProductId]);
  if (!currentRows.length) return res.status(404).json({ error: 'Produk acuan tidak ditemukan.' });
  const current = currentRows[0];
  const budget = input.budget || Number.MAX_SAFE_INTEGER;
  const [candidates] = await db.execute(
    'SELECT * FROM products WHERE active = TRUE AND id != ? AND price <= ? ORDER BY price ASC LIMIT 200',
    [input.currentProductId, budget]
  );

  const specs = [
    ['ram_gb', 'RAM', 'GB'],
    ['storage_gb', 'Penyimpanan', 'GB'],
    ['camera_mp', 'Kamera', 'MP'],
    ['battery_mah', 'Baterai', 'mAh'],
    ['screen_inches', 'Layar', 'inci']
  ];

  const currentCpu = processorTierScore(current.processor);

  const upgrades = candidates.map((product) => {
    const improvements = specs
      .filter(([field]) => Number(current[field]) > 0 && Number(product[field]) > Number(current[field]))
      .map(([field, label, unit]) => ({
        label,
        from: `${current[field]} ${unit}`,
        to: `${product[field]} ${unit}`
      }));

    const candidateCpu = processorTierScore(product.processor);
    if (candidateCpu > currentCpu + 0.05 && product.processor && current.processor) {
      improvements.unshift({
        label: 'Chipset',
        from: current.processor,
        to: product.processor
      });
    }

    const majorDowngrades = [
      Number(product.ram_gb) < Number(current.ram_gb),
      Number(product.storage_gb) < Number(current.storage_gb),
      candidateCpu < currentCpu - 0.1
    ].filter(Boolean).length;

    const priceDifference = Number(product.price) - Number(current.price);
    const performanceGain = candidateCpu > currentCpu + 0.05
      ? `Peningkatan kelas chipset ke ${product.processor}`
      : Number(product.ram_gb) > Number(current.ram_gb)
        ? `Multitasking lebih lancar dengan RAM ${product.ram_gb} GB`
        : 'Peningkatan kapasitas fitur & hardware';

    const advantages = [
      product.processor ? `Chipset ${product.processor}` : null,
      product.camera_mp ? `Kamera ${product.camera_mp} MP` : null,
      product.battery_mah ? `Baterai ${product.battery_mah} mAh` : null,
      product.os ? `OS ${product.os}` : null
    ].filter(Boolean);

    return {
      ...product,
      improvements,
      majorDowngrades,
      priceDifference,
      performanceGain,
      advantages
    };
  })
    .filter((product) => product.improvements.length > 0 && product.majorDowngrades === 0)
    .sort((a, b) => b.improvements.length - a.improvements.length || Number(a.price) - Number(b.price))
    .slice(0, 6);

  res.json({
    current,
    products: upgrades
  });
}));

router.use(authenticate);

router.get('/cart', asyncRoute(async (req, res) => {
  const [rows] = await db.execute(
    `SELECT ci.product_id, ci.quantity, p.name, p.brand, p.price, p.image_url, p.stock
     FROM carts c JOIN cart_items ci ON ci.cart_id = c.id JOIN products p ON p.id = ci.product_id
     WHERE c.user_id = ? AND p.active = TRUE`, [req.user.id]
  );
  res.json({ items: rows });
}));

router.put('/cart/items', asyncRoute(async (req, res) => {
  const input = z.object({
    productId: idParam,
    quantity: z.coerce.number().int().min(0).max(100)
  }).parse(req.body);
  const [products] = await db.execute('SELECT id, stock FROM products WHERE id = ? AND active = TRUE', [input.productId]);
  if (!products.length) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
  if (input.quantity > products[0].stock) return res.status(409).json({ error: 'Jumlah melebihi stok tersedia.' });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('INSERT INTO carts (user_id) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)', [req.user.id]);
    const [[cart]] = await connection.execute('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (input.quantity === 0) {
      await connection.execute('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?', [cart.id, input.productId]);
    } else {
      await connection.execute(
        'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)',
        [cart.id, input.productId, input.quantity]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ ok: true });
}));

router.post('/orders', asyncRoute(async (req, res) => {
  const { shippingAddress } = z.object({ shippingAddress: z.string().trim().min(10).max(500) }).parse(req.body);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[cart]] = await connection.execute('SELECT id FROM carts WHERE user_id = ? FOR UPDATE', [req.user.id]);
    if (!cart) {
      await connection.rollback();
      return res.status(400).json({ error: 'Keranjang masih kosong.' });
    }
    const [items] = await connection.execute(
      `SELECT ci.product_id, ci.quantity, p.name, p.price, p.stock
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = ? AND p.active = TRUE FOR UPDATE`, [cart.id]
    );
    if (!items.length) {
      await connection.rollback();
      return res.status(400).json({ error: 'Keranjang masih kosong.' });
    }
    if (items.some((item) => item.quantity > item.stock)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Stok berubah. Perbarui jumlah di keranjang.' });
    }
    const total = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const [order] = await connection.execute(
      'INSERT INTO orders (user_id, total, shipping_address) VALUES (?, ?, ?)',
      [req.user.id, total, shippingAddress]
    );
    for (const item of items) {
      await connection.execute(
        'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)',
        [order.insertId, item.product_id, item.name, item.price, item.quantity]
      );
      await connection.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.product_id]);
    }
    await connection.execute('DELETE FROM cart_items WHERE cart_id = ?', [cart.id]);
    await connection.commit();
    res.status(201).json({ orderId: String(order.insertId), total });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.get('/orders', asyncRoute(async (req, res) => {
  const [orders] = await db.execute(
    `SELECT o.*, JSON_ARRAYAGG(JSON_OBJECT('name', oi.product_name, 'quantity', oi.quantity, 'price', oi.unit_price)) AS items
     FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = ? GROUP BY o.id ORDER BY o.created_at DESC`, [req.user.id]
  );
  res.json({ orders });
}));

router.use('/admin', requireAdmin);

router.get('/admin/stats', asyncRoute(async (_req, res) => {
  const [[stats]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM products WHERE active = TRUE) AS products,
            (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers,
            (SELECT COUNT(*) FROM orders) AS orders,
            (SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'cancelled') AS revenue`
  );
  res.json({ stats });
}));

router.post('/admin/products', asyncRoute(async (req, res) => {
  const product = productSchema.parse(req.body);
  const [result] = await db.execute(insertProduct, productFields(product));
  res.status(201).json({ id: String(result.insertId) });
}));

router.put('/admin/products/:id', asyncRoute(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const product = productSchema.parse(req.body);
  const [result] = await db.execute(
    `UPDATE products SET name=?, brand=?, description=?, image_url=?, processor=?, ram_gb=?, storage_gb=?,
     camera_mp=?, battery_mah=?, screen_inches=?, os=?, price=?, stock=?, is_demo=?, active=? WHERE id=?`,
    [...productFields(product), id]
  );
  if (!result.affectedRows) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
  res.json({ ok: true });
}));

router.delete('/admin/products/:id', asyncRoute(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const [result] = await db.execute('UPDATE products SET active = FALSE WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
  res.status(204).end();
}));

router.put('/admin/products/:id/price', asyncRoute(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const input = z.object({
    price: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    marketPrice: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
    sourceName: z.string().trim().min(2).max(180).optional(),
    sourceUrl: z.string().url().max(1000).optional().nullable(),
    observedAt: z.string().date().optional()
  }).superRefine((value, context) => {
    if (value.marketPrice !== undefined && (!value.sourceName || !value.observedAt)) {
      context.addIssue({ code: 'custom', message: 'Harga pasar memerlukan nama sumber dan tanggal pengamatan.' });
    }
    if (value.marketPrice === undefined && (value.sourceName || value.observedAt || value.sourceUrl)) {
      context.addIssue({ code: 'custom', message: 'Data sumber hanya dapat disimpan bersama harga pasar.' });
    }
  }).parse(req.body);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute('UPDATE products SET price = ? WHERE id = ?', [input.price, id]);
    if (!result.affectedRows) {
      await connection.rollback();
      return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    }
    if (input.marketPrice !== undefined) {
      await connection.execute(
        'INSERT INTO price_sources (product_id, source_name, source_url, observed_price, observed_at) VALUES (?, ?, ?, ?, ?)',
        [id, input.sourceName, input.sourceUrl || null, input.marketPrice, input.observedAt]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ ok: true });
}));

router.get('/admin/orders', asyncRoute(async (_req, res) => {
  const [orders] = await db.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email
     FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC LIMIT 200`
  );
  res.json({ orders });
}));

router.patch('/admin/orders/:id', asyncRoute(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { status } = z.object({ status: z.enum(['pending', 'processing', 'shipped', 'completed', 'cancelled']) }).parse(req.body);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[order]] = await connection.execute('SELECT status FROM orders WHERE id = ? FOR UPDATE', [id]);
    if (!order) {
      await connection.rollback();
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    if (order.status === 'cancelled' && status !== 'cancelled') {
      await connection.rollback();
      return res.status(409).json({ error: 'Pesanan yang dibatalkan tidak dapat diaktifkan kembali.' });
    }
    if (status === 'cancelled' && ['shipped', 'completed'].includes(order.status)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Pesanan yang sudah dikirim atau selesai tidak dapat dibatalkan.' });
    }
    if (status === 'cancelled' && order.status !== 'cancelled') {
      const [items] = await connection.execute('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]);
      for (const item of items) {
        await connection.execute('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
      }
    }
    await connection.execute('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ ok: true });
}));

router.get('/admin/customers', asyncRoute(async (_req, res) => {
  const [customers] = await db.query(
    `SELECT u.id, u.name, u.email, u.created_at, COUNT(o.id) AS order_count
     FROM users u LEFT JOIN orders o ON o.user_id = u.id
     WHERE u.role = 'customer' GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`
  );
  res.json({ customers });
}));

router.get('/admin/rag/sources', asyncRoute(async (_req, res) => {
  const [sources] = await db.query('SELECT id, title, source_type, product_id, updated_at FROM rag_sources ORDER BY updated_at DESC');
  res.json({ sources });
}));

router.post('/admin/rag/sources', asyncRoute(async (req, res) => {
  const input = z.object({
    title: z.string().trim().min(2).max(180),
    content: z.string().trim().min(20).max(50000)
  }).parse(req.body);
  const [result] = await db.execute(
    'INSERT INTO rag_sources (title, content) VALUES (?, ?)', [input.title, input.content]
  );
  res.status(201).json({ id: String(result.insertId) });
}));

router.delete('/admin/rag/sources/:id', asyncRoute(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const [result] = await db.execute('DELETE FROM rag_sources WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Sumber tidak ditemukan.' });
  res.status(204).end();
}));

router.post('/admin/rag/sync', asyncRoute(async (_req, res) => {
  res.json(await rag.syncProducts());
}));

router.use((error, req, res, _next) => {
  if (error instanceof z.ZodError) return res.status(400).json({ error: 'Input tidak valid.', details: error.issues });
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email sudah terdaftar.' });
  const status = error.status || 500;
  if (status >= 500) {
    console.error(`[HPStore API] ${req.method} ${req.originalUrl} -> ${status}: ${error.message}`);
    if (error.cause?.code) console.error(`[HPStore API] dependency cause: ${error.cause.code}`);
  }
  res.status(status).json({ error: status === 500 ? 'Terjadi kesalahan pada server.' : error.message });
});

module.exports = router;
