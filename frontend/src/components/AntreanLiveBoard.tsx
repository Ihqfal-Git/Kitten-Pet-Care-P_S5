import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getSocket } from '../lib/socket';
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  Clock3,
  MessageCircle,
  PawPrint,
  Phone,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Stethoscope,
  TicketCheck,
  UserRound,
  Users,
} from 'lucide-react';
import {
  formatTanggalAntrean,
  formatJadwalAntrean,
  formatJamPendek,
  formatWaktuBooking,
  tautanWhatsApp,
} from '../lib/utils';
import type { AdminAntreanItem } from '../types';

type StatusAntrean = 'Menunggu' | 'Dipanggil' | 'Sedang Dilayani' | 'Selesai' | 'Dilewati';

interface AntreanLiveItem {
  nomor_antrean: string;
  jenis_antrean: 'medis' | 'grooming';
  status_antrean: StatusAntrean;
  tanggal_antrean: string;
  is_terlambat: boolean | number;
  menit_terlambat: number | null;
}

interface AntreanLiveResponse {
  tanggal: string;
  medis: AntreanLiveItem[];
  grooming: AntreanLiveItem[];
}

export interface AntreanLiveData extends AntreanLiveResponse {
  loading: boolean;
  error: string;
  lastUpdated: Date | null;
  reload: () => Promise<void>;
}

export interface AdminAntreanLiveData {
  tanggal: string;
  medis: AdminAntreanItem[];
  grooming: AdminAntreanItem[];
  loading: boolean;
  error: string;
  lastUpdated: Date | null;
  reload: () => Promise<void>;
}

export function useAntreanLive(): AntreanLiveData {
  const [tanggal, setTanggal] = useState('');
  const [medis, setMedis] = useState<AntreanLiveItem[]>([]);
  const [grooming, setGrooming] = useState<AntreanLiveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const reload = useCallback(async () => {
    try {
      const response = await fetch('/api/antrean/live');
      const data = (await response.json()) as Partial<AntreanLiveResponse> & { message?: string };
      if (!response.ok) throw new Error(data.message || 'Status antrean belum berhasil dimuat.');
      if (!Array.isArray(data.medis) || !Array.isArray(data.grooming)) {
        throw new Error('Data antrean belum dapat dibaca.');
      }

      setMedis(data.medis);
      setGrooming(data.grooming);
      setTanggal(data.tanggal || '');
      setLastUpdated(new Date());
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Status antrean belum berhasil dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const socket = getSocket();
    socket.on('antrean:updated', reload);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, 10000);

    return () => {
      window.clearInterval(interval);
      socket.off('antrean:updated', reload);
    };
  }, [reload]);

  return { tanggal, medis, grooming, loading, error, lastUpdated, reload };
}

export function useAntreanAdminLive(
  authHeaders: () => Record<string, string>,
  token: string | null
): AdminAntreanLiveData {
  const [tanggal, setTanggal] = useState('');
  const [medis, setMedis] = useState<AdminAntreanItem[]>([]);
  const [grooming, setGrooming] = useState<AdminAntreanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const authHeadersRef = useRef(authHeaders);
  authHeadersRef.current = authHeaders;

  const reload = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/antrean', { headers: authHeadersRef.current() });
      const data = (await response.json()) as {
        medis?: AdminAntreanItem[];
        grooming?: AdminAntreanItem[];
        tanggal?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(data.message || 'Detail antrean admin belum berhasil dimuat.');
      if (!Array.isArray(data.medis) || !Array.isArray(data.grooming)) {
        throw new Error('Data antrean admin belum dapat dibaca.');
      }

      setMedis(data.medis);
      setGrooming(data.grooming);
      setTanggal(data.tanggal || '');
      setLastUpdated(new Date());
      setError('');
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'Detail antrean admin belum berhasil dimuat.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    void reload();
    const socket = getSocket();
    socket.on('antrean:updated', reload);
    socket.on('booking:updated', reload);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, 10000);

    return () => {
      window.clearInterval(interval);
      socket.off('antrean:updated', reload);
      socket.off('booking:updated', reload);
    };
  }, [reload, token]);

  return { tanggal, medis, grooming, loading, error, lastUpdated, reload };
}

