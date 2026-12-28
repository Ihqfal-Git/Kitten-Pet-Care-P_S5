import crypto from 'crypto';
import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { Server as SocketIOServer } from 'socket.io';
import { kirimWhatsAppKeAdmin, kirimWhatsAppKeUser, tautanAplikasi } from '../utils/whatsapp';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { hapusFotoUnggahan, privateImagePath } from '../middlewares/imageUpload';

const METODE_VALID = new Set(['Bayar di Klinik', 'Transfer', 'QRIS']);
const MAX_NOTE_LENGTH = 500;

interface PesananRow extends RowDataPacket {
  id_pesanan: number;
  kode_pesanan: string;
  id_user: number;
  metode_pembayaran: 'Bayar di Klinik' | 'Transfer' | 'QRIS';
  status_pesanan:
    | 'Menunggu Pembayaran'
    | 'Menunggu Verifikasi'
    | 'Diproses'
    | 'Siap Diambil'
    | 'Selesai'
    | 'Ditolak'
    | 'Dibatalkan';
  total_tagihan: string | number;
  catatan_pelanggan: string | null;
  bukti_transfer: string | null;
  bank_pengirim: string | null;
  nominal_transfer: string | number | null;
  pesan_penolakan: string | null;
  created_at: string;
  updated_at: string;
  nama_pelanggan?: string;
  no_telepon?: string;
}

interface DetailRow extends RowDataPacket {
  id_detail_pesanan: number;
  id_pesanan: number;
  id_produk: number;
  nama_produk: string;
  satuan: string;
  jumlah: number;
  harga_satuan: string | number;
  subtotal: string | number;
  foto_produk?: string | null;
}

