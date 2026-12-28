import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { Server as SocketIOServer } from 'socket.io';
import { pool } from '../config/db';
import { safeRollback } from './http';
import { kirimWhatsAppKeUser, tautanAplikasi } from './whatsapp';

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
    const expiredNotifications: Array<{ id_user: number; kode_booking: string }> = [];
    for (const reservation of rows) {
      const [result] = await conn.query<ResultSetHeader>(
        `UPDATE reservasi
         SET status_pembayaran = 'Kadaluarsa',
             alasan_pembatalan = ?,
             dibatalkan_oleh = 'sistem',
             dibatalkan_pada = NOW()
         WHERE id_reservasi = ? AND status_pembayaran = 'Menunggu Pembayaran'`,
        [ALASAN_BOOKING_KADALUARSA, reservation.id_reservasi]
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
      expiredNotifications.push({
        id_user: Number(reservation.id_user),
        kode_booking: String(reservation.kode_booking),
      });
      expiredCount += 1;
    }

    await conn.commit();
    for (const item of expiredNotifications) {
      void kirimWhatsAppKeUser(
        item.id_user,
        `[Kitten Pet Care] Booking *${item.kode_booking}* dibatalkan otomatis.\nAlasan: ${ALASAN_BOOKING_KADALUARSA}\n\nBuat reservasi baru:\n${tautanAplikasi('/pelanggan/reservasi')}`
      );
    }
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
