USE kitten_pet_care;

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
