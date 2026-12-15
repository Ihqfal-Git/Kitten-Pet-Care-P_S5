import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { NextFunction, Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { Server as SocketIOServer } from 'socket.io';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { terbitkanNomorAntrean } from '../utils/antrean';
import { formatTanggalDb, namaHariDariTanggal, tanggalHariIniWib } from '../utils/tanggal';

const uploadDir = path.resolve(__dirname, '..', '..', 'uploads', 'bukti');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const uploadBuktiMiddleware = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = EXT_BY_MIME[file.mimetype] || '.jpg';
      cb(null, `bukti-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    if (!EXT_BY_MIME[file.mimetype]) {
      cb(new Error('Format bukti transfer harus JPG, PNG, atau WEBP.'));
      return;
    }
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Pembungkus multer agar error validasi file (tipe/ukuran) dikembalikan sebagai JSON 400.
export function uploadBuktiSingle(req: Request, res: Response, next: NextFunction): void {
  uploadBuktiMiddleware.single('bukti_transfer')(req, res, (err: unknown) => {
    if (err) {
      const message =
        err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran file bukti transfer maksimal 5 MB.'
          : err instanceof Error
            ? err.message
            : 'Gagal mengunggah file bukti transfer.';
      res.status(400).json({ message });
      return;
    }
    next();
  });
}

function hapusFileUpload(file: Express.Multer.File | undefined): void {
  if (!file) return;
  fs.unlink(file.path, () => {
    // File sudah tidak dipakai; abaikan jika gagal dihapus.
  });
}

// SD-05: Pembuatan Reservasi Layanan Online (Wajib Lunas 100%, Hold Slot 30 Menit)
export async function createReservasi(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const { id_hewan, id_slot, id_layanan, tanggal_reservasi, keluhan_awal } = req.body;

  if (!id_hewan || !id_slot || !id_layanan || !tanggal_reservasi) {
    res.status(400).json({ message: 'Hewan, slot jadwal, layanan, dan tanggal reservasi wajib diisi.' });
    return;
  }

  const tanggalReservasi = String(tanggal_reservasi);
  const hariReservasi = namaHariDariTanggal(tanggalReservasi);
  if (!hariReservasi) {
    res.status(400).json({ message: 'Format tanggal reservasi tidak valid (gunakan YYYY-MM-DD).' });
    return;
  }
  if (tanggalReservasi < tanggalHariIniWib()) {
    res.status(400).json({ message: 'Tanggal reservasi tidak boleh di masa lalu.' });
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lepaskan hold slot yang sudah lewat 30 menit tanpa unggah bukti bayar
    await conn.query(
      `UPDATE reservasi
       SET status_pembayaran = 'Kadaluarsa'
       WHERE status_pembayaran = 'Menunggu Pembayaran'
         AND created_at < DATE_SUB(NOW(), INTERVAL 30 MINUTE)`
    );

    const [hewanRows] = await conn.query<RowDataPacket[]>(
      'SELECT id_hewan FROM hewan WHERE id_hewan = ? AND id_user = ? LIMIT 1',
      [id_hewan, idUser]
    );
    if (hewanRows.length === 0) {
      await conn.rollback();
      res.status(403).json({ message: 'Hewan tidak valid atau bukan milik akun Anda.' });
      return;
    }

    const [layananRows] = await conn.query<RowDataPacket[]>(
      'SELECT id_layanan, tarif FROM layanan WHERE id_layanan = ? AND status_aktif = TRUE LIMIT 1',
      [id_layanan]
    );
    if (layananRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Layanan tidak ditemukan.' });
      return;
    }

    const [slotRows] = await conn.query<RowDataPacket[]>(
      `SELECT js.kuota_maksimal, js.hari, COUNT(r.id_reservasi) AS terpakai
       FROM jadwal_slot js
       LEFT JOIN reservasi r
         ON js.id_slot = r.id_slot
         AND r.tanggal_reservasi = ?
         AND r.status_pembayaran IN ('Menunggu Pembayaran', 'Menunggu Verifikasi', 'Lunas')
       WHERE js.id_slot = ?
       GROUP BY js.id_slot`,
      [tanggalReservasi, id_slot]
    );

    if (slotRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Slot jadwal tidak ditemukan.' });
      return;
    }

    if (String(slotRows[0].hari) !== hariReservasi) {
      await conn.rollback();
      res.status(400).json({
        message: `Slot ${slotRows[0].hari} tidak tersedia pada tanggal ${tanggalReservasi} (${hariReservasi}).`,
      });
      return;
    }

    if (Number(slotRows[0].terpakai) >= Number(slotRows[0].kuota_maksimal)) {
      await conn.rollback();
      res.status(409).json({ message: 'Kuota slot jadwal pada tanggal tersebut sudah penuh.' });
      return;
    }

    const kodeBooking = `BK-${tanggalReservasi.replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const totalBiaya = Number(layananRows[0].tarif);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO reservasi
       (kode_booking, id_user, id_hewan, id_slot, id_layanan, tanggal_reservasi, keluhan_awal, total_biaya, status_pembayaran)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Pembayaran')`,
      [kodeBooking, idUser, id_hewan, id_slot, id_layanan, tanggalReservasi, keluhan_awal || null, totalBiaya]
    );

    await conn.commit();
    res.status(201).json({
      message: 'Reservasi dibuat. Segera unggah bukti transfer lunas 100% dalam 30 menit.',
      data: {
        id_reservasi: result.insertId,
        kode_booking: kodeBooking,
        total_biaya: totalBiaya,
        status_pembayaran: 'Menunggu Pembayaran',
      },
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal membuat reservasi.' });
  } finally {
    conn.release();
  }
}

export async function getReservasiSaya(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT r.*, h.nama_hewan, l.nama_layanan, js.hari, js.jam_mulai, js.jam_selesai, a.nomor_antrean, a.status_antrean
       FROM reservasi r
       JOIN hewan h ON r.id_hewan = h.id_hewan
       JOIN layanan l ON r.id_layanan = l.id_layanan
       JOIN jadwal_slot js ON r.id_slot = js.id_slot
       LEFT JOIN antrean a ON r.id_reservasi = a.id_reservasi
       WHERE r.id_user = ?
       ORDER BY r.created_at DESC`,
      [idUser]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat daftar reservasi.' });
  }
}

// SD-06: Unggah Bukti Pembayaran Lunas 100%
export async function uploadBuktiBayar(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const idReservasi = Number(req.params.id);
  const { bank_pengirim, nominal_transfer } = req.body;

  if (!req.file) {
    res.status(400).json({ message: 'File bukti transfer wajib diunggah.' });
    return;
  }

  const nominal = nominal_transfer !== undefined && nominal_transfer !== '' ? Number(nominal_transfer) : null;
  if (nominal !== null && (!Number.isFinite(nominal) || nominal <= 0)) {
    hapusFileUpload(req.file);
    res.status(400).json({ message: 'Nominal transfer harus berupa angka lebih dari 0.' });
    return;
  }

  const relativePath = `/uploads/bukti/${req.file.filename}`;
  try {
    // Tandai reservasi yang hold slot-nya sudah lewat 30 menit sebelum menerima bukti.
    await pool.query(
      `UPDATE reservasi
       SET status_pembayaran = 'Kadaluarsa'
       WHERE id_reservasi = ? AND id_user = ? AND status_pembayaran = 'Menunggu Pembayaran'
         AND created_at < DATE_SUB(NOW(), INTERVAL 30 MINUTE)`,
      [idReservasi, idUser]
    );

    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE reservasi
       SET bukti_transfer = ?,
           bank_pengirim = ?,
           nominal_transfer = ?,
           waktu_bayar = NOW(),
           status_pembayaran = 'Menunggu Verifikasi'
       WHERE id_reservasi = ? AND id_user = ? AND status_pembayaran IN ('Menunggu Pembayaran', 'Ditolak')`,
      [relativePath, bank_pengirim || 'Transfer/QRIS', nominal, idReservasi, idUser]
    );

    if (result.affectedRows === 0) {
      hapusFileUpload(req.file);
      const [statusRows] = await pool.query<RowDataPacket[]>(
        'SELECT status_pembayaran FROM reservasi WHERE id_reservasi = ? AND id_user = ? LIMIT 1',
        [idReservasi, idUser]
      );
      if (statusRows.length > 0 && statusRows[0].status_pembayaran === 'Kadaluarsa') {
        res.status(409).json({
          message: 'Batas waktu pembayaran 30 menit telah lewat. Silakan buat reservasi baru.',
        });
        return;
      }
      res.status(409).json({ message: 'Reservasi tidak ditemukan atau status sudah tidak dapat diunggah.' });
      return;
    }

    res.json({
      message: 'Bukti pembayaran berhasil diunggah dan menunggu verifikasi Admin/Kasir.',
      bukti_transfer: relativePath,
    });
  } catch (err) {
    hapusFileUpload(req.file);
    res.status(500).json({ message: 'Gagal mengunggah bukti bayar.' });
  }
}

