import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import { PUBLIC_APP_URL, WA_ADMIN_NUMBER, WA_API_TOKEN, WA_API_URL, WA_PROVIDER } from '../config/env';

export function tautanAplikasi(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${PUBLIC_APP_URL}${cleanPath}`;
}

interface PhoneRow extends RowDataPacket {
  no_telepon: string | null;
}

export function normalisasiNomorIndonesia(nomorTujuan: string): string | null {
  let nomor = nomorTujuan.replace(/\D/g, '');
  if (nomor.startsWith('00')) nomor = nomor.slice(2);
  if (nomor.startsWith('08')) {
    nomor = `62${nomor.slice(1)}`;
  } else if (nomor.startsWith('628')) {
    // sudah format E.164 Indonesia
  } else if (nomor.startsWith('8') && !nomorTujuan.trim().startsWith('+')) {
    nomor = `62${nomor}`;
  } else {
    return null;
  }
  if (nomor.length < 10 || nomor.length > 15) return null;
  return nomor;
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(WA_API_URL && WA_API_TOKEN);
}

export async function kirimWhatsApp(nomorTujuan: string, pesan: string): Promise<boolean> {
  const nomor = normalisasiNomorIndonesia(nomorTujuan);
  if (!WA_API_URL || !WA_API_TOKEN || !nomor || !pesan.trim()) return false;

  let headers: Record<string, string>;
  let body: Record<string, string>;

  if (WA_PROVIDER === 'fonnte') {
    headers = {
      Authorization: WA_API_TOKEN,
      'Content-Type': 'application/json',
    };
    body = {
      target: nomor,
      message: pesan,
    };
  } else if (WA_PROVIDER === 'wablas') {
    headers = {
      Authorization: WA_API_TOKEN,
      'Content-Type': 'application/json',
    };
    body = {
      phone: nomor,
      message: pesan,
    };
  } else {
    headers = {
      Authorization: `Bearer ${WA_API_TOKEN}`,
      'Content-Type': 'application/json',
    };
    body = {
      to: nomor,
      message: pesan,
    };
  }

  try {
    const response = await fetch(WA_API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(7000),
      redirect: 'error',
    });

    if (!response.ok) {
      console.error(`Gateway WhatsApp (${WA_PROVIDER}) merespons HTTP ${response.status}.`);
      return false;
    }

    return true;
  } catch (error) {
    console.error(`Pengiriman WhatsApp (${WA_PROVIDER}) gagal:`, error);
    return false;
  }
}

export async function kirimWhatsAppKeAdmin(pesan: string): Promise<number> {
  if (!isWhatsAppConfigured() || !pesan.trim()) return 0;

  let targets: string[] = [];
  if (WA_ADMIN_NUMBER) {
    targets = WA_ADMIN_NUMBER.split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  } else {
    try {
      const [rows] = await pool.query<PhoneRow[]>(
        `SELECT no_telepon
         FROM users
         WHERE role = 'admin_kasir' AND status_aktif = TRUE AND no_telepon IS NOT NULL AND TRIM(no_telepon) <> ''`
      );
      targets = rows.map((row) => String(row.no_telepon || '').trim()).filter(Boolean);
    } catch (error) {
      console.error('Gagal mengambil nomor WhatsApp admin:', error);
      return 0;
    }
  }

  const uniqueTargets = Array.from(
    new Set(targets.map((n) => normalisasiNomorIndonesia(n)).filter((n): n is string => Boolean(n)))
  );
  if (uniqueTargets.length === 0) return 0;

  const results = await Promise.all(uniqueTargets.map((nomor) => kirimWhatsApp(nomor, pesan)));
  return results.filter(Boolean).length;
}

export async function kirimWhatsAppKeUser(idUser: number, pesan: string): Promise<boolean> {
  if (!isWhatsAppConfigured() || !Number.isInteger(idUser) || idUser <= 0 || !pesan.trim()) return false;
  try {
    const [rows] = await pool.query<PhoneRow[]>(
      'SELECT no_telepon FROM users WHERE id_user = ? LIMIT 1',
      [idUser]
    );
    const phone = String(rows[0]?.no_telepon || '').trim();
    if (!phone) return false;
    return await kirimWhatsApp(phone, pesan);
  } catch (error) {
    console.error('Gagal mengambil nomor WhatsApp pelanggan:', error);
    return false;
  }
}
