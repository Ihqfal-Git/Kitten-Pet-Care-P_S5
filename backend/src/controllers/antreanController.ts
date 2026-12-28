import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { Server as SocketIOServer } from 'socket.io';
import { kirimWhatsAppKeUser, tautanAplikasi } from '../utils/whatsapp';
import { pool } from '../config/db';
import { JenisAntrean, StatusAntrean } from '../types';
import { terbitkanNomorAntrean } from '../utils/antrean';
import {
  formatDurasiMenit,
  formatTanggalDb,
  jamSekarangWib,
  selisihMenitDariJadwal,
  tanggalHariIniWib,
} from '../utils/tanggal';

// SD-08: Pantau Antrean Dual Queue (DR-xx & GR-xx) untuk Mobile Web & Portal Admin
function infoKeterlambatanAntrean(row: RowDataPacket, today: string) {
  const tanggalAntrean = formatTanggalDb(row.tanggal_antrean);
  const tanggalJadwal = formatTanggalDb(row.tanggal_reservasi || tanggalAntrean);
  const jamJadwal = row.jam_reservasi || row.jam_mulai_slot || row.jam_jadwal;
  const menitTerlambat = selisihMenitDariJadwal(tanggalJadwal, jamJadwal);
  const aktif = row.status_antrean !== 'Selesai' && row.status_antrean !== 'Dibatalkan';

  return {
    tanggal_antrean: tanggalAntrean,
    is_terlambat:
      aktif && (tanggalAntrean < today || (menitTerlambat !== null && menitTerlambat > 0)),
    menit_terlambat: aktif && menitTerlambat !== null && menitTerlambat > 0 ? menitTerlambat : null,
  };
}

