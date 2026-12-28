import { PoolConnection, RowDataPacket } from 'mysql2/promise';

export type JenisAntrean = 'medis' | 'grooming';

const PREFIX_ANTREAN: Record<JenisAntrean, string> = {
  medis: 'DR',
  grooming: 'GR',
};

// Menghasilkan nomor antrean berikutnya secara atomik menggunakan tabel counter InnoDB.
// Row lock tetap dipegang sampai transaksi pemanggil melakukan COMMIT/ROLLBACK.
export async function terbitkanNomorAntrean(
  conn: PoolConnection,
  tanggal: string,
  jenis: JenisAntrean
): Promise<string> {
  await conn.query(
    `INSERT INTO antrean_counter (tanggal_antrean, jenis_antrean, nomor_terakhir)
     VALUES (?, ?, LAST_INSERT_ID(1))
     ON DUPLICATE KEY UPDATE nomor_terakhir = LAST_INSERT_ID(nomor_terakhir + 1)`,
    [tanggal, jenis]
  );
  const [rows] = await conn.query<RowDataPacket[]>('SELECT LAST_INSERT_ID() AS nomor');
  const nextNumber = Number(rows[0]?.nomor || 1);
  return `${PREFIX_ANTREAN[jenis]}-${String(nextNumber).padStart(2, '0')}`;
}
