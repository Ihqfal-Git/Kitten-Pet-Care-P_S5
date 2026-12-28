export type UserRole = 'pelanggan' | 'admin_kasir';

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

export interface PaymentSettings {
  nama_bank: string;
  nomor_rekening: string;
  atas_nama: string;
  nama_ewallet: string;
  nomor_ewallet: string;
  atas_nama_ewallet: string;
  qris_image_url: string | null;
  daftar_bank?: BankAccountItem[];
  daftar_ewallet?: EwalletAccountItem[];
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
  foto_produk: string | null;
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
  foto_hewan: string | null;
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
  jam_reservasi?: string | null;
  jam_mulai?: string;
  jam_selesai?: string;
  tanggal_reservasi: string;
  keluhan_awal: string | null;
  foto_kondisi?: string | null;
  total_biaya: number;
  bukti_transfer: string | null;
  bank_pengirim: string | null;
  nominal_transfer: number | null;
  status_pembayaran: string;
  pesan_penolakan?: string | null;
  nomor_antrean: string | null;
  status_antrean?: string | null;
  status_perubahan_jadwal?: 'Menunggu Verifikasi' | 'Disetujui' | 'Ditolak' | null;
  tanggal_jadwal_awal?: string | null;
  jam_jadwal_awal?: string | null;
  tanggal_jadwal_baru?: string | null;
  jam_jadwal_baru?: string | null;
  alasan_penolakan_jadwal?: string | null;
  batas_pembayaran_ms?: number | string;
  alasan_pembatalan?: string | null;
  dibatalkan_oleh?: 'pelanggan' | 'admin' | 'sistem' | null;
  dibatalkan_pada?: string | null;
  pengingat_admin_terkirim?: boolean | number;
  created_at: string;
}

export interface PerubahanJadwalItem {
  id_perubahan_jadwal: number;
  id_reservasi: number;
  kode_booking: string;
  nama_pelanggan: string;
  nama_hewan: string;
  nama_layanan: string;
  tanggal_awal: string;
  jam_awal: string;
  tanggal_baru: string;
  jam_baru: string;
}

export interface AntreanItem {
  id_antrean: number;
  id_reservasi: number | null;
  nomor_antrean: string;
  jenis_antrean: 'medis' | 'grooming';
  tanggal_antrean: string;
  waktu_panggil: string | null;
  status_antrean: 'Menunggu' | 'Dipanggil' | 'Sedang Dilayani' | 'Selesai' | 'Dilewati';
  is_terlambat?: boolean | number;
  menit_terlambat?: number | null;
}

export interface AdminAntreanItem extends AntreanItem {
  sumber_antrean?: 'booking' | 'walk_in';
  kode_booking: string | null;
  tanggal_reservasi: string | null;
  jam_reservasi: string | null;
  jam_mulai_slot: string | null;
  jam_selesai_slot: string | null;
  keluhan_awal: string | null;
  catatan_khusus: string | null;
  status_pembayaran: string | null;
  total_biaya: number | string | null;
  waktu_booking: string | null;
  nama_layanan: string | null;
  nama_hewan: string | null;
  jenis_hewan: string | null;
  ras_hewan: string | null;
  nama_pelanggan: string | null;
  no_telepon_pemilik: string | null;
  no_member: string | null;
  jumlah_panggilan: number;
  cooldown_sisa_detik: number;
}

export interface AntreanMedisRow {
  id_antrean: number;
  nomor_antrean: string;
  status_antrean: string;
  id_reservasi: number | null;
  keluhan_awal: string | null;
  id_hewan: number | null;
  nama_hewan: string | null;
  jenis_hewan: string | null;
  foto_hewan: string | null;
  foto_kondisi: string | null;
  ras: string | null;
  berat_badan: number | null;
  catatan_khusus: string | null;
  nama_pemilik: string | null;
  id_pelayanan: number | null;
}

