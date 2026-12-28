import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { hapusFotoTersimpan, hapusFotoUnggahan, privateImagePath } from '../middlewares/imageUpload';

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
export async function getSemuaHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const rawLimit = Number(req.query.limit ?? 200);
  const rawOffset = Number(req.query.offset ?? 0);
  const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 500) : 200;
  const offset = Number.isInteger(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT h.id_hewan, h.id_user, h.nama_hewan, h.jenis_hewan, h.ras, h.jenis_kelamin,
              u.nama_lengkap AS nama_pemilik, u.no_telepon
       FROM hewan h
       JOIN users u ON h.id_user = u.id_user
       ORDER BY u.nama_lengkap, h.nama_hewan
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat data hewan.' });
  }
}

export async function createHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const { nama_hewan, jenis_hewan, ras, jenis_kelamin, tanggal_lahir, berat_badan, catatan_khusus } = req.body;
  const namaHewan = typeof nama_hewan === 'string' ? nama_hewan.trim() : '';
  const jenisHewan = typeof jenis_hewan === 'string' && jenis_hewan.trim() ? jenis_hewan.trim() : 'Kucing';

  if (!namaHewan || !jenis_kelamin) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Nama hewan dan jenis kelamin wajib diisi.' });
    return;
  }
  if (jenisHewan.length > 30) {
    await hapusFotoUnggahan(req.file);
    res.status(400).json({ message: 'Jenis hewan maksimal 30 karakter.' });
    return;
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO hewan (id_user, nama_hewan, jenis_hewan, ras, jenis_kelamin, tanggal_lahir, berat_badan, catatan_khusus, foto_hewan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idUser,
        namaHewan,
        jenisHewan,
        ras || null,
        jenis_kelamin,
        tanggal_lahir || null,
        berat_badan ? Number(berat_badan) : null,
        catatan_khusus || null,
        req.file ? req.file.filename : null,
      ]
    );
    res.status(201).json({ message: 'Profil hewan berhasil ditambahkan.', id_hewan: result.insertId });
  } catch (err) {
    await hapusFotoUnggahan(req.file);
    res.status(500).json({ message: 'Gagal menyimpan profil hewan.' });
  }
}

export async function getFotoHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idHewan = Number(req.params.id);
  if (!Number.isInteger(idHewan) || idHewan <= 0) {
    res.status(400).json({ message: 'Profil hewan tidak valid.' });
    return;
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id_user, foto_hewan FROM hewan WHERE id_hewan = ? LIMIT 1',
      [idHewan]
    );
    if (rows.length === 0 || !rows[0].foto_hewan) {
      res.status(404).json({ message: 'Foto hewan tidak ditemukan.' });
      return;
    }
    if (req.user?.role === 'pelanggan' && Number(rows[0].id_user) !== req.user.id_user) {
      res.status(403).json({ message: 'Foto ini bukan milik akun Anda.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(privateImagePath('hewan', String(rows[0].foto_hewan)), (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: 'Foto hewan tidak dapat dimuat.' });
    });
  } catch {
    res.status(500).json({ message: 'Gagal memuat foto hewan.' });
  }
}

export async function updateHewan(req: AuthenticatedRequest, res: Response): Promise<void> {
  const idUser = req.user!.id_user;
  const idHewan = Number(req.params.id);
  if (!Number.isInteger(idHewan) || idHewan <= 0) {
    res.status(400).json({ message: 'ID hewan tidak valid.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const updates: string[] = [];
  const values: Array<string | number | null> = [];

  if (Object.prototype.hasOwnProperty.call(body, 'nama_hewan') && typeof body.nama_hewan === 'string' && body.nama_hewan.trim()) {
    updates.push('nama_hewan = ?');
    values.push(body.nama_hewan.trim());
  }
  if (Object.prototype.hasOwnProperty.call(body, 'ras')) {
    updates.push('ras = ?');
    values.push(typeof body.ras === 'string' && body.ras.trim() ? body.ras.trim() : null);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'jenis_kelamin') && (body.jenis_kelamin === 'Jantan' || body.jenis_kelamin === 'Betina')) {
    updates.push('jenis_kelamin = ?');
    values.push(body.jenis_kelamin);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'tanggal_lahir')) {
    updates.push('tanggal_lahir = ?');
    values.push(typeof body.tanggal_lahir === 'string' && body.tanggal_lahir.trim() ? body.tanggal_lahir.trim() : null);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'berat_badan')) {
    if (body.berat_badan === null || body.berat_badan === '') {
      updates.push('berat_badan = ?');
      values.push(null);
    } else {
      const berat = Number(body.berat_badan);
      if (!Number.isFinite(berat) || berat <= 0 || berat > 999.99) {
        res.status(400).json({ message: 'Berat badan harus berupa angka positif yang valid.' });
        return;
      }
      updates.push('berat_badan = ?');
      values.push(berat);
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'catatan_khusus')) {
    updates.push('catatan_khusus = ?');
    values.push(typeof body.catatan_khusus === 'string' && body.catatan_khusus.trim() ? body.catatan_khusus.trim() : null);
  }

  if (updates.length === 0) {
    res.status(400).json({ message: 'Tidak ada data valid untuk diperbarui.' });
    return;
  }

  try {
    values.push(idHewan, idUser);
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE hewan SET ${updates.join(', ')} WHERE id_hewan = ? AND id_user = ?`,
      values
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
  if (!Number.isInteger(idHewan) || idHewan <= 0) {
    res.status(400).json({ message: 'ID hewan tidak valid.' });
    return;
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT foto_hewan FROM hewan WHERE id_hewan = ? AND id_user = ? LIMIT 1',
      [idHewan, idUser]
    );
    if (rows.length === 0) {
      res.status(404).json({ message: 'Data kucing tidak ditemukan atau bukan milik Anda.' });
      return;
    }
    const [result] = await pool.query<ResultSetHeader>(
      'DELETE FROM hewan WHERE id_hewan = ? AND id_user = ?',
      [idHewan, idUser]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ message: 'Data kucing tidak ditemukan atau bukan milik Anda.' });
      return;
    }
    await hapusFotoTersimpan('hewan', rows[0].foto_hewan ? String(rows[0].foto_hewan) : null);
    res.json({ message: 'Data kucing dihapus.' });
  } catch (err) {
    res.status(409).json({
      message: 'Data kucing tidak dapat dihapus karena sudah memiliki riwayat reservasi atau rekam medis.',
    });
  }
}

