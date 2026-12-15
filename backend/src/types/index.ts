export type UserRole = 'pelanggan' | 'admin_kasir' | 'dokter';

export interface JwtUserPayload {
  id_user: number;
  email: string;
  role: UserRole;
  nama_lengkap: string;
  no_sip?: string | null;
}

export type JenisAntrean = 'medis' | 'grooming';

export type StatusAntrean =
  | 'Menunggu'
  | 'Dipanggil'
  | 'Sedang Dilayani'
  | 'Selesai'
  | 'Dilewati';