function generateKodePesanan(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${y}${m}${d}-${rand}`;
}

async function attachDetails(rows: PesananRow[]): Promise<Array<PesananRow & { items: DetailRow[] }>> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id_pesanan);
  const placeholders = ids.map(() => '?').join(',');
  const [details] = await pool.query<DetailRow[]>(
    `SELECT d.id_detail_pesanan, d.id_pesanan, d.id_produk, d.nama_produk, d.satuan,
            d.jumlah, d.harga_satuan, d.subtotal, p.foto_produk
     FROM detail_pesanan_produk d
     LEFT JOIN produk p ON p.id_produk = d.id_produk
     WHERE d.id_pesanan IN (${placeholders})
     ORDER BY d.id_detail_pesanan ASC`,
    ids
  );

  const grouped = new Map<number, DetailRow[]>();
  for (const d of details) {
    const list = grouped.get(d.id_pesanan) || [];
    list.push(d);
    grouped.set(d.id_pesanan, list);
  }

  return rows.map((r) => ({
    ...r,
    total_tagihan: Number(r.total_tagihan),
    nominal_transfer: r.nominal_transfer === null ? null : Number(r.nominal_transfer),
    items: (grouped.get(r.id_pesanan) || []).map((item) => ({
      ...item,
      harga_satuan: Number(item.harga_satuan),
      subtotal: Number(item.subtotal),
    })),
  }));
}

async function notifyUser(
  io: SocketIOServer,
  idUser: number,
  judul: string,
  pesan: string,
  tipe = 'pesanan'
): Promise<void> {
  try {
    await pool.query(
      'INSERT INTO notifikasi (id_user, judul, pesan, tipe) VALUES (?, ?, ?, ?)',
      [idUser, judul, pesan, tipe]
    );
    io.emit('notifikasi:baru', { id_user: idUser, judul, pesan, tipe });
  } catch (err) {
    console.error('Gagal mengirim notifikasi pesanan:', err);
  }
}

async function notifyAdmins(
  io: SocketIOServer,
  judul: string,
  pesan: string,
  tipe = 'pesanan'
): Promise<void> {
  try {
    const [admins] = await pool.query<RowDataPacket[]>(
      "SELECT id_user FROM users WHERE role = 'admin_kasir' AND status_aktif = 1"
    );
    for (const admin of admins) {
      await notifyUser(io, Number(admin.id_user), judul, pesan, tipe);
    }
  } catch (err) {
    console.error('Gagal mengirim notifikasi pesanan ke admin:', err);
  }
}

export async function createPesananProduk(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idUser = req.user!.id_user;
  const body = (req.body ?? {}) as {
    items?: Array<{ id_produk?: unknown; jumlah?: unknown }>;
    metode_pembayaran?: unknown;
    catatan_pelanggan?: unknown;
  };

  if (!Array.isArray(body.items) || body.items.length === 0) {
    res.status(400).json({ message: 'Keranjang pesanan masih kosong.' });
    return;
  }

  const metodeRaw = typeof body.metode_pembayaran === 'string' ? body.metode_pembayaran.trim() : 'Bayar di Klinik';
  if (!METODE_VALID.has(metodeRaw)) {
    res.status(400).json({ message: 'Metode pembayaran tidak valid.' });
    return;
  }
  const metode = metodeRaw as 'Bayar di Klinik' | 'Transfer' | 'QRIS';
  const catatan =
    typeof body.catatan_pelanggan === 'string' && body.catatan_pelanggan.trim()
      ? body.catatan_pelanggan.trim().slice(0, MAX_NOTE_LENGTH)
      : null;

  // Gabungkan duplikat id_produk di sisi server
  const qtyByProduct = new Map<number, number>();
  for (const raw of body.items) {
    const idProduk = Number(raw?.id_produk);
    const jumlah = Number(raw?.jumlah);
    if (!Number.isInteger(idProduk) || idProduk <= 0 || !Number.isInteger(jumlah) || jumlah <= 0 || jumlah > 99) {
      res.status(400).json({ message: 'Jumlah produk dalam keranjang tidak valid (1-99).' });
      return;
    }
    qtyByProduct.set(idProduk, (qtyByProduct.get(idProduk) || 0) + jumlah);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    let totalTagihan = 0;
    const lockedItems: Array<{
      id_produk: number;
      nama_produk: string;
      satuan: string;
      jumlah: number;
      harga_satuan: number;
      subtotal: number;
    }> = [];

    // Sort id_produk to avoid deadlocks on concurrent checkouts
    const sortedIds = [...qtyByProduct.keys()].sort((a, b) => a - b);
    for (const idProduk of sortedIds) {
      const jumlah = qtyByProduct.get(idProduk)!;
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT id_produk, nama_produk, harga_jual, stok, satuan, status_aktif
         FROM produk WHERE id_produk = ? FOR UPDATE`,
        [idProduk]
      );
      if (rows.length === 0 || !rows[0].status_aktif) {
        await connection.rollback();
        res.status(400).json({ message: 'Salah satu produk tidak ditemukan atau sudah nonaktif.' });
        return;
      }
      const produk = rows[0];
      const stokTersedia = Number(produk.stok);
      if (stokTersedia < jumlah) {
        await connection.rollback();
        res.status(409).json({
          message: `Stok "${produk.nama_produk}" tidak mencukupi (tersisa ${stokTersedia} ${produk.satuan}).`,
        });
        return;
      }

      const hargaSatuan = Number(produk.harga_jual);
      const subtotal = hargaSatuan * jumlah;
      totalTagihan += subtotal;

      await connection.query('UPDATE produk SET stok = stok - ? WHERE id_produk = ?', [jumlah, idProduk]);

      lockedItems.push({
        id_produk: idProduk,
        nama_produk: String(produk.nama_produk),
        satuan: String(produk.satuan || 'pcs'),
        jumlah,
        harga_satuan: hargaSatuan,
        subtotal,
      });
    }

    const kodePesanan = generateKodePesanan();
    const statusAwal = metode === 'Bayar di Klinik' ? 'Diproses' : 'Menunggu Pembayaran';

    const [insertRes] = await connection.query<ResultSetHeader>(
      `INSERT INTO pesanan_produk
       (kode_pesanan, id_user, metode_pembayaran, status_pesanan, total_tagihan, catatan_pelanggan)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [kodePesanan, idUser, metode, statusAwal, totalTagihan, catatan]
    );
    const idPesanan = insertRes.insertId;

    for (const item of lockedItems) {
      await connection.query(
        `INSERT INTO detail_pesanan_produk
         (id_pesanan, id_produk, nama_produk, satuan, jumlah, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [idPesanan, item.id_produk, item.nama_produk, item.satuan, item.jumlah, item.harga_satuan, item.subtotal]
      );
    }

    await connection.commit();

    io.emit('pesanan:updated', { id_pesanan: idPesanan, status_pesanan: statusAwal });
    io.emit('katalog:updated');
    await notifyAdmins(
      io,
      'Pesanan Produk Baru',
      `Pesanan ${kodePesanan} (${metode}) senilai Rp ${totalTagihan.toLocaleString('id-ID')} masuk untuk diambil di klinik.`,
      'pesanan'
    );

    const [createdRows] = await pool.query<PesananRow[]>(
      'SELECT * FROM pesanan_produk WHERE id_pesanan = ? LIMIT 1',
      [idPesanan]
    );
    const [enriched] = await attachDetails(createdRows);
    res.status(201).json({
      message:
        metode === 'Bayar di Klinik'
          ? 'Pesanan berhasil dibuat! Admin sedang menyiapkan barang untuk diambil di klinik.'
          : 'Pesanan berhasil dibuat! Silakan unggah bukti pembayaran agar pesanan diproses.',
      data: enriched,
    });
  } catch (err) {
    await connection.rollback();
    console.error('Gagal membuat pesanan produk:', err);
    res.status(500).json({ message: 'Gagal membuat pesanan produk.' });
  } finally {
    connection.release();
  }
}

