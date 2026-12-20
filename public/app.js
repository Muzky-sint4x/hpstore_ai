const FALLBACK_IMAGE = '/images/phone-fallback.svg';

const state = {
  token: localStorage.getItem('hpstore-token'),
  user: JSON.parse(localStorage.getItem('hpstore-user') || 'null'),
  products: [],
  allBrands: [],
  comparisonProducts: [],
  cart: [],
  compare: new Set(JSON.parse(sessionStorage.getItem('hpstore-compare') || '[]')),
  chatHistory: [],
  authMode: 'login',
  adminTab: 'overview',
  currentRoute: location.pathname
};

const $ = (selector) => document.querySelector(selector);
const routeTitles = {
  '/': 'Home',
  '/katalog': 'Katalog HP',
  '/smartmatch': 'SmartMatch',
  '/compare': 'Bandingkan HP',
  '/upgrade': 'Upgrade Advisor',
  '/cart': 'Keranjang',
  '/orders': 'Pesanan Saya',
  '/login': 'Login'
};
const money = (value) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
}).format(Number(value || 0));
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const productImg = (url, alt = 'Smartphone', cls = '') =>
  `<img ${cls ? `class="${cls}" ` : ''}src="${safe(url || FALLBACK_IMAGE)}" alt="${safe(alt)}" loading="lazy" onerror="if(this.dataset.fb)return;this.dataset.fb='1';this.src='${FALLBACK_IMAGE}';">`;

let toastTimer;

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new Error(`Tidak dapat terhubung ke backend HPStore (${location.origin}). Pastikan server aktif dan origin frontend diizinkan oleh APP_URL.`);
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(`Backend HPStore mengirim respons non-JSON (HTTP ${response.status}). Periksa URL dan konfigurasi server.`);
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Backend HPStore mengirim JSON yang tidak valid (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    if (response.status === 401 && state.token) logout(false);
    throw new Error(data.error || 'Permintaan gagal. Silakan coba kembali.');
  }
  return data;
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2800);
}

function modal(content) {
  $('#modal-content').innerHTML = content;
  $('#modal-overlay').classList.remove('hidden');
}

function closeModal() {
  $('#modal-overlay').classList.add('hidden');
}

function navigateTo(path, replace = false) {
  const route = routeTitles[path] ? path : '/';
  if (location.pathname !== route) {
    history[replace ? 'replaceState' : 'pushState']({}, '', route);
  }
  renderRoute().catch((error) => toast(error.message));
}

