import { PoolConnection, RowDataPacket } from 'mysql2/promise';

export type JenisAntrean = 'medis' | 'grooming';

const PREFIX_ANTREAN: Record<JenisAntrean, string> = {
  medis: 'DR',
  grooming: 'GR',
};

// Menghasilkan nomor antrean berikutnya secara aman terhadap request bersamaan.
// Wajib dipanggil di dalam transaksi pada koneksi yang sama; lock dilepas sebelum return.
export async function terbitkanNomorAntrean(
  conn: PoolConnection,
  tanggal: string,
  jenis: JenisAntrean
): Promise<string> {
  const lockName = `antrean:${tanggal}:${jenis}`;
  const [lockRows] = await conn.query<RowDataPacket[]>('SELECT GET_LOCK(?, 5) AS locked', [lockName]);
  if (Number(lockRows[0]?.locked) !== 1) {
    throw new Error('Sistem sedang memproses antrean lain. Silakan coba lagi.');
  }

  try {
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(nomor_antrean, '-', -1) AS UNSIGNED)), 0) AS maks
       FROM antrean
       WHERE tanggal_antrean = ? AND jenis_antrean = ?`,
      [tanggal, jenis]
    );
    const nextNumber = Number(rows[0].maks) + 1;
    return `${PREFIX_ANTREAN[jenis]}-${String(nextNumber).padStart(2, '0')}`;
  } finally {
    await conn.query('SELECT RELEASE_LOCK(?)', [lockName]);
  }
}