export async function getPesananSaya(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const [rows] = await pool.query<PesananRow[]>(
    `SELECT * FROM pesanan_produk
     WHERE id_user = ?
     ORDER BY created_at DESC, id_pesanan DESC
     LIMIT 100`,
    [idUser]
  );
  const data = await attachDetails(rows);
  res.json({ data });
}

export async function uploadBuktiPesanan(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idUser = req.user!.id_user;
  const idPesanan = Number(req.params.id);
  const file = req.file;
  if (!Number.isInteger(idPesanan) || idPesanan <= 0) {
    await hapusFotoUnggahan(file);
    res.status(400).json({ message: 'ID pesanan tidak valid.' });
    return;
  }
  if (!file) {
    res.status(400).json({ message: 'Silakan pilih file foto bukti pembayaran.' });
    return;
  }

  const bankPengirim = typeof req.body?.bank_pengirim === 'string' ? req.body.bank_pengirim.trim().slice(0, 80) : null;
  const nominalRaw = req.body?.nominal_transfer ? Number(req.body.nominal_transfer) : null;
  const nominalTransfer = nominalRaw !== null && Number.isFinite(nominalRaw) && nominalRaw > 0 ? nominalRaw : null;

  try {
    const [rows] = await pool.query<PesananRow[]>(
      'SELECT * FROM pesanan_produk WHERE id_pesanan = ? AND id_user = ? LIMIT 1',
      [idPesanan, idUser]
    );
    if (rows.length === 0) {
      await hapusFotoUnggahan(file);
      res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
      return;
    }
    const order = rows[0];
    if (order.status_pesanan !== 'Menunggu Pembayaran' && order.status_pesanan !== 'Ditolak') {
      await hapusFotoUnggahan(file);
      res.status(400).json({ message: 'Pesanan ini tidak memerlukan unggah bukti pembayaran.' });
      return;
    }

    await pool.query(
      `UPDATE pesanan_produk
       SET bukti_transfer = ?, bank_pengirim = ?, nominal_transfer = ?,
           status_pesanan = 'Menunggu Verifikasi', pesan_penolakan = NULL
       WHERE id_pesanan = ?`,
      [file.filename, bankPengirim || null, nominalTransfer ?? Number(order.total_tagihan), idPesanan]
    );

    io.emit('pesanan:updated', { id_pesanan: idPesanan, status_pesanan: 'Menunggu Verifikasi' });
    await notifyAdmins(
      io,
      'Bukti Bayar Pesanan Masuk',
      `Bukti pembayaran untuk pesanan ${order.kode_pesanan} menunggu verifikasi admin.`,
      'pesanan'
    );
    void kirimWhatsAppKeAdmin(
      `[Admin Kitten Pet Care] *BUKTI BAYAR PESANAN*\nPesanan *${order.kode_pesanan}* menunggu verifikasi pembayaran segera.\n\nPeriksa pesanan:\n${tautanAplikasi('/admin/pesanan')}`
    );

    res.json({ message: 'Bukti pembayaran berhasil diunggah dan menunggu verifikasi admin.' });
  } catch (err) {
    await hapusFotoUnggahan(file);
    console.error('Gagal mengunggah bukti pesanan:', err);
    res.status(500).json({ message: 'Gagal menyimpan bukti pembayaran pesanan.' });
  }
}

