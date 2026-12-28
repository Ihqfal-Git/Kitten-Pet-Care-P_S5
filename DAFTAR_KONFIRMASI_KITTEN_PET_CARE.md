# Daftar Data & Konfirmasi — Kitten Pet Care

Dokumen ini berisi seluruh data, konfirmasi harga, kebijakan operasional, akun resmi, dan materi yang perlu diminta ke pihak **Kitten Pet Care** sebelum sistem dipublikasikan (*go-live*) dan dipakai sebagai data final Laporan Akhir.

> **Cara pakai:** Centang `[x]` setiap poin yang sudah diterima/dikonfirmasi. Jangan menyimpan password atau token sensitif di dokumen ini atau di GitHub—masukkan hanya ke file `.env` server atau panel admin.

---

## 1. Identitas & Kontak Resmi Klinik

- [ ] **Nama resmi usaha / klinik** (saat ini di sistem: *Kitten Pet Care*).
- [ ] **Alamat lengkap** untuk halaman Kontak, footer, dan struk kasir (saat ini: *Jl. Dr. Moh. Hatta No. 37, Padang*).
- [ ] **Titik koordinat Google Maps** yang akurat (pin lokasi tepat di depan klinik).
- [ ] **Nomor WhatsApp resmi klinik** (untuk ditampilkan ke pelanggan & link tombol hubungi klinik).
- [ ] **Nomor WhatsApp admin penerima notifikasi otomatis** (bisa 1 atau lebih nomor jika ada admin/kasir/dokter berbeda).
- [ ] **Nomor WhatsApp pengirim notifikasi otomatis (Fonnte)** — apakah akan memakai nomor khusus admin/klinik resmi atau nomor terpisah?
- [ ] **Email resmi klinik** (Gmail/domain resmi) untuk:
  - Pengiriman tautan verifikasi akun pelanggan (`SMTP_USER` + *App Password* 16 karakter — **diisi langsung saat publish, bukan dikirim via chat publik**).
  - *Support email* di Google Auth Platform (login Google).
- [ ] **Akun media sosial resmi** (Instagram, TikTok, Facebook, jika ingin ditampilkan di halaman Kontak/Footer).
- [ ] **Logo resmi resolusi tinggi** (format PNG transparan/SVG) dan **foto asli suasana klinik** (eksterior, ruang tunggu, ruang grooming, ruang periksa dokter) jika ingin mengganti foto ilustrasi.

---

## 2. Akun Staf & Dokter Hewan

Data saat ini masih menggunakan contoh di database lokal. Mohon konfirmasi data asli:

| Peran | Data saat ini di sistem | Konfirmasi data asli |
| --- | --- | --- |
| Dokter Hewan | `drh. Marzha` (`dokter@kittenpetcare.id`), Kode `PEG-001`, No. SIP `SIP.DRH/PDG/2020/001` | Nama lengkap + gelar, email login, No. WA, **No. SIP asli** |
| Admin / Kasir | `Staf Admin & Kasir` (`kasir@kittenpetcare.id`), Kode `PEG-002` *(nonaktif di lokal)* | Perlu akun admin/kasir terpisah atau cukup 1 akun? Nama, email login, No. WA |
| Staf tambahan | — | Ada staf grooming/kasir lain yang perlu akses portal admin? |

- [ ] **Jumlah & nama akun staf** yang akan aktif menggunakan sistem.
- [ ] **No. SIP resmi dokter hewan** (wajib untuk menyimpan E-Rekam Medis di sistem).
- [ ] **Tanda tangan digital / nama penanggung jawab** untuk struk atau laporan jika diperlukan.

---

## 3. Jam Operasional & Kuota Jadwal (Slot Booking)

Data slot yang ada di database saat ini:

| Hari | Jam saat ini | Jumlah slot | Kuota maks. / slot | Sesuai? (Ya / Koreksi) |
| --- | --- | :---: | :---: | --- |
| Senin | 09:00 – 18:00 WIB | 4 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |
| Selasa | 09:00 – 18:00 WIB | 4 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |
| Rabu | 09:00 – 16:00 WIB | 2 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |
| Kamis | 09:00 – 16:00 WIB | 2 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |
| Jumat | 09:00 – 16:00 WIB | 2 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |
| Sabtu | 09:00 – 16:00 WIB | 2 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |
| Minggu | 09:00 – 11:00 WIB | 1 | 5 | ☐ Ya &nbsp; ☐ Koreksi: _____ |

