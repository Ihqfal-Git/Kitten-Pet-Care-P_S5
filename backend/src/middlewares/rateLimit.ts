import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { JWT_SECRET } from '../config/env';

interface RateLimitOptions {
  key: string;
  windowMs: number;
  max: number;
  message: string;
}

interface RateLimitRow extends RowDataPacket {
  request_count: number;
  reset_at_ms: number | string;
}

function normalisasiIp(rawIp: string): string {
  const cleaned = rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;
  if (cleaned.includes(':')) {
    const segments = cleaned.split(':').slice(0, 4);
    return `${segments.join(':')}::/64`;
  }
  return cleaned;
}

export function rateLimit({ key, windowMs, max, message }: RateLimitOptions) {
  let nextCleanupAt = 0;
  let cleanupRunning = false;
  return (req: Request, res: Response, next: NextFunction): void => {
    void (async () => {
      try {
        const now = Date.now();
        const ip = normalisasiIp(req.ip || req.socket.remoteAddress || 'unknown');
        const bucketKey = crypto.createHmac('sha256', JWT_SECRET).update(`${key}:${ip}`).digest('hex');
        const resetAt = now + windowMs;

        if (!cleanupRunning && now >= nextCleanupAt) {
          cleanupRunning = true;
          nextCleanupAt = now + windowMs;
          void pool
            .query('DELETE FROM auth_rate_limit_buckets WHERE reset_at_ms <= ?', [now])
            .catch((err) => console.error('Gagal membersihkan bucket rate limit.', err))
            .finally(() => {
              cleanupRunning = false;
            });
        }

        await pool.query(
          `INSERT INTO auth_rate_limit_buckets (bucket_key, request_count, reset_at_ms)
           VALUES (?, 1, ?)
           ON DUPLICATE KEY UPDATE
             request_count = IF(reset_at_ms <= ?, 1, request_count + 1),
             reset_at_ms = IF(reset_at_ms <= ?, ?, reset_at_ms)`,
          [bucketKey, resetAt, now, now, resetAt]
        );
        const [rows] = await pool.query<RateLimitRow[]>(
          'SELECT request_count, reset_at_ms FROM auth_rate_limit_buckets WHERE bucket_key = ? LIMIT 1',
          [bucketKey]
        );
        if (rows.length === 0) throw new Error('Bucket rate limit tidak ditemukan setelah diperbarui.');

        const bucket = rows[0];
        if (Number(bucket.request_count) > max) {
          const sisaDetik = Math.max(1, Math.ceil((Number(bucket.reset_at_ms) - now) / 1000));
          res.setHeader('Retry-After', String(sisaDetik));
          res.status(429).json({ message: `${message} Coba lagi dalam ${sisaDetik} detik.` });
          return;
        }
        next();
      } catch (error) {
        console.error('Gagal memeriksa batas percobaan endpoint.', error);
        res.status(503).json({ message: 'Layanan autentikasi sementara tidak tersedia.' });
      }
    })();
  };
}