export async function getBuktiPesanan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idPesanan = Number(req.params.id);
  if (!Number.isInteger(idPesanan) || idPesanan <= 0) {
    res.status(400).json({ message: 'ID pesanan tidak valid.' });
    return;
  }

  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT id_user, bukti_transfer FROM pesanan_produk WHERE id_pesanan = ? LIMIT 1',
    [idPesanan]
  );
  if (rows.length === 0 || !rows[0].bukti_transfer) {
    res.status(404).json({ message: 'Bukti pembayaran pesanan tidak ditemukan.' });
    return;
  }
  if (req.user?.role === 'pelanggan' && Number(rows[0].id_user) !== req.user.id_user) {
    res.status(403).json({ message: 'Bukti ini bukan milik akun Anda.' });
    return;
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(privateImagePath('bukti_pesanan', String(rows[0].bukti_transfer)), (error) => {
    if (error && !res.headersSent) res.status(404).json({ message: 'File bukti pembayaran tidak ditemukan.' });
  });
}

export async function batalkanPesananSaya(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idUser = req.user!.id_user;
  const idPesanan = Number(req.params.id);
  if (!Number.isInteger(idPesanan) || idPesanan <= 0) {
    res.status(400).json({ message: 'ID pesanan tidak valid.' });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query<PesananRow[]>(
      'SELECT * FROM pesanan_produk WHERE id_pesanan = ? AND id_user = ? FOR UPDATE',
      [idPesanan, idUser]
    );
    if (rows.length === 0) {
      await connection.rollback();
      res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
      return;
    }
    const order = rows[0];
    if (
      order.status_pesanan !== 'Menunggu Pembayaran' &&
      order.status_pesanan !== 'Ditolak' &&
      !(order.metode_pembayaran === 'Bayar di Klinik' && order.status_pesanan === 'Diproses')
    ) {
      await connection.rollback();
      res.status(400).json({ message: 'Pesanan yang sudah diproses/siap diambil tidak bisa dibatalkan sendiri.' });
      return;
    }

    const [items] = await connection.query<DetailRow[]>(
      'SELECT id_produk, jumlah FROM detail_pesanan_produk WHERE id_pesanan = ?',
      [idPesanan]
    );
    for (const item of items) {
      await connection.query('UPDATE produk SET stok = stok + ? WHERE id_produk = ?', [item.jumlah, item.id_produk]);
    }
    await connection.query(
      "UPDATE pesanan_produk SET status_pesanan = 'Dibatalkan' WHERE id_pesanan = ?",
      [idPesanan]
    );

    await connection.commit();
    io.emit('pesanan:updated', { id_pesanan: idPesanan, status_pesanan: 'Dibatalkan' });
    io.emit('katalog:updated');
    res.json({ message: 'Pesanan dibatalkan dan stok produk telah dikembalikan.' });
  } catch (err) {
    await connection.rollback();
    console.error('Gagal membatalkan pesanan:', err);
    res.status(500).json({ message: 'Gagal membatalkan pesanan.' });
  } finally {
    connection.release();
  }
}

export async function getPesananAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const where = statusFilter && statusFilter !== 'Semua' ? 'WHERE p.status_pesanan = ?' : '';
  const params = statusFilter && statusFilter !== 'Semua' ? [statusFilter] : [];

  const [rows] = await pool.query<PesananRow[]>(
    `SELECT p.*, u.nama_lengkap AS nama_pelanggan, u.no_telepon
     FROM pesanan_produk p
     JOIN users u ON u.id_user = p.id_user
     ${where}
     ORDER BY FIELD(p.status_pesanan, 'Menunggu Verifikasi', 'Diproses', 'Siap Diambil', 'Menunggu Pembayaran', 'Ditolak', 'Selesai', 'Dibatalkan'),
              p.created_at DESC
     LIMIT 150`,
    params
  );
  const data = await attachDetails(rows);
  res.json({ data });
}

