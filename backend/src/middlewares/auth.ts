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
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as JwtUserPayload;
  } catch {
    res.status(401).json({ message: 'Token tidak valid atau telah kedaluwarsa.' });
    return;
  }

  try {
    // Pastikan akun masih aktif dan peran serta atribut terbaru diambil dari database.
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id_user, email, nama_lengkap, role, no_sip, status_aktif, token_version FROM users WHERE id_user = ? LIMIT 1',
      [decoded.id_user]
    );
    if (rows.length === 0 || !rows[0].status_aktif) {
      res.status(401).json({ message: 'Akun tidak ditemukan atau sudah dinonaktifkan.' });
      return;
    }
    const dbTokenVersion = Number(rows[0].token_version ?? 0);
    if ((decoded.token_version ?? 0) !== dbTokenVersion) {
      res.status(401).json({ message: 'Sesi telah dicabut. Silakan login kembali.' });
      return;
    }
    req.user = {
      id_user: Number(rows[0].id_user),
      email: String(rows[0].email),
      nama_lengkap: String(rows[0].nama_lengkap),
      role: rows[0].role as UserRole,
      no_sip: rows[0].no_sip ? String(rows[0].no_sip) : null,
      token_version: dbTokenVersion,
    };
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

export function requireVeterinarian(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ message: 'Autentikasi diperlukan.' });
    return;
  }
  if (!req.user.no_sip || !req.user.no_sip.trim()) {
    res.status(403).json({ message: 'Hanya dokter hewan berizin (memiliki No. SIP) yang dapat mencatat rekam medis.' });
    return;
  }
  next();
}
