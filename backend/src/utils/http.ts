import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { PoolConnection } from 'mysql2/promise';

export const asyncHandler =
  (fn: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export async function safeRollback(conn: PoolConnection | null): Promise<void> {
  if (!conn) return;
  try {
    await conn.rollback();
  } catch (err) {
    console.error('Rollback gagal:', err);
  }
}

export const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  if (res.headersSent) return;
  res.status(500).json({ message: 'Terjadi kesalahan internal server.' });
};

