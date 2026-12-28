import crypto from 'crypto';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { GOOGLE_CLIENT_ID, JWT_SECRET, SMTP_CONFIG } from '../config/env';
import { JwtUserPayload } from '../types';
import { tanggalHariIniWib } from '../utils/tanggal';
import { buatTokenVerifikasiEmail, kirimTautanVerifikasiEmail } from '../utils/emailVerification';

const googleClient = new OAuth2Client();

interface UserRow extends RowDataPacket {
  id_user: number;
  nama_lengkap: string;
  email: string;
  password: string;
  no_telepon: string;
  alamat: string | null;
  role: 'pelanggan' | 'admin_kasir';
  no_member: string | null;
  total_kunjungan: number;
  kode_pegawai: string | null;
  no_sip: string | null;
  status_aktif: number;
  email_verified: number;
  token_version?: number;
}

// SD-02: Registrasi Akun Pelanggan Baru
export async function registerPelanggan(req: Request, res: Response): Promise<void> {
  const namaLengkap = typeof req.body.nama_lengkap === 'string' ? req.body.nama_lengkap.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const noTelepon = typeof req.body.no_telepon === 'string' ? req.body.no_telepon.trim() : '';
  const alamat = typeof req.body.alamat === 'string' ? req.body.alamat.trim() : '';

  if (!namaLengkap || !email || !password || !noTelepon) {
    res.status(400).json({ message: 'Nama lengkap, email, password, dan nomor WhatsApp wajib diisi.' });
    return;
  }
  if (namaLengkap.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    res.status(400).json({ message: 'Nama atau alamat email tidak valid.' });
    return;
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    res.status(400).json({ message: 'Password harus terdiri dari 8 sampai 72 byte karakter.' });
    return;
  }
  if (noTelepon.length > 20 || !/^\+?[0-9\s()-]{8,20}$/.test(noTelepon)) {
    res.status(400).json({ message: 'Nomor WhatsApp tidak valid.' });
    return;
  }
  if (!SMTP_CONFIG) {
    res.status(503).json({ message: 'Verifikasi email belum siap. Admin perlu mengatur layanan SMTP terlebih dahulu.' });
    return;
  }

  const conn = await pool.getConnection();
  let newUserId: number | null = null;
  let verificationToken = '';
  let userCommitted = false;
  let transactionOpen = false;
  try {
    const [existing] = await conn.query<UserRow[]>(
      'SELECT id_user FROM users WHERE email = ? OR no_telepon = ? LIMIT 1',
      [email, noTelepon]
    );

    if (existing.length > 0) {
      res.status(409).json({ message: 'Email atau nomor WhatsApp sudah terdaftar.' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const noMember = `MBR-${tanggalHariIniWib().slice(0, 4)}-${crypto.randomInt(1000, 10000)}`;
    const token = buatTokenVerifikasiEmail();
    await conn.beginTransaction();
    transactionOpen = true;
    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO users (nama_lengkap, email, password, no_telepon, alamat, role, no_member, email_verified)
       VALUES (?, ?, ?, ?, ?, 'pelanggan', ?, FALSE)`,
      [namaLengkap, email, hashedPassword, noTelepon, alamat || null, noMember]
    );
    newUserId = result.insertId;
    verificationToken = token.token;
    await conn.query(
      'INSERT INTO email_verification_tokens (id_user, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))',
      [newUserId, token.hash]
    );
    await conn.commit();
    transactionOpen = false;
    userCommitted = true;

    await kirimTautanVerifikasiEmail(email, namaLengkap, verificationToken);
    res.status(201).json({
      message: 'Tautan verifikasi dikirim. Buka emailmu untuk mengaktifkan akun.',
      data: {
        id_user: newUserId,
        nama_lengkap: namaLengkap,
        email,
        no_telepon: noTelepon,
        role: 'pelanggan',
        no_member: noMember,
      },
    });
  } catch (error) {
    if (transactionOpen) {
      try {
        await conn.rollback();
      } catch (rbErr) {
        console.error('Rollback gagal saat registrasi:', rbErr);
      }
    }
    if ((error as { code?: string })?.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'Email atau nomor WhatsApp sudah terdaftar.' });
      return;
    }
    console.error('Registrasi atau pengiriman verifikasi email gagal.', error);
    res.status(503).json({
      code: userCommitted ? 'VERIFICATION_EMAIL_FAILED' : undefined,
      message: userCommitted
        ? 'Akun sudah dibuat, tetapi email verifikasi belum terkirim. Gunakan opsi kirim ulang email.'
        : 'Registrasi belum berhasil. Coba lagi.',
    });
  } finally {
    conn.release();
  }
}

// SD-03: Autentikasi Login Pengguna (Single Table Inheritance: Pelanggan & AdminKasir)
const DUMMY_PASSWORD_HASH = '$2a$10$JCsiAJXDlkiJY3cXq1w9CuX2iBic5i9LoCSGRIieRbpWzyQAZUsoS';

export async function login(req: Request, res: Response): Promise<void> {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!email || !password || Buffer.byteLength(password, 'utf8') > 72) {
    res.status(400).json({ message: 'Email dan password wajib diisi.' });
    return;
  }

  try {
    const [rows] = await pool.query<UserRow[]>(
      'SELECT * FROM users WHERE email = ? AND status_aktif = TRUE LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
      res.status(401).json({ message: 'Email atau password salah.' });
      return;
    }

    const user = rows[0];
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      res.status(401).json({ message: 'Email atau password salah.' });
      return;
    }
    if (!user.email_verified) {
      res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Verifikasi email dari kotak masuk sebelum masuk.' });
      return;
    }

    const payload: JwtUserPayload = {
      id_user: user.id_user,
      email: user.email,
      role: user.role,
      nama_lengkap: user.nama_lengkap,
      no_sip: user.no_sip,
      token_version: Number(user.token_version ?? 0),
    };

    const token = jwt.sign(payload, JWT_SECRET, { algorithm: 'HS256', expiresIn: '12h' });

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

export function getAuthConfig(_req: Request, res: Response): void {
  res.json({
    googleEnabled: Boolean(GOOGLE_CLIENT_ID),
    googleClientId: GOOGLE_CLIENT_ID,
    emailVerificationEnabled: Boolean(SMTP_CONFIG),
  });
}

export async function verifikasiEmail(req: Request, res: Response): Promise<void> {
  const token = typeof req.body.token === 'string' ? req.body.token : '';
  if (token.length < 32 || token.length > 128) {
    res.status(400).json({ message: 'Tautan verifikasi tidak valid atau sudah kedaluwarsa.' });
    return;
  }
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT t.id_token, t.id_user
       FROM email_verification_tokens t
       WHERE t.token_hash = ? AND t.expires_at > UTC_TIMESTAMP()
       LIMIT 1
       FOR UPDATE`,
      [tokenHash]
    );
    if (rows.length === 0) {
      await conn.rollback();
      res.status(400).json({ message: 'Tautan verifikasi tidak valid atau sudah kedaluwarsa.' });
      return;
    }
    await conn.query('UPDATE users SET email_verified = TRUE WHERE id_user = ?', [rows[0].id_user]);
    await conn.query('DELETE FROM email_verification_tokens WHERE id_user = ?', [rows[0].id_user]);
    await conn.commit();
    res.json({ message: 'Email berhasil diverifikasi. Sekarang kamu bisa masuk.' });
  } catch (error) {
    await conn.rollback();
    console.error('Verifikasi email gagal.', error);
    res.status(500).json({ message: 'Email belum dapat diverifikasi. Coba lagi.' });
  } finally {
    conn.release();
  }
}

export async function kirimUlangVerifikasiEmail(req: Request, res: Response): Promise<void> {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    res.status(400).json({ message: 'Masukkan alamat email yang valid.' });
    return;
  }
  if (!SMTP_CONFIG) {
    res.status(503).json({ message: 'Pengiriman email belum dikonfigurasi.' });
    return;
  }

  const conn = await pool.getConnection();
  let transactionOpen = false;
  try {
    const [rows] = await conn.query<UserRow[]>(
      `SELECT id_user, nama_lengkap, email_verified FROM users WHERE email = ? AND role = 'pelanggan' LIMIT 1`,
      [email]
    );
    if (rows.length > 0 && !rows[0].email_verified) {
      const token = buatTokenVerifikasiEmail();
      await conn.beginTransaction();
      transactionOpen = true;
      await conn.query('DELETE FROM email_verification_tokens WHERE id_user = ?', [rows[0].id_user]);
      await conn.query(
        'INSERT INTO email_verification_tokens (id_user, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))',
        [rows[0].id_user, token.hash]
      );
      await conn.commit();
      transactionOpen = false;
      await kirimTautanVerifikasiEmail(email, rows[0].nama_lengkap, token.token);
    }
    res.status(202).json({ message: 'Jika akun perlu diverifikasi, tautan baru akan dikirim ke alamat tersebut.' });
  } catch (error) {
    if (transactionOpen) await conn.rollback();
    console.error('Pengiriman ulang verifikasi email gagal.', error);
    res.status(503).json({ message: 'Tautan verifikasi belum dapat dikirim. Coba lagi nanti.' });
  } finally {
    conn.release();
  }
}

export async function loginDenganGoogle(req: Request, res: Response): Promise<void> {
  const credential = typeof req.body.credential === 'string' ? req.body.credential : '';
  const phone = typeof req.body.no_telepon === 'string' ? req.body.no_telepon.trim() : '';
  const alamat = typeof req.body.alamat === 'string' ? req.body.alamat.trim().slice(0, 255) : '';
  const customName = typeof req.body.nama_lengkap === 'string' ? req.body.nama_lengkap.trim().slice(0, 100) : '';
  if (!GOOGLE_CLIENT_ID) {
    res.status(503).json({ message: 'Google Sign-In belum dikonfigurasi.' });
    return;
  }
  if (!credential || credential.length > 8192) {
    res.status(400).json({ message: 'Kredensial Google tidak valid.' });
    return;
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const email = payload?.email?.trim().toLowerCase() || '';
    const emailVerified = payload?.email_verified === true;
    const name = payload?.name?.trim() || '';
    if (!email || !emailVerified || !name) {
      res.status(401).json({ message: 'Google tidak mengonfirmasi alamat email akun ini.' });
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<UserRow[]>(
        'SELECT * FROM users WHERE email = ? LIMIT 1 FOR UPDATE',
        [email]
      );
      let user: UserRow;
      if (rows.length > 0) {
        user = rows[0];
        if (user.role !== 'pelanggan') {
          await conn.rollback();
          res.status(403).json({ message: 'Akun staf harus masuk menggunakan password staf.' });
          return;
        }
        if (!user.status_aktif) {
          await conn.rollback();
          res.status(403).json({ message: 'Akun ini sedang dinonaktifkan.' });
          return;
        }
        if (!user.email_verified) {
          await conn.query('UPDATE users SET email_verified = TRUE WHERE id_user = ?', [user.id_user]);
          await conn.query('DELETE FROM email_verification_tokens WHERE id_user = ?', [user.id_user]);
          user.email_verified = 1;
        }
      } else {
        if (!/^\+?[0-9\s()-]{8,20}$/.test(phone)) {
          await conn.rollback();
          res.status(422).json({
            code: 'PHONE_REQUIRED',
            message: 'Lengkapi nomor WhatsApp untuk menyelesaikan pendaftaran dengan Google.',
            profile: {
              email,
              nama_lengkap: name.slice(0, 100),
            },
          });
          return;
        }
        const [phoneRows] = await conn.query<RowDataPacket[]>(
          'SELECT id_user FROM users WHERE no_telepon = ? LIMIT 1',
          [phone]
        );
        if (phoneRows.length > 0) {
          await conn.rollback();
          res.status(409).json({ message: 'Nomor WhatsApp sudah dipakai akun lain.' });
          return;
        }
        const finalName = (customName || name).slice(0, 100);
        const passwordHash = await bcrypt.hash(crypto.randomBytes(48).toString('hex'), 10);
        const noMember = `MBR-${tanggalHariIniWib().slice(0, 4)}-${crypto.randomInt(1000, 10000)}`;
        const [created] = await conn.query<ResultSetHeader>(
          `INSERT INTO users (nama_lengkap, email, password, no_telepon, alamat, role, no_member, email_verified)
           VALUES (?, ?, ?, ?, ?, 'pelanggan', ?, TRUE)`,
          [finalName, email, passwordHash, phone, alamat || null, noMember]
        );
        const [createdRows] = await conn.query<UserRow[]>(
          'SELECT * FROM users WHERE id_user = ? LIMIT 1',
          [created.insertId]
        );
        user = createdRows[0];
      }
      await conn.commit();

      const payloadSession: JwtUserPayload = {
        id_user: user.id_user,
        email: user.email,
        role: user.role,
        nama_lengkap: user.nama_lengkap,
        no_sip: user.no_sip,
        token_version: Number(user.token_version ?? 0),
      };
      const sessionToken = jwt.sign(payloadSession, JWT_SECRET, { algorithm: 'HS256', expiresIn: '12h' });
      res.json({
        message: 'Google Sign-In berhasil.',
        token: sessionToken,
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
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Google Sign-In gagal.', error);
    res.status(401).json({ message: 'Google Sign-In belum berhasil. Coba lagi.' });
  }
}

