import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getSocket } from '../lib/socket';
import {
  BANK_PRESETS,
  EWALLET_PRESETS,
  findMatchingBank,
  findMatchingEwallet,
  getEwalletList,
} from '../lib/paymentMatching';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDot,
  Clock3,
  Copy,
  FileText,
  HeartPulse,
  MessageCircle,
  PawPrint,
  Pencil,
  Plus,
  Radio,
  ReceiptText,
  Scale,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ProtectedImage } from '../components/ProtectedImage';
import ImageDropzone from '../components/ImageDropzone';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageLightbox } from '../components/ImageLightbox';
import { Modal } from '../components/Modal';
import { useToast } from '../components/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { tanggalLokalHariIni } from '../lib/utils';
import { HewanItem, LayananItem, PaymentSettings, ReservasiItem, SlotItem } from '../types';

const MAX_FOTO_SIZE = 5 * 1024 * 1024;
const FOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const HARI_KALENDER = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const DEMO_PEMBAYARAN =
  import.meta.env.DEV || import.meta.env.VITE_DEMO_PAYMENTS === 'true';
const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = DEMO_PEMBAYARAN
  ? {
      nama_bank: 'BANK DEMO',
      nomor_rekening: 'DEMO-00000000',
      atas_nama: 'Kitten Pet Care (DEMO)',
      nama_ewallet: 'E-WALLET DEMO',
      nomor_ewallet: 'DEMO-00000000',
      atas_nama_ewallet: 'Kitten Pet Care (DEMO)',
      qris_image_url: null,
    }
  : {
      nama_bank: '[ISI NAMA BANK]',
      nomor_rekening: '[ISI REKENING KLINIK]',
      atas_nama: '[ISI NAMA PEMILIK REKENING]',
      nama_ewallet: '[ISI NAMA E-WALLET]',
      nomor_ewallet: '[ISI NOMOR E-WALLET]',
      atas_nama_ewallet: '[ISI NAMA PEMILIK E-WALLET]',
      qris_image_url: null,
    };
const PILIHAN_BANK_PENGIRIM = [
  ...BANK_PRESETS,
  'Lainnya',
];

function isPlaceholderValue(value: string): boolean {
  return /^\[ISI .+\]$/.test(value.trim());
}

function tanggalIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTanggalIndonesia(value: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return date.toLocaleDateString('id-ID', options || {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function BookingCountdown({ tanggal, jam }: { tanggal: string; jam: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const waktu = `${tanggal.slice(0, 10)}T${jam.slice(0, 5)}:00+07:00`;
  const target = new Date(waktu).getTime();
  if (!Number.isFinite(target)) return null;

  const sisaDetik = Math.max(0, Math.floor((target - now) / 1000));
  const hari = Math.floor(sisaDetik / 86400);
  const jamSisa = Math.floor((sisaDetik % 86400) / 3600);
  const menit = Math.floor((sisaDetik % 3600) / 60);
  const detik = sisaDetik % 60;
  const sudahTiba = target <= now;
  const tanggalTampil = formatTanggalIndonesia(tanggal, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="booking-countdown">
      <div className="booking-countdown__schedule">
        <CalendarDays size={18} aria-hidden="true" />
        <div>
          <span>Jadwal booking</span>
          <time dateTime={waktu}>{tanggalTampil}, pukul {jam.slice(0, 5)} WIB</time>
        </div>
      </div>
      <div className="booking-countdown__timer" role="timer" aria-label={sudahTiba ? 'Waktu booking telah tiba' : 'Hitung mundur jadwal booking'}>
        <Clock3 size={18} aria-hidden="true" />
        <span>{sudahTiba ? 'Waktu kunjungan telah tiba' : 'Mulai dalam'}</span>
        {!sudahTiba && (
          <strong>
            {hari > 0 && `${hari} hari `}
            {String(jamSisa).padStart(2, '0')} jam {String(menit).padStart(2, '0')} menit {String(detik).padStart(2, '0')} detik
          </strong>
        )}
      </div>
    </div>
  );
}

function jadwalMasihAkanDatang(tanggal: string, jam: string): boolean {
  return new Date(`${tanggal.slice(0, 10)}T${jam.slice(0, 5)}:00+07:00`).getTime() > Date.now();
}

function menitDariJam(value: string): number {
  const [jam, menit] = value.slice(0, 5).split(':').map(Number);
  return jam * 60 + menit;
}

function ekstrakAlasanPenolakan(pesan?: string | null): string | null {
  if (!pesan) return null;
  const match = pesan.match(/Alasan:\s*(.+?)(?:\s+Silakan unggah ulang|$)/i);
  if (match && match[1]) return match[1].trim();
  return pesan.trim() || null;
}

function useCountdownClock(): number {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  return now;
}

function getPaymentDeadline(reservasi: ReservasiItem): number | null {
  const deadline = Number(reservasi.batas_pembayaran_ms);
  return Number.isFinite(deadline) && deadline > 0 ? deadline : null;
}

function formatPaymentCountdown(deadline: number, now: number): string {
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function isBookingCancelled(reservasi: ReservasiItem): boolean {
  return reservasi.status_pembayaran === 'Dibatalkan' || reservasi.status_pembayaran === 'Kadaluarsa';
}

function isBookingExpired(reservasi: ReservasiItem, now: number): boolean {
  if (reservasi.status_pembayaran === 'Kadaluarsa' || reservasi.status_pembayaran === 'Dibatalkan') return true;
  const deadline = getPaymentDeadline(reservasi);
  return reservasi.status_pembayaran === 'Menunggu Pembayaran' && deadline !== null && deadline <= now;
}

function isTicketDueForReminder(reservasi: ReservasiItem, now: number): boolean {
  if (
    !reservasi.nomor_antrean ||
    reservasi.status_pembayaran !== 'Lunas' ||
    (reservasi.status_antrean !== 'Menunggu' && reservasi.status_antrean !== 'Dilewati')
  ) {
    return false;
  }

  const jam = reservasi.jam_reservasi || reservasi.jam_mulai;
  if (!jam) return false;
  const jadwal = new Date(
    `${String(reservasi.tanggal_reservasi).slice(0, 10)}T${jam.slice(0, 5)}:00+07:00`
  ).getTime();
  return Number.isFinite(jadwal) && jadwal <= now;
}

type BookingProgressState = 'complete' | 'current' | 'upcoming' | 'attention';

interface BookingProgressStep {
  label: string;
  description: string;
  state: BookingProgressState;
  detail?: string;
}

function getBookingProgress(reservasi: ReservasiItem): BookingProgressStep[] {
  const paymentStatus = reservasi.status_pembayaran;
  const paid = paymentStatus === 'Lunas';
  const queueStatus = reservasi.status_antrean || '';
  const queueExists = Boolean(reservasi.nomor_antrean);
  const skipped = queueStatus === 'Dilewati';
  const serviceStarted = queueStatus === 'Dipanggil' || queueStatus === 'Sedang Dilayani';
  const serviceDone = queueStatus === 'Selesai';
  const paymentNeedsAttention = paymentStatus === 'Ditolak' || paymentStatus === 'Kadaluarsa' || paymentStatus === 'Dibatalkan';
  const paymentWaiting = paymentStatus === 'Menunggu Pembayaran' || paymentStatus === 'Menunggu Verifikasi';
  const waktuReservasi = reservasi.jam_reservasi || reservasi.jam_mulai;
  const jadwalAntreanLewat =
    queueExists &&
    !serviceDone &&
    !jadwalMasihAkanDatang(String(reservasi.tanggal_reservasi), waktuReservasi || '00:00');
  const paymentDescription = paid
    ? 'Pembayaran sudah dikonfirmasi.'
    : paymentStatus === 'Menunggu Verifikasi'
      ? 'Bukti transfer sedang diperiksa. Jadwal baru tercatat setelah admin menyetujui pembayaran.'
      : paymentStatus === 'Ditolak'
        ? (() => {
            const alasan = ekstrakAlasanPenolakan(reservasi.pesan_penolakan);
            return alasan
              ? `Bukti sebelumnya ditolak (Alasan: ${alasan}). Silakan unggah ulang bukti pembayaran tanpa membuat reservasi baru.`
              : 'Bukti sebelumnya ditolak. Silakan unggah ulang bukti pembayaran tanpa membuat reservasi baru.';
          })()
        : paymentStatus === 'Kadaluarsa'
          ? 'Batas waktu pembayaran habis tanpa bukti yang diterima.'
          : paymentStatus === 'Dibatalkan'
            ? reservasi.dibatalkan_oleh === 'admin'
              ? 'Booking ini dibatalkan oleh admin klinik.'
              : 'Booking ini dibatalkan.'
            : 'Unggah bukti pembayaran dalam 30 menit. Jadwal belum dikunci sampai admin memverifikasi pembayaran.';
  const queueDescription = !paid
    ? 'Nomor antrean tersedia setelah pembayaran dikonfirmasi.'
    : skipped
      ? jadwalAntreanLewat
        ? 'Jadwal sudah lewat, tetapi tiket masih tercatat. Hubungi staf klinik untuk dipanggil kembali.'
        : 'Nomor ini terlewat. Silakan hubungi staf klinik untuk tindak lanjut.'
      : !queueExists
      ? 'Menunggu nomor antrean diterbitkan.'
        : queueStatus === 'Menunggu'
          ? jadwalAntreanLewat
            ? 'Jadwal booking sudah lewat, tetapi tiket antreanmu masih aktif. Petugas dapat memanggilnya kembali.'
            : 'Tiket sudah terbit. Pantau panggilan di papan antrean live.'
        : queueStatus === 'Dipanggil'
          ? 'Nomor antreanmu sedang dipanggil.'
          : queueStatus === 'Sedang Dilayani'
            ? 'Tim klinik sedang menangani antreanmu.'
            : 'Proses antrean sudah selesai.';
  const serviceDescription = serviceDone
    ? 'Pelayanan untuk booking ini sudah selesai.'
    : queueStatus === 'Sedang Dilayani'
      ? 'Tim klinik sedang menangani hewanmu.'
      : queueStatus === 'Dipanggil'
        ? 'Silakan menuju petugas saat nomor antrean dipanggil.'
        : skipped
          ? 'Hubungi staf klinik agar pelayanan dapat dilanjutkan.'
          : queueExists
            ? 'Pelayanan dimulai setelah giliranmu tiba.'
            : 'Pelayanan dimulai setelah tiket antrean terbit.';

  const queueState: BookingProgressState = skipped
    ? 'attention'
    : !paid
      ? 'upcoming'
      : serviceStarted || serviceDone
        ? 'complete'
        : 'current';
  const serviceState: BookingProgressState = serviceDone
    ? 'complete'
    : skipped
      ? 'upcoming'
      : serviceStarted
        ? 'current'
        : 'upcoming';

  const paymentStages: BookingProgressStep[] = [
    {
      label: 'Booking dibuat',
      description: `Jadwal ${new Date(`${String(reservasi.tanggal_reservasi).slice(0, 10)}T00:00:00`).toLocaleDateString(
        'id-ID',
        { day: 'numeric', month: 'long', year: 'numeric' }
      )}${waktuReservasi ? `, pukul ${waktuReservasi.slice(0, 5)}` : ''}.`,
      state: 'complete' as BookingProgressState,
    },
    {
      label: 'Pembayaran',
      description: paymentDescription,
      state: paid ? 'complete' as BookingProgressState : paymentNeedsAttention ? 'attention' as BookingProgressState : paymentWaiting ? 'current' as BookingProgressState : 'upcoming' as BookingProgressState,
    },
  ];

  if (paymentStatus === 'Kadaluarsa' || paymentStatus === 'Dibatalkan') {
    const defaultAlasan =
      paymentStatus === 'Kadaluarsa'
        ? 'batas waktu 30 menit untuk mengunggah bukti pembayaran telah habis.'
        : reservasi.dibatalkan_oleh === 'admin'
          ? 'dibatalkan oleh admin klinik.'
          : 'dibatalkan oleh pelanggan.';
    return [
      ...paymentStages,
      {
        label: 'Booking dibatalkan',
        description: `Alasan: ${reservasi.alasan_pembatalan || defaultAlasan}`,
        state: 'attention' as BookingProgressState,
      },
    ];
  }

  return [
    ...paymentStages,
    {
      label: 'Antrean klinik',
      description: queueDescription,
      state: queueState,
      detail: queueExists ? `Nomor ${reservasi.nomor_antrean} · ${queueStatus}` : undefined,
    },
    {
      label: 'Pelayanan',
      description: serviceDescription,
      state: serviceState,
    },
    {
      label: 'Selesai',
      description: serviceDone ? 'Kunjungan selesai. Terima kasih sudah datang.' : 'Tahap ini selesai setelah pelayanan berakhir.',
      state: serviceDone ? 'complete' as BookingProgressState : 'upcoming' as BookingProgressState,
    },
  ];
}

function BookingProgressIcon({ state }: { state: BookingProgressState }) {
  if (state === 'complete') return <Check size={17} aria-hidden="true" />;
  if (state === 'attention') return <CircleAlert size={17} aria-hidden="true" />;
  if (state === 'current') return <CircleDot size={17} aria-hidden="true" />;
  return <CircleCheck size={17} aria-hidden="true" />;
}

// WF-05: Dasbor Pelanggan (/pelanggan/dashboard)
function hitungUmurRingkas(tanggalLahir?: string | null): string | null {
  if (!tanggalLahir) return null;
  const lahir = new Date(`${String(tanggalLahir).slice(0, 10)}T00:00:00`);
  if (!Number.isFinite(lahir.getTime())) return null;
  const nowDate = new Date();
  let bulan = (nowDate.getFullYear() - lahir.getFullYear()) * 12 + (nowDate.getMonth() - lahir.getMonth());
  if (nowDate.getDate() < lahir.getDate()) bulan -= 1;
  if (bulan < 0) return null;
  if (bulan < 1) return '< 1 bln';
  if (bulan < 12) return `${bulan} bln`;
  const tahun = Math.floor(bulan / 12);
  const sisaBulan = bulan % 12;
  return sisaBulan > 0 ? `${tahun} thn ${sisaBulan} bln` : `${tahun} thn`;
}

function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return 'Rp 0';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function getStatusBadgeClass(statusLabel: string): string {
  switch (statusLabel) {
    case 'Lunas':
      return 'cdash-badge--success';
    case 'Selesai':
      return 'cdash-badge--done';
    case 'Menunggu Verifikasi':
      return 'cdash-badge--info';
    case 'Menunggu Pembayaran':
      return 'cdash-badge--warning';
    case 'Ditolak':
      return 'cdash-badge--danger';
    default:
      return 'cdash-badge--muted';
  }
}

export function PelangganDashboardPage() {
  const { user, authHeaders } = useAuth();
  const notify = useToast();
  const [hewan, setHewan] = useState<HewanItem[]>([]);
  const [reservasi, setReservasi] = useState<ReservasiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [remindingId, setRemindingId] = useState<number | null>(null);
  const [sentReminderIds, setSentReminderIds] = useState<number[]>([]);
  const [bookingTab, setBookingTab] = useState<'aktif' | 'semua' | 'selesai'>('aktif');
  const [selectedPet, setSelectedPet] = useState<HewanItem | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<ReservasiItem | null>(null);
  const now = useCountdownClock();

  useEffect(() => {
    const loadSummary = () => {
      Promise.all([
        fetch('/api/hewan', { headers: authHeaders() }).then((r) => r.json()),
        fetch('/api/reservasi', { headers: authHeaders() }).then((r) => r.json()),
      ])
        .then(([hData, rData]) => {
          const listReservasi: ReservasiItem[] = rData.data || [];
          setHewan(hData.data || []);
          setReservasi(listReservasi);
        })
        .finally(() => setLoading(false));
    };

    loadSummary();
    const socket = getSocket();
    socket.on('booking:updated', loadSummary);
    socket.on('antrean:updated', loadSummary);
    return () => {
      socket.off('booking:updated', loadSummary);
      socket.off('antrean:updated', loadSummary);
    };
  }, []);

  const isBookingActive = (r: ReservasiItem): boolean => {
    if (isBookingExpired(r, now)) return false;
    if (r.status_antrean === 'Selesai') return false;
    return (
      r.status_pembayaran === 'Menunggu Pembayaran' ||
      r.status_pembayaran === 'Menunggu Verifikasi' ||
      r.status_pembayaran === 'Ditolak' ||
      r.status_pembayaran === 'Lunas'
    );
  };

  const reservasiAktif = reservasi.filter(isBookingActive);
  const reservasiSelesai = reservasi.filter((r) => !isBookingActive(r));
  const waitingPaymentCount = reservasi.filter(
    (r) =>
      (r.status_pembayaran === 'Menunggu Pembayaran' && !isBookingExpired(r, now)) ||
      r.status_pembayaran === 'Ditolak'
  ).length;
  const selesaiCount = reservasi.filter((r) => r.status_antrean === 'Selesai').length;
  const totalKunjungan = Math.max(Number(user?.total_kunjungan || 0), selesaiCount);

  const effectiveTab = bookingTab === 'aktif' && reservasiAktif.length === 0 ? 'semua' : bookingTab;
  const displayedReservasi =
    effectiveTab === 'aktif'
      ? reservasiAktif
      : effectiveTab === 'selesai'
        ? reservasiSelesai
        : reservasi;

  const tiketPerluDiingatkan = reservasi.find((r) => isTicketDueForReminder(r, now));
  const tiketAktif = tiketPerluDiingatkan || reservasi.find(
    (r) => r.nomor_antrean && r.status_antrean !== 'Selesai'
  );
  const bookingDitolak = reservasi.find((r) => r.status_pembayaran === 'Ditolak');
  const bookingMenungguPembayaran = reservasi.find(
    (r) => r.status_pembayaran === 'Menunggu Pembayaran' && (getPaymentDeadline(r) || 0) > now
  );
  const batasPembayaran = bookingMenungguPembayaran
    ? getPaymentDeadline(bookingMenungguPembayaran)
    : null;

  const ingatkanAdmin = async (booking: ReservasiItem) => {
    setRemindingId(booking.id_reservasi);
    try {
      const response = await fetch(`/api/reservasi/${booking.id_reservasi}/ingatkan-admin`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) throw new Error(data.message || 'Pengingat admin belum berhasil dikirim.');
      setSentReminderIds((ids) => [...new Set([...ids, booking.id_reservasi])]);
      notify('success', data.message || 'Pengingat sudah dikirim ke admin.');
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Pengingat admin belum berhasil dikirim.');
    } finally {
      setRemindingId(null);
    }
  };

  return (
    <div className="customer-dashboard cdash">
      <section className="cdash-hero" aria-label="Ringkasan akun pelanggan">
        <div className="cdash-hero__copy">
          <div className="cdash-hero__meta">
            <span className="cdash-hero__pill">
              <PawPrint size={13} aria-hidden="true" />
              Portal Pelanggan
            </span>
            {user?.no_member && (
              <span className="cdash-hero__member">ID {user.no_member}</span>
            )}
          </div>
          <h1 className="cdash-hero__title">Halo, {user?.nama_lengkap || 'Pelanggan'}</h1>
          <p className="cdash-hero__subtitle">
            Pantau jadwal kunjungan, profil kucing, dan status antrean dalam satu layar.
          </p>
        </div>
        <Link to="/pelanggan/reservasi" className="btn-primary cdash-hero__cta">
          <Plus size={18} aria-hidden="true" />
          Booking Baru
        </Link>
      </section>

      {loading && <div className="alert alert-info">Memuat ringkasan akun...</div>}

      {bookingMenungguPembayaran && batasPembayaran !== null && (
        <Link
          to={`/pelanggan/reservasi/${bookingMenungguPembayaran.id_reservasi}/bayar`}
          className="customer-dashboard__payment-deadline"
          aria-label={`Bayar booking ${bookingMenungguPembayaran.kode_booking}. Sisa waktu ${formatPaymentCountdown(batasPembayaran, now)}. Buka halaman pembayaran.`}
        >
          <span className="customer-dashboard__payment-deadline-copy">
            <Clock3 size={19} aria-hidden="true" />
            <span>
              <strong>Bayar booking {bookingMenungguPembayaran.kode_booking}</strong>
              <span>Batas pembayaran tersisa</span>
            </span>
          </span>
          <span
            className="customer-dashboard__payment-deadline-time"
            role="timer"
            aria-label={`Sisa ${formatPaymentCountdown(batasPembayaran, now)}`}
          >
            {formatPaymentCountdown(batasPembayaran, now)}
          </span>
        </Link>
      )}

      {bookingDitolak && (
        <div
          className="alert alert-danger cdash-alert-row"
          role="alert"
        >
          <span>
            Bukti pembayaran <strong>{bookingDitolak.kode_booking}</strong> ditolak
            {ekstrakAlasanPenolakan(bookingDitolak.pesan_penolakan)
              ? ` (${ekstrakAlasanPenolakan(bookingDitolak.pesan_penolakan)})`
              : ''}
            . Unggah ulang bukti bayar tanpa membuat reservasi baru.
          </span>
          <Link to={`/pelanggan/reservasi/${bookingDitolak.id_reservasi}/bayar`} className="btn-primary">
            Unggah Ulang Bukti
          </Link>
        </div>
      )}

      {tiketAktif && (
        <div className="alert alert-success customer-dashboard__active-ticket">
          <span className="customer-dashboard__active-ticket-copy">
            Tiket Antrean Aktif: <strong>{tiketAktif.nomor_antrean}</strong> ({tiketAktif.nama_hewan} - {tiketAktif.nama_layanan})
          </span>
          <div className="customer-dashboard__queue-actions">
            <Link to="/pelanggan/antrean" className="customer-dashboard__queue-link">
              Pantau Antrean Live
            </Link>
            {tiketPerluDiingatkan && (
              Boolean(tiketPerluDiingatkan.pengingat_admin_terkirim) ||
              sentReminderIds.includes(tiketPerluDiingatkan.id_reservasi)
                ? <span className="customer-dashboard__reminder-sent" role="status">Admin sudah diingatkan</span>
                : (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void ingatkanAdmin(tiketPerluDiingatkan)}
                    disabled={remindingId === tiketPerluDiingatkan.id_reservasi}
                  >
                    <BellRing size={16} aria-hidden="true" />
                    {remindingId === tiketPerluDiingatkan.id_reservasi ? 'Mengirim pengingat...' : 'Ingatkan admin'}
                  </button>
                )
            )}
          </div>
        </div>
      )}

      <section className="cdash-stats" aria-label="Ringkasan statistik akun">
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--rose" aria-hidden="true">
            <PawPrint size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Kucing Terdaftar</span>
            <strong className="cdash-stat-card__value">{hewan.length}</strong>
          </div>
        </div>
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--teal" aria-hidden="true">
            <CalendarCheck size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Booking Aktif</span>
            <strong className="cdash-stat-card__value">{reservasiAktif.length}</strong>
          </div>
        </div>
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--amber" aria-hidden="true">
            <Clock3 size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Menunggu Bayar</span>
            <strong className="cdash-stat-card__value">{waitingPaymentCount}</strong>
          </div>
        </div>
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--plum" aria-hidden="true">
            <HeartPulse size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Total Kunjungan</span>
            <strong className="cdash-stat-card__value">{totalKunjungan}</strong>
          </div>
        </div>
      </section>

      <section className="cdash-quick cdash-quick--3" aria-label="Aksi cepat pelanggan">
        <Link to="/pelanggan/katalog" className="cdash-quick__item">
          <span className="cdash-quick__icon cdash-quick__icon--amber" aria-hidden="true">
            <ReceiptText size={18} />
          </span>
          <span className="cdash-quick__label">Beli Produk</span>
        </Link>
        <Link to="/pelanggan/antrean" className="cdash-quick__item">
          <span className="cdash-quick__icon cdash-quick__icon--teal" aria-hidden="true">
            <Radio size={18} />
          </span>
          <span className="cdash-quick__label">Antrean Live</span>
        </Link>
        <Link to="/pelanggan/riwayat" className="cdash-quick__item">
          <span className="cdash-quick__icon cdash-quick__icon--plum" aria-hidden="true">
            <FileText size={18} />
          </span>
          <span className="cdash-quick__label">Riwayat Medis</span>
        </Link>
      </section>

      <div className="cdash-main">
        <section className="card cdash-panel">
          <div className="cdash-panel__head">
            <div>
              <h2 className="cdash-panel__title">Kucing Saya</h2>
              <p className="cdash-panel__subtitle">{hewan.length} profil terdaftar</p>
            </div>
            <Link to="/pelanggan/hewan" className="cdash-inline-link">
              <Plus size={15} aria-hidden="true" />
              Kelola
            </Link>
          </div>

          {hewan.length === 0 ? (
            <div className="cdash-empty">
              <PawPrint size={28} aria-hidden="true" />
              <p>Belum ada data kucing. Tambahkan profil sebelum membuat booking.</p>
              <Link to="/pelanggan/hewan" className="btn-primary">
                Tambah Kucing
              </Link>
            </div>
          ) : (
            <div className="cdash-pet-list">
              {hewan.slice(0, 4).map((h) => {
                const umur = hitungUmurRingkas(h.tanggal_lahir);
                const beratTampil = h.berat_badan !== null && h.berat_badan !== undefined && Number(h.berat_badan) > 0
                  ? `${Number(h.berat_badan)} kg`
                  : null;
                return (
                  <button
                    type="button"
                    className="cdash-pet-card cdash-pet-card--btn"
                    key={h.id_hewan}
                    onClick={() => setSelectedPet(h)}
                    aria-label={`Lihat ringkasan profil ${h.nama_hewan}`}
                  >
                    {h.foto_hewan ? (
                      <ProtectedImage
                        className="cdash-pet-card__photo"
                        src={`/api/hewan/${h.id_hewan}/foto`}
                        alt={`Foto ${h.nama_hewan}`}
                        width="52"
                        height="52"
                        loading="lazy"
                      />
                    ) : (
                      <span className="cdash-pet-card__avatar" aria-hidden="true">
                        <PawPrint size={20} />
                      </span>
                    )}
                    <div className="cdash-pet-card__body">
                      <div className="cdash-pet-card__top">
                        <strong>{h.nama_hewan}</strong>
                        <span className="cdash-pet-card__gender">{h.jenis_kelamin}</span>
                      </div>
                      <div className="cdash-pet-card__meta">
                        <span>{h.ras || 'Umum'}</span>
                        {umur && <span>· {umur}</span>}
                        {beratTampil && (
                          <span className="cdash-pet-card__weight">
                            <Scale size={12} aria-hidden="true" />
                            {beratTampil}
                          </span>
                        )}
                      </div>
                      {h.catatan_khusus && (
                        <span className="cdash-pet-card__note">{h.catatan_khusus}</span>
                      )}
                    </div>
                    <ChevronRight size={16} className="cdash-pet-card__arrow" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="card cdash-panel">
          <div className="cdash-panel__head cdash-panel__head--wrap">
            <div>
              <h2 className="cdash-panel__title">Reservasi Terbaru</h2>
              <p className="cdash-panel__subtitle">{reservasi.length} total reservasi</p>
            </div>
            <div className="cdash-tabs" role="tablist" aria-label="Filter status reservasi">
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'aktif'}
                className={`cdash-tab ${effectiveTab === 'aktif' ? 'is-active' : ''}`}
                onClick={() => setBookingTab('aktif')}
              >
                Aktif ({reservasiAktif.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'semua'}
                className={`cdash-tab ${effectiveTab === 'semua' ? 'is-active' : ''}`}
                onClick={() => setBookingTab('semua')}
              >
                Semua ({reservasi.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'selesai'}
                className={`cdash-tab ${effectiveTab === 'selesai' ? 'is-active' : ''}`}
                onClick={() => setBookingTab('selesai')}
              >
                Batal/Selesai ({reservasiSelesai.length})
              </button>
            </div>
          </div>

          {displayedReservasi.length === 0 ? (
            <div className="cdash-empty">
              <CalendarCheck size={28} aria-hidden="true" />
              <p>
                {reservasi.length === 0
                  ? 'Belum ada reservasi tercatat.'
                  : 'Tidak ada reservasi pada filter ini.'}
              </p>
              <Link to="/pelanggan/reservasi" className="btn-primary">
                Buat Booking Baru
              </Link>
            </div>
          ) : (
            <div className="cdash-booking-list">
              {displayedReservasi.slice(0, 4).map((r) => {
                const bookingExpired = isBookingExpired(r, now);
                const statusLabel = bookingExpired
                  ? 'Dibatalkan'
                  : r.status_antrean === 'Selesai'
                    ? 'Selesai'
                    : r.status_pembayaran;
                const badgeClass = getStatusBadgeClass(statusLabel);
                const jamTampil = (r.jam_reservasi || r.jam_mulai)?.slice(0, 5);
                const tanggalTampil = new Date(`${String(r.tanggal_reservasi).slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });

                return (
                  <article className="cdash-booking-item" key={r.id_reservasi}>
                    <div className="cdash-booking-item__top">
                      <strong className="cdash-booking-item__code">{r.kode_booking}</strong>
                      <span className={`cdash-badge ${badgeClass}`}>{statusLabel}</span>
                    </div>

                    <div className="cdash-booking-item__service">
                      <span>{r.nama_layanan || 'Layanan Klinik'}</span>
                      <span className="cdash-booking-item__dot" aria-hidden="true">·</span>
                      <span className="cdash-booking-item__pet">{r.nama_hewan}</span>
                      {r.nomor_antrean && (
                        <span className="cdash-queue-chip">{r.nomor_antrean}</span>
                      )}
                    </div>

                    <div className="cdash-booking-item__bottom">
                      <div className="cdash-booking-item__meta">
                        <span>
                          {tanggalTampil}
                          {jamTampil ? ` · ${jamTampil} WIB` : ''}
                        </span>
                        {Number(r.total_biaya) > 0 && (
                          <strong>{formatRupiah(r.total_biaya)}</strong>
                        )}
                      </div>

                      {bookingExpired ? (
                        <button
                          type="button"
                          className="cdash-action-pill"
                          onClick={() => setSelectedBooking(r)}
                        >
                          Alasan
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      ) : r.status_pembayaran === 'Menunggu Pembayaran' || r.status_pembayaran === 'Ditolak' ? (
                        <Link
                          to={`/pelanggan/reservasi/${r.id_reservasi}/bayar`}
                          className="btn-primary cdash-action-btn"
                        >
                          {r.status_pembayaran === 'Ditolak' ? 'Unggah Ulang' : 'Bayar'}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="cdash-action-pill"
                          onClick={() => setSelectedBooking(r)}
                        >
                          Detail
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {reservasi.length > 0 && (
            <div className="cdash-panel__footer">
              <Link to="/pelanggan/status-booking" className="btn-secondary cdash-full-btn">
                Lihat Semua di Status Booking
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* Modal Ringkasan Profil Hewan */}
      <Modal
        open={Boolean(selectedPet)}
        title={selectedPet ? selectedPet.nama_hewan : 'Profil Hewan'}
        onClose={() => setSelectedPet(null)}
        footer={
          selectedPet ? (
            <div className="cdash-modal-actions">
              <Link to="/pelanggan/hewan" className="btn-secondary">
                Edit di Data Hewan
              </Link>
              <Link
                to={`/pelanggan/reservasi?hewan=${selectedPet.id_hewan}`}
                className="btn-primary"
              >
                Booking untuk {selectedPet.nama_hewan}
              </Link>
            </div>
          ) : undefined
        }
      >
        {selectedPet && (() => {
          const umur = hitungUmurRingkas(selectedPet.tanggal_lahir);
          const berat = selectedPet.berat_badan !== null && selectedPet.berat_badan !== undefined && Number(selectedPet.berat_badan) > 0
            ? `${Number(selectedPet.berat_badan)} kg`
            : 'Belum dicatat';
          const riwayatCount = reservasi.filter((r) => r.id_hewan === selectedPet.id_hewan).length;
          return (
            <div className="cdash-modal-body">
              <p className="cdash-modal-subtitle">{selectedPet.jenis_hewan || 'Kucing'} · {selectedPet.ras || 'Ras umum'}</p>
              <div className="cdash-pet-modal-hero">
                {selectedPet.foto_hewan ? (
                  <ProtectedImage
                    className="cdash-pet-modal-hero__img"
                    src={`/api/hewan/${selectedPet.id_hewan}/foto`}
                    alt={`Foto ${selectedPet.nama_hewan}`}
                  />
                ) : (
                  <span className="cdash-pet-modal-hero__placeholder" aria-hidden="true">
                    <PawPrint size={30} />
                  </span>
                )}
                <div className="cdash-pet-modal-grid">
                  <div>
                    <span className="cdash-detail-label">Jenis Kelamin</span>
                    <strong>{selectedPet.jenis_kelamin}</strong>
                  </div>
                  <div>
                    <span className="cdash-detail-label">Usia</span>
                    <strong>{umur || 'Belum dicatat'}</strong>
                  </div>
                  <div>
                    <span className="cdash-detail-label">Berat Badan</span>
                    <strong>{berat}</strong>
                  </div>
                  <div>
                    <span className="cdash-detail-label">Total Reservasi</span>
                    <strong>{riwayatCount} kali</strong>
                  </div>
                </div>
              </div>
              {selectedPet.catatan_khusus && (
                <div className="cdash-modal-note">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <div>
                    <strong>Catatan / Alergi</strong>
                    <p>{selectedPet.catatan_khusus}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Modal Detail / Alasan Reservasi */}
      <Modal
        open={Boolean(selectedBooking)}
        title={selectedBooking ? selectedBooking.kode_booking : 'Detail Reservasi'}
        onClose={() => setSelectedBooking(null)}
        footer={
          selectedBooking ? (() => {
            const expired = isBookingExpired(selectedBooking, now);
            return (
              <div className="cdash-modal-actions">
                <Link
                  to={`/pelanggan/status-booking?kode=${encodeURIComponent(selectedBooking.kode_booking)}`}
                  className="btn-secondary"
                >
                  Buka Status Booking
                </Link>
                {expired || selectedBooking.status_antrean === 'Selesai' ? (
                  <Link
                    to={`/pelanggan/reservasi?hewan=${selectedBooking.id_hewan}`}
                    className="btn-primary"
                  >
                    Booking Ulang
                  </Link>
                ) : selectedBooking.status_pembayaran === 'Menunggu Pembayaran' || selectedBooking.status_pembayaran === 'Ditolak' ? (
                  <Link
                    to={`/pelanggan/reservasi/${selectedBooking.id_reservasi}/bayar`}
                    className="btn-primary"
                  >
                    {selectedBooking.status_pembayaran === 'Ditolak' ? 'Unggah Ulang Bukti' : 'Bayar Sekarang'}
                  </Link>
                ) : selectedBooking.nomor_antrean ? (
                  <Link to="/pelanggan/antrean" className="btn-primary">
                    Pantau Antrean Live
                  </Link>
                ) : null}
              </div>
            );
          })() : undefined
        }
      >
        {selectedBooking && (() => {
          const expired = isBookingExpired(selectedBooking, now);
          const statusLabel = expired
            ? 'Dibatalkan'
            : selectedBooking.status_antrean === 'Selesai'
              ? 'Selesai'
              : selectedBooking.status_pembayaran;
          const badgeClass = getStatusBadgeClass(statusLabel);
          const jamTampil = (selectedBooking.jam_reservasi || selectedBooking.jam_mulai)?.slice(0, 5);
          const tanggalTampil = new Date(`${String(selectedBooking.tanggal_reservasi).slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
          const alasan = expired
            ? selectedBooking.alasan_pembatalan ||
              (selectedBooking.status_pembayaran === 'Dibatalkan'
                ? 'Booking telah dibatalkan.'
                : 'Batas waktu pembayaran (30 menit) telah habis sehingga booking otomatis dibatalkan agar slot jadwal kembali tersedia.')
            : ekstrakAlasanPenolakan(selectedBooking.pesan_penolakan);

          return (
            <div className="cdash-modal-body">
              <p className="cdash-modal-subtitle">{selectedBooking.nama_layanan || 'Layanan Klinik'} · {selectedBooking.nama_hewan}</p>
              <div className="cdash-booking-modal-head">
                <span className={`cdash-badge ${badgeClass}`}>{statusLabel}</span>
                {selectedBooking.nomor_antrean && (
                  <span className="cdash-queue-chip">Antrean {selectedBooking.nomor_antrean}</span>
                )}
              </div>
              <div className="cdash-pet-modal-grid">
                <div>
                  <span className="cdash-detail-label">Tanggal</span>
                  <strong>{tanggalTampil}</strong>
                </div>
                <div>
                  <span className="cdash-detail-label">Jam Kunjungan</span>
                  <strong>{jamTampil ? `${jamTampil} WIB` : '-'}</strong>
                </div>
                <div>
                  <span className="cdash-detail-label">Hewan</span>
                  <strong>{selectedBooking.nama_hewan}</strong>
                </div>
                <div>
                  <span className="cdash-detail-label">Total Biaya</span>
                  <strong>{Number(selectedBooking.total_biaya) > 0 ? formatRupiah(selectedBooking.total_biaya) : '-'}</strong>
                </div>
              </div>
              {selectedBooking.keluhan_awal && (
                <div className="cdash-modal-info">
                  <span className="cdash-detail-label">Keluhan / Catatan Awal</span>
                  <p>{selectedBooking.keluhan_awal}</p>
                </div>
              )}
              {alasan && (
                <div className={`cdash-modal-note ${expired ? 'is-muted' : ''}`}>
                  <AlertTriangle size={16} aria-hidden="true" />
                  <div>
                    <strong>{expired ? 'Alasan Pembatalan' : 'Catatan Penolakan'}</strong>
                    <p>{alasan}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

// WF-06: Manajemen Data Kucing (/pelanggan/hewan)
export function PelangganHewanPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [hewan, setHewan] = useState<HewanItem[]>([]);
  const [nama, setNama] = useState('');
  const [jenisHewan, setJenisHewan] = useState('Kucing');
  const [jenisHewanLainnya, setJenisHewanLainnya] = useState('');
  const [ras, setRas] = useState('');
  const [kelamin, setKelamin] = useState<'Jantan' | 'Betina'>('Jantan');
  const [berat, setBerat] = useState('');
  const [catatan, setCatatan] = useState('');
  const [fotoHewan, setFotoHewan] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState('');
  const fotoHewanInput = useRef<HTMLInputElement>(null);
  const [formError, setFormError] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<HewanItem | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editRas, setEditRas] = useState('');
  const [editKelamin, setEditKelamin] = useState<'Jantan' | 'Betina'>('Jantan');
  const [editTanggalLahir, setEditTanggalLahir] = useState('');
  const [editBerat, setEditBerat] = useState('');
  const [editCatatan, setEditCatatan] = useState('');
  const [editError, setEditError] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HewanItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    if (!fotoHewan) {
      setFotoPreview('');
      return;
    }
    const previewUrl = URL.createObjectURL(fotoHewan);
    setFotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [fotoHewan]);

  const loadHewan = async () => {
    setError('');
    try {
      const res = await fetch('/api/hewan', { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat data hewan.');
      setHewan((await res.json()).data || []);
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHewan();
  }, []);

  const resetCreateForm = () => {
    setNama('');
    setJenisHewan('Kucing');
    setJenisHewanLainnya('');
    setRas('');
    setBerat('');
    setCatatan('');
    setFotoHewan(null);
    if (fotoHewanInput.current) fotoHewanInput.current.value = '';
    setKelamin('Jantan');
    setFormError('');
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (createLoading) return;
    setFormError('');
    const jenisFinal = jenisHewan === 'Lainnya' ? jenisHewanLainnya.trim() : jenisHewan;
    if (!jenisFinal) {
      setFormError('Tuliskan jenis hewan peliharaan.');
      return;
    }
    if (jenisFinal.length > 30) {
      setFormError('Jenis hewan maksimal 30 karakter.');
      return;
    }

    const formData = new FormData();
    formData.append('nama_hewan', nama);
    formData.append('jenis_hewan', jenisFinal);
    formData.append('ras', ras);
    formData.append('jenis_kelamin', kelamin);
    formData.append('berat_badan', berat);
    formData.append('catatan_khusus', catatan);
    if (fotoHewan) formData.append('foto_hewan', fotoHewan);

    setCreateLoading(true);
    try {
      const res = await fetch('/api/hewan', {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Data hewan belum berhasil disimpan.');
      notify('success', data.message || 'Profil hewan berhasil disimpan.');
      resetCreateForm();
      setAddModalOpen(false);
      await loadHewan();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Data hewan belum berhasil disimpan.');
    } finally {
      setCreateLoading(false);
    }
  };

  const openEditModal = (h: HewanItem) => {
    setEditTarget(h);
    setEditNama(h.nama_hewan || '');
    setEditRas(h.ras || '');
    setEditKelamin(h.jenis_kelamin === 'Betina' ? 'Betina' : 'Jantan');
    setEditTanggalLahir(h.tanggal_lahir ? String(h.tanggal_lahir).slice(0, 10) : '');
    setEditBerat(h.berat_badan ? String(Number(h.berat_badan)) : '');
    setEditCatatan(h.catatan_khusus || '');
    setEditError('');
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || editLoading) return;
    setEditError('');
    if (!editNama.trim()) {
      setEditError('Nama hewan wajib diisi.');
      return;
    }
    const payload: Record<string, string | number | null> = {
      nama_hewan: editNama.trim(),
      ras: editRas.trim() || null,
      jenis_kelamin: editKelamin,
      tanggal_lahir: editTanggalLahir.trim() || null,
      berat_badan: editBerat.trim() === '' ? null : Number(editBerat),
      catatan_khusus: editCatatan.trim() || null,
    };

    setEditLoading(true);
    try {
      const res = await fetch(`/api/hewan/${editTarget.id_hewan}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Perubahan profil hewan belum berhasil disimpan.');
      notify('success', data.message || 'Profil hewan berhasil diperbarui.');
      setEditTarget(null);
      await loadHewan();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Perubahan profil hewan belum berhasil disimpan.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/hewan/${deleteTarget.id_hewan}`, { method: 'DELETE', headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Profil hewan belum berhasil dihapus.');
      notify('success', data.message || 'Profil hewan berhasil dihapus.');
      setDeleteTarget(null);
      await loadHewan();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Profil hewan belum berhasil dihapus.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="customer-pets cpets">
      <section className="cpets-hero">
        <div className="cpets-hero__copy">
          <div className="cdash-hero__meta">
            <span className="cdash-hero__pill">
              <PawPrint size={13} aria-hidden="true" />
              {hewan.length} Hewan Terdaftar
            </span>
          </div>
          <h1 className="cdash-hero__title">Data Hewan Peliharaan</h1>
          <p className="cdash-hero__subtitle">
            Catat identitas, berat badan, dan catatan alergi agar tim klinik bisa menyiapkan pemeriksaan terbaik.
          </p>
        </div>
        <button type="button" className="btn-primary cdash-hero__cta" onClick={() => setAddModalOpen(true)}>
          <Plus size={18} aria-hidden="true" />
          <span>Tambah Hewan</span>
        </button>
      </section>

      {loading && <div className="alert alert-info">Memuat data hewan...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <section className="card cpets-section">
        <div className="cdash-panel__head">
          <div>
            <h2 className="cdash-panel__title">Profil Hewan Terdaftar</h2>
            <p className="cdash-panel__subtitle">Klik foto untuk memperbesar atau tekan Edit untuk memperbarui data.</p>
          </div>
        </div>

        {hewan.length === 0 ? (
          <div className="cdash-empty">
            <PawPrint size={28} aria-hidden="true" />
            <p>Belum ada hewan terdaftar. Tambahkan profil pertama sebelum membuat booking.</p>
            <button type="button" className="btn-primary" onClick={() => setAddModalOpen(true)}>
              Tambah Hewan Pertama
            </button>
          </div>
        ) : (
          <div className="cpets-grid">
            {hewan.map((h) => {
              const umur = hitungUmurRingkas(h.tanggal_lahir);
              const beratTampil = h.berat_badan ? `${Number(h.berat_badan)} kg` : null;
              return (
                <article className="cpets-card" key={h.id_hewan}>
                  <div className="cpets-card__head">
                    {h.foto_hewan ? (
                      <button
                        type="button"
                        className="cpets-card__photo-btn"
                        aria-label={`Perbesar foto ${h.nama_hewan}`}
                        onClick={() => setLightbox({ src: `/api/hewan/${h.id_hewan}/foto`, alt: `Foto ${h.nama_hewan}` })}
                      >
                        <ProtectedImage
                          className="cpets-card__photo"
                          src={`/api/hewan/${h.id_hewan}/foto`}
                          alt={`Foto ${h.nama_hewan}`}
                          width="68"
                          height="68"
                          loading="lazy"
                        />
                      </button>
                    ) : (
                      <span className="cpets-card__avatar" aria-hidden="true">
                        <PawPrint size={24} />
                      </span>
                    )}
                    <div className="cpets-card__title-wrap">
                      <h3 className="cpets-card__name">{h.nama_hewan}</h3>
                      <div className="cpets-card__badges">
                        <span className="cpets-badge cpets-badge--rose">{h.jenis_hewan}</span>
                        <span className="cpets-badge">{h.jenis_kelamin}</span>
                      </div>
                    </div>
                  </div>

                  <div className="cpets-card__meta">
                    <div className="cpets-meta-item">
                      <span>Ras</span>
                      <strong>{h.ras || 'Umum'}</strong>
                    </div>
                    <div className="cpets-meta-item">
                      <span>Berat</span>
                      <strong>{beratTampil || '—'}</strong>
                    </div>
                    {umur && (
                      <div className="cpets-meta-item">
                        <span>Umur</span>
                        <strong>{umur}</strong>
                      </div>
                    )}
                  </div>

                  {h.catatan_khusus ? (
                    <div className="cpets-card__note">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        <strong>Catatan / Alergi:</strong> {h.catatan_khusus}
                      </span>
                    </div>
                  ) : (
                    <div className="cpets-card__note cpets-card__note--ok">
                      Tidak ada catatan alergi atau kondisi khusus.
                    </div>
                  )}

                  <div className="cpets-card__actions">
                    <button
                      type="button"
                      className="btn-secondary cpets-action-btn"
                      onClick={() => openEditModal(h)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit
                    </button>
                    <Link to={`/pelanggan/reservasi?hewan=${h.id_hewan}`} className="btn-secondary cpets-action-btn cpets-action-btn--accent">
                      <CalendarDays size={15} aria-hidden="true" />
                      Booking
                    </Link>
                    <button
                      type="button"
                      className="cpets-delete-btn"
                      aria-label={`Hapus profil ${h.nama_hewan}`}
                      onClick={() => setDeleteTarget(h)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          resetCreateForm();
        }}
        title="Tambah Profil Hewan"
        description="Lengkapi identitas dan catatan penting hewan peliharaan."
        size="md"
        closeDisabled={createLoading}
        footer={
          <div className="modal-actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={() => {
              setAddModalOpen(false);
              resetCreateForm();
            }} disabled={createLoading}>
              Batal
            </button>
            <button type="submit" form="hewan-create-form" className="modal-button modal-button--primary" disabled={createLoading}>
              {createLoading ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        }
      >
        <form id="hewan-create-form" onSubmit={handleCreate}>
            <div className="form-field">
              <label htmlFor="h-nama">Nama Hewan</label>
              <input id="h-nama" value={nama} onChange={(e) => setNama(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="h-jenis">Jenis Hewan</label>
              <select id="h-jenis" value={jenisHewan} onChange={(e) => setJenisHewan(e.target.value)}>
                <option>Kucing</option>
                <option>Anjing</option>
                <option>Kelinci</option>
                <option>Burung</option>
                <option>Hamster</option>
                <option>Marmut</option>
                <option>Reptil</option>
                <option>Ikan</option>
                <option value="Lainnya">Jenis lain</option>
              </select>
            </div>
            {jenisHewan === 'Lainnya' && (
              <div className="form-field">
                <label htmlFor="h-jenis-lainnya">Tuliskan jenis hewan</label>
                <input
                  id="h-jenis-lainnya"
                  value={jenisHewanLainnya}
                  onChange={(e) => setJenisHewanLainnya(e.target.value)}
                  maxLength={30}
                  required
                />
              </div>
            )}
            <div className="form-field">
              <label htmlFor="h-ras">Ras</label>
              <input id="h-ras" value={ras} onChange={(e) => setRas(e.target.value)} placeholder="Persia, Domestik, dll." />
            </div>
            <div className="form-field">
              <label htmlFor="h-jk">Jenis Kelamin</label>
              <select id="h-jk" value={kelamin} onChange={(e) => setKelamin(e.target.value as 'Jantan' | 'Betina')}>
                <option value="Jantan">Jantan</option>
                <option value="Betina">Betina</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="h-bb">Berat Badan (kg)</label>
              <input id="h-bb" type="number" step="0.1" value={berat} onChange={(e) => setBerat(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="h-catatan">Catatan Khusus / Riwayat Alergi</label>
              <textarea id="h-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="h-foto">Foto Hewan (opsional)</label>
              <ImageDropzone
                id="h-foto"
                inputRef={fotoHewanInput}
                file={fotoHewan}
                onFileSelect={setFotoHewan}
                onError={setFormError}
                title="Pilih atau seret foto hewan ke sini"
                hint="JPG, PNG, atau WEBP · maks. 5 MB"
                previewAlt={`Pratinjau foto ${nama || 'hewan'}`}
                removeLabel="Hapus foto pilihan"
                compact
              />
            </div>
            {formError && <div className="alert alert-danger" role="alert">{formError}</div>}
        </form>
      </Modal>
      <Modal
        open={Boolean(editTarget)}
        onClose={() => {
          setEditTarget(null);
          setEditError('');
        }}
        title={`Edit Profil ${editTarget?.nama_hewan || 'Hewan'}`}
        description="Perbarui berat badan, ras, tanggal lahir, atau catatan alergi terbaru."
        size="md"
        closeDisabled={editLoading}
        footer={
          <div className="modal-actions">
            <button
              type="button"
              className="modal-button modal-button--secondary"
              onClick={() => {
                setEditTarget(null);
                setEditError('');
              }}
              disabled={editLoading}
            >
              Batal
            </button>
            <button
              type="submit"
              form="hewan-edit-form"
              className="modal-button modal-button--primary"
              disabled={editLoading}
            >
              {editLoading ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        }
      >
        <form id="hewan-edit-form" onSubmit={handleUpdate}>
          <div className="form-field">
            <label htmlFor="he-nama">Nama Hewan</label>
            <input id="he-nama" value={editNama} onChange={(e) => setEditNama(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="he-ras">Ras</label>
            <input id="he-ras" value={editRas} onChange={(e) => setEditRas(e.target.value)} placeholder="Persia, Domestik, dll." />
          </div>
          <div className="form-field">
            <label htmlFor="he-jk">Jenis Kelamin</label>
            <select id="he-jk" value={editKelamin} onChange={(e) => setEditKelamin(e.target.value as 'Jantan' | 'Betina')}>
              <option value="Jantan">Jantan</option>
              <option value="Betina">Betina</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="he-tgl">Tanggal Lahir (opsional)</label>
            <input id="he-tgl" type="date" value={editTanggalLahir} onChange={(e) => setEditTanggalLahir(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="he-bb">Berat Badan (kg)</label>
            <input id="he-bb" type="number" step="0.1" min="0.1" value={editBerat} onChange={(e) => setEditBerat(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="he-catatan">Catatan Khusus / Riwayat Alergi</label>
            <textarea id="he-catatan" rows={2} value={editCatatan} onChange={(e) => setEditCatatan(e.target.value)} />
          </div>
          {editError && <div className="alert alert-danger" role="alert">{editError}</div>}
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus profil ${deleteTarget?.nama_hewan || 'hewan'}?`}
        message="Profil ini akan dihapus dari daftar hewan milikmu."
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
      <ImageLightbox
        open={Boolean(lightbox)}
        src={lightbox?.src || null}
        alt={lightbox?.alt || 'Foto hewan'}
        caption={lightbox?.alt}
        protectedImage
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}

// WF-07: 3-Step Booking Wizard (/pelanggan/reservasi)
export function PelangganBookingPage() {
  const { authHeaders } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedHewanId = searchParams.get('hewan') || '';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [hewan, setHewan] = useState<HewanItem[]>([]);
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [layananLoading, setLayananLoading] = useState(true);
  const [layananError, setLayananError] = useState('');
  const [layananReload, setLayananReload] = useState(0);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const autoAdvancedDateRef = useRef(false);

  const [idHewan, setIdHewan] = useState('');
  const [keluhan, setKeluhan] = useState('');
  const [fotoKondisi, setFotoKondisi] = useState<File | null>(null);
  const [fotoKondisiPreview, setFotoKondisiPreview] = useState('');
  const [lightbox, setLightbox] = useState<{ src: string; alt: string; protectedImage: boolean } | null>(null);
  const fotoKondisiInput = useRef<HTMLInputElement>(null);
  const [fotoError, setFotoError] = useState('');
  const [idLayanan, setIdLayanan] = useState('');
  const [tanggal, setTanggal] = useState(() => tanggalLokalHariIni());
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const selected = new Date(`${tanggalLokalHariIni()}T00:00:00`);
    return new Date(selected.getFullYear(), selected.getMonth(), 1);
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [kategoriAktif, setKategoriAktif] = useState('Semua');
  const [idSlot, setIdSlot] = useState('');
  const [jamReservasi, setJamReservasi] = useState('');
  const [jamError, setJamError] = useState('');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [slotsReload, setSlotsReload] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/hewan', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => {
        const list: HewanItem[] = d.data || [];
        setHewan(list);
        if (preselectedHewanId && list.some((h) => String(h.id_hewan) === preselectedHewanId)) {
          setIdHewan((prev) => prev || preselectedHewanId);
        }
      });
  }, [preselectedHewanId]);

  useEffect(() => {
    let active = true;
    setLayananLoading(true);
    fetch('/api/katalog')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Daftar layanan belum berhasil dimuat.');
        if (active) {
          setLayanan(data.layanan || []);
          setLayananError('');
        }
      })
      .catch((loadError) => {
        if (active) {
          setLayananError(loadError instanceof Error ? loadError.message : 'Daftar layanan belum berhasil dimuat.');
        }
      })
      .finally(() => {
        if (active) setLayananLoading(false);
      });
    return () => {
      active = false;
    };
  }, [layananReload]);

  useEffect(() => {
    let active = true;
    setIdSlot('');
    setJamReservasi('');
    setJamError('');
    setSlots([]);
    setSlotsError('');
    setSlotsLoading(true);
    fetch(`/api/jadwal-slot?tanggal=${tanggal}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Jadwal belum berhasil dimuat.');
        if (active) setSlots(data.slots || []);
      })
      .catch((loadError) => {
        if (active) {
          setSlotsError(loadError instanceof Error ? loadError.message : 'Jadwal belum berhasil dimuat.');
        }
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tanggal, slotsReload]);

  const selectedHewan = hewan.find((h) => h.id_hewan === Number(idHewan));
  const selectedLayanan = layanan.find((l) => l.id_layanan === Number(idLayanan));
  const selectedSlot = slots.find(
    (slot) =>
      slot.id_slot === Number(idSlot) &&
      slot.jam_mulai.slice(0, 2) === jamReservasi.slice(0, 2)
  );
  const today = tanggalLokalHariIni();
  const isTanggalLewat = tanggal < today;
  const isSlotLewat = (slotTanggal: string, jamMulai: string): boolean => {
    if (slotTanggal < today) return true;
    if (slotTanggal > today) return false;
    return !jadwalMasihAkanDatang(slotTanggal, jamMulai);
  };
  const semuaSlotLewat = slots.length > 0 && slots.every((slot) => isSlotLewat(tanggal, slot.jam_mulai));

  useEffect(() => {
    if (autoAdvancedDateRef.current) return;
    if (slotsLoading || slotsError || slots.length === 0) return;
    if (tanggal === today && slots.every((slot) => !jadwalMasihAkanDatang(tanggal, slot.jam_mulai))) {
      autoAdvancedDateRef.current = true;
      const besok = new Date(`${today}T00:00:00`);
      besok.setDate(besok.getDate() + 1);
      const besokIso = tanggalIso(besok);
      setTanggal(besokIso);
      setCalendarMonth(new Date(besok.getFullYear(), besok.getMonth(), 1));
    } else if (tanggal === today) {
      autoAdvancedDateRef.current = true;
    }
  }, [slotsLoading, slotsError, slots, tanggal, today]);

  const pilihJam = (value: string) => {
    setJamReservasi(value);
    setIdSlot('');
    setJamError('');
    if (!value) return;

    if (isTanggalLewat) {
      setJamError('Tanggal yang dipilih sudah lewat. Pilih minimal hari ini atau tanggal berikutnya.');
      return;
    }

    const waktuMenit = menitDariJam(value);
    const slot = slots.find(
      (item) => waktuMenit >= menitDariJam(item.jam_mulai) && waktuMenit < menitDariJam(item.jam_selesai)
    );
    if (!slot) {
      setJamError('Jam itu di luar jadwal layanan. Pilih jam yang ditampilkan di kotak jadwal.');
      return;
    }
    if (isSlotLewat(tanggal, slot.jam_mulai)) {
      setJamError('Jam itu sudah lewat. Pilih jam atau tanggal berikutnya.');
      return;
    }
    if (slot.sisa_kuota <= 0) {
      setJamError('Jam itu sudah dipesan. Pilih kotak jam lain, ya.');
      return;
    }
    setIdSlot(String(slot.id_slot));
  };
  const kategoriLayanan = ['Semua', ...new Set(layanan.map((item) => item.nama_kategori))];
  const layananTerlihat =
    kategoriAktif === 'Semua' ? layanan : layanan.filter((item) => item.nama_kategori === kategoriAktif);
  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const calendarStart = new Date(
    calendarMonth.getFullYear(),
    calendarMonth.getMonth(),
    1 - ((monthStart.getDay() + 6) % 7)
  );
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(calendarStart.getFullYear(), calendarStart.getMonth(), calendarStart.getDate() + index);
    return { date, value: tanggalIso(date) };
  });

  useEffect(() => {
    if (!fotoKondisi) {
      setFotoKondisiPreview('');
      return;
    }
    const previewUrl = URL.createObjectURL(fotoKondisi);
    setFotoKondisiPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [fotoKondisi]);

  const submitBooking = async () => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('id_hewan', idHewan);
      formData.append('id_layanan', idLayanan);
      formData.append('id_slot', idSlot);
      formData.append('tanggal_reservasi', tanggal);
      formData.append('jam_reservasi', jamReservasi);
      formData.append('keluhan_awal', keluhan);
      if (fotoKondisi) formData.append('foto_kondisi', fotoKondisi);

      const res = await fetch('/api/reservasi', {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Gagal membuat reservasi.');
        if (res.status === 409) {
          setIdSlot('');
          setJamReservasi('');
          setSlotsReload((count) => count + 1);
        }
        return;
      }
      navigate(`/pelanggan/reservasi/${data.data.id_reservasi}/bayar`);
    } catch {
      setError('Reservasi gagal dikirim. Periksa koneksi lalu coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Booking Jadwal Layanan Online</h1>
        <p className="page-subtitle">Unggah bukti pembayaran lunas dalam 30 menit. Jadwal baru dikunci setelah admin memverifikasi pembayaran.</p>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className={`booking-layout ${step === 3 ? 'booking-layout--confirm' : ''}`}>
      <section className="card booking-form-card">
        <ol className="booking-stepper" aria-label="Tahapan booking">
          {[
            { number: 1, title: 'Hewan & Keluhan' },
            { number: 2, title: 'Layanan & Jadwal' },
            { number: 3, title: 'Konfirmasi' },
          ].map(({ number, title }) => (
            <li
              key={number}
              className={[
                'booking-stepper__step',
                step === number ? 'booking-stepper__step--active' : '',
                step > number ? 'booking-stepper__step--complete' : '',
              ].filter(Boolean).join(' ')}
              aria-current={step === number ? 'step' : undefined}
            >
              <span className="booking-stepper__number" aria-hidden="true">
                {step > number ? <Check size={16} /> : number}
              </span>
              <span className="booking-stepper__label">{title}</span>
            </li>
          ))}
        </ol>

        {step === 1 && (
          <div>
            <h2 className="card-title">Pilih Hewan &amp; Keluhan</h2>
            {hewan.length === 0 && (
              <div className="alert alert-info" role="status">
                Belum ada profil hewan untuk booking. Tambahkan profil hewan terlebih dahulu di{' '}
                <Link to="/pelanggan/hewan">menu Hewan Saya</Link>.
              </div>
            )}
            <div className="booking-step-one-grid">
              <div className="booking-step-one-grid__column">
                <div className="form-field">
                  <label htmlFor="b-hewan">Hewan Peliharaan</label>
                  <select
                    id="b-hewan"
                    value={idHewan}
                    onChange={(e) => {
                      setIdHewan(e.target.value);
                      setFotoKondisi(null);
                      setFotoError('');
                      if (fotoKondisiInput.current) fotoKondisiInput.current.value = '';
                    }}
                  >
                    <option value="">-- Pilih Hewan --</option>
                    {hewan.map((h) => (
                      <option key={h.id_hewan} value={h.id_hewan}>
                        {h.nama_hewan} ({h.jenis_hewan}, {h.jenis_kelamin})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedHewan?.foto_hewan && (
                  <button
                    type="button"
                    className="lightbox-thumbnail-button"
                    aria-label={`Perbesar foto ${selectedHewan.nama_hewan}`}
                    onClick={() => setLightbox({
                      src: `/api/hewan/${selectedHewan.id_hewan}/foto`,
                      alt: `Foto ${selectedHewan.nama_hewan}`,
                      protectedImage: true,
                    })}
                  >
                    <ProtectedImage
                      className="pet-photo-preview"
                      src={`/api/hewan/${selectedHewan.id_hewan}/foto`}
                      alt={`Foto ${selectedHewan.nama_hewan}`}
                      width="112"
                      height="112"
                    />
                  </button>
                )}
              </div>
              <div className="booking-step-one-grid__column">
                <div className="form-field">
                  <label htmlFor="b-keluhan">Keluhan / Catatan Awal</label>
                  <textarea id="b-keluhan" rows={3} value={keluhan} onChange={(e) => setKeluhan(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="b-foto-kondisi">
                    Foto kondisi {selectedHewan?.jenis_hewan.toLowerCase() || 'hewan'} saat ini (opsional)
                  </label>
                  <ImageDropzone
                    id="b-foto-kondisi"
                    inputRef={fotoKondisiInput}
                    file={fotoKondisi}
                    onFileSelect={setFotoKondisi}
                    onError={setFotoError}
                    title={`Pilih atau seret foto kondisi ${selectedHewan?.jenis_hewan.toLowerCase() || 'hewan'}`}
                    hint="Tunjukkan bagian yang dikeluhkan. JPG, PNG, atau WEBP · maks. 5 MB"
                    removeLabel="Hapus foto pilihan"
                    showPreview={false}
                    compact
                  />
                  {fotoKondisiPreview && (
                    <button
                      type="button"
                      className="lightbox-thumbnail-button"
                      aria-label="Perbesar foto kondisi hewan"
                      onClick={() => setLightbox({
                        src: fotoKondisiPreview,
                        alt: `Pratinjau kondisi ${selectedHewan?.jenis_hewan.toLowerCase() || 'hewan'}`,
                        protectedImage: false,
                      })}
                    >
                      <img
                        className="pet-photo-preview"
                        src={fotoKondisiPreview}
                        alt={`Pratinjau kondisi ${selectedHewan?.jenis_hewan.toLowerCase() || 'hewan'}`}
                        width="112"
                        height="112"
                      />
                    </button>
                  )}
                  {fotoError && <div className="alert alert-danger" role="alert">{fotoError}</div>}
                </div>
              </div>
            </div>
            <button type="button" className="btn-primary" disabled={!idHewan} onClick={() => setStep(2)}>
              Lanjut ke Pilih Jadwal
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="booking-selection">
            <h2 className="card-title">Pilih Layanan &amp; Jadwal</h2>

            <section className="booking-selection__section" aria-labelledby="booking-service-title">
              <div className="booking-selection__section-heading">
                <span className="booking-selection__section-icon">
                  <PawPrint size={18} aria-hidden="true" />
                </span>
                <div>
                  <h3 id="booking-service-title">Pilih layanan</h3>
                  <p>Pilih kategori, lalu ketuk layanan yang kamu butuhkan.</p>
                </div>
              </div>
              {layananLoading ? (
                <p className="booking-selection__empty" role="status">Memuat daftar layanan...</p>
              ) : layananError ? (
                <div className="booking-selection__error" role="alert">
                  <span>{layananError}</span>
                  <button
                    type="button"
                    onClick={() => setLayananReload((count) => count + 1)}
                  >
                    Coba lagi
                  </button>
                </div>
              ) : layanan.length === 0 ? (
                <p className="booking-selection__empty">Belum ada layanan yang aktif untuk dipesan.</p>
              ) : (
                <>
                  <div className="booking-category-list" role="group" aria-label="Kategori layanan">
                    {kategoriLayanan.map((kategori) => (
                      <button
                        type="button"
                        key={kategori}
                        className={`booking-category ${kategoriAktif === kategori ? 'booking-category--active' : ''}`}
                        aria-pressed={kategoriAktif === kategori}
                        onClick={() => {
                          setKategoriAktif(kategori);
                          setIdLayanan('');
                        }}
                      >
                        {kategori}
                      </button>
                    ))}
                  </div>
                  <div className="booking-service-grid" role="group" aria-label="Pilihan layanan">
                    {layananTerlihat.map((item) => {
                      const selected = idLayanan === String(item.id_layanan);
                      return (
                        <button
                          type="button"
                          key={item.id_layanan}
                          className={`booking-service-card ${selected ? 'booking-service-card--selected' : ''}`}
                          aria-pressed={selected}
                          onClick={() => setIdLayanan(String(item.id_layanan))}
                        >
                          <span className="booking-service-card__category">{item.nama_kategori}</span>
                          <strong>{item.nama_layanan}</strong>
                          {item.deskripsi && <span className="booking-service-card__description">{item.deskripsi}</span>}
                          <span className="booking-service-card__footer">
                            <strong>Rp {Number(item.tarif).toLocaleString('id-ID')}</strong>
                            <span>{item.estimasi_durasi} menit</span>
                          </span>
                          <span className="booking-service-card__selection">
                            {selected ? <><Check size={14} aria-hidden="true" /> Dipilih</> : 'Pilih layanan'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            <div className="booking-schedule-grid">
            <section className="booking-selection__section" aria-labelledby="booking-date-title">
              <div className="booking-selection__section-heading">
                <span className="booking-selection__section-icon">
                  <CalendarDays size={18} aria-hidden="true" />
                </span>
                <div>
                  <h3 id="booking-date-title">Pilih tanggal</h3>
                  <p>Pilih hari kunjungan untuk melihat jam yang masih tersedia.</p>
                </div>
              </div>

              <div
                className="booking-calendar"
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setCalendarOpen(false);
                }}
              >
                <button
                  type="button"
                  className="booking-calendar__trigger"
                  aria-haspopup="dialog"
                  aria-expanded={calendarOpen}
                  aria-controls={calendarOpen ? 'booking-calendar-popover' : undefined}
                  onClick={() => {
                    if (!calendarOpen) {
                      const selected = new Date(`${tanggal}T00:00:00`);
                      setCalendarMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
                    }
                    setCalendarOpen((open) => !open);
                  }}
                >
                  <CalendarDays size={19} aria-hidden="true" />
                  <span>{formatTanggalIndonesia(tanggal)}</span>
                  <ChevronRight className={calendarOpen ? 'booking-calendar__chevron booking-calendar__chevron--open' : 'booking-calendar__chevron'} size={18} aria-hidden="true" />
                </button>

                {calendarOpen && (
                  <div
                    className="booking-calendar__popover"
                    id="booking-calendar-popover"
                    role="dialog"
                    aria-labelledby="booking-calendar-month"
                  >
                    <div className="booking-calendar__header">
                      <button
                        type="button"
                        className="booking-calendar__month-button"
                        aria-label="Bulan sebelumnya"
                        disabled={
                          calendarMonth.getTime() <=
                          new Date(new Date(`${today}T00:00:00`).getFullYear(), new Date(`${today}T00:00:00`).getMonth(), 1).getTime()
                        }
                        onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                      >
                        <ChevronLeft size={19} aria-hidden="true" />
                      </button>
                      <h4 id="booking-calendar-month">
                        {calendarMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
                      </h4>
                      <button
                        type="button"
                        className="booking-calendar__month-button"
                        aria-label="Bulan berikutnya"
                        onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                      >
                        <ChevronRight size={19} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="booking-calendar__grid" role="group" aria-label="Pilih tanggal kunjungan">
                      {HARI_KALENDER.map((day) => (
                        <span className="booking-calendar__weekday" key={day}>{day}</span>
                      ))}
                      {calendarDays.map(({ date, value }) => {
                        const inMonth = date.getMonth() === calendarMonth.getMonth();
                        const isSelected = value === tanggal;
                        const disabled = value < today || !inMonth;
                        return (
                          <button
                            type="button"
                            key={value}
                            className={[
                              'booking-calendar__day',
                              !inMonth ? 'booking-calendar__day--outside' : '',
                              isSelected ? 'booking-calendar__day--selected' : '',
                              value === today ? 'booking-calendar__day--today' : '',
                            ].filter(Boolean).join(' ')}
                            aria-label={formatTanggalIndonesia(value)}
                            aria-pressed={isSelected}
                            disabled={disabled}
                            onClick={() => {
                              setTanggal(value);
                              setIdSlot('');
                              setJamReservasi('');
                              setJamError('');
                              setCalendarOpen(false);
                            }}
                          >
                            {date.getDate()}
                          </button>
                        );
                      })}
                    </div>
                    <div className="booking-calendar__legend">
                      <span><i className="booking-calendar__legend-mark booking-calendar__legend-mark--selected" />Tanggal dipilih</span>
                      <button type="button" onClick={() => setCalendarOpen(false)}>Tutup kalender</button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="booking-selection__section" aria-labelledby="booking-slot-title">
              <div className="booking-selection__section-heading">
                <span className="booking-selection__section-icon">
                  <Clock3 size={18} aria-hidden="true" />
                </span>
                <div>
                  <h3 id="booking-slot-title">Pilih jam kunjungan</h3>
                  <p>{formatTanggalIndonesia(tanggal)} · Satu kotak mewakili satu jam.</p>
                </div>
              </div>

              {slotsLoading ? (
                <p className="booking-selection__empty" role="status">Memeriksa slot pada tanggal ini...</p>
              ) : slotsError ? (
                <div className="booking-selection__error" role="alert">
                  <span>{slotsError}</span>
                  <button type="button" onClick={() => setSlotsReload((count) => count + 1)}>Coba lagi</button>
                </div>
              ) : slots.length === 0 ? (
                <p className="booking-selection__empty">Tidak ada jadwal pada tanggal ini. Pilih tanggal lain di kalender.</p>
              ) : (
                <>
                  {(isTanggalLewat || semuaSlotLewat) && (
                    <p className="booking-selection__past-note" role="status">
                      {isTanggalLewat
                        ? 'Tanggal yang dipilih sudah lewat sehingga jadwal tidak dapat dipilih.'
                        : 'Semua jam kunjungan pada tanggal ini sudah lewat. Pilih besok atau tanggal berikutnya.'}
                    </p>
                  )}
                  <div className="booking-slot-grid" role="group" aria-label={`Pilihan jam ${formatTanggalIndonesia(tanggal)}`}>
                    {slots.map((slot) => {
                      const full = slot.sisa_kuota <= 0;
                      const past = isSlotLewat(tanggal, slot.jam_mulai);
                      const disabled = full || past;
                      const selected =
                        !disabled &&
                        idSlot === String(slot.id_slot) &&
                        jamReservasi.slice(0, 2) === slot.jam_mulai.slice(0, 2);
                      const waktuSlot = `${slot.jam_mulai.slice(0, 5)} sampai ${slot.jam_selesai.slice(0, 5)}`;
                      const availabilityLabel = past
                        ? 'Sudah lewat'
                        : full
                          ? 'Sudah dipesan'
                          : selected
                            ? 'Dipilih'
                            : 'Tersedia';
                      return (
                        <button
                          type="button"
                          key={`${slot.id_slot}-${slot.jam_mulai}`}
                          className={[
                            'booking-slot-card',
                            selected ? 'booking-slot-card--selected' : '',
                            past ? 'booking-slot-card--past' : '',
                          ].filter(Boolean).join(' ')}
                          disabled={disabled}
                          aria-pressed={selected}
                          aria-label={`${waktuSlot}, ${availabilityLabel.toLowerCase()}`}
                          onClick={() => pilihJam(slot.jam_mulai.slice(0, 5))}
                        >
                          <span className="booking-slot-card__time">
                            {slot.jam_mulai.slice(0, 5)}
                          </span>
                          <span className="booking-slot-card__range">
                            hingga {slot.jam_selesai.slice(0, 5)}
                          </span>
                          <span className={`booking-slot-card__availability ${disabled ? 'booking-slot-card__availability--full' : ''} ${past ? 'booking-slot-card__availability--past' : ''}`}>
                            {availabilityLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              <div className="form-field booking-manual-time">
                <label htmlFor="booking-manual-time">Atau masukkan jam sendiri</label>
                <input
                  id="booking-manual-time"
                  type="time"
                  value={jamReservasi}
                  disabled={slotsLoading || Boolean(slotsError) || slots.length === 0 || isTanggalLewat || semuaSlotLewat}
                  onChange={(event) => pilihJam(event.target.value)}
                  aria-describedby="booking-manual-time-help"
                />
                <span id="booking-manual-time-help" className="form-help">
                  Contoh 10:35 akan masuk kotak 10:00 sampai 11:00. Jam yang sudah dipesan tidak bisa dipilih.
                </span>
              </div>
              {jamError && <p className="booking-selection__error" role="alert">{jamError}</p>}
            </section>
            </div>

            <div className="booking-selection__actions">
              <button type="button" className="btn-secondary" onClick={() => setStep(1)}>
                Kembali
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!idLayanan || !idSlot || !jamReservasi || slotsLoading}
                onClick={() => setStep(3)}
              >
                Lanjut ke Ringkasan
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="booking-confirm">
            <h2 className="card-title">Konfirmasi Ringkasan Lunas 100%</h2>
            <div className="alert alert-info" role="status">
              Slot masih bisa dipilih pelanggan lain. Jadwal baru dikunci setelah admin memverifikasi pembayaran.
            </div>
            <div className="booking-confirm-grid">
              <div className="booking-confirm-card">
                <h3 className="booking-confirm-card__title">Detail Kunjungan</h3>
                <dl className="booking-confirm-list">
                  <div>
                    <dt>Hewan Peliharaan</dt>
                    <dd>
                      <strong>{selectedHewan?.nama_hewan}</strong>
                      <span>
                        {selectedHewan?.jenis_hewan}
                        {selectedHewan?.ras ? ` · ${selectedHewan.ras}` : ''}
                        {selectedHewan?.jenis_kelamin ? ` · ${selectedHewan.jenis_kelamin}` : ''}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Layanan</dt>
                    <dd>
                      <strong>{selectedLayanan?.nama_layanan}</strong>
                      <span>
                        {selectedLayanan?.nama_kategori}
                        {selectedLayanan?.estimasi_durasi ? ` · Estimasi ${selectedLayanan.estimasi_durasi} menit` : ''}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Jadwal Kunjungan</dt>
                    <dd>
                      <strong>{formatTanggalIndonesia(tanggal, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                      <span>
                        Pukul {jamReservasi} WIB (kotak {selectedSlot?.jam_mulai.slice(0, 5)} – {selectedSlot?.jam_selesai.slice(0, 5)})
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Keluhan / Catatan Awal</dt>
                    <dd>
                      <span>{keluhan.trim() || 'Tidak ada catatan tambahan.'}</span>
                    </dd>
                  </div>
                </dl>
                {fotoKondisiPreview && (
                  <div className="booking-confirm-photo">
                    <span className="booking-confirm-photo__label">Foto Kondisi Hewan</span>
                    <img src={fotoKondisiPreview} alt="Pratinjau foto kondisi hewan" />
                  </div>
                )}
              </div>

              <div className="booking-confirm-pay">
                <h3 className="booking-confirm-card__title">Ringkasan Pembayaran</h3>
                <div className="booking-confirm-pay__row">
                  <span>Tarif {selectedLayanan?.nama_layanan}</span>
                  <strong>Rp {Number(selectedLayanan?.tarif || 0).toLocaleString('id-ID')}</strong>
                </div>
                <div className="booking-confirm-pay__total">
                  <span>Total Wajib Transfer (100%)</span>
                  <strong>Rp {Number(selectedLayanan?.tarif || 0).toLocaleString('id-ID')}</strong>
                </div>
                <p className="booking-confirm-pay__note">
                  Setelah konfirmasi, kamu memiliki waktu <strong>30 menit</strong> untuk mengunggah bukti pembayaran lunas.
                </p>
                <div className="booking-confirm-pay__actions">
                  <button type="button" className="btn-primary" disabled={submitting} onClick={submitBooking}>
                    {submitting ? 'Memproses...' : 'Konfirmasi & Lanjut Bayar'}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setStep(2)}>
                    Kembali Ubah Jadwal
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
      {step !== 3 && (
        <aside className="card booking-summary" aria-labelledby="booking-summary-title">
          <h2 id="booking-summary-title">Ringkasan pilihan</h2>
          <dl className="booking-summary__list">
            <div>
              <dt>Hewan</dt>
              <dd>{selectedHewan ? `${selectedHewan.nama_hewan} (${selectedHewan.jenis_hewan})` : 'Belum dipilih'}</dd>
            </div>
            <div>
              <dt>Layanan</dt>
              <dd>{selectedLayanan?.nama_layanan || 'Belum dipilih'}</dd>
            </div>
            <div>
              <dt>Tanggal</dt>
              <dd>{formatTanggalIndonesia(tanggal, { day: 'numeric', month: 'long', year: 'numeric' })}</dd>
            </div>
            <div>
              <dt>Jam</dt>
              <dd>{jamReservasi || 'Belum dipilih'}</dd>
            </div>
            <div className="booking-summary__total">
              <dt>Estimasi Total</dt>
              <dd>
                {selectedLayanan
                  ? `Rp ${Number(selectedLayanan.tarif).toLocaleString('id-ID')}`
                  : 'Belum dipilih'}
              </dd>
            </div>
          </dl>
        </aside>
      )}
      </div>
      <ImageLightbox
        open={Boolean(lightbox)}
        src={lightbox?.src || null}
        alt={lightbox?.alt || 'Foto hewan'}
        caption={lightbox?.alt}
        protectedImage={lightbox?.protectedImage}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}

export function PelangganStatusBookingPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [searchParams] = useSearchParams();
  const targetKode = searchParams.get('kode') || '';
  const [reservasi, setReservasi] = useState<ReservasiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'selesai' | 'batal'>('semua');
  const [scheduleTarget, setScheduleTarget] = useState<ReservasiItem | null>(null);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleSlots, setScheduleSlots] = useState<SlotItem[]>([]);
  const [selectedScheduleSlot, setSelectedScheduleSlot] = useState<SlotItem | null>(null);
  const [scheduleSlotsLoading, setScheduleSlotsLoading] = useState(false);
  const [scheduleSlotsError, setScheduleSlotsError] = useState('');
  const [scheduleSlotsReload, setScheduleSlotsReload] = useState(0);
  const [scheduleSubmitError, setScheduleSubmitError] = useState('');
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<ReservasiItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const openCancelDialog = (item: ReservasiItem) => {
    setCancelTarget(item);
    setCancelReason('');
    setCancelError('');
  };

  const submitCancelBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cancelTarget) return;
    setCancelSubmitting(true);
    setCancelError('');
    try {
      const res = await fetch(`/api/reservasi/${cancelTarget.id_reservasi}/batal`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ alasan: cancelReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal membatalkan booking.');
      notify('success', data.message || 'Booking berhasil dibatalkan.');
      setCancelTarget(null);
      setCancelReason('');
      setRefreshCount((count) => count + 1);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Gagal membatalkan booking.');
    } finally {
      setCancelSubmitting(false);
    }
  };

  useEffect(() => {
    if (!scheduleTarget || !scheduleDate) return;
    let active = true;
    setScheduleSlotsLoading(true);
    setScheduleSlotsError('');
    setScheduleSubmitError('');
    setScheduleSlots([]);
    setSelectedScheduleSlot(null);
    fetch(`/api/jadwal-slot?tanggal=${scheduleDate}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Jadwal belum berhasil dimuat.');
        if (active) setScheduleSlots(data.slots || []);
      })
      .catch((loadError) => {
        if (active) {
          setScheduleSlotsError(loadError instanceof Error ? loadError.message : 'Jadwal belum berhasil dimuat.');
        }
      })
      .finally(() => {
        if (active) setScheduleSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scheduleTarget?.id_reservasi, scheduleDate, scheduleSlotsReload]);

  const openScheduleEditor = (item: ReservasiItem) => {
    const today = tanggalLokalHariIni();
    const currentDate = String(item.tanggal_reservasi).slice(0, 10);
    setScheduleTarget(item);
    setScheduleDate(currentDate < today ? today : currentDate);
    setSelectedScheduleSlot(null);
    setScheduleSubmitError('');
  };

  const submitScheduleChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!scheduleTarget || !selectedScheduleSlot) return;
    setScheduleSubmitting(true);
    setScheduleSubmitError('');
    try {
      const res = await fetch(`/api/reservasi/${scheduleTarget.id_reservasi}/perubahan-jadwal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          id_slot: selectedScheduleSlot.id_slot,
          tanggal_reservasi: scheduleDate,
          jam_reservasi: selectedScheduleSlot.jam_mulai.slice(0, 5),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Permintaan perubahan jadwal belum berhasil dikirim.');
      notify('success', data.message || 'Permintaan perubahan jadwal sudah dikirim ke admin.');
      setScheduleTarget(null);
      setRefreshCount((count) => count + 1);
    } catch (submitError) {
      setScheduleSubmitError(
        submitError instanceof Error ? submitError.message : 'Permintaan perubahan jadwal belum berhasil dikirim.'
      );
    } finally {
      setScheduleSubmitting(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadStatus = async (initial = false) => {
      if (initial) setLoading(true);
      try {
        const res = await fetch('/api/reservasi', { headers: authHeaders() });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Status booking belum berhasil dimuat.');
        if (active) {
          setReservasi(data.data || []);
          setError('');
          setLastUpdated(new Date());
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Status booking belum berhasil dimuat.');
      } finally {
        if (active && initial) setLoading(false);
      }
    };

    void loadStatus(true);
    const socket = getSocket();
    setRealtimeConnected(socket.connected);
    const reloadStatus = () => void loadStatus();
    const handleSocketConnect = () => {
      setRealtimeConnected(true);
      void loadStatus();
    };
    const handleSocketDisconnect = () => setRealtimeConnected(false);
    socket.on('antrean:updated', reloadStatus);
    socket.on('booking:updated', reloadStatus);
    socket.on('connect', handleSocketConnect);
    socket.on('disconnect', handleSocketDisconnect);
    socket.on('connect_error', handleSocketDisconnect);
    const intervalId = window.setInterval(() => void loadStatus(), 15000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void loadStatus();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      socket.off('antrean:updated', reloadStatus);
      socket.off('booking:updated', reloadStatus);
      socket.off('connect', handleSocketConnect);
      socket.off('disconnect', handleSocketDisconnect);
      socket.off('connect_error', handleSocketDisconnect);
    };
  }, [refreshCount, authHeaders]);

  return (
    <div className="booking-status-page">
      <div className="page-header">
        <h1 className="page-title">Status Booking</h1>
        <p className="page-subtitle">Pantau pembayaran, antrean, dan pelayanan hewanmu dalam satu alur.</p>
        <p className="booking-status-page__sync">
          <span
            className={`booking-status-page__sync-indicator ${realtimeConnected ? 'is-live' : ''}`}
            aria-hidden="true"
          />
          {realtimeConnected ? 'Pembaruan langsung aktif' : 'Pengecekan otomatis setiap 15 detik'}
          {lastUpdated && ` · terakhir diperbarui pukul ${lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`}
        </p>
      </div>

      {loading && (
        <div className="alert alert-info" role="status">
          <Clock3 size={17} aria-hidden="true" />
          Memuat status booking...
        </div>
      )}
      {error && (
        <div className="alert alert-danger" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-secondary" onClick={() => setRefreshCount((count) => count + 1)}>
            Muat ulang
          </button>
        </div>
      )}
      {!loading && !error && reservasi.length === 0 && (
        <section className="booking-status-empty card">
          <CalendarCheck size={30} aria-hidden="true" />
          <h2>Belum ada booking</h2>
          <p>Booking yang kamu buat akan muncul di sini beserta tahap pelayanannya.</p>
          <Link to="/pelanggan/reservasi" className="btn-primary">
            Buat Booking
          </Link>
        </section>
      )}

      {(() => {
        const countSelesai = reservasi.filter((r) => getBookingProgress(r).every((s) => s.state === 'complete')).length;
        const countBatal = reservasi.filter((r) => isBookingCancelled(r)).length;
        const countAktif = reservasi.length - countSelesai - countBatal;
        const filteredReservasi = reservasi.filter((r) => {
          const isBatal = isBookingCancelled(r);
          const isSelesai = getBookingProgress(r).every((s) => s.state === 'complete');
          if (statusFilter === 'aktif') return !isBatal && !isSelesai;
          if (statusFilter === 'selesai') return isSelesai;
          if (statusFilter === 'batal') return isBatal;
          return true;
        });

        return (
          <>
            {!loading && reservasi.length > 0 && (
              <div className="cstatus-filters" role="tablist" aria-label="Filter status booking">
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'semua'}
                  className={`cdash-tab ${statusFilter === 'semua' ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter('semua')}
                >
                  Semua ({reservasi.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'aktif'}
                  className={`cdash-tab ${statusFilter === 'aktif' ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter('aktif')}
                >
                  Aktif ({countAktif})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'selesai'}
                  className={`cdash-tab ${statusFilter === 'selesai' ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter('selesai')}
                >
                  Selesai ({countSelesai})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'batal'}
                  className={`cdash-tab ${statusFilter === 'batal' ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter('batal')}
                >
                  Dibatalkan ({countBatal})
                </button>
              </div>
            )}

            {!loading && reservasi.length > 0 && filteredReservasi.length === 0 && (
              <div className="cdash-empty">
                <CalendarCheck size={26} aria-hidden="true" />
                <p>Tidak ada booking pada filter ini.</p>
                <button type="button" className="btn-secondary" onClick={() => setStatusFilter('semua')}>
                  Tampilkan Semua
                </button>
              </div>
            )}

            <div className="booking-status-list">
              {filteredReservasi.map((item) => {
          const progress = getBookingProgress(item);
          const completed = progress.every((stage) => stage.state === 'complete');
          const bookingExpired = isBookingCancelled(item);
          const currentStage = bookingExpired
            ? progress[progress.length - 1]
            : progress.find((stage) => stage.state === 'current' || stage.state === 'attention');
          const compact = completed || bookingExpired;
          const waktuReservasi = item.jam_reservasi || item.jam_mulai;
          const timeline = (
            <ol
              className="booking-timeline"
              aria-label={`Tahapan booking ${item.kode_booking}`}
              tabIndex={0}
            >
              {progress.map((stage, index) => (
                <li
                  className={`booking-timeline__step booking-timeline__step--${stage.state}`}
                  key={stage.label}
                  aria-current={stage.state === 'current' || stage.state === 'attention' ? 'step' : undefined}
                >
                  <span className="booking-timeline__marker">
                    <BookingProgressIcon state={stage.state} />
                  </span>
                  <div className="booking-timeline__content">
                    <h3>{stage.label}</h3>
                    <p>{stage.description}</p>
                    {stage.detail && <span className="booking-timeline__detail">{stage.detail}</span>}
                    {stage.label === 'Pembayaran' && (item.status_pembayaran === 'Menunggu Pembayaran' || item.status_pembayaran === 'Ditolak') && (
                      <Link className="booking-timeline__action" to={`/pelanggan/reservasi/${item.id_reservasi}/bayar`}>
                        {item.status_pembayaran === 'Ditolak' ? 'Unggah ulang bukti bayar' : 'Bayar booking'}
                      </Link>
                    )}
                    {stage.label === 'Antrean klinik' && item.nomor_antrean && (
                      <Link className="booking-timeline__action" to="/pelanggan/antrean">
                        Pantau antrean live
                      </Link>
                    )}
                  </div>
                  {index < progress.length - 1 && <span className="booking-timeline__connector" aria-hidden="true" />}
                </li>
              ))}
            </ol>
          );

          const bookingCard = (
            <article
              className={`booking-status-card card ${completed ? 'booking-status-card--complete' : ''}`}
              key={item.id_reservasi}
            >
              <header className="booking-status-card__header">
                <div>
                  <p className="booking-status-card__eyebrow">Kode booking</p>
                  <h2>{item.kode_booking}</h2>
                  <p className="booking-status-card__pet">
                    <PawPrint size={15} aria-hidden="true" />
                    {item.nama_hewan} · {item.nama_layanan}
                  </p>
                </div>
                <span className={`booking-status-card__summary booking-status-card__summary--${currentStage?.state || 'complete'}`}>
                  {currentStage?.label || 'Selesai'}
                </span>
              </header>

              {completed && (
                <p className="booking-status-card__date">
                  <CalendarDays size={14} aria-hidden="true" />
                  {formatTanggalIndonesia(String(item.tanggal_reservasi).slice(0, 10), {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {waktuReservasi ? ` · ${waktuReservasi.slice(0, 5)}` : ''}
                </p>
              )}

              {item.status_pembayaran === 'Lunas' && item.status_antrean !== 'Selesai' && (
                <section className="booking-status-card__schedule" aria-label={`Jadwal booking ${item.kode_booking}`}>
                  <BookingCountdown
                    tanggal={String(item.tanggal_reservasi).slice(0, 10)}
                    jam={waktuReservasi || '00:00'}
                  />
                  {item.status_perubahan_jadwal && (
                    <div className={`booking-change-summary booking-change-summary--${item.status_perubahan_jadwal === 'Ditolak' ? 'rejected' : item.status_perubahan_jadwal === 'Disetujui' ? 'approved' : 'pending'}`}>
                      <strong>
                        {item.status_perubahan_jadwal === 'Menunggu Verifikasi'
                          ? 'Perubahan jadwal menunggu verifikasi admin'
                          : item.status_perubahan_jadwal === 'Disetujui'
                            ? 'Perubahan jadwal disetujui'
                            : 'Perubahan jadwal belum disetujui'}
                      </strong>
                      <span>
                        {formatTanggalIndonesia(String(item.tanggal_jadwal_awal).slice(0, 10))}, pukul {String(item.jam_jadwal_awal || '').slice(0, 5)} WIB
                        {' '}menjadi{' '}
                        {formatTanggalIndonesia(String(item.tanggal_jadwal_baru).slice(0, 10))}, pukul {String(item.jam_jadwal_baru || '').slice(0, 5)} WIB
                      </span>
                      {item.status_perubahan_jadwal === 'Menunggu Verifikasi' && (
                        <span>Jadwal saat ini tetap berlaku sampai admin menyetujui permintaan.</span>
                      )}
                      {item.status_perubahan_jadwal === 'Ditolak' && item.alasan_penolakan_jadwal && (
                        <span>Alasan: {item.alasan_penolakan_jadwal}</span>
                      )}
                    </div>
                  )}
                  {item.status_antrean === 'Menunggu' &&
                    item.status_perubahan_jadwal !== 'Menunggu Verifikasi' &&
                    jadwalMasihAkanDatang(String(item.tanggal_reservasi), waktuReservasi || '00:00') && (
                    <button
                      type="button"
                      className="btn-secondary booking-status-card__reschedule"
                      onClick={() => openScheduleEditor(item)}
                    >
                      <CalendarDays size={16} aria-hidden="true" />
                      Ajukan ubah jadwal
                    </button>
                  )}
                </section>
              )}

              {timeline}

              {['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Ditolak'].includes(item.status_pembayaran) && (
                <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                    onClick={() => openCancelDialog(item)}
                  >
                    Batalkan booking
                  </button>
                </div>
              )}
            </article>
          );

          if (compact) {
            const tanggalRingkas = formatTanggalIndonesia(String(item.tanggal_reservasi).slice(0, 10), {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            return (
              <details
                className="booking-status-compact cstatus-compact"
                key={item.id_reservasi}
                open={Boolean(targetKode && item.kode_booking === targetKode)}
              >
                <summary className="booking-status-compact__summary cstatus-compact__summary">
                  <span className="booking-status-compact__booking cstatus-compact__booking">
                    <span className="cstatus-compact__top">
                      <strong>{item.kode_booking}</strong>
                      {item.nomor_antrean && (
                        <span className="cdash-queue-chip">{item.nomor_antrean}</span>
                      )}
                    </span>
                    <span className="cstatus-compact__service">
                      {item.nama_hewan} · {item.nama_layanan}
                    </span>
                    <span className="cstatus-compact__meta">
                      {tanggalRingkas}
                      {waktuReservasi ? ` · ${waktuReservasi.slice(0, 5)} WIB` : ''}
                      {Number(item.total_biaya) > 0 ? ` · ${formatRupiah(item.total_biaya)}` : ''}
                    </span>
                  </span>
                  <span className={`cdash-badge ${bookingExpired ? 'cdash-badge--muted' : 'cdash-badge--done'}`}>
                    {bookingExpired ? 'Booking dibatalkan' : 'Kunjungan selesai'}
                  </span>
                  <ChevronRight size={18} className="cstatus-compact__chevron" aria-hidden="true" />
                </summary>
                <div className="booking-status-compact__content">{bookingCard}</div>
              </details>
            );
          }

          return bookingCard;
        })}
      </div>
          </>
        );
      })()}
      <Modal
        open={Boolean(cancelTarget)}
        title="Batalkan booking"
        description={cancelTarget ? `Apakah kamu yakin ingin membatalkan booking ${cancelTarget.kode_booking}? Notifikasi pembatalan akan dikirim ke WhatsApp kamu dan admin klinik.` : undefined}
        size="sm"
        closeDisabled={cancelSubmitting}
        onClose={() => {
          setCancelTarget(null);
          setCancelError('');
        }}
        footer={
          <div className="modal-actions">
            <button
              type="button"
              className="modal-button modal-button--secondary"
              disabled={cancelSubmitting}
              onClick={() => {
                setCancelTarget(null);
                setCancelError('');
              }}
            >
              Kembali
            </button>
            <button
              type="submit"
              form="customer-cancel-booking-form"
              className="modal-button modal-button--primary"
              style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
              disabled={cancelSubmitting}
            >
              {cancelSubmitting ? 'Membatalkan...' : 'Ya, batalkan booking'}
            </button>
          </div>
        }
      >
        <form id="customer-cancel-booking-form" className="schedule-change-form" onSubmit={(event) => void submitCancelBooking(event)}>
          {cancelTarget?.status_pembayaran === 'Menunggu Verifikasi' && (
            <div className="alert alert-info" role="status">
              Bukti transfer kamu sedang menunggu verifikasi. Dengan membatalkan, admin akan diberi tahu agar tidak memproses bukti tersebut.
            </div>
          )}
          <div className="form-field">
            <label htmlFor="customer-cancel-reason">Alasan pembatalan (opsional)</label>
            <textarea
              id="customer-cancel-reason"
              rows={3}
              maxLength={255}
              placeholder="Contoh: Ada jadwal mendadak, ingin menjadwalkan ulang..."
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
            />
          </div>
          {cancelError && <div className="alert alert-danger" role="alert">{cancelError}</div>}
        </form>
      </Modal>
      <Modal
        open={Boolean(scheduleTarget)}
        title="Ajukan perubahan jadwal"
        description={scheduleTarget ? `Pilih waktu baru untuk booking ${scheduleTarget.kode_booking}. Jadwal lama tetap berlaku sampai admin memeriksa permintaan.` : undefined}
        size="md"
        closeDisabled={scheduleSubmitting}
        onClose={() => {
          setScheduleTarget(null);
          setScheduleSubmitError('');
        }}
        footer={
          <div className="modal-actions">
            <button
              type="submit"
              form="customer-schedule-change-form"
              className="modal-button modal-button--primary"
              disabled={!selectedScheduleSlot || scheduleSlotsLoading || scheduleSubmitting}
            >
              {scheduleSubmitting ? 'Mengirim...' : 'Kirim permintaan'}
            </button>
          </div>
        }
      >
        <form id="customer-schedule-change-form" className="schedule-change-form" onSubmit={(event) => void submitScheduleChange(event)}>
          <div className="form-field">
            <label htmlFor="customer-schedule-date">Tanggal kunjungan baru</label>
            <input
              id="customer-schedule-date"
              type="date"
              min={tanggalLokalHariIni()}
              value={scheduleDate}
              onChange={(event) => setScheduleDate(event.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <span className="schedule-change-form__label">Pilih jam yang tersedia</span>
            {scheduleSlotsLoading ? (
              <p className="booking-selection__empty" role="status">Memeriksa slot pada tanggal ini...</p>
            ) : scheduleSlotsError ? (
              <div className="booking-selection__error" role="alert">
                <span>{scheduleSlotsError}</span>
                <button type="button" onClick={() => setScheduleSlotsReload((count) => count + 1)}>Coba lagi</button>
              </div>
            ) : scheduleSlots.length === 0 ? (
              <p className="booking-selection__empty">Tidak ada jam tersedia pada tanggal ini. Pilih tanggal lain.</p>
            ) : (
              <div className="booking-slot-grid" role="group" aria-label="Jam kunjungan yang tersedia">
                {scheduleSlots.map((slot) => {
                  const full = slot.sisa_kuota <= 0;
                  const selected =
                    selectedScheduleSlot?.id_slot === slot.id_slot &&
                    selectedScheduleSlot.jam_mulai === slot.jam_mulai;
                  return (
                    <button
                      type="button"
                      key={`${slot.id_slot}-${slot.jam_mulai}`}
                      className={`booking-slot-card ${selected ? 'booking-slot-card--selected' : ''}`}
                      disabled={full}
                      aria-pressed={selected}
                      aria-label={`Pukul ${slot.jam_mulai.slice(0, 5)}, ${full ? 'sudah dipesan' : selected ? 'dipilih' : 'tersedia'}`}
                      onClick={() => setSelectedScheduleSlot(slot)}
                    >
                      <span className="booking-slot-card__time">{slot.jam_mulai.slice(0, 5)}</span>
                      <span className="booking-slot-card__range">hingga {slot.jam_selesai.slice(0, 5)}</span>
                      <span className={`booking-slot-card__availability ${full ? 'booking-slot-card__availability--full' : ''}`}>
                        {full ? 'Sudah dipesan' : selected ? 'Dipilih' : 'Tersedia'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <p className="schedule-change-form__note">
            Slot tujuan belum dikunci. Jadwal booking akan berubah setelah admin menyetujui permintaan.
          </p>
          {scheduleSubmitError && <div className="alert alert-danger" role="alert">{scheduleSubmitError}</div>}
        </form>
      </Modal>
    </div>
  );
}

// WF-08: Pembayaran & Unggah Bukti Bayar (/pelanggan/reservasi/:id/bayar)
export function PelangganBayarPage() {
  const { id } = useParams();
  const { authHeaders } = useAuth();
  const navigate = useNavigate();
  const now = useCountdownClock();
  const [reservasi, setReservasi] = useState<ReservasiItem | null>(null);
  const [metodePembayaran, setMetodePembayaran] = useState<'transfer' | 'qris' | 'ewallet'>('transfer');
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [paymentSettingsLoading, setPaymentSettingsLoading] = useState(true);
  const [paymentSettingsError, setPaymentSettingsError] = useState('');
  const [bankPengirim, setBankPengirim] = useState('BCA');
  const [bankLainnya, setBankLainnya] = useState('');
  const [ewalletPengirim, setEwalletPengirim] = useState('');
  const [nominal, setNominal] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [qrisUnavailable, setQrisUnavailable] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payment-settings')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Gagal memuat informasi pembayaran.');
        return data.data as PaymentSettings;
      })
      .then((settings) => {
        if (active) setPaymentSettings(settings);
      })
      .catch((loadError) => {
        if (active) {
          setPaymentSettingsError(
            loadError instanceof Error ? loadError.message : 'Gagal memuat informasi pembayaran.'
          );
        }
      })
      .finally(() => {
        if (active) setPaymentSettingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const paymentInfo = paymentSettings ?? DEFAULT_PAYMENT_SETTINGS;
  const effectiveBankQuery = bankPengirim === 'Lainnya' ? bankLainnya : bankPengirim;
  const matchedBankResult = findMatchingBank(paymentInfo, effectiveBankQuery);
  const matchedEwalletResult = findMatchingEwallet(paymentInfo, ewalletPengirim);
  const activeBank = matchedBankResult.account;
  const activeEwallet = matchedEwalletResult.account;
  const ewalletOptions = Array.from(
    new Set([
      ...getEwalletList(paymentInfo).map((item) => item.nama_ewallet).filter(Boolean),
      ...EWALLET_PRESETS,
    ])
  );
  const qrisImageSrc =
    paymentInfo.qris_image_url || (DEMO_PEMBAYARAN ? '/qris-demo.svg' : '/qris-klinik.png');

  useEffect(() => {
    if (!paymentSettings) return;
    let active = true;
    const probe = new Image();
    probe.onload = () => {
      if (active) setQrisUnavailable(false);
    };
    probe.onerror = () => {
      if (active) {
        setQrisUnavailable(true);
        setMetodePembayaran('transfer');
      }
    };
    probe.src = qrisImageSrc;
    return () => {
      active = false;
    };
  }, [paymentSettings, qrisImageSrc]);

  useEffect(() => {
    let active = true;

    const loadReservasi = (initial = false) => {
      if (initial) {
        setLoading(true);
        setLoadError('');
        setReservasi(null);
        setNominal('');
      }

      fetch('/api/reservasi', { headers: authHeaders() })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Gagal memuat reservasi.');
          return data;
        })
        .then((data) => {
          const found = (data.data || []).find((item: ReservasiItem) => item.id_reservasi === Number(id));
          if (!active) return;
          if (!found) {
            setReservasi(null);
            setLoadError('Reservasi tidak ditemukan. Periksa kembali status booking Anda.');
            return;
          }
          setReservasi(found);
          setNominal(String(Math.round(Number(found.total_biaya))));
          if (initial && found.bank_pengirim) {
            if (found.bank_pengirim === 'QRIS') {
              setMetodePembayaran('qris');
            } else if (found.bank_pengirim.startsWith('E-Wallet - ')) {
              setMetodePembayaran('ewallet');
            } else if (found.bank_pengirim.startsWith('Transfer Bank - ')) {
              const bankSebelumnya = found.bank_pengirim.replace('Transfer Bank - ', '').trim();
              setMetodePembayaran('transfer');
              if (PILIHAN_BANK_PENGIRIM.includes(bankSebelumnya)) {
                setBankPengirim(bankSebelumnya);
              } else if (bankSebelumnya) {
                setBankPengirim('Lainnya');
                setBankLainnya(bankSebelumnya);
              }
            }
          }
        })
        .catch((loadError) => {
          if (active && initial) {
            setLoadError(loadError instanceof Error ? loadError.message : 'Gagal memuat reservasi.');
          }
        })
        .finally(() => {
          if (active && initial) setLoading(false);
        });
    };

    loadReservasi(true);
    const socket = getSocket();
    const handleBookingUpdated = () => loadReservasi(false);
    socket.on('booking:updated', handleBookingUpdated);
    const intervalId = window.setInterval(() => loadReservasi(false), 15000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      socket.off('booking:updated', handleBookingUpdated);
    };
  }, [id]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0] || null;
    setError('');
    if (selectedFile && !FOTO_TYPES.includes(selectedFile.type)) {
      setFile(null);
      event.target.value = '';
      setError('Pilih gambar berformat JPG, PNG, atau WEBP.');
      return;
    }
    if (selectedFile && selectedFile.size > MAX_FOTO_SIZE) {
      setFile(null);
      event.target.value = '';
      setError('Ukuran gambar maksimal 5 MB.');
      return;
    }
    setFile(selectedFile);
  };

  const hapusPilihanFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const salinNomorRekening = async () => {
    try {
      const nomorTujuan =
        metodePembayaran === 'ewallet' ? activeEwallet.nomor_ewallet : activeBank.nomor_rekening;
      await navigator.clipboard.writeText(nomorTujuan);
      setCopied(true);
      setError('');
    } catch {
      setError('Nomor pembayaran belum dapat disalin. Silakan salin secara manual.');
    }
  };

  const handleQrisUnavailable = () => {
    setQrisUnavailable(true);
    setMetodePembayaran('transfer');
  };

  const formatUkuranFile = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const isReupload = reservasi?.status_pembayaran === 'Ditolak';
  const alasanPenolakan = ekstrakAlasanPenolakan(reservasi?.pesan_penolakan);
  const batasPembayaran = reservasi?.status_pembayaran === 'Menunggu Pembayaran'
    ? getPaymentDeadline(reservasi)
    : null;
  const batasPembayaranHabis = batasPembayaran !== null && now >= batasPembayaran;
  const statusDapatDiunggah =
    (reservasi?.status_pembayaran === 'Menunggu Pembayaran' && !batasPembayaranHabis) ||
    isReupload;
  const nomorRekeningPlaceholder = isPlaceholderValue(activeBank.nomor_rekening);
  const nomorEwalletPlaceholder = isPlaceholderValue(activeEwallet.nomor_ewallet);
  const nilaiBankPengirim = metodePembayaran === 'qris'
    ? 'QRIS'
    : metodePembayaran === 'ewallet'
      ? `E-Wallet - ${ewalletPengirim.trim() || activeEwallet.nama_ewallet}`
      : `Transfer Bank - ${bankPengirim === 'Lainnya' ? bankLainnya.trim() || 'Lainnya' : bankPengirim}`;

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!reservasi || !statusDapatDiunggah) return;
    if (metodePembayaran === 'ewallet' && nomorEwalletPlaceholder) {
      setError('Pembayaran e-wallet belum tersedia. Silakan pilih metode lain.');
      return;
    }
    if (metodePembayaran === 'qris' && qrisUnavailable) {
      setError('Pembayaran QRIS belum tersedia. Silakan pilih metode lain.');
      return;
    }
    if (!file) {
      setError('Pilih gambar bukti pembayaran terlebih dahulu.');
      return;
    }
    if (!FOTO_TYPES.includes(file.type) || file.size > MAX_FOTO_SIZE) {
      setError('File harus berupa JPG, PNG, atau WEBP dengan ukuran maksimal 5 MB.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('bukti_transfer', file);
      formData.append('bank_pengirim', nilaiBankPengirim);
      formData.append('nominal_transfer', nominal);

      const res = await fetch(`/api/reservasi/${id}/bukti`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Bukti pembayaran gagal dikirim.');
      hapusPilihanFile();
      navigate('/pelanggan/status-booking');
    } catch (uploadError) {
      setError((uploadError as Error).message || 'Bukti pembayaran gagal dikirim.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="payment-page">
      <header className="page-header">
        <h1 className="page-title">{isReupload ? 'Unggah Ulang Bukti Pembayaran' : 'Pembayaran Reservasi'}</h1>
        <p className="page-subtitle">
          {isReupload
            ? 'Unggah kembali bukti pembayaran yang sesuai pada booking ini tanpa perlu membuat reservasi baru.'
            : 'Unggah bukti pembayaran lunas dalam 30 menit. Jadwal baru tercatat setelah admin menyetujui pembayaran.'}
        </p>
      </header>

      {isReupload && (
        <div className="alert alert-danger" role="alert">
          <strong>Bukti pembayaran sebelumnya ditolak.</strong>
          <p style={{ marginTop: '0.3rem', marginBottom: 0 }}>
            {alasanPenolakan ? `Alasan: ${alasanPenolakan}. ` : ''}
            Silakan unggah ulang bukti pembayaran yang benar di bawah ini. Kamu tidak perlu membuat reservasi baru.
          </p>
        </div>
      )}

      {loading && <div className="alert alert-info" role="status">Memuat informasi reservasi...</div>}
      {paymentSettingsLoading && (
        <div className="alert alert-info" role="status">Memuat tujuan pembayaran...</div>
      )}
      {paymentSettingsError && (
        <div className="alert alert-danger" role="alert">{paymentSettingsError}</div>
      )}
      {loadError && (
        <div className="alert alert-danger" role="alert">
          <p>{loadError}</p>
          <Link className="btn-secondary" to="/pelanggan/status-booking">Kembali ke Status Booking</Link>
        </div>
      )}

      {reservasi?.status_pembayaran === 'Menunggu Pembayaran' &&
        batasPembayaran !== null &&
        !batasPembayaranHabis && (
          <div className="payment-deadline-alert">
            <Clock3 size={20} aria-hidden="true" />
            <div>
              <strong>Selesaikan pembayaran sebelum waktu habis</strong>
              <span>Bukti pembayaran harus dikirim dalam 30 menit sejak booking dibuat.</span>
            </div>
            <span
              className="payment-deadline-alert__time"
              role="timer"
              aria-label={`Sisa waktu ${formatPaymentCountdown(batasPembayaran, now)}`}
            >
              {formatPaymentCountdown(batasPembayaran, now)}
            </span>
          </div>
        )}

      {reservasi && !statusDapatDiunggah && (
        <div className="alert alert-info" role="status">
          <p>
            {reservasi.status_pembayaran === 'Kadaluarsa'
              ? <>Booking dibatalkan. Alasan: {reservasi.alasan_pembatalan || 'batas waktu 30 menit untuk mengunggah bukti pembayaran telah habis.'}</>
              : batasPembayaranHabis
                ? 'Waktu pembayaran habis. Booking sedang dibatalkan.'
                : reservasi.status_pembayaran === 'Lunas'
              ? 'Pembayaran reservasi ini sudah lunas.'
              : reservasi.status_pembayaran === 'Menunggu Verifikasi'
                ? 'Bukti pembayaran sedang diperiksa. Jadwal baru tercatat setelah admin menyetujui pembayaran.'
                : `Status reservasi saat ini: ${reservasi.status_pembayaran}. Unggah bukti pembayaran tidak tersedia.`}
          </p>
          <Link className="btn-secondary" to="/pelanggan/status-booking">Kembali ke Status Booking</Link>
        </div>
      )}

      {reservasi && statusDapatDiunggah && (
        <>
          <div className="payment-booking-summary" aria-label="Ringkasan pembayaran">
            <div className="payment-booking-summary__item">
              <span className="payment-booking-summary__label">Kode Booking</span>
              <strong className="payment-booking-summary__value">{reservasi.kode_booking}</strong>
            </div>
            <div className="payment-booking-summary__item payment-booking-summary__item--total">
              <span className="payment-booking-summary__label">Total Pembayaran (Lunas 100%)</span>
              <strong className="payment-booking-summary__total">
                Rp {Number(reservasi.total_biaya).toLocaleString('id-ID')}
              </strong>
            </div>
            <div className="payment-booking-summary__item">
              <span className="payment-booking-summary__label">{isReupload ? 'Status Pembayaran' : 'Batas unggah bukti'}</span>
              <strong className="payment-booking-summary__value">
                {isReupload
                  ? 'Perlu unggah ulang'
                  : batasPembayaran !== null
                    ? formatPaymentCountdown(batasPembayaran, now)
                    : '30 menit'}
              </strong>
            </div>
          </div>

          {paymentSettings && !paymentSettingsError && (
          <div className="payment-layout">
            <section className="card payment-panel" aria-labelledby="payment-instructions-title">
              <h2 id="payment-instructions-title" className="payment-panel__title">Pilih cara pembayaran</h2>

              <fieldset className="payment-method-picker">
                <legend className="sr-only">Metode pembayaran</legend>
                <label className={`payment-method-picker__option ${metodePembayaran === 'transfer' ? 'is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="metode-pembayaran"
                    value="transfer"
                    checked={metodePembayaran === 'transfer'}
                    onChange={() => setMetodePembayaran('transfer')}
                  />
                  <span>Transfer Bank</span>
                </label>
                <label className={`payment-method-picker__option ${metodePembayaran === 'qris' ? 'is-selected' : ''} ${qrisUnavailable ? 'is-disabled' : ''}`}>
                  <input
                    type="radio"
                    name="metode-pembayaran"
                    value="qris"
                    checked={metodePembayaran === 'qris'}
                    disabled={qrisUnavailable}
                    onChange={() => setMetodePembayaran('qris')}
                  />
                  <span>QRIS</span>
                  {qrisUnavailable && <small>Belum tersedia</small>}
                </label>
                <label className={`payment-method-picker__option ${metodePembayaran === 'ewallet' ? 'is-selected' : ''} ${nomorEwalletPlaceholder ? 'is-disabled' : ''}`}>
                  <input
                    type="radio"
                    name="metode-pembayaran"
                    value="ewallet"
                    checked={metodePembayaran === 'ewallet'}
                    disabled={nomorEwalletPlaceholder}
                    onChange={() => setMetodePembayaran('ewallet')}
                  />
                  <span>E-Wallet</span>
                  {nomorEwalletPlaceholder && <small>Belum tersedia</small>}
                </label>
              </fieldset>

              {metodePembayaran === 'qris' && !qrisUnavailable ? (
                <section className="payment-detail-box payment-qris" aria-label="Pembayaran QRIS">
                  <h3>Pindai kode QRIS klinik</h3>
                  <img
                    src={qrisImageSrc}
                    alt={!paymentInfo.qris_image_url && DEMO_PEMBAYARAN ? 'Ilustrasi QRIS demo yang tidak dapat dipindai untuk pembayaran' : 'Kode QRIS Klinik Kitten Pet Care'}
                    width="240"
                    height="240"
                    onError={handleQrisUnavailable}
                  />
                  <p>
                    {!paymentInfo.qris_image_url && DEMO_PEMBAYARAN
                      ? 'Ilustrasi ini tidak dapat digunakan untuk melakukan pembayaran.'
                      : 'Pastikan nominal yang dibayarkan sesuai dengan total reservasi di atas.'}
                  </p>
                </section>
              ) : metodePembayaran === 'ewallet' ? (
                <section className="payment-detail-box payment-account" aria-label="Informasi akun e-wallet">
                  <h3>Tujuan pembayaran e-wallet</h3>
                  <span className={`payment-match-badge ${matchedEwalletResult.matched ? 'is-matched' : ''}`}>
                    {matchedEwalletResult.matched
                      ? `Sesuai e-wallet pilihanmu (${activeEwallet.nama_ewallet})`
                      : 'E-wallet utama klinik'}
                  </span>
                  <dl className="payment-account__list">
                    <div>
                      <dt>Layanan</dt>
                      <dd>{activeEwallet.nama_ewallet}</dd>
                    </div>
                    <div>
                      <dt>Nomor akun</dt>
                      <dd className="payment-account__number">{activeEwallet.nomor_ewallet}</dd>
                    </div>
                    <div>
                      <dt>Atas nama</dt>
                      <dd>{activeEwallet.atas_nama_ewallet}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    className="btn-secondary payment-copy-btn"
                    onClick={salinNomorRekening}
                    disabled={nomorEwalletPlaceholder}
                  >
                    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    <span>{copied ? 'Nomor akun tersalin' : 'Salin Nomor E-Wallet'}</span>
                  </button>
                  {DEMO_PEMBAYARAN && (
                    <p className="payment-account__note">
                      Akun ini hanya penanda demo dan tidak dapat menerima pembayaran.
                    </p>
                  )}
                </section>
              ) : (
                <section className="payment-detail-box payment-account" aria-label="Informasi rekening transfer">
                  <h3>Rekening tujuan transfer</h3>
                  <span className={`payment-match-badge ${matchedBankResult.matched ? 'is-matched' : ''}`}>
                    {matchedBankResult.matched
                      ? `Sesuai bank pilihanmu (${activeBank.nama_bank})`
                      : 'Rekening utama klinik'}
                  </span>
                  <dl className="payment-account__list">
                    <div>
                      <dt>Bank</dt>
                      <dd>{activeBank.nama_bank}</dd>
                    </div>
                    <div>
                      <dt>Nomor rekening</dt>
                      <dd className="payment-account__number">{activeBank.nomor_rekening}</dd>
                    </div>
                    <div>
                      <dt>Atas nama</dt>
                      <dd>{activeBank.atas_nama}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    className="btn-secondary payment-copy-btn"
                    onClick={salinNomorRekening}
                    disabled={nomorRekeningPlaceholder}
                  >
                    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    <span>{copied ? 'Nomor rekening tersalin' : 'Salin Nomor Rekening'}</span>
                  </button>
                  {nomorRekeningPlaceholder && (
                    <p className="payment-account__note">
                      Admin klinik perlu mengisi data rekening asli sebelum tombol salin dapat digunakan.
                    </p>
                  )}
                  {DEMO_PEMBAYARAN && (
                    <p className="payment-account__note">
                      Rekening ini hanya penanda demo dan tidak dapat menerima transfer.
                    </p>
                  )}
                </section>
              )}

              {qrisUnavailable && (
                <p className="payment-qris-note">
                  {nomorEwalletPlaceholder
                    ? 'Pembayaran QRIS sedang belum tersedia. Silakan gunakan transfer bank.'
                    : 'Pembayaran QRIS sedang belum tersedia. Silakan pilih transfer bank atau e-wallet.'}
                </p>
              )}
            </section>

            <section className="card payment-panel" aria-labelledby="payment-upload-title">
              <h2 id="payment-upload-title" className="payment-panel__title">Kirim bukti pembayaran</h2>
              <form className="payment-form" onSubmit={handleUpload}>
                {metodePembayaran === 'transfer' && (
                  <>
                    <div className="form-field">
                      <label htmlFor="bayar-bank">Bank pengirim</label>
                      <select
                        id="bayar-bank"
                        value={bankPengirim}
                        onChange={(event) => setBankPengirim(event.target.value)}
                        required
                      >
                        {PILIHAN_BANK_PENGIRIM.map((bankOption) => (
                          <option key={bankOption} value={bankOption}>{bankOption}</option>
                        ))}
                      </select>
                    </div>
                    {bankPengirim === 'Lainnya' && (
                      <div className="form-field">
                        <label htmlFor="bayar-bank-lainnya">Nama bank atau layanan</label>
                        <input
                          id="bayar-bank-lainnya"
                          type="text"
                          value={bankLainnya}
                          onChange={(event) => setBankLainnya(event.target.value)}
                          placeholder="Contoh: SeaBank, Bank Jago, BSI"
                        />
                      </div>
                    )}
                  </>
                )}

                {metodePembayaran === 'ewallet' && (
                  <div className="form-field">
                    <label htmlFor="bayar-ewallet-pengirim">E-Wallet pengirim</label>
                    <input
                      id="bayar-ewallet-pengirim"
                      list="bayar-ewallet-presets"
                      type="text"
                      value={ewalletPengirim}
                      onChange={(event) => setEwalletPengirim(event.target.value)}
                      placeholder={`Contoh: ${ewalletOptions.slice(0, 3).join(', ')}`}
                    />
                    <datalist id="bayar-ewallet-presets">
                      {ewalletOptions.map((walletOption) => (
                        <option key={walletOption} value={walletOption} />
                      ))}
                    </datalist>
                    <span className="form-help">
                      Jika klinik memiliki e-wallet yang sama, nomor tujuan akan menyesuaikan otomatis.
                    </span>
                  </div>
                )}

                <div className="form-field">
                  <label htmlFor="bayar-nom">Nominal Pembayaran</label>
                  <input
                    id="bayar-nom"
                    className="payment-nominal-input"
                    type="text"
                    value={nominal ? `Rp ${Number(nominal).toLocaleString('id-ID')}` : ''}
                    readOnly
                    aria-readonly="true"
                  />
                  <span className="form-help">Otomatis mengikuti total reservasi (lunas 100%).</span>
                </div>

                <div className="form-field">
                  <label htmlFor="bayar-file">Foto Bukti Transfer / Struk QRIS / E-Wallet</label>
                  <ImageDropzone
                    id="bayar-file"
                    inputRef={fileInputRef}
                    file={file}
                    onFileSelect={setFile}
                    onError={setError}
                    title="Pilih atau seret foto bukti pembayaran"
                    hint="Format JPG, PNG, atau WEBP · maks. 5 MB"
                    previewAlt="Pratinjau bukti pembayaran yang dipilih"
                    removeLabel="Hapus foto pilihan"
                  />
                </div>

                {error && <div className="alert alert-danger" role="alert">{error}</div>}

                <button type="submit" className="btn-primary payment-submit-btn" disabled={submitting}>
                  {submitting
                    ? 'Mengirim Bukti...'
                    : isReupload
                      ? 'Kirim Ulang Bukti Pembayaran'
                      : 'Kirim Bukti Pembayaran'}
                </button>
              </form>

              <div className="payment-secondary-action">
                <span className="payment-secondary-action__hint">Butuh bantuan konfirmasi?</span>
                <a
                  className="payment-whatsapp"
                  href={`https://wa.me/6285256928709?text=${encodeURIComponent(
                    `Halo Klinik Kitten Pet Care, saya ingin mengonfirmasi pembayaran booking ${reservasi.kode_booking} sebesar Rp ${Number(reservasi.total_biaya).toLocaleString('id-ID')}.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  <span>Konfirmasi via WhatsApp Klinik</span>
                </a>
              </div>
            </section>
          </div>
          )}
        </>
      )}
    </div>
  );
}

// WF-09: Riwayat Transaksi & Rekam Medis Kucing (/pelanggan/riwayat)
export function PelangganRiwayatPage() {
  const { authHeaders } = useAuth();
  type TransaksiRiwayat = {
    sumber: 'Kasir POS' | 'Pembayaran Reservasi';
    id_sumber: number;
    kode_transaksi: string;
    tanggal_transaksi: string;
    total_tagihan: number;
    metode_pembayaran: string;
    uang_dibayar: number;
    kembalian: number;
  };
  type RekamMedisRiwayat = { id_pelayanan: number; nama_hewan: string; tanggal_pelayanan: string; diagnosa: string; tindakan_medis: string; resep_obat: string | null };
  const [transaksi, setTransaksi] = useState<TransaksiRiwayat[]>([]);
  const [rekamMedis, setRekamMedis] = useState<RekamMedisRiwayat[]>([]);
  const [selectedMedical, setSelectedMedical] = useState<RekamMedisRiwayat | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<TransaksiRiwayat | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/riwayat', { headers: authHeaders() })
      .then((r) => {
        if (!r.ok) throw new Error('Gagal memuat riwayat.');
        return r.json();
      })
      .then((d) => {
        setTransaksi(d.transaksi || []);
        setRekamMedis(d.rekamMedis || []);
      })
      .catch((err) => setError(String((err as Error).message)))
      .finally(() => setLoading(false));
  }, []);

  const totalPengeluaran = transaksi.reduce((sum, t) => sum + Number(t.total_tagihan || 0), 0);

  return (
    <div className="chistory">
      <section className="cpets-hero">
        <div className="cpets-hero__copy">
          <div className="cdash-hero__meta">
            <span className="cdash-hero__pill">
              <ReceiptText size={13} aria-hidden="true" />
              Rekam Medis &amp; Kuitansi
            </span>
          </div>
          <h1 className="cdash-hero__title">Riwayat Medis &amp; Kuitansi Transaksi</h1>
          <p className="cdash-hero__subtitle">
            Catatan pemeriksaan dokter, pembayaran reservasi, dan transaksi tambahan kasir dalam satu tempat.
          </p>
        </div>
      </section>

      {loading && <div className="alert alert-info">Memuat riwayat medis dan transaksi...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <section className="chistory-stats" aria-label="Ringkasan riwayat">
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--plum" aria-hidden="true">
            <FileText size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Rekam Medis</span>
            <strong className="cdash-stat-card__value">{rekamMedis.length}</strong>
          </div>
        </div>
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--teal" aria-hidden="true">
            <ReceiptText size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Total Transaksi</span>
            <strong className="cdash-stat-card__value">{transaksi.length}</strong>
          </div>
        </div>
        <div className="cdash-stat-card">
          <span className="cdash-stat-card__icon cdash-stat-card__icon--rose" aria-hidden="true">
            <HeartPulse size={18} />
          </span>
          <div>
            <span className="cdash-stat-card__label">Total Pengeluaran</span>
            <strong className="cdash-stat-card__value chistory-stats__money">
              {formatRupiah(totalPengeluaran)}
            </strong>
          </div>
        </div>
      </section>

      <div className="chistory-grid">
        <section className="card cdash-panel">
          <div className="cdash-panel__head">
            <div>
              <h2 className="cdash-panel__title">Riwayat Rekam Medis</h2>
              <p className="cdash-panel__subtitle">{rekamMedis.length} catatan pemeriksaan</p>
            </div>
          </div>
          {rekamMedis.length === 0 ? (
            <div className="cdash-empty">
              <FileText size={26} aria-hidden="true" />
              <p>Belum ada riwayat pemeriksaan medis.</p>
            </div>
          ) : (
            <div className="chistory-list">
              {rekamMedis.map((m) => (
                <article className="chistory-item" key={m.id_pelayanan}>
                  <div className="chistory-item__body">
                    <div className="chistory-item__top">
                      <strong className="chistory-item__name">{m.nama_hewan}</strong>
                      <span className="cdash-badge cdash-badge--info">
                        {new Date(m.tanggal_pelayanan).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="chistory-item__sub">{m.diagnosa}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary chistory-item__btn"
                    onClick={() => setSelectedMedical(m)}
                  >
                    <FileText size={15} aria-hidden="true" />
                    <span>Detail</span>
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card cdash-panel">
          <div className="cdash-panel__head">
            <div>
              <h2 className="cdash-panel__title">Riwayat Pembayaran &amp; Transaksi</h2>
              <p className="cdash-panel__subtitle">{transaksi.length} kuitansi tercatat</p>
            </div>
          </div>
          {transaksi.length === 0 ? (
            <div className="cdash-empty">
              <ReceiptText size={26} aria-hidden="true" />
              <p>Belum ada pembayaran terverifikasi atau transaksi kasir.</p>
            </div>
          ) : (
            <div className="chistory-list">
              {transaksi.map((t) => (
                <article className="chistory-item chistory-item--tx" key={`${t.sumber}-${t.id_sumber}`}>
                  <div className="chistory-item__body">
                    <div className="chistory-item__top">
                      <strong className="chistory-item__code">{t.kode_transaksi}</strong>
                      <span className={`cdash-badge ${t.sumber === 'Kasir POS' ? 'cdash-badge--warning' : 'cdash-badge--success'}`}>
                        {t.sumber === 'Kasir POS' ? 'Kasir POS' : 'Reservasi'}
                      </span>
                    </div>
                    <p className="chistory-item__sub">
                      {new Date(t.tanggal_transaksi).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {t.metode_pembayaran}
                    </p>
                  </div>
                  <div className="chistory-item__right">
                    <span className="price-text chistory-item__price">
                      {formatRupiah(t.total_tagihan)}
                    </span>
                    <button
                      type="button"
                      className="btn-secondary chistory-item__btn"
                      onClick={() => setSelectedTransaction(t)}
                    >
                      <ReceiptText size={15} aria-hidden="true" />
                      <span>Detail</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
      <Modal
        open={Boolean(selectedMedical)}
        onClose={() => setSelectedMedical(null)}
        title="Detail Rekam Medis"
        description={selectedMedical ? `Catatan pemeriksaan untuk ${selectedMedical.nama_hewan}.` : undefined}
        size="md"
      >
        {selectedMedical && (
          <div className="modal-detail-list">
            <div><strong>Nama hewan</strong><span>{selectedMedical.nama_hewan}</span></div>
            <div><strong>Tanggal pemeriksaan</strong><span>{new Date(selectedMedical.tanggal_pelayanan).toLocaleDateString('id-ID')}</span></div>
            <div><strong>Diagnosa</strong><span>{selectedMedical.diagnosa}</span></div>
            <div><strong>Tindakan medis</strong><span>{selectedMedical.tindakan_medis}</span></div>
            <div><strong>Resep obat</strong><span>{selectedMedical.resep_obat || 'Tidak ada resep obat.'}</span></div>
          </div>
        )}
      </Modal>
      <Modal
        open={Boolean(selectedTransaction)}
        onClose={() => setSelectedTransaction(null)}
        title="Detail Pembayaran"
        description={selectedTransaction ? `Rincian pembayaran ${selectedTransaction.kode_transaksi}.` : undefined}
        size="md"
      >
        {selectedTransaction && (
          <div className="modal-detail-list">
            <div><strong>Kode transaksi</strong><span>{selectedTransaction.kode_transaksi}</span></div>
            <div><strong>Sumber</strong><span>{selectedTransaction.sumber}</span></div>
            <div><strong>Tanggal</strong><span>{new Date(selectedTransaction.tanggal_transaksi).toLocaleDateString('id-ID')}</span></div>
            <div><strong>Metode pembayaran</strong><span>{selectedTransaction.metode_pembayaran}</span></div>
            <div><strong>Total tagihan</strong><span>Rp {Number(selectedTransaction.total_tagihan).toLocaleString('id-ID')}</span></div>
            <div><strong>Nominal dibayar</strong><span>Rp {Number(selectedTransaction.uang_dibayar).toLocaleString('id-ID')}</span></div>
            {selectedTransaction.sumber === 'Kasir POS' && (
              <div><strong>Kembalian</strong><span>Rp {Number(selectedTransaction.kembalian).toLocaleString('id-ID')}</span></div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

