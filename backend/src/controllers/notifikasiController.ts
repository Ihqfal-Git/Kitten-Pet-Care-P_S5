import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';

// Daftar notifikasi milik pengguna yang sedang login.
export async function getNotifikasiSaya(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id_notifikasi, judul, pesan, tipe, status_baca, created_at
       FROM notifikasi
       WHERE id_user = ?
       ORDER BY created_at DESC, id_notifikasi DESC
       LIMIT 50`,
      [idUser]
    );
    res.json({ data: rows });
  } catch (err) {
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
    res.status(500).json({ message: 'Gagal memperbarui notifikasi.' });
  }
}
