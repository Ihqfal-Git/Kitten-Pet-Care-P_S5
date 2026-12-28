export type UserRole = 'pelanggan' | 'admin_kasir';

export interface JwtUserPayload {
  id_user: number;
  email: string;
  role: UserRole;
  nama_lengkap: string;
  no_sip?: string | null;
  token_version?: number;
}

export type JenisAntrean = 'medis' | 'grooming';

export type StatusAntrean =
  | 'Menunggu'
  | 'Dipanggil'
  | 'Sedang Dilayani'
  | 'Selesai'
  | 'Dilewati'
  | 'Dibatalkan';

