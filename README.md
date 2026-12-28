# Kitten Pet Care - Sistem Informasi Pelayanan Terpadu & Manajemen Antrean

Proyek implementasi website menggunakan arsitektur **Client-Server Separation** berbasis **TypeScript Fullstack** (tanpa PHP/Laravel):
- **Backend:** Node.js + Express.js + TypeScript + Socket.IO (`backend/`)
- **Frontend:** React 19 + TypeScript + Vite (`frontend/`)
- **Database:** MySQL 8.0+ / MariaDB 10.5+ (`database/`)

## Peran Pengguna

| Peran | Akses |
|---|---|
| `Pengunjung` | Melihat katalog layanan & produk dan mendaftar akun |
| `pelanggan` | Data kucing, booking & bayar reservasi, antrean live, riwayat, notifikasi |
| `admin_kasir` | Seluruh fungsi internal, termasuk verifikasi transfer, antrean, kasir POS, master data, laporan, serta meja periksa/e-rekam medis |

`database/seed.sql` hanya mengisi data katalog. Seed tidak membuat akun demo dengan kata sandi bersama. Untuk pengujian lokal, daftarkan akun melalui aplikasi. Jika akun perlu akses staf, administrator database dapat mengubah perannya secara manual setelah memverifikasi pemilik akun. Jangan gunakan akun atau kata sandi contoh pada produksi.

## Cara Menjalankan Proyek

1. **Siapkan environment backend:**
   Salin `backend/.env.example` menjadi `backend/.env`, sesuaikan kredensial MySQL, lalu buat secret JWT acak dengan perintah:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
   Simpan hasilnya sebagai `JWT_SECRET`. Backend menolak secret yang kosong, terlalu pendek, atau nilai contoh.
   Untuk verifikasi email dengan Gmail, atur `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465` (atau `587`), `SMTP_USER` dengan alamat Gmail, `SMTP_PASS` dengan App Password Gmail, dan `SMTP_FROM`. Buat App Password dari akun Google yang mengaktifkan Verifikasi 2 Langkah; jangan gunakan kata sandi Gmail biasa.
   Untuk Google Sign-In, buat OAuth Client ID tipe Web di Google Cloud Console, atur authorized JavaScript origin untuk `http://localhost:5173` dan domain situs produksi, lalu simpan Client ID ke `GOOGLE_CLIENT_ID`. Implementasi memakai Google Identity Services ID credential, jadi Client Secret dan redirect URI tidak diperlukan. Pada produksi, pastikan situs memakai HTTPS.

2. **Import Skema & Data Awal Database:**
   Jalankan MySQL (misal via Laragon), lalu dari root proyek eksekusi:
   ```powershell
   cmd /c "mysql -u root < database\schema.sql"
   cmd /c "mysql -u root < database\seed.sql"
   ```
   > Di PowerShell, operator `<` tidak didukung sehingga perlu dibungkus `cmd /c`.
   > Jika database sudah pernah dibuat dengan versi skema sebelumnya, jalankan juga migrasi:
   > ```powershell
   > cmd /c "mysql -u root < database\migrations\001_perbaikan_skema.sql"
   > cmd /c "mysql -u root < database\migrations\002_gabung_peran_dokter.sql"
   > cmd /c "mysql -u root < database\migrations\003_panggilan_antrean.sql"
   > cmd /c "mysql -u root < database\migrations\004_foto_hewan_dan_kondisi.sql"
   > cmd /c "mysql -u root < database\migrations\005_jadwal_reservasi_per_jam.sql"
   > cmd /c "mysql -u root < database\migrations\006_konfigurasi_pembayaran.sql"
   > cmd /c "mysql -u root < database\migrations\007_foto_produk.sql"
   > cmd /c "mysql -u root < database\migrations\008_perubahan_jadwal_reservasi.sql"
   > cmd /c "mysql -u root < database\migrations\009_nonaktifkan_akun_seed.sql"
   > cmd /c "mysql -u root < database\migrations\010_rate_limit_terpusat.sql"
   > ```
   > Jalankan migrasi yang belum diterapkan sesuai urutan, masing-masing satu kali. Migrasi 009 menonaktifkan akun contoh hanya jika passwordnya masih berupa password default yang diketahui. `seed.sql` mengisi katalog dan aman dijalankan ulang.
   > pastikan AI agent selalu menjalankan migrasi secara mandiri dan lakukan konfirmasi setelah AI agent menjalankan migrasi.

3. **Jalankan Backend API (Port 5000):**
   ```powershell
   cd backend
   npm install
   npm run dev
   ```

4. **Jalankan Frontend Web (Port 5173):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Buka `http://localhost:5173`.
