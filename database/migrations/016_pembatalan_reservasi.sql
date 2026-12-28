-- 016_pembatalan_reservasi.sql
-- Menambahkan status Dibatalkan serta metadata alasan pembatalan pada reservasi dan antrean.

ALTER TABLE reservasi
  MODIFY COLUMN status_pembayaran ENUM(
    'Menunggu Pembayaran',
    'Menunggu Verifikasi',
    'Lunas',
    'Ditolak',
    'Kadaluarsa',
    'Dibatalkan'
  ) NOT NULL DEFAULT 'Menunggu Pembayaran';

DROP PROCEDURE IF EXISTS add_pembatalan_reservasi_cols;
DELIMITER //
CREATE PROCEDURE add_pembatalan_reservasi_cols()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reservasi' AND COLUMN_NAME = 'alasan_pembatalan'
  ) THEN
    ALTER TABLE reservasi ADD COLUMN alasan_pembatalan VARCHAR(255) NULL AFTER status_pembayaran;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reservasi' AND COLUMN_NAME = 'dibatalkan_oleh'
  ) THEN
    ALTER TABLE reservasi ADD COLUMN dibatalkan_oleh ENUM('pelanggan', 'admin', 'sistem') NULL AFTER alasan_pembatalan;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reservasi' AND COLUMN_NAME = 'dibatalkan_pada'
  ) THEN
    ALTER TABLE reservasi ADD COLUMN dibatalkan_pada DATETIME NULL AFTER dibatalkan_oleh;
  END IF;
END //
DELIMITER ;

CALL add_pembatalan_reservasi_cols();
DROP PROCEDURE IF EXISTS add_pembatalan_reservasi_cols;

ALTER TABLE antrean
  MODIFY COLUMN status_antrean ENUM(
    'Menunggu',
    'Dipanggil',
    'Sedang Dilayani',
    'Selesai',
    'Dilewati',
    'Dibatalkan'
  ) NOT NULL DEFAULT 'Menunggu';