export async function getAntreanHariIni(_req: Request, res: Response): Promise<void> {
  const today = tanggalHariIniWib();
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT a.nomor_antrean, a.jenis_antrean, a.tanggal_antrean,
              CASE
                WHEN a.tanggal_antrean < ?
                  AND a.status_antrean = 'Dipanggil'
                  AND (a.panggilan_terakhir IS NULL OR DATE(a.panggilan_terakhir) < ?)
                THEN 'Menunggu'
                ELSE a.status_antrean
              END AS status_antrean,
              r.tanggal_reservasi,
              COALESCE(r.jam_reservasi, js.jam_mulai) AS jam_jadwal
       FROM antrean a
       LEFT JOIN reservasi r ON r.id_reservasi = a.id_reservasi
       LEFT JOIN jadwal_slot js ON js.id_slot = r.id_slot
       WHERE a.status_antrean <> 'Dibatalkan'
         AND (
           a.tanggal_antrean = ?
           OR (
             a.tanggal_antrean < ?
             AND a.status_antrean IN ('Menunggu', 'Dipanggil', 'Sedang Dilayani', 'Dilewati')
           )
         )
       ORDER BY a.tanggal_antrean ASC, a.id_antrean ASC`,
      [today, today, today, today]
    );

    const items = rows.map((row) => ({
      nomor_antrean: row.nomor_antrean,
      jenis_antrean: row.jenis_antrean,
      status_antrean: row.status_antrean,
      ...infoKeterlambatanAntrean(row, today),
    }));

    res.json({
      tanggal: today,
      medis: items.filter((item) => item.jenis_antrean === 'medis'),
      grooming: items.filter((item) => item.jenis_antrean === 'grooming'),
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat antrean hari ini.' });
  }
}

// Data pemesan, jadwal, dan kontak hanya tersedia di endpoint staf yang dilindungi autentikasi.
export async function getAntreanAdmin(_req: Request, res: Response): Promise<void> {
  const today = tanggalHariIniWib();
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT a.id_antrean, a.id_reservasi, a.nomor_antrean, a.jenis_antrean,
              a.tanggal_antrean, a.waktu_panggil,
              CASE
                WHEN a.tanggal_antrean < ?
                  AND a.status_antrean = 'Dipanggil'
                  AND (a.panggilan_terakhir IS NULL OR DATE(a.panggilan_terakhir) < ?)
                THEN 'Menunggu'
                ELSE a.status_antrean
              END AS status_antrean,
              a.jumlah_panggilan,
              CASE WHEN a.id_reservasi IS NOT NULL THEN 'booking' ELSE 'walk_in' END AS sumber_antrean,
              r.kode_booking,
              r.tanggal_reservasi,
              r.jam_reservasi,
              r.keluhan_awal,
              r.status_pembayaran,
              r.total_biaya,
              r.created_at AS waktu_booking,
              s.jam_mulai AS jam_mulai_slot,
              s.jam_selesai AS jam_selesai_slot,
              l.nama_layanan,
              h.nama_hewan,
              h.jenis_hewan,
              h.ras AS ras_hewan,
              h.catatan_khusus,
              u.nama_lengkap AS nama_pelanggan,
              u.no_telepon AS no_telepon_pemilik,
              u.no_member,
              COALESCE(
                GREATEST(0, 10 - TIMESTAMPDIFF(SECOND, a.panggilan_terakhir, CURRENT_TIMESTAMP)),
                0
              ) AS cooldown_sisa_detik
       FROM antrean a
       LEFT JOIN reservasi r ON r.id_reservasi = a.id_reservasi
       LEFT JOIN jadwal_slot s ON s.id_slot = r.id_slot
       LEFT JOIN layanan l ON l.id_layanan = r.id_layanan
       LEFT JOIN hewan h ON h.id_hewan = COALESCE(a.id_hewan, r.id_hewan)
       LEFT JOIN users u ON u.id_user = COALESCE(a.id_user, r.id_user)
       WHERE a.status_antrean <> 'Dibatalkan'
         AND (
           a.tanggal_antrean = ?
           OR (
             a.tanggal_antrean <> ?
             AND a.status_antrean IN ('Menunggu', 'Dipanggil', 'Sedang Dilayani', 'Dilewati')
           )
         )
       ORDER BY a.tanggal_antrean ASC, a.id_antrean ASC`,
      [today, today, today, today]
    );

    const items: Array<RowDataPacket & ReturnType<typeof infoKeterlambatanAntrean>> = rows.map((row) => ({
      ...row,
      ...infoKeterlambatanAntrean(row, today),
    }));
    res.json({
      tanggal: today,
      medis: items.filter((row) => row.jenis_antrean === 'medis'),
      grooming: items.filter((row) => row.jenis_antrean === 'grooming'),
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat antrean untuk petugas.' });
  }
}

// Walk-In / Penerbitan Tiket Antrean Dual Queue
export async function buatAntreanWalkIn(
  req: Request,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const { jenis_antrean, id_user, id_hewan } = req.body as {
    jenis_antrean: JenisAntrean;
    id_user?: number | null;
    id_hewan?: number | null;
  };

  if (jenis_antrean !== 'medis' && jenis_antrean !== 'grooming') {
    res.status(400).json({ message: 'jenis_antrean harus medis atau grooming.' });
    return;
  }

  const idHewan = id_hewan ? Number(id_hewan) : null;
  if (jenis_antrean === 'medis' && !idHewan) {
    res.status(400).json({
      message: 'Tiket walk-in medis membutuhkan data kucing terdaftar agar dapat diperiksa dokter.',
    });
    return;
  }

  const today = tanggalHariIniWib();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let idUserPemilik: number | null = id_user ? Number(id_user) : null;
    if (idHewan) {
      const [hewanRows] = await conn.query<RowDataPacket[]>(
        'SELECT id_user FROM hewan WHERE id_hewan = ? LIMIT 1',
        [idHewan]
      );
      if (hewanRows.length === 0) {
        await conn.rollback();
        res.status(404).json({ message: 'Data kucing yang dipilih tidak ditemukan.' });
        return;
      }
      idUserPemilik = Number(hewanRows[0].id_user);
    }

    const nomorAntrean = await terbitkanNomorAntrean(conn, today, jenis_antrean);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO antrean (id_reservasi, id_user, id_hewan, nomor_antrean, jenis_antrean, tanggal_antrean, status_antrean)
       VALUES (NULL, ?, ?, ?, ?, ?, 'Menunggu')`,
      [idUserPemilik, idHewan, nomorAntrean, jenis_antrean, today]
    );

    if (idUserPemilik) {
      const waktuTerbit = jamSekarangWib().slice(0, 5);
      await conn.query(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         VALUES (?, 'Tiket antrean walk-in terbit', ?, 'Antrean')`,
        [
          idUserPemilik,
          `Tiket walk-in ${nomorAntrean} terbit pukul ${waktuTerbit} WIB. Pantau perubahan antreanmu di pusat notifikasi.`,
        ]
      );
    }

    await conn.commit();

    const payload = {
      id_antrean: result.insertId,
      id_hewan: idHewan,
      nomor_antrean: nomorAntrean,
      jenis_antrean,
      tanggal_antrean: today,
      status_antrean: 'Menunggu' as StatusAntrean,
    };

    io.emit('antrean:updated', { changed: true });
    if (idUserPemilik) io.emit('notifikasi:updated');
    res.status(201).json({
      message: idUserPemilik
        ? 'Tiket walk-in diterbitkan dan notifikasi dikirim ke pelanggan.'
        : 'Tiket walk-in diterbitkan. Notifikasi tidak terkirim karena antrean belum terhubung ke akun pelanggan.',
      notificationSent: Boolean(idUserPemilik),
      data: payload,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal menerbitkan tiket antrean.' });
  } finally {
    conn.release();
  }
}

