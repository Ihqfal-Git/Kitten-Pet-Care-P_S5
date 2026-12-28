import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db';
import { verifikasiKontenGambar } from '../middlewares/imageUpload';

export interface BankAccountItem {
  nama_bank: string;
  nomor_rekening: string;
  atas_nama: string;
  is_utama: boolean;
}

export interface EwalletAccountItem {
  nama_ewallet: string;
  nomor_ewallet: string;
  atas_nama_ewallet: string;
  is_utama: boolean;
}

interface PaymentSettings {
  nama_bank: string;
  nomor_rekening: string;
  atas_nama: string;
  nama_ewallet: string;
  nomor_ewallet: string;
  atas_nama_ewallet: string;
  qris_image_url: string | null;
  daftar_bank: BankAccountItem[];
  daftar_ewallet: EwalletAccountItem[];
}

interface PaymentSettingsRow extends RowDataPacket {
  nama_bank: string;
  nomor_rekening: string;
  atas_nama: string;
  nama_ewallet: string;
  nomor_ewallet: string;
  atas_nama_ewallet: string;
  qris_image_url: string | null;
  daftar_bank: string | BankAccountItem[] | null;
  daftar_ewallet: string | EwalletAccountItem[] | null;
}

const MAX_ACCOUNTS = 15;
const IMAGE_EXT_MAP = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);
const uploadDirectory = path.resolve(__dirname, '..', '..', 'uploads');

if (!fs.existsSync(uploadDirectory)) fs.mkdirSync(uploadDirectory, { recursive: true });

const qrisUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, file, callback) => {
      const extension = IMAGE_EXT_MAP.get(file.mimetype);
      if (!extension) {
        callback(new Error('QRIS harus berupa gambar JPG, PNG, atau WEBP.'), '');
        return;
      }
      callback(null, `qris-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`);
    },
  }),
  fileFilter: (_req, file, callback) => {
    if (!IMAGE_EXT_MAP.has(file.mimetype)) {
      callback(new Error('QRIS harus berupa gambar JPG, PNG, atau WEBP.'));
      return;
    }
    callback(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20, fieldSize: 128 * 1024, parts: 25 },
}).single('qris_image');

function defaultPaymentSettings(): PaymentSettings {
  const demoMode = process.env.NODE_ENV !== 'production';
  const namaBank = demoMode ? 'BANK DEMO' : '[ISI NAMA BANK]';
  const nomorRekening = demoMode ? 'DEMO-00000000' : '[ISI REKENING KLINIK]';
  const atasNama = demoMode ? 'Kitten Pet Care (DEMO)' : '[ISI NAMA PEMILIK REKENING]';
  const namaEwallet = demoMode ? 'E-WALLET DEMO' : '[ISI NAMA E-WALLET]';
  const nomorEwallet = demoMode ? 'DEMO-00000000' : '[ISI NOMOR E-WALLET]';
  const atasNamaEwallet = demoMode ? 'Kitten Pet Care (DEMO)' : '[ISI NAMA PEMILIK E-WALLET]';
  return {
    nama_bank: namaBank,
    nomor_rekening: nomorRekening,
    atas_nama: atasNama,
    nama_ewallet: namaEwallet,
    nomor_ewallet: nomorEwallet,
    atas_nama_ewallet: atasNamaEwallet,
    qris_image_url: null,
    daftar_bank: [
      { nama_bank: namaBank, nomor_rekening: nomorRekening, atas_nama: atasNama, is_utama: true },
    ],
    daftar_ewallet: [
      { nama_ewallet: namaEwallet, nomor_ewallet: nomorEwallet, atas_nama_ewallet: atasNamaEwallet, is_utama: true },
    ],
  };
}

