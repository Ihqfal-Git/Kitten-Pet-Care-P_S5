import { Request, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { privateImagePath } from '../middlewares/imageUpload';
import { jamSekarangWib, namaHariDariTanggal, tanggalHariIniWib } from '../utils/tanggal';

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

    res.json({
      kategori,
      layanan,
      produk: produk.map((p) => ({
        ...p,
        foto_produk: p.foto_produk ? `/api/katalog/produk/${p.id_produk}/foto` : null,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat katalog.' });
  }
}

export async function getFotoProdukPublik(req: Request, res: Response): Promise<void> {
  const idProduk = Number(req.params.id);
  if (!Number.isInteger(idProduk) || idProduk <= 0) {
    res.status(400).json({ message: 'Produk tidak valid.' });
    return;
  }
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT foto_produk FROM produk WHERE id_produk = ? AND status_aktif = TRUE LIMIT 1',
      [idProduk]
    );
    if (!rows.length || !rows[0].foto_produk) {
      res.status(404).json({ message: 'Foto produk tidak ditemukan.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(privateImagePath('produk', String(rows[0].foto_produk)), (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: 'Foto produk tidak dapat dimuat.' });
    });
  } catch (error) {
    console.error('Gagal memuat foto produk publik:', error);
    res.status(500).json({ message: 'Gagal memuat foto produk.' });
  }
}

export async function getJadwalSlotTersedia(req: Request, res: Response): Promise<void> {
  const rawTanggal = req.query.tanggal;
  if (rawTanggal !== undefined && typeof rawTanggal !== 'string') {
    res.status(400).json({ message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' });
    return;
  }
  const tanggal = rawTanggal || tanggalHariIniWib();
  const hari = namaHariDariTanggal(tanggal);
  if (!hari) {
    res.status(400).json({ message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' });
    return;
  }

  try {
    const [jadwal] = await pool.query<RowDataPacket[]>(
      `SELECT id_slot, hari, jam_mulai, jam_selesai
       FROM jadwal_slot
       WHERE hari = ?
       ORDER BY jam_mulai, id_slot`,
      [hari]
    );
    const [reservasi] = await pool.query<RowDataPacket[]>(
      `SELECT r.id_slot, r.jam_reservasi, js.jam_mulai, js.jam_selesai
       FROM reservasi r
       JOIN jadwal_slot js ON js.id_slot = r.id_slot
       WHERE r.tanggal_reservasi = ?
         AND r.status_pembayaran = 'Lunas'`,
      [tanggal]
    );

    const toMinutes = (value: unknown): number => {
      const [hours, minutes] = String(value).split(':').map(Number);
      return hours * 60 + minutes;
    };
    const jamTerisi = new Set<number>();
    reservasi.forEach((item) => {
      if (item.jam_reservasi) {
        jamTerisi.add(Math.floor(toMinutes(item.jam_reservasi) / 60));
        return;
      }

      const mulai = Math.floor(toMinutes(item.jam_mulai) / 60);
      const selesai = Math.ceil(toMinutes(item.jam_selesai) / 60);
      for (let jam = mulai; jam < selesai; jam += 1) jamTerisi.add(jam);
    });

    const formatWaktu = (minutes: number) => {
      const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
      const remainingMinutes = String(minutes % 60).padStart(2, '0');
      return `${hours}:${remainingMinutes}:00`;
    };
    const today = tanggalHariIniWib();
    const tanggalLewat = tanggal < today;
    const menitSekarang = tanggal === today ? toMinutes(jamSekarangWib()) : -1;
    const slots = jadwal.flatMap((slot) => {
      const mulai = toMinutes(slot.jam_mulai);
      const selesai = toMinutes(slot.jam_selesai);
      const hourlySlots = [];
      for (let jam = Math.ceil(mulai / 60) * 60; jam + 60 <= selesai; jam += 60) {
        const jamMulai = Math.floor(jam / 60);
        const sudahLewat = tanggalLewat || (menitSekarang >= 0 && jam <= menitSekarang);
        const tersedia = !sudahLewat && !jamTerisi.has(jamMulai);
        hourlySlots.push({
          id_slot: slot.id_slot,
          hari: slot.hari,
          jam_mulai: formatWaktu(jam),
          jam_selesai: formatWaktu(jam + 60),
          kuota_maksimal: 1,
          sisa_kuota: tersedia ? 1 : 0,
        });
      }
      return hourlySlots;
    });

    res.json({ tanggal, hari, slots });
  } catch (err) {
    console.error('Gagal memuat ketersediaan slot:', err);
    res.status(500).json({ message: 'Gagal memuat ketersediaan slot.' });
  }
}

