import { Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { Server as SocketIOServer } from 'socket.io';
import { pool } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth';
import { tanggalHariIniWib } from '../utils/tanggal';

// SD-09: Daftar antrean medis siap periksa + peringatan alergi hewan
export async function getAntreanMedisSiapPeriksa(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const today = tanggalHariIniWib();
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT a.id_antrean, a.nomor_antrean, a.status_antrean, a.id_reservasi,
              r.keluhan_awal, h.id_hewan, h.nama_hewan, h.ras, h.berat_badan, h.catatan_khusus,
              u.nama_lengkap AS nama_pemilik, p.id_pelayanan
       FROM antrean a
       LEFT JOIN reservasi r ON a.id_reservasi = r.id_reservasi
       LEFT JOIN hewan h ON h.id_hewan = COALESCE(a.id_hewan, r.id_hewan)
       LEFT JOIN users u ON u.id_user = COALESCE(a.id_user, r.id_user)
       LEFT JOIN pelayanan p ON a.id_antrean = p.id_antrean
       WHERE a.tanggal_antrean = ? AND a.jenis_antrean = 'medis'
       ORDER BY a.id_antrean ASC`,
      [today]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat antrean medis.' });
  }
}

// SD-09: Pencatatan E-Rekam Medis oleh drh. Marzha
export async function simpanPelayananMedis(
  req: AuthenticatedRequest,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const idDokter = req.user!.id_user;
  const { id_antrean, id_hewan, keluhan_pasien, diagnosa, tindakan_medis, resep_obat, catatan_dokter, berat_badan_baru } =
    req.body;

  if (!id_antrean || !id_hewan || !keluhan_pasien || !diagnosa || !tindakan_medis) {
    res.status(400).json({ message: 'Antrean, hewan, keluhan, diagnosa, dan tindakan medis wajib diisi.' });
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [antreanRows] = await conn.query<RowDataPacket[]>(
      `SELECT a.id_antrean, a.jenis_antrean, a.status_antrean,
              COALESCE(a.id_hewan, r.id_hewan) AS id_hewan_antrean
       FROM antrean a
       LEFT JOIN reservasi r ON a.id_reservasi = r.id_reservasi
       WHERE a.id_antrean = ? LIMIT 1
       FOR UPDATE`,
      [id_antrean]
    );

    if (antreanRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Antrean tidak ditemukan.' });
      return;
    }
    if (antreanRows[0].jenis_antrean !== 'medis') {
      await conn.rollback();
      res.status(400).json({ message: 'Rekam medis hanya dapat disimpan untuk antrean medis.' });
      return;
    }
    if (Number(antreanRows[0].id_hewan_antrean) !== Number(id_hewan)) {
      await conn.rollback();
      res.status(400).json({ message: 'Data kucing tidak sesuai dengan pasien pada antrean.' });
      return;
    }

    const [pelayananAda] = await conn.query<RowDataPacket[]>(
      'SELECT id_pelayanan FROM pelayanan WHERE id_antrean = ? LIMIT 1',
      [id_antrean]
    );
    if (pelayananAda.length > 0) {
      await conn.rollback();
      res.status(409).json({ message: 'Rekam medis untuk antrean ini sudah pernah disimpan.' });
      return;
    }

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO pelayanan
       (id_antrean, id_hewan, id_user_dokter, keluhan_pasien, diagnosa, tindakan_medis, resep_obat, catatan_dokter)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id_antrean, id_hewan, idDokter, keluhan_pasien, diagnosa, tindakan_medis, resep_obat || null, catatan_dokter || null]
    );

    if (berat_badan_baru) {
      await conn.query('UPDATE hewan SET berat_badan = ? WHERE id_hewan = ?', [
        Number(berat_badan_baru),
        id_hewan,
      ]);
    }

    await conn.query("UPDATE antrean SET status_antrean = 'Selesai' WHERE id_antrean = ?", [id_antrean]);

    await conn.commit();
    io.emit('antrean:updated', { id_antrean: Number(id_antrean), status_antrean: 'Selesai' });
    res.status(201).json({
      message: 'E-Rekam Medis berhasil disimpan dan antrean diteruskan ke kasir POS.',
      id_pelayanan: result.insertId,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal menyimpan rekam medis.' });
  } finally {
    conn.release();
  }
}

