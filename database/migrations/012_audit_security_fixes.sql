-- Migrasi 012: Perbaikan Keamanan, Integritas Transaksi, & Indeks Audit Backend (Idempotent)
USE kitten_pet_care;

-- [HIGH-01] Tambah nilai 'Reservasi' pada ENUM notifikasi.tipe
ALTER TABLE notifikasi
  MODIFY COLUMN tipe ENUM('Info', 'Pengingat', 'Antrean', 'Pembayaran', 'Reservasi') NOT NULL DEFAULT 'Info';

-- [HIGH-02] Tabel counter atomik untuk penomoran antrean bebas race condition
CREATE TABLE IF NOT EXISTS antrean_counter (
  tanggal_antrean DATE NOT NULL,
  jenis_antrean ENUM('medis', 'grooming') NOT NULL,
  nomor_terakhir INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (tanggal_antrean, jenis_antrean)
) ENGINE=InnoDB;

DELIMITER $$

DROP PROCEDURE IF EXISTS apply_migration_012$$
CREATE PROCEDURE apply_migration_012()
BEGIN
  -- [CRIT-04] uq_transaksi_pelayanan
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transaksi' AND INDEX_NAME = 'uq_transaksi_pelayanan'
  ) THEN
    ALTER TABLE transaksi ADD UNIQUE KEY uq_transaksi_pelayanan (id_pelayanan);
  END IF;

  -- [HIGH-03] idx_reservasi_status_created
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reservasi' AND INDEX_NAME = 'idx_reservasi_status_created'
  ) THEN
    ALTER TABLE reservasi ADD INDEX idx_reservasi_status_created (status_pembayaran, created_at);
  END IF;

  -- [HIGH-03] chk_produk_stok_nonneg
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'produk' AND CONSTRAINT_NAME = 'chk_produk_stok_nonneg'
  ) THEN
    ALTER TABLE produk ADD CONSTRAINT chk_produk_stok_nonneg CHECK (stok >= 0);
  END IF;

  -- [auth-customer #10] idx_notifikasi_user_id & idx_notifikasi_user_baca
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifikasi' AND INDEX_NAME = 'idx_notifikasi_user_id'
  ) THEN
    ALTER TABLE notifikasi ADD INDEX idx_notifikasi_user_id (id_user, id_notifikasi);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifikasi' AND INDEX_NAME = 'idx_notifikasi_user_baca'
  ) THEN
    ALTER TABLE notifikasi ADD INDEX idx_notifikasi_user_baca (id_user, status_baca);
  END IF;
END$$

DELIMITER ;

CALL apply_migration_012();
DROP PROCEDURE IF EXISTS apply_migration_012;