function statusClassName(status: StatusAntrean): string {
  return `admin-queue__status admin-queue__status--${status.toLowerCase().replaceAll(' ', '-')}`;
}

const SERVICE_HOURS: Record<'medis' | 'grooming', { openHour: number; closeHour: number; label: string }> = {
  medis: { openHour: 9, closeHour: 18, label: '09.00–18.00 WIB' },
  grooming: { openHour: 9, closeHour: 20, label: '09.00–20.00 WIB' },
};

function isServiceOpenWib(kind: 'medis' | 'grooming', now: Date): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const minutesNow = hour * 60 + minute;
  const { openHour, closeHour } = SERVICE_HOURS[kind];
  return minutesNow >= openHour * 60 && minutesNow < closeHour * 60;
}

function formatJamWib(date: Date): string {
  const time = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(':', '.');
  return `${time} WIB`;
}

function QueueServiceCard({
  title,
  kind,
  items,
  today,
  referenceTime,
}: {
  title: string;
  kind: 'medis' | 'grooming';
  items: AntreanLiveItem[];
  today: string;
  referenceTime: Date;
}) {
  const active = items.find(
    (item) => item.status_antrean === 'Sedang Dilayani' || item.status_antrean === 'Dipanggil'
  );
  const waitingItems = items.filter(
    (item) => item.status_antrean === 'Menunggu' || item.status_antrean === 'Dilewati'
  );
  const upcomingNumbers = items
    .filter((item) => item.status_antrean === 'Menunggu')
    .slice(0, 3)
    .map((item) => item.nomor_antrean);
  const remainingUpcoming = Math.max(
    0,
    items.filter((item) => item.status_antrean === 'Menunggu').length - upcomingNumbers.length
  );
  const completed = items.filter((item) => item.status_antrean === 'Selesai').length;
  const todayCount = items.filter((item) => item.tanggal_antrean === today).length;
  const overdueCount = items.filter(
    (item) => Boolean(item.is_terlambat) && item.status_antrean !== 'Selesai'
  ).length;
  const ServiceIcon = kind === 'medis' ? Stethoscope : Scissors;
  const hours = SERVICE_HOURS[kind];
  const isOpen = isServiceOpenWib(kind, referenceTime);
  const activeLabel =
    active?.status_antrean === 'Dipanggil' ? 'Sedang dipanggil' : 'Sedang dilayani';

  return (
    <section className={`queue-card-clinical queue-card-clinical--${kind}`}>
      <header className="queue-card-clinical__header queue-card-clinical__header--public">
        <div className="queue-card-clinical__title-group">
          <span className="queue-card-clinical__icon">
            <ServiceIcon size={20} aria-hidden="true" />
          </span>
          <div>
            <h2>{title}</h2>
            <p>
              {kind === 'medis' ? 'Pemeriksaan kesehatan' : 'Perawatan bulu & kebersihan'} · {hours.label}
            </p>
          </div>
        </div>
        <span className={`queue-card-clinical__status-pill ${isOpen ? 'is-open' : 'is-closed'}`}>
          {isOpen ? 'Buka' : 'Tutup'}
        </span>
      </header>

      <div className="queue-card-clinical__current">
        {active ? (
          <>
            <span>{activeLabel}</span>
            <strong key={active.nomor_antrean} className="queue-big-num queue-num-change">
              {active.nomor_antrean}
            </strong>
            <p>Silakan menuju meja layanan saat nomor Anda dipanggil.</p>
          </>
        ) : items.length === 0 ? (
          <>
            <strong key="none" className="queue-big-num queue-big-num--empty">
              {isOpen ? 'Belum ada antrean' : 'Di luar jam layanan'}
            </strong>
            <p>
              {isOpen
                ? 'Datang langsung atau booking jadwal untuk mendapatkan nomor antrean.'
                : `Layanan kembali dibuka pukul ${hours.label.replace('–', ' hingga ')}.`}
            </p>
            <Link to="/pelanggan/reservasi" className="queue-card-clinical__cta">
              Booking jadwal →
            </Link>
          </>
        ) : (
          <>
            <span>Belum ada nomor aktif</span>
            <strong key="wait" className="queue-big-num queue-big-num--empty">
              Menunggu giliran
            </strong>
            <p>Nomor akan muncul di sini saat petugas mulai memanggil.</p>
          </>
        )}
      </div>

      {upcomingNumbers.length > 0 && (
        <div className="queue-card-clinical__upcoming">
          <span>Berikutnya:</span>
          <div className="queue-card-clinical__upcoming-list">
            {upcomingNumbers.map((num) => (
              <span key={num} className="queue-card-clinical__chip">
                {num}
              </span>
            ))}
            {remainingUpcoming > 0 && (
              <span className="queue-card-clinical__upcoming-more">+{remainingUpcoming} lainnya</span>
            )}
          </div>
        </div>
      )}

      {overdueCount > 0 && (
        <p className="queue-card-clinical__overdue">
          <Clock3 size={15} aria-hidden="true" />
          {overdueCount} tiket melewati jadwal dan tetap aktif di daftar petugas.
        </p>
      )}

      <dl className="queue-card-clinical__stats queue-card-clinical__stats--clean">
        <div>
          <dt>
            <Clock3 size={14} aria-hidden="true" />
            Menunggu
          </dt>
          <dd>{waitingItems.length}</dd>
        </div>
        <div>
          <dt>
            <Users size={14} aria-hidden="true" />
            Total
          </dt>
          <dd>{todayCount}</dd>
        </div>
        <div>
          <dt>
            <CheckCircle2 size={14} aria-hidden="true" />
            Selesai
          </dt>
          <dd>{completed}</dd>
        </div>
      </dl>
    </section>
  );
}

