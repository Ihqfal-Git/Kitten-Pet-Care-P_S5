import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { hapusFotoTersimpan, hapusFotoUnggahan, privateImagePath } from '../middlewares/imageUpload';
import { tanggalHariIniWib, validasiFormatTanggal } from '../utils/tanggal';

function parseBooleanInput(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  if (value === true || value === 'true' || value === 1 || value === '1') return 1;
  if (value === false || value === 'false' || value === 0 || value === '0') return 0;
  return null;
}

function tambahSatuHari(tanggal: string): string {
  const [y, m, d] = tanggal.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

// SD-12: Pemeliharaan Master Data Layanan & Produk
export async function getKatalogAdmin(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const [kategori] = await pool.query<RowDataPacket[]>('SELECT * FROM kategori ORDER BY tipe, nama_kategori');
    const [layanan] = await pool.query<RowDataPacket[]>(
      `SELECT l.*, k.nama_kategori
       FROM layanan l
       JOIN kategori k ON l.id_kategori = k.id_kategori
       ORDER BY l.id_kategori, l.nama_layanan`
    );
    const [produk] = await pool.query<RowDataPacket[]>(
      `SELECT p.*, k.nama_kategori
       FROM produk p
       JOIN kategori k ON p.id_kategori = k.id_kategori
       ORDER BY p.id_kategori, p.nama_produk`
    );
    res.json({ kategori, layanan, produk });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat katalog admin.' });
  }
}

