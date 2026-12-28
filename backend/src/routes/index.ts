import { Router } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import {
  getAuthConfig,
  kirimUlangVerifikasiEmail,
  login,
  loginDenganGoogle,
  registerPelanggan,
  verifikasiEmail,
} from '../controllers/authController';
import { getFotoProdukPublik, getJadwalSlotTersedia, getKatalogPublik } from '../controllers/katalogController';
import {
  buatAntreanWalkIn,
  getAntreanAdmin,
  getAntreanHariIni,
  updateStatusAntrean,
} from '../controllers/antreanController';
import {
  createHewan,
  deleteHewan,
  getFotoHewan,
  getHewanSaya,
  getSemuaHewan,
  updateHewan,
} from '../controllers/hewanController';
import {
  batalkanReservasiAdmin,
  batalkanReservasiSaya,
  createReservasi,
  createPerubahanJadwalReservasi,
  getBuktiTransfer,
  getFotoKondisi,
  getReservasiSaya,
  ingatkanAdminAntrean,
  getPerubahanJadwalMenunggu,
  getReservasiVerifikasi,
  uploadBuktiBayar,
  uploadBuktiSingle,
  verifikasiPerubahanJadwal,
  verifikasiReservasi,
} from '../controllers/reservasiController';
import {
  getAntreanMedisSiapPeriksa,
  simpanPelayananMedis,
} from '../controllers/pelayananController';
import {
  getRiwayatPelanggan,
  prosesTransaksiPOS,
} from '../controllers/kasirController';
import {
  createLayanan,
  createProduk,
  deleteLayanan,
  deleteProduk,
  getFotoProduk,
  getKatalogAdmin,
  getLaporanOmset,
  updateLayanan,
  updateProduk,
} from '../controllers/laporanController';
import {
  getNotifikasiSaya,
  tandaiNotifikasiDibaca,
  tandaiSemuaNotifikasiDibaca,
} from '../controllers/notifikasiController';
import {
  batalkanPesananSaya,
  createPesananProduk,
  getBuktiPesanan,
  getPesananAdmin,
  getPesananSaya,
  updateStatusPesananAdmin,
  uploadBuktiPesanan as handleUploadBuktiPesanan,
} from '../controllers/pesananController';
import { authenticate, requireRole, requireVeterinarian } from '../middlewares/auth';
import { uploadBuktiPesanan, uploadFotoHewan, uploadFotoKondisi, uploadFotoProduk } from '../middlewares/imageUpload';
import { rateLimit } from '../middlewares/rateLimit';
import { asyncHandler } from '../utils/http';
import {
  getPengaturanPembayaran,
  updatePengaturanPembayaran,
  uploadQrisImage,
} from '../controllers/paymentSettingsController';

const loginLimiter = rateLimit({
  key: 'login',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak percobaan login.',
});

const registerLimiter = rateLimit({
  key: 'register',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Terlalu banyak percobaan registrasi.',
});

const googleLoginLimiter = rateLimit({
  key: 'google-login',
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Terlalu banyak percobaan Google Sign-In.',
});

const emailVerificationLimiter = rateLimit({
  key: 'email-verification',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Terlalu banyak permintaan verifikasi email.',
});