async function renderRoute() {
  const requestedPath = location.pathname.replace(/\/+$/, '') || '/';
  const route = routeTitles[requestedPath] ? requestedPath : '/';
  if (route !== location.pathname) history.replaceState({}, '', route);
  state.currentRoute = route;
  document.title = `${routeTitles[route]} — HPStore AI`;
  document.querySelectorAll('[data-route-view]').forEach((view) => {
    view.classList.toggle('hidden', view.dataset.routeView !== route);
  });
  document.querySelectorAll('[data-route]').forEach((link) => {
    const active = link.dataset.route === route;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('#main-nav').classList.remove('mobile-open');
  $('#mobile-nav-toggle').setAttribute('aria-expanded', 'false');
  $('#mobile-nav-toggle').setAttribute('aria-label', 'Buka navigasi');
  window.scrollTo(0, 0);

  if (route === '/katalog') await loadProducts();
  if (route === '/compare') await renderComparePage();
  if (route === '/upgrade') await renderUpgradePage();
  if (route === '/cart') {
    if (!state.token) return renderProtectedPrompt($('#cart-page-content'), '/cart');
    try {
      await loadCart();
    } catch (error) {
      $('#cart-page-content').innerHTML = `<p class="route-hint">${safe(error.message)}</p>`;
      return;
    }
    renderCartPage();
  }
  if (route === '/orders') {
    if (!state.token) return renderProtectedPrompt($('#orders-page-content'), '/orders');
    await renderOrdersPage();
  }
  if (route === '/login') renderLoginPage();
}

function renderProtectedPrompt(container, returnTo) {
  container.innerHTML = `<div class="empty-cart"><span>✦</span><h3>Masuk untuk melanjutkan</h3><p>Masuk ke akun HPStore untuk melihat ${returnTo === '/cart' ? 'keranjang' : 'riwayat pesanan'}.</p><a class="button button-primary" href="/login" data-route="/login" data-login-return="${returnTo}">Masuk <span>→</span></a></div>`;
}

function updateUserUI() {
  const button = $('#auth-open');
  const menu = $('#user-menu');
  if (state.user) {
    button.classList.add('hidden');
    menu.classList.remove('hidden');
    menu.textContent = state.user.name?.[0]?.toUpperCase() || 'U';
    menu.title = `${state.user.name} · ${state.user.role}`;
  } else {
    button.classList.remove('hidden');
    menu.classList.add('hidden');
  }
}

function logout(showMessage = true) {
  state.token = null;
  state.user = null;
  state.cart = [];
  localStorage.removeItem('hpstore-token');
  localStorage.removeItem('hpstore-user');
  updateUserUI();
  renderCartCount();
  if (state.currentRoute === '/cart' || state.currentRoute === '/orders') {
    renderRoute().catch((error) => toast(error.message));
  }
  if (showMessage) toast('Anda telah keluar dari akun.');
}

function productCard(product) {
  const productId = safe(product.id);
  const selected = state.compare.has(String(product.id));
  return `<article class="product-card">
    <div class="product-image-wrap" data-detail="${productId}">
      ${productImg(product.image_url, product.name)}
      <span class="product-brand">${safe(product.brand)}</span>
      ${product.is_demo ? '<span class="demo-label">DEMO DATA</span>' : ''}
      <button class="compare-check" data-compare="${productId}">${selected ? '✓ Dipilih' : '+ Bandingkan'}</button>
    </div>
    <div class="product-details">
      <div class="product-title-row"><h3>${safe(product.name)}</h3><span class="stock-tag">${Number(product.stock) > 0 ? '● Tersedia' : '● Habis'}</span></div>
      <div class="spec-row">
        <span>${safe(product.ram_gb || '—')} GB RAM</span>
        <span>${safe(product.storage_gb || '—')} GB</span>
        <span>${safe(product.camera_mp || '—')} MP</span>
        ${product.battery_mah ? `<span>${safe(product.battery_mah)} mAh</span>` : ''}
        ${product.processor ? `<span>${safe(product.processor)}</span>` : ''}
      </div>
      <div class="product-price">${money(product.price)}</div>
      <div class="price-note">${product.is_demo ? 'Harga contoh · bukan harga pasar' : 'Harga listing HPStore'}</div>
      <div class="card-actions"><button data-detail="${productId}">Detail</button><button class="add-cart" data-add="${productId}" ${Number(product.stock) < 1 ? 'disabled' : ''}>Tambah +</button></div>
    </div>
  </article>`;
}

function renderProducts(products, container = $('#product-grid'), brandsOverride = null) {
  state.products = products;
  if (Array.isArray(brandsOverride) && brandsOverride.length) {
    state.allBrands = brandsOverride;
  }
  container.innerHTML = products.length
    ? products.map(productCard).join('')
    : '<div class="empty-state">Belum ada smartphone yang cocok dengan filter Anda. Coba ubah kata kunci pencarian atau reset filter.</div>';
  if (container === $('#product-grid')) {
    $('#result-count').textContent = `${products.length} produk ditemukan`;
    const brands = state.allBrands.length
      ? state.allBrands
      : [...new Set(products.map((product) => product.brand))].sort();
    const currentBrand = $('#brand-filter').value;
    $('#brand-filter').innerHTML = '<option value="">Semua merek</option>' +
      brands.map((brand) => `<option value="${safe(brand)}">${safe(brand)}</option>`).join('');
    $('#brand-filter').value = brands.includes(currentBrand) ? currentBrand : '';
  }
}

function renderCartCount() {
  $('#cart-count').textContent = state.cart.reduce((sum, item) => sum + Number(item.quantity), 0);
}

async function loadCart() {
  if (!state.token) {
    state.cart = [];
    renderCartCount();
    return;
  }
  const result = await api('/cart');
  state.cart = result.items;
  renderCartCount();
}

function productQuery() {
  const params = new URLSearchParams();
  const q = $('#search-input').value.trim();
  if (q) params.set('q', q);
  for (const [selector, key] of [
    ['#brand-filter', 'brand'], ['#min-price', 'minPrice'], ['#max-price', 'maxPrice'],
    ['#min-ram', 'minRam'], ['#min-storage', 'minStorage'], ['#min-camera', 'minCamera'],
    ['#min-battery', 'minBattery'], ['#processor-filter', 'processor'], ['#sort-filter', 'sort']
  ]) {
    const value = $(selector).value.trim();
    if (value) params.set(key, value);
  }
  return params.toString();
}

async function loadProducts() {
  try {
    const result = await api(`/products?${productQuery()}`);
    renderProducts(result.products, $('#product-grid'), result.brands);
  } catch (error) {
    $('#product-grid').innerHTML = `<div class="empty-state">${safe(error.message)}</div>`;
  }
}

function openAuth(mode = 'login') {
  state.authMode = mode;
  if (state.currentRoute !== '/login') {
    if (state.currentRoute !== '/') sessionStorage.setItem('hpstore-return-to', state.currentRoute);
    navigateTo('/login');
  } else renderLoginPage();
}

function renderLoginPage() {
  const register = state.authMode === 'register';
  $('#login-page-content').innerHTML = `<div class="eyebrow">HPSTORE ACCOUNT</div>
    <h2>${register ? 'Buat akun HPStore' : 'Selamat datang kembali'}</h2>
    <p>${register ? 'Buat akun untuk menyimpan keranjang dan melacak pesanan.' : 'Masuk untuk checkout dan melihat riwayat pesanan.'}</p>
    <form class="modal-form" id="auth-form">
      ${register ? '<label>Nama lengkap<input name="name" required minlength="2" maxlength="120" autocomplete="name"></label>' : ''}
      <label>Email<input type="email" name="email" required maxlength="190" autocomplete="email"></label>
      <label>Kata sandi<input type="password" name="password" required minlength="${register ? '8' : '1'}" maxlength="100" autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      <button class="button button-primary" type="submit">${register ? 'Daftar sekarang' : 'Masuk'} <span>→</span></button>
    </form>
    <div class="form-switch">${register ? 'Sudah punya akun?' : 'Belum punya akun?'} <button id="auth-switch">${register ? 'Masuk' : 'Daftar'}</button></div>`;
  $('#auth-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries());
    try {
      const result = await api(`/auth/${register ? 'register' : 'login'}`, {
        method: 'POST', body: JSON.stringify(payload)
      });
      state.token = result.token;
      state.user = result.user;
      localStorage.setItem('hpstore-token', state.token);
      localStorage.setItem('hpstore-user', JSON.stringify(state.user));
      updateUserUI();
      try {
        await loadCart();
      } catch (error) {
        toast(error.message);
      }
      toast(`Halo, ${state.user.name}!`);
      const returnTo = sessionStorage.getItem('hpstore-return-to') || '/';
      sessionStorage.removeItem('hpstore-return-to');
      navigateTo(returnTo);
    } catch (error) {
      toast(error.message);
    }
  });
  $('#auth-switch').addEventListener('click', () => {
    state.authMode = register ? 'login' : 'register';
    renderLoginPage();
  });
}

async function addToCart(productId) {
  if (!state.token) return openAuth();
  try {
    const current = state.cart.find((item) => String(item.product_id) === String(productId));
    await api('/cart/items', {
      method: 'PUT',
      body: JSON.stringify({ productId, quantity: Number(current?.quantity || 0) + 1 })
    });
    await loadCart();
    toast('Ditambahkan ke keranjang.');
  } catch (error) {
    toast(error.message);
  }
}

async function showProduct(productId) {
  try {
    const { product, priceSources } = await api(`/products/${productId}`);
    const specs = [
      ['Prosesor', product.processor], ['RAM', product.ram_gb ? `${product.ram_gb} GB` : null],
      ['Penyimpanan', product.storage_gb ? `${product.storage_gb} GB` : null],
      ['Kamera utama', product.camera_mp ? `${product.camera_mp} MP` : null],
      ['Baterai', product.battery_mah ? `${product.battery_mah} mAh` : null],
      ['Layar', product.screen_inches ? `${product.screen_inches} inci` : null],
      ['Sistem Operasi', product.os]
    ];
    const sourceList = priceSources.length
      ? priceSources.map((source) => `<div>${safe(source.source_name)} · ${money(source.observed_price)} · ${new Date(source.observed_at).toLocaleDateString('id-ID')}${source.source_url ? ` · <a href="${safe(source.source_url)}" target="_blank" rel="noopener">Sumber ↗</a>` : ''}</div>`).join('')
      : 'Belum ada data harga pasar pembanding yang tercatat.';
    modal(`<div class="detail-layout">${productImg(product.image_url, product.name)}
      <div><div class="eyebrow">${safe(product.brand)}${product.is_demo ? ' · DEMO' : ''}</div><h2 id="modal-title">${safe(product.name)}</h2>
        <p>${safe(product.description || 'Deskripsi belum tersedia.')}</p>
        <div class="detail-specs">${specs.map(([label, value]) => `<div><small>${label}</small><b>${safe(value || 'Informasi belum tersedia')}</b></div>`).join('')}</div>
        <b>${money(product.price)}</b><p>${product.is_demo ? 'Harga data contoh, bukan harga pasar terverifikasi.' : 'Harga listing HPStore.'}</p>
        <div class="card-actions"><button class="button button-primary" id="detail-add" ${Number(product.stock) < 1 ? 'disabled' : ''}>Tambah ke keranjang</button><button id="upgrade-open">Cari upgrade</button></div>
      </div></div><div class="price-history"><b>Transparansi harga</b><br>${sourceList}</div>`);
    $('#detail-add').addEventListener('click', () => addToCart(product.id));
    $('#upgrade-open').addEventListener('click', async () => {
      try {
        const { products, current } = await api('/ai/upgrade', {
          method: 'POST', body: JSON.stringify({ currentProductId: product.id })
        });
        modal(`<h2 id="modal-title">Smart Upgrade Advisor</h2><p>Pilihan dibandingkan dengan ${safe(current.name)} (${money(current.price)}).</p>
          ${products.length ? products.map((candidate) => `<div class="order-line"><div style="display:flex;align-items:center;gap:10px">${productImg(candidate.image_url, candidate.name)}<div><b>${safe(candidate.name)} · ${money(candidate.price)}</b><small>${candidate.improvements.map((item) => `${safe(item.label)}: ${safe(item.from)} → ${safe(item.to)}`).join(' · ')}</small></div></div><button class="outline-button" data-upgrade-detail="${candidate.id}">Detail</button></div>`).join('') : '<p>Belum ada produk dengan peningkatan spesifikasi terukur.</p>'}`);
        document.querySelectorAll('[data-upgrade-detail]').forEach((button) => button.addEventListener('click', () => showProduct(button.dataset.upgradeDetail)));
      } catch (error) {
        toast(error.message);
      }
    });
  } catch (error) {
    toast(error.message);
  }
}

function toggleCompare(productId, shouldRefreshPage = true) {
  const id = String(productId);
  if (state.compare.has(id)) state.compare.delete(id);
  else if (state.compare.size === 4) return toast('Pilih maksimal empat HP untuk dibandingkan.');
  else state.compare.add(id);
  sessionStorage.setItem('hpstore-compare', JSON.stringify([...state.compare]));
  $('#compare-count').textContent = state.compare.size;
  if (state.products.length) renderProducts(state.products);
  if (shouldRefreshPage && state.currentRoute === '/compare') renderCompareChoices();
}

function compareSummaryCards(products) {
  if (products.length < 2) return '';
  const maxRam = Math.max(...products.map((p) => Number(p.ram_gb) || 0));
  const maxStorage = Math.max(...products.map((p) => Number(p.storage_gb) || 0));
  const maxCam = Math.max(...products.map((p) => Number(p.camera_mp) || 0));
  const maxBat = Math.max(...products.map((p) => Number(p.battery_mah) || 0));
  const minPrice = Math.min(...products.map((p) => Number(p.price) || Infinity));

  return `<div class="compare-summary">${products.map((p) => {
    const strengths = [];
    if (Number(p.price) === minPrice) strengths.push('Harga paling ekonomis');
    if (Number(p.ram_gb) === maxRam && maxRam > 0) strengths.push(`RAM tertinggi (${p.ram_gb} GB)`);
    if (Number(p.storage_gb) === maxStorage && maxStorage > 0) strengths.push(`Storage terbesar (${p.storage_gb} GB)`);
    if (Number(p.camera_mp) === maxCam && maxCam > 0) strengths.push(`Resolusi kamera tertinggi (${p.camera_mp} MP)`);
    if (Number(p.battery_mah) === maxBat && maxBat > 0) strengths.push(`Baterai terbesar (${p.battery_mah} mAh)`);
    if (p.processor) strengths.push(`Ditenagai ${p.processor}`);
    return `<div class="compare-summary-card"><b>${safe(p.name)}</b><p>${strengths.length ? strengths.join(' · ') : 'Pilihan seimbang di kelasnya.'}</p></div>`;
  }).join('')}</div>`;
}

function compareTable(products) {
  const numericBest = {
    price: Math.min(...products.map((p) => Number(p.price) || Infinity)),
    ram_gb: Math.max(...products.map((p) => Number(p.ram_gb) || 0)),
    storage_gb: Math.max(...products.map((p) => Number(p.storage_gb) || 0)),
    camera_mp: Math.max(...products.map((p) => Number(p.camera_mp) || 0)),
    battery_mah: Math.max(...products.map((p) => Number(p.battery_mah) || 0)),
    screen_inches: Math.max(...products.map((p) => Number(p.screen_inches) || 0))
  };

  const fields = [
    ['Merek', (item) => item.brand, null],
    ['Harga', (item) => money(item.price), (item) => Number(item.price) === numericBest.price],
    ['RAM', (item) => item.ram_gb ? `${item.ram_gb} GB` : null, (item) => Number(item.ram_gb) === numericBest.ram_gb && numericBest.ram_gb > 0],
    ['Storage', (item) => item.storage_gb ? `${item.storage_gb} GB` : null, (item) => Number(item.storage_gb) === numericBest.storage_gb && numericBest.storage_gb > 0],
    ['Chipset', (item) => item.processor, null],
    ['Layar', (item) => item.screen_inches ? `${item.screen_inches} inci` : null, (item) => Number(item.screen_inches) === numericBest.screen_inches && numericBest.screen_inches > 0],
    ['Kamera', (item) => item.camera_mp ? `${item.camera_mp} MP` : null, (item) => Number(item.camera_mp) === numericBest.camera_mp && numericBest.camera_mp > 0],
    ['Baterai', (item) => item.battery_mah ? `${item.battery_mah} mAh` : null, (item) => Number(item.battery_mah) === numericBest.battery_mah && numericBest.battery_mah > 0],
    ['Sistem Operasi', (item) => item.os, null],
    ['Stok', (item) => Number(item.stock) > 0 ? `${item.stock} unit` : 'Habis', null]
  ];

  return `<div class="comparison-table-wrap"><table class="comparison-table">
    <thead><tr><th>Spesifikasi</th>${products.map((item) => `<th><div class="compare-head-cell"><button class="compare-remove-btn" data-compare-remove="${safe(item.id)}" title="Hapus dari perbandingan" aria-label="Hapus ${safe(item.name)}">×</button>${productImg(item.image_url, item.name, 'compare-head-thumb')}<span>${safe(item.name)}</span></div></th>`).join('')}</tr></thead>
    <tbody>${fields.map(([label, valueFn, isBestFn]) => `<tr><td>${label}</td>${products.map((item) => {
      const val = valueFn(item);
      const best = isBestFn && val != null && isBestFn(item);
      return `<td class="${best ? 'best-spec' : ''}">${safe(val ?? 'Informasi belum tersedia')}${best ? '<span class="best-badge">Unggul</span>' : ''}</td>`;
    }).join('')}</tr>`).join('')}</tbody>
  </table></div>${compareSummaryCards(products)}`;
}

async function loadComparisonTable(target) {
  if (state.compare.size < 2) {
    target.innerHTML = '<p class="route-hint">Pilih minimal 2 dan maksimal 4 smartphone untuk melihat tabel perbandingan.</p>';
    return;
  }
  try {
    const { products } = await api('/ai/compare', {
      method: 'POST', body: JSON.stringify({ ids: [...state.compare] })
    });
    if (products.length < 2) {
      target.innerHTML = '<p class="route-hint">Minimal 2 smartphone aktif diperlukan untuk perbandingan.</p>';
      return;
    }
    target.innerHTML = `${compareTable(products)}<p class="route-hint">Spesifikasi unggul ditandai secara objektif berdasarkan angka spesifikasi dan harga katalog.</p>`;
  } catch (error) {
    target.innerHTML = `<p class="route-hint">${safe(error.message)}</p>`;
  }
}

async function renderComparePage() {
  try {
    const result = await api('/products');
    state.comparisonProducts = result.products;
    renderCompareChoices();
  } catch (error) {
    $('#compare-choices').innerHTML = `<p class="route-hint">${safe(error.message)}</p>`;
  }
}

function renderCompareChoices() {
  const choices = $('#compare-choices');
  const query = ($('#compare-search')?.value || '').trim().toLowerCase();
  const filtered = state.comparisonProducts.filter((product) =>
    !query ||
    product.name.toLowerCase().includes(query) ||
    product.brand.toLowerCase().includes(query) ||
    String(product.processor || '').toLowerCase().includes(query)
  );
  choices.innerHTML = filtered.length
    ? filtered.map((product) => `<label class="compare-choice"><input type="checkbox" data-route-compare="${safe(product.id)}" ${state.compare.has(String(product.id)) ? 'checked' : ''}>${productImg(product.image_url, product.name)}<span><b>${safe(product.name)}</b><small>${safe(product.brand)} · ${money(product.price)} · ${safe(product.ram_gb || '—')}GB/${safe(product.storage_gb || '—')}GB</small></span></label>`).join('')
    : '<p class="route-hint">Tidak ada smartphone yang cocok dengan pencarian Anda.</p>';
  $('#compare-count').textContent = state.compare.size;
  loadComparisonTable($('#compare-results'));
}

async function showCompare() {
  navigateTo('/compare');
}

async function renderUpgradePage() {
  try {
    const { products } = await api('/products');
    $('#upgrade-current').innerHTML = '<option value="">Pilih dari katalog</option>' +
      products.map((product) => `<option value="${safe(product.id)}">${safe(product.name)} · ${safe(product.brand)} (${money(product.price)})</option>`).join('');
    $('#upgrade-results').innerHTML = '<p class="route-hint">Pilih HP yang digunakan untuk melihat rekomendasi peningkatan spesifikasi yang terukur.</p>';
  } catch (error) {
    $('#upgrade-results').innerHTML = `<p class="route-hint">${safe(error.message)}</p>`;
  }
}

async function runUpgrade(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const payload = { currentProductId: form.get('currentProductId') };
  if (form.get('budget')) payload.budget = form.get('budget');
  try {
    const { products, current } = await api('/ai/upgrade', {
      method: 'POST', body: JSON.stringify(payload)
    });
    const currentBanner = `<div class="upgrade-current-banner">${productImg(current.image_url, current.name)}<div><b>HP Saat Ini: ${safe(current.name)} (${money(current.price)})</b><small>${safe(current.processor || '—')} · ${safe(current.ram_gb || '—')} GB RAM · ${safe(current.storage_gb || '—')} GB · ${safe(current.camera_mp || '—')} MP · ${safe(current.battery_mah || '—')} mAh</small></div></div>`;
    $('#upgrade-results').innerHTML = `${currentBanner}<h3>Rekomendasi Upgrade dari ${safe(current.name)}</h3>${products.length
      ? products.map((product) => {
        const diff = Number(product.priceDifference);
        const diffText = diff > 0
          ? `Selisih harga: +${money(diff)}`
          : diff < 0
            ? `Lebih hemat ${money(Math.abs(diff))}`
            : 'Harga setara';
        return `<article class="upgrade-result">
          <div class="upgrade-pair">
            ${productImg(current.image_url, current.name)}
            <span class="upgrade-arrow">→</span>
            ${productImg(product.image_url, product.name)}
          </div>
          <div>
            <b>${safe(product.name)} · ${money(product.price)}</b>
            <small>${safe(product.brand)}${product.is_demo ? ' · data demo' : ''} · ${diffText}</small>
            <div class="upgrade-meta">✦ ${safe(product.performanceGain || 'Peningkatan spesifikasi')}</div>
            <div class="upgrade-improvements">${product.improvements.map((item) => `<span>${safe(item.label)}: ${safe(item.from)} → ${safe(item.to)}</span>`).join('')}</div>
            ${product.advantages?.length ? `<div class="upgrade-advantages">Kelebihan: ${safe(product.advantages.join(' · '))}</div>` : ''}
          </div>
          <button class="outline-button" type="button" data-upgrade-detail="${safe(product.id)}">Lihat Detail</button>
        </article>`;
      }).join('')
      : '<p class="route-hint">Belum ada smartphone dalam budget ini yang memberikan peningkatan spesifikasi tanpa penurunan signifikan dibanding HP Anda saat ini.</p>'}`;
  } catch (error) {
    $('#upgrade-results').innerHTML = `<p class="route-hint">${safe(error.message)}</p>`;
  }
}

function smartMatchCard(product) {
  const id = safe(product.id);
  const selected = state.compare.has(String(product.id));
  return `<article class="smartmatch-card">
    <div class="smartmatch-top">
      ${productImg(product.image_url, product.name)}
      <div class="smartmatch-info">
        <small>${safe(product.brand)}</small>
        <h3>${safe(product.name)}</h3>
        <div class="smartmatch-price">${money(product.price)}</div>
      </div>
      <div class="smartmatch-score">
        <b>${safe(product.smartMatchScore ?? '—')}%</b>
        <span>Cocok</span>
      </div>
    </div>
    <div class="smartmatch-specs">
      <span>${safe(product.ram_gb || '—')} GB RAM</span>
      <span>${safe(product.storage_gb || '—')} GB</span>
      <span>${safe(product.camera_mp || '—')} MP</span>
      <span>${safe(product.battery_mah || '—')} mAh</span>
      ${product.processor ? `<span>${safe(product.processor)}</span>` : ''}
    </div>
    <div class="smartmatch-reason">${safe(product.matchReason || 'Sesuai budget dan kriteria Anda.')}</div>
    <div class="smartmatch-actions">
      <button type="button" class="btn-detail" data-match-detail="${id}">Lihat Detail</button>
      <button type="button" data-match-compare="${id}">${selected ? '✓ Dibandingkan' : '+ Bandingkan'}</button>
    </div>
  </article>`;
}

function renderMatchResults(products, alternatives = []) {
  if (products.length) {
    $('#match-results').innerHTML = products.slice(0, 6).map(smartMatchCard).join('');
    return;
  }
  if (alternatives.length) {
    $('#match-results').innerHTML = `
      <div class="match-alt-banner"><b>Tidak ada smartphone yang memenuhi seluruh kriteria wajib sekaligus.</b> Berikut alternatif terdekat di sekitar budget Anda yang dapat dipertimbangkan:</div>
      ${alternatives.map(smartMatchCard).join('')}`;
    return;
  }
  $('#match-results').innerHTML = '<div class="empty-state">Tidak ditemukan smartphone yang sesuai dengan budget dan spesifikasi minimum tersebut. Coba naikkan budget atau longgarkan filter RAM/Storage.</div>';
}

async function runMatch(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const payload = { budget: form.get('budget') };
  if (form.get('ram')) payload.ram = form.get('ram');
  if (form.get('storage')) payload.storage = form.get('storage');
  if (form.get('processor')?.trim()) payload.processor = form.get('processor').trim();
  if (form.get('priority')) payload.priority = form.get('priority');
  $('#match-results').innerHTML = '<div class="loading-state">Menganalisis kecocokan smartphone<span>✳</span></div>';
  try {
    const { products, alternatives } = await api('/ai/smart-match', { method: 'POST', body: JSON.stringify(payload) });
    renderMatchResults(products, alternatives);
  } catch (error) {
    $('#match-results').innerHTML = `<div class="empty-state">${safe(error.message)}</div>`;
  }
}

function appendMessage(text, kind, sources = [], recommendedProducts = []) {
  const node = document.createElement('div');
  node.className = `chat-bubble ${kind === 'user' ? 'user-bubble' : 'ai-bubble'}`;
  const textNode = document.createElement('div');
  textNode.textContent = text;
  node.appendChild(textNode);

  if (recommendedProducts.length) {
    const productsWrap = document.createElement('div');
    productsWrap.className = 'chat-products';
    productsWrap.innerHTML = recommendedProducts.map((p) =>
      `<button type="button" class="chat-product-pill" data-chat-detail="${safe(p.id)}">
        ${productImg(p.image_url, p.name)}
        <div><b>${safe(p.name)}</b><small>${money(p.price)} · ${safe(p.ram_gb || '—')}GB/${safe(p.storage_gb || '—')}GB</small></div>
        <span>Lihat ↗</span>
      </button>`
    ).join('');
    node.appendChild(productsWrap);
  }

  if (sources.length) {
    const sourceNode = document.createElement('div');
    sourceNode.className = 'source-list';
    sourceNode.textContent = `Sumber retrieval: ${sources.map((source) => `${source.type === 'product' ? 'Produk' : 'Dokumen'} ${source.id}`).join(', ')}`;
    node.appendChild(sourceNode);
  }
  $('#chat-messages').appendChild(node);
  $('#chat-messages').scrollTop = $('#chat-messages').scrollHeight;
}

async function askAi(question) {
  appendMessage(question, 'user');
  const sendButton = $('#chat-form button');
  if (sendButton) sendButton.disabled = true;

  const pending = document.createElement('div');
  pending.className = 'chat-bubble ai-bubble';
  pending.innerHTML = '<span class="typing-indicator">Sedang mengetik <i></i><i></i><i></i></span>';
  $('#chat-messages').appendChild(pending);
  $('#chat-messages').scrollTop = $('#chat-messages').scrollHeight;

  try {
    const result = await api('/ai/ask', {
      method: 'POST',
      body: JSON.stringify({ question, history: state.chatHistory.slice(-10) })
    });
    pending.remove();
    state.chatHistory.push({ role: 'user', content: question });
    state.chatHistory.push({ role: 'assistant', content: result.answer });
    appendMessage(result.answer, 'ai', result.sources || [], result.recommendedProducts || []);
  } catch (error) {
    pending.remove();
    appendMessage(error.message, 'ai');
  } finally {
    if (sendButton) sendButton.disabled = false;
  }
}

function showCart() {
  navigateTo('/cart');
}

function renderCartPage() {
  const total = state.cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  $('#cart-page-content').innerHTML = state.cart.length
    ? `${state.cart.map((item) => `<div class="cart-line"><div class="cart-product">${productImg(item.image_url, item.name)}<div><b>${safe(item.name)}</b><small>${safe(item.brand)} · ${money(item.price)} · Stok ${item.stock}</small></div></div><div class="quantity-control"><button data-page-cart-minus="${item.product_id}" aria-label="Kurangi jumlah">−</button><span>${item.quantity}</span><button data-page-cart-plus="${item.product_id}" aria-label="Tambah jumlah">+</button></div></div>`).join('')}
      <div class="total-row"><span>Total</span><b>${money(total)}</b></div>
      <form id="checkout-form" class="modal-form checkout-form"><label>Alamat pengiriman<textarea name="shippingAddress" minlength="10" maxlength="500" required placeholder="Nama jalan, kota, kode pos"></textarea></label><button class="button button-primary" type="submit">Buat pesanan <span>→</span></button></form>`
    : '<div class="empty-cart"><span>▱</span><h3>Keranjang masih kosong</h3><p>Temukan smartphone yang sesuai dan tambahkan ke keranjang.</p><a class="button button-primary" href="/katalog" data-route="/katalog">Jelajahi katalog <span>→</span></a></div>';
  document.querySelectorAll('[data-page-cart-minus],[data-page-cart-plus]').forEach((button) => {
    button.addEventListener('click', async () => {
      const productId = button.dataset.pageCartMinus || button.dataset.pageCartPlus;
      const item = state.cart.find((entry) => String(entry.product_id) === productId);
      const quantity = Number(item.quantity) + (button.hasAttribute('data-page-cart-plus') ? 1 : -1);
      try {
        await api('/cart/items', { method: 'PUT', body: JSON.stringify({ productId, quantity }) });
        await loadCart();
        renderCartPage();
      } catch (error) {
        toast(error.message);
      }
    });
  });
  $('#checkout-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const shippingAddress = new FormData(event.currentTarget).get('shippingAddress');
    try {
      const order = await api('/orders', { method: 'POST', body: JSON.stringify({ shippingAddress }) });
      await loadCart();
      toast(`Pesanan #${order.orderId} berhasil dibuat.`);
      renderCartPage();
    } catch (error) {
      toast(error.message);
    }
  });
}