export async function createLayanan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id_kategori, nama_layanan, tarif, estimasi_durasi, deskripsi } = req.body;
  const tarifAngka = Number(tarif);
  if (!id_kategori || !nama_layanan || !Number.isFinite(tarifAngka) || tarifAngka < 0) {
    res.status(400).json({ message: 'Kategori, nama layanan, dan tarif (angka >= 0) wajib diisi.' });
    return;
  }
  const durasi = Number(estimasi_durasi || 30);
  if (!Number.isInteger(durasi) || durasi <= 0) {
    res.status(400).json({ message: 'Estimasi durasi harus bilangan bulat positif (menit).' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO layanan (id_kategori, nama_layanan, tarif, estimasi_durasi, deskripsi) VALUES (?, ?, ?, ?, ?)',
      [id_kategori, nama_layanan, tarifAngka, durasi, deskripsi || null]
    );
    res.status(201).json({ message: 'Layanan ditambahkan.', id_layanan: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menambah layanan.' });
  }
}

export async function updateLayanan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idLayanan = Number(req.params.id);
  const { id_kategori, nama_layanan, tarif, estimasi_durasi, deskripsi, status_aktif } = req.body;

  const tarifAngka = tarif !== undefined && tarif !== null && tarif !== '' ? Number(tarif) : null;
  if (tarifAngka !== null && (!Number.isFinite(tarifAngka) || tarifAngka < 0)) {
    res.status(400).json({ message: 'Tarif harus berupa angka >= 0.' });
    return;
  }
  const durasi = estimasi_durasi !== undefined && estimasi_durasi !== null && estimasi_durasi !== '' ? Number(estimasi_durasi) : null;
  if (durasi !== null && (!Number.isInteger(durasi) || durasi <= 0)) {
    res.status(400).json({ message: 'Estimasi durasi harus bilangan bulat positif (menit).' });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE layanan
       SET id_kategori = COALESCE(?, id_kategori),
           nama_layanan = COALESCE(?, nama_layanan),
           tarif = COALESCE(?, tarif),
           estimasi_durasi = COALESCE(?, estimasi_durasi),
           deskripsi = COALESCE(?, deskripsi),
           status_aktif = COALESCE(?, status_aktif)
       WHERE id_layanan = ?`,
      [
        id_kategori || null,
        nama_layanan || null,
        tarifAngka,
        durasi,
        deskripsi ?? null,
        parseBooleanInput(status_aktif),
        idLayanan,
      ]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ message: 'Layanan tidak ditemukan.' });
      return;
    }
    res.json({ message: 'Data layanan diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui layanan.' });
  }
}

export async function createProduk(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id_kategori, nama_produk, harga_jual, stok, satuan, deskripsi } = req.body;
  const hargaAngka = Number(harga_jual);
  const stokAngka = Number(stok || 0);
  if (!req.file) {
    res.status(400).json({ message: 'Foto produk wajib diunggah.' });
    return;
  }
  if (!id_kategori || !nama_produk || !Number.isFinite(hargaAngka) || hargaAngka < 0) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Kategori, nama produk, dan harga jual (angka >= 0) wajib diisi.' });
    return;
  }
  if (!Number.isInteger(stokAngka) || stokAngka < 0) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Stok harus bilangan bulat >= 0.' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO produk (id_kategori, nama_produk, harga_jual, stok, satuan, deskripsi, foto_produk)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id_kategori, nama_produk, hargaAngka, stokAngka, satuan || 'pcs', deskripsi || null, req.file.filename]
    );
    res.status(201).json({ message: 'Produk ditambahkan.', id_produk: result.insertId });
  } catch (error) {
    await hapusFotoUnggahan(req.file);
    console.error('Gagal menambah produk:', error);
    res.status(500).json({ message: 'Gagal menambah produk.' });
  }
}

export async function updateProduk(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idProduk = Number(req.params.id);
  const { id_kategori, nama_produk, harga_jual, stok, satuan, deskripsi, status_aktif } = req.body;

  const hargaAngka = harga_jual !== undefined && harga_jual !== null && harga_jual !== '' ? Number(harga_jual) : null;
  if (hargaAngka !== null && (!Number.isFinite(hargaAngka) || hargaAngka < 0)) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Harga jual harus berupa angka >= 0.' });
    return;
  }
  const stokAngka = stok !== undefined && stok !== null && stok !== '' ? Number(stok) : null;
  if (stokAngka !== null && (!Number.isInteger(stokAngka) || stokAngka < 0)) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Stok harus bilangan bulat >= 0.' });
    return;
  }

  try {
    const [existingRows] = await pool.query<RowDataPacket[]>(
      'SELECT foto_produk FROM produk WHERE id_produk = ? LIMIT 1',
      [idProduk]
    );
    if (existingRows.length === 0) {
      await hapusFotoUnggahan(req.file);
      res.status(404).json({ message: 'Produk tidak ditemukan.' });
      return;
    }
    await pool.query<ResultSetHeader>(
      `UPDATE produk
       SET id_kategori = COALESCE(?, id_kategori),
           nama_produk = COALESCE(?, nama_produk),
           harga_jual = COALESCE(?, harga_jual),
           stok = COALESCE(?, stok),
           satuan = COALESCE(?, satuan),
           deskripsi = COALESCE(?, deskripsi),
           foto_produk = COALESCE(?, foto_produk),
           status_aktif = COALESCE(?, status_aktif)
       WHERE id_produk = ?`,
      [
        id_kategori || null,
        nama_produk || null,
        hargaAngka,
        stokAngka,
        satuan || null,
        deskripsi ?? null,
        req.file?.filename || null,
        parseBooleanInput(status_aktif),
        idProduk,
      ]
    );
    if (req.file && existingRows[0].foto_produk) {
      await hapusFotoTersimpan('produk', String(existingRows[0].foto_produk));
    }
    res.json({ message: 'Data produk diperbarui.' });
  } catch (error) {
    await hapusFotoUnggahan(req.file);
    console.error('Gagal memperbarui produk:', error);
    res.status(500).json({ message: 'Gagal memperbarui produk.' });
  }
}

export async function getFotoProduk(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idProduk = Number(req.params.id);
  if (!Number.isInteger(idProduk) || idProduk <= 0) {
    res.status(400).json({ message: 'Produk tidak valid.' });
    return;
  }
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT foto_produk FROM produk WHERE id_produk = ? LIMIT 1',
      [idProduk]
    );
    if (!rows.length || !rows[0].foto_produk) {
      res.status(404).json({ message: 'Foto produk tidak ditemukan.' });
      return;
    }
    res.sendFile(privateImagePath('produk', String(rows[0].foto_produk)), (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: 'Foto produk tidak dapat dimuat.' });
    });
  } catch (error) {
    console.error('Gagal memuat foto produk:', error);
    res.status(500).json({ message: 'Gagal memuat foto produk.' });
  }
}

export async function deleteProduk(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idProduk = Number(req.params.id);
  if (!Number.isInteger(idProduk) || idProduk <= 0) {
    res.status(400).json({ message: 'Produk tidak valid.' });
    return;
  }
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT foto_produk FROM produk WHERE id_produk = ? LIMIT 1',
      [idProduk]
    );
    if (!rows.length) {
      res.status(404).json({ message: 'Produk tidak ditemukan.' });
      return;
    }
    const [usageRows] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS jumlah FROM detail_transaksi WHERE id_produk = ?',
      [idProduk]
    );
    if (Number(usageRows[0].jumlah) > 0) {
      res.status(409).json({ message: 'Produk sudah tercatat pada transaksi. Nonaktifkan produk agar riwayat transaksi tetap utuh.' });
      return;
    }
    const [result] = await pool.query<ResultSetHeader>(
      'DELETE FROM produk WHERE id_produk = ? AND NOT EXISTS (SELECT 1 FROM detail_transaksi WHERE id_produk = ?)',
      [idProduk, idProduk]
    );
    if (!result.affectedRows) {
      res.status(409).json({ message: 'Produk sedang digunakan pada transaksi dan tidak dapat dihapus.' });
      return;
    }
    await hapusFotoTersimpan('produk', rows[0].foto_produk ? String(rows[0].foto_produk) : null);
    res.json({ message: 'Produk berhasil dihapus.' });
  } catch (error) {
    console.error('Gagal menghapus produk:', error);
    res.status(500).json({ message: 'Gagal menghapus produk.' });
  }
}

export async function deleteLayanan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idLayanan = Number(req.params.id);
  if (!Number.isInteger(idLayanan) || idLayanan <= 0) {
    res.status(400).json({ message: 'Layanan tidak valid.' });
    return;
  }
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id_layanan FROM layanan WHERE id_layanan = ? LIMIT 1',
      [idLayanan]
    );
    if (!rows.length) {
      res.status(404).json({ message: 'Layanan tidak ditemukan.' });
      return;
    }
    const [usageRows] = await pool.query<RowDataPacket[]>(
      `SELECT
         (SELECT COUNT(*) FROM detail_transaksi WHERE id_layanan = ?) +
         (SELECT COUNT(*) FROM reservasi WHERE id_layanan = ?) AS jumlah`,
      [idLayanan, idLayanan]
    );
    if (Number(usageRows[0].jumlah) > 0) {
      res.status(409).json({ message: 'Layanan sudah digunakan pada transaksi atau reservasi dan tidak dapat dihapus.' });
      return;
    }
    const [result] = await pool.query<ResultSetHeader>(
      `DELETE FROM layanan
       WHERE id_layanan = ?
         AND NOT EXISTS (SELECT 1 FROM detail_transaksi WHERE id_layanan = ?)
         AND NOT EXISTS (SELECT 1 FROM reservasi WHERE id_layanan = ?)`,
      [idLayanan, idLayanan, idLayanan]
    );
    if (!result.affectedRows) {
      res.status(409).json({ message: 'Layanan sedang digunakan dan tidak dapat dihapus.' });
      return;
    }
    res.json({ message: 'Layanan berhasil dihapus.' });
  } catch (error) {
    console.error('Gagal menghapus layanan:', error);
    res.status(500).json({ message: 'Gagal menghapus layanan.' });
  }
}

// SD-13: Rekapitulasi Laporan Finansial & Operasional Klinik
export async function getLaporanOmset(req: AuthenticatedRequest, res: Response): Promise<void> {
  const today = tanggalHariIniWib();
  const rawStart = req.query.start;
  const rawEnd = req.query.end;
  if ((rawStart !== undefined && typeof rawStart !== 'string') || (rawEnd !== undefined && typeof rawEnd !== 'string')) {
    res.status(400).json({ message: 'Parameter tanggal start dan end harus berformat YYYY-MM-DD.' });
    return;
  }
  const start = rawStart || today.slice(0, 7) + '-01';
  const end = rawEnd || today;
  if (!validasiFormatTanggal(start) || !validasiFormatTanggal(end) || start > end) {
    res.status(400).json({ message: 'Rentang tanggal laporan tidak valid.' });
    return;
  }

  const startAt = `${start} 00:00:00`;
  const endExclusive = `${tambahSatuHari(end)} 00:00:00`;

  try {
    const [omsetPos] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS jumlah_transaksi, COALESCE(SUM(total_tagihan), 0) AS total_omset_pos
       FROM transaksi
       WHERE status_pembayaran = 'Lunas'
         AND tanggal_transaksi >= ? AND tanggal_transaksi < ?`,
      [startAt, endExclusive]
    );

    const [omsetReservasi] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS jumlah_reservasi_lunas, COALESCE(SUM(total_biaya), 0) AS total_reservasi_lunas
       FROM reservasi
       WHERE status_pembayaran = 'Lunas' AND tanggal_reservasi BETWEEN ? AND ?`,
      [start, end]
    );

    const [rincianTransaksi] = await pool.query<RowDataPacket[]>(
      `SELECT t.kode_transaksi,
              t.tanggal_transaksi,
              t.total_tagihan,
              t.uang_dibayar,
              t.kembalian,
              t.metode_pembayaran,
              t.status_pembayaran,
              COALESCE(u.nama_lengkap, 'Pembeli Ritel Non-Member') AS nama_pelanggan,
              COALESCE(k.nama_lengkap, '-') AS nama_kasir,
              (
                SELECT GROUP_CONCAT(
                  CONCAT(COALESCE(p.nama_produk, l.nama_layanan, 'Item'), ' x', dt.jumlah)
                  ORDER BY dt.id_detail
                  SEPARATOR ', '
                )
                FROM detail_transaksi dt
                LEFT JOIN produk p ON dt.id_produk = p.id_produk
                LEFT JOIN layanan l ON dt.id_layanan = l.id_layanan
                WHERE dt.id_transaksi = t.id_transaksi
              ) AS ringkasan_item
       FROM transaksi t
       LEFT JOIN users u ON t.id_user_pelanggan = u.id_user
       LEFT JOIN users k ON t.id_user_kasir = k.id_user
       WHERE t.status_pembayaran = 'Lunas'
         AND t.tanggal_transaksi >= ? AND t.tanggal_transaksi < ?
       ORDER BY t.tanggal_transaksi DESC
       LIMIT 500`,
      [startAt, endExclusive]
    );

    const [rincianReservasi] = await pool.query<RowDataPacket[]>(
      `SELECT r.kode_booking,
              r.tanggal_reservasi,
              r.jam_reservasi,
              r.waktu_bayar,
              r.total_biaya,
              r.bank_pengirim,
              r.status_pembayaran,
              COALESCE(u.nama_lengkap, 'Pelanggan') AS nama_pelanggan,
              COALESCE(l.nama_layanan, '-') AS nama_layanan,
              COALESCE(h.nama_hewan, '-') AS nama_hewan
       FROM reservasi r
       LEFT JOIN users u ON r.id_user = u.id_user
       LEFT JOIN layanan l ON r.id_layanan = l.id_layanan
       LEFT JOIN hewan h ON r.id_hewan = h.id_hewan
       WHERE r.status_pembayaran = 'Lunas' AND r.tanggal_reservasi BETWEEN ? AND ?
       ORDER BY r.tanggal_reservasi DESC, r.jam_reservasi DESC
       LIMIT 500`,
      [start, end]
    );

    res.json({
      periode: { start, end },
      ringkasan: {
        ...omsetPos[0],
        ...omsetReservasi[0],
      },
      rincianTransaksi,
      rincianReservasi,
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menyusun laporan omset.' });
  }
}