interface NotifikasiAntrean {
  judul: string;
  pesan: string;
}

interface KonteksNotifikasiAntrean {
  waktuSekarang: string;
  tanggalJadwal: string;
  jamJadwal: string;
  selisihJadwalMenit: number | null;
  waktuPanggilan: string | null;
  namaHewan: string | null;
}

function pilihVariasiNotifikasi(variations: NotifikasiAntrean[]): NotifikasiAntrean {
  return variations[Math.floor(Math.random() * variations.length)];
}

function keteranganWaktuAntrean(context: KonteksNotifikasiAntrean): string {
  const waktuAktual = `pukul ${context.waktuSekarang} WIB`;
  if (!context.jamJadwal) return waktuAktual;

  const tanggalJadwal = context.tanggalJadwal.split('-').reverse().join('-');
  const jadwal = `jadwal ${tanggalJadwal} pukul ${context.jamJadwal} WIB`;
  if (context.selisihJadwalMenit === null) return `${waktuAktual}, jadwalnya ${context.jamJadwal} WIB`;
  if (context.selisihJadwalMenit > 0) {
    return `${waktuAktual}, terlambat ${formatDurasiMenit(context.selisihJadwalMenit)} dari ${jadwal}`;
  }
  if (context.selisihJadwalMenit < 0) return `${waktuAktual}, lebih awal dari ${jadwal}`;
  return `${waktuAktual}, sesuai ${jadwal}`;
}