function parseJsonArray<T>(raw: unknown): T[] | null {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : null;
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeBankList(raw: unknown): BankAccountItem[] | null {
  const arr = parseJsonArray<Record<string, unknown>>(raw);
  if (!arr || arr.length === 0 || arr.length > MAX_ACCOUNTS) return null;
  const result: BankAccountItem[] = [];
  for (const item of arr) {
    const nama_bank = typeof item?.nama_bank === 'string' ? item.nama_bank.trim() : '';
    const nomor_rekening = typeof item?.nomor_rekening === 'string' ? item.nomor_rekening.trim() : '';
    const atas_nama = typeof item?.atas_nama === 'string' ? item.atas_nama.trim() : '';
    if (!nama_bank || nama_bank.length > 80) return null;
    if (!nomor_rekening || nomor_rekening.length > 80) return null;
    if (!atas_nama || atas_nama.length > 100) return null;
    result.push({ nama_bank, nomor_rekening, atas_nama, is_utama: Boolean(item?.is_utama) });
  }
  const utamaIndex = result.findIndex((item) => item.is_utama);
  return result.map((item, idx) => ({ ...item, is_utama: idx === (utamaIndex >= 0 ? utamaIndex : 0) }));
}

function sanitizeEwalletList(raw: unknown): EwalletAccountItem[] | null {
  const arr = parseJsonArray<Record<string, unknown>>(raw);
  if (!arr || arr.length === 0 || arr.length > MAX_ACCOUNTS) return null;
  const result: EwalletAccountItem[] = [];
  for (const item of arr) {
    const nama_ewallet = typeof item?.nama_ewallet === 'string' ? item.nama_ewallet.trim() : '';
    const nomor_ewallet = typeof item?.nomor_ewallet === 'string' ? item.nomor_ewallet.trim() : '';
    const atas_nama_ewallet = typeof item?.atas_nama_ewallet === 'string' ? item.atas_nama_ewallet.trim() : '';
    if (!nama_ewallet || nama_ewallet.length > 40) return null;
    if (!nomor_ewallet || nomor_ewallet.length > 80) return null;
    if (!atas_nama_ewallet || atas_nama_ewallet.length > 100) return null;
    result.push({ nama_ewallet, nomor_ewallet, atas_nama_ewallet, is_utama: Boolean(item?.is_utama) });
  }
  const utamaIndex = result.findIndex((item) => item.is_utama);
  return result.map((item, idx) => ({ ...item, is_utama: idx === (utamaIndex >= 0 ? utamaIndex : 0) }));
}

function formatRow(row?: PaymentSettingsRow): PaymentSettings {
  if (!row) return defaultPaymentSettings();
  const parsedBanks = sanitizeBankList(row.daftar_bank);
  const parsedEwallets = sanitizeEwalletList(row.daftar_ewallet);
  const daftar_bank = parsedBanks ?? [
    {
      nama_bank: row.nama_bank,
      nomor_rekening: row.nomor_rekening,
      atas_nama: row.atas_nama,
      is_utama: true,
    },
  ];
  const daftar_ewallet = parsedEwallets ?? [
    {
      nama_ewallet: row.nama_ewallet,
      nomor_ewallet: row.nomor_ewallet,
      atas_nama_ewallet: row.atas_nama_ewallet,
      is_utama: true,
    },
  ];
  const primaryBank = daftar_bank.find((b) => b.is_utama) || daftar_bank[0];
  const primaryEwallet = daftar_ewallet.find((e) => e.is_utama) || daftar_ewallet[0];
  return {
    nama_bank: primaryBank.nama_bank,
    nomor_rekening: primaryBank.nomor_rekening,
    atas_nama: primaryBank.atas_nama,
    nama_ewallet: primaryEwallet.nama_ewallet,
    nomor_ewallet: primaryEwallet.nomor_ewallet,
    atas_nama_ewallet: primaryEwallet.atas_nama_ewallet,
    qris_image_url: row.qris_image_url ?? null,
    daftar_bank,
    daftar_ewallet,
  };
}

async function removeUploadedFile(filePath?: string): Promise<void> {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Gagal menghapus file QRIS yang tidak tersimpan.', error);
    }
  }
}

async function removePreviousQris(imageUrl: string | null): Promise<void> {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filename = imageUrl.slice('/uploads/'.length);
  if (path.basename(filename) !== filename || !filename.startsWith('qris-')) return;
  await removeUploadedFile(path.resolve(uploadDirectory, filename));
}

export function uploadQrisImage(req: Request, res: Response, next: NextFunction): void {
  qrisUpload(req, res, (error: unknown) => {
    if (error) {
      const message =
        error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran gambar QRIS maksimal 5 MB.'
          : error instanceof Error
            ? error.message
            : 'Gagal mengunggah gambar QRIS.';
      res.status(400).json({ message });
      return;
    }
    verifikasiKontenGambar(req, res, next, 'QRIS');
  });
}

export async function getPengaturanPembayaran(_req: Request, res: Response): Promise<void> {
  try {
    const [rows] = await pool.query<PaymentSettingsRow[]>(
      `SELECT nama_bank, nomor_rekening, atas_nama, nama_ewallet,
              nomor_ewallet, atas_nama_ewallet, qris_image_url,
              daftar_bank, daftar_ewallet
       FROM konfigurasi_pembayaran
       WHERE id_pengaturan = 1
       LIMIT 1`
    );
    res.json({ data: formatRow(rows[0]) });
  } catch (error) {
    console.error('Gagal memuat pengaturan pembayaran klinik.', error);
    res.status(500).json({ message: 'Gagal memuat informasi pembayaran klinik.' });
  }
}

