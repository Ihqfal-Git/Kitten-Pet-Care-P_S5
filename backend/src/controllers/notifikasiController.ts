import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';

// Daftar notifikasi milik pengguna yang sedang login.
export async function getNotifikasiSaya(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const rawBeforeId = req.query.before_id;
  const beforeId =
    rawBeforeId !== undefined && rawBeforeId !== '' ? Number(rawBeforeId) : null;
  if (beforeId !== null && (!Number.isInteger(beforeId) || beforeId <= 0)) {
    res.status(400).json({ message: 'Parameter before_id tidak valid.' });
    return;
  }

  try {
    const [rows] =
      beforeId !== null
        ? await pool.query<RowDataPacket[]>(
            `SELECT id_notifikasi, judul, pesan, tipe, status_baca, created_at
             FROM notifikasi
             WHERE id_user = ? AND id_notifikasi < ?
             ORDER BY id_notifikasi DESC
             LIMIT 50`,
            [idUser, beforeId]
          )
        : await pool.query<RowDataPacket[]>(
            `SELECT id_notifikasi, judul, pesan, tipe, status_baca, created_at
             FROM notifikasi
             WHERE id_user = ?
             ORDER BY id_notifikasi DESC
             LIMIT 50`,
            [idUser]
          );
    const [unreadRows] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS unread_count FROM notifikasi WHERE id_user = ? AND status_baca = FALSE',
      [idUser]
    );
    res.json({ data: rows, unread_count: Number(unreadRows[0]?.unread_count ?? 0) });
  } catch (err) {
    console.error('Gagal memuat notifikasi:', err);
    res.status(500).json({ message: 'Gagal memuat notifikasi.' });
  }
}

export async function tandaiNotifikasiDibaca(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const idNotifikasi = Number(req.params.id);

  if (!Number.isInteger(idNotifikasi) || idNotifikasi <= 0) {
    res.status(400).json({ message: 'ID notifikasi tidak valid.' });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      'UPDATE notifikasi SET status_baca = TRUE WHERE id_notifikasi = ? AND id_user = ?',
      [idNotifikasi, idUser]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ message: 'Notifikasi tidak ditemukan.' });
      return;
    }
    res.json({ message: 'Notifikasi ditandai sudah dibaca.' });
  } catch (err) {
    console.error('Gagal menandai notifikasi sebagai dibaca:', err);
    res.status(500).json({ message: 'Gagal memperbarui notifikasi.' });
  }
}

export async function tandaiSemuaNotifikasiDibaca(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const idUser = req.user!.id_user;

  try {
    await pool.query(
      'UPDATE notifikasi SET status_baca = TRUE WHERE id_user = ? AND status_baca = FALSE',
      [idUser]
    );
    res.json({ message: 'Semua notifikasi ditandai sudah dibaca.' });
  } catch (err) {
    console.error('Gagal menandai semua notifikasi sebagai dibaca:', err);
    res.status(500).json({ message: 'Gagal memperbarui notifikasi.' });
  }
}
