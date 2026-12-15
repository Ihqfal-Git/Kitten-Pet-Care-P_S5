import { Request, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { namaHariDariTanggal, tanggalHariIniWib } from '../utils/tanggal';

// SD-01: Penjelajahan Katalog Layanan, Produk & Cek Sisa Kuota Slot
export async function getKatalogPublik(req: Request, res: Response): Promise<void> {
  try {
    const [kategori] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM kategori ORDER BY tipe, nama_kategori'
    );
    const [layanan] = await pool.query<RowDataPacket[]>(
      `SELECT l.*, k.nama_kategori
       FROM layanan l
       JOIN kategori k ON l.id_kategori = k.id_kategori
       WHERE l.status_aktif = TRUE
       ORDER BY l.id_kategori, l.nama_layanan`
    );
    const [produk] = await pool.query<RowDataPacket[]>(
      `SELECT p.*, k.nama_kategori
       FROM produk p
       JOIN kategori k ON p.id_kategori = k.id_kategori
       WHERE p.status_aktif = TRUE
       ORDER BY p.id_kategori, p.nama_produk`
    );

    res.json({ kategori, layanan, produk });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat katalog.' });
  }
}

export async function getJadwalSlotTersedia(req: Request, res: Response): Promise<void> {
  const tanggal = (req.query.tanggal as string) || tanggalHariIniWib();
  const hari = namaHariDariTanggal(tanggal);
  if (!hari) {
    res.status(400).json({ message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' });
    return;
  }

  try {
    const [slots] = await pool.query<RowDataPacket[]>(
      `SELECT js.*,
              (js.kuota_maksimal - COUNT(r.id_reservasi)) AS sisa_kuota
       FROM jadwal_slot js
       LEFT JOIN reservasi r
         ON js.id_slot = r.id_slot
         AND r.tanggal_reservasi = ?
         AND (
           r.status_pembayaran IN ('Menunggu Verifikasi', 'Lunas')
           OR (r.status_pembayaran = 'Menunggu Pembayaran' AND r.created_at >= DATE_SUB(NOW(), INTERVAL 30 MINUTE))
         )
       WHERE js.hari = ?
       GROUP BY js.id_slot
       ORDER BY js.id_slot`,
      [tanggal, hari]
    );

    res.json({ tanggal, hari, slots });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat ketersediaan slot.' });
  }
}

