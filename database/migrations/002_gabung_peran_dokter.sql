-- Gabungkan akun dokter ke peran internal admin_kasir (tiga aktor sistem:
-- Pengunjung, Pelanggan, dan Admin / Kasir).
USE kitten_pet_care;

ALTER TABLE users
  MODIFY COLUMN role ENUM('pelanggan', 'admin_kasir', 'dokter') NOT NULL DEFAULT 'pelanggan';

UPDATE users
SET role = 'admin_kasir'
WHERE role = 'dokter';

ALTER TABLE users
  MODIFY COLUMN role ENUM('pelanggan', 'admin_kasir') NOT NULL DEFAULT 'pelanggan';
