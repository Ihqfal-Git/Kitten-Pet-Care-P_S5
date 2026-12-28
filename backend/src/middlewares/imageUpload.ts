import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { NextFunction, Request, Response } from 'express';

const IMAGE_EXTENSIONS = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

interface ImageUploadOptions {
  directory: string;
  fieldName: string;
  filePrefix: string;
  label: string;
}

export async function validasiKontenGambar(file: Express.Multer.File): Promise<boolean> {
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    if (file.mimetype === 'image/jpeg') {
      return bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    }
    if (file.mimetype === 'image/png') {
      return (
        bytesRead >= 8 &&
        header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      );
    }
    return (
      file.mimetype === 'image/webp' &&
      bytesRead >= 12 &&
      header.toString('ascii', 0, 4) === 'RIFF' &&
      header.toString('ascii', 8, 12) === 'WEBP'
    );
  } finally {
    await handle.close();
  }
}

export function verifikasiKontenGambar(
  req: Request,
  res: Response,
  next: NextFunction,
  label: string
): void {
  const file = req.file;
  if (!file) {
    next();
    return;
  }

  void (async () => {
    try {
      if (await validasiKontenGambar(file)) {
        next();
        return;
      }
      await hapusFotoUnggahan(file);
      res.status(400).json({ message: `Isi file foto ${label} tidak cocok dengan formatnya.` });
    } catch (error) {
      await hapusFotoUnggahan(file);
      console.error(`Gagal memvalidasi isi file foto ${label}.`, error);
      res.status(500).json({ message: `Foto ${label} belum dapat divalidasi.` });
    }
  })();
}

export function privateImagePath(directory: string, filename: string): string {
  return path.resolve(__dirname, '..', '..', 'private_uploads', directory, path.basename(filename));
}

function createImageUpload(options: ImageUploadOptions) {
  const uploadDir = path.resolve(__dirname, '..', '..', 'private_uploads', options.directory);
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const middleware = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, callback) => callback(null, uploadDir),
      filename: (_req, file, callback) => {
        const extension = IMAGE_EXTENSIONS.get(file.mimetype);
        if (!extension) {
          callback(new Error(`Foto ${options.label} harus berformat JPG, PNG, atau WEBP.`), '');
          return;
        }
        callback(
          null,
          `${options.filePrefix}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`
        );
      },
    }),
    fileFilter: (_req, file, callback) => {
      if (!IMAGE_EXTENSIONS.has(file.mimetype)) {
        callback(new Error(`Foto ${options.label} harus berformat JPG, PNG, atau WEBP.`));
        return;
      }
      callback(null, true);
    },
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 30, fieldSize: 64 * 1024, parts: 35 },
  }).single(options.fieldName);

  return (req: Request, res: Response, next: NextFunction): void => {
    middleware(req, res, (error: unknown) => {
      if (error) {
        const message =
          error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
            ? `Ukuran foto ${options.label} maksimal 5 MB.`
            : error instanceof Error
              ? error.message
              : `Gagal mengunggah foto ${options.label}.`;
        res.status(400).json({ message });
        return;
      }
      verifikasiKontenGambar(req, res, next, options.label);
    });
  };
}

export const uploadFotoHewan = createImageUpload({
  directory: 'hewan',
  fieldName: 'foto_hewan',
  filePrefix: 'hewan',
  label: 'hewan',
});

export const uploadFotoKondisi = createImageUpload({
  directory: 'kondisi',
  fieldName: 'foto_kondisi',
  filePrefix: 'kondisi',
  label: 'kondisi hewan',
});

export const uploadFotoProduk = createImageUpload({
  directory: 'produk',
  fieldName: 'foto_produk',
  filePrefix: 'produk',
  label: 'produk',
});

export const uploadBuktiPesanan = createImageUpload({
  directory: 'bukti_pesanan',
  fieldName: 'bukti_transfer',
  filePrefix: 'bukti-pesanan',
  label: 'bukti pembayaran pesanan',
});

export async function hapusFotoUnggahan(file: Express.Multer.File | undefined): Promise<void> {
  if (!file) return;
  try {
    await fs.promises.unlink(file.path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Gagal menghapus foto unggahan yang tidak tersimpan.', error);
    }
  }
}

export async function hapusFotoTersimpan(directory: string, filename: string | null): Promise<void> {
  if (!filename) return;
  try {
    await fs.promises.unlink(privateImagePath(directory, filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Gagal menghapus foto master data.', error);
    }
  }
}
