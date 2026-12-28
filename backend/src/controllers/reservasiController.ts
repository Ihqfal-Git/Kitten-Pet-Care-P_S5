import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { NextFunction, Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { Server as SocketIOServer } from 'socket.io';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import {
  hapusFotoTersimpan,
  hapusFotoUnggahan,
  privateImagePath,
  verifikasiKontenGambar,
} from '../middlewares/imageUpload';
import { terbitkanNomorAntrean } from '../utils/antrean';
import { safeRollback } from '../utils/http';
import { ALASAN_BOOKING_KADALUARSA, expirePendingReservations } from '../utils/reservasiExpiration';
import {
  formatDurasiMenit,
  formatTanggalDb,
  jamSekarangWib,
  namaHariDariTanggal,
  selisihMenitDariJadwal,
  tanggalHariIniWib,
} from '../utils/tanggal';
import { kirimWhatsApp, kirimWhatsAppKeAdmin, kirimWhatsAppKeUser, tautanAplikasi } from '../utils/whatsapp';

const uploadDir = path.resolve(__dirname, '..', '..', 'private_uploads', 'bukti');
const legacyUploadDir = path.resolve(__dirname, '..', '..', 'uploads', 'bukti');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const EXT_BY_MIME = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

function pesanPembayaranTerverifikasi(
  kodeBooking: string,
  nomorAntrean: string,
  waktuVerifikasi: string,
  tanggalJadwal: string,
  jamJadwal: string,
  menitDariJadwal: number | null
): string {
  const jadwal =
    menitDariJadwal !== null && menitDariJadwal > 0
      ? `Jadwal kunjunganmu ${tanggalJadwal} pukul ${jamJadwal} WIB sudah lewat ${formatDurasiMenit(menitDariJadwal)}.`
      : `Jadwal kunjunganmu ${tanggalJadwal} pukul ${jamJadwal} WIB.`;
  const variations = [
    `Pembayaran ${kodeBooking} kami verifikasi pukul ${waktuVerifikasi} WIB. ${jadwal} Nomor antreanmu ${nomorAntrean}.`,
    `Tiket ${nomorAntrean} aktif setelah pembayaran ${kodeBooking} dikonfirmasi pukul ${waktuVerifikasi} WIB. ${jadwal}`,
    `Transfer ${kodeBooking} cocok pukul ${waktuVerifikasi} WIB. ${jadwal} Simpan nomor antrean ${nomorAntrean}.`,
    `Pembayaran booking ${kodeBooking} terkonfirmasi pukul ${waktuVerifikasi} WIB. ${jadwal} Antreanmu ${nomorAntrean}.`,
    `Nomor antrean ${nomorAntrean} sudah terbit. Pembayaran ${kodeBooking} diverifikasi pukul ${waktuVerifikasi} WIB; ${jadwal}`,
  ];
  return variations[Math.floor(Math.random() * variations.length)];
}

const uploadBuktiMiddleware = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = EXT_BY_MIME.get(file.mimetype);
      if (!ext) {
        cb(new Error('Format bukti transfer harus JPG, PNG, atau WEBP.'), '');
        return;
      }
      cb(null, `bukti-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    if (!EXT_BY_MIME.has(file.mimetype)) {
      cb(new Error('Format bukti transfer harus JPG, PNG, atau WEBP.'));
      return;
    }
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20, fieldSize: 64 * 1024, parts: 25 },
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
    verifikasiKontenGambar(req, res, next, 'bukti transfer');
  });
}

export async function getBuktiTransfer(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idReservasi = Number(req.params.id);
  if (!Number.isInteger(idReservasi) || idReservasi <= 0) {
    res.status(400).json({ message: 'ID booking tidak valid.' });
    return;
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id_user, bukti_transfer FROM reservasi WHERE id_reservasi = ? LIMIT 1',
      [idReservasi]
    );
    if (rows.length === 0 || !rows[0].bukti_transfer) {
      res.status(404).json({ message: 'Bukti transfer tidak ditemukan.' });
      return;
    }
    if (req.user?.role === 'pelanggan' && Number(rows[0].id_user) !== req.user.id_user) {
      res.status(403).json({ message: 'Bukti transfer ini bukan milik akun Anda.' });
      return;
    }

    const storedValue = String(rows[0].bukti_transfer);
    const filename = path.basename(storedValue);
    if (!/^bukti-\d+-[a-f0-9]+\.(?:jpg|png|webp)$/i.test(filename)) {
      res.status(404).json({ message: 'Bukti transfer tidak ditemukan.' });
      return;
    }
    const privatePath = privateImagePath('bukti', filename);
    const filePath = fs.existsSync(privatePath)
      ? privatePath
      : path.join(legacyUploadDir, filename);

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) {
        res.status(404).json({ message: 'Bukti transfer tidak dapat dimuat.' });
      }
    });
  } catch {
    res.status(500).json({ message: 'Gagal memuat bukti transfer.' });
  }
}

function hapusFileUpload(file: Express.Multer.File | undefined): void {
  if (!file) return;
  fs.unlink(file.path, () => {
    // File sudah tidak dipakai; abaikan jika gagal dihapus.
  });
}

// SD-05: Pembuatan Reservasi Layanan Online (slot terisi setelah pembayaran diverifikasi)
export async function createReservasi(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idUser = req.user!.id_user;
  const { id_hewan, id_slot, id_layanan, tanggal_reservasi, jam_reservasi, keluhan_awal } = req.body;

  if (!id_hewan || !id_slot || !id_layanan || !tanggal_reservasi || !jam_reservasi) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Hewan, layanan, tanggal, dan jam reservasi wajib diisi.' });
    return;
  }

  const jamReservasi = String(jam_reservasi);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jamReservasi)) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Format jam reservasi tidak valid. Gunakan format HH:MM.' });
    return;
  }
  const jamReservasiSql = `${jamReservasi}:00`;

  const tanggalReservasi = String(tanggal_reservasi);
  const hariReservasi = namaHariDariTanggal(tanggalReservasi);
  if (!hariReservasi) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Format tanggal reservasi tidak valid (gunakan YYYY-MM-DD).' });
    return;
  }
  if (tanggalReservasi < tanggalHariIniWib()) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Tanggal reservasi tidak boleh di masa lalu.' });
    return;
  }

  let conn: PoolConnection;
  try {
    conn = await pool.getConnection();
  } catch {
    await hapusFotoUnggahan(req.file);
    res.status(500).json({ message: 'Gagal membuka koneksi untuk membuat reservasi.' });
    return;
  }
  try {
    await conn.beginTransaction();

    const [hewanRows] = await conn.query<RowDataPacket[]>(
      'SELECT id_hewan FROM hewan WHERE id_hewan = ? AND id_user = ? LIMIT 1',
      [id_hewan, idUser]
    );
    if (hewanRows.length === 0) {
      await conn.rollback();
      await hapusFotoUnggahan(req.file);
      res.status(403).json({ message: 'Hewan tidak valid atau bukan milik akun Anda.' });
      return;
    }

    const [userRows] = await conn.query<RowDataPacket[]>(
      'SELECT no_telepon FROM users WHERE id_user = ? LIMIT 1',
      [idUser]
    );

    const [layananRows] = await conn.query<RowDataPacket[]>(
      'SELECT id_layanan, tarif FROM layanan WHERE id_layanan = ? AND status_aktif = TRUE LIMIT 1',
      [id_layanan]
    );
    if (layananRows.length === 0) {
      await conn.rollback();
      await hapusFotoUnggahan(req.file);
      res.status(404).json({ message: 'Layanan tidak ditemukan.' });
      return;
    }

    const [slotRows] = await conn.query<RowDataPacket[]>(
      `SELECT id_slot, hari, jam_mulai, jam_selesai
       FROM jadwal_slot
       WHERE id_slot = ?
       FOR UPDATE`,
      [id_slot]
    );

    if (slotRows.length === 0) {
      await conn.rollback();
      await hapusFotoUnggahan(req.file);
      res.status(404).json({ message: 'Slot jadwal tidak ditemukan.' });
      return;
    }

    if (String(slotRows[0].hari) !== hariReservasi) {
      await conn.rollback();
      await hapusFotoUnggahan(req.file);
      res.status(400).json({
        message: `Slot ${slotRows[0].hari} tidak tersedia pada tanggal ${tanggalReservasi} (${hariReservasi}).`,
      });
      return;
    }

    if (jamReservasiSql < String(slotRows[0].jam_mulai) || jamReservasiSql >= String(slotRows[0].jam_selesai)) {
      await conn.rollback();
      await hapusFotoUnggahan(req.file);
      res.status(400).json({ message: 'Jam yang dipilih berada di luar jadwal layanan.' });
      return;
    }

    const [bookingRows] = await conn.query<RowDataPacket[]>(
      `SELECT id_reservasi
       FROM reservasi
       WHERE tanggal_reservasi = ?
         AND status_pembayaran = 'Lunas'
         AND (
           (jam_reservasi IS NOT NULL AND HOUR(jam_reservasi) = ?)
           OR (jam_reservasi IS NULL AND id_slot = ?)
         )
       FOR UPDATE`,
      [tanggalReservasi, Number(jamReservasi.slice(0, 2)), id_slot]
    );

    if (bookingRows.length > 0) {
      await conn.rollback();
      await hapusFotoUnggahan(req.file);
      res.status(409).json({ message: 'Jam tersebut sudah dikunci untuk reservasi yang terverifikasi.' });
      return;
    }

    const kodeBooking = `BK-${tanggalReservasi.replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const totalBiaya = Number(layananRows[0].tarif);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO reservasi
       (kode_booking, id_user, id_hewan, id_slot, id_layanan, tanggal_reservasi, jam_reservasi, keluhan_awal, foto_kondisi, total_biaya, status_pembayaran)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Pembayaran')`,
      [
        kodeBooking,
        idUser,
        id_hewan,
        id_slot,
        id_layanan,
        tanggalReservasi,
        jamReservasiSql,
        keluhan_awal || null,
        req.file ? req.file.filename : null,
        totalBiaya,
      ]
    );

    let adminNotifikasiDibuat = false;
    try {
      const [notificationResult] = await conn.query<ResultSetHeader>(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         SELECT id_user, 'Reservasi baru', ?, 'Info'
         FROM users
         WHERE role = 'admin_kasir'`,
        [`Booking ${kodeBooking} dibuat dan menunggu bukti pembayaran pelanggan.`]
      );
      adminNotifikasiDibuat = notificationResult.affectedRows > 0;
    } catch (notificationError) {
      console.error('Gagal membuat notifikasi admin untuk reservasi baru:', notificationError);
    }

    await conn.commit();
    void kirimWhatsApp(
      String(userRows[0]?.no_telepon || ''),
      `[Kitten Pet Care] Reservasi *${kodeBooking}* berhasil dibuat dengan total *Rp ${totalBiaya.toLocaleString('id-ID')}*. Mohon unggah bukti pembayaran dalam 30 menit agar jadwal segera diverifikasi admin.\n\nUnggah bukti bayar:\n${tautanAplikasi(`/pelanggan/reservasi/${result.insertId}/bayar`)}`
    );
    void kirimWhatsAppKeAdmin(
      `[Admin Kitten Pet Care] Reservasi baru *${kodeBooking}* (Rp ${totalBiaya.toLocaleString('id-ID')}) dibuat dan menunggu bukti pembayaran pelanggan.\n\nPantau verifikasi:\n${tautanAplikasi(`/admin/verifikasi-bayar?kode=${encodeURIComponent(kodeBooking)}`)}`
    );
    io.emit('booking:updated');
    if (adminNotifikasiDibuat) io.emit('notifikasi:updated');
    res.status(201).json({
      message: 'Reservasi dibuat. Unggah bukti transfer lunas 100% dalam 30 menit. Jadwal tercatat setelah pembayaran diverifikasi admin.',
      data: {
        id_reservasi: result.insertId,
        kode_booking: kodeBooking,
        total_biaya: totalBiaya,
        status_pembayaran: 'Menunggu Pembayaran',
      },
    });
  } catch (err) {
    await conn.rollback();
    await hapusFotoUnggahan(req.file);
    res.status(500).json({ message: 'Gagal membuat reservasi.' });
  } finally {
    conn.release();
  }
}

export async function getFotoKondisi(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idReservasi = Number(req.params.id);
  if (!Number.isInteger(idReservasi) || idReservasi <= 0) {
    res.status(400).json({ message: 'Reservasi tidak valid.' });
    return;
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id_user, foto_kondisi FROM reservasi WHERE id_reservasi = ? LIMIT 1',
      [idReservasi]
    );
    if (rows.length === 0 || !rows[0].foto_kondisi) {
      res.status(404).json({ message: 'Foto kondisi hewan tidak ditemukan.' });
      return;
    }
    if (req.user?.role === 'pelanggan' && Number(rows[0].id_user) !== req.user.id_user) {
      res.status(403).json({ message: 'Foto ini bukan milik akun Anda.' });
      return;
    }

    res.sendFile(privateImagePath('kondisi', String(rows[0].foto_kondisi)), (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: 'Foto kondisi hewan tidak dapat dimuat.' });
    });
  } catch {
    res.status(500).json({ message: 'Gagal memuat foto kondisi hewan.' });
  }
}

export async function getReservasiSaya(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT r.*,
              h.nama_hewan,
              l.nama_layanan,
              js.hari,
              js.jam_mulai,
              js.jam_selesai,
              a.nomor_antrean,
              a.status_antrean,
              pj.status AS status_perubahan_jadwal,
              pj.tanggal_awal AS tanggal_jadwal_awal,
              pj.jam_awal AS jam_jadwal_awal,
              pj.tanggal_baru AS tanggal_jadwal_baru,
              pj.jam_baru AS jam_jadwal_baru,
              pj.alasan_penolakan AS alasan_penolakan_jadwal,
              CAST(UNIX_TIMESTAMP(DATE_ADD(r.created_at, INTERVAL 30 MINUTE)) * 1000 AS UNSIGNED) AS batas_pembayaran_ms,
              COALESCE(
                r.alasan_pembatalan,
                CASE
                  WHEN r.status_pembayaran = 'Kadaluarsa' THEN ?
                  ELSE NULL
                END
              ) AS alasan_pembatalan,
              CASE
                WHEN EXISTS (
                  SELECT 1
                  FROM notifikasi n
                  JOIN users penerima ON penerima.id_user = n.id_user
                  WHERE penerima.role = 'admin_kasir'
                    AND n.judul = 'Pengingat antrean pelanggan'
                    AND n.pesan LIKE CONCAT('%', r.kode_booking, '%')
                ) THEN TRUE
                ELSE FALSE
              END AS pengingat_admin_terkirim,
              CASE
                WHEN r.status_pembayaran = 'Ditolak' THEN (
                  SELECT n.pesan
                  FROM notifikasi n
                  WHERE n.id_user = r.id_user
                    AND n.judul = 'Pembayaran Reservasi Ditolak'
                    AND n.pesan LIKE CONCAT('%', r.kode_booking, '%')
                  ORDER BY n.created_at DESC, n.id_notifikasi DESC
                  LIMIT 1
                )
                ELSE NULL
              END AS pesan_penolakan
       FROM reservasi r
       JOIN hewan h ON r.id_hewan = h.id_hewan
       JOIN layanan l ON r.id_layanan = l.id_layanan
       JOIN jadwal_slot js ON r.id_slot = js.id_slot
       LEFT JOIN antrean a ON r.id_reservasi = a.id_reservasi
       LEFT JOIN perubahan_jadwal_reservasi pj
         ON pj.id_perubahan_jadwal = (
           SELECT pj2.id_perubahan_jadwal
           FROM perubahan_jadwal_reservasi pj2
           WHERE pj2.id_reservasi = r.id_reservasi
           ORDER BY pj2.id_perubahan_jadwal DESC
           LIMIT 1
         )
       WHERE r.id_user = ?
       ORDER BY r.created_at DESC, r.id_reservasi DESC`,
      [ALASAN_BOOKING_KADALUARSA, idUser]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat daftar reservasi.' });
  }
}

export async function ingatkanAdminAntrean(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idReservasi = Number(req.params.id);
  if (!Number.isInteger(idReservasi) || idReservasi <= 0) {
    res.status(400).json({ message: 'ID booking tidak valid.' });
    return;
  }

  const idUser = req.user!.id_user;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT r.kode_booking, r.status_pembayaran, r.tanggal_reservasi,
              COALESCE(r.jam_reservasi, js.jam_mulai) AS jam_reservasi,
              a.nomor_antrean, a.status_antrean, u.nama_lengkap, h.nama_hewan
       FROM reservasi r
       JOIN antrean a ON a.id_reservasi = r.id_reservasi
       JOIN jadwal_slot js ON js.id_slot = r.id_slot
       JOIN users u ON u.id_user = r.id_user
       JOIN hewan h ON h.id_hewan = r.id_hewan
       WHERE r.id_reservasi = ? AND r.id_user = ?
       FOR UPDATE`,
      [idReservasi, idUser]
    );

    if (rows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Tiket antrean booking ini tidak ditemukan.' });
      return;
    }

    const booking = rows[0];
    if (
      booking.status_pembayaran !== 'Lunas' ||
      (booking.status_antrean !== 'Menunggu' && booking.status_antrean !== 'Dilewati')
    ) {
      await conn.rollback();
      res.status(409).json({ message: 'Pengingat hanya tersedia untuk tiket aktif yang belum dilayani.' });
      return;
    }

    const tanggal = formatTanggalDb(booking.tanggal_reservasi);
    const jam = String(booking.jam_reservasi || '').slice(0, 5);
    const jadwal = new Date(`${tanggal}T${jam}:00+07:00`).getTime();
    if (!Number.isFinite(jadwal) || jadwal > Date.now()) {
      await conn.rollback();
      res.status(409).json({ message: 'Pengingat admin tersedia setelah waktu booking tiba.' });
      return;
    }

    const waktuPengingat = jamSekarangWib().slice(0, 5);
    const tanggalTampil = tanggal.split('-').reverse().join('-');
    const menitDariJadwal = selisihMenitDariJadwal(tanggal, jam);
    const keteranganJadwal =
      menitDariJadwal !== null && menitDariJadwal > 0
        ? `Jadwal tersebut sudah lewat ${formatDurasiMenit(menitDariJadwal)}.`
        : 'Jadwal tersebut baru tiba.';

    const [existingRows] = await conn.query<RowDataPacket[]>(
      `SELECT n.id_notifikasi
       FROM notifikasi n
       JOIN users penerima ON penerima.id_user = n.id_user
       WHERE penerima.role = 'admin_kasir'
         AND n.judul = 'Pengingat antrean pelanggan'
         AND n.pesan LIKE CONCAT('%', ?, '%')
       LIMIT 1`,
      [booking.kode_booking]
    );
    if (existingRows.length > 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Pengingat untuk booking ini sudah pernah dikirim ke admin.' });
      return;
    }

    const pesan =
      `Pelanggan ${booking.nama_lengkap} mengirim pengingat pukul ${waktuPengingat} WIB. ` +
      `Jadwal booking ${booking.kode_booking} tanggal ${tanggalTampil} pukul ${jam} WIB. ` +
      `${keteranganJadwal} Kucing: ${booking.nama_hewan}. Nomor antrean: ${booking.nomor_antrean}.`;
    const [insertResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       SELECT id_user, 'Pengingat antrean pelanggan', ?, 'Antrean'
       FROM users
       WHERE role = 'admin_kasir' AND status_aktif = TRUE`,
      [pesan]
    );
    if (insertResult.affectedRows === 0) {
      await conn.rollback();
      res.status(503).json({ message: 'Tidak ada akun admin aktif yang dapat menerima pengingat.' });
      return;
    }

    await conn.commit();
    void kirimWhatsAppKeAdmin(
      `[Admin Kitten Pet Care] *PENGINGAT ANTREAN*\n${pesan}\n\nBuka antrean:\n${tautanAplikasi('/admin/antrean')}`
    );
    io.emit('notifikasi:updated');
    io.emit('booking:updated');
    res.status(201).json({ message: 'Pengingat sudah dikirim ke notifikasi admin.' });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal mengirim pengingat kepada admin.' });
  } finally {
    conn.release();
  }
}

