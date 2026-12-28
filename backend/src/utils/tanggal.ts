const ZONA_WAKTU_KLINIK = 'Asia/Jakarta';

// Tanggal hari ini menurut zona waktu klinik (WIB), format YYYY-MM-DD.
export function tanggalHariIniWib(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_WAKTU_KLINIK,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

// Jam saat ini menurut zona waktu klinik (WIB), format HH:MM:SS.
export function jamSekarangWib(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA_WAKTU_KLINIK,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function selisihMenitDariJadwal(
  tanggal: unknown,
  jam: unknown,
  waktuSekarang = new Date()
): number | null {
  const tanggalDb = formatTanggalDb(tanggal);
  const jamDb = String(jam ?? '').slice(0, 5);
  if (!validasiFormatTanggal(tanggalDb) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jamDb)) {
    return null;
  }

  const jadwalMs = Date.parse(`${tanggalDb}T${jamDb}:00+07:00`);
  if (!Number.isFinite(jadwalMs)) return null;
  return Math.trunc((waktuSekarang.getTime() - jadwalMs) / 60000);
}

export function formatDurasiMenit(totalMenit: number): string {
  const menitAman = Math.max(0, Math.floor(totalMenit));
  const jam = Math.floor(menitAman / 60);
  const menit = menitAman % 60;
  if (jam === 0) return `${menit} menit`;
  return menit === 0 ? `${jam} jam` : `${jam} jam ${menit} menit`;
}

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function validasiFormatTanggal(tanggal: unknown): tanggal is string {
  if (typeof tanggal !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return false;
  const [y, m, d] = tanggal.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// Nama hari (Minggu..Sabtu) dari tanggal YYYY-MM-DD; null jika format tidak valid.
export function namaHariDariTanggal(tanggal: unknown): string | null {
  if (!validasiFormatTanggal(tanggal)) return null;
  const [y, m, d] = tanggal.split('-').map(Number);
  return NAMA_HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

// Menormalkan nilai kolom DATE (Date dari mysql2 atau string) menjadi YYYY-MM-DD.
export function formatTanggalDb(value: unknown): string {
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).slice(0, 10);
}
