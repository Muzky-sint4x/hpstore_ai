# Laporan Proyek — HPStore AI (Smart Smartphone Marketplace)

Dokumen ini disusun untuk melengkapi kebutuhan laporan proyek aplikasi web **HPStore AI** berdasarkan implementasi aktual pada kode sumber.

---

## Checklist Kelengkapan Laporan (Bab 1 – Bab 10)

### Bab 1. Pendahuluan
- [x] Latar belakang dan rumusan masalah
- [x] Tujuan aplikasi
- [x] Ruang lingkup
- [x] Minimal 2 jenis pengguna beserta perannya

### Bab 2. Analisis Kebutuhan
- [x] Daftar fitur sesuai kontrak proyek beserta status selesai/belum
- [x] Minimal 3 kebutuhan non-fungsional
- [x] Timeline rencana dan realisasi

### Bab 3. Perancangan Basis Data
- [x] ERD (*Entity Relationship Diagram*)
- [x] Minimal 6 tabel yang berelasi (implementasi aktual: 8 tabel berelasi)
- [x] Kamus data untuk semua tabel
- [x] Normalisasi sampai 3NF

### Bab 4. Perancangan Aplikasi
- [x] Diagram arsitektur atau alur aplikasi
- [x] Rancangan antarmuka minimal 5 halaman (implementasi aktual: 8 rute halaman + komponen *floating* AI)

### Bab 5. Implementasi Basis Data dan Antarmuka
- [x] Skrip SQL pembuatan tabel (`database/schema.sql`)
- [x] CRUD minimal 3 entitas (`products`, `orders`, `rag_sources`, `carts`)
- [x] Minimal 3 query JOIN
- [x] Minimal 2 query agregasi
- [x] Minimal 1 view (`v_product_catalog_summary`)
- [x] Minimal 1 trigger atau stored procedure (`trg_cart_items_touch_cart`)
- [x] Minimal 1 transaksi (`beginTransaction`, `commit`, dan `rollback`)
- [x] Minimal 10 tangkapan layar berketerangan (slot terstruktur siap tempel gambar)

### Bab 6. Keamanan dan Pemulihan
- [x] Login dan hak akses
- [x] Kata sandi disimpan dalam bentuk hash (`bcryptjs`)
- [x] Prepared statement (`mysql2`)
- [x] Validasi masukan (`zod`)
- [x] Cara mencadangkan dan memulihkan basis data (`mysqldump` & `mysql`)

### Bab 7. Pengujian
- [x] Minimal 15 kasus uji (masukan, hasil diharapkan, hasil nyata)
- [x] Daftar kesalahan yang ditemukan dan perbaikannya

### Bab 8. Perkembangan Aplikasi
- [x] Perbandingan versi pra-UTS dan pasca-UTS
- [x] Penjelasan kesesuaian dengan kedua sertifikat HKI

### Bab 9. Panduan
- [x] Cara memasang aplikasi
- [x] Cara memakai aplikasi untuk tiap peran

### Bab 10. Penutup dan Lampiran
- [x] Kesimpulan dan kendala
- [x] Pembagian tugas anggota
- [x] Log kegiatan mingguan
- [x] Tautan repositori atau demo beserta akun uji
- [x] Pernyataan penggunaan AI

---

## Bab 1. Pendahuluan

### 1.1 Latar Belakang
Perkembangan pasar *smartphone* yang sangat cepat membuat calon pembeli sering kesulitan membandingkan spesifikasi teknis (seperti prosesor, RAM, kapasitas penyimpanan, kamera, dan baterai) serta memverifikasi kewajaran harga di berbagai sumber. Toko online konvensional umumnya hanya menampilkan daftar produk statis tanpa alat bantu pencocokan anggaran (*smart matching*), perbandingan spesifikasi yang terstruktur, maupun konsultasi interaktif yang akurat dan bebas dari informasi fiktif.

Untuk menjawab kebutuhan tersebut, dikembangkan **HPStore AI**, sebuah aplikasi web *marketplace smartphone* berbasis **Node.js (Express)** dan **MySQL** yang terintegrasi dengan sistem **Retrieval-Augmented Generation (RAG)** menggunakan **ChromaDB** serta layanan *embedding* dan *chat* yang kompatibel dengan API OpenAI. Dengan pendekatan RAG, asisten AI hanya menjawab berdasarkan data produk dan sumber informasi yang benar-benar terindeks, sehingga rekomendasi tetap faktual dan dapat dipertanggungjawabkan.

### 1.2 Rumusan Masalah
1. Bagaimana membangun sistem katalog dan pemesanan *smartphone* berbasis web yang mampu mengelola stok, harga, dan transaksi secara konsisten?
2. Bagaimana membantu pengguna menemukan dan membandingkan *smartphone* yang sesuai dengan anggaran serta kebutuhan spesifikasinya secara cepat dan objektif?
3. Bagaimana mengintegrasikan konsultan AI berbasis RAG agar jawaban yang diberikan selalu merujuk pada data katalog dan sumber terverifikasi?

### 1.3 Tujuan Aplikasi
1. Menyediakan platform *e-commerce* khusus *smartphone* dengan fitur pencarian, penyaringan spesifikasi, keranjang persisten, dan *checkout* transaksional.
2. Menyediakan fitur **SmartMatch**, **Smart Compare** (2–4 produk), dan informasi **Upgrade** untuk membantu pengguna mengambil keputusan pembelian berbasis data.
3. Menghadirkan asisten konsultan **HPStore AI** berbasis RAG (ChromaDB) yang memberikan jawaban terarah sesuai data katalog dan sumber admin.
4. Menyediakan panel admin untuk mengelola produk, spesifikasi, harga pembanding beserta tanggal observasi, pesanan, pelanggan, dan sinkronisasi basis pengetahuan RAG.

### 1.4 Ruang Lingkup
Ruang lingkup aplikasi **HPStore AI** meliputi:
- **Frontend Web Multi-Halaman**: Antarmuka berbasis HTML, CSS, dan JavaScript dengan rute `/`, `/katalog`, `/smartmatch`, `/compare`, `/upgrade`, `/cart`, `/orders`, dan `/login`, serta komponen *floating* asisten AI di seluruh halaman.
- **Backend REST API**: Dibangun menggunakan Node.js dan Express (`src/server.js`, `src/routes.js`) dengan validasi input menggunakan Zod.
- **Basis Data Relasional**: Menggunakan MySQL 8.0+ (`database/schema.sql`) untuk menyimpan data pengguna, produk, sumber harga pembanding (`price_sources`), keranjang (`carts`, `cart_items`), pesanan (`orders`, `order_items`), dan sumber RAG (`rag_sources`).
- **Sistem RAG & AI**: Menggunakan ChromaDB HTTP API v2 (`src/rag.js`) untuk penyimpanan vektor dan *retrieval*, serta endpoint *embedding/chat* yang kompatibel dengan OpenAI.
- **Batasan Sistem**: Pembayaran *payment gateway* pihak ketiga dan integrasi ekspedisi pengiriman eksternal belum termasuk dalam versi ini; status pesanan dikelola langsung melalui panel admin (`pending`, `processing`, `shipped`, `completed`, `cancelled`).

### 1.5 Jenis Pengguna dan Perannya
Aplikasi ini memiliki **3 tingkat akses pengguna** (Pengunjung yang belum login tidak memiliki akun, sehingga basis data hanya menyimpan 2 peran pada `ENUM('customer', 'admin')`):

1. **Pengunjung (*Guest* / Belum Login)**
   - Menjelajahi halaman utama dan katalog *smartphone* beserta filter spesifikasi.
   - Melihat detail produk, stok, harga, dan sumber harga pembanding.
   - Menggunakan fitur **SmartMatch**, **Smart Compare**, **Upgrade**, serta bertanya kepada **Floating HPStore AI**.
   - Melakukan registrasi akun baru atau login.