> Catatan: Di banner header publik masih tertulis `09.00 - 20.00 WIB`. Mohon disamakan dengan jam buka asli!

Pertanyaan konfirmasi jadwal:
- [ ] **Jam buka & tutup asli** per hari (termasuk jam istirahat siang / salat Jumat jika ada).
- [ ] **Hari libur rutin** (jika ada hari tutup tetap atau libur nasional).
- [ ] **Kapasitas maksimal pasien per jam** (berapa kucing untuk **Poli Medis Dokter** dan berapa untuk **Grooming**).
- [ ] **Bisa menerima booking hari yang sama** (*same-day*) atau wajib H-1?

---

## 4. Konfirmasi Harga & Daftar Layanan

Mohon periksa harga, estimasi durasi, dan ketersediaan layanan yang saat ini ada di sistem:

### A. Poli Medis Dokter
| Nama Layanan | Tarif saat ini | Estimasi | Harga Asli / Koreksi | Aktif? |
| --- | ---: | ---: | --- | :---: |
| Konsultasi & Pemeriksaan Umum | Rp 50.000 | 30 mnt | Rp __________ | ☐ Ya ☐ Tidak |
| Vaksinasi Kucing (Tricat/Tetracat) | Rp 150.000 | 30 mnt | Rp __________ | ☐ Ya ☐ Tidak |

### B. Salon Grooming
| Nama Layanan | Tarif saat ini | Estimasi | Harga Asli / Koreksi | Aktif? |
| --- | ---: | ---: | --- | :---: |
| Mandi Sehat | Rp 45.000 | 45 mnt | Rp __________ | ☐ Ya ☐ Tidak |
| Mandi Jamur / Kutu | Rp 65.000 | 60 mnt | Rp __________ | ☐ Ya ☐ Tidak |
| Mandi Lengkap (Jamur + Kutu) | Rp 80.000 | 60 mnt | Rp __________ | ☐ Ya ☐ Tidak |

### C. Penitipan Kucing (*Pet Boarding*)
| Nama Layanan | Tarif saat ini | Estimasi | Harga Asli / Koreksi | Aktif? |
| --- | ---: | ---: | --- | :---: |
| Penitipan Harian (Pakan Sendiri) | Rp 40.000 | 24 jam | Rp __________ | ☐ Ya ☐ Tidak |
| Penitipan Harian + Pakan Klinik | Rp 55.000 | 24 jam | Rp __________ | ☐ Ya ☐ Tidak |

Pertanyaan tambahan layanan:
- [ ] **Ada layanan lain yang belum masuk?** (misalnya: steril, operasi minor, USG, tes darah, rawat inap, scaling gigi, cukur/lion cut, dll.) — sebutkan nama, tarif, dan estimasi durasi.
- [ ] **Perbedaan tarif berdasarkan berat/ukuran/ras kucing?** (misal: kitten vs dewasa, bulu pendek vs bulu panjang).
- [ ] **Syarat khusus sebelum layanan** (misal: wajib vaksin/bebas kutu/sehat untuk penitipan atau grooming).

---

## 5. Konfirmasi Produk Toko (*Katalog & Click & Collect*)

Produk contoh yang ada di database saat ini:

| Nama Produk | Kategori | Harga saat ini | Stok | Satuan | Harga / Stok Asli |
| --- | --- | ---: | :---: | --- | --- |
| Royal Canin Kitten 400gr | Makanan Kucing | Rp 75.000 | 16 | pcs | Rp _____ / ___ |
| Whiskas Pouch Tuna 80gr | Makanan Kucing | Rp 9.000 | 50 | sachet | Rp _____ / ___ |
| Vitamin Bulu & Kulit 30ml | Obat & Vitamin | Rp 35.000 | 15 | botol | Rp _____ / ___ |

- [ ] **Daftar lengkap produk yang dijual** (nama produk, merek/ukuran/varian, kategori, harga jual, stok saat ini, satuan).
- [ ] **Foto asli produk** (JPG/PNG/WEBP, maks. 5 MB per foto) agar katalog sesuai barang asli di toko.
- [ ] **Ada produk/obat resep yang tidak boleh dibeli bebas** (hanya muncul di kasir/resep dokter, tidak ditampilkan di katalog publik)?
- [ ] **Metode pembelian produk**: apakah sistem *Ambil di Klinik (Click & Collect)* dengan pilihan **Transfer/QRIS** dan **Bayar di Klinik** sudah sesuai operasional?

