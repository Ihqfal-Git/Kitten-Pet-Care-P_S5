USE kitten_pet_care;

ALTER TABLE hewan
  ADD COLUMN foto_hewan VARCHAR(255) NULL AFTER jenis_hewan;

ALTER TABLE reservasi
  ADD COLUMN foto_kondisi VARCHAR(255) NULL AFTER keluhan_awal;
