-- Migrasi untuk database kitten_pet_care yang dibuat dengan schema.sql versi sebelumnya.
-- Jalankan sekali: cmd /c "mysql -u root < database\migrations\001_perbaikan_skema.sql"
USE kitten_pet_care;

-- 1. Peran dokter dipisahkan dari admin_kasir
ALTER TABLE users
  MODIFY COLUMN role ENUM('pelanggan', 'admin_kasir', 'dokter') NOT NULL DEFAULT 'pelanggan';

UPDATE users SET role = 'dokter'
WHERE email = 'dokter@kittenpetcare.id' AND no_sip IS NOT NULL;

-- 2. Antrean: kaitkan walk-in medis ke kucing terdaftar & cegah tiket ganda
ALTER TABLE antrean
  ADD COLUMN id_hewan INT NULL AFTER id_user,
  ADD CONSTRAINT fk_antrean_hewan FOREIGN KEY (id_hewan) REFERENCES hewan(id_hewan)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Bersihkan tiket ganda dari reservasi yang sama (sisakan id_antrean terkecil) sebelum unique key dibuat.
DELETE a1 FROM antrean a1
JOIN antrean a2
  ON a1.id_reservasi = a2.id_reservasi
 AND a1.id_reservasi IS NOT NULL
 AND a1.id_antrean > a2.id_antrean;

ALTER TABLE antrean
  ADD UNIQUE KEY uq_antrean_reservasi (id_reservasi),
  ADD UNIQUE KEY uq_antrean_tanggal_jenis_nomor (tanggal_antrean, jenis_antrean, nomor_antrean);

-- 3. Transaksi: tautan ke reservasi Lunas yang sudah dibayar di muka
ALTER TABLE transaksi
  ADD COLUMN id_reservasi INT NULL AFTER id_pelayanan,
  ADD UNIQUE KEY uq_transaksi_reservasi (id_reservasi),
  ADD CONSTRAINT fk_transaksi_reservasi FOREIGN KEY (id_reservasi) REFERENCES reservasi(id_reservasi)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Konsistensi tipe status pembayaran transaksi
ALTER TABLE transaksi
  MODIFY COLUMN status_pembayaran ENUM('Lunas', 'Belum Lunas', 'Dibatalkan') NOT NULL DEFAULT 'Lunas';

-- 5. Perbarui hash password akun seed agar cocok dengan "password123"
UPDATE users
SET password = '$2a$10$JCsiAJXDlkiJY3cXq1w9CuX2iBic5i9LoCSGRIieRbpWzyQAZUsoS'
WHERE email IN ('dokter@kittenpetcare.id', 'kasir@kittenpetcare.id', 'pelanggan@kittenpetcare.id');