function AdminQueueServiceCard({
  title,
  kind,
  items,
  today,
}: {
  title: string;
  kind: 'medis' | 'grooming';
  items: AdminAntreanItem[];
  today: string;
}) {
  const active = items.find(
    (item) => item.status_antrean === 'Sedang Dilayani' || item.status_antrean === 'Dipanggil'
  );
  const waiting = items.filter(
    (item) => item.status_antrean === 'Menunggu' || item.status_antrean === 'Dilewati'
  ).length;
  const completed = items.filter((item) => item.status_antrean === 'Selesai').length;
  const todayCount = items.filter((item) => item.tanggal_antrean.slice(0, 10) === today).length;
  const overdueCount = items.filter(
    (item) => Boolean(item.is_terlambat) && item.status_antrean !== 'Selesai'
  ).length;
  const ServiceIcon = kind === 'medis' ? Stethoscope : Scissors;
  const activeLabel =
    active?.status_antrean === 'Dipanggil'
      ? 'Nomor yang sedang dipanggil'
      : 'Nomor yang sedang dilayani';
  const activeCallTime = active ? formatJamPendek(active.waktu_panggil) : null;

  return (
    <section className={`queue-card-clinical queue-card-clinical--${kind}`}>
      <header className="queue-card-clinical__header">
        <span className="queue-card-clinical__icon">
          <ServiceIcon size={22} aria-hidden="true" />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{kind === 'medis' ? 'Pemeriksaan kesehatan kucing' : 'Perawatan bulu dan kebersihan'}</p>
        </div>
      </header>

      <div className="queue-card-clinical__current">
        <span>
          {active
            ? activeLabel
            : items.length === 0
              ? 'Belum ada antrean tercatat hari ini'
              : 'Belum ada nomor yang dipanggil'}
        </span>
        <strong
          key={active?.nomor_antrean || (items.length === 0 ? 'none' : 'wait')}
          className={active ? 'queue-big-num queue-num-change' : 'queue-big-num queue-big-num--empty'}
        >
          {active?.nomor_antrean || (items.length === 0 ? 'Belum ada antrean' : 'Menunggu panggilan')}
        </strong>

        {active ? (
          <div className="queue-admin-active-detail">
            <div className="queue-admin-active-detail__title">
              <UserRound size={15} aria-hidden="true" />
              <strong>{active.nama_pelanggan || 'Tamu Walk-In'}</strong>
              {active.nama_hewan && (
                <span>
                  ({active.nama_hewan}
                  {active.ras_hewan ? ` / ${active.ras_hewan}` : ''})
                </span>
              )}
            </div>
            <div className="queue-admin-active-detail__meta">
              <span>{active.nama_layanan || (kind === 'medis' ? 'Pemeriksaan Medis' : 'Grooming')}</span>
              <span>Jadwal: {formatJadwalAntrean(active)}</span>
              {active.is_terlambat && (
                <span>
                  Jadwal tertunda {active.menit_terlambat
                    ? `${active.menit_terlambat} menit`
                    : `sejak ${formatTanggalAntrean(active.tanggal_antrean)}`}
                </span>
              )}
              {active.kode_booking && <span className="tabular-nums">Kode: {active.kode_booking}</span>}
              {activeCallTime && <span className="tabular-nums">Dipanggil: {activeCallTime} WIB</span>}
            </div>
          </div>
        ) : (
          <p>
            {items.length === 0
              ? 'Daftar detail akan tampil di bawah setelah ada booking terverifikasi atau tiket walk-in.'
              : 'Klik Kelola Antrean untuk mulai memanggil nomor berikutnya.'}
          </p>
        )}
      </div>

      {overdueCount > 0 && (
        <p className="queue-card-clinical__overdue">
          <Clock3 size={15} aria-hidden="true" />
          {overdueCount} tiket melewati jadwal dan tetap ada di daftar panggilan.
        </p>
      )}

      <dl className="queue-card-clinical__stats">
        <div>
          <dt>
            <Clock3 size={16} aria-hidden="true" />
            Perlu dipanggil
          </dt>
          <dd>{waiting}</dd>
        </div>
        <div>
          <dt>
            <Users size={16} aria-hidden="true" />
            Tiket hari ini
          </dt>
          <dd>{todayCount}</dd>
        </div>
        <div>
          <dt>
            <CheckCircle2 size={16} aria-hidden="true" />
            Selesai
          </dt>
          <dd>{completed}</dd>
        </div>
      </dl>
    </section>
  );
}

