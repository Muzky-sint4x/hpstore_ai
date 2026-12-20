const db = require('./db');

function requiredConfig() {
  const missing = [];
  if (!process.env.AI_API_KEY) missing.push('AI_API_KEY');
  if (!process.env.AI_API_BASE_URL) missing.push('AI_API_BASE_URL');
  if (!process.env.CHROMA_URL) missing.push('CHROMA_URL');
  if (missing.length) {
    const error = new Error(`Layanan AI belum dikonfigurasi: ${missing.join(', ')}.`);
    error.status = 503;
    throw error;
  }
}

function collectionBaseUrl() {
  const base = process.env.CHROMA_URL.replace(/\/$/, '');
  const tenant = encodeURIComponent(process.env.CHROMA_TENANT || 'default_tenant');
  const database = encodeURIComponent(process.env.CHROMA_DATABASE || 'default_database');
  return `${base}/api/v2/tenants/${tenant}/databases/${database}/collections`;
}

async function requestJson(service, url, options) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(45000) });
  } catch (cause) {
    const error = new Error(`${service} tidak dapat dihubungi. Pastikan layanan aktif dan URL konfigurasinya benar.`);
    error.status = 503;
    error.cause = cause;
    throw error;
  }

  const body = await response.text();
  if (!response.ok) {
    if (service === 'AI provider') {
      if (response.status === 401) {
        const error = new Error('API key AI tidak valid (HTTP 401). Periksa AI_API_KEY di file .env.');
        error.status = 502;
        throw error;
      }
      if (response.status === 429) {
        const isQuota = /insufficient_quota|no credits|billing/i.test(body);
        const error = new Error(
          isQuota
            ? 'Kuota / kredit API AI sudah habis (HTTP 429). Silakan isi ulang kredit atau perbarui AI_API_KEY di file .env.'
            : 'Batas permintaan API AI tercapai (HTTP 429). Silakan coba beberapa saat lagi.'
        );
        error.status = 503;
        throw error;
      }
    }
    const error = new Error(`${service} merespons HTTP ${response.status}${body ? `: ${body.slice(0, 300)}` : '.'}`);
    error.status = 502;
    throw error;
  }
  if (!body) return null;
  try {
    return JSON.parse(body);
  } catch (cause) {
    const error = new Error(`${service} mengirim respons yang bukan JSON valid.`);
    error.status = 502;
    error.cause = cause;
    throw error;
  }
}

async function aiRequest(path, body) {
  return requestJson(
    'AI provider',
    `${process.env.AI_API_BASE_URL.replace(/\/$/, '')}${path}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }
  );
}

async function collection(create) {
  const url = collectionBaseUrl();
  const data = await requestJson('ChromaDB', url, {
    method: create ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    ...(create ? {
      body: JSON.stringify({
        name: process.env.CHROMA_COLLECTION || 'hpstore-products',
        get_or_create: true,
        metadata: { description: 'HPStore product and knowledge retrieval' }
      })
    } : {})
  });
  if (create) return data;
  const name = process.env.CHROMA_COLLECTION || 'hpstore-products';
  return data.find((item) => item.name === name);
}

async function checkChromaHealth() {
  if (!process.env.CHROMA_URL) return 'unconfigured';
  try {
    const base = process.env.CHROMA_URL.replace(/\/$/, '');
    const res = await fetch(`${base}/api/v2/heartbeat`, { signal: AbortSignal.timeout(3000) });
    return res.ok ? 'connected' : 'error';
  } catch {
    return 'unreachable';
  }
}

async function embed(texts) {
  const result = await aiRequest('/embeddings', {
    model: process.env.AI_EMBEDDING_MODEL || 'text-embedding-3-small',
    input: texts
  });
  return result.data.map((item) => item.embedding);
}

function productDocument(product) {
  return [
    `Product ID: ${product.id}`,
    `Name: ${product.name}`,
    `Brand: ${product.brand}`,
    `Description: ${product.description || 'Not provided'}`,
    `Processor: ${product.processor || 'Not provided'}`,
    `RAM: ${product.ram_gb ?? 'Not provided'} GB`,
    `Storage: ${product.storage_gb ?? 'Not provided'} GB`,
    `Camera: ${product.camera_mp ?? 'Not provided'} MP`,
    `Battery: ${product.battery_mah ?? 'Not provided'} mAh`,
    `Screen: ${product.screen_inches ?? 'Not provided'} inches`,
    `OS: ${product.os || 'Not provided'}`,
    `Current listed price: Rp ${Number(product.price || 0).toLocaleString('id-ID')}`,
    `Stock: ${product.stock ?? 0}`,
    `Demo data: ${product.is_demo ? 'yes — illustrative only, not verified market data' : 'no'}`
  ].join('\n');
}

async function syncProducts() {
  requiredConfig();
  const [products] = await db.query('SELECT * FROM products WHERE active = TRUE');
  const [sources] = await db.query('SELECT * FROM rag_sources');
  const documents = [
    ...products.map((product) => ({
      id: `product-${product.id}`,
      text: productDocument(product),
      metadata: { type: 'product', product_id: String(product.id), is_demo: Boolean(product.is_demo) }
    })),
    ...sources.map((source) => ({
      id: `source-${source.id}`,
      text: `Source: ${source.title}\n${source.content}`,
      metadata: { type: 'source', source_id: String(source.id) }
    }))
  ];
  if (!documents.length) return { indexed: 0 };

  let target = await collection(false);
  if (!target) target = await collection(true);
  const embeddings = await embed(documents.map((item) => item.text));
  const colUrl = `${collectionBaseUrl()}/${target.id}`;
  await requestJson('ChromaDB', `${colUrl}/upsert`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ids: documents.map((item) => item.id),
      documents: documents.map((item) => item.text),
      metadatas: documents.map((item) => item.metadata),
      embeddings
    })
  });
  const expectedIds = new Set(documents.map((item) => item.id));
  const existingIds = [];
  for (let offset = 0; ; offset += 1000) {
    const current = await requestJson('ChromaDB', `${colUrl}/get`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit: 1000, offset, include: ['metadatas'] })
    });
    existingIds.push(...(current.ids || []).filter((id) => !expectedIds.has(id)));
    if ((current.ids || []).length < 1000) break;
  }
  for (let index = 0; index < existingIds.length; index += 1000) {
    await requestJson('ChromaDB', `${colUrl}/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: existingIds.slice(index, index + 1000) })
    });
  }
  return { indexed: documents.length };
}

