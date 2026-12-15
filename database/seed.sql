-- Data Awal (Seed) Kitten Pet Care — idempoten (aman dijalankan berulang)
USE kitten_pet_care;

-- Password default contoh: "password123" (hash bcrypt)
INSERT INTO users (nama_lengkap, email, password, no_telepon, alamat, role, no_member, kode_pegawai, no_sip)
VALUES
  ('drh. Marzha', 'dokter@kittenpetcare.id', '$2a$10$JCsiAJXDlkiJY3cXq1w9CuX2iBic5i9LoCSGRIieRbpWzyQAZUsoS', '085256928709', 'Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Kuranji, Padang', 'dokter', NULL, 'PEG-001', 'SIP.DRH/PDG/2020/001'),
  ('Staf Admin & Kasir', 'kasir@kittenpetcare.id', '$2a$10$JCsiAJXDlkiJY3cXq1w9CuX2iBic5i9LoCSGRIieRbpWzyQAZUsoS', '085142251021', 'Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Kuranji, Padang', 'admin_kasir', NULL, 'PEG-002', NULL),
  ('Pelanggan Contoh', 'pelanggan@kittenpetcare.id', '$2a$10$JCsiAJXDlkiJY3cXq1w9CuX2iBic5i9LoCSGRIieRbpWzyQAZUsoS', '081234567890', 'Kota Padang', 'pelanggan', 'MBR-2026-001', NULL, NULL)
ON DUPLICATE KEY UPDATE
  password = VALUES(password),
  role = VALUES(role),
  kode_pegawai = VALUES(kode_pegawai),
  no_sip = VALUES(no_sip);

INSERT INTO kategori (nama_kategori, tipe, deskripsi)
SELECT s.nama_kategori, s.tipe, s.deskripsi
FROM (
  SELECT 'Poli Medis Dokter' AS nama_kategori, 'layanan' AS tipe, 'Pemeriksaan klinis, vaksinasi, dan tindakan medis oleh drh. Marzha' AS deskripsi
  UNION ALL SELECT 'Salon Grooming', 'layanan', 'Perawatan kebersihan tubuh dan bulu kucing'
  UNION ALL SELECT 'Penitipan Kucing (Pet Boarding)', 'layanan', 'Layanan titip inap harian dengan kandang bersih dan pengawasan medis drh. Marzha'
  UNION ALL SELECT 'Makanan Kucing', 'produk', 'Pakan kering dan basah berbagai varian usia'
  UNION ALL SELECT 'Obat & Vitamin', 'produk', 'Suplemen, obat cacing, tetes kutu, dan vitamin kucing'
) AS s
WHERE NOT EXISTS (
  SELECT 1 FROM kategori k WHERE k.nama_kategori = s.nama_kategori AND k.tipe = s.tipe
);

INSERT INTO layanan (id_kategori, nama_layanan, tarif, estimasi_durasi, deskripsi)
SELECT k.id_kategori, s.nama_layanan, s.tarif, s.estimasi_durasi, s.deskripsi
FROM (
  SELECT 'Poli Medis Dokter' AS nama_kategori, 'Konsultasi & Pemeriksaan Umum' AS nama_layanan, 50000.00 AS tarif, 30 AS estimasi_durasi, 'Pemeriksaan fisik menyeluruh oleh drh. Marzha' AS deskripsi
  UNION ALL SELECT 'Poli Medis Dokter', 'Vaksinasi Kucing (Tricat/Tetracat)', 150000.00, 30, 'Vaksinasi rutin termasuk buku vaksin'
  UNION ALL SELECT 'Salon Grooming', 'Mandi Sehat', 45000.00, 45, 'Mandi rutin pembersihan bulu, potong kuku, bersihkan telinga'
  UNION ALL SELECT 'Salon Grooming', 'Mandi Jamur / Kutu', 65000.00, 60, 'Mandi terapi menggunakan sampo medicated anti jamur/kutu'
  UNION ALL SELECT 'Salon Grooming', 'Mandi Lengkap (Jamur + Kutu)', 80000.00, 60, 'Perawatan komplit jamur, kutu, dan grooming standar'
  UNION ALL SELECT 'Penitipan Kucing (Pet Boarding)', 'Penitipan Harian (Pakan Sendiri)', 40000.00, 1440, 'Titip inap per hari dengan kandang bersih, air minum, dan pantauan kondisi harian'
  UNION ALL SELECT 'Penitipan Kucing (Pet Boarding)', 'Penitipan Harian + Pakan Klinik', 55000.00, 1440, 'Titip inap per hari lengkap dengan pakan teratur dan pengawasan drh. Marzha'
) AS s
JOIN kategori k ON k.nama_kategori = s.nama_kategori AND k.tipe = 'layanan'
WHERE NOT EXISTS (
  SELECT 1 FROM layanan l WHERE l.nama_layanan = s.nama_layanan
);

