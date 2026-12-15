import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { Server as SocketIOServer } from 'socket.io';
import { pool } from '../config/db';
import { JenisAntrean, StatusAntrean } from '../types';
import { terbitkanNomorAntrean } from '../utils/antrean';
import { jamSekarangWib, tanggalHariIniWib } from '../utils/tanggal';

// SD-08: Pantau Antrean Dual Queue (DR-xx & GR-xx) untuk Mobile Web & Portal Admin
export async function getAntreanHariIni(_req: Request, res: Response): Promise<void> {
  const today = tanggalHariIniWib();
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id_antrean, id_reservasi, nomor_antrean, jenis_antrean, tanggal_antrean, waktu_panggil, status_antrean
       FROM antrean
       WHERE tanggal_antrean = ?
       ORDER BY id_antrean ASC`,
      [today]
    );

    const medis = rows.filter((r) => r.jenis_antrean === 'medis');
    const grooming = rows.filter((r) => r.jenis_antrean === 'grooming');

    res.json({ tanggal: today, medis, grooming });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat antrean hari ini.' });
  }
}

// Walk-In / Penerbitan Tiket Antrean Dual Queue
export async function buatAntreanWalkIn(
  req: Request,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const { jenis_antrean, id_user, id_hewan } = req.body as {
    jenis_antrean: JenisAntrean;
    id_user?: number | null;
    id_hewan?: number | null;
  };

  if (jenis_antrean !== 'medis' && jenis_antrean !== 'grooming') {
    res.status(400).json({ message: 'jenis_antrean harus medis atau grooming.' });
    return;
  }

  const idHewan = id_hewan ? Number(id_hewan) : null;
  if (jenis_antrean === 'medis' && !idHewan) {
    res.status(400).json({
      message: 'Tiket walk-in medis membutuhkan data kucing terdaftar agar dapat diperiksa dokter.',
    });
    return;
  }

  const today = tanggalHariIniWib();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let idUserPemilik: number | null = id_user ? Number(id_user) : null;
    if (idHewan) {
      const [hewanRows] = await conn.query<RowDataPacket[]>(
        'SELECT id_user FROM hewan WHERE id_hewan = ? LIMIT 1',
        [idHewan]
      );
      if (hewanRows.length === 0) {
        await conn.rollback();
        res.status(404).json({ message: 'Data kucing yang dipilih tidak ditemukan.' });
        return;
      }
      idUserPemilik = Number(hewanRows[0].id_user);
    }

    const nomorAntrean = await terbitkanNomorAntrean(conn, today, jenis_antrean);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO antrean (id_reservasi, id_user, id_hewan, nomor_antrean, jenis_antrean, tanggal_antrean, status_antrean)
       VALUES (NULL, ?, ?, ?, ?, ?, 'Menunggu')`,
      [idUserPemilik, idHewan, nomorAntrean, jenis_antrean, today]
    );

    await conn.commit();

    const payload = {
      id_antrean: result.insertId,
      id_hewan: idHewan,
      nomor_antrean: nomorAntrean,
      jenis_antrean,
      tanggal_antrean: today,
      status_antrean: 'Menunggu' as StatusAntrean,
    };

    io.emit('antrean:updated', payload);
    res.status(201).json({ message: 'Tiket antrean walk-in diterbitkan.', data: payload });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal menerbitkan tiket antrean.' });
  } finally {
    conn.release();
  }
}

export async function updateStatusAntrean(
  req: Request,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const { id } = req.params;
  const { status_antrean } = req.body as { status_antrean: StatusAntrean };
  const validStatus: StatusAntrean[] = [
    'Menunggu',
    'Dipanggil',
    'Sedang Dilayani',
    'Selesai',
    'Dilewati',
  ];

  if (!validStatus.includes(status_antrean)) {
    res.status(400).json({ message: 'Status antrean tidak valid.' });
    return;
  }

  try {
    const waktuPanggil =
      status_antrean === 'Dipanggil' || status_antrean === 'Sedang Dilayani' ? jamSekarangWib() : null;

    await pool.query(
      `UPDATE antrean
       SET status_antrean = ?, waktu_panggil = COALESCE(?, waktu_panggil)
       WHERE id_antrean = ?`,
      [status_antrean, waktuPanggil, id]
    );

    io.emit('antrean:updated', { id_antrean: Number(id), status_antrean, waktu_panggil: waktuPanggil });
    res.json({ message: 'Status antrean diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui status antrean.' });
  }
}