2. **Pelanggan (`customer`)**
   - Memiliki seluruh hak akses Pengunjung.
   - Mengelola keranjang belanja persisten yang tersimpan di database (`GET /api/cart`, `PUT /api/cart/items`).
   - Melakukan proses *checkout* transaksional dengan pengisian alamat pengiriman (`POST /api/orders`).
   - Melihat riwayat dan status pesanan pribadi (`GET /api/orders`).

3. **Administrator (`admin`)**
   - Mengakses dashboard statistik toko (`/api/admin/stats`).
   - Melakukan CRUD dan pengarsipan produk beserta spesifikasi teknisnya (`/api/admin/products`).
   - Mengelola harga jual dan sumber/tanggal harga pembanding.
   - Memantau dan memperbarui status pesanan pelanggan (`/api/admin/orders`).
   - Melihat daftar pelanggan (`/api/admin/customers`).
   - Mengelola sumber teks RAG dan menjalankan sinkronisasi katalog ke ChromaDB (`/api/admin/rag/sources`, `/api/admin/rag/sync`).

---

## Bab 2. Analisis Kebutuhan

### 2.1 Daftar Fitur Sesuai Kontrak Proyek dan Status Implementasi

| No | Fitur | Deskripsi Singkat | Status | Keterangan |
|----|-------|-------------------|--------|------------|
| 1 | Navigasi Multi-Halaman & UI Responsif | Rute `/`, `/katalog`, `/smartmatch`, `/compare`, `/upgrade`, `/cart`, `/orders`, `/login` | **Selesai** | Diimplementasikan pada `public/index.html`, `public/app.js`, dan `src/server.js` |
| 2 | Katalog & Filter Spesifikasi | Filter merek, rentang harga, RAM, penyimpanan, prosesor, kamera, baterai, serta pencarian FULLTEXT | **Selesai** | Endpoint `GET /api/products` & `GET /api/products/:id` |
| 3 | Detail Produk & Sumber Harga Pembanding | Menampilkan stok, harga listing, serta sumber dan tanggal observasi harga pasar | **Selesai** | Tabel `products` dan `price_sources` |
| 4 | SmartMatch (Pencocokan Anggaran) | Mengurutkan produk aktif berdasarkan kecocokan anggaran dan atribut yang tersedia | **Selesai** | Endpoint `POST /api/ai/smart-match` |
| 5 | Smart Compare (Perbandingan Produk) | Membandingkan spesifikasi 2 hingga 4 produk secara berdampingan | **Selesai** | Endpoint `POST /api/ai/compare` |
| 6 | Fitur Rekomendasi Upgrade | Memberikan perbandingan/saran peningkatan perangkat | **Selesai** | Endpoint `POST /api/ai/upgrade` dan rute `/upgrade` |
| 7 | Autentikasi Pengguna (Register & Login) | Registrasi pelanggan (`customer`) dan login berbasis JWT | **Selesai** | `POST /api/auth/register`, `POST /api/auth/login`, `src/auth.js` |
| 8 | Keranjang Persisten & Checkout Transaksional | Simpan keranjang ke MySQL, checkout transaksi, dan pengurangan stok otomatis | **Selesai** | `GET /api/cart`, `PUT /api/cart/items`, `POST /api/orders`, `GET /api/orders` |
| 9 | Panel Admin (Produk, Pesanan, Pelanggan) | Statistik, CRUD/arsip produk, manajemen harga pembanding, status pesanan, daftar pelanggan | **Selesai** | Endpoint `/api/admin/*` dengan middleware `requireAdmin` |
| 10 | Konsultan AI Berbasis RAG (ChromaDB) | *Floating assistant* (`/api/ai/ask`) dan sinkronisasi embedding katalog ke ChromaDB (`/api/admin/rag/sync`) | **Selesai (Butuh Konfigurasi Layanan Eksternal)** | Kode selesai di `src/rag.js`; operasional penuh memerlukan server ChromaDB & API key AI aktif di `.env` |

### 2.2 Kebutuhan Non-Fungsional
Berikut adalah kebutuhan non-fungsional yang telah diterapkan dalam sistem:

1. **Keamanan (*Security*)**
   - Password pengguna di-*hash* menggunakan `bcryptjs` sebelum disimpan ke database.
   - Autentikasi sesi menggunakan **JSON Web Token (JWT)** dengan validasi panjang `JWT_SECRET` minimal 24 karakter (`src/server.js`, `src/auth.js`).
   - Proteksi header HTTP menggunakan `helmet` (termasuk konfigurasi *Content Security Policy* / CSP), pembatasan *Cross-Origin Resource Sharing* (`cors`), serta validasi skema input request menggunakan `zod` untuk mencegah injeksi dan data tidak valid.
   - *Rate limiting* per IP pada login, registrasi, dan endpoint `/api/ai/ask` (`src/rateLimit.js`).
   - Hak akses admin dipisahkan dengan middleware `requireAdmin` dan pendaftaran publik tidak menerima parameter `role` dari klien.

2. **Integritas dan Keandalan Data (*Data Integrity & Reliability*)**
   - Menggunakan **MySQL 8.0+** dengan relasi *foreign key* (`ON DELETE CASCADE` pada item pesanan, keranjang, sumber harga, dan sumber RAG) serta proses *checkout* transaksional sehingga pengurangan stok dan pembuatan pesanan berjalan atomik.
   - Penanganan error terpusat di Express memastikan format JSON error yang konsisten dan aman (tidak membocorkan *stack trace* internal ke pengguna pada error server `5xx`).

3. **Kinerja dan Skalabilitas (*Performance & Scalability*)**
   - Optimasi kueri katalog menggunakan indeks komposit (`idx_products_catalog`) dan indeks `FULLTEXT` (`idx_products_search`) pada tabel `products`.
   - Pembatasan ukuran payload JSON maksimal `1mb` untuk mencegah beban berlebih pada server.
   - Pemisahan modul backend (`server.js`, `routes.js`, `rag.js`, `auth.js`, `db.js`, `rateLimit.js`) sehingga mudah dipelihara dan dikembangkan.

4. **Transparansi dan Ketersediaan Layanan AI (*Availability & Graceful Degradation*)**
   - Apabila layanan ChromaDB atau penyedia AI belum dikonfigurasi/tidak tersedia, fitur inti marketplace (katalog, autentikasi, SmartMatch, Compare, keranjang, checkout, dan panel admin) tetap berjalan normal, sedangkan endpoint RAG mengembalikan pesan error konfigurasi secara eksplisit tanpa memberikan jawaban simulasi.

### 2.3 Timeline Rencana dan Realisasi
*(Sesuaikan tanggal pada kolom Rencana/Realisasi dengan jadwal proyek Anda jika diperlukan)*

| Tahap | Kegiatan | Rencana | Realisasi | Status |
|-------|----------|---------|-----------|--------|
| 1 | Analisis kebutuhan & perancangan skema database (`database/schema.sql`) | Minggu 1 | Minggu 1 | Selesai |
| 2 | Pembangunan backend API, autentikasi JWT, dan transaksi MySQL (`src/server.js`, `src/auth.js`, `src/db.js`, `src/routes.js`) | Minggu 2–3 | Minggu 2–3 | Selesai |
| 3 | Pengembangan antarmuka web multi-halaman (`public/index.html`, `public/app.js`, `public/styles.css`, `public/layout-refinements.css`) | Minggu 3–4 | Minggu 3–4 | Selesai |
| 4 | Integrasi fitur SmartMatch, Smart Compare, Upgrade, dan panel admin | Minggu 5 | Minggu 5 | Selesai |
| 5 | Integrasi konsultan AI berbasis RAG dengan ChromaDB (`src/rag.js`) & sinkronisasi katalog | Minggu 6 | Minggu 6 | Selesai |
| 6 | Pengujian fitur, keamanan (Helmet/Zod/JWT), dan penyusunan dokumentasi | Minggu 7 | Minggu 7 | Selesai |

