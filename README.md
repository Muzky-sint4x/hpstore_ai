# HPStore AI — Smart Smartphone Marketplace

Marketplace smartphone dengan katalog dan checkout berbasis MySQL, API Node.js/Express, serta RAG melalui ChromaDB dan layanan embedding/chat yang kompatibel dengan API OpenAI.

## Persyaratan

- Node.js 20+
- MySQL 8.0+ (skema menggunakan `JSON_ARRAYAGG` dan FULLTEXT)
- ChromaDB dengan HTTP API v2
- API key dari penyedia embedding dan chat yang kompatibel dengan endpoint OpenAI

Tanpa konfigurasi ChromaDB dan AI, katalog, autentikasi, SmartMatch, perbandingan, keranjang, checkout, dan panel admin tetap berjalan. Konsultan AI dan sinkronisasi RAG akan menampilkan error konfigurasi secara eksplisit, tidak memberikan jawaban simulasi.

### Mengaktifkan dan memeriksa RAG

1. Pastikan MySQL berisi produk aktif dengan spesifikasi yang ingin dicari.
2. Jalankan ChromaDB pada alamat yang sama dengan `CHROMA_URL`, contohnya:

   ```sh
   chroma run --host 127.0.0.1 --port 8000
   ```

3. Isi `AI_API_BASE_URL`, `AI_API_KEY`, `AI_EMBEDDING_MODEL`, dan `AI_CHAT_MODEL` di `.env`, lalu restart server Express.
4. Masuk dengan akun admin, buka dashboard admin, lalu pilih **Sinkronkan katalog ke ChromaDB**. Langkah ini membuat embedding produk dan mengindeksnya; mengisi API key saja tidak mengisi vector database.
5. Kirim pertanyaan melalui floating assistant. Jika ChromaDB atau AI provider tidak tersedia, endpoint mengembalikan status dan pesan error yang jelas, bukan jawaban buatan.

## Menjalankan aplikasi

1. Buat database dan tabel:

   ```sh
   mysql -u root -p < database/schema.sql
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi kredensial MySQL, `JWT_SECRET` acak yang panjang, dan URL aplikasi.
3. Untuk mengaktifkan AI/RAG, jalankan ChromaDB dan atur `CHROMA_URL`, `CHROMA_TENANT`, `CHROMA_DATABASE`, `CHROMA_COLLECTION`, `AI_API_BASE_URL`, `AI_API_KEY`, `AI_EMBEDDING_MODEL`, dan `AI_CHAT_MODEL`.
4. Instal dependensi dan jalankan:

   ```sh
   npm install
   npm run dev
   ```

5. Buka `http://localhost:3000`. Endpoint status: `GET /api/health`.

### Data demo

Database produksi tidak mengisi produk fiktif secara otomatis. Untuk mencoba UI secara lokal, jalankan SQL opsional ini:

```sh
mysql -u root -p hpstore_ai < database/demo-seed.sql
```

Setiap produk tersebut diberi `is_demo = TRUE`; harga dan sumbernya berlabel DEMO, bukan harga pasar atau inventaris nyata. Jangan jalankan seed demo pada database produksi.

## Akun dan hak akses

- Daftar melalui UI untuk membuat akun pelanggan.
- Promosikan akun pertama sebagai admin secara manual setelah memverifikasi identitasnya:

  ```sql
  UPDATE users SET role = 'admin' WHERE email = 'admin-yang-anda-kendalikan@example.com';
  ```

- Keluar lalu masuk kembali agar token memuat role admin. Pendaftaran publik tidak menerima role dari klien.
- Jangan gunakan kredensial contoh di produksi. Batasi akses langsung ke database dan jaga kerahasiaan `.env`.

## Fitur

- Navigasi multi-halaman: `/`, `/katalog`, `/smartmatch`, `/compare`, `/upgrade`, `/cart`, `/orders`, dan `/login`. Header dan footer dipakai bersama; setiap path dapat dibuka langsung atau dimuat ulang.
- Floating HPStore AI tersedia di semua route dan mengirim pertanyaan ke endpoint RAG `/api/ai/ask`; jawaban memakai retrieval ChromaDB dan layanan AI yang dikonfigurasi.
- Katalog dan filter merek, rentang harga, RAM, penyimpanan, prosesor, kamera, dan baterai.
- Detail produk, stok, harga listing, dan sumber/tanggal harga pembanding.
- SmartMatch/anggaran mengurutkan produk aktif berdasarkan kecocokan atribut yang tersedia; skor tidak menetapkan harga.
- Smart Compare untuk 2–4 produk.
- Login/register, keranjang persisten, checkout transaksional, pengurangan stok, dan riwayat pesanan.
- Panel admin: statistik, CRUD/arsip produk dan spesifikasi, pengelolaan harga beserta sumber/tanggal, status pesanan, pelanggan, sumber RAG, serta sinkronisasi ChromaDB.
- Konsultan RAG: membuat embedding katalog dan sumber admin, melakukan retrieval dari ChromaDB, kemudian meminta LLM menjawab hanya dengan konteks hasil retrieval. Data tanpa dukungan sumber harus dinyatakan belum tersedia.

## API utama

- `GET /api/products`, `GET /api/products/:id`
- `POST /api/auth/register`, `POST /api/auth/login`
- `POST /api/ai/ask`, `POST /api/ai/smart-match`, `POST /api/ai/compare`, `POST /api/ai/upgrade`
- Autentikasi Bearer: `GET /api/cart`, `PUT /api/cart/items`, `POST /api/orders`, `GET /api/orders`
- Admin Bearer: `/api/admin/stats`, `/api/admin/products`, `/api/admin/orders`, `/api/admin/customers`, `/api/admin/rag/sources`, `/api/admin/rag/sync`

Validasi request menggunakan Zod. Harga produk dan harga pasar disimpan sebagai angka relasional MySQL; data sumber harga disimpan terpisah beserta tanggal pengamatan. Untuk keamanan operasional, publikasikan aplikasi di belakang HTTPS, gunakan secret kuat, batasi CORS, dan lindungi layanan MySQL/ChromaDB di jaringan privat.
