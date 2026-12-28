-- Migration 014: Pesanan Produk Pelanggan (Ambil di Klinik / Click & Collect)
CREATE TABLE IF NOT EXISTS pesanan_produk (
  id_pesanan INT NOT NULL AUTO_INCREMENT,
  kode_pesanan VARCHAR(32) NOT NULL,
  id_user INT NOT NULL,
  metode_pembayaran ENUM('Bayar di Klinik', 'Transfer', 'QRIS') NOT NULL DEFAULT 'Bayar di Klinik',
  status_pesanan ENUM(
    'Menunggu Pembayaran',
    'Menunggu Verifikasi',
    'Diproses',
    'Siap Diambil',
    'Selesai',
    'Ditolak',
    'Dibatalkan'
  ) NOT NULL DEFAULT 'Diproses',
  total_tagihan DECIMAL(12,2) NOT NULL,
  catatan_pelanggan TEXT NULL,
  bukti_transfer VARCHAR(255) NULL,
  bank_pengirim VARCHAR(80) NULL,
  nominal_transfer DECIMAL(12,2) NULL,
  pesan_penolakan TEXT NULL,
  id_user_admin INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_pesanan),
  UNIQUE KEY uq_pesanan_kode (kode_pesanan),
  KEY idx_pesanan_user (id_user),
  KEY idx_pesanan_status (status_pesanan),
  KEY idx_pesanan_created (created_at),
  CONSTRAINT fk_pesanan_user FOREIGN KEY (id_user) REFERENCES users(id_user),
  CONSTRAINT fk_pesanan_admin FOREIGN KEY (id_user_admin) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detail_pesanan_produk (
  id_detail_pesanan INT NOT NULL AUTO_INCREMENT,
  id_pesanan INT NOT NULL,
  id_produk INT NOT NULL,
  nama_produk VARCHAR(100) NOT NULL,
  satuan VARCHAR(20) NOT NULL,
  jumlah INT NOT NULL,
  harga_satuan DECIMAL(12,2) NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (id_detail_pesanan),
  KEY idx_detail_pesanan_parent (id_pesanan),
  KEY idx_detail_pesanan_produk (id_produk),
  CONSTRAINT fk_detail_pesanan_parent FOREIGN KEY (id_pesanan) REFERENCES pesanan_produk(id_pesanan) ON DELETE CASCADE,
  CONSTRAINT fk_detail_pesanan_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