export async function getReservasiVerifikasi(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT r.*, u.nama_lengkap AS nama_pelanggan, u.no_telepon, h.nama_hewan, l.nama_layanan, js.jam_mulai, js.jam_selesai
       FROM reservasi r
       JOIN users u ON r.id_user = u.id_user
       JOIN hewan h ON r.id_hewan = h.id_hewan
       JOIN layanan l ON r.id_layanan = l.id_layanan
       JOIN jadwal_slot js ON r.id_slot = js.id_slot
       ORDER BY FIELD(r.status_pembayaran, 'Menunggu Verifikasi', 'Menunggu Pembayaran', 'Lunas', 'Ditolak', 'Kadaluarsa'), r.created_at DESC`
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat antrean verifikasi.' });
  }
}

// SD-07: Verifikasi Pembayaran & Penerbitan Tiket Antrean Dual Queue (DR/GR)
export async function verifikasiReservasi(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idReservasi = Number(req.params.id);
  const { keputusan, alasan_penolakan } = req.body as {
    keputusan: 'Lunas' | 'Ditolak';
    alasan_penolakan?: string;
  };

  if (keputusan !== 'Lunas' && keputusan !== 'Ditolak') {
    res.status(400).json({ message: 'Keputusan harus Lunas atau Ditolak.' });
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [resRows] = await conn.query<RowDataPacket[]>(
      `SELECT r.*, l.nama_layanan, k.nama_kategori
       FROM reservasi r
       JOIN layanan l ON r.id_layanan = l.id_layanan
       JOIN kategori k ON l.id_kategori = k.id_kategori
       WHERE r.id_reservasi = ? LIMIT 1
       FOR UPDATE`,
      [idReservasi]
    );

    if (resRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Reservasi tidak ditemukan.' });
      return;
    }

    const reservasi = resRows[0];

    if (reservasi.status_pembayaran !== 'Menunggu Verifikasi') {
      await conn.rollback();
      res.status(409).json({
        message: `Reservasi dengan status "${reservasi.status_pembayaran}" tidak dapat diverifikasi. Hanya reservasi berstatus "Menunggu Verifikasi" yang dapat diproses.`,
      });
      return;
    }

    const [updateResult] = await conn.query<ResultSetHeader>(
      `UPDATE reservasi SET status_pembayaran = ?
       WHERE id_reservasi = ? AND status_pembayaran = 'Menunggu Verifikasi'`,
      [keputusan, idReservasi]
    );
    if (updateResult.affectedRows === 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Reservasi sudah diproses oleh staf lain.' });
      return;
    }

    if (keputusan === 'Ditolak') {
      await conn.query(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         VALUES (?, 'Pembayaran Reservasi Ditolak', ?, 'Pembayaran')`,
        [
          reservasi.id_user,
          `Bukti transfer untuk ${reservasi.kode_booking} ditolak. Alasan: ${alasan_penolakan || 'Nominal/bukti tidak sesuai.'}`,
        ]
      );
      await conn.commit();
      res.json({ message: 'Pembayaran reservasi ditolak dan notifikasi terkirim.' });
      return;
    }

    const isGrooming = String(reservasi.nama_kategori).toLowerCase().includes('grooming');
    const jenisAntrean = isGrooming ? 'grooming' : 'medis';
    const tanggalAntrean = formatTanggalDb(reservasi.tanggal_reservasi);

    const nomorAntrean = await terbitkanNomorAntrean(conn, tanggalAntrean, jenisAntrean);

    await conn.query(
      `INSERT INTO antrean (id_reservasi, id_user, nomor_antrean, jenis_antrean, tanggal_antrean, status_antrean)
       VALUES (?, ?, ?, ?, ?, 'Menunggu')`,
      [idReservasi, reservasi.id_user, nomorAntrean, jenisAntrean, tanggalAntrean]
    );

    await conn.query(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       VALUES (?, 'Pembayaran Lunas & Tiket Terbit', ?, 'Antrean')`,
      [
        reservasi.id_user,
        `Pembayaran ${reservasi.kode_booking} telah diverifikasi. Nomor antrean Anda: ${nomorAntrean}.`,
      ]
    );

    await conn.commit();
    io.emit('antrean:updated', { nomor_antrean: nomorAntrean, jenis_antrean: jenisAntrean });
    res.json({
      message: 'Pembayaran diverifikasi lunas dan tiket antrean diterbitkan.',
      nomor_antrean: nomorAntrean,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal memverifikasi reservasi.' });
  } finally {
    conn.release();
  }
}