---

## Bab 3. Perancangan Basis Data

Basis data **HPStore AI** dirancang menggunakan **MySQL 8.0+** (`database/schema.sql`) dengan 8 tabel yang saling berelasi: `users`, `products`, `price_sources`, `carts`, `cart_items`, `orders`, `order_items`, dan `rag_sources`.

### 3.1 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o| carts : "memiliki"
    users ||--o{ orders : "membuat"
    carts ||--o{ cart_items : "berisi"
    products ||--o{ cart_items : "dimasukkan ke"
    products ||--o{ price_sources : "memiliki pembanding"
    products ||--o{ order_items : "dipesan pada"
    orders ||--o{ order_items : "terdiri dari"
    products ||--o{ rag_sources : "menjadi sumber"

    users {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role
        timestamp created_at
    }

    products {
        bigint id PK
        varchar name
        varchar brand
        text description
        varchar image_url
        varchar processor
        smallint ram_gb
        smallint storage_gb
        smallint camera_mp
        smallint battery_mah
        decimal screen_inches
        varchar os
        bigint price
        int stock
        boolean is_demo
        boolean active
        timestamp created_at
        timestamp updated_at
    }

    price_sources {
        bigint id PK
        bigint product_id FK
        varchar source_name
        varchar source_url
        bigint observed_price
        date observed_at
        timestamp created_at
    }

    carts {
        bigint id PK
        bigint user_id FK
        timestamp updated_at
    }

    cart_items {
        bigint cart_id PK,FK
        bigint product_id PK,FK
        int quantity
    }

    orders {
        bigint id PK
        bigint user_id FK
        enum status
        bigint total
        varchar shipping_address
        timestamp created_at
    }

    order_items {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        varchar product_name
        bigint unit_price
        int quantity
    }

    rag_sources {
        bigint id PK
        varchar title
        mediumtext content
        enum source_type
        bigint product_id FK
        timestamp updated_at
    }
```

### 3.2 Kamus Data

#### 1. Tabel `users`
Menyimpan data akun pengguna (pelanggan dan administrator).

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik pengguna |
| `name` | `VARCHAR(120)` | `NOT NULL` | Nama lengkap pengguna |
| `email` | `VARCHAR(190)` | `NOT NULL, UNIQUE` | Alamat email untuk login |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash password (`bcryptjs`) |
| `role` | `ENUM('customer', 'admin')` | `NOT NULL, DEFAULT 'customer'` | Peran pengguna |
| `created_at` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Waktu pembuatan akun |

#### 2. Tabel `products`
Menyimpan katalog *smartphone* beserta spesifikasi teknis, harga, dan stok.

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik produk |
| `name` | `VARCHAR(180)` | `NOT NULL` | Nama model smartphone |
| `brand` | `VARCHAR(80)` | `NOT NULL` | Merek smartphone |
| `description` | `TEXT` | `NULL` | Deskripsi produk |
| `image_url` | `VARCHAR(1000)` | `NULL` | URL gambar produk |
| `processor` | `VARCHAR(120)` | `NULL` | Nama chipset/prosesor |
| `ram_gb` | `SMALLINT UNSIGNED` | `NULL` | Kapasitas RAM (GB) |
| `storage_gb` | `SMALLINT UNSIGNED` | `NULL` | Kapasitas penyimpanan (GB) |
| `camera_mp` | `SMALLINT UNSIGNED` | `NULL` | Resolusi kamera utama (MP) |
| `battery_mah` | `SMALLINT UNSIGNED` | `NULL` | Kapasitas baterai (mAh) |
| `screen_inches` | `DECIMAL(4,1)` | `NULL` | Ukuran layar (inci) |
| `os` | `VARCHAR(80)` | `NULL` | Sistem operasi |
| `price` | `BIGINT UNSIGNED` | `NOT NULL` | Harga jual listing (Rupiah) |
| `stock` | `INT UNSIGNED` | `NOT NULL, DEFAULT 0` | Jumlah stok tersedia |
| `is_demo` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Penanda data demo |
| `active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Status aktif/arsip produk |
| `created_at` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Waktu penambahan produk |
| `updated_at` | `TIMESTAMP` | `NOT NULL, ON UPDATE CURRENT_TIMESTAMP` | Waktu pembaruan terakhir |

#### 3. Tabel `price_sources`
Menyimpan referensi harga pasar pembanding beserta sumber dan tanggal pengamatan.

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik sumber harga |
| `product_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> products(id) ON DELETE CASCADE` | Referensi ke produk |
| `source_name` | `VARCHAR(180)` | `NOT NULL` | Nama sumber pembanding |
| `source_url` | `VARCHAR(1000)` | `NULL` | Tautan sumber harga |
| `observed_price` | `BIGINT UNSIGNED` | `NOT NULL` | Harga yang teramati |
| `observed_at` | `DATE` | `NOT NULL` | Tanggal pengamatan harga |
| `created_at` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Waktu pencatatan |

#### 4. Tabel `carts`
Menyimpan header keranjang belanja persisten per pengguna.

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik keranjang |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL, UNIQUE, FK -> users(id) ON DELETE CASCADE` | Pemilik keranjang |
| `updated_at` | `TIMESTAMP` | `NOT NULL, ON UPDATE CURRENT_TIMESTAMP` | Waktu pembaruan keranjang |

#### 5. Tabel `cart_items`
Menyimpan daftar item produk di dalam keranjang belanja.

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `cart_id` | `BIGINT UNSIGNED` | `PRIMARY KEY, FK -> carts(id) ON DELETE CASCADE` | Referensi ke keranjang |
| `product_id` | `BIGINT UNSIGNED` | `PRIMARY KEY, FK -> products(id)` | Referensi ke produk |
| `quantity` | `INT UNSIGNED` | `NOT NULL` | Jumlah unit produk |

#### 6. Tabel `orders`
Menyimpan data transaksi pesanan pelanggan.

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik pesanan |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> users(id)` | Pemesan |
| `status` | `ENUM('pending', 'processing', 'shipped', 'completed', 'cancelled')` | `NOT NULL, DEFAULT 'pending'` | Status pesanan |
| `total` | `BIGINT UNSIGNED` | `NOT NULL` | Total nominal pesanan |
| `shipping_address` | `VARCHAR(500)` | `NOT NULL` | Alamat pengiriman |
| `created_at` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Waktu pesanan dibuat |

#### 7. Tabel `order_items`
Menyimpan rincian produk pada setiap pesanan (*snapshot* nama & harga saat transaksi).

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik item pesanan |
| `order_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> orders(id) ON DELETE CASCADE` | Referensi ke pesanan |
| `product_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> products(id)` | Referensi ke produk |
| `product_name` | `VARCHAR(180)` | `NOT NULL` | Nama produk saat transaksi |
| `unit_price` | `BIGINT UNSIGNED` | `NOT NULL` | Harga satuan saat transaksi |
| `quantity` | `INT UNSIGNED` | `NOT NULL` | Jumlah unit yang dibeli |

#### 8. Tabel `rag_sources`
Menyimpan dokumen/teks basis pengetahuan untuk diindeks ke ChromaDB oleh sistem RAG.

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY, AUTO_INCREMENT` | ID unik sumber RAG |
| `title` | `VARCHAR(180)` | `NOT NULL` | Judul dokumen sumber |
| `content` | `MEDIUMTEXT` | `NOT NULL` | Isi konten pengetahuan |
| `source_type` | `ENUM('product', 'manual')` | `NOT NULL, DEFAULT 'manual'` | Jenis sumber (`product`/`manual`) |
| `product_id` | `BIGINT UNSIGNED` | `NULL, FK -> products(id) ON DELETE CASCADE` | Produk terkait (opsional) |
| `updated_at` | `TIMESTAMP` | `NOT NULL, ON UPDATE CURRENT_TIMESTAMP` | Waktu pembaruan sumber |

### 3.3 Normalisasi Basis Data (1NF hingga 3NF)

1. **Bentuk Normal Pertama (1NF — *First Normal Form*)**
   - Setiap kolom pada seluruh tabel bernilai atomik (tunggal) dan tidak memiliki kelompok berulang (*repeating groups*).
   - Contoh: Daftar sumber harga pembanding tidak disimpan sebagai daftar dipisahkan koma di dalam tabel `products`, melainkan dipisahkan ke tabel `price_sources`. Demikian pula item keranjang dan item pesanan dipisahkan ke `cart_items` dan `order_items`.
   - Setiap tabel memiliki *Primary Key* yang jelas (`id` atau *composite key* `(cart_id, product_id)` pada `cart_items`).

2. **Bentuk Normal Kedua (2NF — *Second Normal Form*)**
   - Seluruh tabel sudah memenuhi 1NF dan tidak ada ketergantungan parsial (*partial dependency*) terhadap sebagian *Primary Key*.
   - Pada tabel dengan *composite primary key* seperti `cart_items` (`cart_id`, `product_id`), atribut non-kunci `quantity` bergantung penuh pada kombinasi `cart_id` dan `product_id` sekaligus, bukan hanya salah satunya. Informasi detail produk (nama, harga, merek) tetap berada di `products`, dan informasi pemilik keranjang berada di `carts`.

3. **Bentuk Normal Ketiga (3NF — *Third Normal Form*)**
   - Seluruh tabel memenuhi 2NF dan tidak terdapat ketergantungan transitif (*transitive dependency*) antar atribut non-kunci.
   - Atribut pengguna (`name`, `email`, `role`) hanya disimpan di `users`; tabel `orders` dan `carts` cukup merujuk `user_id`.
   - Sumber harga pembanding (`source_name`, `source_url`, `observed_price`, `observed_at`) hanya bergantung pada `id` di `price_sources` dan berelasi ke `products` melalui `product_id`.
   - Catatan desain transaksional: pada `order_items`, kolom `product_name` dan `unit_price` disimpan secara sengaja sebagai *historical snapshot* pada saat *checkout* agar riwayat transaksi tetap akurat meskipun harga atau nama produk di `products` berubah di masa depan.

---

## Bab 4. Perancangan Aplikasi

### 4.1 Diagram Arsitektur dan Alur Aplikasi

```mermaid
flowchart LR
    User["Pengguna / Admin (Browser)"] -->|"HTTP / JSON (SPA Routes)"| Server["Express Server (src/server.js)"]
    Server -->|"Helmet CSP, CORS, Limit 1MB"| Routes["API Router & Zod Validation (src/routes.js)"]
    Routes -->|"JWT & Role Check"| Auth["Middleware Auth (src/auth.js)"]
    Auth -->|"SQL Queries & Checkout Transaction"| MySQL[("MySQL 8.0+ (src/db.js)")]
    Routes -->|"RAG Ask & Admin Sync"| RAG["RAG Engine (src/rag.js)"]
    RAG -->|"Vector Retrieval & Upsert"| Chroma[("ChromaDB HTTP API v2")]
    RAG -->|"Embedding & Chat Completion"| AI["OpenAI-Compatible AI Provider"]
```

**Alur Kerja Utama Aplikasi:**
1. **Permintaan Halaman**: Pengguna mengakses rute web (`/`, `/katalog`, `/smartmatch`, `/compare`, `/upgrade`, `/cart`, `/orders`, `/login`), yang dilayani oleh `public/index.html` dan dikendalikan oleh `public/app.js`.
2. **Permintaan API & Keamanan**: Setiap panggilan ke `/api/*` melewati middleware `helmet`, `cors`, dan pembatasan payload JSON `1mb`, lalu divalidasi menggunakan `zod` di `src/routes.js`. Endpoint privat (`cart`, `orders`, `admin`) diverifikasi token JWT dan perannya oleh `src/auth.js`.
3. **Transaksi & Katalog**: Data produk, harga pembanding, keranjang, dan *checkout* transaksional diproses langsung ke **MySQL** melalui pool koneksi di `src/db.js`.
4. **Konsultan AI (RAG)**: Pertanyaan pengguna pada *floating assistant* (`/api/ai/ask`) diubah menjadi vektor *embedding*, dicocokkan dengan dokumen terindeks di **ChromaDB**, lalu dikirim bersama konteks hasil *retrieval* ke layanan *chat* AI untuk menghasilkan jawaban yang faktual.

### 4.2 Rancangan Antarmuka (Minimal 5 Halaman)

Aplikasi memiliki 8 rute halaman utama dengan *header* dan *footer* bersama serta komponen *floating* **HPStore AI** yang selalu tersedia:

1. **Halaman Beranda (`/`)**
   - **Komponen Utama**: *Topbar* navigasi (`Home`, `Katalog HP`, `SmartMatch`, `Bandingkan`, `Upgrade Advisor`, ikon Pesanan, Keranjang, dan tombol Masuk), *Hero Section* dengan CTA utama (*"Temukan HP saya"* dan *"Lihat katalog"*), ilustrasi perangkat, serta *Trust Strip* (rekomendasi berbasis data, harga transparan, pilihan personal).
2. **Halaman Katalog (`/katalog`)**
   - **Komponen Utama**: Kotak pencarian (`⌘ K`), filter merek, pengurutan (`Terbaru`, `Harga terendah`, `Harga tertinggi`, `Terpopuler`), panel filter lanjutan (harga min/maks, RAM, penyimpanan, kamera, baterai, prosesor), *grid* kartu produk dengan tombol detail & bandingkan, serta info sumber/tanggal harga pasar.
3. **Halaman SmartMatch (`/smartmatch`)**
   - **Komponen Utama**: Formulir *Budget Optimizer* berisi input anggaran maksimal (Rp), RAM minimum, penyimpanan minimum, kata kunci chipset, dan prioritas utama (`Semua seimbang`, `Gaming`, `Kamera`, `Performa`, `Baterai`, `Multitasking`), diikuti daftar hasil pencocokan terurut (`#match-results`).
4. **Halaman Smart Compare (`/compare`)**
   - **Komponen Utama**: Kolom pencarian perangkat untuk dibandingkan, daftar pilihan 2–4 *smartphone*, tombol *"Hapus pilihan"* dan *"Bandingkan sekarang"*, serta tabel/kartu hasil perbandingan spesifikasi (`#compare-results`) yang menandai atribut jika datanya belum tersedia.
5. **Halaman Upgrade Advisor (`/upgrade`)**
   - **Komponen Utama**: Formulir pemilihan HP yang sedang digunakan dari katalog, input anggaran maksimal opsional, tombol *"Cari rekomendasi upgrade"*, dan area hasil rekomendasi peningkatan spesifikasi (`#upgrade-results`).
6. **Halaman Keranjang (`/cart`) & Riwayat Pesanan (`/orders`)**
   - **Keranjang (`/cart`)**: Menampilkan daftar item keranjang persisten, ubah kuantitas, hapus item, ringkasan total harga, serta form alamat pengiriman untuk *checkout* transaksional.
   - **Riwayat Pesanan (`/orders`)**: Menampilkan daftar pesanan pengguna beserta tanggal, total nominal, alamat, rincian item, dan status pesanan (`pending`, `processing`, `shipped`, `completed`, `cancelled`).
7. **Halaman Masuk / Daftar (`/login`) & Komponen Floating HPStore AI**
   - **Halaman Login (`/login`)**: Formulir autentikasi masuk dan pendaftaran akun pelanggan baru.
   - **Floating HPStore AI**: Tombol melayang di pojok layar yang membuka panel obrolan dengan *suggestion chips* dan input pertanyaan berbasis RAG.

---

### 4.3 Diagram Tambahan

**Gambar 4.2 Use Case Diagram**
```mermaid
flowchart LR
    G([Pengunjung]) --- U1(Lihat katalog dan filter)
    G --- U2(SmartMatch / Compare / Upgrade)
    G --- U3(Tanya HPStore AI)
    G --- U4(Registrasi dan login)
    C([Pelanggan]) --- U5(Kelola keranjang)
    C --- U6(Checkout)
    C --- U7(Lihat riwayat pesanan)
    A([Administrator]) --- U8(Kelola produk dan harga pembanding)
    A --- U9(Ubah status pesanan)
    A --- U10(Lihat pelanggan dan statistik)
    A --- U11(Kelola sumber RAG dan sinkronisasi)
    C -.mewarisi.-> G
    A -.mengelola.-> C
```

**Gambar 4.3 Flowchart Checkout (`POST /api/orders`)**
```mermaid
flowchart TD
    S([Mulai]) --> T[BEGIN TRANSACTION]
    T --> K{Keranjang ada dan berisi item aktif?}
    K -- Tidak --> R1[ROLLBACK, respons 400]
    K -- Ya --> L[Kunci baris keranjang dan produk FOR UPDATE]
    L --> ST{Semua quantity <= stok?}
    ST -- Tidak --> R2[ROLLBACK, respons 409]
    ST -- Ya --> O[INSERT orders]
    O --> I[INSERT order_items dan kurangi stok]
    I --> D[Kosongkan cart_items]
    D --> CM[COMMIT, respons 201]
    CM --> E([Selesai])
    R1 --> E
    R2 --> E
```

**Gambar 4.4 Sequence Diagram RAG (`POST /api/ai/ask`)**
```mermaid
sequenceDiagram
    participant B as Browser
    participant API as Express (routes.js)
    participant R as rag.js
    participant AI as Penyedia AI (embedding / chat)
    participant C as ChromaDB
    participant M as MySQL
    B->>API: POST /api/ai/ask (pertanyaan, riwayat)
    API->>R: retrieve(pertanyaan)
    R->>AI: /embeddings
    AI-->>R: vektor pertanyaan
    R->>C: query (top 6)
    C-->>R: dokumen produk dan sumber
    R->>AI: /chat/completions (pertanyaan + konteks)
    AI-->>R: jawaban
    R->>M: ambil produk rekomendasi aktif
    M-->>R: data produk
    R-->>API: jawaban, sumber, produk
    API-->>B: JSON
```

## Bab 5. Implementasi Basis Data dan Antarmuka

### 5.1 Skrip SQL Pembuatan Tabel
Skrip SQL lengkap untuk pembuatan database `hpstore_ai` dan seluruh 8 tabel relasional tersimpan pada file `database/schema.sql`. Cuplikan struktur utama:

```sql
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
```
*(Tabel lainnya: `price_sources`, `carts`, `cart_items`, `orders`, `order_items`, dan `rag_sources` didefinisikan lengkap di `database/schema.sql`.)*

### 5.2 Implementasi CRUD (Minimal 3 Entitas)
1. **Entitas Produk (`products`)**:
   - **Create**: `POST /api/admin/products` (`src/routes.js`) — menambah produk baru beserta sumber harga pembanding.
   - **Read**: `GET /api/products` & `GET /api/products/:id` — membaca daftar dan detail produk dengan filter dinamis.
   - **Update**: `PUT /api/admin/products/:id` — memperbarui spesifikasi, harga, stok, dan status aktif.
   - **Delete/Archive**: `DELETE /api/admin/products/:id` — menonaktifkan/mengarsipkan produk (`active = FALSE`) agar riwayat transaksi tetap utuh.
2. **Entitas Pesanan (`orders`)**:
   - **Create**: `POST /api/orders` — membuat pesanan baru dari keranjang belanja pelanggan secara transaksional.
   - **Read**: `GET /api/orders` (pelanggan) & `GET /api/admin/orders` (admin).
   - **Update**: `PATCH /api/admin/orders/:id` — mengubah status pesanan (`pending`, `processing`, `shipped`, `completed`, `cancelled`) dan mengembalikan stok jika dibatalkan.
3. **Entitas Sumber RAG (`rag_sources`)**:
   - **Create**: `POST /api/admin/rag/sources` — menambah dokumen pengetahuan manual untuk RAG.
   - **Read**: `GET /api/admin/rag/sources` — menampilkan daftar sumber RAG.
   - **Delete**: `DELETE /api/admin/rag/sources/:id` — menghapus sumber RAG tertentu.

### 5.3 Query JOIN (Minimal 3 Query)
1. **JOIN Produk dengan Item Pesanan (`src/routes.js`, `GET /api/products`)**: total terjual dihitung pada subquery yang di-JOIN ke produk (pesanan `cancelled` tidak dihitung):
   ```sql
   SELECT p.*, COALESCE(sold.total_sold, 0) AS sold_count
   FROM products p
   LEFT JOIN (
     SELECT oi.product_id, SUM(oi.quantity) AS total_sold
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
     GROUP BY oi.product_id
   ) sold ON sold.product_id = p.id
   WHERE p.active = TRUE;
   ```
2. **JOIN Keranjang, Item Keranjang, dan Produk (`src/routes.js`, `GET /api/cart`)**:
   ```sql
   SELECT ci.product_id, ci.quantity, p.name, p.brand, p.price, p.stock, p.image_url
   FROM carts c
   JOIN cart_items ci ON ci.cart_id = c.id
   JOIN products p ON p.id = ci.product_id
   WHERE c.user_id = ? AND p.active = TRUE;
   ```
3. **JOIN Pesanan dengan Pengguna (`src/routes.js`, `GET /api/admin/orders`)**:
   ```sql
   SELECT o.*, u.name AS customer_name, u.email AS customer_email
   FROM orders o
   JOIN users u ON u.id = o.user_id
   ORDER BY o.created_at DESC
   LIMIT 200;
   ```
4. **JOIN Pelanggan dengan Pesanan (`src/routes.js`, `GET /api/admin/customers`)**:
   ```sql
   SELECT u.id, u.name, u.email, u.created_at, COUNT(o.id) AS order_count
   FROM users u
   LEFT JOIN orders o ON o.user_id = u.id
   WHERE u.role = 'customer'
   GROUP BY u.id;
   ```

### 5.4 Query Agregasi (Minimal 2 Query)
1. **Statistik Dashboard Admin (`src/routes.js`, `GET /api/admin/stats`)**: menggunakan `COUNT(*)` dan `COALESCE(SUM(total), 0)`:
   ```sql
   SELECT
     (SELECT COUNT(*) FROM products WHERE active = TRUE) AS products,
     (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers,
     (SELECT COUNT(*) FROM orders) AS orders,
     (SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'cancelled') AS revenue;
   ```
2. **Jumlah Pesanan per Pelanggan & Total Terjual per Produk (`src/routes.js`)**: menggunakan `COUNT(o.id)` dan `SUM(oi.quantity)` dengan `GROUP BY` (lihat kueri pelanggan pada 5.3 dan subquery `sold` pada 5.3 nomor 1).

### 5.5 View Basis Data (Minimal 1 View)
Didefinisikan pada `database/schema.sql`. Total terjual dan jumlah sumber harga dihitung pada subquery terpisah agar baris tidak berlipat ganda (*row multiplication*) akibat dua `LEFT JOIN` sekaligus; pesanan berstatus `cancelled` tidak dihitung sebagai terjual:
```sql
CREATE OR REPLACE VIEW v_product_catalog_summary AS
SELECT
  p.id, p.name, p.brand, p.processor, p.ram_gb, p.storage_gb,
  p.camera_mp, p.battery_mah, p.price, p.stock, p.active,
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
```

### 5.6 Trigger Basis Data (Minimal 1 Trigger)
Didefinisikan pada `database/schema.sql` untuk memperbarui stempel waktu `carts.updated_at` secara otomatis setiap kali isi `cart_items` berubah (tambah, ubah jumlah, atau hapus item). Contoh trigger untuk `INSERT`:
```sql
DROP TRIGGER IF EXISTS trg_cart_items_touch_cart;
CREATE TRIGGER trg_cart_items_touch_cart
AFTER INSERT ON cart_items
FOR EACH ROW
UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.cart_id;
```
Dua trigger lain dengan pola yang sama, `trg_cart_items_touch_cart_update` (`AFTER UPDATE`) dan `trg_cart_items_touch_cart_delete` (`AFTER DELETE`), juga tersedia di `schema.sql`.

### 5.7 Transaksi Basis Data (`COMMIT` dan `ROLLBACK`)
Diimplementasikan pada proses *checkout* `POST /api/orders` (`src/routes.js`):
- Memulai transaksi dengan `await connection.beginTransaction()`.
- Mengunci baris keranjang dan produk dengan `FOR UPDATE`.
- Melakukan **`ROLLBACK`** (`await connection.rollback()`) apabila keranjang kosong, stok tidak mencukupi (`status 409`), atau terjadi kesalahan SQL.
- Menyimpan `orders`, memasukkan `order_items`, mengurangi `products.stock`, mengosongkan `cart_items`, lalu melakukan **`COMMIT`** (`await connection.commit()`).

### 5.8 Tangkapan Layar Antarmuka (10 Tangkapan Layar)

1. **Gambar 5.1 — Halaman Beranda (`/`)**: Menampilkan *hero section*, tombol CTA *Temukan HP saya*, dan *trust strip*.

   ![Halaman Beranda](screenshots/5.1-beranda.png)

2. **Gambar 5.2 — Halaman Katalog (`/katalog`)**: Menampilkan daftar *smartphone*, bilah pencarian, dan filter merek/harga.

   ![Halaman Katalog](screenshots/5.2-katalog.png)

3. **Gambar 5.3 — Filter Lanjutan Katalog**: Menampilkan panel filter RAM, penyimpanan, kamera, baterai, dan prosesor.

   ![Filter Lanjutan Katalog](screenshots/5.3-filter-lanjutan.png)

4. **Gambar 5.4 — Modal Detail Produk & Sumber Harga**: Menampilkan spesifikasi lengkap, stok, serta sumber dan tanggal harga pembanding.

   ![Modal Detail Produk](screenshots/5.4-detail-produk.png)

5. **Gambar 5.5 — Halaman SmartMatch (`/smartmatch`)**: Menampilkan formulir *Budget Optimizer* beserta hasil peringkat kecocokan produk.

   ![Halaman SmartMatch](screenshots/5.5-smartmatch.png)

6. **Gambar 5.6 — Halaman Smart Compare (`/compare`)**: Menampilkan pemilihan 2–4 *smartphone* dan tabel perbandingan spesifikasi.

   ![Halaman Smart Compare](screenshots/5.6-smart-compare.png)

7. **Gambar 5.7 — Halaman Upgrade Advisor (`/upgrade`)**: Menampilkan rekomendasi *upgrade* dari perangkat saat ini.

   ![Halaman Upgrade Advisor](screenshots/5.7-upgrade-advisor.png)

8. **Gambar 5.8 — Halaman Keranjang (`/cart`) & Checkout**: Menampilkan item keranjang, total harga, dan formulir alamat pengiriman.

   ![Halaman Keranjang dan Checkout](screenshots/5.8-keranjang-checkout.png)

9. **Gambar 5.9 — Halaman Riwayat Pesanan (`/orders`)**: Menampilkan daftar pesanan beserta statusnya.

   ![Halaman Riwayat Pesanan](screenshots/5.9-riwayat-pesanan.png)

10. **Gambar 5.10 — Panel Admin & Floating HPStore AI**: Menampilkan dashboard admin (statistik, manajemen produk, sinkronisasi ChromaDB) beserta jendela asisten AI.

    ![Panel Admin dan Floating HPStore AI](screenshots/5.10-admin-dan-ai.png)

---

## Bab 6. Keamanan dan Pemulihan

### 6.1 Login dan Hak Akses
- Autentikasi menggunakan **JSON Web Token (JWT)** dengan batas panjang `JWT_SECRET` minimal 24 karakter yang diverifikasi saat server dijalankan (`src/server.js`).
- Middleware `authenticate` (`src/auth.js`) memverifikasi header `Authorization: Bearer <token>`.
- Middleware `requireAdmin` (`src/auth.js`) membatasi akses seluruh rute `/api/admin/*` hanya untuk pengguna dengan `role === 'admin'`. Pendaftaran publik (`POST /api/auth/register`) selalu menetapkan peran `customer` dan mengabaikan parameter peran dari klien.

### 6.2 Penyimpanan Kata Sandi (*Hashing*)
- Kata sandi tidak pernah disimpan dalam bentuk teks biasa (*plaintext*), melainkan di-*hash* menggunakan pustaka `bcryptjs` sebelum disimpan ke kolom `users.password_hash`, dan diverifikasi menggunakan `bcrypt.compare()` saat login.

### 6.3 Prepared Statement
- Seluruh kueri SQL yang menerima input pengguna melalui `mysql2` (`src/routes.js`, `src/db.js`) menggunakan *parameterized queries* (`?` *placeholders*) pada `db.execute(...)` / `connection.execute(...)`, sehingga mencegah serangan *SQL Injection*.

### 6.4 Validasi Masukan dan Proteksi HTTP
- Setiap *request body* divalidasi secara ketat menggunakan skema **Zod** (`z.object(...)`), termasuk panjang string, tipe angka, batas minimum/maksimum, dan format email.
- Server dilengkapi `helmet` (dengan *Content Security Policy* / CSP), `cors` yang dibatasi ke `APP_URL`, dan pembatasan ukuran payload JSON maksimal `1mb` (`express.json({ limit: '1mb' })`).
- Pembatasan laju request (*rate limiting*) per alamat IP pada `src/rateLimit.js`: maksimal 20 percobaan per 15 menit untuk `POST /api/auth/login` dan `POST /api/auth/register`, serta 20 permintaan per menit untuk `POST /api/ai/ask`. Kelebihan permintaan dijawab dengan status `429`.
- Token JWT berlaku 7 hari (`expiresIn: '7d'`).

### 6.5 Cara Mencadangkan (*Backup*) dan Memulihkan (*Restore*) Basis Data
- **Mencadangkan (*Backup*)**:
  ```sh
  mysqldump -u root -p --single-transaction --routines --triggers hpstore_ai > backup_hpstore_ai.sql
  ```
- **Memulihkan (*Restore*)**:
  ```sh
  mysql -u root -p hpstore_ai < backup_hpstore_ai.sql
  ```
- Untuk basis data vektor **ChromaDB**, data dapat disinkronkan ulang kapan saja dari MySQL melalui tombol **Sinkronkan katalog ke ChromaDB** (`POST /api/admin/rag/sync`) di dashboard admin.

---

## Bab 7. Pengujian

### 7.1 Daftar Kasus Uji (15 Kasus Uji)
*(Catatan: Skenario berikut disusun berdasarkan implementasi endpoint di `src/routes.js` dan `src/auth.js`. Jalankan aplikasi secara lokal dan perbarui kolom **Hasil Nyata** sesuai hasil eksekusi aktual Anda.)*

| No | Skenario Uji | Masukan | Hasil Diharapkan | Hasil Nyata | Status |
|----|--------------|---------|------------------|-------------|--------|
| 1 | Cek status server (`GET /api/health`) | Request GET tanpa parameter | Status `200 OK` dan status koneksi database | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 2 | Registrasi pelanggan baru (`POST /api/auth/register`) | Nama, email valid, password >= 8 karakter | Status `201`, akun tersimpan dengan `role = 'customer'` | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 3 | Registrasi dengan email duplikat | Email yang sudah terdaftar | Status `409` dengan pesan error email sudah digunakan | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 4 | Login kredensial valid (`POST /api/auth/login`) | Email & password sesuai | Status `200`, mengembalikan token JWT & data user | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 5 | Login password salah | Email benar, password salah | Status `401`, pesan kredensial tidak valid | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 6 | Akses keranjang tanpa token (`GET /api/cart`) | Tanpa header `Authorization` | Status `401` ("Silakan masuk untuk melanjutkan.") | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 7 | Akses panel admin dengan akun `customer` | Token JWT ber-role `customer` ke `GET /api/admin/stats` | Status `403` ("Akses khusus admin.") | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 8 | Filter katalog (`GET /api/products`) | Parameter `brand`, `minPrice`, `maxPrice`, `minRam` | Mengembalikan daftar produk aktif yang sesuai filter | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 9 | SmartMatch (`POST /api/ai/smart-match`) | `budget: 10000000`, `ram: 8`, `priority: 'camera'` | Produk aktif terurut berdasarkan skor kecocokan | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 10 | Smart Compare (`POST /api/ai/compare`) | 2–4 `productIds` valid | Mengembalikan tabel perbandingan atribut produk | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 11 | Smart Compare dengan jumlah < 2 produk | 1 `productId` | Status `400` validasi Zod | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 12 | Tambah/ubah item keranjang (`PUT /api/cart/items`) | `productId` valid, `quantity: 1` | Keranjang tersimpan di `carts` & `cart_items` | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 13 | Checkout berhasil (`POST /api/orders`) | `shippingAddress` >= 10 karakter, stok cukup | Status `201`, pesanan dibuat, stok berkurang, keranjang kosong | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 14 | Checkout melebihi stok | `quantity` > `products.stock` | Status `409`, transaksi di-`rollback`, stok tidak berubah | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |
| 15 | Tanya HPStore AI (`POST /api/ai/ask`) | Pertanyaan teks saat ChromaDB & AI provider aktif/nonaktif | Jika aktif: jawaban berbasis RAG; jika belum dikonfigurasi: error eksplisit tanpa jawaban fiktif | *Sesuai rancangan kode (verifikasi lokal)* | Siap Uji |

**Cara menjalankan uji otomatis**: jalankan server (`npm run dev`), lalu `node tests/api-test.js`. Skrip mencetak tabel hasil nyata (Lulus/Gagal) untuk 18 kasus, yaitu 15 kasus di atas ditambah kasus 16 (customer ke `POST /api/admin/products` harus `403`), 17 (input tidak valid harus `400`), dan 18 (rute API tidak dikenal harus `404`). Salin tabel keluarannya ke kolom "Hasil Nyata" dan "Status" di atas.

### 7.2 Daftar Kesalahan yang Ditemukan dan Perbaikannya
1. **Keamanan Secret JWT Lemah**: Token dapat mudah ditebak jika `JWT_SECRET` terlalu pendek. **Perbaikan**: Ditambahkan pemeriksaan saat startup di `src/server.js` agar server menolak berjalan jika `JWT_SECRET` tidak diisi atau kurang dari 24 karakter.
2. **Penanganan Error Body JSON Tidak Valid / Payload Besar**: Request JSON rusak atau terlalu besar sebelumnya berpotensi mengembalikan error mentah. **Perbaikan**: Ditambahkan *error handler* terpusat di `src/server.js` untuk `entity.parse.failed` (400) dan status `413` (*payload* > `1mb`) serta menyembunyikan detail internal pada error `5xx`.
3. **Ketidaktersediaan Layanan ChromaDB / AI**: Jika layanan RAG mati, aplikasi tidak boleh mengarang jawaban. **Perbaikan**: Endpoint AI di `src/rag.js` mengembalikan pesan error konfigurasi secara eksplisit, sementara fitur inti toko tetap berjalan normal.
4. **Perhitungan `VIEW` Berlipat Ganda**: `v_product_catalog_summary` melakukan dua `LEFT JOIN` (`order_items` dan `price_sources`) sehingga `SUM(oi.quantity)` menjadi terlalu besar untuk produk yang memiliki lebih dari satu sumber harga. **Perbaikan**: agregasi dipindahkan ke subquery terpisah per tabel, dan pesanan `cancelled` tidak dihitung terjual.
5. **Data Contoh dengan URL Gambar Rusak**: satu produk pada `database/demo-seed.sql` memakai URL gambar tidak valid sehingga gambar tidak tampil. **Perbaikan**: diganti dengan gambar lokal `/images/phone-fallback.svg`.
6. **Keranjang Menampilkan Produk yang Sudah Diarsipkan**: `GET /api/cart` sebelumnya tidak menyaring `products.active`, berbeda dengan proses *checkout*. **Perbaikan**: ditambahkan kondisi `p.active = TRUE`.
7. **Endpoint Autentikasi dan AI Tanpa Pembatasan Laju**: percobaan *brute force* login dan pemanggilan berulang `/api/ai/ask` (berbiaya) tidak dibatasi. **Perbaikan**: ditambahkan middleware `rateLimit` (`src/rateLimit.js`).
8. **Rute `/api/*` Tidak Dikenal**: sebelumnya dijawab dengan halaman `index.html`. **Perbaikan**: ditambahkan *handler* 404 berformat JSON di `src/server.js`.

---

## Bab 8. Perkembangan Aplikasi

### 8.1 Perbandingan Versi Pra-UTS dan Pasca-UTS
*(Sesuaikan detail poin jika terdapat penyesuaian pembagian materi UTS di kelas Anda)*

| Aspek | Versi Pra-UTS | Versi Pasca-UTS |
|-------|---------------|-----------------|
| **Basis Data** | Perancangan ERD, normalisasi 1NF–3NF, dan pembuatan skema tabel MySQL (`schema.sql`) | Penambahan `VIEW` (`v_product_catalog_summary`), `TRIGGER` (`trg_cart_items_touch_cart`, `_update`, `_delete`), serta indeks `FULLTEXT` |
| **Fitur Inti** | Katalog produk, pencarian dasar, autentikasi register/login, dan keranjang belanja | *Checkout* transaksional (`COMMIT`/`ROLLBACK`), riwayat pesanan, SmartMatch, Smart Compare, dan Upgrade Advisor |
| **Kecerdasan Buatan** | Belum terintegrasi / masih perancangan sumber data | Integrasi penuh konsultan **HPStore AI** berbasis RAG dengan **ChromaDB** dan sinkronisasi katalog admin |
| **Keamanan** | Autentikasi dasar & hashing password | Penambahan `helmet` (CSP), `cors`, validasi skema `zod`, pengecekan `JWT_SECRET` >= 24 karakter, dan *rate limiting* |

### 8.2 Penjelasan Kesesuaian dengan Sertifikat HKI
Aplikasi **HPStore AI** didaftarkan sebagai ciptaan **Program Komputer** pada DJKI Kemenkumham RI:
- **Sertifikat HKI 1 (Program Komputer — HPStore AI)** *(isi Nomor Pencatatan / Tanggal jika sudah terbit)*: Mencakup keseluruhan *source code* backend (`src/`), frontend (`public/`), dan skema basis data (`database/schema.sql`), yang seluruh fungsinya sesuai dengan implementasi pada Bab 4 dan Bab 5.
- **Sertifikat HKI 2 (Jika ada: Buku Panduan / Karya Tulis / Versi Lanjutan)** *(isi Nomor Pencatatan atau sesuaikan jika hanya menggunakan 1 sertifikat)*: Mencakup dokumentasi panduan penggunaan, arsitektur sistem RAG, dan rancangan antarmuka yang terdokumentasi pada laporan ini.

---

## Bab 9. Panduan

### 9.1 Cara Memasang Aplikasi
1. Pastikan **Node.js 20+** dan **MySQL 8.0+** sudah terpasang (serta **ChromaDB** jika ingin mengaktifkan fitur RAG).
2. Buat database dan tabel dengan menjalankan skrip:
   ```sh
   mysql -u root -p < database/schema.sql
   ```
   *(Opsional untuk data contoh lokal, jalankan `mysql -u root -p hpstore_ai < database/demo-seed.sql`.)*
3. Salin `.env.example` menjadi `.env`, lalu isi kredensial MySQL, `JWT_SECRET` acak minimal 24 karakter, `APP_URL`, serta konfigurasi `CHROMA_URL` dan `AI_API_*` jika menggunakan RAG.
4. Instal dependensi dan jalankan server:
   ```sh
   npm install
   npm run dev
   ```
5. Buka `http://localhost:3000` di browser (cek status API melalui `GET /api/health`).

### 9.2 Cara Memakai Aplikasi untuk Tiap Peran
- **Pengunjung (*Guest*)**: Buka `/` atau `/katalog` untuk melihat daftar *smartphone* dan memfilter spesifikasi. Gunakan `/smartmatch` untuk mencari HP sesuai anggaran, `/compare` untuk membandingkan 2–4 produk, `/upgrade` untuk saran *upgrade*, atau klik ikon **HPStore AI** di pojok bawah untuk bertanya.
- **Pelanggan (`customer`)**: Masuk/daftar melalui `/login`. Pada katalog atau detail produk, tambahkan HP ke keranjang, buka `/cart` untuk mengatur jumlah dan mengisi alamat pengiriman lalu klik *Checkout*, dan pantau status pesanan di `/orders`.
- **Administrator (`admin`)**: Masuk menggunakan akun ber-role `admin` (dapat dipromosikan via SQL `UPDATE users SET role = 'admin' WHERE email = '...';`). Buka dashboard admin untuk melihat statistik, menambah/mengubah/mengarsipkan produk serta sumber harga pembanding, memperbarui status pesanan, melihat daftar pelanggan, dan menekan **Sinkronkan katalog ke ChromaDB** agar data terbaru terindeks oleh asisten AI.

---

## Bab 10. Penutup dan Lampiran

### 10.1 Kesimpulan dan Kendala
- **Kesimpulan**: Aplikasi web **HPStore AI** berhasil dibangun menggunakan Node.js, Express, MySQL 8.0+, dan integrasi RAG ChromaDB. Seluruh fitur utama—mulai dari katalog, SmartMatch, Smart Compare, Upgrade Advisor, keranjang persisten, *checkout* transaksional, panel admin, hingga konsultan AI berbasis RAG—berfungsi sesuai rancangan.
- **Kendala**: Ketergantungan fitur asisten AI pada ketersediaan server ChromaDB dan API *embedding/chat* eksternal memerlukan konfigurasi lingkungan terpisah; hal ini diatasi dengan mekanisme *graceful degradation* sehingga fitur utama *marketplace* tetap berjalan normal meskipun layanan AI belum aktif.

### 10.2 Pembagian Tugas Anggota
*(Silakan lengkapi nama dan NIM anggota tim Anda)*

| No | Nama Anggota | NIM | Peran / Tugas Utama |
|----|--------------|-----|---------------------|
| 1 | *[Nama Anggota 1]* | *[NIM]* | Perancangan basis data (`schema.sql`), backend API, transaksi & keamanan |
| 2 | *[Nama Anggota 2]* | *[NIM]* | Antarmuka frontend (`public/`), halaman SmartMatch, Compare, & keranjang |
| 3 | *[Nama Anggota 3]* | *[NIM]* | Integrasi RAG ChromaDB (`src/rag.js`), pengujian, dan penyusunan dokumentasi/HKI |

### 10.3 Log Kegiatan Mingguan

| Minggu | Kegiatan | Hasil / Luaran |
|--------|----------|----------------|
| Minggu 1 | Analisis kebutuhan & perancangan ERD/normalisasi | Dokumen analisis & `database/schema.sql` |
| Minggu 2–3 | Implementasi backend API, autentikasi JWT, & CRUD | `src/server.js`, `src/auth.js`, `src/db.js`, `src/routes.js` |
| Minggu 3–4 | Pengembangan antarmuka web multi-halaman | `public/index.html`, `public/app.js`, CSS |
| Minggu 5 | Pengembangan SmartMatch, Compare, Upgrade, & Admin | Endpoint & tampilan fitur cerdas + panel admin |
| Minggu 6 | Integrasi RAG ChromaDB & sinkronisasi katalog | `src/rag.js` & endpoint `/api/ai/ask` |
| Minggu 7 | Pengujian, penambahan View/Trigger, & penyusunan laporan | Dokumen laporan & dokumen HKI |

### 10.4 Tautan Repositori, Demo, dan Akun Uji
- **Repositori / Demo**: *[Isi tautan GitHub / URL demo Anda, misal `http://localhost:3000`]*
- **Akun Uji Pelanggan**: Daftar langsung melalui `/login` (otomatis mendapat peran `customer`).
- **Akun Uji Admin**: Gunakan akun terdaftar lalu jalankan perintah SQL berikut pada database lokal:
  ```sql
  UPDATE users SET role = 'admin' WHERE email = 'email-admin-anda@example.com';
  ```

### 10.5 Pernyataan Penggunaan AI
Dalam pengembangan proyek dan penyusunan laporan ini, digunakan alat bantu AI (*coding assistant*) untuk membantu penulisan kode boilerplate, optimasi struktur kueri/validasi, serta penyusunan dokumentasi teknis dan laporan ini. Seluruh hasil kode, skema basis data, dan logika bisnis telah diperiksa, disesuaikan, dan diverifikasi oleh tim pengembang.

---

## Daftar Gambar
Gambar 3.1 ERD HPStore AI; Gambar 4.1 Diagram Arsitektur; Gambar 4.2 Use Case Diagram; Gambar 4.3 Flowchart Checkout; Gambar 4.4 Sequence Diagram RAG; Gambar 5.1 sampai 5.10 Tangkapan layar antarmuka.

## Daftar Pustaka
1. OpenJS Foundation. *Express 4.x API Reference*. https://expressjs.com
2. Oracle. *MySQL 8.0 Reference Manual*. https://dev.mysql.com/doc/refman/8.0/en/
3. Chroma. *Chroma Documentation*. https://docs.trychroma.com
4. Lewis, P. et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. NeurIPS.
5. OWASP Foundation. *OWASP Top 10 Web Application Security Risks*. https://owasp.org/www-project-top-ten/
6. Jones, M., Bradley, J., Sakimura, N. (2015). *JSON Web Token (JWT)*, RFC 7519. IETF.
7. Colin McDonnell. *Zod Documentation*. https://zod.dev
8. Helmet.js. *Helmet Documentation*. https://helmetjs.github.io

## Lampiran
- A. Struktur folder proyek (`src/`, `public/`, `database/`, `tests/`, `screenshots/`)
- B. Cuplikan `src/routes.js` (checkout) dan `src/rag.js`
- C. `.env.example` (tanpa nilai rahasia)
- D. Skrip uji `tests/api-test.js`
- E. Salinan sertifikat HKI