async function showOrders() {
  navigateTo('/orders');
}

async function renderOrdersPage() {
  try {
    const { orders } = await api('/orders');
    $('#orders-page-content').innerHTML = orders.length
      ? orders.map((order) => `<div class="order-line"><div><b>Pesanan #${safe(order.id)} · ${safe(order.status)}</b><small>${new Date(order.created_at).toLocaleString('id-ID')} · ${safe(order.shipping_address)}</small></div><b>${money(order.total)}</b></div>`).join('')
      : '<div class="empty-cart"><span>↗</span><h3>Belum ada pesanan</h3><p>Pesanan yang sudah dibuat akan muncul di sini.</p><a class="button button-primary" href="/katalog" data-route="/katalog">Jelajahi katalog <span>→</span></a></div>';
  } catch (error) {
    $('#orders-page-content').innerHTML = `<p class="route-hint">${safe(error.message)}</p>`;
  }
}

async function showAdmin() {
  if (!state.user || state.user.role !== 'admin') return toast('Panel ini hanya dapat dibuka oleh admin.');
  try {
    const { stats } = await api('/admin/stats');
    const tabs = `<div class="modal-tabs">${['overview', 'products', 'orders', 'customers', 'sources'].map((tab) => `<button data-admin-tab="${tab}" class="${state.adminTab === tab ? 'active' : ''}">${({ overview: 'Dashboard', products: 'Produk', orders: 'Pesanan', customers: 'Pelanggan', sources: 'Sumber RAG' })[tab]}</button>`).join('')}</div>`;
    modal(`<h2 id="modal-title">Admin workspace</h2><p>Kelola katalog, pesanan, pelanggan, dan sinkronisasi sumber retrieval.</p>${tabs}<div id="admin-content"></div>`);
    document.querySelectorAll('[data-admin-tab]').forEach((button) => button.addEventListener('click', () => {
      state.adminTab = button.dataset.adminTab;
      showAdmin();
    }));
    const content = $('#admin-content');
    if (state.adminTab === 'overview') {
      content.innerHTML = `<div class="admin-grid">${Object.entries({ Produk: stats.products, Pelanggan: stats.customers, Pesanan: stats.orders, Pendapatan: money(stats.revenue) }).map(([label, value]) => `<div class="admin-stat"><small>${label}</small><b>${safe(value)}</b></div>`).join('')}</div><button class="button button-primary" id="rag-sync" style="margin-top:16px">Sinkronkan katalog ke ChromaDB</button><p id="sync-result"></p>`;
      $('#rag-sync').addEventListener('click', async () => {
        $('#sync-result').textContent = 'Menyinkronkan sumber dan membuat embedding…';
        try {
          const result = await api('/admin/rag/sync', { method: 'POST', body: '{}' });
          $('#sync-result').textContent = `${result.indexed} dokumen berhasil diindeks.`;
        } catch (error) {
          $('#sync-result').textContent = error.message;
        }
      });
    } else if (state.adminTab === 'products') {
      const { products } = await api('/products');
      content.innerHTML = `<form id="admin-product-form" class="modal-form">
        <b>Tambah produk</b><label>Nama<input name="name" required maxlength="180"></label><label>Merek<input name="brand" required maxlength="80"></label>
        <label>Deskripsi<textarea name="description" maxlength="10000"></textarea></label><label>URL gambar<input name="image_url" type="text" placeholder="/images/phones/... atau https://..."></label>
        <label>Prosesor<input name="processor" maxlength="120"></label><div class="admin-grid"><label>RAM (GB)<input name="ram_gb" type="number" min="1"></label><label>Storage (GB)<input name="storage_gb" type="number" min="1"></label><label>Kamera (MP)<input name="camera_mp" type="number" min="1"></label><label>Baterai (mAh)<input name="battery_mah" type="number" min="1"></label><label>Layar (inci)<input name="screen_inches" type="number" min="1" max="20" step="0.1"></label><label>Sistem Operasi<input name="os" maxlength="80" placeholder="Android 14 / iOS 17"></label></div>
        <label>Harga listing (Rp)<input name="price" type="number" min="0" required></label><label>Stok<input name="stock" type="number" min="0" required value="0"></label>
        <label><span><input type="checkbox" name="is_demo"> Tandai sebagai data demo</span></label>
        <button class="button button-primary">Simpan produk</button></form>
        <h3 style="font-size:12px;margin-top:24px">Katalog · ${products.length}</h3>
        ${products.map((product) => `<div class="order-line"><div><b>${safe(product.name)}${product.is_demo ? ' · DEMO' : ''}</b><small>${money(product.price)} · stok ${product.stock}</small></div><div style="display:flex;gap:6px"><button class="outline-button" data-edit-product="${product.id}">Edit</button><button class="outline-button" data-price-product="${product.id}">Harga</button><button class="outline-button" data-deactivate="${product.id}">Arsip</button></div></div>`).join('')}`;
      $('#admin-product-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget).entries());
        const body = Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'is_demo'));
        for (const key of ['description', 'image_url', 'processor', 'os']) {
          if (!body[key]) body[key] = null;
        }
        for (const key of ['ram_gb', 'storage_gb', 'camera_mp', 'battery_mah', 'screen_inches', 'price', 'stock']) {
          body[key] = body[key] === '' ? null : Number(body[key]);
        }
        body.is_demo = event.currentTarget.elements.is_demo.checked;
        body.active = true;
        try {
          const productId = event.currentTarget.dataset.productId;
          await api(productId ? `/admin/products/${productId}` : '/admin/products', {
            method: productId ? 'PUT' : 'POST',
            body: JSON.stringify(body)
          });
          toast('Produk tersimpan.');
          showAdmin();
        } catch (error) { toast(error.message); }
      });
      document.querySelectorAll('[data-deactivate]').forEach((button) => button.addEventListener('click', async () => {
        try {
          await api(`/admin/products/${button.dataset.deactivate}`, { method: 'DELETE' });
          showAdmin();
        } catch (error) { toast(error.message); }
      }));
      document.querySelectorAll('[data-edit-product]').forEach((button) => button.addEventListener('click', () => {
        const product = products.find((item) => String(item.id) === button.dataset.editProduct);
        const form = $('#admin-product-form');
        for (const [key, value] of Object.entries(product)) {
          if (form.elements[key]) form.elements[key].value = value ?? '';
        }
        form.elements.is_demo.checked = Boolean(product.is_demo);
        form.dataset.productId = product.id;
        form.querySelector('b').textContent = `Edit produk: ${product.name}`;
        form.querySelector('button[type="submit"]').textContent = 'Simpan perubahan';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }));
      document.querySelectorAll('[data-price-product]').forEach((button) => button.addEventListener('click', () => {
        const product = products.find((item) => String(item.id) === button.dataset.priceProduct);
        modal(`<h2 id="modal-title">Perbarui harga · ${safe(product.name)}</h2><p>Harga listing HPStore dan harga pasar pembanding dicatat terpisah.</p>
          <form id="price-form" class="modal-form">
            <label>Harga listing HPStore (Rp)<input name="price" type="number" min="0" required value="${safe(product.price)}"></label>
            <label>Harga pasar pembanding (Rp, opsional)<input name="marketPrice" type="number" min="0" placeholder="Kosongkan jika belum ada sumber"></label>
            <label>Nama sumber pasar<input name="sourceName" maxlength="180" placeholder="Wajib jika harga pasar diisi"></label>
            <label>URL sumber (opsional)<input name="sourceUrl" type="url"></label>
            <label>Tanggal pengamatan<input name="observedAt" type="date" value="${new Date().toISOString().slice(0, 10)}"></label>
            <button class="button button-primary">Simpan harga listing & pembanding</button>
          </form>`);
        $('#price-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const body = Object.fromEntries(new FormData(event.currentTarget).entries());
          body.price = Number(body.price);
          if (body.marketPrice === '') {
            delete body.marketPrice;
            delete body.sourceName;
            delete body.sourceUrl;
            delete body.observedAt;
          } else {
            body.marketPrice = Number(body.marketPrice);
          }
          try {
            await api(`/admin/products/${product.id}/price`, { method: 'PUT', body: JSON.stringify(body) });
            toast('Harga dan sumber pembanding tersimpan.');
            closeModal();
            showAdmin();
          } catch (error) { toast(error.message); }
        });
      }));
    } else if (state.adminTab === 'orders') {
      const { orders } = await api('/admin/orders');
      content.innerHTML = orders.length ? orders.map((order) => `<div class="order-line"><div><b>#${safe(order.id)} · ${safe(order.customer_name)} · ${money(order.total)}</b><small>${safe(order.customer_email)} · ${new Date(order.created_at).toLocaleDateString('id-ID')}</small></div><select data-order-status="${order.id}">${['pending', 'processing', 'shipped', 'completed', 'cancelled'].map((status) => `<option ${status === order.status ? 'selected' : ''}>${status}</option>`).join('')}</select></div>`).join('') : '<p>Belum ada pesanan.</p>';
      document.querySelectorAll('[data-order-status]').forEach((select) => select.addEventListener('change', async () => {
        try {
          await api(`/admin/orders/${select.dataset.orderStatus}`, { method: 'PATCH', body: JSON.stringify({ status: select.value }) });
          toast('Status pesanan diperbarui.');
        } catch (error) { toast(error.message); }
      }));
    } else if (state.adminTab === 'customers') {
      const { customers } = await api('/admin/customers');
      content.innerHTML = customers.length ? customers.map((customer) => `<div class="order-line"><div><b>${safe(customer.name)}</b><small>${safe(customer.email)} · ${customer.order_count} pesanan</small></div></div>`).join('') : '<p>Belum ada pelanggan.</p>';
    } else {
      const { sources } = await api('/admin/rag/sources');
      content.innerHTML = `<form id="source-form" class="modal-form"><b>Tambah sumber pengetahuan</b><label>Judul<input name="title" required maxlength="180"></label><label>Konten<textarea name="content" required minlength="20" maxlength="50000"></textarea></label><button class="button button-primary">Simpan sumber</button></form><h3 style="font-size:12px;margin-top:24px">Sumber tersimpan</h3>${sources.map((source) => `<div class="order-line"><div><b>${safe(source.title)}</b><small>${safe(source.source_type)} · ${new Date(source.updated_at).toLocaleDateString('id-ID')}</small></div><button class="outline-button" data-remove-source="${source.id}">Hapus</button></div>`).join('')}`;
      $('#source-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.currentTarget).entries());
        try {
          await api('/admin/rag/sources', { method: 'POST', body: JSON.stringify(body) });
          showAdmin();
        } catch (error) { toast(error.message); }
      });
      document.querySelectorAll('[data-remove-source]').forEach((button) => button.addEventListener('click', async () => {
        try {
          await api(`/admin/rag/sources/${button.dataset.removeSource}`, { method: 'DELETE' });
          showAdmin();
        } catch (error) { toast(error.message); }
      }));
    }
  } catch (error) {
    toast(error.message);
  }
}