INSERT INTO produk (id_kategori, nama_produk, harga_jual, stok, satuan, deskripsi)
SELECT k.id_kategori, s.nama_produk, s.harga_jual, s.stok, s.satuan, s.deskripsi
FROM (
  SELECT 'Makanan Kucing' AS nama_kategori, 'Royal Canin Kitten 400gr' AS nama_produk, 75000.00 AS harga_jual, 20 AS stok, 'pcs' AS satuan, 'Pakan kering khusus anak kucing usia 4-12 bulan' AS deskripsi
  UNION ALL SELECT 'Makanan Kucing', 'Whiskas Pouch Tuna 80gr', 9000.00, 50, 'sachet', 'Makanan basah rasa tuna'
  UNION ALL SELECT 'Obat & Vitamin', 'Vitamin Bulu & Kulit 30ml', 35000.00, 15, 'botol', 'Suplemen harian untuk kesehatan bulu kucing'
) AS s
JOIN kategori k ON k.nama_kategori = s.nama_kategori AND k.tipe = 'produk'
WHERE NOT EXISTS (
  SELECT 1 FROM produk p WHERE p.nama_produk = s.nama_produk
);

INSERT INTO jadwal_slot (hari, jam_mulai, jam_selesai, kuota_maksimal)
SELECT s.hari, s.jam_mulai, s.jam_selesai, 5
FROM (
  SELECT 'Senin' AS hari, '09:00:00' AS jam_mulai, '11:00:00' AS jam_selesai
  UNION ALL SELECT 'Senin', '11:00:00', '13:00:00'
  UNION ALL SELECT 'Senin', '14:00:00', '16:00:00'
  UNION ALL SELECT 'Senin', '16:00:00', '18:00:00'
  UNION ALL SELECT 'Selasa', '09:00:00', '11:00:00'
  UNION ALL SELECT 'Selasa', '11:00:00', '13:00:00'
  UNION ALL SELECT 'Selasa', '14:00:00', '16:00:00'
  UNION ALL SELECT 'Selasa', '16:00:00', '18:00:00'
  UNION ALL SELECT 'Rabu', '09:00:00', '11:00:00'
  UNION ALL SELECT 'Rabu', '14:00:00', '16:00:00'
  UNION ALL SELECT 'Kamis', '09:00:00', '11:00:00'
  UNION ALL SELECT 'Kamis', '14:00:00', '16:00:00'
  UNION ALL SELECT 'Jumat', '09:00:00', '11:00:00'
  UNION ALL SELECT 'Jumat', '14:00:00', '16:00:00'
  UNION ALL SELECT 'Sabtu', '09:00:00', '11:00:00'
  UNION ALL SELECT 'Sabtu', '14:00:00', '16:00:00'
  UNION ALL SELECT 'Minggu', '09:00:00', '11:00:00'
) AS s
WHERE NOT EXISTS (
  SELECT 1 FROM jadwal_slot js
  WHERE js.hari = s.hari AND js.jam_mulai = s.jam_mulai AND js.jam_selesai = s.jam_selesai
);
