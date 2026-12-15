# Kitten Pet Care - Sistem Informasi Pelayanan Terpadu & Manajemen Antrean

Proyek implementasi website menggunakan arsitektur **Client-Server Separation** berbasis **TypeScript Fullstack** (tanpa PHP/Laravel):
- **Backend:** Node.js + Express.js + TypeScript + Socket.IO (`backend/`)
- **Frontend:** React 19 + TypeScript + Vite (`frontend/`)
- **Database:** MySQL 8.0+ / MariaDB 10.5+ dengan 12 tabel ternormalisasi 3NF (`database/`)

## Peran Pengguna

| Peran | Akses |
|---|---|
| `pelanggan` | Data kucing, booking & bayar reservasi, antrean live, riwayat, notifikasi |
| `admin_kasir` | Verifikasi transfer, kelola antrean & walk-in, kasir POS, master data, laporan omset |
| `dokter` | Dasbor staf, meja periksa poli & e-rekam medis (`/admin/dokter`) |

Akun contoh dari `database/seed.sql` (password semua: `password123`):
- Dokter: `dokter@kittenpetcare.id`
- Admin/Kasir: `kasir@kittenpetcare.id`
- Pelanggan: `pelanggan@kittenpetcare.id`

## Cara Menjalankan Proyek

1. **Siapkan environment backend:**
   Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan kredensial MySQL dan isi `JWT_SECRET` dengan string acak yang rahasia. Backend akan menolak berjalan jika `JWT_SECRET` kosong.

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
   > ```
   > `seed.sql` bersifat idempoten (aman dijalankan ulang).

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
