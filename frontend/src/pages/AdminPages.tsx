import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getSocket } from '../lib/socket';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Landmark,
  CheckCircle2,
  CalendarDays,
  CircleCheck,
  ChevronDown,
  Clock3,
  PawPrint,
  Package,
  Pencil,
  Phone,
  Play,
  Power,
  RefreshCw,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  SkipForward,
  Stethoscope,
  Ticket,
  Trash2,
  UserRound,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  Wallet,
  ZoomIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  formatJadwalAntrean,
  formatJamPendek,
  formatTanggalAntrean,
  formatWaktuBooking,
  tanggalLokalHariIni,
  tautanWhatsApp,
} from '../lib/utils';
import { ProtectedImage } from '../components/ProtectedImage';
import ImageDropzone from '../components/ImageDropzone';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageLightbox } from '../components/ImageLightbox';
import { Modal } from '../components/Modal';
import { useToast } from '../components/ToastProvider';
import {
  formatTanggalLaporan,
  formatWaktuLaporan,
  ReservasiLunas,
  RingkasanOmset,
  TransaksiPos,
  unduhLaporanOmsetCsv,
  unduhLaporanOmsetExcel,
  unduhLaporanOmsetPdf,
} from '../lib/exportLaporanPdf';
import {
  BANK_PRESETS,
  EWALLET_PRESETS,
  getBankList,
  getEwalletList,
} from '../lib/paymentMatching';
import {
  AdminAntreanItem,
  AntreanItem,
  AntreanMedisRow,
  BankAccountItem,
  EwalletAccountItem,
  KategoriItem,
  LayananItem,
  ProdukItem,
  PaymentSettings,
  PerubahanJadwalItem,
  ReservasiItem,
} from '../types';