function notifikasiPerubahanStatus(
  status: StatusAntrean,
  nomorAntrean: string,
  context: KonteksNotifikasiAntrean
): NotifikasiAntrean {
  const namaHewan = context.namaHewan ? ` untuk ${context.namaHewan}` : '';
  const subjekLayanan = context.namaHewan
    ? `Kucing ${context.namaHewan}`
    : `Nomor antrean ${nomorAntrean}`;
  const waktuStatus = keteranganWaktuAntrean(context);
  const waktuPanggilan = context.waktuPanggilan || context.waktuSekarang;
  const catatanKeterlambatan =
    context.selisihJadwalMenit !== null && context.selisihJadwalMenit > 0
      ? ` Jadwal booking sudah lewat ${formatDurasiMenit(context.selisihJadwalMenit)} saat antrean dilewati.`
      : '';

  switch (status) {
    case 'Dipanggil':
      return pilihVariasiNotifikasi([
        {
          judul: 'Giliranmu sudah tiba',
          pesan: `Nomor antrean ${nomorAntrean}${namaHewan} dipanggil ${waktuStatus}. Silakan menuju ruang layanan, ya :)`,
        },
        {
          judul: 'Kami memanggil antreanmu',
          pesan: `Nomor ${nomorAntrean}${namaHewan} sudah dipanggil ${waktuStatus}. Petugas menunggu di ruang layanan.`,
        },
        {
          judul: 'Saatnya menuju ruang layanan',
          pesan: `Giliran ${nomorAntrean}${namaHewan} tiba ${waktuStatus}. Yuk, menuju ruang layanan.`,
        },
        {
          judul: 'Nomor antreanmu dipanggil',
          pesan: `Nomor ${nomorAntrean}${namaHewan} dipanggil ${waktuStatus}. Temui petugas klinik, ya ^_^`,
        },
        {
          judul: 'Yuk, ke ruang layanan',
          pesan: `Nomor ${nomorAntrean}${namaHewan} kami panggil ${waktuStatus}. Silakan ke ruang layanan.`,
        },
      ]);
    case 'Sedang Dilayani':
      return pilihVariasiNotifikasi([
        {
          judul: 'Pelayanan sudah dimulai',
          pesan: `${subjekLayanan} mulai dilayani ${waktuStatus}.`,
        },
        {
          judul: 'Hewan kesayanganmu sedang dilayani',
          pesan: `${subjekLayanan} masuk ruang layanan ${waktuStatus}. Kamu bisa menunggu di area klinik.`,
        },
        {
          judul: 'Tim klinik sedang membantu',
          pesan: `Tim klinik mulai melayani nomor ${nomorAntrean}${namaHewan} ${waktuStatus}.`,
        },
        {
          judul: 'Si kecil sedang ditangani',
          pesan: `${subjekLayanan} mulai ditangani ${waktuStatus}. Silakan menunggu di area layanan.`,
        },
        {
          judul: 'Antreanmu masuk tahap pelayanan',
          pesan: `Nomor ${nomorAntrean}${namaHewan} sudah masuk tahap pelayanan ${waktuStatus}.`,
        },
      ]);
    case 'Dilewati':
      return pilihVariasiNotifikasi([
        {
          judul: 'Kami belum mendapat respons',
          pesan: `Nomor ${nomorAntrean}${namaHewan} dipanggil pukul ${waktuPanggilan} WIB, lalu dilewati pukul ${context.waktuSekarang} WIB.${catatanKeterlambatan} Jika masih di klinik, kabari petugas.`,
        },
        {
          judul: 'Panggilan antrean terlewat',
          pesan: `Belum ada respons saat nomor ${nomorAntrean} dipanggil pukul ${waktuPanggilan} WIB. Antrean dilewati pukul ${context.waktuSekarang} WIB.${catatanKeterlambatan} Petugas bisa membantu jika kamu masih menunggu.`,
        },
        {
          judul: 'Beri tahu petugas jika masih menunggu',
          pesan: `Panggilan ${nomorAntrean} pada pukul ${waktuPanggilan} WIB belum terjawab. Statusnya dilewati pukul ${context.waktuSekarang} WIB.${catatanKeterlambatan} Sapa petugas jika masih di klinik.`,
        },
        {
          judul: 'Panggilanmu belum terjawab',
          pesan: `Nomor ${nomorAntrean} belum mendapat respons sejak dipanggil pukul ${waktuPanggilan} WIB. Antrean dilewati pukul ${context.waktuSekarang} WIB.${catatanKeterlambatan} Hubungi petugas jika masih di lokasi.`,
        },
        {
          judul: 'Kami siap membantu cek antreanmu',
          pesan: `Panggilan nomor ${nomorAntrean} tercatat pukul ${waktuPanggilan} WIB dan dilewati pukul ${context.waktuSekarang} WIB.${catatanKeterlambatan} Beri tahu petugas jika kamu masih menunggu.`,
        },
      ]);
    case 'Selesai':
      return pilihVariasiNotifikasi([
        {
          judul: 'Layananmu sudah selesai',
          pesan: `${subjekLayanan} selesai dilayani pukul ${context.waktuSekarang} WIB. Terima kasih sudah berkunjung.`,
        },
        {
          judul: 'Kunjungan hari ini selesai',
          pesan: `Kunjungan dengan nomor ${nomorAntrean}${namaHewan} selesai pukul ${context.waktuSekarang} WIB.`,
        },
        {
          judul: 'Terima kasih sudah berkunjung',
          pesan: `Pelayanan ${nomorAntrean}${namaHewan} berakhir pukul ${context.waktuSekarang} WIB. Hati-hati di perjalanan pulang.`,
        },
        {
          judul: 'Si kecil selesai dilayani',
          pesan: `${subjekLayanan} selesai dilayani pukul ${context.waktuSekarang} WIB.`,
        },
        {
          judul: 'Sampai jumpa lagi',
          pesan: `Kunjungan ${nomorAntrean}${namaHewan} selesai pukul ${context.waktuSekarang} WIB. Terima kasih sudah datang.`,
        },
      ]);
    default:
      return {
        judul: 'Status antrean diperbarui',
        pesan: `Status nomor antrean ${nomorAntrean} berubah menjadi ${status} pukul ${context.waktuSekarang} WIB.`,
      };
  }
}

