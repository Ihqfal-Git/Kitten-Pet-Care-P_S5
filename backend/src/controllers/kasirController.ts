import crypto from 'crypto';
import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { tanggalHariIniWib } from '../utils/tanggal';

interface ItemBelanja {
  id_layanan?: number | null;
  id_produk?: number | null;
  jumlah: number;
  harga_satuan?: number;
}

interface ItemTerhitung {
  id_layanan: number | null;
  id_produk: number | null;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
}

const METODE_PEMBAYARAN_VALID = ['Tunai', 'Transfer', 'QRIS', 'Debit'] as const;

// SD-10: Transaksi Kasir POS & Pemotongan Stok Otomatis (Mendukung Non-Member & Auto-Deduct Reservasi Lunas)
export async function prosesTransaksiPOS(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idKasir = req.user!.id_user;
  const { id_user_pelanggan, id_pelayanan, id_reservasi, uang_dibayar, metode_pembayaran, items } = req.body as {
    id_user_pelanggan?: number | null;
    id_pelayanan?: number | null;
    id_reservasi?: number | null;
    uang_dibayar: number;
    metode_pembayaran: 'Tunai' | 'Transfer' | 'QRIS' | 'Debit';
    items: ItemBelanja[];
  };

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ message: 'Daftar item transaksi tidak boleh kosong.' });
    return;
  }

  const metode = metode_pembayaran || 'Tunai';
  if (!METODE_PEMBAYARAN_VALID.includes(metode)) {
    res.status(400).json({ message: 'Metode pembayaran tidak valid.' });
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Reservasi Lunas yang ditautkan tidak ditagih ulang di POS; item `items` hanya tagihan tambahan.
    let pelangganId: number | null = id_user_pelanggan || null;
    const idReservasi = id_reservasi ? Number(id_reservasi) : null;
    if (idReservasi) {
      const [resRows] = await conn.query<RowDataPacket[]>(
        `SELECT id_reservasi, id_user, kode_booking, status_pembayaran
         FROM reservasi WHERE id_reservasi = ? LIMIT 1 FOR UPDATE`,
        [idReservasi]
      );
      if (resRows.length === 0) {
        await conn.rollback();
        res.status(404).json({ message: 'Reservasi yang ditautkan tidak ditemukan.' });
        return;
      }
      if (resRows[0].status_pembayaran !== 'Lunas') {
        await conn.rollback();
        res.status(409).json({
          message: `Reservasi ${resRows[0].kode_booking} belum berstatus Lunas (saat ini: ${resRows[0].status_pembayaran}).`,
        });
        return;
      }
      const [trxDipakai] = await conn.query<RowDataPacket[]>(
        'SELECT id_transaksi FROM transaksi WHERE id_reservasi = ? LIMIT 1',
        [idReservasi]
      );
      if (trxDipakai.length > 0) {
        await conn.rollback();
        res.status(409).json({ message: `Reservasi ${resRows[0].kode_booking} sudah pernah ditautkan ke transaksi kasir.` });
        return;
      }
      pelangganId = Number(resRows[0].id_user);
    }

    // Harga dan subtotal selalu diambil dari database, bukan dari body request.
    const itemTerhitung: ItemTerhitung[] = [];
    let totalTagihan = 0;

    for (const item of items) {
      const jumlah = Number(item.jumlah);
      if (!Number.isInteger(jumlah) || jumlah <= 0) {
        await conn.rollback();
        res.status(400).json({ message: 'Jumlah setiap item harus bilangan bulat positif.' });
        return;
      }

      const idProduk = item.id_produk ? Number(item.id_produk) : null;
      const idLayanan = item.id_layanan ? Number(item.id_layanan) : null;
      if ((idProduk && idLayanan) || (!idProduk && !idLayanan)) {
        await conn.rollback();
        res.status(400).json({ message: 'Setiap item harus berupa tepat satu produk atau satu layanan.' });
        return;
      }

      let hargaSatuan: number;
      if (idProduk) {
        const [prodRows] = await conn.query<RowDataPacket[]>(
          'SELECT stok, nama_produk, harga_jual, status_aktif FROM produk WHERE id_produk = ? FOR UPDATE',
          [idProduk]
        );
        if (prodRows.length === 0 || !prodRows[0].status_aktif) {
          await conn.rollback();
          res.status(404).json({ message: `Produk dengan ID ${idProduk} tidak ditemukan atau tidak aktif.` });
          return;
        }
        if (Number(prodRows[0].stok) < jumlah) {
          await conn.rollback();
          res.status(409).json({
            message: `Stok produk ${prodRows[0].nama_produk} tidak mencukupi (sisa ${prodRows[0].stok}).`,
          });
          return;
        }
        hargaSatuan = Number(prodRows[0].harga_jual);
        await conn.query('UPDATE produk SET stok = stok - ? WHERE id_produk = ?', [jumlah, idProduk]);
      } else {
        const [layRows] = await conn.query<RowDataPacket[]>(
          'SELECT nama_layanan, tarif, status_aktif FROM layanan WHERE id_layanan = ? LIMIT 1',
          [idLayanan]
        );
        if (layRows.length === 0 || !layRows[0].status_aktif) {
          await conn.rollback();
          res.status(404).json({ message: `Layanan dengan ID ${idLayanan} tidak ditemukan atau tidak aktif.` });
          return;
        }
        hargaSatuan = Number(layRows[0].tarif);
      }

      const subtotal = Math.round(jumlah * hargaSatuan * 100) / 100;
      totalTagihan = Math.round((totalTagihan + subtotal) * 100) / 100;
      itemTerhitung.push({ id_layanan: idLayanan, id_produk: idProduk, jumlah, harga_satuan: hargaSatuan, subtotal });
    }

    if (pelangganId) {
      const [userRows] = await conn.query<RowDataPacket[]>(
        'SELECT id_user FROM users WHERE id_user = ? LIMIT 1',
        [pelangganId]
      );
      if (userRows.length === 0) {
        await conn.rollback();
        res.status(404).json({ message: 'Data pelanggan tidak ditemukan.' });
        return;
      }
    }

    if (id_pelayanan) {
      const [pelRows] = await conn.query<RowDataPacket[]>(
        'SELECT id_pelayanan FROM pelayanan WHERE id_pelayanan = ? LIMIT 1',
        [id_pelayanan]
      );
      if (pelRows.length === 0) {
        await conn.rollback();
        res.status(404).json({ message: 'Data pelayanan tidak ditemukan.' });
        return;
      }
    }

    const dibayar = Number(uang_dibayar);
    if (!Number.isFinite(dibayar) || dibayar < totalTagihan) {
      await conn.rollback();
      res.status(400).json({ message: 'Nominal uang dibayar kurang dari total tagihan.' });
      return;
    }

    const kembalian = Math.round((dibayar - totalTagihan) * 100) / 100;
    const kodeTransaksi = `TRX-${tanggalHariIniWib().replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const [trxResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO transaksi
       (kode_transaksi, id_user_pelanggan, id_user_kasir, id_pelayanan, id_reservasi, total_tagihan, uang_dibayar, kembalian, metode_pembayaran, status_pembayaran)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Lunas')`,
      [
        kodeTransaksi,
        pelangganId,
        idKasir,
        id_pelayanan || null,
        idReservasi,
        totalTagihan,
        dibayar,
        kembalian,
        metode,
      ]
    );

    const idTransaksi = trxResult.insertId;
    for (const item of itemTerhitung) {
      await conn.query(
        `INSERT INTO detail_transaksi (id_transaksi, id_layanan, id_produk, jumlah, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [idTransaksi, item.id_layanan, item.id_produk, item.jumlah, item.harga_satuan, item.subtotal]
      );
    }

    if (pelangganId) {
      await conn.query('UPDATE users SET total_kunjungan = total_kunjungan + 1 WHERE id_user = ?', [
        pelangganId,
      ]);
    }

    await conn.commit();
    res.status(201).json({
      message: 'Transaksi kasir POS berhasil dicatat.',
      data: {
        id_transaksi: idTransaksi,
        kode_transaksi: kodeTransaksi,
        total_tagihan: totalTagihan,
        uang_dibayar: dibayar,
        kembalian,
      },
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal memproses transaksi kasir POS.' });
  } finally {
    conn.release();
  }
}

// SD-11: Akses Riwayat Pelayanan & Kuitansi Pelanggan
export async function getRiwayatPelanggan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  try {
    const [transaksi] = await pool.query<RowDataPacket[]>(
      `SELECT t.*, p.diagnosa, p.tindakan_medis, p.resep_obat
       FROM transaksi t
       LEFT JOIN pelayanan p ON t.id_pelayanan = p.id_pelayanan
       WHERE t.id_user_pelanggan = ?
       ORDER BY t.tanggal_transaksi DESC`,
      [idUser]
    );

    const [rekamMedis] = await pool.query<RowDataPacket[]>(
      `SELECT p.*, h.nama_hewan
       FROM pelayanan p
       JOIN hewan h ON p.id_hewan = h.id_hewan
       WHERE h.id_user = ?
       ORDER BY p.tanggal_pelayanan DESC`,
      [idUser]
    );

    res.json({ transaksi, rekamMedis });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat riwayat pelanggan.' });
  }
}

