# Catatan Perbaikan

Kode
- database/schema.sql: VIEW v_product_catalog_summary diperbaiki (baris tidak lagi berlipat ganda), trigger UPDATE dan DELETE pada cart_items ditambahkan.
- database/demo-seed.sql: URL gambar rusak diganti gambar lokal.
- src/routes.js: GET /api/cart hanya menampilkan produk aktif; sold_count tidak menghitung pesanan cancelled; upgrade hanya untuk produk aktif; rate limiting pada login, register, dan /api/ai/ask.
- src/rateLimit.js: file baru (tanpa dependensi tambahan).
- src/server.js: rute /api/* yang tidak dikenal menjawab JSON 404.
- LAPORAN_PROYEK.md: disesuaikan dengan kode (password minimal 8 karakter, VIEW, trigger, rate limiting, daftar kesalahan 7.2).

Belum bisa diperbaiki otomatis (perlu tindakan Anda)
- Cabut dan buat ulang AI_API_KEY (file .env pada zip berisi kunci asli). File .env tidak disertakan di folder ini.
- Isi nomor HKI (8.2) dan tautan repositori/demo (10.4).
- Jalankan 15 kasus uji (7.1) dan isi hasil nyata.
- Ambil ulang screenshot 5.7 sampai 5.10 setelah login dengan data contoh.

Tambahan
- tests/api-test.js: skrip uji otomatis 18 kasus (node tests/api-test.js) yang mencetak tabel Lulus/Gagal untuk Bab 7.1.
- Bab 4.3: use case, flowchart checkout, sequence RAG (Mermaid). Daftar Gambar, Daftar Pustaka, dan Lampiran ditambahkan.
