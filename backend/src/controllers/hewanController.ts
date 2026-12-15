import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';

// SD-04: Pengelolaan Data Profil Kucing (Milik Pelanggan Terautentikasi)
export async function getHewanSaya(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM hewan WHERE id_user = ? ORDER BY id_hewan DESC',
      [idUser]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat data hewan.' });
  }
}

// Daftar seluruh kucing terdaftar untuk keperluan staf (walk-in & pendaftaran pasien).
export async function getSemuaHewan(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT h.id_hewan, h.id_user, h.nama_hewan, h.ras, h.jenis_kelamin,
              u.nama_lengkap AS nama_pemilik, u.no_telepon
       FROM hewan h
       JOIN users u ON h.id_user = u.id_user
       ORDER BY u.nama_lengkap, h.nama_hewan`
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat data hewan.' });
  }
}

export async function createHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const { nama_hewan, ras, jenis_kelamin, tanggal_lahir, berat_badan, catatan_khusus } = req.body;

  if (!nama_hewan || !jenis_kelamin) {
    res.status(400).json({ message: 'Nama hewan dan jenis kelamin wajib diisi.' });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO hewan (id_user, nama_hewan, jenis_hewan, ras, jenis_kelamin, tanggal_lahir, berat_badan, catatan_khusus)
       VALUES (?, ?, 'Kucing', ?, ?, ?, ?, ?)`,
      [
        idUser,
        nama_hewan,
        ras || null,
        jenis_kelamin,
        tanggal_lahir || null,
        berat_badan ? Number(berat_badan) : null,
        catatan_khusus || null,
      ]
    );
    res.status(201).json({ message: 'Data kucing berhasil ditambahkan.', id_hewan: result.insertId });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menyimpan data kucing.' });
  }
}

export async function updateHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const idHewan = Number(req.params.id);
  const { nama_hewan, ras, jenis_kelamin, tanggal_lahir, berat_badan, catatan_khusus } = req.body;

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE hewan
       SET nama_hewan = COALESCE(?, nama_hewan),
           ras = ?,
           jenis_kelamin = COALESCE(?, jenis_kelamin),
           tanggal_lahir = ?,
           berat_badan = ?,
           catatan_khusus = ?
       WHERE id_hewan = ? AND id_user = ?`,
      [
        nama_hewan || null,
        ras || null,
        jenis_kelamin || null,
        tanggal_lahir || null,
        berat_badan ? Number(berat_badan) : null,
        catatan_khusus || null,
        idHewan,
        idUser,
      ]
    );

    if (result.affectedRows === 0) {
      res.status(404).json({ message: 'Data kucing tidak ditemukan atau bukan milik Anda.' });
      return;
    }
    res.json({ message: 'Data kucing diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui data kucing.' });
  }
}

export async function deleteHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const idHewan = Number(req.params.id);

  try {
    const [result] = await pool.query<ResultSetHeader>(
      'DELETE FROM hewan WHERE id_hewan = ? AND id_user = ?',
      [idHewan, idUser]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ message: 'Data kucing tidak ditemukan.' });
      return;
    }
    res.json({ message: 'Data kucing dihapus.' });
  } catch (err) {
    res.status(409).json({
      message: 'Data kucing tidak dapat dihapus karena sudah memiliki riwayat reservasi atau rekam medis.',
    });
  }
}