export function createApiRouter(io: SocketIOServer): Router {
  const router = Router();

  // Rute Publik (Pengunjung)
  router.get('/auth/config', getAuthConfig);
  router.post('/auth/register', registerLimiter, asyncHandler(registerPelanggan));
  router.post('/auth/login', loginLimiter, asyncHandler(login));
  router.post('/auth/google', googleLoginLimiter, asyncHandler(loginDenganGoogle));
  router.post('/auth/verify-email', emailVerificationLimiter, asyncHandler(verifikasiEmail));
  router.post('/auth/verify-email/resend', emailVerificationLimiter, asyncHandler(kirimUlangVerifikasiEmail));
  router.get('/auth/session', asyncHandler(authenticate), (_req, res) => res.sendStatus(204));
  router.get('/katalog', asyncHandler(getKatalogPublik));
  router.get('/katalog/produk/:id/foto', asyncHandler(getFotoProdukPublik));
  router.get('/jadwal-slot', asyncHandler(getJadwalSlotTersedia));
  router.get('/antrean/live', asyncHandler(getAntreanHariIni));
  router.get('/payment-settings', asyncHandler(getPengaturanPembayaran));

  // Rute Terproteksi Pelanggan (SD-04, SD-05, SD-06, SD-11)
  router.get('/hewan', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler(getHewanSaya));
  router.get('/hewan/:id/foto', asyncHandler(authenticate), requireRole('pelanggan', 'admin_kasir'), asyncHandler(getFotoHewan));
  router.post('/hewan', asyncHandler(authenticate), requireRole('pelanggan'), uploadFotoHewan, asyncHandler(createHewan));
  router.put('/hewan/:id', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler(updateHewan));
  router.delete('/hewan/:id', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler(deleteHewan));

  router.get('/reservasi', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler(getReservasiSaya));
  router.post('/reservasi/:id/ingatkan-admin', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler((req, res) =>
    ingatkanAdminAntrean(req, res, io)
  ));
  router.get(
    '/reservasi/:id/foto-kondisi',
    asyncHandler(authenticate),
    requireRole('pelanggan', 'admin_kasir'),
    asyncHandler(getFotoKondisi)
  );
  router.post('/reservasi', asyncHandler(authenticate), requireRole('pelanggan'), uploadFotoKondisi, asyncHandler((req, res) =>
    createReservasi(req, res, io)
  ));
  router.post('/reservasi/:id/perubahan-jadwal', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler((req, res) =>
    createPerubahanJadwalReservasi(req, res, io)
  ));
  router.patch('/reservasi/:id/batal', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler((req, res) =>
    batalkanReservasiSaya(req, res, io)
  ));
  router.post(
    '/reservasi/:id/bukti',
    asyncHandler(authenticate),
    requireRole('pelanggan'),
    uploadBuktiSingle,
    asyncHandler((req, res) => uploadBuktiBayar(req, res, io))
  );
  router.get('/reservasi/:id/bukti', asyncHandler(authenticate), requireRole('pelanggan', 'admin_kasir'), asyncHandler(getBuktiTransfer));
  router.get('/riwayat', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler(getRiwayatPelanggan));

  // Pesanan Produk Ambil di Klinik (Click & Collect)
  router.get('/pesanan-produk', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler(getPesananSaya));
  router.post('/pesanan-produk', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler((req, res) =>
    createPesananProduk(req, res, io)
  ));
  router.post(
    '/pesanan-produk/:id/bukti',
    asyncHandler(authenticate),
    requireRole('pelanggan'),
    uploadBuktiPesanan,
    asyncHandler((req, res) => handleUploadBuktiPesanan(req, res, io))
  );
  router.get('/pesanan-produk/:id/bukti', asyncHandler(authenticate), requireRole('pelanggan', 'admin_kasir'), asyncHandler(getBuktiPesanan));
  router.patch('/pesanan-produk/:id/batal', asyncHandler(authenticate), requireRole('pelanggan'), asyncHandler((req, res) =>
    batalkanPesananSaya(req, res, io)
  ));

  // Notifikasi untuk pengguna yang sedang login
  router.get('/notifikasi', asyncHandler(authenticate), asyncHandler(getNotifikasiSaya));
  router.patch('/notifikasi/baca-semua', asyncHandler(authenticate), asyncHandler(tandaiSemuaNotifikasiDibaca));
  router.patch('/notifikasi/:id/baca', asyncHandler(authenticate), asyncHandler(tandaiNotifikasiDibaca));

  // Rute Terproteksi Admin & Kasir (SD-07, SD-08, SD-10, SD-12, SD-13)
  router.get('/admin/antrean', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getAntreanAdmin));
  router.get('/admin/hewan', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getSemuaHewan));
  router.get('/admin/reservasi', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getReservasiVerifikasi));
  router.get('/admin/perubahan-jadwal', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getPerubahanJadwalMenunggu));
  router.patch('/admin/perubahan-jadwal/:id/verifikasi', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler((req, res) =>
    verifikasiPerubahanJadwal(req, res, io)
  ));
  router.patch('/admin/reservasi/:id/verifikasi', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler((req, res) =>
    verifikasiReservasi(req, res, io)
  ));
  router.patch('/admin/reservasi/:id/batal', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler((req, res) =>
    batalkanReservasiAdmin(req, res, io)
  ));

  router.post('/antrean/walk-in', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler((req, res) =>
    buatAntreanWalkIn(req, res, io)
  ));
  router.patch('/antrean/:id/status', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler((req, res) =>
    updateStatusAntrean(req, res, io)
  ));

  // Pemeriksaan medis adalah fungsi internal pada peran Admin & Kasir (wajib No. SIP dokter).
  router.get('/admin/pelayanan/antrean', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getAntreanMedisSiapPeriksa));
  router.post(
    '/admin/pelayanan',
    asyncHandler(authenticate),
    requireRole('admin_kasir'),
    requireVeterinarian,
    asyncHandler((req, res) => simpanPelayananMedis(req, res, io))
  );

  router.post('/admin/kasir/transaksi', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(prosesTransaksiPOS));
  router.get('/admin/master/katalog', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getKatalogAdmin));
  router.post('/admin/master/layanan', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(createLayanan));
  router.put('/admin/master/layanan/:id', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(updateLayanan));
  router.delete('/admin/master/layanan/:id', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(deleteLayanan));
  router.post('/admin/master/produk', asyncHandler(authenticate), requireRole('admin_kasir'), uploadFotoProduk, asyncHandler(createProduk));
  router.put('/admin/master/produk/:id', asyncHandler(authenticate), requireRole('admin_kasir'), uploadFotoProduk, asyncHandler(updateProduk));
  router.delete('/admin/master/produk/:id', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(deleteProduk));
  router.get('/admin/master/produk/:id/foto', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getFotoProduk));
  router.get('/admin/laporan', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getLaporanOmset));
  router.get('/admin/pesanan-produk', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler(getPesananAdmin));
  router.patch('/admin/pesanan-produk/:id/status', asyncHandler(authenticate), requireRole('admin_kasir'), asyncHandler((req, res) =>
    updateStatusPesananAdmin(req, res, io)
  ));
  router.put(
    '/admin/payment-settings',
    asyncHandler(authenticate),
    requireRole('admin_kasir'),
    uploadQrisImage,
    asyncHandler(updatePengaturanPembayaran)
  );

  return router;
}