export function AntreanLiveBoard({ data }: { data: AntreanLiveData }) {
  const { tanggal, medis, grooming, loading, error, lastUpdated, reload } = data;
  const isInitialLoad = loading && !lastUpdated;
  const hasData = lastUpdated !== null;
  const referenceTime = lastUpdated ?? new Date();
  const formattedDate = tanggal ? formatTanggalAntrean(tanggal) : null;

  return (
    <section className="queue-live-board" aria-label="Ringkasan antrean klinik dan tiket tertunda">
      <header className="queue-live-board__header">
        <div className="queue-live-board__intro">
          <span className="queue-live-board__eyebrow">
            <PawPrint size={15} aria-hidden="true" />
            <span>Kitten Pet Care{formattedDate ? ` · ${formattedDate}` : ''}</span>
          </span>
          <h2>Status layanan saat ini</h2>
          <p>
            Pantau nomor aktif, antrean berikutnya, dan kunjungan yang sudah selesai secara real-time.
          </p>
        </div>
        <div className="queue-live-board__actions">
          <div className="queue-live-board__update" role="status" aria-live="polite">
            <span
              className={`queue-live-board__live-dot ${error ? 'is-error' : hasData ? 'is-live' : ''}`}
              aria-hidden="true"
            />
            <span>
              {error
                ? 'Pembaruan tertunda'
                : lastUpdated
                  ? `Live · ${formatJamWib(lastUpdated)}`
                  : 'Menghubungkan...'}
            </span>
          </div>
          <button type="button" className="btn-secondary queue-live-board__refresh" onClick={() => void reload()}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Muat ulang</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="queue-live-board__error" role="alert">
          <span>{hasData ? 'Pembaruan tertunda. Data terakhir tetap ditampilkan.' : error}</span>
          <button type="button" onClick={() => void reload()}>
            Coba lagi
          </button>
        </div>
      )}

      {isInitialLoad ? (
        <div className="queue-live-board__state" role="status">
          <RefreshCw size={20} className="is-spinning" aria-hidden="true" />
          <span>Memuat antrean klinik...</span>
        </div>
      ) : !hasData && error ? (
        <div className="queue-live-board__state queue-live-board__state--error">
          <TicketCheck size={22} aria-hidden="true" />
          <span>Antrean belum dapat ditampilkan. Coba muat ulang sebentar lagi.</span>
        </div>
      ) : (
        <div className="queue-live-board__grid">
          <QueueServiceCard
            title="Poli Medis drh. Marzha"
            kind="medis"
            items={medis}
            today={tanggal}
            referenceTime={referenceTime}
          />
          <QueueServiceCard
            title="Salon Grooming Kucing"
            kind="grooming"
            items={grooming}
            today={tanggal}
            referenceTime={referenceTime}
          />
        </div>
      )}

      <p className="queue-live-board__privacy">
        <ShieldCheck size={15} aria-hidden="true" />
        <span>Privasi terjaga · nama pelanggan dan kucing tidak ditampilkan.</span>
      </p>
    </section>
  );
}

