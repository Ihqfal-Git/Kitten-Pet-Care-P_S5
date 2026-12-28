-- Migrasi 013: Hardening Medium/Low (token_version JWT & RESTRICT FK detail_transaksi) (Idempotent)
USE kitten_pet_care;

DELIMITER $$

DROP PROCEDURE IF EXISTS apply_migration_013$$
CREATE PROCEDURE apply_migration_013()
BEGIN
  -- [arch-infra #6] Kolom versi token untuk revokasi sesi JWT
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'token_version'
  ) THEN
    ALTER TABLE users ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0;
  END IF;

  -- [finance-admin #10] Ubah FK detail_transaksi menjadi ON DELETE RESTRICT jika masih SET NULL
  IF EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'detail_transaksi'
      AND CONSTRAINT_NAME = 'fk_detail_layanan'
      AND DELETE_RULE <> 'RESTRICT'
  ) THEN
    ALTER TABLE detail_transaksi DROP FOREIGN KEY fk_detail_layanan;
    ALTER TABLE detail_transaksi
      ADD CONSTRAINT fk_detail_layanan FOREIGN KEY (id_layanan) REFERENCES layanan(id_layanan)
        ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'detail_transaksi'
      AND CONSTRAINT_NAME = 'fk_detail_produk'
      AND DELETE_RULE <> 'RESTRICT'
  ) THEN
    ALTER TABLE detail_transaksi DROP FOREIGN KEY fk_detail_produk;
    ALTER TABLE detail_transaksi
      ADD CONSTRAINT fk_detail_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
        ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END$$

DELIMITER ;

CALL apply_migration_013();
DROP PROCEDURE IF EXISTS apply_migration_013;
