import crypto from 'crypto';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { JWT_SECRET } from '../config/env';
import { JwtUserPayload } from '../types';
import { tanggalHariIniWib } from '../utils/tanggal';

interface UserRow extends RowDataPacket {
  id_user: number;
  nama_lengkap: string;
  email: string;
  password: string;
  no_telepon: string;
  alamat: string | null;
  role: 'pelanggan' | 'admin_kasir' | 'dokter';
  no_member: string | null;
  total_kunjungan: number;
  kode_pegawai: string | null;
  no_sip: string | null;
  status_aktif: number;
}

// SD-02: Registrasi Akun Pelanggan Baru
export async function registerPelanggan(req: Request, res: Response): Promise<void> {
  const { nama_lengkap, email, password, no_telepon, alamat } = req.body;

  if (!nama_lengkap || !email || !password || !no_telepon) {
    res.status(400).json({ message: 'Nama lengkap, email, password, dan nomor WhatsApp wajib diisi.' });
    return;
  }

  try {
    const [existing] = await pool.query<UserRow[]>(
      'SELECT id_user FROM users WHERE email = ? OR no_telepon = ? LIMIT 1',
      [email, no_telepon]
    );

    if (existing.length > 0) {
      res.status(409).json({ message: 'Email atau nomor WhatsApp sudah terdaftar.' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const noMember = `MBR-${tanggalHariIniWib().slice(0, 4)}-${crypto.randomInt(1000, 10000)}`;

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO users (nama_lengkap, email, password, no_telepon, alamat, role, no_member)
       VALUES (?, ?, ?, ?, ?, 'pelanggan', ?)`,
      [nama_lengkap, email, hashedPassword, no_telepon, alamat || null, noMember]
    );

    res.status(201).json({
      message: 'Registrasi akun pelanggan berhasil.',
      data: {
        id_user: result.insertId,
        nama_lengkap,
        email,
        no_telepon,
        role: 'pelanggan',
        no_member: noMember,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan saat registrasi.' });
  }
}

// SD-03: Autentikasi Login Pengguna (Single Table Inheritance: Pelanggan & AdminKasir)
export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ message: 'Email dan password wajib diisi.' });
    return;
  }

  try {
    const [rows] = await pool.query<UserRow[]>(
      'SELECT * FROM users WHERE email = ? AND status_aktif = TRUE LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      res.status(401).json({ message: 'Email atau password salah.' });
      return;
    }

    const user = rows[0];
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      res.status(401).json({ message: 'Email atau password salah.' });
      return;
    }

    const payload: JwtUserPayload = {
      id_user: user.id_user,
      email: user.email,
      role: user.role,
      nama_lengkap: user.nama_lengkap,
      no_sip: user.no_sip,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' });

    res.json({
      message: 'Login berhasil.',
      token,
      user: {
        id_user: user.id_user,
        nama_lengkap: user.nama_lengkap,
        email: user.email,
        no_telepon: user.no_telepon,
        role: user.role,
        no_member: user.no_member,
        total_kunjungan: user.total_kunjungan,
        kode_pegawai: user.kode_pegawai,
        no_sip: user.no_sip,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan saat login.' });
  }
}

