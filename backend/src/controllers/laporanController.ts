import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { tanggalHariIniWib } from '../utils/tanggal';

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
        status_aktif === undefined ? null : status_aktif ? 1 : 0,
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
  if (!id_kategori || !nama_produk || !Number.isFinite(hargaAngka) || hargaAngka < 0) {
    res.status(400).json({ message: 'Kategori, nama produk, dan harga jual (angka >= 0) wajib diisi.' });
    return;
  }
  if (!Number.isInteger(stokAngka) || stokAngka < 0) {
    res.status(400).json({ message: 'Stok harus bilangan bulat >= 0.' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO produk (id_kategori, nama_produk, harga_jual, stok, satuan, deskripsi) VALUES (?, ?, ?, ?, ?, ?)',
      [id_kategori, nama_produk, hargaAngka, stokAngka, satuan || 'pcs', deskripsi || null]
    );
    res.status(201).json({ message: 'Produk ditambahkan.', id_produk: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menambah produk.' });
  }
}

export async function updateProduk(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idProduk = Number(req.params.id);
  const { id_kategori, nama_produk, harga_jual, stok, satuan, deskripsi, status_aktif } = req.body;

  const hargaAngka = harga_jual !== undefined && harga_jual !== null && harga_jual !== '' ? Number(harga_jual) : null;
  if (hargaAngka !== null && (!Number.isFinite(hargaAngka) || hargaAngka < 0)) {
    res.status(400).json({ message: 'Harga jual harus berupa angka >= 0.' });
    return;
  }
  const stokAngka = stok !== undefined && stok !== null && stok !== '' ? Number(stok) : null;
  if (stokAngka !== null && (!Number.isInteger(stokAngka) || stokAngka < 0)) {
    res.status(400).json({ message: 'Stok harus bilangan bulat >= 0.' });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE produk
       SET id_kategori = COALESCE(?, id_kategori),
           nama_produk = COALESCE(?, nama_produk),
           harga_jual = COALESCE(?, harga_jual),
           stok = COALESCE(?, stok),
           satuan = COALESCE(?, satuan),
           deskripsi = COALESCE(?, deskripsi),
           status_aktif = COALESCE(?, status_aktif)
       WHERE id_produk = ?`,
      [
        id_kategori || null,
        nama_produk || null,
        hargaAngka,
        stokAngka,
        satuan || null,
        deskripsi ?? null,
        status_aktif === undefined ? null : status_aktif ? 1 : 0,
        idProduk,
      ]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ message: 'Produk tidak ditemukan.' });
      return;
    }
    res.json({ message: 'Data produk diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui produk.' });
  }
}

// SD-13: Rekapitulasi Laporan Finansial & Operasional Klinik
export async function getLaporanOmset(req: AuthenticatedRequest, res: Response): Promise<void> {
  const today = tanggalHariIniWib();
  const start = (req.query.start as string) || today.slice(0, 7) + '-01';
  const end = (req.query.end as string) || today;

  try {
    const [omsetPos] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS jumlah_transaksi, COALESCE(SUM(total_tagihan), 0) AS total_omset_pos
       FROM transaksi
       WHERE DATE(tanggal_transaksi) BETWEEN ? AND ?`,
      [start, end]
    );

    const [omsetReservasi] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS jumlah_reservasi_lunas, COALESCE(SUM(total_biaya), 0) AS total_reservasi_lunas
       FROM reservasi
       WHERE status_pembayaran = 'Lunas' AND tanggal_reservasi BETWEEN ? AND ?`,
      [start, end]
    );

    const [rincianTransaksi] = await pool.query<RowDataPacket[]>(
      `SELECT t.kode_transaksi, t.tanggal_transaksi, t.total_tagihan, t.metode_pembayaran,
              COALESCE(u.nama_lengkap, 'Pembeli Ritel Non-Member') AS nama_pelanggan
       FROM transaksi t
       LEFT JOIN users u ON t.id_user_pelanggan = u.id_user
       WHERE DATE(t.tanggal_transaksi) BETWEEN ? AND ?
       ORDER BY t.tanggal_transaksi DESC`,
      [start, end]
    );

    res.json({
      periode: { start, end },
      ringkasan: {
        ...omsetPos[0],
        ...omsetReservasi[0],
      },
      rincianTransaksi,
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menyusun laporan omset.' });
  }
}