export async function updateStatusPesananAdmin(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idAdmin = req.user!.id_user;
  const idPesanan = Number(req.params.id);
  const statusBaru = typeof req.body?.status_pesanan === 'string' ? req.body.status_pesanan.trim() : '';
  const pesanPenolakan =
    typeof req.body?.pesan_penolakan === 'string' && req.body.pesan_penolakan.trim()
      ? req.body.pesan_penolakan.trim().slice(0, 400)
      : null;

  const ALLOWED_TARGETS = new Set(['Diproses', 'Siap Diambil', 'Selesai', 'Ditolak', 'Dibatalkan']);
  if (!Number.isInteger(idPesanan) || idPesanan <= 0 || !ALLOWED_TARGETS.has(statusBaru)) {
    res.status(400).json({ message: 'Status pesanan tidak valid.' });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query<PesananRow[]>(
      'SELECT * FROM pesanan_produk WHERE id_pesanan = ? FOR UPDATE',
      [idPesanan]
    );
    if (rows.length === 0) {
      await connection.rollback();
      res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const order = rows[0];
    if (order.status_pesanan === 'Selesai' || order.status_pesanan === 'Dibatalkan') {
      await connection.rollback();
      res.status(400).json({ message: `Pesanan berstatus "${order.status_pesanan}" tidak dapat diubah lagi.` });
      return;
    }

    // Jika dibatalkan oleh admin, kembalikan stok produk
    if (statusBaru === 'Dibatalkan') {
      const [items] = await connection.query<DetailRow[]>(
        'SELECT id_produk, jumlah FROM detail_pesanan_produk WHERE id_pesanan = ?',
        [idPesanan]
      );
      for (const item of items) {
        await connection.query('UPDATE produk SET stok = stok + ? WHERE id_produk = ?', [item.jumlah, item.id_produk]);
      }
    }

    // Jika selesai, catat ke tabel transaksi agar masuk Laporan Omset & Riwayat
    if (statusBaru === 'Selesai') {
      const [existingTrx] = await connection.query<RowDataPacket[]>(
        'SELECT id_transaksi FROM transaksi WHERE kode_transaksi = ? LIMIT 1',
        [order.kode_pesanan]
      );
      if (existingTrx.length === 0) {
        const metodeTrx = order.metode_pembayaran === 'Bayar di Klinik' ? 'Tunai' : order.metode_pembayaran;
        const total = Number(order.total_tagihan);
        const [trxRes] = await connection.query<ResultSetHeader>(
          `INSERT INTO transaksi
           (kode_transaksi, id_user_pelanggan, id_user_kasir, tanggal_transaksi, total_tagihan, uang_dibayar, kembalian, metode_pembayaran, status_pembayaran)
           VALUES (?, ?, ?, NOW(), ?, ?, 0, ?, 'Lunas')`,
          [order.kode_pesanan, order.id_user, idAdmin, total, total, metodeTrx]
        );
        const [items] = await connection.query<DetailRow[]>(
          'SELECT id_produk, jumlah, harga_satuan, subtotal FROM detail_pesanan_produk WHERE id_pesanan = ?',
          [idPesanan]
        );
        for (const item of items) {
          await connection.query(
            `INSERT INTO detail_transaksi (id_transaksi, id_produk, jumlah, harga_satuan, subtotal)
             VALUES (?, ?, ?, ?, ?)`,
            [trxRes.insertId, item.id_produk, item.jumlah, item.harga_satuan, item.subtotal]
          );
        }
      }
    }

    await connection.query(
      'UPDATE pesanan_produk SET status_pesanan = ?, pesan_penolakan = ?, id_user_admin = ? WHERE id_pesanan = ?',
      [statusBaru, statusBaru === 'Ditolak' ? pesanPenolakan || 'Bukti pembayaran perlu diperbaiki.' : null, idAdmin, idPesanan]
    );

    await connection.commit();
    io.emit('pesanan:updated', { id_pesanan: idPesanan, status_pesanan: statusBaru });
    if (statusBaru === 'Dibatalkan') io.emit('katalog:updated');

    const pesanNotif =
      statusBaru === 'Siap Diambil'
        ? `Pesanan ${order.kode_pesanan} sudah siap diambil di klinik!`
        : statusBaru === 'Selesai'
          ? `Terima kasih! Pesanan ${order.kode_pesanan} telah selesai diambil.`
          : statusBaru === 'Diproses'
            ? `Pembayaran/pesanan ${order.kode_pesanan} dikonfirmasi dan sedang disiapkan.`
            : statusBaru === 'Ditolak'
              ? `Bukti bayar ${order.kode_pesanan} ditolak. ${pesanPenolakan || 'Silakan unggah ulang bukti pembayaran.'}`
              : `Pesanan ${order.kode_pesanan} dibatalkan oleh admin.`;

    await notifyUser(io, Number(order.id_user), `Pesanan ${statusBaru}`, pesanNotif, 'pesanan');
    if (['Diproses', 'Siap Diambil', 'Ditolak', 'Dibatalkan'].includes(statusBaru)) {
      void kirimWhatsAppKeUser(
        Number(order.id_user),
        `[Kitten Pet Care] ${pesanNotif}\n\nLihat pesanan:\n${tautanAplikasi('/pelanggan/katalog')}`
      );
    }

    res.json({ message: `Status pesanan diperbarui menjadi "${statusBaru}".` });
  } catch (err) {
    await connection.rollback();
    console.error('Gagal memperbarui status pesanan:', err);
    res.status(500).json({ message: 'Gagal memperbarui status pesanan.' });
  } finally {
    connection.release();
  }
}
