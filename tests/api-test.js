// Uji API otomatis untuk Bab 7.1. Jalankan server lebih dulu (npm run dev), lalu:
//   node tests/api-test.js [BASE_URL]
// Butuh database berisi data contoh (database/catalog-seed.sql). Node 20+.
const BASE = process.argv[2] || 'http://localhost:3000';
const stamp = Date.now();
const email = `uji${stamp}@example.com`;
const password = 'Rahasia123';
const rows = [];

async function call(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch { /* tanpa body */ }
  return { status: res.status, data };
}

async function check(no, name, expected, fn) {
  let actual, ok = false;
  try {
    const r = await fn();
    actual = r.status;
    ok = r.status === expected && (r.extra === undefined || r.extra);
  } catch (e) { actual = `error: ${e.message}`; }
  rows.push({ no, name, expected, actual, status: ok ? 'Lulus' : 'Gagal' });
}

(async () => {
  let token, productId;
  await check(1, 'GET /api/health', 200, () => call('GET', '/api/health'));
  await check(2, 'Registrasi pelanggan baru', 201, async () => {
    const r = await call('POST', '/api/auth/register', { name: 'Penguji', email, password });
    token = r.data?.token; return { ...r, extra: r.data?.user?.role === 'customer' };
  });
  await check(3, 'Registrasi email duplikat', 409, () => call('POST', '/api/auth/register', { name: 'Penguji', email, password }));
  await check(4, 'Login valid', 200, async () => {
    const r = await call('POST', '/api/auth/login', { email, password });
    token = r.data?.token || token; return { ...r, extra: Boolean(r.data?.token) };
  });
  await check(5, 'Login password salah', 401, () => call('POST', '/api/auth/login', { email, password: 'salahsalah' }));
  await check(6, 'Keranjang tanpa token', 401, () => call('GET', '/api/cart'));
  await check(7, 'Admin stats oleh customer', 403, () => call('GET', '/api/admin/stats', null, token));
  await check(8, 'Filter katalog', 200, async () => {
    const r = await call('GET', '/api/products?minRam=8&maxPrice=20000000');
    productId = r.data?.products?.[0]?.id; return { ...r, extra: Array.isArray(r.data?.products) };
  });
  await check(9, 'SmartMatch', 200, async () => {
    const r = await call('POST', '/api/ai/smart-match', { budget: 10000000, ram: 8, priority: 'camera' });
    return { ...r, extra: Array.isArray(r.data?.products) };
  });
  const ids = [];
  const list = await call('GET', '/api/products');
  (list.data?.products || []).slice(0, 2).forEach((p) => ids.push(Number(p.id)));
  await check(10, 'Compare 2 produk', 200, () => call('POST', '/api/ai/compare', { ids }));
  await check(11, 'Compare 1 produk', 400, () => call('POST', '/api/ai/compare', { ids: ids.slice(0, 1) }));
  await check(12, 'Tambah item keranjang', 200, () => call('PUT', '/api/cart/items', { productId: Number(productId), quantity: 1 }, token));
  await check(13, 'Checkout berhasil', 201, () => call('POST', '/api/orders', { shippingAddress: 'Jl. Soekarno Hatta No. 10, Bandar Lampung' }, token));
  await check(14, 'Keranjang melebihi stok', 409, () => call('PUT', '/api/cart/items', { productId: Number(productId), quantity: 100 }, token));
  await check(15, 'Tanya HPStore AI', 200, async () => {
    const r = await call('POST', '/api/ai/ask', { question: 'Rekomendasi HP kamera bagus?' });
    return { ...r, extra: r.status === 200 };
  });
  await check(16, 'Customer akses POST /api/admin/products', 403, () => call('POST', '/api/admin/products', {}, token));
  await check(17, 'Input tidak valid ditolak Zod', 400, () => call('POST', '/api/auth/register', { name: 'x', email: 'bukan-email', password: '1' }));
  await check(18, 'Rute API tidak dikenal', 404, () => call('GET', '/api/tidak-ada', null, token));

  console.log('| No | Skenario | Diharapkan | Hasil Nyata | Status |');
  console.log('|----|----------|------------|-------------|--------|');
  for (const r of rows) console.log(`| ${r.no} | ${r.name} | ${r.expected} | ${r.actual} | ${r.status} |`);
  console.log('\nCatatan: kasus 15 (RAG) mengembalikan 200 hanya jika ChromaDB dan AI_API_KEY aktif; jika belum, 503 adalah perilaku yang benar.');
  process.exit(rows.some((r) => r.status === 'Gagal') ? 1 : 0);
})();
