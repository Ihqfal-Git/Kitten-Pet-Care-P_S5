import crypto from 'crypto';
import { Response } from 'express';
import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { safeRollback } from '../utils/http';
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
const MAX_DECIMAL_12_2_SEN = 999_999_999_999; // 9,999,999,999.99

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

  // Validasi awal & agregasi qty produk agar penguncian selalu berurutan (anti-deadlock)
  const qtyByProduk = new Map<number, number>();
  const normalizedItems: Array<{ idProduk: number | null; idLayanan: number | null; jumlah: number }> = [];
  for (const item of items) {
    const jumlah = Number(item.jumlah);
    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      res.status(400).json({ message: 'Jumlah setiap item harus bilangan bulat positif.' });
      return;
    }
    const idProduk = item.id_produk ? Number(item.id_produk) : null;
    const idLayanan = item.id_layanan ? Number(item.id_layanan) : null;
    if ((idProduk && idLayanan) || (!idProduk && !idLayanan)) {
      res.status(400).json({ message: 'Setiap item harus berupa tepat satu produk atau satu layanan.' });
      return;
    }
    if (idProduk !== null && (!Number.isInteger(idProduk) || idProduk <= 0)) {
      res.status(400).json({ message: 'ID produk tidak valid.' });
      return;
    }
    if (idLayanan !== null && (!Number.isInteger(idLayanan) || idLayanan <= 0)) {
      res.status(400).json({ message: 'ID layanan tidak valid.' });
      return;
    }
    if (idProduk !== null) {
      qtyByProduk.set(idProduk, (qtyByProduk.get(idProduk) ?? 0) + jumlah);
    }
    normalizedItems.push({ idProduk, idLayanan, jumlah });
  }

  let conn: PoolConnection | null = null;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    let pelangganId: number | null = id_user_pelanggan ? Number(id_user_pelanggan) : null;
    let reservasiId: number | null = id_reservasi ? Number(id_reservasi) : null;
    const pelayananId: number | null = id_pelayanan ? Number(id_pelayanan) : null;

    if (pelayananId !== null) {
      const [pelRows] = await conn.query<RowDataPacket[]>(
        `SELECT p.id_pelayanan, h.id_user AS pemilik_id, a.id_reservasi
         FROM pelayanan p
         JOIN hewan h ON h.id_hewan = p.id_hewan
         LEFT JOIN antrean a ON a.id_antrean = p.id_antrean
         WHERE p.id_pelayanan = ? LIMIT 1 FOR UPDATE`,
        [pelayananId]
      );
      if (pelRows.length === 0) {
        await safeRollback(conn);
        res.status(404).json({ message: 'Data pelayanan tidak ditemukan.' });
        return;
      }
      if (pelangganId !== null && Number(pelRows[0].pemilik_id) !== pelangganId) {
        await safeRollback(conn);
        res.status(400).json({ message: 'Pelanggan tidak sesuai dengan pemilik hewan pada pelayanan.' });
        return;
      }
      pelangganId = Number(pelRows[0].pemilik_id);
      if (reservasiId === null && pelRows[0].id_reservasi) {
        reservasiId = Number(pelRows[0].id_reservasi);
      }
      const [existingTrx] = await conn.query<RowDataPacket[]>(
        'SELECT id_transaksi FROM transaksi WHERE id_pelayanan = ? LIMIT 1 FOR UPDATE',
        [pelayananId]
      );
      if (existingTrx.length > 0) {
        await safeRollback(conn);
        res.status(409).json({ message: 'Pelayanan ini sudah pernah ditransaksikan.' });
        return;
      }
    }

    // Reservasi Lunas yang ditautkan tidak ditagih ulang di POS; item `items` hanya tagihan tambahan.
    if (reservasiId !== null) {
      const [resRows] = await conn.query<RowDataPacket[]>(
        `SELECT id_reservasi, id_user, kode_booking, status_pembayaran
         FROM reservasi WHERE id_reservasi = ? LIMIT 1 FOR UPDATE`,
        [reservasiId]
      );
      if (resRows.length === 0) {
        await safeRollback(conn);
        res.status(404).json({ message: 'Reservasi yang ditautkan tidak ditemukan.' });
        return;
      }
      if (resRows[0].status_pembayaran !== 'Lunas') {
        await safeRollback(conn);
        res.status(409).json({
          message: `Reservasi ${resRows[0].kode_booking} belum berstatus Lunas (saat ini: ${resRows[0].status_pembayaran}).`,
        });
        return;
      }
      const [trxDipakai] = await conn.query<RowDataPacket[]>(
        'SELECT id_transaksi FROM transaksi WHERE id_reservasi = ? LIMIT 1 FOR UPDATE',
        [reservasiId]
      );
      if (trxDipakai.length > 0) {
        await safeRollback(conn);
        res.status(409).json({ message: `Reservasi ${resRows[0].kode_booking} sudah pernah ditautkan ke transaksi kasir.` });
        return;
      }
      pelangganId = Number(resRows[0].id_user);
    }

    // Kunci & potong stok produk secara terurut ASC agar bebas deadlock
    const hargaProdukMap = new Map<number, number>();
    const sortedProdukIds = [...qtyByProduk.keys()].sort((a, b) => a - b);
    for (const idProduk of sortedProdukIds) {
      const totalQty = qtyByProduk.get(idProduk)!;
      const [prodRows] = await conn.query<RowDataPacket[]>(
        'SELECT stok, nama_produk, harga_jual, status_aktif FROM produk WHERE id_produk = ? FOR UPDATE',
        [idProduk]
      );
      if (prodRows.length === 0 || !prodRows[0].status_aktif) {
        await safeRollback(conn);
        res.status(404).json({ message: `Produk dengan ID ${idProduk} tidak ditemukan atau tidak aktif.` });
        return;
      }
      const [upd] = await conn.query<ResultSetHeader>(
        'UPDATE produk SET stok = stok - ? WHERE id_produk = ? AND stok >= ?',
        [totalQty, idProduk, totalQty]
      );
      if (upd.affectedRows === 0) {
        await safeRollback(conn);
        res.status(409).json({
          message: `Stok produk ${prodRows[0].nama_produk} tidak mencukupi (sisa ${prodRows[0].stok}).`,
        });
        return;
      }
      hargaProdukMap.set(idProduk, Number(prodRows[0].harga_jual));
    }

    // Harga dan subtotal selalu diambil dari database, dihitung dalam sen (integer)
    const itemTerhitung: ItemTerhitung[] = [];
    let totalTagihanSen = 0;

    for (const item of normalizedItems) {
      let hargaSatuanSen: number;
      if (item.idProduk !== null) {
        hargaSatuanSen = Math.round(hargaProdukMap.get(item.idProduk)! * 100);
      } else {
        const [layRows] = await conn.query<RowDataPacket[]>(
          'SELECT nama_layanan, tarif, status_aktif FROM layanan WHERE id_layanan = ? LIMIT 1',
          [item.idLayanan]
        );
        if (layRows.length === 0 || !layRows[0].status_aktif) {
          await safeRollback(conn);
          res.status(404).json({ message: `Layanan dengan ID ${item.idLayanan} tidak ditemukan atau tidak aktif.` });
          return;
        }
        hargaSatuanSen = Math.round(Number(layRows[0].tarif) * 100);
      }

      const subtotalSen = item.jumlah * hargaSatuanSen;
      totalTagihanSen += subtotalSen;
      if (!Number.isSafeInteger(totalTagihanSen) || totalTagihanSen > MAX_DECIMAL_12_2_SEN) {
        await safeRollback(conn);
        res.status(400).json({ message: 'Total transaksi melebihi batas maksimum yang didukung.' });
        return;
      }
      itemTerhitung.push({
        id_layanan: item.idLayanan,
        id_produk: item.idProduk,
        jumlah: item.jumlah,
        harga_satuan: hargaSatuanSen / 100,
        subtotal: subtotalSen / 100,
      });
    }

    if (pelangganId !== null) {
      const [userRows] = await conn.query<RowDataPacket[]>(
        'SELECT id_user FROM users WHERE id_user = ? LIMIT 1',
        [pelangganId]
      );
      if (userRows.length === 0) {
        await safeRollback(conn);
        res.status(404).json({ message: 'Data pelanggan tidak ditemukan.' });
        return;
      }
    }

    const dibayarRaw = Number(uang_dibayar);
    const dibayarSen = Math.round(dibayarRaw * 100);
    if (!Number.isFinite(dibayarRaw) || !Number.isSafeInteger(dibayarSen) || dibayarSen > MAX_DECIMAL_12_2_SEN || dibayarSen < totalTagihanSen) {
      await safeRollback(conn);
      res.status(400).json({ message: 'Nominal uang dibayar kurang dari total tagihan.' });
      return;
    }

    const totalTagihan = totalTagihanSen / 100;
    const dibayar = dibayarSen / 100;
    const kembalian = (dibayarSen - totalTagihanSen) / 100;
    const kodeTransaksi = `TRX-${tanggalHariIniWib().replace(/-/g, '')}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

    const [trxResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO transaksi
       (kode_transaksi, id_user_pelanggan, id_user_kasir, id_pelayanan, id_reservasi, total_tagihan, uang_dibayar, kembalian, metode_pembayaran, status_pembayaran)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Lunas')`,
      [
        kodeTransaksi,
        pelangganId,
        idKasir,
        pelayananId,
        reservasiId,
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

    if (pelangganId !== null) {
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
    await safeRollback(conn);
    const mysqlCode = (err as { code?: string })?.code;
    if (mysqlCode === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'Transaksi untuk pelayanan atau reservasi ini sudah tercatat.' });
      return;
    }
    res.status(500).json({ message: 'Gagal memproses transaksi kasir POS.' });
  } finally {
    conn?.release();
  }
}