async function retrieve(question, limit = 6) {
  requiredConfig();
  const target = await collection(false);
  if (!target) return [];
  const [queryEmbedding] = await embed([question]);
  const colUrl = `${collectionBaseUrl()}/${target.id}`;
  const result = await requestJson('ChromaDB', `${colUrl}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query_embeddings: [queryEmbedding],
      n_results: limit,
      include: ['documents', 'metadatas', 'distances']
    })
  });
  const documents = result.documents?.[0] || [];
  const metadatas = result.metadatas?.[0] || [];
  const distances = result.distances?.[0] || [];
  return documents.map((text, index) => ({
    text,
    metadata: metadatas[index] || {},
    distance: distances[index]
  }));
}

async function answer(question, matches, history = []) {
  if (!matches.length) {
    return {
      answer: 'Belum ada data produk yang terindeks di ChromaDB atau informasi tidak ditemukan. Pastikan admin telah menjalankan sinkronisasi katalog ke ChromaDB.',
      sources: [],
      recommendedProducts: []
    };
  }

  const sanitizedHistory = Array.isArray(history)
    ? history
        .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
        .slice(-10)
        .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) }))
    : [];

  const result = await aiRequest('/chat/completions', {
    model: process.env.AI_CHAT_MODEL || 'gpt-4o-mini',
    temperature: 0.1,
    messages: [
      {
        role: 'system',
        content: 'Anda adalah konsultan smartphone HPStore AI. Jawab dalam Bahasa Indonesia hanya berdasarkan konteks katalog dan sumber yang diberikan. Jangan mengarang spesifikasi, harga, atau stok yang tidak tertulis di konteks. Sebutkan nama produk dan harga jika tersedia di konteks. Jika informasi tidak ditemukan, sampaikan dengan jujur. Tandai produk berstatus DEMO jika ada.'
      },
      ...sanitizedHistory,
      {
        role: 'user',
        content: `Pertanyaan: ${question}\n\nKonteks hasil retrieval:\n${matches.map((item, index) => `[Sumber ${index + 1}]\n${item.text}`).join('\n\n')}`
      }
    ]
  });

  const productIds = [...new Set(
    matches
      .filter((item) => item.metadata?.type === 'product' && item.metadata?.product_id)
      .map((item) => Number(item.metadata.product_id))
      .filter((id) => Number.isInteger(id) && id > 0)
  )];

  let recommendedProducts = [];
  if (productIds.length) {
    const placeholders = productIds.map(() => '?').join(',');
    const [rows] = await db.execute(
      `SELECT id, name, brand, price, image_url, ram_gb, storage_gb FROM products WHERE active = TRUE AND id IN (${placeholders})`,
      productIds
    );
    const byId = new Map(rows.map((row) => [Number(row.id), row]));
    recommendedProducts = productIds.map((id) => byId.get(id)).filter(Boolean).slice(0, 4);
  }

  return {
    answer: result.choices?.[0]?.message?.content || 'Informasi belum tersedia dari sumber yang ditemukan.',
    sources: matches.map((item) => ({
      type: item.metadata.type,
      id: item.metadata.product_id || item.metadata.source_id,
      excerpt: item.text.slice(0, 260)
    })),
    recommendedProducts
  };
}

module.exports = { answer, checkChromaHealth, productDocument, retrieve, syncProducts };
