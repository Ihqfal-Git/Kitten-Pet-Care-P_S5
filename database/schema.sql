-- Skema Basis Data Relasional Fisik
-- Sistem Informasi Pelayanan Terpadu dan Manajemen Antrean - Kitten Pet Care
-- Engine: MySQL 8.0+ / MariaDB 10.5+ (InnoDB)

CREATE DATABASE IF NOT EXISTS kitten_pet_care
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kitten_pet_care;

-- 1. Tabel users (Single User Identity: 'pelanggan' & 'admin_kasir')
CREATE TABLE IF NOT EXISTS users (
  id_user INT AUTO_INCREMENT PRIMARY KEY,
  nama_lengkap VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  no_telepon VARCHAR(20) NOT NULL UNIQUE,
  alamat TEXT NULL,
  role ENUM('pelanggan', 'admin_kasir') NOT NULL DEFAULT 'pelanggan',
  no_member VARCHAR(30) NULL,
  total_kunjungan INT NOT NULL DEFAULT 0,
  kode_pegawai VARCHAR(30) NULL,
  no_sip VARCHAR(50) NULL,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT TRUE,
  token_version INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_telepon (no_telepon),
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id_token BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_user INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email_verification_expiry (expires_at),
  CONSTRAINT fk_email_verification_user FOREIGN KEY (id_user) REFERENCES users(id_user)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_rate_limit_buckets (
  bucket_key CHAR(64) NOT NULL PRIMARY KEY,
  request_count INT UNSIGNED NOT NULL,
  reset_at_ms BIGINT UNSIGNED NOT NULL,
  INDEX idx_auth_rate_limit_reset (reset_at_ms)
) ENGINE=InnoDB;

-- 2. Tabel hewan (Pasien Kucing)
CREATE TABLE IF NOT EXISTS hewan (
  id_hewan INT AUTO_INCREMENT PRIMARY KEY,
  id_user INT NOT NULL,
  nama_hewan VARCHAR(50) NOT NULL,
  jenis_hewan VARCHAR(30) NOT NULL DEFAULT 'Kucing',
  foto_hewan VARCHAR(255) NULL,
  ras VARCHAR(50) NULL,
  jenis_kelamin ENUM('Jantan', 'Betina') NOT NULL,
  tanggal_lahir DATE NULL,
  berat_badan DECIMAL(5,2) NULL,
  catatan_khusus TEXT NULL,
  CONSTRAINT fk_hewan_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. Tabel notifikasi
CREATE TABLE IF NOT EXISTS notifikasi (
  id_notifikasi INT AUTO_INCREMENT PRIMARY KEY,
  id_user INT NOT NULL,
  judul VARCHAR(100) NOT NULL,
  pesan TEXT NOT NULL,
  tipe ENUM('Info', 'Pengingat', 'Antrean', 'Pembayaran', 'Reservasi') NOT NULL DEFAULT 'Info',
  status_baca BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notifikasi_user_id (id_user, id_notifikasi),
  INDEX idx_notifikasi_user_baca (id_user, status_baca),
  CONSTRAINT fk_notifikasi_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. Tabel kategori
CREATE TABLE IF NOT EXISTS kategori (
  id_kategori INT AUTO_INCREMENT PRIMARY KEY,
  nama_kategori VARCHAR(50) NOT NULL,
  tipe ENUM('layanan', 'produk') NOT NULL,
  deskripsi TEXT NULL
) ENGINE=InnoDB;

-- 5. Tabel layanan
CREATE TABLE IF NOT EXISTS layanan (
  id_layanan INT AUTO_INCREMENT PRIMARY KEY,
  id_kategori INT NOT NULL,
  nama_layanan VARCHAR(100) NOT NULL,
  tarif DECIMAL(12,2) NOT NULL,
  estimasi_durasi INT NOT NULL DEFAULT 30,
  deskripsi TEXT NULL,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_layanan_kategori FOREIGN KEY (id_kategori) REFERENCES kategori(id_kategori) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Tabel produk
CREATE TABLE IF NOT EXISTS produk (
  id_produk INT AUTO_INCREMENT PRIMARY KEY,
  id_kategori INT NOT NULL,
  nama_produk VARCHAR(100) NOT NULL,
  harga_jual DECIMAL(12,2) NOT NULL,
  stok INT NOT NULL DEFAULT 0,
  satuan VARCHAR(20) NOT NULL DEFAULT 'pcs',
  deskripsi TEXT NULL,
  foto_produk VARCHAR(255) NULL,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_produk_kategori FOREIGN KEY (id_kategori) REFERENCES kategori(id_kategori) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 7. Tabel jadwal_slot
CREATE TABLE IF NOT EXISTS jadwal_slot (
  id_slot INT AUTO_INCREMENT PRIMARY KEY,
  hari VARCHAR(20) NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  kuota_maksimal INT NOT NULL DEFAULT 5
) ENGINE=InnoDB;

-- 8. Tabel reservasi (Integrated Reservation Payment - Lunas 100%)
CREATE TABLE IF NOT EXISTS reservasi (
  id_reservasi INT AUTO_INCREMENT PRIMARY KEY,
  kode_booking VARCHAR(30) NOT NULL UNIQUE,
  id_user INT NOT NULL,
  id_hewan INT NOT NULL,
  id_slot INT NOT NULL,
  id_layanan INT NOT NULL,
  tanggal_reservasi DATE NOT NULL,
  jam_reservasi TIME NULL,
  keluhan_awal TEXT NULL,
  foto_kondisi VARCHAR(255) NULL,
  total_biaya DECIMAL(12,2) NOT NULL,
  bukti_transfer VARCHAR(255) NULL,
  bank_pengirim VARCHAR(50) NULL,
  nominal_transfer DECIMAL(12,2) NULL,
  waktu_bayar DATETIME NULL,
  status_pembayaran ENUM('Menunggu Pembayaran', 'Menunggu Verifikasi', 'Lunas', 'Ditolak', 'Kadaluarsa') NOT NULL DEFAULT 'Menunggu Pembayaran',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reservasi_tanggal (tanggal_reservasi),
  INDEX idx_reservasi_tanggal_jam (tanggal_reservasi, jam_reservasi),
  CONSTRAINT fk_reservasi_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservasi_hewan FOREIGN KEY (id_hewan) REFERENCES hewan(id_hewan) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservasi_slot FOREIGN KEY (id_slot) REFERENCES jadwal_slot(id_slot) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservasi_layanan FOREIGN KEY (id_layanan) REFERENCES layanan(id_layanan) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 8a. Riwayat permintaan perubahan jadwal reservasi
CREATE TABLE IF NOT EXISTS perubahan_jadwal_reservasi (
  id_perubahan_jadwal INT AUTO_INCREMENT PRIMARY KEY,
  id_reservasi INT NOT NULL,
  id_user INT NOT NULL,
  id_slot_awal INT NOT NULL,
  tanggal_awal DATE NOT NULL,
  jam_awal TIME NOT NULL,
  id_slot_baru INT NOT NULL,
  tanggal_baru DATE NOT NULL,
  jam_baru TIME NOT NULL,
  status ENUM('Menunggu Verifikasi', 'Disetujui', 'Ditolak') NOT NULL DEFAULT 'Menunggu Verifikasi',
  alasan_penolakan TEXT NULL,
  id_admin INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME NULL,
  INDEX idx_perubahan_jadwal_status (status, created_at),
  INDEX idx_perubahan_jadwal_reservasi (id_reservasi, id_perubahan_jadwal),
  CONSTRAINT fk_perubahan_jadwal_reservasi FOREIGN KEY (id_reservasi) REFERENCES reservasi(id_reservasi) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_perubahan_jadwal_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_perubahan_jadwal_admin FOREIGN KEY (id_admin) REFERENCES users(id_user) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_perubahan_jadwal_slot_awal FOREIGN KEY (id_slot_awal) REFERENCES jadwal_slot(id_slot) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_perubahan_jadwal_slot_baru FOREIGN KEY (id_slot_baru) REFERENCES jadwal_slot(id_slot) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 9. Tabel antrean (Dual Queue: 'medis' DR-xx & 'grooming' GR-xx, mendukung Walk-In)
CREATE TABLE IF NOT EXISTS antrean (
  id_antrean INT AUTO_INCREMENT PRIMARY KEY,
  id_reservasi INT NULL,
  id_user INT NULL,
  id_hewan INT NULL,
  nomor_antrean VARCHAR(10) NOT NULL,
  jenis_antrean ENUM('medis', 'grooming') NOT NULL,
  tanggal_antrean DATE NOT NULL,
  waktu_panggil TIME NULL,
  jumlah_panggilan SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  panggilan_terakhir DATETIME NULL,
  status_antrean ENUM('Menunggu', 'Dipanggil', 'Sedang Dilayani', 'Selesai', 'Dilewati') NOT NULL DEFAULT 'Menunggu',
  INDEX idx_antrean_tanggal_nomor (tanggal_antrean, nomor_antrean),
  UNIQUE KEY uq_antrean_reservasi (id_reservasi),
  UNIQUE KEY uq_antrean_tanggal_jenis_nomor (tanggal_antrean, jenis_antrean, nomor_antrean),
  CONSTRAINT fk_antrean_reservasi FOREIGN KEY (id_reservasi) REFERENCES reservasi(id_reservasi) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_antrean_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_antrean_hewan FOREIGN KEY (id_hewan) REFERENCES hewan(id_hewan) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 10. Tabel pelayanan (E-Rekam Medis drh. Marzha)
CREATE TABLE IF NOT EXISTS pelayanan (
  id_pelayanan INT AUTO_INCREMENT PRIMARY KEY,
  id_antrean INT NOT NULL UNIQUE,
  id_hewan INT NOT NULL,
  id_user_dokter INT NOT NULL,
  tanggal_pelayanan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  keluhan_pasien TEXT NOT NULL,
  diagnosa TEXT NOT NULL,
  tindakan_medis TEXT NOT NULL,
  resep_obat TEXT NULL,
  catatan_dokter TEXT NULL,
  CONSTRAINT fk_pelayanan_antrean FOREIGN KEY (id_antrean) REFERENCES antrean(id_antrean) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pelayanan_hewan FOREIGN KEY (id_hewan) REFERENCES hewan(id_hewan) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pelayanan_dokter FOREIGN KEY (id_user_dokter) REFERENCES users(id_user) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 11. Tabel transaksi (Kasir POS Meja Depan - mendukung Pembeli Ritel Non-Member)
CREATE TABLE IF NOT EXISTS transaksi (
  id_transaksi INT AUTO_INCREMENT PRIMARY KEY,
  kode_transaksi VARCHAR(30) NOT NULL UNIQUE,
  id_user_pelanggan INT NULL,
  id_user_kasir INT NOT NULL,
  id_pelayanan INT NULL,
  id_reservasi INT NULL,
  tanggal_transaksi DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_tagihan DECIMAL(12,2) NOT NULL,
  uang_dibayar DECIMAL(12,2) NOT NULL,
  kembalian DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  metode_pembayaran ENUM('Tunai', 'Transfer', 'QRIS', 'Debit') NOT NULL DEFAULT 'Tunai',
  status_pembayaran ENUM('Lunas', 'Belum Lunas', 'Dibatalkan') NOT NULL DEFAULT 'Lunas',
  INDEX idx_transaksi_tanggal (tanggal_transaksi),
  UNIQUE KEY uq_transaksi_reservasi (id_reservasi),
  UNIQUE KEY uq_transaksi_pelayanan (id_pelayanan),
  CONSTRAINT fk_transaksi_pelanggan FOREIGN KEY (id_user_pelanggan) REFERENCES users(id_user) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_transaksi_kasir FOREIGN KEY (id_user_kasir) REFERENCES users(id_user) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_transaksi_pelayanan FOREIGN KEY (id_pelayanan) REFERENCES pelayanan(id_pelayanan) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_transaksi_reservasi FOREIGN KEY (id_reservasi) REFERENCES reservasi(id_reservasi) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 12. Tabel detail_transaksi
CREATE TABLE IF NOT EXISTS detail_transaksi (
  id_detail INT AUTO_INCREMENT PRIMARY KEY,
  id_transaksi INT NOT NULL,
  id_layanan INT NULL,
  id_produk INT NULL,
  jumlah INT NOT NULL DEFAULT 1,
  harga_satuan DECIMAL(12,2) NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_detail_transaksi FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_detail_layanan FOREIGN KEY (id_layanan) REFERENCES layanan(id_layanan) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_detail_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 13. Tabel pengaturan pembayaran klinik
CREATE TABLE IF NOT EXISTS konfigurasi_pembayaran (
  id_pengaturan TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  nama_bank VARCHAR(80) NOT NULL,
  nomor_rekening VARCHAR(80) NOT NULL,
  atas_nama VARCHAR(100) NOT NULL,
  nama_ewallet VARCHAR(40) NOT NULL,
  nomor_ewallet VARCHAR(80) NOT NULL,
  atas_nama_ewallet VARCHAR(100) NOT NULL,
  qris_image_url VARCHAR(255) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