export async function updateStatusAntrean(
  req: Request,
  res: Response,
  io: SocketIOServer
): Promise<void> {
  const { id } = req.params;
  const { status_antrean } = req.body as { status_antrean: StatusAntrean };
  const validStatus: StatusAntrean[] = [
    'Menunggu',
    'Dipanggil',
    'Sedang Dilayani',
    'Selesai',
    'Dilewati',
  ];

  if (!validStatus.includes(status_antrean)) {
    res.status(400).json({ message: 'Status antrean tidak valid.' });
    return;
  }

  const idAntrean = Number(id);
  if (!Number.isInteger(idAntrean) || idAntrean <= 0) {
    res.status(400).json({ message: 'ID antrean tidak valid.' });
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT a.id_antrean, a.nomor_antrean, a.status_antrean, a.jumlah_panggilan,
              a.waktu_panggil,
              COALESCE(a.id_user, r.id_user) AS id_user,
              COALESCE(r.tanggal_reservasi, a.tanggal_antrean) AS tanggal_jadwal,
              COALESCE(r.jam_reservasi, js.jam_mulai) AS jam_jadwal,
              h.nama_hewan,
              COALESCE(
                GREATEST(0, 10 - TIMESTAMPDIFF(SECOND, a.panggilan_terakhir, CURRENT_TIMESTAMP)),
                0
              ) AS cooldown_sisa_detik
       FROM antrean a
       LEFT JOIN reservasi r ON r.id_reservasi = a.id_reservasi
       LEFT JOIN jadwal_slot js ON js.id_slot = r.id_slot
       LEFT JOIN hewan h ON h.id_hewan = COALESCE(a.id_hewan, r.id_hewan)
       WHERE a.id_antrean = ?
       FOR UPDATE`,
      [idAntrean]
    );

    if (rows.length === 0) {
      await conn.rollback();
      res.status(404).json({ message: 'Antrean tidak ditemukan.' });
      return;
    }

    const antrean = rows[0];
    const statusSaatIni = antrean.status_antrean as StatusAntrean;
    const bolehUbahStatus =
      status_antrean === 'Dipanggil'
        ? statusSaatIni !== 'Sedang Dilayani' && statusSaatIni !== 'Selesai'
        : status_antrean === 'Sedang Dilayani' || status_antrean === 'Dilewati'
          ? statusSaatIni === 'Menunggu' || statusSaatIni === 'Dipanggil'
          : status_antrean === 'Selesai'
            ? statusSaatIni === 'Sedang Dilayani'
            : false;
    if (!bolehUbahStatus) {
      await conn.rollback();
      res.status(409).json({
        message: `Status antrean ${antrean.nomor_antrean} tidak dapat diubah dari ${statusSaatIni} menjadi ${status_antrean}.`,
      });
      return;
    }

    const cooldownSisa = Number(antrean.cooldown_sisa_detik) || 0;
    if (status_antrean === 'Dipanggil' && cooldownSisa > 0) {
      await conn.rollback();
      res.status(429).json({
        message: `Tunggu ${cooldownSisa} detik sebelum memanggil nomor ini lagi.`,
        cooldown_sisa_detik: cooldownSisa,
      });
      return;
    }

    const waktuPerubahan = jamSekarangWib();
    const waktuPanggil =
      status_antrean === 'Dipanggil' || status_antrean === 'Sedang Dilayani'
        ? waktuPerubahan
        : null;
    const resetJumlahPanggilan =
      status_antrean === 'Sedang Dilayani' || status_antrean === 'Selesai';

    await conn.query(
      `UPDATE antrean
       SET status_antrean = ?,
           waktu_panggil = COALESCE(?, waktu_panggil),
           panggilan_terakhir = CASE
             WHEN ? = 'Dipanggil' THEN CURRENT_TIMESTAMP
             ELSE panggilan_terakhir
           END,
           jumlah_panggilan = CASE
             WHEN ? = 'Dipanggil' THEN jumlah_panggilan + 1
             WHEN ? THEN 0
             ELSE jumlah_panggilan
           END
       WHERE id_antrean = ?`,
      [
        status_antrean,
        waktuPanggil,
        status_antrean,
        status_antrean,
        resetJumlahPanggilan,
        idAntrean,
      ]
    );

    const idUser = antrean.id_user === null ? null : Number(antrean.id_user);
    if (idUser) {
      const tanggalJadwal = formatTanggalDb(antrean.tanggal_jadwal);
      const jamJadwal = String(antrean.jam_jadwal || '').slice(0, 5);
      const notification = notifikasiPerubahanStatus(status_antrean, antrean.nomor_antrean, {
        waktuSekarang: waktuPerubahan.slice(0, 5),
        tanggalJadwal,
        jamJadwal,
        selisihJadwalMenit: selisihMenitDariJadwal(tanggalJadwal, jamJadwal),
        waktuPanggilan: antrean.waktu_panggil
          ? String(antrean.waktu_panggil).slice(0, 5)
          : null,
        namaHewan: antrean.nama_hewan ? String(antrean.nama_hewan) : null,
      });
      await conn.query(
        `INSERT INTO notifikasi (id_user, judul, pesan, tipe)
         VALUES (?, ?, ?, 'Antrean')`,
        [idUser, notification.judul, notification.pesan]
      );
    }

    const jumlahPanggilan =
      status_antrean === 'Dipanggil'
        ? Number(antrean.jumlah_panggilan || 0) + 1
        : resetJumlahPanggilan
          ? 0
          : Number(antrean.jumlah_panggilan || 0);

    await conn.commit();
    if (idUser && status_antrean === 'Dipanggil') {
      void kirimWhatsAppKeUser(
        idUser,
        `[Kitten Pet Care] Giliranmu sudah dipanggil! Nomor antrean *${antrean.nomor_antrean}* (${antrean.nama_hewan || 'Kucing'}). Mohon segera menuju meja pelayanan/ruang pemeriksaan.\n\nLihat antrean live:\n${tautanAplikasi('/pelanggan/antrean')}`
      );
    }
    io.emit('antrean:updated', { changed: true });
    io.emit('booking:updated');
    if (idUser) io.emit('notifikasi:updated');
    res.json({
      message: idUser
        ? 'Status antrean diperbarui dan notifikasi dikirim ke pelanggan.'
        : 'Status antrean diperbarui. Notifikasi tidak terkirim karena antrean belum terhubung ke akun pelanggan.',
      notificationSent: Boolean(idUser),
      jumlah_panggilan: jumlahPanggilan,
      needsWhatsApp: jumlahPanggilan > 3,
      cooldown_sisa_detik: status_antrean === 'Dipanggil' ? 10 : cooldownSisa,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Gagal memperbarui status antrean.' });
  } finally {
    conn.release();
  }
}