type AdminQueueFilter = 'semua' | 'medis' | 'grooming';

export function AdminAntreanLiveBoard({ data }: { data: AdminAntreanLiveData }) {
  const { tanggal, medis, grooming, loading, error, lastUpdated, reload } = data;
  const [filter, setFilter] = useState<AdminQueueFilter>('semua');
  const isInitialLoad = loading && !lastUpdated;
  const hasData = lastUpdated !== null;

  const allItems = [...medis, ...grooming].sort((a, b) => a.id_antrean - b.id_antrean);
  const filteredItems =
    filter === 'semua' ? allItems : filter === 'medis' ? medis : grooming;
  const sortedItems = [...filteredItems].sort((a, b) => {
    const rank = (status: StatusAntrean) => {
      if (status === 'Sedang Dilayani') return 0;
      if (status === 'Dipanggil') return 1;
      if (status === 'Menunggu') return 2;
      if (status === 'Dilewati') return 3;
      return 4;
    };
    const diff = rank(a.status_antrean) - rank(b.status_antrean);
    if (diff !== 0) return diff;
    const lateDiff = Number(Boolean(b.is_terlambat)) - Number(Boolean(a.is_terlambat));
    return lateDiff !== 0 ? lateDiff : a.id_antrean - b.id_antrean;
  });

  return (
    <section className="queue-live-board queue-live-board--admin" aria-label="Papan antrean live admin dan tiket tertunda">
      <header className="queue-live-board__header">
        <div className="queue-live-board__intro">
          <span className="queue-live-board__eyebrow">
            <PawPrint size={16} aria-hidden="true" />
            Panel Internal Admin
          </span>
          <h2>Status layanan dan detail pemesan</h2>
          <p>
            Menampilkan nomor aktif beserta nama pemesan, kucing, layanan, kode booking, dan jadwal kunjungan.
          </p>
        </div>
        <div className="queue-live-board__actions">
          <div className="queue-live-board__update" role="status" aria-live="polite">
            <span
              className={`queue-live-board__live-dot ${error ? 'is-error' : hasData ? 'is-live' : ''}`}
              aria-hidden="true"
            />
            <div>
              <strong>
                {error ? 'Pembaruan tertunda' : hasData ? 'Status terbaru' : 'Menunggu pembaruan'}
              </strong>
              <span>
                {lastUpdated
                  ? `Diperbarui pukul ${lastUpdated.toLocaleTimeString('id-ID')}; otomatis tiap 10 detik`
                  : 'Pembaruan otomatis setiap 10 detik'}
              </span>
            </div>
          </div>
          <Link to="/admin/antrean" className="btn-primary queue-live-board__manage">
            <ClipboardList size={17} aria-hidden="true" />
            <span>Kelola Antrean</span>
          </Link>
          <button type="button" className="btn-secondary queue-live-board__refresh" onClick={() => void reload()}>
            <RefreshCw size={17} aria-hidden="true" />
            <span>Muat ulang</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="queue-live-board__error" role="alert">
          <span>{hasData ? 'Pembaruan tertunda. Data terakhir tetap ditampilkan.' : error}</span>
          <button type="button" onClick={() => void reload()}>
            Coba lagi
          </button>
        </div>
      )}

      {isInitialLoad ? (
        <div className="queue-live-board__state" role="status">
          <RefreshCw size={20} className="is-spinning" aria-hidden="true" />
          <span>Memuat detail antrean klinik...</span>
        </div>
      ) : !hasData && error ? (
        <div className="queue-live-board__state queue-live-board__state--error">
          <TicketCheck size={22} aria-hidden="true" />
          <span>Detail antrean belum dapat ditampilkan. Coba muat ulang sebentar lagi.</span>
        </div>
      ) : (
        <>
          <div className="queue-live-board__grid">
            <AdminQueueServiceCard title="Poli Medis drh. Marzha" kind="medis" items={medis} today={tanggal} />
            <AdminQueueServiceCard title="Salon Grooming Kucing" kind="grooming" items={grooming} today={tanggal} />
          </div>

          <section className="queue-admin-list" aria-label="Daftar antrean aktif, tertunda, dan terjadwal">
            <header className="queue-admin-list__header">
              <div>
                <h3>Daftar antrean hari ini, tertunda &amp; terjadwal</h3>
                <p>Tiket aktif termasuk jadwal mendatang yang sudah terverifikasi dan tiket lewat tampil di sini.</p>
              </div>
              <div className="queue-admin-list__tabs" role="tablist" aria-label="Filter jalur antrean">
                {(
                  [
                    { key: 'semua', label: `Semua (${allItems.length})` },
                    { key: 'medis', label: `Poli Medis (${medis.length})` },
                    { key: 'grooming', label: `Grooming (${grooming.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.key}
                    className={`queue-admin-tab ${filter === tab.key ? 'is-active' : ''}`}
                    onClick={() => setFilter(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </header>

            {sortedItems.length === 0 ? (
              <div className="queue-live-board__state">
                <PawPrint size={20} aria-hidden="true" />
                <span>Belum ada antrean hari ini atau tiket tertunda pada filter ini.</span>
              </div>
            ) : (
              <div className="table-wrap queue-admin-table-wrap">
                <table className="queue-admin-table">
                  <thead>
                    <tr>
                      <th>Antrean</th>
                      <th>Pemesan</th>
                      <th>Kucing &amp; Layanan</th>
                      <th>Jadwal</th>
                      <th>Booking</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedItems.map((item) => {
                      const isBooking = Boolean(item.id_reservasi);
                      const jamLabel = formatJadwalAntrean(item);
                      const waktuPanggil = formatJamPendek(item.waktu_panggil);
                      const isUpcoming = item.tanggal_antrean > tanggal;
                      const isToday = item.tanggal_antrean === tanggal;
                      const waUrl = tautanWhatsApp(
                        item.no_telepon_pemilik,
                        `Halo ${item.nama_pelanggan || 'Kak'}, ini dari Kitten Pet Care terkait antrean ${item.nomor_antrean}.`
                      );
                      const biayaNum =
                        item.total_biaya !== null && item.total_biaya !== undefined
                          ? Number(item.total_biaya)
                          : null;

                      return (
                        <tr key={item.id_antrean}>
                          <td data-label="Antrean">
                            <div className="queue-admin-cell">
                              <div className="queue-admin-cell__top">
                                <strong className={`queue-admin-num queue-admin-num--${item.jenis_antrean}`}>
                                  {item.nomor_antrean}
                                </strong>
                                <span
                                  className={`queue-source-badge ${isBooking ? 'is-booking' : 'is-walkin'}`}
                                >
                                  {isBooking ? 'Booking' : 'Walk-In'}
                                </span>
                              </div>
                              <div className="queue-admin-cell__top">
                                <span className={statusClassName(item.status_antrean)}>
                                  {item.status_antrean}
                                </span>
                                {item.jumlah_panggilan > 0 && (
                                  <span className="queue-admin-sub tabular-nums">
                                    <BellRing size={12} aria-hidden="true" />
                                    {item.jumlah_panggilan}x
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td data-label="Pemesan">
                            <div className="queue-admin-cell">
                              <strong className="queue-admin-primary" title={item.no_member ? `Member: ${item.no_member}` : undefined}>
                                {item.nama_pelanggan || 'Tamu Walk-In'}
                              </strong>
                              {waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="queue-admin-wa-link"
                                  title={item.no_telepon_pemilik || undefined}
                                >
                                  <MessageCircle size={13} aria-hidden="true" />
                                  WhatsApp
                                </a>
                              ) : item.no_telepon_pemilik ? (
                                <span className="queue-admin-sub tabular-nums">
                                  <Phone size={13} aria-hidden="true" />
                                  {item.no_telepon_pemilik}
                                </span>
                              ) : (
                                <span className="queue-admin-sub">Tanpa kontak</span>
                              )}
                            </div>
                          </td>
                          <td data-label="Kucing & Layanan">
                            <div className="queue-admin-cell">
                              <strong className="queue-admin-primary">
                                {item.nama_hewan || 'Data kucing belum terhubung'}
                                {item.ras_hewan
                                  ? ` (${item.ras_hewan})`
                                  : item.jenis_hewan
                                    ? ` (${item.jenis_hewan})`
                                    : ''}
                              </strong>
                              <span className="queue-admin-sub">
                                {item.nama_layanan ||
                                  (item.jenis_antrean === 'medis' ? 'Poli Medis' : 'Salon Grooming')}
                              </span>
                              {item.keluhan_awal && (
                                <span className="queue-admin-note">
                                  Keluhan: {item.keluhan_awal}
                                </span>
                              )}
                              {item.catatan_khusus && (
                                <span className="queue-admin-note">
                                  Catatan: {item.catatan_khusus}
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label="Jadwal">
                            <div className="queue-admin-cell">
                              <strong className="queue-admin-primary tabular-nums">
                                <Clock3 size={14} aria-hidden="true" />
                                {jamLabel}
                              </strong>
                              <span
                                className={`queue-admin-sub tabular-nums ${item.is_terlambat ? 'queue-admin-date--late' : isUpcoming ? 'queue-admin-date--upcoming' : ''}`}
                              >
                                {formatTanggalAntrean(item.tanggal_reservasi || item.tanggal_antrean)}
                                {item.is_terlambat
                                  ? ' · Terlewat'
                                  : isUpcoming
                                    ? ' · Terjadwal'
                                    : isToday
                                      ? ' · Hari ini'
                                      : ''}
                              </span>
                              {waktuPanggil && (
                                <span className="queue-admin-sub tabular-nums">
                                  Dipanggil: {waktuPanggil} WIB
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label="Booking">
                            <div className="queue-admin-cell">
                              {item.kode_booking ? (
                                <strong className="queue-admin-primary tabular-nums">
                                  {item.kode_booking}
                                </strong>
                              ) : (
                                <span className="queue-admin-sub">Walk-in</span>
                              )}
                              <div className="queue-admin-cell__top">
                                {item.status_pembayaran && (
                                  <span className="queue-admin-pay-badge">
                                    {item.status_pembayaran}
                                  </span>
                                )}
                                {biayaNum !== null && Number.isFinite(biayaNum) && (
                                  <span className="queue-admin-sub tabular-nums">
                                    Rp {biayaNum.toLocaleString('id-ID')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <p className="queue-live-board__privacy queue-live-board__privacy--admin">
        <ShieldCheck size={17} aria-hidden="true" />
        <span>
          Tampilan internal Admin. Detail pemesan, kucing, layanan, kode booking, dan jam kunjungan
          hanya tampil di halaman staf yang terautentikasi. Papan publik tetap menyembunyikan data pribadi.
        </span>
      </p>
    </section>
  );
}
