import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// Tanggal hari ini menurut zona waktu lokal browser (YYYY-MM-DD) untuk nilai awal input date.
export function tanggalLokalHariIni(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatJamPendek(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.match(/(\d{2}:\d{2})/);
  return match ? match[1] : null;
}

export function formatJadwalAntrean(item: {
  id_reservasi: number | null;
  jam_reservasi?: string | null;
  jam_mulai_slot?: string | null;
  jam_selesai_slot?: string | null;
}): string {
  const jamReservasi = formatJamPendek(item.jam_reservasi);
  if (jamReservasi) return `${jamReservasi} WIB`;

  const mulai = formatJamPendek(item.jam_mulai_slot);
  const selesai = formatJamPendek(item.jam_selesai_slot);
  if (mulai && selesai) return `${mulai} - ${selesai} WIB`;
  if (mulai) return `${mulai} WIB`;

  return item.id_reservasi ? 'Jadwal belum tercatat' : 'Walk-In (tanpa booking)';
}

export function formatWaktuBooking(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTanggalAntrean(value: string | null | undefined): string {
  const date = value?.slice(0, 10) || '';
  return /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
    : date;
}

export function tautanWhatsApp(nomorTelepon: string | null | undefined, pesan: string): string | null {
  if (!nomorTelepon) return null;

  const digits = nomorTelepon.replace(/\D/g, '');
  const internationalNumber = digits.startsWith('00')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? `62${digits.slice(1)}`
      : digits.startsWith('8')
        ? `62${digits}`
        : digits;
  if (!/^\d{8,15}$/.test(internationalNumber)) return null;

  return `https://wa.me/${internationalNumber}?text=${encodeURIComponent(pesan)}`;
}

