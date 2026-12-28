-- Simpan jumlah panggilan dan waktu panggilan terakhir untuk cooldown antrean.
USE kitten_pet_care;

ALTER TABLE antrean
  ADD COLUMN jumlah_panggilan SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER waktu_panggil,
  ADD COLUMN panggilan_terakhir DATETIME NULL AFTER jumlah_panggilan;
