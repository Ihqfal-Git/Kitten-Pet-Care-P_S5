import { Router } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { login, registerPelanggan } from '../controllers/authController';
import { getJadwalSlotTersedia, getKatalogPublik } from '../controllers/katalogController';
import {
  buatAntreanWalkIn,
  getAntreanHariIni,
  updateStatusAntrean,
} from '../controllers/antreanController';
import {
  createHewan,
  deleteHewan,
  getHewanSaya,
  getSemuaHewan,
  updateHewan,
} from '../controllers/hewanController';
import {
  createReservasi,
  getReservasiSaya,
  getReservasiVerifikasi,
  uploadBuktiBayar,
  uploadBuktiSingle,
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
  getKatalogAdmin,
  getLaporanOmset,
  updateLayanan,
  updateProduk,
} from '../controllers/laporanController';
import { getNotifikasiSaya, tandaiNotifikasiDibaca } from '../controllers/notifikasiController';
import { authenticate, requireRole } from '../middlewares/auth';
import { rateLimit } from '../middlewares/rateLimit';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak percobaan login.',
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Terlalu banyak percobaan registrasi.',
});

export function createApiRouter(io: SocketIOServer): Router {
  const router = Router();

  // Rute Publik (Pengunjung)
  router.post('/auth/register', registerLimiter, registerPelanggan);
  router.post('/auth/login', loginLimiter, login);
  router.get('/katalog', getKatalogPublik);
  router.get('/jadwal-slot', getJadwalSlotTersedia);
  router.get('/antrean/live', getAntreanHariIni);

  // Rute Terproteksi Pelanggan (SD-04, SD-05, SD-06, SD-11)
  router.get('/hewan', authenticate, requireRole('pelanggan'), getHewanSaya);
  router.post('/hewan', authenticate, requireRole('pelanggan'), createHewan);
  router.put('/hewan/:id', authenticate, requireRole('pelanggan'), updateHewan);
  router.delete('/hewan/:id', authenticate, requireRole('pelanggan'), deleteHewan);

  router.get('/reservasi', authenticate, requireRole('pelanggan'), getReservasiSaya);
  router.post('/reservasi', authenticate, requireRole('pelanggan'), createReservasi);
  router.post(
    '/reservasi/:id/bukti',
    authenticate,
    requireRole('pelanggan'),
    uploadBuktiSingle,
    uploadBuktiBayar
  );
  router.get('/riwayat', authenticate, requireRole('pelanggan'), getRiwayatPelanggan);

  // Notifikasi untuk pengguna yang sedang login
  router.get('/notifikasi', authenticate, getNotifikasiSaya);
  router.patch('/notifikasi/:id/baca', authenticate, tandaiNotifikasiDibaca);

  // Rute Terproteksi Admin & Kasir (SD-07, SD-08, SD-10, SD-12, SD-13)
  router.get('/admin/hewan', authenticate, requireRole('admin_kasir'), getSemuaHewan);
  router.get('/admin/reservasi', authenticate, requireRole('admin_kasir'), getReservasiVerifikasi);
  router.patch('/admin/reservasi/:id/verifikasi', authenticate, requireRole('admin_kasir'), (req, res) =>
    verifikasiReservasi(req, res, io)
  );

  router.post('/antrean/walk-in', authenticate, requireRole('admin_kasir'), (req, res) =>
    buatAntreanWalkIn(req, res, io)
  );
  router.patch('/antrean/:id/status', authenticate, requireRole('admin_kasir'), (req, res) =>
    updateStatusAntrean(req, res, io)
  );

  // Rute Terproteksi Dokter / drh. Marzha (SD-09)
  router.get('/admin/pelayanan/antrean', authenticate, requireRole('dokter'), getAntreanMedisSiapPeriksa);
  router.post('/admin/pelayanan', authenticate, requireRole('dokter'), (req, res) =>
    simpanPelayananMedis(req, res, io)
  );

  router.post('/admin/kasir/transaksi', authenticate, requireRole('admin_kasir'), prosesTransaksiPOS);
  router.get('/admin/master/katalog', authenticate, requireRole('admin_kasir'), getKatalogAdmin);
  router.post('/admin/master/layanan', authenticate, requireRole('admin_kasir'), createLayanan);
  router.put('/admin/master/layanan/:id', authenticate, requireRole('admin_kasir'), updateLayanan);
  router.post('/admin/master/produk', authenticate, requireRole('admin_kasir'), createProduk);
  router.put('/admin/master/produk/:id', authenticate, requireRole('admin_kasir'), updateProduk);
  router.get('/admin/laporan', authenticate, requireRole('admin_kasir'), getLaporanOmset);

  return router;
}