export async function updatePengaturanPembayaran(req: Request, res: Response): Promise<void> {
  const hasBankList = req.body.daftar_bank !== undefined && req.body.daftar_bank !== '';
  const hasEwalletList = req.body.daftar_ewallet !== undefined && req.body.daftar_ewallet !== '';

  let daftarBank: BankAccountItem[] | null = null;
  if (hasBankList) {
    daftarBank = sanitizeBankList(req.body.daftar_bank);
  } else {
    daftarBank = sanitizeBankList([
      {
        nama_bank: req.body.nama_bank,
        nomor_rekening: req.body.nomor_rekening,
        atas_nama: req.body.atas_nama,
        is_utama: true,
      },
    ]);
  }

  let daftarEwallet: EwalletAccountItem[] | null = null;
  if (hasEwalletList) {
    daftarEwallet = sanitizeEwalletList(req.body.daftar_ewallet);
  } else {
    daftarEwallet = sanitizeEwalletList([
      {
        nama_ewallet: req.body.nama_ewallet,
        nomor_ewallet: req.body.nomor_ewallet,
        atas_nama_ewallet: req.body.atas_nama_ewallet,
        is_utama: true,
      },
    ]);
  }

  if (!daftarBank || !daftarEwallet) {
    await removeUploadedFile(req.file?.path);
    res.status(400).json({
      message: 'Lengkapi minimal 1 rekening bank dan 1 e-wallet dengan data yang valid (maks. 15 akun masing-masing).',
    });
    return;
  }

  const primaryBank = daftarBank.find((b) => b.is_utama) || daftarBank[0];
  const primaryEwallet = daftarEwallet.find((e) => e.is_utama) || daftarEwallet[0];

  try {
    const [oldRows] = await pool.query<PaymentSettingsRow[]>(
      `SELECT qris_image_url FROM konfigurasi_pembayaran WHERE id_pengaturan = 1 LIMIT 1`
    );
    const previousQris = oldRows[0]?.qris_image_url ?? null;
    const qrisImageUrl = req.file ? `/uploads/${req.file.filename}` : previousQris;

    await pool.query(
      `INSERT INTO konfigurasi_pembayaran
         (id_pengaturan, nama_bank, nomor_rekening, atas_nama, daftar_bank,
          nama_ewallet, nomor_ewallet, atas_nama_ewallet, daftar_ewallet, qris_image_url)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nama_bank = VALUES(nama_bank),
         nomor_rekening = VALUES(nomor_rekening),
         atas_nama = VALUES(atas_nama),
         daftar_bank = VALUES(daftar_bank),
         nama_ewallet = VALUES(nama_ewallet),
         nomor_ewallet = VALUES(nomor_ewallet),
         atas_nama_ewallet = VALUES(atas_nama_ewallet),
         daftar_ewallet = VALUES(daftar_ewallet),
         qris_image_url = COALESCE(VALUES(qris_image_url), qris_image_url)`,
      [
        primaryBank.nama_bank,
        primaryBank.nomor_rekening,
        primaryBank.atas_nama,
        JSON.stringify(daftarBank),
        primaryEwallet.nama_ewallet,
        primaryEwallet.nomor_ewallet,
        primaryEwallet.atas_nama_ewallet,
        JSON.stringify(daftarEwallet),
        req.file ? qrisImageUrl : null,
      ]
    );

    if (req.file && previousQris !== qrisImageUrl) await removePreviousQris(previousQris);
    res.json({
      message: 'Informasi pembayaran berhasil diperbarui.',
      data: {
        nama_bank: primaryBank.nama_bank,
        nomor_rekening: primaryBank.nomor_rekening,
        atas_nama: primaryBank.atas_nama,
        nama_ewallet: primaryEwallet.nama_ewallet,
        nomor_ewallet: primaryEwallet.nomor_ewallet,
        atas_nama_ewallet: primaryEwallet.atas_nama_ewallet,
        qris_image_url: qrisImageUrl,
        daftar_bank: daftarBank,
        daftar_ewallet: daftarEwallet,
      },
    });
  } catch (error) {
    await removeUploadedFile(req.file?.path);
    console.error('Gagal menyimpan pengaturan pembayaran klinik.', error);
    res.status(500).json({ message: 'Gagal menyimpan informasi pembayaran klinik.' });
  }
}
