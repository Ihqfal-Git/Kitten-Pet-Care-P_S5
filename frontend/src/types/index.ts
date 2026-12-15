export type UserRole = 'pelanggan' | 'admin_kasir' | 'dokter';

export interface UserSession {
  id_user: number;
  nama_lengkap: string;
  email: string;
  no_telepon?: string;
  role: UserRole;
  no_member?: string | null;
  total_kunjungan?: number;
  kode_pegawai?: string | null;
  no_sip?: string | null;
}

export interface KategoriItem {
  id_kategori: number;
  nama_kategori: string;
  tipe: 'layanan' | 'produk';
  deskripsi: string | null;
}

export interface LayananItem {
  id_layanan: number;
  id_kategori: number;
  nama_layanan: string;
  nama_kategori: string;
  tarif: string | number;
  estimasi_durasi: number;
  deskripsi: string | null;
  status_aktif?: boolean | number;
}

export interface ProdukItem {
  id_produk: number;
  id_kategori: number;
  nama_produk: string;
  nama_kategori: string;
  harga_jual: string | number;
  stok: number;
  satuan: string;
  deskripsi: string | null;
  status_aktif?: boolean | number;
}

export interface SlotItem {
  id_slot: number;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  kuota_maksimal: number;
  sisa_kuota: number;
}

export interface HewanItem {
  id_hewan: number;
  id_user: number;
  nama_hewan: string;
  jenis_hewan: string;
  ras: string | null;
  jenis_kelamin: 'Jantan' | 'Betina';
  tanggal_lahir: string | null;
  berat_badan: number | null;
  catatan_khusus: string | null;
}

export interface ReservasiItem {
  id_reservasi: number;
  kode_booking: string;
  id_user: number;
  id_hewan: number;
  id_slot: number;
  id_layanan: number;
  nama_hewan: string;
  nama_layanan: string;
  nama_pelanggan?: string;
  no_telepon?: string;
  hari?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  tanggal_reservasi: string;
  keluhan_awal: string | null;
  total_biaya: number;
  bukti_transfer: string | null;
  bank_pengirim: string | null;
  nominal_transfer: number | null;
  status_pembayaran: string;
  nomor_antrean: string | null;
  status_antrean?: string | null;
  created_at: string;
}

export interface AntreanItem {
  id_antrean: number;
  id_reservasi: number | null;
  nomor_antrean: string;
  jenis_antrean: 'medis' | 'grooming';
  tanggal_antrean: string;
  waktu_panggil: string | null;
  status_antrean: 'Menunggu' | 'Dipanggil' | 'Sedang Dilayani' | 'Selesai' | 'Dilewati';
}

export interface AntreanMedisRow {
  id_antrean: number;
  nomor_antrean: string;
  status_antrean: string;
  id_reservasi: number | null;
  keluhan_awal: string | null;
  id_hewan: number | null;
  nama_hewan: string | null;
  ras: string | null;
  berat_badan: number | null;
  catatan_khusus: string | null;
  nama_pemilik: string | null;
  id_pelayanan: number | null;
}

