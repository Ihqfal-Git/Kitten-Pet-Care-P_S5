import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { SMTP_CONFIG, PUBLIC_APP_URL } from '../config/env';

export function buatTokenVerifikasiEmail(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString('base64url');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, hash };
}

export async function kirimTautanVerifikasiEmail(
  alamatEmail: string,
  nama: string,
  token: string
): Promise<void> {
  if (!SMTP_CONFIG) throw new Error('Pengiriman email belum dikonfigurasi.');

  const transporter = nodemailer.createTransport({
    host: SMTP_CONFIG.host,
    port: SMTP_CONFIG.port,
    secure: SMTP_CONFIG.secure,
    requireTLS: !SMTP_CONFIG.secure,
    auth: {
      user: SMTP_CONFIG.user,
      pass: SMTP_CONFIG.password,
    },
  });
  const verificationUrl = `${PUBLIC_APP_URL}/login?verify_email=${encodeURIComponent(token)}`;

  await transporter.sendMail({
    from: SMTP_CONFIG.from,
    to: alamatEmail,
    subject: 'Verifikasi email Kitten Pet Care',
    text: [
      `Halo ${nama},`,
      '',
      'Klik tautan berikut untuk mengaktifkan akun Kitten Pet Care:',
      verificationUrl,
      '',
      'Tautan berlaku selama 30 menit. Jika kamu tidak membuat akun ini, abaikan email ini.',
    ].join('\n'),
  });
}