// SD-11: Akses Riwayat Pelayanan & Kuitansi Pelanggan
export async function getRiwayatPelanggan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  try {
    const [transaksi] = await pool.query<RowDataPacket[]>(
      `SELECT 'Kasir POS' AS sumber, t.id_transaksi AS id_sumber, t.kode_transaksi,
              t.tanggal_transaksi, t.total_tagihan, t.metode_pembayaran,
              t.uang_dibayar, t.kembalian
       FROM transaksi t
       WHERE t.id_user_pelanggan = ? AND t.status_pembayaran = 'Lunas'
       UNION ALL
       SELECT 'Pembayaran Reservasi' AS sumber, r.id_reservasi AS id_sumber,
              r.kode_booking AS kode_transaksi,
              COALESCE(r.waktu_bayar, r.created_at) AS tanggal_transaksi,
              r.total_biaya AS total_tagihan,
              COALESCE(r.bank_pengirim, 'Transfer Bank') AS metode_pembayaran,
              COALESCE(r.nominal_transfer, r.total_biaya) AS uang_dibayar,
              0 AS kembalian
       FROM reservasi r
       WHERE r.id_user = ? AND r.status_pembayaran = 'Lunas'
       ORDER BY tanggal_transaksi DESC, id_sumber DESC
       LIMIT 100`,
      [idUser, idUser]
    );

    const [rekamMedis] = await pool.query<RowDataPacket[]>(
      `SELECT p.id_pelayanan, p.id_antrean, p.id_hewan, p.id_user_dokter,
              p.tanggal_pelayanan, p.keluhan_pasien, p.diagnosa,
              p.tindakan_medis, p.resep_obat, p.catatan_dokter,
              h.nama_hewan
       FROM pelayanan p
       JOIN hewan h ON p.id_hewan = h.id_hewan
       WHERE h.id_user = ?
       ORDER BY p.tanggal_pelayanan DESC
       LIMIT 100`,
      [idUser]
    );

    res.json({ transaksi, rekamMedis });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat riwayat pelanggan.' });
  }
}