---

## 6. Metode Pembayaran Resmi Klinik

Data ini akan dimasukkan langsung oleh admin melalui menu **Profil Klinik**:

- [ ] **Daftar rekening bank resmi** (bisa lebih dari 1 bank):
  - Nama bank (contoh: BRI, Mandiri, BCA, BSI, BNI, dll.)
  - Nomor rekening
  - Nama pemilik rekening
  - Tentukan mana yang menjadi **rekening utama**
- [ ] **Daftar e-wallet resmi** (bisa lebih dari 1 layanan):
  - Nama e-wallet (DANA, OVO, GoPay, ShopeePay, LinkAja, dll.)
  - Nomor akun/HP
  - Nama pemilik akun
  - Tentukan mana yang menjadi **e-wallet utama**
- [ ] **Gambar QRIS resmi klinik** (JPG/PNG/WEBP, maks. 5 MB, jelas & tidak terpotong).
- [ ] **Skema pembayaran booking**: apakah benar wajib **lunas 100% di awal**, atau ada opsi DP?

---

## 7. Kebijakan Booking, Pembatalan, Refund & Perubahan Jadwal

Mohon konfirmasi agar aturan di sistem & pesan WhatsApp otomatis sesuai SOP klinik:

- [ ] **Batas waktu unggah bukti pembayaran** (saat ini di sistem: **30 menit** sebelum booking otomatis kadaluarsa/dibatalkan).
- [ ] **Batas waktu pembatalan oleh pelanggan**: saat ini pelanggan bisa membatalkan sendiri jika status `Menunggu Pembayaran`, `Menunggu Verifikasi`, atau `Ditolak`. Jika sudah `Lunas`, wajib melalui admin. Apakah sudah sesuai?
- [ ] **Kebijakan *refund* / pengembalian dana** untuk booking yang sudah `Lunas` lalu dibatalkan (apakah *full refund*, potongan biaya admin, atau dialihkan menjadi *reschedule*?).
- [ ] **Kebijakan perubahan jadwal (*reschedule*)**: maksimal berapa jam/hari sebelum jadwal kunjungan? Apakah ada batas berapa kali boleh mengajukan?
- [ ] **Toleransi keterlambatan** sebelum nomor antrean dilewati / dipanggil ulang.
- [ ] **Syarat layanan penitipan** (*check-in* & *check-out* jam berapa, barang yang perlu dibawa pemilik).

---

## 8. Kebutuhan Publikasi (*Go-Live* & Domain)

- [ ] **Nama domain website** yang diinginkan (contoh: `kittenpetcare.id` atau lainnya) & siapa yang akan memegang akun domain/hosting.
- [ ] **Email resmi untuk Google OAuth & SMTP** (beserta *App Password* yang diinput langsung ke server production).
- [ ] **Persetujuan penggunaan nomor WhatsApp klinik** untuk Fonnte & nomor admin penerima notifikasi.
- [ ] **Konfirmasi teks notifikasi WhatsApp otomatis** — apakah bahasa dan format pesan (pengingat bayar, verifikasi lunas, pembatalan, ubah jadwal, panggilan antrean, pesanan produk) sudah sesuai gaya komunikasi klinik.
- [ ] **Teks kebijakan privasi & syarat ketentuan** singkat (terutama untuk penyimpanan data pemilik, nomor WA, dan foto kucing saat mendaftar dengan Google/email).
- [ ] **Izin pencantuman data/nama klinik** untuk keperluan dokumentasi dan presentasi Proyek Akhir (sidang).

---

## Catatan Pengisian ke Sistem

Setelah data di atas terkumpul:
1. **Tarif layanan, produk, stok, foto produk, & jadwal** → input via menu **Master** (Portal Admin).
2. **Rekening bank, e-wallet, & QRIS** → input via menu **Profil Klinik** (Portal Admin).
3. **Domain (`PUBLIC_APP_URL`), Email (`SMTP_*`), & WhatsApp (`WA_API_TOKEN`, `WA_ADMIN_NUMBER`)** → input ke `backend/.env` di server production, lalu restart backend.

