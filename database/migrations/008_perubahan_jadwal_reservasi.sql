USE kitten_pet_care;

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
