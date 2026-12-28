USE kitten_pet_care;

ALTER TABLE reservasi
  ADD COLUMN jam_reservasi TIME NULL AFTER tanggal_reservasi,
  ADD INDEX idx_reservasi_tanggal_jam (tanggal_reservasi, jam_reservasi);