// WF-10: Dasbor Operasional Staf (/admin/dashboard)
export function AdminDashboardPage() {
  const { authHeaders, user } = useAuth();
  const isAdmin = user?.role === 'admin_kasir';
  const [medisList, setMedisList] = useState<AntreanItem[]>([]);
  const [groomingList, setGroomingList] = useState<AntreanItem[]>([]);
  const [pendingRows, setPendingRows] = useState<ReservasiItem[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<ProdukItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [antreanRes, resData, katalogData] = await Promise.all([
        fetch('/api/antrean/live').then((r) => {
          if (!r.ok) throw new Error('Gagal memuat antrean.');
          return r.json();
        }),
        isAdmin
          ? fetch('/api/admin/reservasi', { headers: authHeaders() }).then((r) => {
              if (!r.ok) throw new Error('Gagal memuat data verifikasi.');
              return r.json();
            })
          : Promise.resolve({ data: [] }),
        fetch('/api/katalog')
          .then((r) => (r.ok ? r.json() : { produk: [] }))
          .catch(() => ({ produk: [] })),
      ]);
      setMedisList((antreanRes.medis || []) as AntreanItem[]);
      setGroomingList((antreanRes.grooming || []) as AntreanItem[]);
      const rows = (resData.data || []) as ReservasiItem[];
      setPendingRows(rows.filter((x) => x.status_pembayaran === 'Menunggu Verifikasi'));
      const produk = (katalogData.produk || []) as ProdukItem[];
      setLowStockProducts(
        produk
          .filter((p) => Number(p.stok) <= 5)
          .sort((a, b) => Number(a.stok) - Number(b.stok))
      );
      setLastUpdated(new Date());
    } catch (err) {
      setError(String((err as Error).message || err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
    const socket = getSocket();
    const handleLiveUpdate = () => void loadDashboard(true);
    socket.on('antrean:updated', handleLiveUpdate);
    socket.on('booking:updated', handleLiveUpdate);
    const intervalId = window.setInterval(handleLiveUpdate, 30000);
    return () => {
      window.clearInterval(intervalId);
      socket.off('antrean:updated', handleLiveUpdate);
      socket.off('booking:updated', handleLiveUpdate);
    };
  }, []);

  const isActiveQueue = (s: AntreanItem['status_antrean']) =>
    s === 'Menunggu' || s === 'Dipanggil' || s === 'Sedang Dilayani';

  const medisActive = medisList.filter((a) => isActiveQueue(a.status_antrean));
  const medisDone = medisList.filter((a) => a.status_antrean === 'Selesai').length;
  const groomingActive = groomingList.filter((a) => isActiveQueue(a.status_antrean));
  const groomingDone = groomingList.filter((a) => a.status_antrean === 'Selesai').length;
  const pendingVerifikasi = pendingRows.length;

  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const updatedTimeLabel = lastUpdated
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
        .format(lastUpdated)
        .replace(':', '.')
    : null;

  const priority =
    isAdmin && pendingVerifikasi > 0
      ? {
          tone: 'is-urgent',
          eyebrow: 'Perlu tindakan segera',
          title: `${pendingVerifikasi} transfer menunggu verifikasi`,
          desc: 'Cek kecocokan bukti bayar agar jadwal kunjungan bisa diproses.',
          cta: 'Cek Verifikasi',
          to: '/admin/verifikasi-bayar',
        }
      : medisActive.length > 0
        ? {
            tone: 'is-medis',
            eyebrow: 'Prioritas antrean',
            title: `${medisActive.length} antrean Poli Medis (DR) aktif`,
            desc: 'Lanjutkan pemeriksaan di meja drh. Marzha.',
            cta: 'Buka Meja Dokter',
            to: '/admin/dokter',
          }
        : groomingActive.length > 0
          ? {
              tone: 'is-grooming',
              eyebrow: 'Prioritas antrean',
              title: `${groomingActive.length} antrean Grooming (GR) aktif`,
              desc: 'Pantau dan panggil nomor grooming berikutnya.',
              cta: 'Kelola Antrean',
              to: isAdmin ? '/admin/antrean' : '/admin/antrean-live',
            }
          : lowStockProducts.length > 0
            ? {
                tone: 'is-warn',
                eyebrow: 'Pengingat stok',
                title: `${lowStockProducts.length} produk stok menipis (≤ 5)`,
                desc: 'Periksa persediaan pet shop agar tidak kehabisan di kasir.',
                cta: 'Cek Master Produk',
                to: '/admin/master',
              }
            : {
                tone: 'is-calm',
                eyebrow: 'Status operasional',
                title: 'Semua antrean & verifikasi aman',
                desc: 'Belum ada pembayaran tertunda maupun antrean aktif saat ini.',
                cta: 'Buka Antrean Live',
                to: '/admin/antrean-live',
              };

  const actionItems = [
    ...(isAdmin
      ? pendingRows.slice(0, 3).map((r) => ({
          key: `pay-${r.id_reservasi}`,
          icon: 'pay' as const,
          title: `${r.kode_booking} · ${r.nama_hewan}`,
          meta: r.nama_pelanggan
            ? `${r.nama_pelanggan} · ${r.nama_layanan}`
            : r.nama_layanan,
          badge: 'Verifikasi',
          to: `/admin/verifikasi-bayar?kode=${encodeURIComponent(r.kode_booking)}`,
        }))
      : []),
    ...medisActive.slice(0, 2).map((a) => ({
      key: `dr-${a.id_antrean}`,
      icon: 'medis' as const,
      title: `Antrean ${a.nomor_antrean} · Poli Medis`,
      meta: `Status: ${a.status_antrean}`,
      badge: a.status_antrean,
      to: `/admin/dokter?antrean=${encodeURIComponent(a.nomor_antrean)}`,
    })),
    ...groomingActive.slice(0, 2).map((a) => ({
      key: `gr-${a.id_antrean}`,
      icon: 'grooming' as const,
      title: `Antrean ${a.nomor_antrean} · Grooming`,
      meta: `Status: ${a.status_antrean}`,
      badge: a.status_antrean,
      to: isAdmin
        ? `/admin/antrean?antrean=${encodeURIComponent(a.nomor_antrean)}`
        : `/admin/antrean-live?antrean=${encodeURIComponent(a.nomor_antrean)}`,
    })),
  ].slice(0, 4);

  const firstName = user?.nama_lengkap || 'Tim Klinik';

  return (
    <div className="adm-dash">
      <header className="adm-dash__header">
        <div>
          <p className="adm-dash__date">{todayLabel}</p>
          <h1 className="adm-dash__title">Halo, {firstName}</h1>
        </div>
        <div className="adm-dash__header-actions">
          <span className="adm-dash__live-pill" aria-live="polite">
            <span className="adm-dash__live-dot" aria-hidden="true" />
            <span>{updatedTimeLabel ? `Live · ${updatedTimeLabel} WIB` : 'Live'}</span>
          </span>
          <button
            type="button"
            className="btn-secondary adm-dash__refresh-btn"
            onClick={() => void loadDashboard(true)}
            disabled={refreshing}
            aria-label="Muat ulang ringkasan dasbor"
          >
            <RefreshCw size={15} className={refreshing ? 'adm-dash__spin' : ''} aria-hidden="true" />
            <span>Segarkan</span>
          </button>
        </div>
      </header>

      {error && <div className="alert alert-danger">{error}</div>}

      <section className={`adm-dash__priority ${priority.tone}`} aria-label="Prioritas operasional">
        <div className="adm-dash__priority-copy">
          <span className="adm-dash__priority-eyebrow">{priority.eyebrow}</span>
          <h2>{priority.title}</h2>
          <p>{priority.desc}</p>
        </div>
        <Link to={priority.to} className="adm-dash__priority-cta">
          <span>{priority.cta}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </section>

      <div className="adm-dash__kpi-grid" aria-busy={loading}>
        {isAdmin && (
          <Link to="/admin/verifikasi-bayar" className="adm-dash__kpi adm-dash__kpi--amber">
            <div className="adm-dash__kpi-top">
              <span className="adm-dash__kpi-icon" aria-hidden="true">
                <ShieldCheck size={18} />
              </span>
              <span className="adm-dash__kpi-value tabular">{loading ? '–' : pendingVerifikasi}</span>
            </div>
            <div className="adm-dash__kpi-label">Verifikasi Transfer</div>
            <div className="adm-dash__kpi-sub">
              {pendingVerifikasi > 0 ? 'Perlu dicek sekarang' : 'Tidak ada pending'}
            </div>
          </Link>
        )}

        <Link to="/admin/dokter" className="adm-dash__kpi adm-dash__kpi--pink">
          <div className="adm-dash__kpi-top">
            <span className="adm-dash__kpi-icon" aria-hidden="true">
              <Stethoscope size={18} />
            </span>
            <span className="adm-dash__kpi-value tabular">{loading ? '–' : medisActive.length}</span>
          </div>
          <div className="adm-dash__kpi-label">Poli Medis (DR)</div>
          <div className="adm-dash__kpi-sub">
            {medisDone} selesai · {medisList.length} total
          </div>
        </Link>

        <Link
          to={isAdmin ? '/admin/antrean' : '/admin/antrean-live'}
          className="adm-dash__kpi adm-dash__kpi--blue"
        >
          <div className="adm-dash__kpi-top">
            <span className="adm-dash__kpi-icon" aria-hidden="true">
              <Scissors size={18} />
            </span>
            <span className="adm-dash__kpi-value tabular">{loading ? '–' : groomingActive.length}</span>
          </div>
          <div className="adm-dash__kpi-label">Grooming (GR)</div>
          <div className="adm-dash__kpi-sub">
            {groomingDone} selesai · {groomingList.length} total
          </div>
        </Link>

        <Link to="/admin/master" className="adm-dash__kpi adm-dash__kpi--slate">
          <div className="adm-dash__kpi-top">
            <span className="adm-dash__kpi-icon" aria-hidden="true">
              <Package size={18} />
            </span>
            <span className="adm-dash__kpi-value tabular">{loading ? '–' : lowStockProducts.length}</span>
          </div>
          <div className="adm-dash__kpi-label">Stok Menipis</div>
          <div className="adm-dash__kpi-sub">
            {lowStockProducts.length > 0 ? 'Produk stok ≤ 5' : 'Semua stok aman'}
          </div>
        </Link>
      </div>

      <div className="adm-dash__split">
        <section className="card adm-dash__panel">
          <div className="adm-dash__panel-head">
            <h2 className="adm-dash__panel-title">Perlu Ditangani</h2>
            <span className="adm-dash__count-badge tabular">{actionItems.length}</span>
          </div>

          {actionItems.length === 0 ? (
            <div className="adm-dash__empty">
              <CheckCircle2 size={20} aria-hidden="true" />
              <span>Tidak ada antrean atau pembayaran tertunda saat ini.</span>
            </div>
          ) : (
            <div className="adm-dash__list">
              {actionItems.map((item) => (
                <Link key={item.key} to={item.to} className="adm-dash__list-item">
                  <span className={`adm-dash__list-icon is-${item.icon}`} aria-hidden="true">
                    {item.icon === 'pay' && <ShieldCheck size={16} />}
                    {item.icon === 'medis' && <Stethoscope size={16} />}
                    {item.icon === 'grooming' && <Scissors size={16} />}
                  </span>
                  <div className="adm-dash__list-info">
                    <strong>{item.title}</strong>
                    <span>{item.meta}</span>
                  </div>
                  <span className={`adm-dash__status-pill is-${item.icon}`}>{item.badge}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="adm-dash__side-col">
          <section className="card adm-dash__panel">
            <div className="adm-dash__panel-head">
              <h2 className="adm-dash__panel-title">Aksi Cepat</h2>
            </div>
            <div className="adm-dash__quick-grid">
              {isAdmin && (
                <Link to="/admin/verifikasi-bayar" className="adm-dash__quick-btn">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>Verifikasi Bayar</span>
                </Link>
              )}
              <Link to={isAdmin ? '/admin/antrean' : '/admin/antrean-live'} className="adm-dash__quick-btn">
                <Ticket size={18} aria-hidden="true" />
                <span>Kelola Antrean</span>
              </Link>
              <Link to="/admin/dokter" className="adm-dash__quick-btn">
                <Stethoscope size={18} aria-hidden="true" />
                <span>Meja Dokter</span>
              </Link>
              <Link to="/admin/kasir" className="adm-dash__quick-btn">
                <ShoppingBag size={18} aria-hidden="true" />
                <span>Kasir Toko</span>
              </Link>
            </div>
          </section>

          {lowStockProducts.length > 0 && (
            <section className="card adm-dash__panel adm-dash__panel--warn">
              <div className="adm-dash__panel-head">
                <h2 className="adm-dash__panel-title">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>Stok Hampir Habis</span>
                </h2>
                <Link to="/admin/master" className="adm-dash__panel-link">
                  Kelola
                </Link>
              </div>
              <div className="adm-dash__stock-list">
                {lowStockProducts.slice(0, 3).map((p) => (
                  <div key={p.id_produk} className="adm-dash__stock-row">
                    <span>{p.nama_produk}</span>
                    <strong className="tabular">
                      {p.stok} {p.satuan}
                    </strong>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminKelolaProfilPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [bankList, setBankList] = useState<BankAccountItem[]>([]);
  const [ewalletList, setEwalletList] = useState<EwalletAccountItem[]>([]);
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const qrisInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const applySettings = (loaded: PaymentSettings) => {
    setSettings(loaded);
    setBankList(getBankList(loaded));
    setEwalletList(getEwalletList(loaded));
  };

  const loadSettings = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/payment-settings', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal memuat informasi pembayaran.');
      applySettings(data.data as PaymentSettings);
    } catch (loadError) {
      setError((loadError as Error).message || 'Gagal memuat informasi pembayaran.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  useEffect(() => {
    if (!qrisFile) {
      setPreviewUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(qrisFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [qrisFile]);

  const updateBank = (index: number, field: keyof Omit<BankAccountItem, 'is_utama'>, value: string) => {
    setBankList((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const setPrimaryBank = (index: number) => {
    setBankList((prev) => prev.map((item, i) => ({ ...item, is_utama: i === index })));
  };

  const addBank = () => {
    if (bankList.length >= 15) return;
    setBankList((prev) => [
      ...prev,
      { nama_bank: '', nomor_rekening: '', atas_nama: prev[0]?.atas_nama || '', is_utama: prev.length === 0 },
    ]);
  };

  const removeBank = (index: number) => {
    setBankList((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== index);
      if (!next.some((b) => b.is_utama)) next[0] = { ...next[0], is_utama: true };
      return next;
    });
  };

  const updateEwallet = (index: number, field: keyof Omit<EwalletAccountItem, 'is_utama'>, value: string) => {
    setEwalletList((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const setPrimaryEwallet = (index: number) => {
    setEwalletList((prev) => prev.map((item, i) => ({ ...item, is_utama: i === index })));
  };

  const addEwallet = () => {
    if (ewalletList.length >= 15) return;
    setEwalletList((prev) => [
      ...prev,
      {
        nama_ewallet: '',
        nomor_ewallet: '',
        atas_nama_ewallet: prev[0]?.atas_nama_ewallet || '',
        is_utama: prev.length === 0,
      },
    ]);
  };

  const removeEwallet = (index: number) => {
    setEwalletList((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== index);
      if (!next.some((e) => e.is_utama)) next[0] = { ...next[0], is_utama: true };
      return next;
    });
  };

  const handleQrisChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0] || null;
    setError('');
    if (selectedFile && !['image/jpeg', 'image/png', 'image/webp'].includes(selectedFile.type)) {
      event.target.value = '';
      setQrisFile(null);
      setError('Pilih QRIS berformat JPG, PNG, atau WEBP.');
      return;
    }
    if (selectedFile && selectedFile.size > 5 * 1024 * 1024) {
      event.target.value = '';
      setQrisFile(null);
      setError('Ukuran gambar QRIS maksimal 5 MB.');
      return;
    }
    setQrisFile(selectedFile);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError('');

    const primaryBank = bankList.find((b) => b.is_utama) || bankList[0];
    const primaryEwallet = ewalletList.find((e) => e.is_utama) || ewalletList[0];

    try {
      const formData = new FormData();
      formData.append('nama_bank', primaryBank.nama_bank);
      formData.append('nomor_rekening', primaryBank.nomor_rekening);
      formData.append('atas_nama', primaryBank.atas_nama);
      formData.append('nama_ewallet', primaryEwallet.nama_ewallet);
      formData.append('nomor_ewallet', primaryEwallet.nomor_ewallet);
      formData.append('atas_nama_ewallet', primaryEwallet.atas_nama_ewallet);
      formData.append('daftar_bank', JSON.stringify(bankList));
      formData.append('daftar_ewallet', JSON.stringify(ewalletList));
      if (qrisFile) formData.append('qris_image', qrisFile);

      const res = await fetch('/api/admin/payment-settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal menyimpan informasi pembayaran.');
      applySettings(data.data as PaymentSettings);
      setQrisFile(null);
      if (qrisInputRef.current) qrisInputRef.current.value = '';
      notify('success', data.message || 'Informasi pembayaran berhasil diperbarui.');
    } catch (saveError) {
      setError((saveError as Error).message || 'Gagal menyimpan informasi pembayaran.');
    } finally {
      setSaving(false);
    }
  };

  const primaryBankPreview = bankList.find((b) => b.is_utama) || bankList[0];
  const primaryEwalletPreview = ewalletList.find((e) => e.is_utama) || ewalletList[0];

  return (
    <div className="payset-page">
      <header className="page-header">
        <h1 className="page-title">Pengaturan Pembayaran</h1>
        <p className="page-subtitle">
          Atur beberapa rekening bank, e-wallet, dan QRIS. Saat pelanggan memilih bank/e-wallet yang sama, sistem otomatis menampilkan akun yang sesuai; jika tidak ada, akan memakai akun <strong>Utama</strong>.
        </p>
      </header>

      <datalist id="payset-bank-presets">
        {BANK_PRESETS.map((bank) => (
          <option key={bank} value={bank} />
        ))}
      </datalist>
      <datalist id="payset-ewallet-presets">
        {EWALLET_PRESETS.map((wallet) => (
          <option key={wallet} value={wallet} />
        ))}
      </datalist>

      {loading && <div className="alert alert-info" role="status">Memuat informasi pembayaran...</div>}
      {error && (
        <div className="alert alert-danger" role="alert">
          <p>{error}</p>
          {!settings && <button type="button" className="btn-secondary" onClick={() => void loadSettings()}>Coba lagi</button>}
        </div>
      )}

      {settings && (
        <form className="payset-layout" onSubmit={handleSubmit}>
          <div className="card admin-payment-settings payset-main">
            {/* Rekening Bank */}
            <section className="admin-payment-settings__section" aria-labelledby="payment-bank-title">
              <div className="payset-section-head">
                <div>
                  <h2 id="payment-bank-title" className="admin-payment-settings__section-title">
                    <Landmark size={20} aria-hidden="true" />
                    Rekening Bank ({bankList.length})
                  </h2>
                  <p className="payset-section-desc">Tambahkan beberapa bank (mis. BRI, BSI, BCA). Akun <strong>Utama</strong> dipakai jika bank pelanggan tidak terdaftar.</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary payset-add-btn"
                  onClick={addBank}
                  disabled={bankList.length >= 15}
                >
                  <Plus size={15} aria-hidden="true" />
                  Tambah Bank
                </button>
              </div>

              <div className="payset-account-list">
                {bankList.map((bank, index) => (
                  <div key={`bank-${index}`} className={`payset-account-card ${bank.is_utama ? 'is-primary' : ''}`}>
                    <div className="payset-account-card__head">
                      <button
                        type="button"
                        className={`payset-primary-btn ${bank.is_utama ? 'is-active' : ''}`}
                        onClick={() => setPrimaryBank(index)}
                        aria-pressed={bank.is_utama}
                      >
                        {bank.is_utama ? '★ Rekening Utama' : 'Jadikan Utama'}
                      </button>
                      {bankList.length > 1 && (
                        <button
                          type="button"
                          className="payset-remove-btn"
                          onClick={() => removeBank(index)}
                          aria-label={`Hapus rekening ${bank.nama_bank || index + 1}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Hapus
                        </button>
                      )}
                    </div>
                    <div className="payset-grid-3">
                      <div className="form-field">
                        <label htmlFor={`payment-bank-name-${index}`}>Nama bank</label>
                        <input
                          id={`payment-bank-name-${index}`}
                          list="payset-bank-presets"
                          value={bank.nama_bank}
                          onChange={(event) => updateBank(index, 'nama_bank', event.target.value)}
                          placeholder="Contoh: Bank BRI / BSI"
                          maxLength={80}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`payment-bank-number-${index}`}>Nomor rekening</label>
                        <input
                          id={`payment-bank-number-${index}`}
                          inputMode="numeric"
                          value={bank.nomor_rekening}
                          onChange={(event) => updateBank(index, 'nomor_rekening', event.target.value)}
                          placeholder="Contoh: 1234567890"
                          maxLength={80}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`payment-bank-owner-${index}`}>Atas nama</label>
                        <input
                          id={`payment-bank-owner-${index}`}
                          value={bank.atas_nama}
                          onChange={(event) => updateBank(index, 'atas_nama', event.target.value)}
                          placeholder="Contoh: Kitten Pet Care"
                          maxLength={100}
                          required
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* E-Wallet */}
            <section className="admin-payment-settings__section" aria-labelledby="payment-wallet-title">
              <div className="payset-section-head">
                <div>
                  <h2 id="payment-wallet-title" className="admin-payment-settings__section-title">
                    <Wallet size={20} aria-hidden="true" />
                    E-Wallet ({ewalletList.length})
                  </h2>
                  <p className="payset-section-desc">Tambahkan beberapa e-wallet (mis. DANA, GoPay, OVO). Akun <strong>Utama</strong> dipakai sebagai fallback.</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary payset-add-btn"
                  onClick={addEwallet}
                  disabled={ewalletList.length >= 15}
                >
                  <Plus size={15} aria-hidden="true" />
                  Tambah E-Wallet
                </button>
              </div>

              <div className="payset-account-list">
                {ewalletList.map((wallet, index) => (
                  <div key={`ewallet-${index}`} className={`payset-account-card ${wallet.is_utama ? 'is-primary' : ''}`}>
                    <div className="payset-account-card__head">
                      <button
                        type="button"
                        className={`payset-primary-btn ${wallet.is_utama ? 'is-active' : ''}`}
                        onClick={() => setPrimaryEwallet(index)}
                        aria-pressed={wallet.is_utama}
                      >
                        {wallet.is_utama ? '★ E-Wallet Utama' : 'Jadikan Utama'}
                      </button>
                      {ewalletList.length > 1 && (
                        <button
                          type="button"
                          className="payset-remove-btn"
                          onClick={() => removeEwallet(index)}
                          aria-label={`Hapus e-wallet ${wallet.nama_ewallet || index + 1}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Hapus
                        </button>
                      )}
                    </div>
                    <div className="payset-grid-3">
                      <div className="form-field">
                        <label htmlFor={`payment-wallet-name-${index}`}>Nama layanan</label>
                        <input
                          id={`payment-wallet-name-${index}`}
                          list="payset-ewallet-presets"
                          value={wallet.nama_ewallet}
                          onChange={(event) => updateEwallet(index, 'nama_ewallet', event.target.value)}
                          placeholder="Contoh: DANA / GoPay"
                          maxLength={40}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`payment-wallet-number-${index}`}>Nomor akun</label>
                        <input
                          id={`payment-wallet-number-${index}`}
                          type="tel"
                          inputMode="tel"
                          value={wallet.nomor_ewallet}
                          onChange={(event) => updateEwallet(index, 'nomor_ewallet', event.target.value)}
                          placeholder="Contoh: 081234567890"
                          maxLength={80}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`payment-wallet-owner-${index}`}>Atas nama</label>
                        <input
                          id={`payment-wallet-owner-${index}`}
                          value={wallet.atas_nama_ewallet}
                          onChange={(event) => updateEwallet(index, 'atas_nama_ewallet', event.target.value)}
                          placeholder="Contoh: Kitten Pet Care"
                          maxLength={100}
                          required
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* QRIS Klinik */}
            <section className="admin-payment-settings__section" aria-labelledby="payment-qris-title">
              <h2 id="payment-qris-title" className="admin-payment-settings__section-title">
                <QrCode size={20} aria-hidden="true" />
                QRIS Klinik
              </h2>
              <div className="payset-qris-grid">
                <div className="form-field">
                  <label htmlFor="payment-qris-file">Upload / Ganti Gambar QRIS</label>
                  <ImageDropzone
                    id="payment-qris-file"
                    inputRef={qrisInputRef}
                    file={qrisFile}
                    onFileSelect={setQrisFile}
                    onError={setError}
                    title="Pilih atau seret gambar QRIS ke sini"
                    hint="Format JPG, PNG, atau WEBP · maks. 5 MB"
                    removeLabel="Batalkan pilihan baru"
                    showPreview={false}
                    compact
                    disabled={saving || loading}
                  />
                </div>
                <div className="payset-qris-preview-box">
                  {previewUrl || settings.qris_image_url ? (
                    <img
                      className="admin-payment-settings__qris-preview"
                      src={previewUrl || settings.qris_image_url || ''}
                      alt="Pratinjau gambar QRIS klinik"
                      width="180"
                      height="180"
                    />
                  ) : (
                    <div className="payset-qris-empty">
                      <QrCode size={32} aria-hidden="true" />
                      <span>Belum ada QRIS</span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <div className="payset-form-footer">
              <button type="submit" className="btn-primary payset-save-btn" disabled={saving || loading}>
                {saving ? 'Menyimpan...' : 'Simpan Informasi Pembayaran'}
              </button>
            </div>
          </div>

          {/* Live Preview Pelanggan */}
          <aside className="card payset-preview" aria-label="Pratinjau di halaman pelanggan">
            <h2 className="payset-preview__title">Pratinjau Pelanggan</h2>
            <p className="payset-preview__sub">Akun utama yang ditampilkan jika bank/e-wallet pelanggan berbeda:</p>
            <div className="payset-preview__box">
              <span className="payset-preview__label">Bank Utama</span>
              <strong>{primaryBankPreview?.nama_bank || '-'}</strong>
              <span className="tabular-nums">{primaryBankPreview?.nomor_rekening || '-'}</span>
              <small>a.n. {primaryBankPreview?.atas_nama || '-'}</small>
            </div>
            <div className="payset-preview__box">
              <span className="payset-preview__label">E-Wallet Utama</span>
              <strong>{primaryEwalletPreview?.nama_ewallet || '-'}</strong>
              <span className="tabular-nums">{primaryEwalletPreview?.nomor_ewallet || '-'}</span>
              <small>a.n. {primaryEwalletPreview?.atas_nama_ewallet || '-'}</small>
            </div>
            {bankList.length > 1 && (
              <p className="payset-preview__hint">
                + {bankList.length - 1} bank tambahan aktif untuk pencocokan otomatis.
              </p>
            )}
            {ewalletList.length > 1 && (
              <p className="payset-preview__hint">
                + {ewalletList.length - 1} e-wallet tambahan aktif untuk pencocokan otomatis.
              </p>
            )}
          </aside>
        </form>
      )}
    </div>
  );
}

// WF-11: Verifikasi Pembayaran Transfer Side-by-Side (/admin/verifikasi-bayar)
interface SlotConflictState {
  message: string;
  bookings: string[];
}

export function AdminVerifikasiPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetKode = (searchParams.get('kode') || '').trim();
  const openedKodeRef = useRef<string>('');
  const [rows, setRows] = useState<ReservasiItem[]>([]);
  const [scheduleChanges, setScheduleChanges] = useState<PerubahanJadwalItem[]>([]);
  const [scheduleChangesLoading, setScheduleChangesLoading] = useState(true);
  const [scheduleChangesError, setScheduleChangesError] = useState('');
  const [scheduleChangeDecision, setScheduleChangeDecision] = useState<{
    item: PerubahanJadwalItem;
    decision: 'Disetujui' | 'Ditolak';
  } | null>(null);
  const [scheduleChangeReason, setScheduleChangeReason] = useState('');
  const [scheduleChangeDecisionError, setScheduleChangeDecisionError] = useState('');
  const [scheduleChangeSubmitting, setScheduleChangeSubmitting] = useState(false);
  const scheduleChangeReasonRef = useRef<HTMLTextAreaElement>(null);
  const [selected, setSelected] = useState<ReservasiItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Menunggu Verifikasi' | 'Lunas' | 'Ditolak' | 'Dibatalkan'>('all');
  const [alasan, setAlasan] = useState('');
  const [decision, setDecision] = useState<'Lunas' | 'Ditolak' | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ReservasiItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [slotConflict, setSlotConflict] = useState<SlotConflictState | null>(null);
  const [slotActionLoading, setSlotActionLoading] = useState<'verify' | 'contact' | null>(null);
  const rejectionReasonRef = useRef<HTMLInputElement>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadScheduleChanges = async (initial = false) => {
    setScheduleChangesError('');
    if (initial) setScheduleChangesLoading(true);
    try {
      const res = await fetch('/api/admin/perubahan-jadwal', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal memuat permintaan perubahan jadwal.');
      setScheduleChanges(data.data || []);
    } catch (loadError) {
      setScheduleChangesError(
        loadError instanceof Error ? loadError.message : 'Gagal memuat permintaan perubahan jadwal.'
      );
    } finally {
      setScheduleChangesLoading(false);
    }
  };

  const loadData = async () => {
    setError('');
    try {
      const res = await fetch('/api/admin/reservasi', { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat daftar verifikasi pembayaran.');
      const data = (await res.json()).data || [];
      setRows(data);
      setSelected((prev) => {
        if (!prev) return null;
        return data.find((r: ReservasiItem) => r.id_reservasi === prev.id_reservasi) || null;
      });
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    void loadScheduleChanges(true);
    const socket = getSocket();
    const reloadBookings = () => {
      void loadData();
      void loadScheduleChanges();
    };
    const intervalId = window.setInterval(() => void loadScheduleChanges(), 15000);
    socket.on('booking:updated', reloadBookings);
    return () => {
      window.clearInterval(intervalId);
      socket.off('booking:updated', reloadBookings);
    };
  }, []);

  useEffect(() => {
    if (!targetKode || rows.length === 0 || openedKodeRef.current === targetKode) return;
    const match = rows.find((r) => r.kode_booking.toLowerCase() === targetKode.toLowerCase());
    if (!match) return;
    openedKodeRef.current = targetKode;
    setSelected(match);
    setDetailOpen(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('kode');
      return next;
    }, { replace: true });
  }, [targetKode, rows, setSearchParams]);

  const confirmScheduleChangeDecision = async () => {
    if (!scheduleChangeDecision) return;
    if (scheduleChangeDecision.decision === 'Ditolak' && !scheduleChangeReason.trim()) {
      setScheduleChangeDecisionError('Tuliskan alasan agar pelanggan tahu jadwal awalnya tetap berlaku.');
      return;
    }
    setScheduleChangeSubmitting(true);
    setScheduleChangeDecisionError('');
    try {
      const res = await fetch(
        `/api/admin/perubahan-jadwal/${scheduleChangeDecision.item.id_perubahan_jadwal}/verifikasi`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            keputusan: scheduleChangeDecision.decision,
            alasan_penolakan: scheduleChangeReason,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Keputusan perubahan jadwal belum berhasil disimpan.');
      notify('success', data.message || 'Keputusan perubahan jadwal berhasil disimpan.');
      setScheduleChangeDecision(null);
      setScheduleChangeReason('');
      await Promise.all([loadScheduleChanges(), loadData()]);
    } catch (decisionError) {
      setScheduleChangeDecisionError(
        decisionError instanceof Error ? decisionError.message : 'Keputusan perubahan jadwal belum berhasil disimpan.'
      );
    } finally {
      setScheduleChangeSubmitting(false);
    }
  };

  const handleDecision = async (keputusan: 'Lunas' | 'Ditolak', lanjutMeskiBentrok = false) => {
    if (!selected) return;
    const res = await fetch(`/api/admin/reservasi/${selected.id_reservasi}/verifikasi`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        keputusan,
        alasan_penolakan: alasan,
        lanjut_meski_bentrok: lanjutMeskiBentrok,
      }),
    });
    const data = (await res.json()) as {
      message?: string;
      code?: string;
      konflik?: string[];
    };
    if (!res.ok && data.code === 'SLOT_CONFLICT') {
      return {
        conflict: {
          message: data.message || 'Slot ini sudah digunakan reservasi lain.',
          bookings: data.konflik || [],
        },
      };
    }
    if (!res.ok) throw new Error(data.message || 'Keputusan pembayaran belum berhasil disimpan.');
    notify('success', data.message || 'Status pembayaran berhasil diperbarui.');
    setAlasan('');
    await loadData();
    return { conflict: null };
  };

  const confirmDecision = async () => {
    if (!selected || !decision) return;
    if (decision === 'Ditolak' && !alasan.trim()) {
      setDecisionError('Tuliskan alasan penolakan agar pelanggan tahu hal yang perlu diperbaiki.');
      return;
    }

    setDecisionLoading(true);
    setDecisionError('');
    setError('');
    try {
      const result = await handleDecision(decision);
      if (result?.conflict) setSlotConflict(result.conflict);
      setDecision(null);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Keputusan pembayaran belum berhasil disimpan.');
    } finally {
      setDecisionLoading(false);
    }
  };

  const lanjutkanVerifikasiBentrok = async () => {
    if (!selected) return;
    setDecisionLoading(true);
    setSlotActionLoading('verify');
    setDecisionError('');
    try {
      const result = await handleDecision('Lunas', true);
      if (result?.conflict) {
        setSlotConflict(result.conflict);
        return;
      }
      setSlotConflict(null);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Verifikasi belum berhasil disimpan.');
    } finally {
      setDecisionLoading(false);
      setSlotActionLoading(null);
    }
  };

  const hubungiPelangganBentrok = async () => {
    if (!selected) return;
    setDecisionLoading(true);
    setSlotActionLoading('contact');
    setDecisionError('');
    try {
      const res = await fetch(`/api/admin/reservasi/${selected.id_reservasi}/verifikasi`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action: 'hubungi_pelanggan' }),
      });
      const data = (await res.json()) as {
        message?: string;
        code?: string;
        no_telepon?: string | null;
        pesan_whatsapp?: string;
      };
      if (res.status === 409 && data.code === 'SLOT_CONFLICT_RESOLVED') {
        notify('info', data.message || 'Slot tidak lagi bentrok. Periksa kembali sebelum melanjutkan.');
        setSlotConflict(null);
        return;
      }
      if (!res.ok) throw new Error(data.message || 'Notifikasi jadwal belum berhasil dikirim.');

      setSlotConflict(null);
      const waLink = tautanWhatsApp(data.no_telepon, data.pesan_whatsapp || '');
      if (waLink) {
        window.location.assign(waLink);
      } else {
        notify('info', 'Notifikasi jadwal terkirim, tetapi nomor WhatsApp pelanggan tidak tersedia atau tidak valid.');
      }
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Notifikasi jadwal belum berhasil dikirim.');
    } finally {
      setDecisionLoading(false);
      setSlotActionLoading(null);
    }
  };

  const submitCancelBookingAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cancelTarget) return;
    if (cancelReason.trim().length < 3) {
      setCancelError('Alasan pembatalan wajib diisi minimal 3 karakter.');
      return;
    }
    setCancelSubmitting(true);
    setCancelError('');
    try {
      const res = await fetch(`/api/admin/reservasi/${cancelTarget.id_reservasi}/batal`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ alasan: cancelReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal membatalkan booking.');
      notify('success', data.message || 'Booking dibatalkan.');
      setCancelTarget(null);
      setCancelReason('');
      setDetailOpen(false);
      await loadData();
      await loadScheduleChanges();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Gagal membatalkan booking.');
    } finally {
      setCancelSubmitting(false);
    }
  };

  const countPending = rows.filter((r) => r.status_pembayaran === 'Menunggu Verifikasi').length;
  const countLunas = rows.filter((r) => r.status_pembayaran === 'Lunas').length;
  const countDitolak = rows.filter((r) => r.status_pembayaran === 'Ditolak').length;
  const countDibatalkan = rows.filter((r) => r.status_pembayaran === 'Dibatalkan' || r.status_pembayaran === 'Kadaluarsa').length;
  const filteredRows =
    statusFilter === 'all'
      ? rows
      : statusFilter === 'Dibatalkan'
        ? rows.filter((r) => r.status_pembayaran === 'Dibatalkan' || r.status_pembayaran === 'Kadaluarsa')
        : rows.filter((r) => r.status_pembayaran === statusFilter);

  const badgeTone = (status: string) => {
    if (status === 'Lunas') return 'badge-success';
    if (status === 'Menunggu Verifikasi') return 'verif-badge--pending';
    if (status === 'Ditolak') return 'badge-danger';
    return 'verif-badge--neutral';
  };

  const nominalMatch =
    selected && selected.nominal_transfer != null
      ? Number(selected.nominal_transfer) === Number(selected.total_biaya)
      : null;

  return (
    <div className="verif-page">
      <div className="page-header">
        <h1 className="page-title">Verifikasi Pembayaran Transfer</h1>
        <p className="page-subtitle">
          Periksa bukti transfer dan pastikan nominal sesuai sebelum menyetujui booking.
        </p>
      </div>

      {loading && <div className="alert alert-info">Memuat data pengajuan verifikasi...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <section className="card">
        <div className="verif-card-head">
          <h2 className="card-title" style={{ marginBottom: 0 }}>
            Daftar Pengajuan Transfer ({filteredRows.length})
          </h2>
          <div className="verif-filter-row" role="tablist" aria-label="Filter status pembayaran">
            {(
              [
                { key: 'all', label: 'Semua', count: rows.length },
                { key: 'Menunggu Verifikasi', label: 'Menunggu', count: countPending },
                { key: 'Lunas', label: 'Lunas', count: countLunas },
                { key: 'Ditolak', label: 'Ditolak', count: countDitolak },
                { key: 'Dibatalkan', label: 'Dibatalkan', count: countDibatalkan },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.key}
                className={`verif-filter-chip ${statusFilter === tab.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.key)}
              >
                <span>{tab.label}</span>
                <span className="verif-filter-chip__count tabular">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        {!loading && filteredRows.length === 0 ? (
          <p className="page-subtitle" style={{ marginTop: '0.5rem' }}>
            Tidak ada pengajuan dengan status ini.
          </p>
        ) : (
          <div className="verif-list">
            {filteredRows.map((r) => {
              const isPending = r.status_pembayaran === 'Menunggu Verifikasi';
              return (
                <div className="list-row verif-row" key={r.id_reservasi}>
                  <div className="verif-row__info">
                    <div className="verif-row__top">
                      <strong className="verif-row__code">{r.kode_booking}</strong>
                      <span className={`badge ${badgeTone(r.status_pembayaran)}`}>
                        {r.status_pembayaran}
                      </span>
                    </div>
                    <div className="verif-row__meta">
                      {r.nama_pelanggan} ({r.nama_hewan}) · {r.nama_layanan}
                    </div>
                    <div className="verif-row__amount tabular">
                      Rp {Number(r.total_biaya).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={isPending ? 'btn-primary verif-row__btn' : 'btn-secondary verif-row__btn'}
                    onClick={() => {
                      setSelected(r);
                      setDetailOpen(true);
                    }}
                  >
                    {isPending ? 'Periksa' : 'Lihat'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={detailOpen && Boolean(selected)}
        onClose={() => setDetailOpen(false)}
        title={selected ? `Verifikasi ${selected.kode_booking}` : 'Detail Pembayaran'}
        description={selected ? `${selected.nama_pelanggan} · ${selected.nama_hewan}` : undefined}
        size="lg"
        footer={
          selected && selected.status_pembayaran === 'Menunggu Verifikasi' ? (
            <div className="modal-actions">
              <button
                type="button"
                className="modal-button modal-button--secondary"
                style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                onClick={() => {
                  setCancelReason('');
                  setCancelError('');
                  setCancelTarget(selected);
                }}
              >
                Batalkan Booking
              </button>
              <button
                type="button"
                className="modal-button modal-button--secondary"
                onClick={() => {
                  setAlasan('');
                  setDecisionError('');
                  setDecision('Ditolak');
                }}
              >
                Tolak Pembayaran
              </button>
              <button
                type="button"
                className="modal-button modal-button--primary"
                onClick={() => {
                  setDecisionError('');
                  setDecision('Lunas');
                }}
              >
                Setujui Lunas &amp; Terbit Tiket
              </button>
            </div>
          ) : selected && selected.status_pembayaran !== 'Dibatalkan' && selected.status_pembayaran !== 'Kadaluarsa' ? (
            <div className="modal-actions">
              <button
                type="button"
                className="modal-button modal-button--secondary"
                style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                onClick={() => {
                  setCancelReason('');
                  setCancelError('');
                  setCancelTarget(selected);
                }}
              >
                Batalkan Booking
              </button>
              <button
                type="button"
                className="modal-button modal-button--secondary"
                onClick={() => setDetailOpen(false)}
              >
                Tutup
              </button>
            </div>
          ) : (
            <div className="modal-actions">
              <button
                type="button"
                className="modal-button modal-button--secondary"
                onClick={() => setDetailOpen(false)}
              >
                Tutup
              </button>
            </div>
          )
        }
      >
        {selected && (
          <div className="verif-modal-grid">
            <div className="verif-modal-media">
              {selected.bukti_transfer ? (
                <>
                  <button
                    type="button"
                    className="lightbox-thumbnail-button lightbox-thumbnail-button--wide verif-proof-btn"
                    aria-label={`Perbesar bukti transfer ${selected.kode_booking}`}
                    onClick={() => setLightboxOpen(true)}
                  >
                    <ProtectedImage
                      src={selected.bukti_transfer}
                      alt={`Bukti transfer ${selected.kode_booking}`}
                      width="1200"
                      height="900"
                      style={{
                        width: '100%',
                        maxHeight: 300,
                        objectFit: 'contain',
                        borderRadius: 10,
                        border: '1px solid var(--color-border)',
                        background: '#f8fafc',
                      }}
                    />
                  </button>
                  <button
                    type="button"
                    className="verif-zoom-pill"
                    onClick={() => setLightboxOpen(true)}
                  >
                    <ZoomIn size={14} aria-hidden="true" />
                    <span>Perbesar bukti</span>
                  </button>
                </>
              ) : (
                <div className="alert alert-info">Pelanggan belum mengunggah foto bukti transfer.</div>
              )}
            </div>

            <div className="verif-modal-details">
              <div className="verif-modal-status">
                <span className={`badge ${badgeTone(selected.status_pembayaran)}`}>
                  {selected.status_pembayaran}
                </span>
                {nominalMatch === true && (
                  <span className="badge badge-success">Nominal cocok</span>
                )}
                {nominalMatch === false && (
                  <span className="badge badge-danger">Nominal berbeda</span>
                )}
              </div>

              <div className="list-row">
                <span>Pelanggan / Hewan</span>
                <strong>{selected.nama_pelanggan} ({selected.nama_hewan})</strong>
              </div>
              <div className="list-row">
                <span>Layanan</span>
                <strong>{selected.nama_layanan}</strong>
              </div>
              <div className="list-row">
                <span>Bank / Metode</span>
                <strong>{selected.bank_pengirim || '-'}</strong>
              </div>
              <div className="list-row">
                <span>Nominal Dilaporkan</span>
                <strong className="tabular">
                  {selected.nominal_transfer
                    ? `Rp ${Number(selected.nominal_transfer).toLocaleString('id-ID')}`
                    : '-'}
                </strong>
              </div>
              <div className="list-row">
                <span>Kewajiban Lunas 100%</span>
                <strong className="price-text tabular">
                  Rp {Number(selected.total_biaya).toLocaleString('id-ID')}
                </strong>
              </div>
            </div>
          </div>
        )}
      </Modal>
      <section className="card schedule-change-admin" aria-labelledby="schedule-change-admin-title">
        <div className="schedule-change-admin__heading">
          <div>
            <h2 id="schedule-change-admin-title" className="card-title">Perubahan Jadwal Booking</h2>
            <p className="page-subtitle">Bandingkan jadwal awal dan jadwal yang diajukan sebelum mengambil keputusan.</p>
          </div>
          <CalendarDays size={22} aria-hidden="true" />
        </div>
        {scheduleChangesLoading ? (
          <div className="alert alert-info" role="status">Memuat permintaan perubahan jadwal...</div>
        ) : scheduleChangesError ? (
          <div className="alert alert-danger" role="alert">
            <span>{scheduleChangesError}</span>
            <button type="button" className="btn-secondary" onClick={() => void loadScheduleChanges(true)}>
              Muat ulang
            </button>
          </div>
        ) : scheduleChanges.length === 0 ? (
          <p className="schedule-change-admin__empty">Belum ada perubahan jadwal yang menunggu pemeriksaan.</p>
        ) : (
          <div className="schedule-change-admin__list">
            {scheduleChanges.map((item) => {
              const labelJadwal = (tanggal: string, jam: string) =>
                `${new Date(`${String(tanggal).slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}, pukul ${formatJamPendek(jam)} WIB`;
              return (
                <article className="schedule-change-request" key={item.id_perubahan_jadwal}>
                  <header className="schedule-change-request__header">
                    <div>
                      <strong>{item.kode_booking}</strong>
                      <span>{item.nama_pelanggan} · {item.nama_hewan} · {item.nama_layanan}</span>
                    </div>
                    <span className="schedule-change-request__status">Menunggu verifikasi</span>
                  </header>
                  <div className="schedule-change-request__comparison">
                    <div>
                      <span>Jadwal awal</span>
                      <strong>{labelJadwal(item.tanggal_awal, item.jam_awal)}</strong>
                    </div>
                    <div>
                      <span>Jadwal yang diminta</span>
                      <strong>{labelJadwal(item.tanggal_baru, item.jam_baru)}</strong>
                    </div>
                  </div>
                  <div className="schedule-change-request__actions">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setScheduleChangeReason('');
                        setScheduleChangeDecisionError('');
                        setScheduleChangeDecision({ item, decision: 'Disetujui' });
                      }}
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      Setujui jadwal
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setScheduleChangeReason('');
                        setScheduleChangeDecisionError('');
                        setScheduleChangeDecision({ item, decision: 'Ditolak' });
                      }}
                    >
                      Tolak perubahan
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(decision)}
        title={decision === 'Ditolak' ? 'Tolak pembayaran ini?' : 'Setujui pembayaran?'}
        message={
          decision === 'Ditolak'
            ? `Pembayaran ${selected?.kode_booking || ''} akan ditolak. Pelanggan akan menerima notifikasi beserta alasan ini dan dapat mengunggah ulang bukti bayar tanpa membuat reservasi baru.`
            : `Pastikan pembayaran untuk booking ${selected?.kode_booking || ''} sesuai. Total yang akan disetujui: Rp ${Number(selected?.total_biaya || 0).toLocaleString('id-ID')}.`
        }
        confirmLabel={decision === 'Ditolak' ? 'Tolak Pembayaran' : 'Setujui & Terbitkan Tiket'}
        tone={decision === 'Ditolak' ? 'danger' : 'primary'}
        loading={decisionLoading}
        initialFocusRef={decision === 'Ditolak' ? rejectionReasonRef : undefined}
        onConfirm={confirmDecision}
        onClose={() => {
          setDecision(null);
          setDecisionError('');
        }}
      >
        {decision === 'Ditolak' && (
          <div className="form-field">
            <label htmlFor="alasan-tolak">Alasan Penolakan</label>
            <input
              ref={rejectionReasonRef}
              id="alasan-tolak"
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value);
                setDecisionError('');
              }}
            />
            {decisionError && <div className="alert alert-danger" role="alert">{decisionError}</div>}
          </div>
        )}
        {decision === 'Lunas' && decisionError && <div className="alert alert-danger" role="alert">{decisionError}</div>}
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(scheduleChangeDecision)}
        title={scheduleChangeDecision?.decision === 'Ditolak' ? 'Tolak perubahan jadwal?' : 'Setujui perubahan jadwal?'}
        message={
          scheduleChangeDecision
            ? `${scheduleChangeDecision.item.kode_booking}: ${scheduleChangeDecision.decision === 'Disetujui' ? 'jadwal booking dan antrean akan dipindahkan ke waktu baru.' : 'jadwal lama akan tetap berlaku.'}`
            : ''
        }
        confirmLabel={scheduleChangeDecision?.decision === 'Ditolak' ? 'Tolak perubahan' : 'Setujui jadwal'}
        tone={scheduleChangeDecision?.decision === 'Ditolak' ? 'danger' : 'primary'}
        loading={scheduleChangeSubmitting}
        initialFocusRef={scheduleChangeDecision?.decision === 'Ditolak' ? scheduleChangeReasonRef : undefined}
        onConfirm={confirmScheduleChangeDecision}
        onClose={() => {
          setScheduleChangeDecision(null);
          setScheduleChangeDecisionError('');
        }}
      >
        {scheduleChangeDecision?.decision === 'Ditolak' && (
          <div className="form-field">
            <label htmlFor="schedule-change-rejection-reason">Alasan penolakan</label>
            <textarea
              ref={scheduleChangeReasonRef}
              id="schedule-change-rejection-reason"
              rows={3}
              value={scheduleChangeReason}
              onChange={(event) => {
                setScheduleChangeReason(event.target.value);
                setScheduleChangeDecisionError('');
              }}
            />
            {scheduleChangeDecisionError && <div className="alert alert-danger" role="alert">{scheduleChangeDecisionError}</div>}
          </div>
        )}
        {scheduleChangeDecision?.decision === 'Disetujui' && scheduleChangeDecisionError && (
          <div className="alert alert-danger" role="alert">{scheduleChangeDecisionError}</div>
        )}
      </ConfirmDialog>
      <Modal
        open={Boolean(slotConflict)}
        title="Slot jadwal sudah terisi"
        description="Pembayaran ini belum disetujui. Pilih apakah akan tetap menerbitkan tiket atau menghubungi pelanggan."
        size="md"
        closeDisabled={decisionLoading}
        onClose={() => {
          setSlotConflict(null);
          setDecisionError('');
        }}
        footer={
          <div className="modal-actions">
            <button
              type="button"
              className="modal-button modal-button--secondary"
              onClick={() => {
                setSlotConflict(null);
                setDecisionError('');
              }}
              disabled={decisionLoading}
            >
              Batal
            </button>
            <button
              type="button"
              className="modal-button modal-button--secondary"
              onClick={() => void hubungiPelangganBentrok()}
              disabled={decisionLoading}
            >
              <MessageCircle size={16} aria-hidden="true" />
              {slotActionLoading === 'contact' ? 'Menghubungi...' : 'Hubungi pelanggan'}
            </button>
            <button
              type="button"
              className="modal-button modal-button--primary"
              onClick={() => void lanjutkanVerifikasiBentrok()}
              disabled={decisionLoading}
            >
              {slotActionLoading === 'verify' ? 'Memproses...' : 'Lanjut verifikasi'}
            </button>
          </div>
        }
      >
        {slotConflict && (
          <div>
            <p>{slotConflict.message}</p>
            {slotConflict.bookings.length > 0 && (
              <p>
                Sudah disetujui: <strong>{slotConflict.bookings.join(', ')}</strong>
              </p>
            )}
            {decisionError && <div className="alert alert-danger" role="alert">{decisionError}</div>}
          </div>
        )}
      </Modal>
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => {
          setCancelTarget(null);
          setCancelError('');
        }}
        title={cancelTarget ? `Batalkan Booking ${cancelTarget.kode_booking}` : 'Batalkan Booking'}
        description="Notifikasi pembatalan wajib akan langsung dikirim ke WhatsApp pelanggan."
        size="sm"
        closeDisabled={cancelSubmitting}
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
              Batal
            </button>
            <button
              type="submit"
              form="admin-cancel-booking-form"
              className="modal-button modal-button--primary"
              style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
              disabled={cancelSubmitting}
            >
              {cancelSubmitting ? 'Memproses...' : 'Konfirmasi Pembatalan'}
            </button>
          </div>
        }
      >
        <form id="admin-cancel-booking-form" className="schedule-change-form" onSubmit={(event) => void submitCancelBookingAdmin(event)}>
          {cancelTarget?.status_pembayaran === 'Lunas' && (
            <div className="alert alert-info" role="status">
              Booking ini sudah lunas. Membatalkan akan menonaktifkan tiket antrean terkait (bila belum dipanggil/dilayani) dan menginformasikan pelanggan untuk koordinasi refund/penjadwalan ulang.
            </div>
          )}
          <div className="form-field">
            <label htmlFor="admin-cancel-reason">Alasan pembatalan (wajib)</label>
            <textarea
              id="admin-cancel-reason"
              rows={3}
              maxLength={255}
              required
              placeholder="Contoh: Dokter sedang berhalangan, slot penuh, atau atas permintaan pelanggan via WA..."
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
            />
          </div>
          {cancelError && <div className="alert alert-danger" role="alert">{cancelError}</div>}
        </form>
      </Modal>
      <ImageLightbox
        open={lightboxOpen}
        src={selected?.bukti_transfer || null}
        alt={`Bukti transfer ${selected?.kode_booking || ''}`}
        caption={`Bukti transfer ${selected?.kode_booking || ''}`}
        protectedImage
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}

function tautanWhatsAppPemilik(nomorTelepon: string | null, nomorAntrean: string): string | null {
  const message = `Halo, nomor antrean ${nomorAntrean} sudah dipanggil beberapa kali. Apakah kamu masih berada di klinik?`;
  return tautanWhatsApp(nomorTelepon, message);
}

// WF-12: Kelola Antrean Dual Queue & Walk-In (/admin/antrean)
export function AdminAntreanPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [walkInOpen, setWalkInOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth > 760
  );
  const [medis, setMedis] = useState<AdminAntreanItem[]>([]);
  const [grooming, setGrooming] = useState<AdminAntreanItem[]>([]);
  const [hewanList, setHewanList] = useState<
    Array<{
      id_hewan: number;
      nama_hewan: string;
      jenis_hewan: string;
      nama_pemilik: string;
      no_telepon: string;
    }>
  >([]);
  const [selectedHewanId, setSelectedHewanId] = useState('');
  const [queueError, setQueueError] = useState('');
  const [animalError, setAnimalError] = useState('');
  const [queueLoading, setQueueLoading] = useState(true);
  const [animalsLoading, setAnimalsLoading] = useState(true);
  const [walkInLoading, setWalkInLoading] = useState<'medis' | 'grooming' | null>(null);
  const [busyQueueId, setBusyQueueId] = useState<number | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<Record<number, number>>({});
  const [clock, setClock] = useState(() => Date.now());
  const queueLoaded = useRef(false);

  const mulaiCooldown = (idAntrean: number, seconds: number) => {
    const now = Date.now();
    setClock(now);
    setCooldownUntil((current) => ({ ...current, [idAntrean]: now + seconds * 1000 }));
  };

  const loadAntrean = async () => {
    if (!queueLoaded.current) setQueueLoading(true);
    try {
      const res = await fetch('/api/admin/antrean', { headers: authHeaders() });
      const data = (await res.json()) as {
        medis?: AdminAntreanItem[];
        grooming?: AdminAntreanItem[];
        message?: string;
      };
      if (!res.ok) throw new Error(data.message || 'Antrean belum berhasil dimuat.');
      const medisItems = data.medis;
      const groomingItems = data.grooming;
      if (!Array.isArray(medisItems) || !Array.isArray(groomingItems)) {
        throw new Error('Data antrean belum dapat dibaca.');
      }

      setMedis(medisItems);
      setGrooming(groomingItems);
      const now = Date.now();
      setClock(now);
      setCooldownUntil((current) => {
        const next: Record<number, number> = {};
        Object.entries(current).forEach(([id, until]) => {
          if (until > now) next[Number(id)] = until;
        });
        [...medisItems, ...groomingItems].forEach((item) => {
          const seconds = Number(item.cooldown_sisa_detik) || 0;
          if (seconds > 0) {
            next[item.id_antrean] = Math.max(next[item.id_antrean] || 0, now + seconds * 1000);
          }
        });
        return next;
      });
      setQueueError('');
    } catch (error) {
      setQueueError(error instanceof Error ? error.message : 'Antrean belum berhasil dimuat.');
    } finally {
      queueLoaded.current = true;
      setQueueLoading(false);
    }
  };

  const loadHewan = async () => {
    try {
      const res = await fetch('/api/admin/hewan', { headers: authHeaders() });
      const data = (await res.json()) as { data?: typeof hewanList; message?: string };
      if (!res.ok) throw new Error(data.message || 'Data hewan belum berhasil dimuat.');
      setHewanList(data.data || []);
      setAnimalError('');
    } catch (error) {
      setAnimalError(error instanceof Error ? error.message : 'Data hewan belum berhasil dimuat.');
    } finally {
      setAnimalsLoading(false);
    }
  };

  useEffect(() => {
    void loadAntrean();
    void loadHewan();
    const socket = getSocket();
    const handleAntreanUpdated = () => void loadAntrean();
    socket.on('antrean:updated', handleAntreanUpdated);
    const intervalId = window.setInterval(() => void loadAntrean(), 10000);
    return () => {
      window.clearInterval(intervalId);
      socket.off('antrean:updated', handleAntreanUpdated);
    };
  }, []);

  const terbitWalkIn = async (jenis: 'medis' | 'grooming') => {
    if (jenis === 'medis' && !selectedHewanId) {
      notify('error', 'Pilih hewan terdaftar terlebih dahulu untuk menerbitkan tiket walk-in medis.');
      return;
    }
    setWalkInLoading(jenis);
    try {
      const res = await fetch('/api/antrean/walk-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          jenis_antrean: jenis,
          id_hewan: selectedHewanId ? Number(selectedHewanId) : null,
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) throw new Error(data.message || 'Tiket walk-in belum berhasil diterbitkan.');
      notify('success', data.message || 'Tiket antrean berhasil diterbitkan.');
      await loadAntrean();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Tiket walk-in belum berhasil diterbitkan.');
    } finally {
      setWalkInLoading(null);
    }
  };

  const ubahStatus = async (antrean: AdminAntreanItem, status_antrean: AntreanItem['status_antrean']) => {
    setBusyQueueId(antrean.id_antrean);
    try {
      const res = await fetch(`/api/antrean/${antrean.id_antrean}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ status_antrean }),
      });
      const data = (await res.json()) as {
        message?: string;
        notificationSent?: boolean;
        cooldown_sisa_detik?: number;
      };
      const cooldownSeconds = Number(data.cooldown_sisa_detik) || 0;
      if (res.status === 429 && cooldownSeconds > 0) {
        mulaiCooldown(antrean.id_antrean, cooldownSeconds);
      }
      if (!res.ok) throw new Error(data.message || 'Status antrean belum berhasil diperbarui.');

      if (status_antrean === 'Dipanggil' && cooldownSeconds > 0) {
        mulaiCooldown(antrean.id_antrean, cooldownSeconds);
      }
      notify(data.notificationSent ? 'success' : 'info', data.message || 'Status antrean berhasil diperbarui.');
      await loadAntrean();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Status antrean belum berhasil diperbarui.');
    } finally {
      setBusyQueueId(null);
    }
  };

  useEffect(() => {
    if (!Object.values(cooldownUntil).some((until) => until > Date.now())) return undefined;
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      setClock(now);
      setCooldownUntil((current) => {
        const next: Record<number, number> = {};
        Object.entries(current).forEach(([id, until]) => {
          if (until > now) next[Number(id)] = until;
        });
        return Object.keys(next).length === Object.keys(current).length ? current : next;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [cooldownUntil]);

  const renderQueueList = (
    list: AdminAntreanItem[],
    emptyTitle: string,
    emptyDescription: string
  ) =>
    list.length === 0 ? (
      <div className="admin-queue__empty">
        <PawPrint size={22} aria-hidden="true" />
        <p>{emptyTitle}</p>
        <span>{emptyDescription}</span>
      </div>
    ) : (
      <div className="admin-queue__tickets">
        {list.map((item) => {
          const cooldownSeconds = Math.max(
            0,
            Math.ceil(((cooldownUntil[item.id_antrean] || 0) - clock) / 1000)
          );
          const isOverdueActive =
            Boolean(item.is_terlambat) && item.status_antrean !== 'Selesai';
          const whatsappUrl = tautanWhatsAppPemilik(item.no_telepon_pemilik, item.nomor_antrean);
          const isBusy = busyQueueId === item.id_antrean;
          const canCall = item.status_antrean !== 'Sedang Dilayani' && item.status_antrean !== 'Selesai';
          const canServe = item.status_antrean === 'Menunggu' || item.status_antrean === 'Dipanggil';
          const canSkip = item.status_antrean === 'Menunggu' || item.status_antrean === 'Dipanggil';
          const canComplete = item.status_antrean === 'Sedang Dilayani';
          const callIsPrimary =
            item.status_antrean === 'Menunggu' || item.status_antrean === 'Dilewati';
          const serveIsPrimary = item.status_antrean === 'Dipanggil';
          const completeIsPrimary = item.status_antrean === 'Sedang Dilayani';

          return (
            <article className="admin-queue__ticket" key={item.id_antrean}>
              <header className="admin-queue__ticket-header">
                <div>
                  <div className="admin-queue__ticket-title">
                    <strong className="admin-queue__number">{item.nomor_antrean}</strong>
                    <span
                      className={`queue-source-badge ${item.id_reservasi ? 'is-booking' : 'is-walkin'}`}
                    >
                      {item.id_reservasi ? 'Booking' : 'Walk-In'}
                    </span>
                  </div>
                  <span className="admin-queue__call-count">
                    <BellRing size={14} aria-hidden="true" />
                    {item.jumlah_panggilan > 0
                      ? `${item.jumlah_panggilan} kali dipanggil`
                      : item.status_antrean === 'Sedang Dilayani'
                        ? 'Sudah dipanggil & dilayani'
                        : item.status_antrean === 'Selesai'
                          ? 'Kunjungan selesai'
                          : item.waktu_panggil
                            ? 'Sudah dipanggil'
                            : 'Belum dipanggil'}
                  </span>
                </div>
                <span
                  className={`admin-queue__status admin-queue__status--${item.status_antrean
                    .toLowerCase()
                    .replaceAll(' ', '-')}`}
                >
                  {item.status_antrean}
                </span>
                {isOverdueActive && (
                  <span className="admin-queue__late">
                    <Clock3 size={13} aria-hidden="true" />
                    Jadwal terlewat
                  </span>
                )}
              </header>

              <dl className="admin-queue__meta">
                <div>
                  <dt>
                    <UserRound size={14} aria-hidden="true" />
                    Pemesan
                  </dt>
                  <dd>
                    <strong>{item.nama_pelanggan || 'Tamu Walk-In'}</strong>
                    {item.no_telepon_pemilik && (
                      <span className="admin-queue__meta-sub tabular-nums">
                        <Phone size={12} aria-hidden="true" />
                        {item.no_telepon_pemilik}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    <PawPrint size={14} aria-hidden="true" />
                    Kucing &amp; Layanan
                  </dt>
                  <dd>
                    <strong>
                      {item.nama_hewan || 'Data kucing belum terhubung'}
                      {item.ras_hewan
                        ? ` (${item.ras_hewan})`
                        : item.jenis_hewan
                          ? ` (${item.jenis_hewan})`
                          : ''}
                    </strong>
                    <span className="admin-queue__meta-sub">
                      {item.nama_layanan ||
                        (item.jenis_antrean === 'medis' ? 'Poli Medis' : 'Salon Grooming')}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>
                    <Clock3 size={14} aria-hidden="true" />
                    Jam &amp; Booking
                  </dt>
                  <dd>
                    <strong className="tabular-nums">{formatJadwalAntrean(item)}</strong>
                    <span className="admin-queue__meta-sub tabular-nums">
                      {item.kode_booking
                        ? `${item.kode_booking}${item.status_pembayaran ? ` (${item.status_pembayaran})` : ''}`
                        : 'Tanpa kode booking'}
                    </span>
                    {formatJamPendek(item.waktu_panggil) && (
                      <span className="admin-queue__meta-sub tabular-nums">
                        Dipanggil pukul {formatJamPendek(item.waktu_panggil)} WIB
                      </span>
                    )}
                    {formatWaktuBooking(item.waktu_booking) && (
                      <span className="admin-queue__meta-sub tabular-nums">
                        Dipesan {formatWaktuBooking(item.waktu_booking)}
                      </span>
                    )}
                    {isOverdueActive && (
                      <span className="admin-queue__meta-sub admin-queue__meta-sub--late">
                        Jadwal {formatTanggalAntrean(item.tanggal_reservasi || item.tanggal_antrean)} terlewat. Tiket tetap aktif.
                      </span>
                    )}
                  </dd>
                </div>
                {(item.keluhan_awal || item.catatan_khusus) && (
                  <div className="admin-queue__meta-full">
                    <dt>Keluhan / Catatan</dt>
                    <dd>
                      {item.keluhan_awal && <span>{item.keluhan_awal}</span>}
                      {item.catatan_khusus && (
                        <span className="admin-queue__meta-sub">
                          Catatan hewan: {item.catatan_khusus}
                        </span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              {item.jumlah_panggilan > 3 && (
                <div className="admin-queue__whatsapp-prompt" role="status">
                  <div>
                    <MessageCircle size={19} aria-hidden="true" />
                    <p>
                      <strong>Belum ada respons setelah {item.jumlah_panggilan} kali dipanggil.</strong>
                      <span>Hubungi pemilik hewan lewat WhatsApp.</span>
                    </p>
                  </div>
                  {whatsappUrl ? (
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle size={16} aria-hidden="true" />
                      Chat pemilik
                    </a>
                  ) : (
                    <span className="admin-queue__no-phone">Nomor WhatsApp belum tersedia.</span>
                  )}
                </div>
              )}

              <div
                className="admin-queue__actions"
                role="group"
                aria-label={`Tindakan untuk ${item.nomor_antrean}`}
              >
                <button
                  type="button"
                  className={`admin-queue__action ${callIsPrimary ? 'admin-queue__action--primary' : ''}`}
                  onClick={() => void ubahStatus(item, 'Dipanggil')}
                  disabled={isBusy || !canCall || cooldownSeconds > 0}
                  aria-label={
                    cooldownSeconds > 0
                      ? `Panggil ${item.nomor_antrean} lagi dalam ${cooldownSeconds} detik`
                      : `Panggil ${item.nomor_antrean}`
                  }
                >
                  <BellRing size={17} aria-hidden="true" />
                  {cooldownSeconds > 0 ? `Tunggu ${cooldownSeconds} dtk` : 'Panggil'}
                </button>
                <button
                  type="button"
                  className={`admin-queue__action ${serveIsPrimary ? 'admin-queue__action--primary' : ''}`}
                  onClick={() => void ubahStatus(item, 'Sedang Dilayani')}
                  disabled={isBusy || !canServe}
                >
                  <Play size={16} aria-hidden="true" />
                  Layani
                </button>
                <button
                  type="button"
                  className="admin-queue__action"
                  onClick={() => void ubahStatus(item, 'Dilewati')}
                  disabled={isBusy || !canSkip}
                >
                  <SkipForward size={17} aria-hidden="true" />
                  Lewati
                </button>
                <button
                  type="button"
                  className={`admin-queue__action ${completeIsPrimary ? 'admin-queue__action--primary' : ''}`}
                  onClick={() => void ubahStatus(item, 'Selesai')}
                  disabled={isBusy || !canComplete}
                >
                  <CheckCircle2 size={17} aria-hidden="true" />
                  Selesai
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );

  const renderQueueSections = (list: AdminAntreanItem[]) => {
    const newestFirst = (items: AdminAntreanItem[]) =>
      [...items].sort((first, second) => {
        const overdueFirst = Number(Boolean(second.is_terlambat)) - Number(Boolean(first.is_terlambat));
        return overdueFirst || second.id_antrean - first.id_antrean;
      });
    const active = newestFirst(list.filter((item) => item.status_antrean !== 'Selesai'));
    const completed = newestFirst(list.filter((item) => item.status_antrean === 'Selesai'));

    return (
      <div className="admin-queue__sections">
        <section className="admin-queue__active-section" aria-label="Antrean aktif">
          <header className="admin-queue__section-heading">
            <h3>Antrean aktif</h3>
          </header>
          {renderQueueList(active, 'Tidak ada antrean aktif.', 'Tiket baru akan muncul setelah didaftarkan.')}
        </section>

        <details className="admin-queue__completed">
          <summary className="admin-queue__completed-summary">
            <span>Antrean selesai</span>
            <span className="admin-queue__section-count" aria-label={`${completed.length} antrean selesai`}>
              {completed.length}
            </span>
            <ChevronDown className="admin-queue__completed-chevron" size={18} aria-hidden="true" />
          </summary>
          <div className="admin-queue__completed-content">
            {renderQueueList(completed, 'Belum ada antrean selesai.', 'Antrean selesai akan tersimpan di sini.')}
          </div>
        </details>
      </div>
    );
  };

  return (
    <div className="admin-queue">
      <div className="page-header admin-queue__page-header">
        <div>
          <h1 className="page-title">Kelola antrean klinik</h1>
          <p className="page-subtitle">
            Panggil pelanggan, ubah status layanan, atau terbitkan tiket walk-in.
          </p>
        </div>
        <div className="admin-queue__header-actions">
          <span className="adm-dash__live-pill" aria-live="polite">
            <span className="adm-dash__live-dot" aria-hidden="true" />
            <span>Live</span>
          </span>
          <button
            type="button"
            className="btn-secondary admin-queue__refresh"
            onClick={() => void loadAntrean()}
            disabled={queueLoading}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Muat ulang
          </button>
        </div>
      </div>

      {queueError && (
        <div className="admin-queue__feedback admin-queue__feedback--error" role="alert">
          <span>{queueError}</span>
          <button type="button" onClick={() => void loadAntrean()}>
            Coba lagi
          </button>
        </div>
      )}

      <section className="admin-queue__walk-in">
        <button
          type="button"
          className="admin-queue__walk-in-toggle"
          aria-expanded={walkInOpen}
          onClick={() => setWalkInOpen((prev) => !prev)}
        >
          <span className="admin-queue__walk-in-heading">
            <span className="admin-queue__walk-in-icon">
              <Ticket size={20} aria-hidden="true" />
            </span>
            <span>
              <h2>Tiket walk-in</h2>
              <p>Daftarkan kunjungan tanpa booking terlebih dahulu.</p>
            </span>
          </span>
          <ChevronDown
            size={18}
            className={`admin-queue__walk-in-chevron ${walkInOpen ? 'is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {walkInOpen && (
          <div className="admin-queue__walk-in-body">
            <div className="admin-queue__walk-in-controls">
              <div className="form-field">
                <label htmlFor="wi-hewan">Profil hewan untuk walk-in</label>
                <select
                  id="wi-hewan"
                  value={selectedHewanId}
                  onChange={(event) => setSelectedHewanId(event.target.value)}
                  disabled={animalsLoading}
                >
                  <option value="">
                    {animalsLoading ? 'Memuat data hewan...' : '-- Pilih hewan terdaftar --'}
                  </option>
                  {hewanList.map((animal) => (
                    <option key={animal.id_hewan} value={animal.id_hewan}>
                      {animal.nama_hewan} ({animal.jenis_hewan}) · {animal.nama_pemilik} ({animal.no_telepon})
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-queue__walk-in-buttons">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!selectedHewanId || walkInLoading !== null}
                  onClick={() => void terbitWalkIn('medis')}
                >
                  <Stethoscope size={17} aria-hidden="true" />
                  {walkInLoading === 'medis' ? 'Menerbitkan...' : 'Walk-in medis'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={walkInLoading !== null}
                  onClick={() => void terbitWalkIn('grooming')}
                >
                  <Scissors size={17} aria-hidden="true" />
                  {walkInLoading === 'grooming' ? 'Menerbitkan...' : 'Walk-in grooming'}
                </button>
              </div>
            </div>
            <span className="admin-queue__field-help admin-queue__walk-in-help">
              Wajib untuk medis, opsional untuk grooming. Pilih profil agar pemilik menerima notifikasi status.
            </span>
            {animalError && <span className="admin-queue__field-error">{animalError}</span>}
          </div>
        )}
      </section>

      {queueLoading ? (
        <div className="admin-queue__empty" role="status">
          <RefreshCw size={20} aria-hidden="true" />
          <p>Memuat antrean klinik...</p>
        </div>
      ) : queueError && medis.length === 0 && grooming.length === 0 ? null : (
        <div className="admin-queue__lanes">
          <section className="admin-queue__lane">
            <header className="admin-queue__lane-heading">
              <span className="admin-queue__lane-icon">
                <Stethoscope size={20} aria-hidden="true" />
              </span>
              <div>
                <h2>Poli Medis Dokter</h2>
                <p>Pemeriksaan kesehatan hewan</p>
              </div>
              <span className="admin-queue__lane-count" aria-label={`${medis.length} tiket antrean medis`}>
                {medis.length}
              </span>
            </header>
            {renderQueueSections(medis)}
          </section>
          <section className="admin-queue__lane admin-queue__lane--grooming">
            <header className="admin-queue__lane-heading">
              <span className="admin-queue__lane-icon">
                <Scissors size={20} aria-hidden="true" />
              </span>
              <div>
                <h2>Salon Grooming</h2>
                <p>Perawatan bulu dan kebersihan</p>
              </div>
              <span className="admin-queue__lane-count" aria-label={`${grooming.length} tiket antrean grooming`}>
                {grooming.length}
              </span>
            </header>
            {renderQueueSections(grooming)}
          </section>
        </div>
      )}
    </div>
  );
}

// WF-13: Meja Periksa drh. Marzha & E-Rekam Medis (/admin/dokter)
export function AdminDokterPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetAntrean = (searchParams.get('antrean') || '').trim();
  const selectedAntreanRef = useRef<string>('');
  const formRef = useRef<HTMLElement | null>(null);
  const [antrean, setAntrean] = useState<AntreanMedisRow[]>([]);
  const [selected, setSelected] = useState<AntreanMedisRow | null>(null);
  const [filter, setFilter] = useState<'menunggu' | 'selesai' | 'semua'>('menunggu');
  const [refreshing, setRefreshing] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [keluhan, setKeluhan] = useState('');
  const [diagnosa, setDiagnosa] = useState('');
  const [tindakan, setTindakan] = useState('');
  const [resep, setResep] = useState('');
  const [catatan, setCatatan] = useState('');
  const [berat, setBerat] = useState('');

  const loadMedis = async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/pelayanan/antrean', { headers: authHeaders() });
      if (res.ok) setAntrean((await res.json()).data || []);
    } finally {
      if (manual) setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadMedis();
    const socket = getSocket();
    const handleUpdate = () => void loadMedis();
    socket.on('antrean:updated', handleUpdate);
    return () => {
      socket.off('antrean:updated', handleUpdate);
    };
  }, []);

  useEffect(() => {
    if (!targetAntrean || antrean.length === 0 || selectedAntreanRef.current === targetAntrean) return;
    const match = antrean.find((a) => a.nomor_antrean.toLowerCase() === targetAntrean.toLowerCase());
    if (!match) return;
    selectedAntreanRef.current = targetAntrean;
    if (match.id_pelayanan) setFilter('semua');
    setSelected(match);
    setKeluhan(match.keluhan_awal || '');
    setBerat(match.berat_badan ? String(match.berat_badan) : '');
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('antrean');
      return next;
    }, { replace: true });
  }, [targetAntrean, antrean, setSearchParams]);

  const menungguCount = antrean.filter((a) => !a.id_pelayanan).length;
  const selesaiCount = antrean.length - menungguCount;
  const filteredAntrean = antrean.filter((a) => {
    if (filter === 'menunggu') return !a.id_pelayanan;
    if (filter === 'selesai') return Boolean(a.id_pelayanan);
    return true;
  });

  const statusBadgeClass = (status: string, sudahDiperiksa: boolean) => {
    if (sudahDiperiksa || /selesai/i.test(status)) return 'badge-success';
    if (/dilayani|panggil|periksa/i.test(status)) return 'badge-info';
    return 'badge-warning';
  };

  const pilihPasien = (a: AntreanMedisRow) => {
    setSelected(a);
    setKeluhan(a.keluhan_awal || '');
    setBerat(a.berat_badan ? String(a.berat_badan) : '');
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      window.setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleSimpan = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !selected.id_hewan) {
      notify('error', 'Pilih antrean pasien yang terhubung dengan profil hewan.');
      return;
    }
    try {
      const res = await fetch('/api/admin/pelayanan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          id_antrean: selected.id_antrean,
          id_hewan: selected.id_hewan,
          keluhan_pasien: keluhan || selected.keluhan_awal || '-',
          diagnosa,
          tindakan_medis: tindakan,
          resep_obat: resep,
          catatan_dokter: catatan,
          berat_badan_baru: berat ? Number(berat) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Rekam medis belum berhasil disimpan.');
      notify('success', data.message || 'Rekam medis berhasil disimpan.');
      setSelected(null);
      setKeluhan('');
      setBerat('');
      setDiagnosa('');
      setTindakan('');
      setResep('');
      setCatatan('');
      void loadMedis();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Rekam medis belum berhasil disimpan.');
    }
  };

  return (
    <div className="dokter-page">
      <div className="page-header dokter-header">
        <div>
          <h1 className="page-title">Meja Periksa drh. Marzha</h1>
          <p className="page-subtitle">Catat diagnosa, tindakan medis, dan resep pulang untuk diteruskan ke Kasir POS.</p>
        </div>
        <div className="dokter-header__actions">
          <span className="admin-queue__live-pill" aria-label="Status data real-time aktif">
            <span className="admin-queue__live-dot" aria-hidden="true" />
            Live
          </span>
          <button
            type="button"
            className="btn-secondary dokter-refresh-btn"
            disabled={refreshing}
            onClick={() => void loadMedis(true)}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
            <span>{refreshing ? 'Memuat...' : 'Muat ulang'}</span>
          </button>
        </div>
      </div>

      <div className="grid-2 dokter-grid">
        <section className="card dokter-panel" aria-labelledby="dokter-queue-title">
          <div className="dokter-panel__header">
            <div>
              <h2 id="dokter-queue-title" className="card-title">Antrean Poli Medis</h2>
              <p className="dokter-panel__subtitle">
                {menungguCount} menunggu · {selesaiCount} selesai hari ini
              </p>
            </div>
            <span className="master-catalog-panel__count">{antrean.length}</span>
          </div>

          {antrean.length > 0 && (
            <div className="dokter-filters" role="tablist" aria-label="Filter antrean medis">
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'menunggu'}
                className={`dokter-filter-chip${filter === 'menunggu' ? ' is-active' : ''}`}
                onClick={() => setFilter('menunggu')}
              >
                Menunggu <span>{menungguCount}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'selesai'}
                className={`dokter-filter-chip${filter === 'selesai' ? ' is-active' : ''}`}
                onClick={() => setFilter('selesai')}
              >
                Selesai <span>{selesaiCount}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'semua'}
                className={`dokter-filter-chip${filter === 'semua' ? ' is-active' : ''}`}
                onClick={() => setFilter('semua')}
              >
                Semua <span>{antrean.length}</span>
              </button>
            </div>
          )}

          {antrean.length === 0 ? (
            <div className="dokter-empty">
              <span className="dokter-empty__icon" aria-hidden="true">
                <Stethoscope size={22} />
              </span>
              <strong>Belum ada antrean medis hari ini</strong>
              <p>Pasien poli medis yang sudah check-in atau walk-in akan muncul otomatis di sini.</p>
              <Link to="/admin/antrean" className="btn-secondary dokter-empty__cta">
                <Ticket size={15} aria-hidden="true" />
                Buka Kelola Antrean
              </Link>
            </div>
          ) : filteredAntrean.length === 0 ? (
            <div className="dokter-empty dokter-empty--compact">
              <p>Tidak ada pasien pada filter <strong>{filter}</strong>.</p>
            </div>
          ) : (
            <div className="dokter-queue-list">
              {filteredAntrean.map((a) => {
                const selesai = Boolean(a.id_pelayanan);
                const isSelected = selected?.id_antrean === a.id_antrean;
                return (
                  <article
                    className={`dokter-queue-item${isSelected ? ' is-selected' : ''}${selesai ? ' is-done' : ''}`}
                    key={a.id_antrean}
                  >
                    <div className="dokter-queue-item__main">
                      <div className="dokter-queue-item__top">
                        <strong className="dokter-queue-item__ticket">{a.nomor_antrean}</strong>
                        <span className={`badge ${statusBadgeClass(a.status_antrean, selesai)}`}>
                          {selesai ? 'Sudah Diperiksa' : a.status_antrean}
                        </span>
                      </div>
                      <p className="dokter-queue-item__pet">{a.nama_hewan || 'Pasien Walk-In'}</p>
                      <p className="dokter-queue-item__meta">
                        {a.jenis_hewan || 'Hewan'} · {a.nama_pemilik || 'Tamu'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className={selesai ? 'btn-secondary' : isSelected ? 'btn-primary' : 'btn-secondary'}
                      disabled={selesai}
                      onClick={() => pilihPasien(a)}
                    >
                      {selesai ? 'Selesai' : isSelected ? 'Diperiksa' : 'Periksa'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="card dokter-panel" ref={formRef} aria-labelledby="dokter-form-title">
          <div className="dokter-panel__header">
            <div>
              <h2 id="dokter-form-title" className="card-title">Formulir E-Rekam Medis</h2>
              <p className="dokter-panel__subtitle">
                {selected ? `Sedang memeriksa ${selected.nomor_antrean}` : 'Pilih pasien dari daftar antrean.'}
              </p>
            </div>
            {selected && (
              <button
                type="button"
                className="btn-secondary dokter-cancel-btn"
                onClick={() => setSelected(null)}
              >
                Batal
              </button>
            )}
          </div>

          {!selected ? (
            <div className="dokter-empty dokter-empty--form">
              <span className="dokter-empty__icon" aria-hidden="true">
                <PawPrint size={22} />
              </span>
              <strong>Belum ada pasien dipilih</strong>
              <p>Pilih salah satu nomor antrean poli medis untuk mulai mencatat hasil pemeriksaan dan resep.</p>
            </div>
          ) : (
            <form onSubmit={handleSimpan}>
              <div className="dokter-selected-banner">
                <div>
                  <strong>{selected.nama_hewan || 'Pasien Walk-In'}</strong>
                  <span>
                    {selected.nomor_antrean} · {selected.jenis_hewan || 'Hewan'} · {selected.nama_pemilik || 'Tamu'}
                  </span>
                </div>
              </div>
              {selected.catatan_khusus && (
                <div className="alert alert-danger">
                  PERINGATAN ALERGI / KONDISI KHUSUS: {selected.catatan_khusus}
                </div>
              )}
              {((selected.foto_hewan && selected.id_hewan) ||
                (selected.foto_kondisi && selected.id_reservasi)) && (
                <div className="medical-photo-list">
                  {selected.foto_hewan && selected.id_hewan && (
                    <figure>
                      <button
                        type="button"
                        className="lightbox-thumbnail-button"
                        aria-label={`Perbesar foto ${selected.nama_hewan || 'hewan'}`}
                        onClick={() => setLightbox({
                          src: `/api/hewan/${selected.id_hewan}/foto`,
                          alt: `Foto ${selected.jenis_hewan || 'hewan'} ${selected.nama_hewan || ''}`,
                        })}
                      >
                        <ProtectedImage
                          className="medical-photo"
                          src={`/api/hewan/${selected.id_hewan}/foto`}
                          alt={`Foto ${selected.jenis_hewan || 'hewan'} ${selected.nama_hewan || ''}`}
                          width="320"
                          height="240"
                          loading="lazy"
                        />
                      </button>
                      <figcaption>Foto profil {selected.jenis_hewan?.toLowerCase() || 'hewan'}</figcaption>
                    </figure>
                  )}
                  {selected.foto_kondisi && selected.id_reservasi && (
                    <figure>
                      <button
                        type="button"
                        className="lightbox-thumbnail-button"
                        aria-label="Perbesar foto kondisi hewan"
                        onClick={() => setLightbox({
                          src: `/api/reservasi/${selected.id_reservasi}/foto-kondisi`,
                          alt: `Foto kondisi ${selected.jenis_hewan?.toLowerCase() || 'hewan'} saat ini`,
                        })}
                      >
                        <ProtectedImage
                          className="medical-photo"
                          src={`/api/reservasi/${selected.id_reservasi}/foto-kondisi`}
                          alt={`Foto kondisi ${selected.jenis_hewan?.toLowerCase() || 'hewan'} saat ini`}
                          width="320"
                          height="240"
                          loading="lazy"
                        />
                      </button>
                      <figcaption>Foto kondisi saat booking</figcaption>
                    </figure>
                  )}
                </div>
              )}
              <div className="form-field">
                <label htmlFor="m-bb">Berat Badan Terbaru (kg)</label>
                <input id="m-bb" type="number" step="0.1" value={berat} onChange={(e) => setBerat(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="m-kel">Keluhan Pasien</label>
                <textarea id="m-kel" rows={2} value={keluhan} onChange={(e) => setKeluhan(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="m-diag">Diagnosa Medis</label>
                <textarea id="m-diag" rows={2} value={diagnosa} onChange={(e) => setDiagnosa(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="m-tind">Tindakan Medis</label>
                <textarea id="m-tind" rows={2} value={tindakan} onChange={(e) => setTindakan(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="m-resep">Resep Obat Pulang</label>
                <input id="m-resep" value={resep} onChange={(e) => setResep(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="m-cat">Catatan Dokter</label>
                <input id="m-cat" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary">
                Simpan Rekam Medis &amp; Teruskan ke Kasir
              </button>
            </form>
          )}
        </section>
      </div>
      <ImageLightbox
        open={Boolean(lightbox)}
        src={lightbox?.src || null}
        alt={lightbox?.alt || 'Foto pemeriksaan'}
        caption={lightbox?.alt}
        protectedImage
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}

// WF-14: Kasir Meja Depan POS 2-Kolom & Struk Thermal 58mm (/admin/kasir)
export function AdminKasirPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const cartRef = useRef<HTMLElement | null>(null);
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [produk, setProduk] = useState<ProdukItem[]>([]);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'semua' | 'produk' | 'layanan'>('semua');
  const [cart, setCart] = useState<
    Array<{
      key: string;
      nama: string;
      id_layanan?: number;
      id_produk?: number;
      jumlah: number;
      harga_satuan: number;
      max_stok?: number;
    }>
  >([]);
  const [bayar, setBayar] = useState('');
  const [metode, setMetode] = useState<'Tunai' | 'QRIS' | 'Transfer' | 'Debit'>('Tunai');
  const [receipt, setReceipt] = useState<{ kode: string; total: number; bayar: number; kembali: number } | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [reservasiList, setReservasiList] = useState<ReservasiItem[]>([]);
  const [kodeBooking, setKodeBooking] = useState('');
  const [reservasiTertaut, setReservasiTertaut] = useState<ReservasiItem | null>(null);

  const loadKatalog = async () => {
    const res = await fetch('/api/katalog');
    if (res.ok) {
      const data = await res.json();
      setLayanan(data.layanan || []);
      setProduk(data.produk || []);
    }
  };

  const loadReservasi = async () => {
    const res = await fetch('/api/admin/reservasi', { headers: authHeaders() });
    if (res.ok) setReservasiList((await res.json()).data || []);
  };

  useEffect(() => {
    loadKatalog();
    loadReservasi();
  }, []);

  const cekReservasi = () => {
    const kode = kodeBooking.trim().toLowerCase();
    if (!kode) {
      notify('error', 'Masukkan kode booking terlebih dahulu.');
      setReservasiTertaut(null);
      return;
    }
    const found = reservasiList.find((r) => r.kode_booking.toLowerCase() === kode);
    if (!found) {
      notify('error', 'Kode booking tidak ditemukan.');
      setReservasiTertaut(null);
      return;
    }
    if (found.status_pembayaran !== 'Lunas') {
      notify(
        'error',
        `Reservasi ${found.kode_booking} berstatus "${found.status_pembayaran}". Hanya reservasi Lunas yang dapat ditautkan.`
      );
      setReservasiTertaut(null);
      return;
    }
    setReservasiTertaut(found);
  };

  const lepasReservasi = () => {
    setReservasiTertaut(null);
    setKodeBooking('');
  };

  const addItem = (item: {
    key: string;
    nama: string;
    id_layanan?: number;
    id_produk?: number;
    harga_satuan: number;
    max_stok?: number;
  }) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.key === item.key);
      if (existing) {
        if (item.max_stok !== undefined && existing.jumlah >= item.max_stok) {
          notify('error', `Stok "${item.nama}" tersisa ${item.max_stok}.`);
          return prev;
        }
        return prev.map((c) => (c.key === item.key ? { ...c, jumlah: c.jumlah + 1 } : c));
      }
      if (item.max_stok !== undefined && item.max_stok <= 0) {
        notify('error', `Stok "${item.nama}" sedang habis.`);
        return prev;
      }
      return [...prev, { ...item, jumlah: 1 }];
    });
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev.flatMap((c) => {
        if (c.key !== key) return [c];
        const nextQty = c.jumlah + delta;
        if (nextQty <= 0) return [];
        if (c.max_stok !== undefined && nextQty > c.max_stok) {
          notify('error', `Stok "${c.nama}" tersisa ${c.max_stok}.`);
          return [c];
        }
        return [{ ...c, jumlah: nextQty }];
      })
    );
  };

  const removeItem = (key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  };

  const totalItems = cart.reduce((sum, c) => sum + c.jumlah, 0);
  const totalTagihan = cart.reduce((sum, c) => sum + c.jumlah * c.harga_satuan, 0);
  const nominalBayar = bayar === '' ? 0 : Number(bayar);
  const kembalianLive = nominalBayar - totalTagihan;

  // Smart rounded-up Indonesian cash presets above totalTagihan
  const quickCashOptions = (() => {
    if (totalTagihan <= 0) return [];
    const candidates = new Set<number>();
    const steps = [10000, 20000, 50000, 100000];
    for (const step of steps) {
      const rounded = Math.ceil(totalTagihan / step) * step;
      if (rounded > totalTagihan) candidates.add(rounded);
    }
    for (const bill of [50000, 100000, 150000, 200000, 300000, 500000, 1000000]) {
      if (bill > totalTagihan) candidates.add(bill);
    }
    return Array.from(candidates).sort((a, b) => a - b).slice(0, 4);
  })();

  const handleSelectMetode = (next: 'Tunai' | 'QRIS' | 'Transfer' | 'Debit') => {
    setMetode(next);
    if (next !== 'Tunai') {
      setBayar(totalTagihan > 0 ? String(totalTagihan) : '');
    } else if (metode !== 'Tunai') {
      setBayar('');
    }
  };

  useEffect(() => {
    if (metode !== 'Tunai') {
      setBayar(totalTagihan > 0 ? String(totalTagihan) : '');
    }
  }, [metode, totalTagihan]);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (nominalBayar < totalTagihan) {
      notify('error', 'Nominal uang dibayar masih kurang dari total tagihan.');
      return;
    }
    try {
      const res = await fetch('/api/admin/kasir/transaksi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          uang_dibayar: nominalBayar,
          metode_pembayaran: metode,
          id_reservasi: reservasiTertaut ? reservasiTertaut.id_reservasi : null,
          id_user_pelanggan: reservasiTertaut ? reservasiTertaut.id_user : null,
          items: cart.map((c) => ({
            id_layanan: c.id_layanan || null,
            id_produk: c.id_produk || null,
            jumlah: c.jumlah,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('error', data.message || 'Pembayaran belum berhasil diproses.');
        return;
      }
      setReceipt({
        kode: data.data.kode_transaksi,
        total: data.data.total_tagihan,
        bayar: data.data.uang_dibayar,
        kembali: data.data.kembalian,
      });
      setReceiptModalOpen(true);
      setCart([]);
      setBayar('');
      lepasReservasi();
      loadKatalog();
      loadReservasi();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Pembayaran belum berhasil diproses.');
    }
  };

  const q = search.toLowerCase();
  const filteredProduk = produk.filter((p) => p.nama_produk.toLowerCase().includes(q));
  const filteredLayanan = layanan.filter((l) => l.nama_layanan.toLowerCase().includes(q));
  const showProduk = tab === 'semua' || tab === 'produk';
  const showLayanan = tab === 'semua' || tab === 'layanan';

  return (
    <div className="pos-page">
      <div className="page-header pos-header">
        <div>
          <h1 className="page-title">Kasir Point of Sale (POS)</h1>
          <p className="page-subtitle">Transaksi produk ritel, jasa tambahan, dan cetak struk thermal 58mm.</p>
        </div>
        {receipt && (
          <button type="button" className="btn-secondary pos-last-receipt-btn" onClick={() => setReceiptModalOpen(true)}>
            Struk Terakhir
          </button>
        )}
      </div>

      <div className="grid-2 pos-grid">
        <section className="card pos-catalog-card">
          <div className="form-field pos-search-field">
            <label htmlFor="pos-cari">Cari produk atau layanan</label>
            <input
              id="pos-cari"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama barang atau layanan..."
            />
          </div>

          <div className="pos-tabs" role="tablist" aria-label="Filter kategori POS">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'semua'}
              className={`pos-tab${tab === 'semua' ? ' is-active' : ''}`}
              onClick={() => setTab('semua')}
            >
              Semua <span>{filteredProduk.length + filteredLayanan.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'produk'}
              className={`pos-tab${tab === 'produk' ? ' is-active' : ''}`}
              onClick={() => setTab('produk')}
            >
              Produk <span>{filteredProduk.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'layanan'}
              className={`pos-tab${tab === 'layanan' ? ' is-active' : ''}`}
              onClick={() => setTab('layanan')}
            >
              Layanan <span>{filteredLayanan.length}</span>
            </button>
          </div>

          {showProduk && (
            <div className="pos-section">
              <div className="pos-section__heading">
                <h2 className="card-title">Produk Toko</h2>
                <span className="pos-section__count">{filteredProduk.length}</span>
              </div>
              {filteredProduk.length === 0 ? (
                <p className="pos-empty-inline">Produk tidak ditemukan.</p>
              ) : (
                filteredProduk.map((p) => {
                  const qtyInCart = cart.find((c) => c.key === `p-${p.id_produk}`)?.jumlah || 0;
                  const stokRendah = p.stok > 0 && p.stok <= 5;
                  return (
                    <div className="pos-item-row" key={p.id_produk}>
                      {p.foto_produk ? (
                        <img
                          className="pos-item-thumb"
                          src={p.foto_produk}
                          alt={p.nama_produk}
                          width={46}
                          height={46}
                          loading="lazy"
                        />
                      ) : (
                        <span className="pos-item-thumb pos-item-thumb--placeholder" aria-hidden="true">
                          <Package size={18} />
                        </span>
                      )}
                      <div className="pos-item-info">
                        <strong>{p.nama_produk}</strong>
                        <div className="pos-item-meta">
                          <span className="pos-item-price">Rp {Number(p.harga_jual).toLocaleString('id-ID')}</span>
                          <span className={`pos-stock-badge${p.stok <= 0 ? ' is-empty' : stokRendah ? ' is-low' : ''}`}>
                            {p.stok <= 0 ? 'Habis' : `Stok ${p.stok}`}
                          </span>
                          {qtyInCart > 0 && <span className="pos-in-cart-badge">{qtyInCart} di struk</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary pos-add-btn"
                        disabled={p.stok <= 0 || qtyInCart >= p.stok}
                        onClick={() =>
                          addItem({
                            key: `p-${p.id_produk}`,
                            nama: p.nama_produk,
                            id_produk: p.id_produk,
                            harga_satuan: Number(p.harga_jual),
                            max_stok: p.stok,
                          })
                        }
                      >
                        <Plus size={14} aria-hidden="true" />
                        Tambah
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {showLayanan && (
            <div className="pos-section">
              <div className="pos-section__heading">
                <h2 className="card-title">Layanan Klinik</h2>
                <span className="pos-section__count">{filteredLayanan.length}</span>
              </div>
              {filteredLayanan.length === 0 ? (
                <p className="pos-empty-inline">Layanan tidak ditemukan.</p>
              ) : (
                filteredLayanan.map((l) => {
                  const qtyInCart = cart.find((c) => c.key === `l-${l.id_layanan}`)?.jumlah || 0;
                  const isGrooming = /grooming|salon/i.test(l.nama_kategori || '');
                  return (
                    <div className="pos-item-row" key={l.id_layanan}>
                      <span
                        className={`pos-item-thumb pos-item-thumb--service${isGrooming ? ' is-grooming' : ''}`}
                        aria-hidden="true"
                      >
                        {isGrooming ? <Scissors size={18} /> : <Stethoscope size={18} />}
                      </span>
                      <div className="pos-item-info">
                        <strong>{l.nama_layanan}</strong>
                        <div className="pos-item-meta">
                          <span className="pos-item-price">Rp {Number(l.tarif).toLocaleString('id-ID')}</span>
                          {qtyInCart > 0 && <span className="pos-in-cart-badge">{qtyInCart} di struk</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary pos-add-btn"
                        onClick={() =>
                          addItem({
                            key: `l-${l.id_layanan}`,
                            nama: l.nama_layanan,
                            id_layanan: l.id_layanan,
                            harga_satuan: Number(l.tarif),
                          })
                        }
                      >
                        <Plus size={14} aria-hidden="true" />
                        Tambah
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>

        <section className="card pos-cart-card" ref={cartRef} aria-labelledby="pos-cart-title">
          <div className="pos-cart-header">
            <div>
              <h2 id="pos-cart-title" className="card-title">Struk Tagihan Aktif</h2>
              <p className="pos-cart-subtitle">
                {totalItems > 0 ? `${totalItems} item dipilih` : 'Tambahkan produk atau layanan untuk mulai.'}
              </p>
            </div>
            {cart.length > 0 && (
              <button type="button" className="pos-clear-btn" onClick={() => setCart([])}>
                Kosongkan
              </button>
            )}
          </div>

          <div className="form-field pos-booking-field">
            <label htmlFor="pos-booking">Kode Booking Reservasi Lunas (opsional)</label>
            <div className="pos-booking-controls">
              <input
                id="pos-booking"
                value={kodeBooking}
                onChange={(e) => setKodeBooking(e.target.value)}
                placeholder="Contoh: BK-20261215-1234"
              />
              <button type="button" className="btn-secondary" onClick={cekReservasi}>
                Cek Kode
              </button>
              {reservasiTertaut && (
                <button type="button" className="btn-secondary" onClick={lepasReservasi}>
                  Lepas
                </button>
              )}
            </div>
          </div>

          {reservasiTertaut && (
            <div className="pos-booking-context" role="status">
              <strong>Reservasi terhubung · {reservasiTertaut.kode_booking}</strong>
              <span>
                {reservasiTertaut.nama_layanan} untuk {reservasiTertaut.nama_hewan} · {reservasiTertaut.nama_pelanggan}
              </span>
              <span>Layanan reservasi sudah dibayar dan tidak ditagihkan ulang di POS.</span>
            </div>
          )}

          {cart.length === 0 ? (
            <div className="pos-cart-empty">
              <ShoppingBag size={22} aria-hidden="true" />
              <span>Keranjang transaksi masih kosong.</span>
            </div>
          ) : (
            <div className="pos-cart-list">
              {cart.map((c) => (
                <div className="pos-cart-row" key={c.key}>
                  <div className="pos-cart-row__info">
                    <strong>{c.nama}</strong>
                    <span>Rp {c.harga_satuan.toLocaleString('id-ID')} / item</span>
                  </div>
                  <div className="pos-qty-control" role="group" aria-label={`Jumlah ${c.nama}`}>
                    <button
                      type="button"
                      className="pos-qty-btn"
                      aria-label={`Kurangi ${c.nama}`}
                      onClick={() => updateQty(c.key, -1)}
                    >
                      <Minus size={13} aria-hidden="true" />
                    </button>
                    <span className="pos-qty-value">{c.jumlah}</span>
                    <button
                      type="button"
                      className="pos-qty-btn"
                      aria-label={`Tambah ${c.nama}`}
                      disabled={c.max_stok !== undefined && c.jumlah >= c.max_stok}
                      onClick={() => updateQty(c.key, 1)}
                    >
                      <Plus size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <span className="pos-cart-row__subtotal">
                    Rp {(c.jumlah * c.harga_satuan).toLocaleString('id-ID')}
                  </span>
                  <button
                    type="button"
                    className="pos-remove-btn"
                    aria-label={`Hapus ${c.nama}`}
                    onClick={() => removeItem(c.key)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pos-total-row">
            <span>Total Tagihan</span>
            <strong>Rp {totalTagihan.toLocaleString('id-ID')}</strong>
          </div>

          <form onSubmit={handleCheckout} className="pos-checkout-form">
            <div className="form-field">
              <span className="pos-field-label" id="pos-metode-label">Metode Pembayaran</span>
              <div className="pos-method-grid" role="radiogroup" aria-labelledby="pos-metode-label">
                {([
                  { id: 'Tunai', label: 'Tunai', icon: Wallet },
                  { id: 'QRIS', label: 'QRIS', icon: QrCode },
                  { id: 'Transfer', label: 'Transfer', icon: Landmark },
                  { id: 'Debit', label: 'Debit', icon: ShieldCheck },
                ] as const).map((m) => {
                  const Icon = m.icon;
                  const active = metode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`pos-method-btn${active ? ' is-active' : ''}`}
                      onClick={() => handleSelectMetode(m.id)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {metode === 'Tunai' ? (
              <div className="form-field">
                <div className="pos-pay-label-row">
                  <label htmlFor="pos-bayar">Uang Diterima (Rp)</label>
                  {bayar !== '' && (
                    <button
                      type="button"
                      className="pos-reset-cash-btn"
                      onClick={() => setBayar('')}
                    >
                      Reset
                    </button>
                  )}
                </div>
                <input
                  id="pos-bayar"
                  type="number"
                  min={totalTagihan}
                  value={bayar}
                  onChange={(e) => setBayar(e.target.value)}
                  placeholder={totalTagihan > 0 ? String(totalTagihan) : '0'}
                  required
                />

                {totalTagihan > 0 && (
                  <>
                    <div className="pos-quick-cash-grid" role="group" aria-label="Pilihan cepat nominal tunai">
                      <button
                        type="button"
                        className={`pos-cash-chip pos-cash-chip--exact${nominalBayar === totalTagihan ? ' is-active' : ''}`}
                        onClick={() => setBayar(String(totalTagihan))}
                      >
                        Uang Pas
                      </button>
                      {quickCashOptions.map((amount) => (
                        <button
                          key={amount}
                          type="button"
                          className={`pos-cash-chip${nominalBayar === amount ? ' is-active' : ''}`}
                          onClick={() => setBayar(String(amount))}
                        >
                          Rp {(amount / 1000).toLocaleString('id-ID')}rb
                        </button>
                      ))}
                    </div>

                    <div className="pos-add-bill-row" role="group" aria-label="Tambah pecahan uang diterima">
                      <span className="pos-add-bill-label">Tambah:</span>
                      {[10000, 20000, 50000, 100000].map((bill) => (
                        <button
                          key={bill}
                          type="button"
                          className="pos-bill-chip"
                          onClick={() => setBayar(String(nominalBayar + bill))}
                        >
                          +{bill / 1000}rb
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              totalTagihan > 0 && (
                <div className="pos-noncash-box" role="status">
                  <span>Pembayaran <strong>{metode}</strong></span>
                  <strong>Nominal pas · Rp {totalTagihan.toLocaleString('id-ID')}</strong>
                </div>
              )
            )}

            {metode === 'Tunai' && cart.length > 0 && bayar !== '' && (
              <div className={`pos-change-pill${kembalianLive < 0 ? ' is-short' : ''}`} role="status">
                <span>{kembalianLive < 0 ? 'Kurang bayar' : 'Kembalian'}</span>
                <strong>Rp {Math.abs(kembalianLive).toLocaleString('id-ID')}</strong>
              </div>
            )}

            <button
              type="submit"
              className="btn-primary pos-submit-btn"
              disabled={cart.length === 0 || (metode === 'Tunai' && bayar !== '' && kembalianLive < 0)}
            >
              {totalTagihan > 0
                ? `Selesaikan · Rp ${totalTagihan.toLocaleString('id-ID')}`
                : 'Selesaikan Pembayaran'}
            </button>
            {cart.length === 0 && reservasiTertaut && (
              <p className="page-subtitle" style={{ marginTop: '0.5rem' }}>
                Tidak ada tagihan tambahan. Reservasi sudah lunas sehingga tidak perlu transaksi POS.
              </p>
            )}
          </form>
        </section>
      </div>

      {cart.length > 0 && (
        <div className="pos-mobile-cart-bar" role="region" aria-label="Ringkasan keranjang">
          <div>
            <span>{totalItems} item di struk</span>
            <strong>Rp {totalTagihan.toLocaleString('id-ID')}</strong>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            Ke Struk
          </button>
        </div>
      )}
      <Modal
        open={receiptModalOpen && Boolean(receipt)}
        onClose={() => setReceiptModalOpen(false)}
        title="Pratinjau Struk Thermal 58mm"
        description="Periksa rincian pembayaran sebelum mencetak struk."
        size="sm"
        footer={
          <div className="modal-actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={() => setReceiptModalOpen(false)}>
              Selesai
            </button>
            <button type="button" className="modal-button modal-button--primary" onClick={() => window.print()}>
              Cetak Struk Thermal 58mm
            </button>
          </div>
        }
      >
        {receipt && (
          <div className="receipt-58mm">
            <strong>KITTEN PET CARE PADANG</strong>
            <div>Jl. Dr. Moh. Hatta No. 37</div>
            <div>No: {receipt.kode}</div>
            <hr style={{ margin: '4px 0' }} />
            <div>Total  : Rp {receipt.total.toLocaleString('id-ID')}</div>
            <div>Bayar  : Rp {receipt.bayar.toLocaleString('id-ID')}</div>
            <div>Kembali: Rp {receipt.kembali.toLocaleString('id-ID')}</div>
            <hr style={{ margin: '4px 0' }} />
            <div>Terima kasih.</div>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface EditMaster {
  jenis: 'produk' | 'layanan';
  id: number;
  nama: string;
  nominal: string;
  qty: string;
  foto_produk: string | null;
}

// WF-15: Master Data Layanan & Produk (/admin/master)
export function AdminMasterPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [kategori, setKategori] = useState<KategoriItem[]>([]);
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [produk, setProduk] = useState<ProdukItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [namaProduk, setNamaProduk] = useState('');
  const [idKatProduk, setIdKatProduk] = useState('');
  const [hargaProduk, setHargaProduk] = useState('');
  const [stokProduk, setStokProduk] = useState('10');
  const [namaLayanan, setNamaLayanan] = useState('');
  const [idKatLayanan, setIdKatLayanan] = useState('');
  const [tarifLayanan, setTarifLayanan] = useState('');
  const [durasiLayanan, setDurasiLayanan] = useState('30');
  const [edit, setEdit] = useState<EditMaster | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);
  const [fotoProduk, setFotoProduk] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ jenis: 'produk' | 'layanan'; id: number; nama: string } | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!fotoProduk) {
      setFotoPreview('');
      return;
    }
    const previewUrl = URL.createObjectURL(fotoProduk);
    setFotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [fotoProduk]);

  const closeProductModal = () => {
    setProductModalOpen(false);
    setModalError('');
    setFotoProduk(null);
  };

  const closeServiceModal = () => {
    setServiceModalOpen(false);
    setModalError('');
  };

  const closeEditModal = () => {
    setEdit(null);
    setModalError('');
    setFotoProduk(null);
  };

  const loadKatalog = async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const res = await fetch('/api/admin/master/katalog', { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat data produk dan layanan.');
      const d = await res.json();
      setKategori(d.kategori || []);
      setLayanan(d.layanan || []);
      setProduk(d.produk || []);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : 'Gagal memuat data produk dan layanan.');
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    void loadKatalog();
  }, []);

  const pilihFotoProduk = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setFotoProduk(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setModalError('Pilih gambar berformat JPG, PNG, atau WEBP.');
      event.target.value = '';
      setFotoProduk(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setModalError('Ukuran gambar maksimal 5 MB.');
      event.target.value = '';
      setFotoProduk(null);
      return;
    }
    setModalError('');
    setFotoProduk(file);
  };

  const handleAddProduk = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setModalError('');
    if (!fotoProduk) {
      setModalError('Pilih foto produk sebelum menyimpan.');
      return;
    }
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('id_kategori', idKatProduk);
      formData.append('nama_produk', namaProduk);
      formData.append('harga_jual', hargaProduk);
      formData.append('stok', stokProduk);
      formData.append('foto_produk', fotoProduk);
      const res = await fetch('/api/admin/master/produk', {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.message || 'Produk belum berhasil disimpan.');
        return;
      }
      notify('success', data.message || 'Produk berhasil ditambahkan.');
      setNamaProduk('');
      setIdKatProduk('');
      setHargaProduk('');
      setStokProduk('10');
      closeProductModal();
      await loadKatalog();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Produk belum berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddLayanan = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setModalError('');
    setSaving(true);
    try {
      const res = await fetch('/api/admin/master/layanan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          id_kategori: Number(idKatLayanan),
          nama_layanan: namaLayanan,
          tarif: Number(tarifLayanan),
          estimasi_durasi: Number(durasiLayanan),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.message || 'Layanan belum berhasil disimpan.');
        return;
      }
      notify('success', data.message || 'Layanan berhasil ditambahkan.');
      setNamaLayanan('');
      setIdKatLayanan('');
      setTarifLayanan('');
      setDurasiLayanan('30');
      closeServiceModal();
      await loadKatalog();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Layanan belum berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const simpanEdit = async () => {
    if (!edit || saving) return;
    setModalError('');
    setSaving(true);
    try {
      const url =
        edit.jenis === 'produk'
          ? `/api/admin/master/produk/${edit.id}`
          : `/api/admin/master/layanan/${edit.id}`;
      let body: BodyInit;
      let headers: HeadersInit;
      if (edit.jenis === 'produk') {
        const formData = new FormData();
        formData.append('nama_produk', edit.nama);
        formData.append('harga_jual', edit.nominal);
        formData.append('stok', edit.qty);
        if (fotoProduk) formData.append('foto_produk', fotoProduk);
        body = formData;
        headers = authHeaders();
      } else {
        body = JSON.stringify({
          nama_layanan: edit.nama,
          tarif: Number(edit.nominal),
          estimasi_durasi: Number(edit.qty),
        });
        headers = { 'Content-Type': 'application/json', ...authHeaders() };
      }
      const res = await fetch(url, {
        method: 'PUT',
        headers,
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.message || 'Perubahan belum berhasil disimpan.');
        return;
      }
      notify('success', data.message || 'Perubahan berhasil disimpan.');
      closeEditModal();
      await loadKatalog();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Perubahan belum berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAktif = async (jenis: 'produk' | 'layanan', id: number, aktif: boolean) => {
    const url = jenis === 'produk' ? `/api/admin/master/produk/${id}` : `/api/admin/master/layanan/${id}`;
    setSaving(true);
    try {
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ status_aktif: !aktif }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Status belum berhasil diubah.');
      notify('success', data.message || 'Status berhasil diubah.');
      await loadKatalog();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Status belum berhasil diubah.');
    } finally {
      setSaving(false);
    }
  };

  const hapusMaster = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const url = deleteTarget.jenis === 'produk'
        ? `/api/admin/master/produk/${deleteTarget.id}`
        : `/api/admin/master/layanan/${deleteTarget.id}`;
      const res = await fetch(url, { method: 'DELETE', headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.message || 'Data belum berhasil dihapus.');
        return;
      }
      notify('success', data.message || 'Data berhasil dihapus.');
      setDeleteTarget(null);
      await loadKatalog();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Data belum berhasil dihapus.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header master-catalog-header">
        <div>
          <h1 className="page-title">Pemeliharaan Master Data Produk &amp; Layanan</h1>
          <p className="page-subtitle">Kelola foto, harga, stok, dan status produk serta layanan klinik.</p>
        </div>
        <div className="master-catalog-header__actions">
          <button type="button" className="btn-secondary" onClick={() => {
            setModalError('');
            setFotoProduk(null);
            setProductModalOpen(true);
          }}>
            <Plus size={17} aria-hidden="true" />
            <span>Tambah Produk</span>
          </button>
          <button type="button" className="btn-primary" onClick={() => {
            setModalError('');
            setServiceModalOpen(true);
          }}>
            <Plus size={17} aria-hidden="true" />
            <span>Tambah Layanan</span>
          </button>
        </div>
      </div>
      {catalogError && (
        <div className="alert alert-danger master-catalog-error" role="alert">
          <span>{catalogError}</span>
          <button type="button" className="btn-secondary" disabled={catalogLoading} onClick={() => void loadKatalog()}>
            Coba lagi
          </button>
        </div>
      )}

      <div className="grid-2 master-catalog-grid">
        <section className="card master-catalog-panel" aria-labelledby="master-products-title">
          <div className="master-catalog-panel__header">
            <div>
              <h2 id="master-products-title" className="card-title">Daftar Produk</h2>
              <p>Produk klinik beserta harga dan stok saat ini.</p>
            </div>
            <span className="master-catalog-panel__count">{produk.length}</span>
          </div>
          {catalogLoading && produk.length === 0 ? (
            <p className="master-catalog-state" role="status">Memuat daftar produk...</p>
          ) : !catalogLoading && !catalogError && produk.length === 0 ? (
            <p className="master-catalog-state">Belum ada produk. Tambahkan produk untuk mulai mengelola stok.</p>
          ) : (
            <div className="master-product-grid">
              {produk.map((p) => {
                const aktif = Boolean(p.status_aktif);
                return (
                  <article className="master-product-card" key={p.id_produk}>
                    {p.foto_produk ? (
                      <ProtectedImage
                        className="master-product-card__image"
                        src={`/api/admin/master/produk/${p.id_produk}/foto`}
                        alt={`Foto produk ${p.nama_produk}`}
                        width={640}
                        height={420}
                        loading="lazy"
                      />
                    ) : (
                      <div className="master-product-card__placeholder" role="img" aria-label={`Foto ${p.nama_produk} belum ditambahkan`}>
                        <Package size={32} aria-hidden="true" />
                        <span>Foto belum tersedia</span>
                      </div>
                    )}
                    <div className="master-product-card__body">
                      <div className="master-product-card__meta">
                        <span>{p.nama_kategori}</span>
                        <span className={`badge ${aktif ? 'badge-success' : 'badge-danger'}`}>
                          {aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <h3>{p.nama_produk}</h3>
                      <p className="master-product-card__price">Rp {Number(p.harga_jual).toLocaleString('id-ID')}</p>
                      <p className="master-product-card__stock">Stok {p.stok} {p.satuan}</p>
                      <div className="master-card-actions" role="group" aria-label={`Aksi produk ${p.nama_produk}`}>
                        <button
                          type="button"
                          className="master-card-actions__button"
                          aria-label={`Ubah produk ${p.nama_produk}`}
                          title="Ubah produk"
                          disabled={saving || deleting}
                          onClick={() => {
                            setModalError('');
                            setFotoProduk(null);
                            setEdit({
                              jenis: 'produk',
                              id: p.id_produk,
                              nama: p.nama_produk,
                              nominal: String(p.harga_jual),
                              qty: String(p.stok),
                              foto_produk: p.foto_produk || null,
                            });
                          }}
                        >
                          <Pencil size={18} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="master-card-actions__button"
                          aria-label={`${aktif ? 'Nonaktifkan' : 'Aktifkan'} produk ${p.nama_produk}`}
                          title={aktif ? 'Nonaktifkan produk' : 'Aktifkan produk'}
                          disabled={saving || deleting}
                          onClick={() => void toggleAktif('produk', p.id_produk, aktif)}
                        >
                          {aktif ? <Power size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          className="master-card-actions__button master-card-actions__button--danger"
                          aria-label={`Hapus produk ${p.nama_produk}`}
                          title="Hapus produk"
                          disabled={saving || deleting}
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget({ jenis: 'produk', id: p.id_produk, nama: p.nama_produk });
                          }}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="card master-catalog-panel" aria-labelledby="master-services-title">
          <div className="master-catalog-panel__header">
            <div>
              <h2 id="master-services-title" className="card-title">Daftar Layanan</h2>
              <p>Layanan yang tersedia beserta tarif dan durasi.</p>
            </div>
            <span className="master-catalog-panel__count">{layanan.length}</span>
          </div>
          {catalogLoading && layanan.length === 0 ? (
            <p className="master-catalog-state" role="status">Memuat daftar layanan...</p>
          ) : !catalogLoading && !catalogError && layanan.length === 0 ? (
            <p className="master-catalog-state">Belum ada layanan. Tambahkan layanan klinik untuk ditampilkan di sini.</p>
          ) : (
            <div className="master-service-grid">
              {layanan.map((l) => {
                const aktif = Boolean(l.status_aktif);
                const isGrooming = /grooming|salon/i.test(l.nama_kategori || '');
                return (
                  <article className="master-service-card" key={l.id_layanan}>
                    <div className="master-service-card__top">
                      <div
                        className={`master-service-card__symbol${isGrooming ? ' master-service-card__symbol--grooming' : ''}`}
                        aria-hidden="true"
                      >
                        {isGrooming ? <Scissors size={19} /> : <Stethoscope size={19} />}
                      </div>
                      <span className={`badge ${aktif ? 'badge-success' : 'badge-danger'}`}>
                        {aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <div className="master-service-card__content">
                      <span className="master-service-card__category">{l.nama_kategori}</span>
                      <h3>{l.nama_layanan}</h3>
                      <p className="master-service-card__meta-line">
                        <strong>Rp {Number(l.tarif).toLocaleString('id-ID')}</strong>
                        <span>· {l.estimasi_durasi} mnt</span>
                      </p>
                      <div className="master-card-actions" role="group" aria-label={`Aksi layanan ${l.nama_layanan}`}>
                        <button
                          type="button"
                          className="master-card-actions__button"
                          aria-label={`Ubah layanan ${l.nama_layanan}`}
                          title="Ubah layanan"
                          disabled={saving || deleting}
                          onClick={() => {
                            setModalError('');
                            setEdit({
                              jenis: 'layanan',
                              id: l.id_layanan,
                              nama: l.nama_layanan,
                              nominal: String(l.tarif),
                              qty: String(l.estimasi_durasi),
                              foto_produk: null,
                            });
                          }}
                        >
                          <Pencil size={18} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="master-card-actions__button"
                          aria-label={`${aktif ? 'Nonaktifkan' : 'Aktifkan'} layanan ${l.nama_layanan}`}
                          title={aktif ? 'Nonaktifkan layanan' : 'Aktifkan layanan'}
                          disabled={saving || deleting}
                          onClick={() => void toggleAktif('layanan', l.id_layanan, aktif)}
                        >
                          {aktif ? <Power size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          className="master-card-actions__button master-card-actions__button--danger"
                          aria-label={`Hapus layanan ${l.nama_layanan}`}
                          title="Hapus layanan"
                          disabled={saving || deleting}
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget({ jenis: 'layanan', id: l.id_layanan, nama: l.nama_layanan });
                          }}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus ${deleteTarget?.jenis === 'produk' ? 'produk' : 'layanan'}?`}
        message={`Data "${deleteTarget?.nama || ''}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel={`Hapus ${deleteTarget?.jenis === 'produk' ? 'Produk' : 'Layanan'}`}
        tone="danger"
        loading={deleting}
        onConfirm={hapusMaster}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
      >
        {deleteError && <div className="alert alert-danger" role="alert">{deleteError}</div>}
      </ConfirmDialog>
      <Modal
        open={productModalOpen}
        onClose={closeProductModal}
        title="Tambah Produk Baru"
        description="Lengkapi informasi produk dan unggah foto agar mudah dikenali."
        size="md"
        closeDisabled={saving}
        footer={
          <div className="modal-actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={closeProductModal} disabled={saving}>
              Batal
            </button>
            <button type="submit" form="master-create-product" className="modal-button modal-button--primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Produk'}
            </button>
          </div>
        }
      >
        <form id="master-create-product" onSubmit={handleAddProduk}>
          <div className="form-field">
            <label htmlFor="mp-kat">Kategori Produk</label>
            <select id="mp-kat" value={idKatProduk} onChange={(e) => setIdKatProduk(e.target.value)} required>
              <option value="">-- Pilih Kategori --</option>
              {kategori.filter((k) => k.tipe === 'produk').map((k) => (
                <option key={k.id_kategori} value={k.id_kategori}>{k.nama_kategori}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="mp-nama">Nama Produk</label>
            <input id="mp-nama" value={namaProduk} onChange={(e) => setNamaProduk(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="mp-harga">Harga Jual (Rp)</label>
            <input id="mp-harga" type="number" min={0} value={hargaProduk} onChange={(e) => setHargaProduk(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="mp-stok">Stok Awal</label>
            <input id="mp-stok" type="number" min={0} value={stokProduk} onChange={(e) => setStokProduk(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="mp-foto">Foto Produk</label>
            <ImageDropzone
              id="mp-foto"
              file={fotoProduk}
              onFileSelect={setFotoProduk}
              onError={setModalError}
              title="Pilih atau seret foto produk ke sini"
              hint="JPG, PNG, atau WEBP · maks. 5 MB"
              previewAlt={`Pratinjau foto ${namaProduk || 'produk baru'}`}
              compact
              required
              disabled={saving}
            />
          </div>
          {modalError && <div className="alert alert-danger" role="alert">{modalError}</div>}
        </form>
      </Modal>
      <Modal
        open={serviceModalOpen}
        onClose={closeServiceModal}
        title="Tambah Layanan Baru"
        description="Masukkan kategori, tarif, dan estimasi durasi layanan."
        size="md"
        closeDisabled={saving}
        footer={
          <div className="modal-actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={closeServiceModal} disabled={saving}>
              Batal
            </button>
            <button type="submit" form="master-create-service" className="modal-button modal-button--primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Layanan'}
            </button>
          </div>
        }
      >
        <form id="master-create-service" onSubmit={handleAddLayanan}>
          <div className="form-field">
            <label htmlFor="ml-kat">Kategori Layanan</label>
            <select id="ml-kat" value={idKatLayanan} onChange={(e) => setIdKatLayanan(e.target.value)} required>
              <option value="">-- Pilih Kategori --</option>
              {kategori.filter((k) => k.tipe === 'layanan').map((k) => (
                <option key={k.id_kategori} value={k.id_kategori}>{k.nama_kategori}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="ml-nama">Nama Layanan</label>
            <input id="ml-nama" value={namaLayanan} onChange={(e) => setNamaLayanan(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="ml-tarif">Tarif (Rp)</label>
            <input id="ml-tarif" type="number" min={0} value={tarifLayanan} onChange={(e) => setTarifLayanan(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="ml-durasi">Estimasi Durasi (menit)</label>
            <input id="ml-durasi" type="number" min={1} value={durasiLayanan} onChange={(e) => setDurasiLayanan(e.target.value)} required />
          </div>
          {modalError && <div className="alert alert-danger" role="alert">{modalError}</div>}
        </form>
      </Modal>
      <Modal
        open={Boolean(edit)}
        onClose={closeEditModal}
        title={edit?.jenis === 'produk' ? 'Ubah Produk' : 'Ubah Layanan'}
        description="Perbarui informasi master data yang dipilih."
        size="md"
        closeDisabled={saving}
        footer={
          <div className="modal-actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={closeEditModal} disabled={saving}>
              Batal
            </button>
            <button type="submit" form="master-edit-form" className="modal-button modal-button--primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        }
      >
        {edit && (
          <form id="master-edit-form" onSubmit={(event) => {
            event.preventDefault();
            void simpanEdit();
          }}>
            <div className="form-field">
              <label htmlFor="master-edit-name">Nama {edit.jenis === 'produk' ? 'Produk' : 'Layanan'}</label>
              <input
                id="master-edit-name"
                value={edit.nama}
                onChange={(event) => setEdit({ ...edit, nama: event.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="master-edit-value">{edit.jenis === 'produk' ? 'Harga Jual (Rp)' : 'Tarif (Rp)'}</label>
              <input
                id="master-edit-value"
                type="number"
                min={0}
                value={edit.nominal}
                onChange={(event) => setEdit({ ...edit, nominal: event.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="master-edit-quantity">{edit.jenis === 'produk' ? 'Stok' : 'Estimasi Durasi (menit)'}</label>
              <input
                id="master-edit-quantity"
                type="number"
                min={0}
                value={edit.qty}
                onChange={(event) => setEdit({ ...edit, qty: event.target.value })}
                required
              />
            </div>
            {edit.jenis === 'produk' && (
              <div className="form-field">
                <label htmlFor="master-edit-photo">Foto Produk</label>
                <ImageDropzone
                  id="master-edit-photo"
                  file={fotoProduk}
                  onFileSelect={setFotoProduk}
                  onError={setModalError}
                  title="Pilih atau seret foto baru untuk mengganti"
                  hint="Opsional. JPG, PNG, atau WEBP · maks. 5 MB"
                  showPreview={false}
                  compact
                  disabled={saving}
                />
                {fotoPreview ? (
                  <img className="master-form-image-preview" src={fotoPreview} alt={`Pratinjau foto ${edit.nama}`} width="640" height="420" />
                ) : edit.foto_produk ? (
                  <ProtectedImage
                    className="master-form-image-preview"
                    src={`/api/admin/master/produk/${edit.id}/foto`}
                    alt={`Foto produk ${edit.nama}`}
                    width={640}
                    height={420}
                  />
                ) : (
                  <div className="master-form-image-placeholder">
                    <Package size={24} aria-hidden="true" />
                    <span>Belum ada foto tersimpan</span>
                  </div>
                )}
              </div>
            )}
            {modalError && <div className="alert alert-danger" role="alert">{modalError}</div>}
          </form>
        )}
      </Modal>
    </div>
  );
}

// WF-16: Laporan Omset Finansial (/admin/laporan)
export function AdminLaporanPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();
  const [start, setStart] = useState(() => tanggalLokalHariIni().slice(0, 7) + '-01');
  const [end, setEnd] = useState(() => tanggalLokalHariIni());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    ringkasan?: RingkasanOmset;
    rincianTransaksi?: TransaksiPos[];
    rincianReservasi?: ReservasiLunas[];
  }>({});
  const transaksiList = data.rincianTransaksi || [];
  const reservasiList = data.rincianReservasi || [];
  const totalPos = Number(data.ringkasan?.total_omset_pos || 0);
  const totalReservasi = Number(data.ringkasan?.total_reservasi_lunas || 0);
  const totalGabungan = totalPos + totalReservasi;
  const adaDataUntukDicetak = transaksiList.length > 0 || reservasiList.length > 0;

  const loadLaporan = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/laporan?start=${start}&end=${end}`, { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat laporan omset.');
      setData(await res.json());
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLaporan();
  }, []);

  return (
    <div className="lap-page">
      <div className="page-header">
        <h1 className="page-title">Rekapitulasi Laporan Omset Klinik</h1>
        <p className="page-subtitle">Laporan pendapatan gabungan Kasir POS dan Reservasi Online Lunas.</p>
      </div>
      {loading && <div className="alert alert-info">Menghitung rekap laporan omset...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <section className="card lap-toolbar">
        <div className="lap-toolbar__dates">
          <div className="form-field lap-field">
            <label htmlFor="lap-start">Dari Tanggal</label>
            <input id="lap-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="form-field lap-field">
            <label htmlFor="lap-end">Sampai Tanggal</label>
            <input id="lap-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <button type="button" className="btn-primary lap-apply-btn" onClick={loadLaporan}>
            Tampilkan Laporan
          </button>
        </div>

        <div className="lap-export-group" role="group" aria-label="Ekspor laporan">
          <button
            type="button"
            className="btn-secondary lap-export-btn"
            disabled={loading || !adaDataUntukDicetak || !data.ringkasan}
            onClick={async () => {
              if (!data.ringkasan) return;
              try {
                await unduhLaporanOmsetPdf(start, end, data.ringkasan, transaksiList, reservasiList);
              } catch {
                notify('error', 'PDF laporan gagal dibuat. Silakan coba kembali.');
              }
            }}
          >
            Unduh PDF
          </button>
          <button
            type="button"
            className="btn-secondary lap-export-btn"
            disabled={loading || !adaDataUntukDicetak || !data.ringkasan}
            onClick={() => {
              if (!data.ringkasan) return;
              unduhLaporanOmsetExcel(start, end, data.ringkasan, transaksiList, reservasiList);
            }}
          >
            Unduh Excel
          </button>
          <button
            type="button"
            className="btn-secondary lap-export-btn"
            disabled={loading || !adaDataUntukDicetak || !data.ringkasan}
            onClick={() => {
              if (!data.ringkasan) return;
              unduhLaporanOmsetCsv(start, end, data.ringkasan, transaksiList, reservasiList);
            }}
          >
            Unduh CSV
          </button>
        </div>
      </section>

      <div className="lap-kpi-grid">
        <section className="card lap-kpi-card lap-kpi-card--primary">
          <span className="lap-kpi-label">Total Omset Gabungan</span>
          <strong className="lap-kpi-value">Rp {totalGabungan.toLocaleString('id-ID')}</strong>
          <span className="lap-kpi-meta">
            {transaksiList.length + reservasiList.length} transaksi lunas
          </span>
        </section>
        <section className="card lap-kpi-card">
          <span className="lap-kpi-label">Omset Kasir POS</span>
          <strong className="lap-kpi-value">Rp {totalPos.toLocaleString('id-ID')}</strong>
          <span className="lap-kpi-meta">{data.ringkasan?.jumlah_transaksi || 0} transaksi</span>
        </section>
        <section className="card lap-kpi-card">
          <span className="lap-kpi-label">Reservasi Lunas</span>
          <strong className="lap-kpi-value">Rp {totalReservasi.toLocaleString('id-ID')}</strong>
          <span className="lap-kpi-meta">{data.ringkasan?.jumlah_reservasi_lunas || 0} booking</span>
        </section>
      </div>

      <section className="card lap-section">
        <div className="lap-section__header">
          <h2 className="card-title">Rincian Transaksi POS</h2>
          <span className="master-catalog-panel__count">{transaksiList.length}</span>
        </div>

        <div className="table-wrap lap-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tanggal</th>
                <th>Waktu</th>
                <th>Ringkasan Item</th>
                <th>Pelanggan</th>
                <th>Kasir</th>
                <th>Metode</th>
                <th className="lap-col-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {transaksiList.map((t) => (
                <tr key={t.kode_transaksi}>
                  <td className="lap-col-code">{t.kode_transaksi}</td>
                  <td>{formatTanggalLaporan(t.tanggal_transaksi)}</td>
                  <td className="lap-col-time">{formatWaktuLaporan(t.tanggal_transaksi)}</td>
                  <td className="lap-col-detail">{t.ringkasan_item || '-'}</td>
                  <td>{t.nama_pelanggan}</td>
                  <td>{t.nama_kasir || '-'}</td>
                  <td>{t.metode_pembayaran}</td>
                  <td className="lap-col-num">Rp {Number(t.total_tagihan).toLocaleString('id-ID')}</td>
                </tr>
              ))}
              {transaksiList.length === 0 && (
                <tr>
                  <td colSpan={8}>Belum ada transaksi POS pada periode ini.</td>
                </tr>
              )}
            </tbody>
            {transaksiList.length > 0 && (
              <tfoot>
                <tr className="lap-total-foot">
                  <td colSpan={7}>Total Kasir POS</td>
                  <td className="lap-col-num">Rp {totalPos.toLocaleString('id-ID')}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="lap-mobile-list">
          {transaksiList.length === 0 ? (
            <p className="page-subtitle">Belum ada transaksi POS pada periode ini.</p>
          ) : (
            transaksiList.map((t) => (
              <article className="lap-mobile-card" key={t.kode_transaksi}>
                <div className="lap-mobile-card__top">
                  <strong>{t.kode_transaksi}</strong>
                  <span className="lap-mobile-card__total">Rp {Number(t.total_tagihan).toLocaleString('id-ID')}</span>
                </div>
                <div className="lap-mobile-card__meta">
                  <span>{formatTanggalLaporan(t.tanggal_transaksi)} · {formatWaktuLaporan(t.tanggal_transaksi)}</span>
                  <span className="badge badge-info">{t.metode_pembayaran}</span>
                </div>
                <p className="lap-mobile-card__detail">{t.ringkasan_item || '-'}</p>
                <div className="lap-mobile-card__footer">
                  <span>Pelanggan: {t.nama_pelanggan}</span>
                  <span>Kasir: {t.nama_kasir || '-'}</span>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="card lap-section">
        <div className="lap-section__header">
          <h2 className="card-title">Rincian Reservasi Lunas</h2>
          <span className="master-catalog-panel__count">{reservasiList.length}</span>
        </div>

        <div className="table-wrap lap-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Kode Booking</th>
                <th>Tanggal</th>
                <th>Waktu</th>
                <th>Layanan &amp; Hewan</th>
                <th>Pelanggan</th>
                <th>Metode/Bank</th>
                <th>Status</th>
                <th className="lap-col-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {reservasiList.map((r) => (
                <tr key={r.kode_booking}>
                  <td className="lap-col-code">{r.kode_booking}</td>
                  <td>{formatTanggalLaporan(r.tanggal_reservasi)}</td>
                  <td className="lap-col-time">{formatWaktuLaporan(r.waktu_bayar || r.jam_reservasi)}</td>
                  <td className="lap-col-detail">
                    {r.nama_layanan || '-'} · {r.nama_hewan || '-'}
                  </td>
                  <td>{r.nama_pelanggan}</td>
                  <td>{r.bank_pengirim || '-'}</td>
                  <td>
                    <span className="badge badge-success">{r.status_pembayaran || 'Lunas'}</span>
                  </td>
                  <td className="lap-col-num">Rp {Number(r.total_biaya).toLocaleString('id-ID')}</td>
                </tr>
              ))}
              {reservasiList.length === 0 && (
                <tr>
                  <td colSpan={8}>Belum ada reservasi lunas pada periode ini.</td>
                </tr>
              )}
            </tbody>
            {reservasiList.length > 0 && (
              <tfoot>
                <tr className="lap-total-foot">
                  <td colSpan={7}>Total Reservasi Lunas</td>
                  <td className="lap-col-num">Rp {totalReservasi.toLocaleString('id-ID')}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="lap-mobile-list">
          {reservasiList.length === 0 ? (
            <p className="page-subtitle">Belum ada reservasi lunas pada periode ini.</p>
          ) : (
            reservasiList.map((r) => (
              <article className="lap-mobile-card" key={r.kode_booking}>
                <div className="lap-mobile-card__top">
                  <strong>{r.kode_booking}</strong>
                  <span className="lap-mobile-card__total">Rp {Number(r.total_biaya).toLocaleString('id-ID')}</span>
                </div>
                <div className="lap-mobile-card__meta">
                  <span>{formatTanggalLaporan(r.tanggal_reservasi)} · {formatWaktuLaporan(r.waktu_bayar || r.jam_reservasi)}</span>
                  <span className="badge badge-success">{r.status_pembayaran || 'Lunas'}</span>
                </div>
                <p className="lap-mobile-card__detail">
                  {r.nama_layanan || '-'} · {r.nama_hewan || '-'}
                </p>
                <div className="lap-mobile-card__footer">
                  <span>{r.nama_pelanggan}</span>
                  <span>{r.bank_pengirim || '-'}</span>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