function wireEvents() {
  $('#user-menu').addEventListener('click', () => {
    if (state.user?.role === 'admin') {
      state.adminTab = 'overview';
      showAdmin();
    } else if (confirm('Keluar dari akun HPStore?')) logout();
  });
  $('#modal-close').addEventListener('click', closeModal);
  $('#modal-overlay').addEventListener('click', (event) => {
    if (event.target === $('#modal-overlay')) closeModal();
  });
  $('#match-form').addEventListener('submit', runMatch);
  $('#upgrade-form').addEventListener('submit', runUpgrade);
  $('#chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#chat-question');
    const question = input.value.trim();
    if (question) {
      input.value = '';
      askAi(question);
    }
  });
  document.querySelectorAll('.suggestion-chips button').forEach((button) => button.addEventListener('click', () => askAi(button.textContent)));
  $('#search-input').addEventListener('input', debounce(loadProducts, 280));
  $('#brand-filter').addEventListener('change', loadProducts);
  $('#sort-filter').addEventListener('change', loadProducts);
  $('#filters-toggle').addEventListener('click', () => $('#advanced-filters').classList.toggle('hidden'));
  $('#apply-filters').addEventListener('click', loadProducts);
  $('#compare-open').addEventListener('click', showCompare);
  $('#compare-run').addEventListener('click', () => loadComparisonTable($('#compare-results')));
  $('#compare-search')?.addEventListener('input', debounce(renderCompareChoices, 180));
  $('#compare-clear').addEventListener('click', () => {
    state.compare.clear();
    sessionStorage.removeItem('hpstore-compare');
    renderCompareChoices();
  });
  $('#mobile-nav-toggle').addEventListener('click', () => {
    const expanded = $('#mobile-nav-toggle').getAttribute('aria-expanded') === 'true';
    $('#mobile-nav-toggle').setAttribute('aria-expanded', String(!expanded));
    $('#mobile-nav-toggle').setAttribute('aria-label', expanded ? 'Buka navigasi' : 'Tutup navigasi');
    $('#main-nav').classList.toggle('mobile-open', !expanded);
  });
  $('#chat-toggle').addEventListener('click', () => {
    const panel = $('#chat-panel');
    const opening = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !opening);
    $('#chat-toggle').setAttribute('aria-expanded', String(opening));
    if (opening) $('#chat-question').focus();
  });
  $('#chat-close').addEventListener('click', () => {
    $('#chat-panel').classList.add('hidden');
    $('#chat-toggle').setAttribute('aria-expanded', 'false');
    $('#chat-toggle').focus();
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-route]');
    if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      if (link.dataset.loginReturn) sessionStorage.setItem('hpstore-return-to', link.dataset.loginReturn);
      return navigateTo(link.dataset.route);
    }

    const matchDetail = event.target.closest('[data-match-detail]');
    if (matchDetail) return showProduct(matchDetail.dataset.matchDetail);

    const matchCompare = event.target.closest('[data-match-compare]');
    if (matchCompare) {
      toggleCompare(matchCompare.dataset.matchCompare, false);
      const selected = state.compare.has(String(matchCompare.dataset.matchCompare));
      matchCompare.textContent = selected ? '✓ Dibandingkan' : '+ Bandingkan';
      return;
    }

    const upgradeDetail = event.target.closest('[data-upgrade-detail]');
    if (upgradeDetail) return showProduct(upgradeDetail.dataset.upgradeDetail);

    const chatDetail = event.target.closest('[data-chat-detail]');
    if (chatDetail) return showProduct(chatDetail.dataset.chatDetail);

    const compareRemove = event.target.closest('[data-compare-remove]');
    if (compareRemove) {
      toggleCompare(compareRemove.dataset.compareRemove);
      return;
    }
  });
  document.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-route-compare]');
    if (!checkbox) return;
    const id = checkbox.dataset.routeCompare;
    if (checkbox.checked && state.compare.size >= 4) {
      checkbox.checked = false;
      return toast('Pilih maksimal empat HP untuk dibandingkan.');
    }
    if (checkbox.checked) state.compare.add(id);
    else state.compare.delete(id);
    sessionStorage.setItem('hpstore-compare', JSON.stringify([...state.compare]));
    renderCompareChoices();
  });
  $('#product-grid').addEventListener('click', (event) => {
    const compareButton = event.target.closest('[data-compare]');
    const detailButton = event.target.closest('[data-detail]');
    const addButton = event.target.closest('[data-add]');
    if (compareButton) {
      event.stopPropagation();
      toggleCompare(compareButton.dataset.compare);
    } else if (detailButton) showProduct(detailButton.dataset.detail);
    else if (addButton) addToCart(addButton.dataset.add);
  });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (state.currentRoute !== '/katalog') navigateTo('/katalog');
      $('#search-input').focus();
    }
    if (event.key === 'Escape') closeModal();
  });
  window.addEventListener('popstate', () => renderRoute().catch((error) => toast(error.message)));
}

function debounce(callback, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => callback(...args), delay);
  };
}

async function init() {
  updateUserUI();
  wireEvents();
  $('#compare-count').textContent = state.compare.size;
  try {
    await loadCart();
  } catch (error) {
    toast(error.message);
  }
  try {
    await renderRoute();
  } catch (error) {
    toast(error.message);
  }
}

init();
