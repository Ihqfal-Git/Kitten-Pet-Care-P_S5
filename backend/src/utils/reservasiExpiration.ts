import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { Server as SocketIOServer } from 'socket.io';
import { pool } from '../config/db';
import { safeRollback } from './http';

export const ALASAN_BOOKING_KADALUARSA =
  'Batas waktu 30 menit untuk mengunggah bukti pembayaran telah habis.';

export async function expirePendingReservations(
  io: SocketIOServer,
  idReservasi?: number,
  idUser?: number
): Promise<number> {
  let conn: PoolConnection | null = null;
  let expiredCount = 0;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    let query =
      `SELECT id_reservasi, id_user, kode_booking
       FROM reservasi
       WHERE status_pembayaran = 'Menunggu Pembayaran'
         AND created_at <= DATE_SUB(NOW(), INTERVAL 30 MINUTE)`;
    const params: number[] = [];
    if (idReservasi !== undefined) {
      query += ' AND id_reservasi = ?';
      params.push(idReservasi);
    }
    if (idUser !== undefined) {
      query += ' AND id_user = ?';
      params.push(idUser);
    }

    const [rows] = await conn.query<RowDataPacket[]>(`${query} FOR UPDATE`, params);
    for (const reservation of rows) {
      const [result] = await conn.query<ResultSetHeader>(
        `UPDATE reservasi
         SET status_pembayaran = 'Kadaluarsa'
         WHERE id_reservasi = ? AND status_pembayaran = 'Menunggu Pembayaran'`,
        [reservation.id_reservasi]
      );
      if (result.affectedRows === 0) continue;

      await conn.query(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         VALUES (?, 'Booking dibatalkan', ?, 'Pembayaran')`,
        [
          reservation.id_user,
          `Booking ${reservation.kode_booking} dibatalkan. Alasan: ${ALASAN_BOOKING_KADALUARSA}`,
        ]
      );
      expiredCount += 1;
    }

    await conn.commit();
  } catch (error) {
    await safeRollback(conn);
    throw error;
  } finally {
    conn?.release();
  }

  if (expiredCount > 0) {
    io.emit('booking:updated');
    io.emit('notifikasi:updated');
  }
  return expiredCount;
}
