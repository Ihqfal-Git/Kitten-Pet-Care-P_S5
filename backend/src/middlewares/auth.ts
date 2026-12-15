import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { JWT_SECRET } from '../config/env';
import { JwtUserPayload, UserRole } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Token autentikasi tidak ditemukan.' });
    return;
  }

  const token = authHeader.slice(7);
  let decoded: JwtUserPayload;
  try {
    decoded = jwt.verify(token, JWT_SECRET) as JwtUserPayload;
  } catch {
    res.status(401).json({ message: 'Token tidak valid atau telah kedaluwarsa.' });
    return;
  }

  try {
    // Pastikan akun masih aktif dan peran terbaru diambil dari database.
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id_user, role, status_aktif FROM users WHERE id_user = ? LIMIT 1',
      [decoded.id_user]
    );
    if (rows.length === 0 || !rows[0].status_aktif) {
      res.status(401).json({ message: 'Akun tidak ditemukan atau sudah dinonaktifkan.' });
      return;
    }
    req.user = { ...decoded, role: rows[0].role as UserRole };
    next();
  } catch {
    res.status(500).json({ message: 'Gagal memverifikasi sesi pengguna.' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: 'Autentikasi diperlukan.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ message: 'Akses ditolak untuk peran pengguna ini.' });
      return;
    }
    next();
  };
}