export async function createPerubahanJadwalReservasi(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idUser = req.user!.id_user;
  const idReservasi = Number(req.params.id);
  const idSlotBaru = Number(req.body.id_slot);
  const tanggalBaru = typeof req.body.tanggal_reservasi === 'string' ? req.body.tanggal_reservasi : '';
  const jamBaru = typeof req.body.jam_reservasi === 'string' ? req.body.jam_reservasi : '';

  if (!Number.isInteger(idReservasi) || idReservasi <= 0 || !Number.isInteger(idSlotBaru) || idSlotBaru <= 0) {
    res.status(400).json({ message: 'Data booking atau slot jadwal tidak valid.' });
    return;
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jamBaru)) {
    res.status(400).json({ message: 'Format jam tidak valid. Pilih jam yang tersedia.' });
    return;
  }
  const hariBaru = namaHariDariTanggal(tanggalBaru);
  if (!hariBaru) {
    res.status(400).json({ message: 'Format tanggal tidak valid. Gunakan tanggal yang tersedia.' });
    return;
  }
  if (`${tanggalBaru} ${jamBaru}:00` <= `${tanggalHariIniWib()} ${jamSekarangWib()}`) {
    res.status(400).json({ message: 'Pilih jadwal yang masih akan datang.' });
    return;
  }

  let conn: PoolConnection;
  try {
    conn = await pool.getConnection();
  } catch {
    res.status(500).json({ message: 'Gagal membuka koneksi untuk mengubah jadwal.' });
    return;
  }

  try {
    await conn.beginTransaction();
    const [bookingRows] = await conn.query<RowDataPacket[]>(
      `SELECT r.id_reservasi, r.id_user, r.kode_booking, r.id_slot, r.tanggal_reservasi,
              COALESCE(r.jam_reservasi, js.jam_mulai) AS jam_reservasi,
              r.status_pembayaran, a.status_antrean
       FROM reservasi r
       JOIN jadwal_slot js ON js.id_slot = r.id_slot
       LEFT JOIN antrean a ON a.id_reservasi = r.id_reservasi
       WHERE r.id_reservasi = ? AND r.id_user = ?
       LIMIT 1 FOR UPDATE`,
      [idReservasi, idUser]
    );
    if (bookingRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Booking tidak ditemukan.' });
      return;
    }

    const booking = bookingRows[0];
    if (booking.status_pembayaran !== 'Lunas' || booking.status_antrean !== 'Menunggu') {
      await conn.rollback();
      res.status(409).json({ message: 'Jadwal hanya dapat diajukan ulang sebelum antrean mulai dipanggil.' });
      return;
    }
    if (`${formatTanggalDb(booking.tanggal_reservasi)} ${String(booking.jam_reservasi || '00:00').slice(0, 5)}:00` <=
      `${tanggalHariIniWib()} ${jamSekarangWib()}`) {
      await conn.rollback();
      res.status(409).json({ message: 'Jadwal booking ini sudah dimulai atau terlewat.' });
      return;
    }
    if (
      formatTanggalDb(booking.tanggal_reservasi) === tanggalBaru &&
      String(booking.jam_reservasi || '').slice(0, 2) === jamBaru.slice(0, 2)
    ) {
      await conn.rollback();
      res.status(400).json({ message: 'Pilih jam yang berbeda dari jadwal saat ini.' });
      return;
    }

    const [pendingRows] = await conn.query<RowDataPacket[]>(
      `SELECT id_perubahan_jadwal
       FROM perubahan_jadwal_reservasi
       WHERE id_reservasi = ? AND status = 'Menunggu Verifikasi'
       LIMIT 1 FOR UPDATE`,
      [idReservasi]
    );
    if (pendingRows.length > 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Perubahan jadwal booking ini masih menunggu pemeriksaan admin.' });
      return;
    }

    const [slotRows] = await conn.query<RowDataPacket[]>(
      `SELECT id_slot, hari, jam_mulai, jam_selesai
       FROM jadwal_slot
       WHERE id_slot = ?
       LIMIT 1 FOR UPDATE`,
      [idSlotBaru]
    );
    if (slotRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Slot jadwal tidak ditemukan.' });
      return;
    }
    const slot = slotRows[0];
    const jamBaruSql = `${jamBaru}:00`;
    if (
      String(slot.hari) !== hariBaru ||
      jamBaruSql < String(slot.jam_mulai) ||
      jamBaruSql >= String(slot.jam_selesai)
    ) {
      await conn.rollback();
      res.status(400).json({ message: 'Jam yang dipilih berada di luar jadwal layanan.' });
      return;
    }

    const [conflictRows] = await conn.query<RowDataPacket[]>(
      `SELECT kode_booking
       FROM reservasi
       WHERE tanggal_reservasi = ?
         AND status_pembayaran = 'Lunas'
         AND id_reservasi <> ?
         AND (
           (jam_reservasi IS NOT NULL AND HOUR(jam_reservasi) = ?)
           OR (jam_reservasi IS NULL AND id_slot = ?)
         )
       FOR UPDATE`,
      [tanggalBaru, idReservasi, Number(jamBaru.slice(0, 2)), idSlotBaru]
    );
    if (conflictRows.length > 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Jam tersebut sudah dikunci untuk booking yang terverifikasi.' });
      return;
    }

    const [changeResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO perubahan_jadwal_reservasi
         (id_reservasi, id_user, id_slot_awal, tanggal_awal, jam_awal,
          id_slot_baru, tanggal_baru, jam_baru)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idReservasi,
        idUser,
        booking.id_slot,
        formatTanggalDb(booking.tanggal_reservasi),
        booking.jam_reservasi,
        idSlotBaru,
        tanggalBaru,
        jamBaruSql,
      ]
    );

    const tanggalLama = formatTanggalDb(booking.tanggal_reservasi);
    const tanggalLamaTampil = tanggalLama.split('-').reverse().join('-');
    const tanggalBaruTampil = tanggalBaru.split('-').reverse().join('-');
    const jamLamaTampil = String(booking.jam_reservasi || '').slice(0, 5);
    const [notificationResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       SELECT u.id_user, 'Perubahan jadwal booking menunggu verifikasi',
              CONCAT('Pelanggan mengajukan perubahan jadwal booking ', ?, ' dari ',
                     ?, ' pukul ', ?, ' menjadi ', ?, ' pukul ', ?, '.'),
              'Reservasi'
       FROM users u
       WHERE u.role = 'admin_kasir' AND u.status_aktif = TRUE`,
      [
        booking.kode_booking,
        tanggalLamaTampil,
        jamLamaTampil,
        tanggalBaruTampil,
        jamBaru,
      ]
    );
    await conn.commit();
    void kirimWhatsAppKeAdmin(
      `[Admin Kitten Pet Care] *PENGAJUAN PERUBAHAN JADWAL*\nBooking *${booking.kode_booking}* dari ${tanggalLamaTampil} ${jamLamaTampil} WIB menjadi ${tanggalBaruTampil} ${jamBaru} WIB. Mohon segera diverifikasi.\n\nKonfirmasi sekarang:\n${tautanAplikasi(`/admin/verifikasi-bayar?kode=${encodeURIComponent(booking.kode_booking)}`)}`
    );
    if (notificationResult.affectedRows > 0) io.emit('notifikasi:updated');
    io.emit('booking:updated');
    res.status(201).json({
      message: 'Permintaan perubahan jadwal terkirim. Jadwal saat ini tetap berlaku sampai admin menyetujuinya.',
      id_perubahan_jadwal: changeResult.insertId,
    });
  } catch (err) {
    await safeRollback(conn);
    res.status(500).json({ message: 'Gagal mengirim permintaan perubahan jadwal.' });
  } finally {
    conn.release();
  }
}

// SD-06: Unggah Bukti Pembayaran Lunas 100%
export async function uploadBuktiBayar(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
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

  const relativePath = req.file.filename;
  try {
    await expirePendingReservations(io, idReservasi, idUser);

    // Cek status sebelumnya untuk membedakan unggah ulang (Ditolak) dan bersihkan file lama bila ada.
    const [prevRows] = await pool.query<RowDataPacket[]>(
      'SELECT status_pembayaran, bukti_transfer FROM reservasi WHERE id_reservasi = ? AND id_user = ? LIMIT 1',
      [idReservasi, idUser]
    );
    const isReupload = prevRows.length > 0 && prevRows[0].status_pembayaran === 'Ditolak';
    const previousBukti = prevRows.length > 0 ? String(prevRows[0].bukti_transfer || '') : '';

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
          message: `Booking dibatalkan. ${ALASAN_BOOKING_KADALUARSA} Silakan buat reservasi baru.`,
        });
        return;
      }
      res.status(409).json({ message: 'Reservasi tidak ditemukan atau status sudah tidak dapat diunggah.' });
      return;
    }

    if (isReupload && previousBukti && path.basename(previousBukti) !== relativePath) {
      const previousFilename = path.basename(previousBukti);
      if (previousBukti.startsWith('/uploads/bukti/')) {
        try {
          await fs.promises.unlink(path.join(legacyUploadDir, previousFilename));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            console.error('Gagal menghapus bukti transfer lama.', error);
          }
        }
      } else {
        await hapusFotoTersimpan('bukti', previousFilename);
      }
    }

    let adminNotifikasiDibuat = false;
    try {
      const judulAdmin = isReupload
        ? 'Bukti transfer ulang menunggu verifikasi'
        : 'Bukti transfer menunggu verifikasi';
      const [notificationResult] = await pool.query<ResultSetHeader>(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         SELECT u.id_user, ?,
                CONCAT(?, ' untuk booking ', r.kode_booking, ' sudah diterima dan perlu diperiksa.'),
                'Pembayaran'
         FROM users u
         JOIN reservasi r ON r.id_reservasi = ?
         WHERE u.role = 'admin_kasir'`,
        [
          judulAdmin,
          isReupload ? 'Bukti pembayaran perbaikan' : 'Bukti pembayaran',
          idReservasi,
        ]
      );
      adminNotifikasiDibuat = notificationResult.affectedRows > 0;
    } catch (notificationError) {
      console.error('Gagal membuat notifikasi admin untuk bukti transfer:', notificationError);
    }

    if (adminNotifikasiDibuat) io.emit('notifikasi:updated');
    io.emit('booking:updated');
    void kirimWhatsAppKeAdmin(
      `[Admin Kitten Pet Care] *BUKTI TRANSFER ${isReupload ? 'ULANG ' : ''}MASUK*\nBooking ID #${idReservasi} menunggu verifikasi pembayaran segera.\n\nPeriksa sekarang:\n${tautanAplikasi('/admin/verifikasi-bayar')}`
    );
    res.json({
      message: isReupload
        ? 'Bukti pembayaran perbaikan berhasil diunggah dan menunggu verifikasi Admin/Kasir.'
        : 'Bukti pembayaran berhasil diunggah dan menunggu verifikasi Admin/Kasir.',
      bukti_transfer: `/api/reservasi/${idReservasi}/bukti`,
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
       ORDER BY FIELD(r.status_pembayaran, 'Menunggu Verifikasi', 'Menunggu Pembayaran', 'Lunas', 'Ditolak', 'Dibatalkan', 'Kadaluarsa'), r.created_at DESC`
    );
    res.json({
      data: rows.map((row) => ({
        ...row,
        bukti_transfer: row.bukti_transfer ? `/api/reservasi/${row.id_reservasi}/bukti` : null,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat antrean verifikasi.' });
  }
}

export async function getPerubahanJadwalMenunggu(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT p.id_perubahan_jadwal, p.id_reservasi, p.tanggal_awal, p.jam_awal,
              p.tanggal_baru, p.jam_baru, r.kode_booking, r.bukti_transfer,
              u.nama_lengkap AS nama_pelanggan, h.nama_hewan, l.nama_layanan
       FROM perubahan_jadwal_reservasi p
       JOIN reservasi r ON r.id_reservasi = p.id_reservasi
       JOIN users u ON u.id_user = p.id_user
       JOIN hewan h ON h.id_hewan = r.id_hewan
       JOIN layanan l ON l.id_layanan = r.id_layanan
       WHERE p.status = 'Menunggu Verifikasi'
       ORDER BY p.created_at ASC, p.id_perubahan_jadwal ASC`
    );
    res.json({
      data: rows.map((row) => ({
        ...row,
        bukti_transfer: row.bukti_transfer ? `/api/reservasi/${row.id_reservasi}/bukti` : null,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat permintaan perubahan jadwal.' });
  }
}

export async function verifikasiPerubahanJadwal(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idPerubahan = Number(req.params.id);
  const idAdmin = req.user!.id_user;
  const { keputusan, alasan_penolakan } = req.body as {
    keputusan?: 'Disetujui' | 'Ditolak';
    alasan_penolakan?: string;
  };
  if (
    !Number.isInteger(idPerubahan) ||
    idPerubahan <= 0 ||
    (keputusan !== 'Disetujui' && keputusan !== 'Ditolak')
  ) {
    res.status(400).json({ message: 'Keputusan perubahan jadwal tidak valid.' });
    return;
  }
  if (keputusan === 'Ditolak' && !(alasan_penolakan || '').trim()) {
    res.status(400).json({ message: 'Alasan penolakan wajib diisi.' });
    return;
  }

  let conn: PoolConnection;
  try {
    conn = await pool.getConnection();
  } catch {
    res.status(500).json({ message: 'Gagal membuka koneksi untuk memverifikasi perubahan jadwal.' });
    return;
  }

  try {
    await conn.beginTransaction();
    const [changeRows] = await conn.query<RowDataPacket[]>(
      `SELECT p.*, r.status_pembayaran, a.id_antrean, a.nomor_antrean, a.status_antrean, a.tanggal_antrean,
              a.jenis_antrean, r.kode_booking
       FROM perubahan_jadwal_reservasi p
       JOIN reservasi r ON r.id_reservasi = p.id_reservasi
       LEFT JOIN antrean a ON a.id_reservasi = r.id_reservasi
       WHERE p.id_perubahan_jadwal = ?
       LIMIT 1 FOR UPDATE`,
      [idPerubahan]
    );
    if (changeRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Permintaan perubahan jadwal tidak ditemukan.' });
      return;
    }
    const change = changeRows[0];
    if (change.status !== 'Menunggu Verifikasi') {
      await conn.rollback();
      res.status(409).json({ message: 'Permintaan perubahan jadwal sudah diproses.' });
      return;
    }
    if (keputusan === 'Disetujui') {
      if (change.status_pembayaran !== 'Lunas' || change.status_antrean !== 'Menunggu') {
        await conn.rollback();
        res.status(409).json({ message: 'Antrean booking sudah mulai diproses, jadwal tidak dapat diubah.' });
        return;
      }

      const tanggalBaru = formatTanggalDb(change.tanggal_baru);
      const jamBaru = String(change.jam_baru).slice(0, 5);
      if (`${tanggalBaru} ${jamBaru}:00` <= `${tanggalHariIniWib()} ${jamSekarangWib()}`) {
        await conn.rollback();
        res.status(409).json({ message: 'Jadwal yang diajukan sudah tiba atau terlewat.' });
        return;
      }
      const hariBaru = namaHariDariTanggal(tanggalBaru);
      const [slotRows] = await conn.query<RowDataPacket[]>(
        `SELECT id_slot, hari, jam_mulai, jam_selesai
         FROM jadwal_slot
         WHERE id_slot = ?
         LIMIT 1 FOR UPDATE`,
        [change.id_slot_baru]
      );
      if (
        slotRows.length === 0 ||
        String(slotRows[0].hari) !== hariBaru ||
        `${jamBaru}:00` < String(slotRows[0].jam_mulai) ||
        `${jamBaru}:00` >= String(slotRows[0].jam_selesai)
      ) {
        await conn.rollback();
        res.status(409).json({ message: 'Slot jadwal yang diajukan sudah tidak tersedia.' });
        return;
      }

      const [conflictRows] = await conn.query<RowDataPacket[]>(
        `SELECT kode_booking
         FROM reservasi
         WHERE tanggal_reservasi = ?
           AND status_pembayaran = 'Lunas'
           AND id_reservasi <> ?
           AND (
             (jam_reservasi IS NOT NULL AND HOUR(jam_reservasi) = ?)
             OR (jam_reservasi IS NULL AND id_slot = ?)
           )
         FOR UPDATE`,
        [tanggalBaru, change.id_reservasi, Number(jamBaru.slice(0, 2)), change.id_slot_baru]
      );
      if (conflictRows.length > 0) {
        await conn.rollback();
        res.status(409).json({
          code: 'SLOT_CONFLICT',
          message: `Slot pukul ${jamBaru} WIB telah dipakai booking terverifikasi lain.`,
        });
        return;
      }

      await conn.query(
        `UPDATE reservasi
         SET id_slot = ?, tanggal_reservasi = ?, jam_reservasi = ?
         WHERE id_reservasi = ?`,
        [change.id_slot_baru, tanggalBaru, `${jamBaru}:00`, change.id_reservasi]
      );

      const tanggalAntreanBaru = tanggalBaru;
      let nomorAntreanBaru = String(change.nomor_antrean || '');
      if (formatTanggalDb(change.tanggal_antrean) !== tanggalAntreanBaru) {
        nomorAntreanBaru = await terbitkanNomorAntrean(
          conn,
          tanggalAntreanBaru,
          change.jenis_antrean
        );
      }
      if (!change.id_antrean) {
        await conn.rollback();
        res.status(409).json({ message: 'Tiket antrean booking tidak ditemukan. Periksa booking secara manual.' });
        return;
      }
      await conn.query(
        `UPDATE antrean
         SET tanggal_antrean = ?, nomor_antrean = ?
         WHERE id_antrean = ? AND status_antrean = 'Menunggu'`,
        [tanggalAntreanBaru, nomorAntreanBaru, change.id_antrean]
      );
    }

    const alasan = keputusan === 'Ditolak' ? (alasan_penolakan || '').trim() : null;
    await conn.query(
      `UPDATE perubahan_jadwal_reservasi
       SET status = ?, alasan_penolakan = ?, id_admin = ?, processed_at = NOW()
       WHERE id_perubahan_jadwal = ? AND status = 'Menunggu Verifikasi'`,
      [keputusan, alasan, idAdmin, idPerubahan]
    );

    const tanggalAwal = formatTanggalDb(change.tanggal_awal).split('-').reverse().join('-');
    const tanggalBaruTampil = formatTanggalDb(change.tanggal_baru).split('-').reverse().join('-');
    const pesanPelanggan =
      keputusan === 'Disetujui'
        ? `Perubahan jadwal booking ${change.kode_booking} disetujui. Jadwal kunjunganmu sekarang ${tanggalBaruTampil} pukul ${String(change.jam_baru).slice(0, 5)} WIB.`
        : `Perubahan jadwal booking ${change.kode_booking} belum disetujui. Jadwal awal ${tanggalAwal} pukul ${String(change.jam_awal).slice(0, 5)} WIB tetap berlaku. Alasan: ${alasan}`;
    await conn.query(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       VALUES (?, ?, ?, 'Reservasi')`,
      [
        change.id_user,
        keputusan === 'Disetujui' ? 'Perubahan jadwal booking disetujui' : 'Perubahan jadwal booking ditolak',
        pesanPelanggan,
      ]
    );
    await conn.commit();
    void kirimWhatsAppKeUser(
      Number(change.id_user),
      `[Kitten Pet Care] ${pesanPelanggan}\n\nLihat status booking:\n${tautanAplikasi(`/pelanggan/status-booking?kode=${encodeURIComponent(change.kode_booking)}`)}`
    );
    io.emit('booking:updated');
    if (keputusan === 'Disetujui') io.emit('antrean:updated', { changed: true });
    io.emit('notifikasi:updated');
    res.json({
      message:
        keputusan === 'Disetujui'
          ? 'Perubahan jadwal disetujui. Jadwal booking dan tiket antrean sudah diperbarui.'
          : 'Perubahan jadwal ditolak. Jadwal awal booking tetap berlaku.',
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal memverifikasi perubahan jadwal.' });
  } finally {
    conn.release();
  }
}

// SD-07: Verifikasi Pembayaran & Penerbitan Tiket Antrean Dual Queue (DR/GR)
export async function verifikasiReservasi(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idReservasi = Number(req.params.id);
  const { keputusan, alasan_penolakan, lanjut_meski_bentrok, action } = req.body as {
    keputusan?: 'Lunas' | 'Ditolak';
    alasan_penolakan?: string;
    lanjut_meski_bentrok?: boolean;
    action?: 'hubungi_pelanggan';
  };

  if (
    action !== 'hubungi_pelanggan' &&
    keputusan !== 'Lunas' &&
    keputusan !== 'Ditolak'
  ) {
    res.status(400).json({ message: 'Keputusan harus Lunas atau Ditolak.' });
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [resRows] = await conn.query<RowDataPacket[]>(
      `SELECT r.*, u.no_telepon, l.nama_layanan, k.nama_kategori,
              js.jam_mulai AS jam_mulai_slot
       FROM reservasi r
       JOIN users u ON r.id_user = u.id_user
       JOIN layanan l ON r.id_layanan = l.id_layanan
       JOIN kategori k ON l.id_kategori = k.id_kategori
       JOIN jadwal_slot js ON js.id_slot = r.id_slot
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

    let slotKonflik: RowDataPacket[] = [];
    if (action === 'hubungi_pelanggan' || keputusan === 'Lunas') {
      const [slotRows] = await conn.query<RowDataPacket[]>(
        'SELECT id_slot FROM jadwal_slot WHERE id_slot = ? FOR UPDATE',
        [reservasi.id_slot]
      );
      if (slotRows.length === 0) {
        await conn.rollback();
        res.status(404).json({ message: 'Slot jadwal reservasi tidak ditemukan.' });
        return;
      }

      if (reservasi.jam_reservasi) {
        [slotKonflik] = await conn.query<RowDataPacket[]>(
          `SELECT kode_booking
           FROM reservasi
           WHERE tanggal_reservasi = ?
             AND status_pembayaran = 'Lunas'
             AND id_reservasi <> ?
             AND (
               (jam_reservasi IS NOT NULL AND HOUR(jam_reservasi) = ?)
               OR (jam_reservasi IS NULL AND id_slot = ?)
             )
           FOR UPDATE`,
          [
            reservasi.tanggal_reservasi,
            idReservasi,
            Number(String(reservasi.jam_reservasi).slice(0, 2)),
            reservasi.id_slot,
          ]
        );
      } else {
        [slotKonflik] = await conn.query<RowDataPacket[]>(
          `SELECT kode_booking
           FROM reservasi
           WHERE tanggal_reservasi = ?
             AND status_pembayaran = 'Lunas'
             AND id_reservasi <> ?
             AND id_slot = ?
           FOR UPDATE`,
          [reservasi.tanggal_reservasi, idReservasi, reservasi.id_slot]
        );
      }
    }

    if (action === 'hubungi_pelanggan') {
      if (slotKonflik.length === 0) {
        await conn.rollback();
        res.status(409).json({
          code: 'SLOT_CONFLICT_RESOLVED',
          message: 'Slot ini sudah tidak bentrok. Periksa kembali sebelum melanjutkan verifikasi.',
        });
        return;
      }

      const [tahun, bulan, hari] = formatTanggalDb(reservasi.tanggal_reservasi).split('-');
      const tanggalTampil = `${hari}-${bulan}-${tahun}`;
      const jamTampil = String(reservasi.jam_reservasi || '').slice(0, 5);
      const pesanNotifikasi =
        `Jadwal booking ${reservasi.kode_booking} pada ${tanggalTampil} pukul ${jamTampil} ` +
        'sudah terisi oleh reservasi yang lebih dulu diverifikasi. Silakan hubungi klinik untuk tindak lanjut.';
      const pesanWhatsApp =
        `Halo ${reservasi.nama_pelanggan || 'Pelanggan'}, jadwal booking ${reservasi.kode_booking} pada ` +
        `${tanggalTampil} pukul ${jamTampil} sudah terisi oleh reservasi yang lebih dulu diverifikasi. ` +
        'Silakan hubungi kami agar kami bantu menentukan langkah selanjutnya.';

      await conn.query(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         VALUES (?, 'Perlu konfirmasi jadwal booking', ?, 'Pembayaran')`,
        [reservasi.id_user, pesanNotifikasi]
      );
      await conn.commit();
      io.emit('notifikasi:updated');
      res.json({
        message: 'Notifikasi jadwal terkirim. WhatsApp pelanggan siap dibuka.',
        no_telepon: reservasi.no_telepon,
        pesan_whatsapp: pesanWhatsApp,
      });
      return;
    }

    if (keputusan === 'Lunas' && slotKonflik.length > 0 && lanjut_meski_bentrok !== true) {
      await conn.rollback();
      res.status(409).json({
        code: 'SLOT_CONFLICT',
        message: 'Slot ini sudah disetujui untuk reservasi lain pada jam yang sama.',
        konflik: slotKonflik.map((row) => row.kode_booking),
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
      const alasanClean =
        (alasan_penolakan || '').trim() || 'Nominal atau bukti transfer belum sesuai.';
      const pesanTolak =
        `Bukti transfer untuk ${reservasi.kode_booking} ditolak. ` +
        `Alasan: ${alasanClean} ` +
        'Silakan unggah ulang bukti pembayaran yang sesuai tanpa perlu membuat reservasi baru.';

      await conn.query(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         VALUES (?, 'Pembayaran Reservasi Ditolak', ?, 'Pembayaran')`,
        [reservasi.id_user, pesanTolak]
      );
      await conn.commit();
      void kirimWhatsApp(
        String(reservasi.no_telepon || ''),
        `[Kitten Pet Care] Pembayaran reservasi *${reservasi.kode_booking}* ditolak. Alasan: ${alasanClean}\n\nSilakan unggah ulang bukti pembayaran tanpa membuat reservasi baru:\n${tautanAplikasi(`/pelanggan/reservasi/${idReservasi}/bayar`)}`
      );
      io.emit('booking:updated');
      io.emit('notifikasi:updated');
      res.json({
        message: 'Pembayaran ditolak dan notifikasi terkirim. Pelanggan dapat mengunggah ulang bukti bayar tanpa membuat reservasi baru.',
      });
      return;
    }

    const isGrooming = String(reservasi.nama_kategori).toLowerCase().includes('grooming');
    const jenisAntrean = isGrooming ? 'grooming' : 'medis';
    const tanggalAntrean = formatTanggalDb(reservasi.tanggal_reservasi);

    const nomorAntrean = await terbitkanNomorAntrean(conn, tanggalAntrean, jenisAntrean);

    await conn.query(
      `INSERT INTO antrean (id_reservasi, id_user, id_hewan, nomor_antrean, jenis_antrean, tanggal_antrean, status_antrean)
       VALUES (?, ?, ?, ?, ?, ?, 'Menunggu')`,
      [idReservasi, reservasi.id_user, reservasi.id_hewan, nomorAntrean, jenisAntrean, tanggalAntrean]
    );

    const jamJadwal = String(reservasi.jam_reservasi || reservasi.jam_mulai_slot).slice(0, 5);
    const tanggalJadwalDb = formatTanggalDb(reservasi.tanggal_reservasi);
    const tanggalJadwal = tanggalJadwalDb.split('-').reverse().join('-');
    const waktuVerifikasi = jamSekarangWib().slice(0, 5);
    await conn.query(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       VALUES (?, 'Pembayaranmu sudah terverifikasi', ?, 'Antrean')`,
      [
        reservasi.id_user,
        pesanPembayaranTerverifikasi(
          reservasi.kode_booking,
          nomorAntrean,
          waktuVerifikasi,
          tanggalJadwal,
          jamJadwal,
          selisihMenitDariJadwal(reservasi.tanggal_reservasi, jamJadwal)
        ),
      ]
    );

    await conn.commit();
    void kirimWhatsApp(
      String(reservasi.no_telepon || ''),
      `[Kitten Pet Care] Pembayaran reservasi *${reservasi.kode_booking}* sudah lunas terverifikasi. Nomor antreanmu *${nomorAntrean}*. Sampai jumpa di klinik!\n\nPantau antrean live:\n${tautanAplikasi('/pelanggan/antrean')}`
    );
    io.emit('antrean:updated', { changed: true });
    io.emit('booking:updated');
    io.emit('notifikasi:updated');
    res.json({
      message: 'Pembayaran diverifikasi lunas dan tiket antrean diterbitkan.',
      nomor_antrean: nomorAntrean,
    });
  } catch (err) {
    await safeRollback(conn);
    res.status(500).json({ message: 'Gagal memverifikasi reservasi.' });
  } finally {
    conn.release();
  }
}

export async function batalkanReservasiSaya(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idUser = req.user!.id_user;
  const idReservasi = Number(req.params.id);
  const rawAlasan = typeof req.body?.alasan === 'string' ? req.body.alasan.trim() : '';
  if (!Number.isInteger(idReservasi) || idReservasi <= 0) {
    res.status(400).json({ message: 'ID booking tidak valid.' });
    return;
  }
  const alasan = (rawAlasan || 'Dibatalkan oleh pelanggan.').slice(0, 255);

  let conn: PoolConnection;
  try {
    conn = await pool.getConnection();
  } catch {
    res.status(500).json({ message: 'Gagal membuka koneksi untuk membatalkan booking.' });
    return;
  }

  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT r.id_reservasi, r.id_user, r.kode_booking, r.status_pembayaran,
              r.tanggal_reservasi, r.total_biaya,
              COALESCE(r.jam_reservasi, js.jam_mulai) AS jam_reservasi,
              u.nama_lengkap, u.no_telepon, h.nama_hewan, l.nama_layanan
       FROM reservasi r
       JOIN jadwal_slot js ON js.id_slot = r.id_slot
       JOIN users u ON u.id_user = r.id_user
       JOIN hewan h ON h.id_hewan = r.id_hewan
       JOIN layanan l ON l.id_layanan = r.id_layanan
       WHERE r.id_reservasi = ? AND r.id_user = ?
       LIMIT 1 FOR UPDATE`,
      [idReservasi, idUser]
    );

    if (rows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Booking tidak ditemukan.' });
      return;
    }

    const booking = rows[0];
    const statusSebelumnya = String(booking.status_pembayaran);
    if (statusSebelumnya === 'Lunas') {
      await conn.rollback();
      res.status(409).json({
        message: 'Booking yang sudah lunas tidak dapat dibatalkan sendiri. Silakan hubungi admin klinik untuk pembatalan atau penyesuaian jadwal.',
      });
      return;
    }
    if (statusSebelumnya === 'Dibatalkan' || statusSebelumnya === 'Kadaluarsa') {
      await conn.rollback();
      res.status(409).json({ message: 'Booking ini sudah dibatalkan sebelumnya.' });
      return;
    }
    if (!['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Ditolak'].includes(statusSebelumnya)) {
      await conn.rollback();
      res.status(409).json({ message: `Booking dengan status "${statusSebelumnya}" tidak dapat dibatalkan.` });
      return;
    }

    const [updateResult] = await conn.query<ResultSetHeader>(
      `UPDATE reservasi
       SET status_pembayaran = 'Dibatalkan',
           alasan_pembatalan = ?,
           dibatalkan_oleh = 'pelanggan',
           dibatalkan_pada = NOW()
       WHERE id_reservasi = ? AND id_user = ? AND status_pembayaran IN ('Menunggu Pembayaran', 'Menunggu Verifikasi', 'Ditolak')`,
      [alasan, idReservasi, idUser]
    );
    if (updateResult.affectedRows === 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Status booking baru saja berubah. Silakan muat ulang halaman.' });
      return;
    }

    const tanggalTampil = formatTanggalDb(booking.tanggal_reservasi).split('-').reverse().join('-');
    const jamTampil = String(booking.jam_reservasi || '').slice(0, 5);
    const catatanVerifikasi =
      statusSebelumnya === 'Menunggu Verifikasi'
        ? ' Bukti transfer sebelumnya tidak perlu diverifikasi lagi.'
        : '';

    await conn.query(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       VALUES (?, 'Booking dibatalkan', ?, 'Reservasi')`,
      [
        idUser,
        `Booking ${booking.kode_booking} (${booking.nama_hewan} · ${booking.nama_layanan}) untuk jadwal ${tanggalTampil} pukul ${jamTampil} WIB telah dibatalkan. Alasan: ${alasan}`,
      ]
    );

    const [adminNotif] = await conn.query<ResultSetHeader>(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       SELECT id_user, 'Booking dibatalkan pelanggan', ?, 'Reservasi'
       FROM users
       WHERE role = 'admin_kasir' AND status_aktif = TRUE`,
      [
        `Pelanggan ${booking.nama_lengkap} membatalkan booking ${booking.kode_booking} (${booking.nama_hewan} · ${tanggalTampil} ${jamTampil} WIB). Alasan: ${alasan}.${catatanVerifikasi}`,
      ]
    );

    await conn.commit();

    void kirimWhatsApp(
      String(booking.no_telepon || ''),
      `[Kitten Pet Care] Booking *${booking.kode_booking}* (${booking.nama_hewan} · ${booking.nama_layanan}) untuk jadwal ${tanggalTampil} pukul ${jamTampil} WIB telah *dibatalkan*.\nAlasan: ${alasan}\n\nLihat status booking:\n${tautanAplikasi(`/pelanggan/status-booking?kode=${encodeURIComponent(booking.kode_booking)}`)}`
    );
    void kirimWhatsAppKeAdmin(
      `[Admin Kitten Pet Care] *BOOKING DIBATALKAN PELANGGAN*\nKode: *${booking.kode_booking}*\nPelanggan: ${booking.nama_lengkap} (${booking.nama_hewan})\nJadwal: ${tanggalTampil} ${jamTampil} WIB\nStatus awal: ${statusSebelumnya}\nAlasan: ${alasan}${catatanVerifikasi ? `\nCatatan:${catatanVerifikasi}` : ''}\n\nCek daftar booking:\n${tautanAplikasi(`/admin/verifikasi-bayar?kode=${encodeURIComponent(booking.kode_booking)}`)}`
    );

    io.emit('booking:updated');
    io.emit('notifikasi:updated');
    if (adminNotif.affectedRows > 0) {
      res.json({ message: 'Booking berhasil dibatalkan dan notifikasi telah dikirim ke admin.' });
      return;
    }
    res.json({ message: 'Booking berhasil dibatalkan.' });
  } catch (err) {
    await safeRollback(conn);
    res.status(500).json({ message: 'Gagal membatalkan booking.' });
  } finally {
    conn.release();
  }
}

export async function batalkanReservasiAdmin(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idReservasi = Number(req.params.id);
  const rawAlasan = typeof req.body?.alasan === 'string' ? req.body.alasan.trim() : '';
  if (!Number.isInteger(idReservasi) || idReservasi <= 0) {
    res.status(400).json({ message: 'ID booking tidak valid.' });
    return;
  }
  if (rawAlasan.length < 3) {
    res.status(400).json({ message: 'Alasan pembatalan wajib diisi minimal 3 karakter.' });
    return;
  }
  const alasan = rawAlasan.slice(0, 255);

  let conn: PoolConnection;
  try {
    conn = await pool.getConnection();
  } catch {
    res.status(500).json({ message: 'Gagal membuka koneksi untuk membatalkan booking.' });
    return;
  }

  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT r.id_reservasi, r.id_user, r.kode_booking, r.status_pembayaran,
              r.tanggal_reservasi, r.total_biaya,
              COALESCE(r.jam_reservasi, js.jam_mulai) AS jam_reservasi,
              a.id_antrean, a.nomor_antrean, a.status_antrean,
              u.nama_lengkap, u.no_telepon, h.nama_hewan, l.nama_layanan
       FROM reservasi r
       JOIN jadwal_slot js ON js.id_slot = r.id_slot
       JOIN users u ON u.id_user = r.id_user
       JOIN hewan h ON h.id_hewan = r.id_hewan
       JOIN layanan l ON l.id_layanan = r.id_layanan
       LEFT JOIN antrean a ON a.id_reservasi = r.id_reservasi
       WHERE r.id_reservasi = ?
       LIMIT 1 FOR UPDATE`,
      [idReservasi]
    );

    if (rows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Booking tidak ditemukan.' });
      return;
    }

    const booking = rows[0];
    const statusSebelumnya = String(booking.status_pembayaran);
    if (statusSebelumnya === 'Dibatalkan' || statusSebelumnya === 'Kadaluarsa') {
      await conn.rollback();
      res.status(409).json({ message: 'Booking ini sudah dibatalkan sebelumnya.' });
      return;
    }

    const statusAntrean = booking.status_antrean ? String(booking.status_antrean) : null;
    if (statusAntrean && ['Dipanggil', 'Sedang Dilayani', 'Selesai'].includes(statusAntrean)) {
      await conn.rollback();
      res.status(409).json({
        message: `Booking dengan status antrean "${statusAntrean}" tidak dapat dibatalkan.`,
      });
      return;
    }

    const [updateResult] = await conn.query<ResultSetHeader>(
      `UPDATE reservasi
       SET status_pembayaran = 'Dibatalkan',
           alasan_pembatalan = ?,
           dibatalkan_oleh = 'admin',
           dibatalkan_pada = NOW()
       WHERE id_reservasi = ? AND status_pembayaran NOT IN ('Dibatalkan', 'Kadaluarsa')`,
      [alasan, idReservasi]
    );
    if (updateResult.affectedRows === 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Booking sudah dibatalkan oleh staf lain.' });
      return;
    }

    let queueCancelled = false;
    if (booking.id_antrean && statusAntrean && ['Menunggu', 'Dilewati'].includes(statusAntrean)) {
      const [queueRes] = await conn.query<ResultSetHeader>(
        `UPDATE antrean
         SET status_antrean = 'Dibatalkan'
         WHERE id_antrean = ? AND status_antrean IN ('Menunggu', 'Dilewati')`,
        [booking.id_antrean]
      );
      queueCancelled = queueRes.affectedRows > 0;
    }

    await conn.query(
      `UPDATE perubahan_jadwal_reservasi
       SET status = 'Ditolak',
           alasan_penolakan = 'Booking dibatalkan oleh admin.',
           id_admin = ?,
           processed_at = NOW()
       WHERE id_reservasi = ? AND status = 'Menunggu Verifikasi'`,
      [req.user!.id_user, idReservasi]
    );

    const tanggalTampil = formatTanggalDb(booking.tanggal_reservasi).split('-').reverse().join('-');
    const jamTampil = String(booking.jam_reservasi || '').slice(0, 5);
    const refundNote =
      statusSebelumnya === 'Lunas'
        ? ' Karena pembayaran sudah lunas, silakan hubungi klinik untuk proses refund atau penjadwalan ulang.'
        : '';

    const pesanPelanggan =
      `Booking ${booking.kode_booking} (${booking.nama_hewan} · ${booking.nama_layanan}) untuk jadwal ` +
      `${tanggalTampil} pukul ${jamTampil} WIB dibatalkan oleh admin klinik. Alasan: ${alasan}.${refundNote}`;

    await conn.query(
      `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
       VALUES (?, 'Booking dibatalkan oleh admin', ?, 'Reservasi')`,
      [booking.id_user, pesanPelanggan]
    );

    await conn.commit();

    void kirimWhatsApp(
      String(booking.no_telepon || ''),
      `[Kitten Pet Care] *BOOKING DIBATALKAN*\nBooking *${booking.kode_booking}* (${booking.nama_hewan} · ${booking.nama_layanan}) untuk jadwal ${tanggalTampil} pukul ${jamTampil} WIB dibatalkan oleh admin klinik.\nAlasan: ${alasan}${refundNote ? `\n\n${refundNote.trim()}` : ''}\n\nLihat status booking:\n${tautanAplikasi(`/pelanggan/status-booking?kode=${encodeURIComponent(booking.kode_booking)}`)}`
    );

    if (queueCancelled) io.emit('antrean:updated', { changed: true });
    io.emit('booking:updated');
    io.emit('notifikasi:updated');
    res.json({
      message: queueCancelled
        ? 'Booking dan tiket antrean dibatalkan. Notifikasi WhatsApp telah dikirim ke pelanggan.'
        : 'Booking dibatalkan. Notifikasi WhatsApp telah dikirim ke pelanggan.',
    });
  } catch (err) {
    await safeRollback(conn);
    res.status(500).json({ message: 'Gagal membatalkan booking.' });
  } finally {
    conn.release();
  }
}

