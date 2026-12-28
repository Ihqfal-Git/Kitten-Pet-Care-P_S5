import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Mail,
  MapPin,
  MessageCircle,
  PawPrint,
  Phone,
  RefreshCw,
  Scissors,
  Search,
  Stethoscope,
  TriangleAlert,
} from 'lucide-react';
import { AntreanLiveBoard, useAntreanLive } from '../components/AntreanLiveBoard';
import { Modal } from '../components/Modal';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { KategoriItem, LayananItem, ProdukItem } from '../types';

export { BerandaPage } from './BerandaPage';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: {
              theme: 'outline';
              size: 'large';
              text: 'signin_with' | 'signup_with';
              shape: 'rectangular';
              width: number;
            },
          ) => void;
        };
      };
    };
  }
}

async function readAuthResponse(res: Response) {
  try {
    return await res.json();
  } catch {
    throw new Error(
      res.ok
        ? 'Respons layanan login tidak dapat dibaca.'
        : 'Layanan login belum dapat dihubungi. Coba lagi.'
    );
  }
}

function PageBanner({ title, current }: { title: string; current: string }) {
  return (
    <section className="page-hero-banner" style={{ backgroundImage: `url('/hero-cat.jpg')` }}>
      <div className="hero-scrim" aria-hidden="true" />
      <div className="section-inner" style={{ position: 'relative', zIndex: 2, width: '100%' }}>
        <h1 className="page-hero-title">{title}</h1>
        <div className="page-breadcrumb">
          <Link to="/">Beranda</Link>
          <span aria-hidden="true">|</span>
          <span>{current}</span>
        </div>
      </div>
    </section>
  );
}

// Halaman Khusus: Layanan Klinik & Grooming (/layanan)
export function LayananPage() {
  const { user } = useAuth();
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [selectedService, setSelectedService] = useState<LayananItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/katalog')
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat daftar layanan.');
        return res.json();
      })
      .then((data) => setLayanan(data.layanan || []))
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false));
  }, []);

  const medis = layanan.filter((l) => l.nama_kategori.toLowerCase().includes('medis'));
  const grooming = layanan.filter((l) => l.nama_kategori.toLowerCase().includes('grooming'));
  const penitipan = layanan.filter((l) => l.nama_kategori.toLowerCase().includes('penitipan'));

  return (
    <div className="public-page">
      <PageBanner title="Layanan Klinik, Grooming & Penitipan" current="Layanan" />

      <section className="band-white">
        <div className="section-inner">
          {loading && <div className="alert alert-info">Memuat daftar layanan...</div>}
          {error && <div className="alert alert-danger">{error}</div>}

          {!loading && !error && (
            <>
              <div className="grid-2">
                <article className="showcase-card" data-reveal>
                  <img src="/service-vet.jpg" alt="Poli Medis drh. Marzha" className="showcase-thumb" />
                  <div className="showcase-body">
                    <div>
                      <div className="eyebrow">Kode Antrean DR</div>
                      <h2 className="card-title">Poli Medis Dokter (drh. Marzha)</h2>
                      <p className="public-service-hours">
                        <Clock size={14} aria-hidden="true" />
                        <span>Buka setiap hari 09.00–18.00 WIB</span>
                      </p>
                      <div className="public-service-list">
                        {medis.map((m) => (
                          <div className="list-row public-service-list-row" key={m.id_layanan}>
                            <div className="public-service-list-row__info">
                              <strong>{m.nama_layanan}</strong>
                              <div className="public-service-list-row__meta">
                                Estimasi {m.estimasi_durasi} menit
                              </div>
                            </div>
                            <div className="public-service-list-row__actions">
                              <span className="price-text">Rp {Number(m.tarif).toLocaleString('id-ID')}</span>
                              <button
                                type="button"
                                className="btn-secondary public-service-detail-btn"
                                onClick={() => setSelectedService(m)}
                              >
                                <Eye size={15} aria-hidden="true" />
                                <span>Detail</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary">
                      Booking Poli Medis
                    </Link>
                  </div>
                </article>

                <article className="showcase-card" data-reveal>
                  <img src="/service-grooming.jpg" alt="Salon Grooming Kucing" className="showcase-thumb" />
                  <div className="showcase-body">
                    <div>
                      <div className="eyebrow">Kode Antrean GR</div>
                      <h2 className="card-title">Salon Grooming Kucing</h2>
                      <p className="public-service-hours">
                        <Clock size={14} aria-hidden="true" />
                        <span>Buka setiap hari 09.00–20.00 WIB</span>
                      </p>
                      <div className="public-service-list">
                        {grooming.map((g) => (
                          <div className="list-row public-service-list-row" key={g.id_layanan}>
                            <div className="public-service-list-row__info">
                              <strong>{g.nama_layanan}</strong>
                              <div className="public-service-list-row__meta">
                                Estimasi {g.estimasi_durasi} menit
                              </div>
                            </div>
                            <div className="public-service-list-row__actions">
                              <span className="price-text">Rp {Number(g.tarif).toLocaleString('id-ID')}</span>
                              <button
                                type="button"
                                className="btn-secondary public-service-detail-btn"
                                onClick={() => setSelectedService(g)}
                              >
                                <Eye size={15} aria-hidden="true" />
                                <span>Detail</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary">
                      Booking Salon Grooming
                    </Link>
                  </div>
                </article>
              </div>

              {penitipan.length > 0 && (
                <article className="card public-boarding-card" data-reveal>
                  <div className="eyebrow">Pet Boarding</div>
                  <h2 className="card-title">Penitipan Kucing Harian</h2>
                  <p className="page-subtitle public-boarding-card__intro">
                    Layanan titip inap harian dengan kandang bersih, jadwal makan teratur, dan pengawasan kondisi fisik langsung oleh drh. Marzha.
                  </p>
                  <div className="grid-2 public-boarding-grid">
                    {penitipan.map((p) => (
                      <div className="card public-boarding-item" key={p.id_layanan}>
                        <div className="public-service-list-row__info">
                          <strong>{p.nama_layanan}</strong>
                          <div className="public-service-list-row__meta">
                            {p.deskripsi || 'Tarif per hari / 24 jam'}
                          </div>
                        </div>
                        <div className="public-boarding-item__footer">
                          <span className="price-text">Rp {Number(p.tarif).toLocaleString('id-ID')} / hari</span>
                          <button
                            type="button"
                            className="btn-secondary public-service-detail-btn"
                            onClick={() => setSelectedService(p)}
                          >
                            <Eye size={15} aria-hidden="true" />
                            <span>Detail</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="public-boarding-actions">
                    <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary">
                      Pesan Penitipan Online
                    </Link>
                    <a
                      href="https://wa.me/6285142251021"
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary"
                    >
                      <Phone size={16} aria-hidden="true" />
                      <span>Tanya Ketersediaan Kandang (WA)</span>
                    </a>
                  </div>
                </article>
              )}
            </>
          )}
        </div>
      </section>
      <SiteFooter />
      <Modal
        open={Boolean(selectedService)}
        onClose={() => setSelectedService(null)}
        title={selectedService?.nama_layanan || 'Detail layanan'}
        description={selectedService?.nama_kategori}
        size="md"
        footer={
          selectedService && (
            <div className="modal-actions">
              <a
                className="modal-button modal-button--secondary"
                href="https://wa.me/6285256928709"
                target="_blank"
                rel="noreferrer"
              >
                <Phone size={16} aria-hidden="true" />
                <span>Tanya klinik</span>
              </a>
              <Link className="modal-button modal-button--primary" to={user ? '/pelanggan/reservasi' : '/login'}>
                Booking Layanan
              </Link>
            </div>
          )
        }
      >
        {selectedService && (
          <div className="modal-detail-list">
            <div><strong>Kategori</strong><span>{selectedService.nama_kategori}</span></div>
            <div><strong>Tarif</strong><span>Rp {Number(selectedService.tarif).toLocaleString('id-ID')}</span></div>
            <div><strong>Estimasi durasi</strong><span>{selectedService.estimasi_durasi} menit</span></div>
            <p>{selectedService.deskripsi || 'Informasi layanan belum tersedia. Hubungi klinik untuk detail lebih lanjut.'}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ProductPhoto({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="katalog-product-photo katalog-product-photo--placeholder" role="img" aria-label={`Foto ${alt} belum tersedia`}>
        <span>Foto belum tersedia</span>
      </div>
    );
  }

  return (
    <img
      className="katalog-product-photo"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

// Halaman Khusus: Katalog Toko Pet Shop (/katalog) — Gaya Our Shop Kutto (Sidebar Filter + Grid)
export function KatalogPage() {
  const [selectedProduct, setSelectedProduct] = useState<ProdukItem | null>(null);
  const [kategori, setKategori] = useState<KategoriItem[]>([]);
  const [produk, setProduk] = useState<ProdukItem[]>([]);
  const [selectedKat, setSelectedKat] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/katalog')
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat katalog produk.');
        return res.json();
      })
      .then((data) => {
        setKategori((data.kategori || []).filter((k: KategoriItem) => k.tipe === 'produk'));
        setProduk(data.produk || []);
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false));
  }, []);

  const q = search.toLowerCase();
  const filteredProduk = produk.filter((p) => {
    const matchText = p.nama_produk.toLowerCase().includes(q);
    const matchKat = selectedKat === 'all' || p.id_kategori === selectedKat;
    return matchText && matchKat;
  });

  return (
    <div className="public-page">
      <PageBanner title="Katalog Produk Pet Shop" current="Katalog Toko" />

      <section className="band-white">
        <div className="section-inner">
          {loading && <div className="alert alert-info">Memuat produk toko...</div>}
          {error && <div className="alert alert-danger">{error}</div>}

          {!loading && !error && (
            <div className="shop-layout">
              <aside>
                <div className="form-field">
                  <label htmlFor="cari-produk">Cari Produk</label>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input
                      id="cari-produk"
                      type="search"
                      placeholder="Nama barang / vitamin..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <span className="btn-primary" style={{ padding: '0 0.85rem', cursor: 'default' }} aria-hidden="true">
                      <Search size={17} />
                    </span>
                  </div>
                </div>

                <h2 className="card-title shop-cat-title">
                  Kategori
                </h2>
                <div className="shop-cat-list" role="tablist" aria-label="Filter kategori produk">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedKat === 'all'}
                    className={`shop-cat-btn ${selectedKat === 'all' ? 'active' : ''}`}
                    onClick={() => setSelectedKat('all')}
                  >
                    <span>Semua Produk</span>
                    <span>{produk.length}</span>
                  </button>
                  {kategori.map((k) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedKat === k.id_kategori}
                      key={k.id_kategori}
                      className={`shop-cat-btn ${selectedKat === k.id_kategori ? 'active' : ''}`}
                      onClick={() => setSelectedKat(k.id_kategori)}
                    >
                      <span>{k.nama_kategori}</span>
                      <span>{produk.filter((p) => p.id_kategori === k.id_kategori).length}</span>
                    </button>
                  ))}
                </div>
              </aside>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                  <h2 className="card-title" style={{ marginBottom: 0 }}>
                    Daftar Produk ({filteredProduk.length})
                  </h2>
                </div>

                {filteredProduk.length === 0 ? (
                  <div className="card">
                    <p className="page-subtitle">Tidak ada produk yang sesuai filter.</p>
                  </div>
                ) : (
                  <div className="grid-3 katalog-grid">
                    {filteredProduk.map((item) => (
                      <article className="card katalog-card" key={item.id_produk} data-reveal>
                        <div className="katalog-card__body">
                          <ProductPhoto
                            src={item.foto_produk}
                            alt={item.nama_produk}
                          />
                          <div className="eyebrow katalog-card__eyebrow">{item.nama_kategori}</div>
                          <strong className="katalog-card__title">{item.nama_produk}</strong>
                          <div className="page-subtitle katalog-card__desc">
                            {item.deskripsi || 'Produk tersedia di meja depan kasir toko.'}
                          </div>
                        </div>
                        <div className="katalog-card__meta">
                          <span className="price-text">Rp {Number(item.harga_jual).toLocaleString('id-ID')}</span>
                          <span className={`badge ${item.stok > 0 ? 'badge-success' : 'badge-danger'}`}>
                            {item.stok > 0 ? `Stok ${item.stok} ${item.satuan}` : 'Habis'}
                          </span>
                        </div>
                        <button type="button" className="btn-secondary katalog-card__btn" onClick={() => setSelectedProduct(item)}>
                          <Eye size={15} aria-hidden="true" />
                          <span>Detail</span>
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
      <SiteFooter />
      <Modal
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct?.nama_produk || 'Detail produk'}
        description={selectedProduct?.nama_kategori}
        size="md"
        footer={
          <div className="modal-actions">
            <a
              className="modal-button modal-button--primary"
              href="https://wa.me/6285142251021"
              target="_blank"
              rel="noreferrer"
            >
              <Phone size={16} aria-hidden="true" />
              <span>Tanya ketersediaan via WhatsApp</span>
            </a>
          </div>
        }
      >
        {selectedProduct && (
          <div className="modal-detail-list">
            <ProductPhoto
              src={selectedProduct.foto_produk}
              alt={selectedProduct.nama_produk}
            />
            <div><strong>Kategori</strong><span>{selectedProduct.nama_kategori}</span></div>
            <div><strong>Harga</strong><span>Rp {Number(selectedProduct.harga_jual).toLocaleString('id-ID')}</span></div>
            <div><strong>Stok</strong><span>{selectedProduct.stok > 0 ? `${selectedProduct.stok} ${selectedProduct.satuan}` : 'Stok habis'}</span></div>
            <p>{selectedProduct.deskripsi || 'Informasi produk belum tersedia. Hubungi toko untuk detail lebih lanjut.'}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

// Halaman Khusus: Papan Antrean Live Mobile Web (/antrean-live)
export function AntreanLivePage() {
  const live = useAntreanLive();

  return (
    <div className="public-page queue-page">
      <PageBanner title="Papan Antrean Live" current="Antrean Live" />

      <section className="band-white">
        <div className="section-inner">
          <AntreanLiveBoard data={live} />
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function isClinicUnitOpenWib(openHour: number, closeHour: number): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const minutesNow = hour * 60 + minute;
  return minutesNow >= openHour * 60 && minutesNow < closeHour * 60;
}

const CLINIC_ADDRESS =
  'Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Kecamatan Kuranji, Kota Padang, Sumatera Barat 25152';

// Halaman Khusus: Kontak & Lokasi Klinik (/kontak)
export function KontakPage() {
  const [copied, setCopied] = useState(false);
  const medisOpen = isClinicUnitOpenWib(9, 18);
  const groomingOpen = isClinicUnitOpenWib(9, 20);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(CLINIC_ADDRESS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="public-page">
      <PageBanner title="Kontak & Lokasi Klinik" current="Kontak" />

      <section className="band-white">
        <div className="section-inner">
          <div className="kontak-grid">
            <div className="card kontak-card" data-reveal>
              <div className="eyebrow">Hubungi Langsung</div>
              <h2 className="card-title">Layanan Informasi &amp; WhatsApp</h2>

              <div className="kontak-channels">
                <div className="kontak-channel">
                  <div className="kontak-channel__info">
                    <span className="kontak-channel__icon kontak-channel__icon--medis" aria-hidden="true">
                      <Stethoscope size={19} />
                    </span>
                    <div>
                      <div className="kontak-channel__title">
                        <strong>Poli Medis (drh. Marzha)</strong>
                        <span className={`kontak-status-pill ${medisOpen ? 'is-open' : 'is-closed'}`}>
                          {medisOpen ? 'Buka' : 'Tutup'}
                        </span>
                      </div>
                      <span className="kontak-channel__meta">09.00–18.00 WIB · 0852-5692-8709</span>
                    </div>
                  </div>
                  <a
                    href="https://wa.me/6285256928709"
                    target="_blank"
                    rel="noreferrer"
                    className="kontak-wa-btn"
                  >
                    <MessageCircle size={15} aria-hidden="true" />
                    <span>Chat WA</span>
                  </a>
                </div>

                <div className="kontak-channel">
                  <div className="kontak-channel__info">
                    <span className="kontak-channel__icon kontak-channel__icon--grooming" aria-hidden="true">
                      <Scissors size={19} />
                    </span>
                    <div>
                      <div className="kontak-channel__title">
                        <strong>Pet Shop &amp; Salon Grooming</strong>
                        <span className={`kontak-status-pill ${groomingOpen ? 'is-open' : 'is-closed'}`}>
                          {groomingOpen ? 'Buka' : 'Tutup'}
                        </span>
                      </div>
                      <span className="kontak-channel__meta">09.00–20.00 WIB · 0851-4225-1021</span>
                    </div>
                  </div>
                  <a
                    href="https://wa.me/6285142251021"
                    target="_blank"
                    rel="noreferrer"
                    className="kontak-wa-btn"
                  >
                    <MessageCircle size={15} aria-hidden="true" />
                    <span>Chat WA</span>
                  </a>
                </div>
              </div>

              <div className="kontak-card__footer">
                <span className="kontak-schedule-note">
                  <Clock size={15} aria-hidden="true" />
                  <span>Buka setiap hari (Senin–Minggu)</span>
                </span>
              </div>
            </div>

            <div className="card kontak-card kontak-card--address" data-reveal>
              <div className="eyebrow">Alamat Lengkap</div>
              <h2 className="card-title">Kitten Pet Care Padang</h2>
              <p className="kontak-address-text">{CLINIC_ADDRESS}</p>
              <p className="kontak-address-hint">
                Mudah dijangkau dari area Pasar Ambacang. Tersedia area parkir di depan klinik.
              </p>

              <div className="kontak-actions">
                <a
                  href="https://maps.google.com/?q=Jl.+Dr.+Moh.+Hatta+No.+37+Pasar+Ambacang+Padang"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary"
                >
                  <MapPin size={16} aria-hidden="true" />
                  <span>Lihat Rute</span>
                </a>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleCopyAddress()}
                >
                  {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  <span>{copied ? 'Alamat tersalin' : 'Salin alamat'}</span>
                </button>
              </div>

              <div className="kontak-card__footer">
                <Link to="/pelanggan/reservasi" className="kontak-booking-link">
                  Ingin langsung atur jadwal kunjungan? Booking online →
                </Link>
              </div>
            </div>
          </div>

          <div className="kontak-map-card">
            <iframe
              title="Peta lokasi Kitten Pet Care Padang"
              src="https://maps.google.com/maps?q=Jl.+Dr.+Moh.+Hatta+No.+37,+Pasar+Ambacang,+Kuranji,+Padang&t=&z=16&ie=UTF8&iwloc=&output=embed"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

// WF-04: Halaman Autentikasi Login & Registrasi (/login)
export function AuthPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [nama, setNama] = useState('');
  const [telepon, setTelepon] = useState('');
  const [alamat, setAlamat] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [allowResend, setAllowResend] = useState(false);
  const [authConfig, setAuthConfig] = useState<{
    googleEnabled: boolean;
    googleClientId: string;
    emailVerificationEnabled: boolean;
  } | null>(null);
  const [authConfigLoading, setAuthConfigLoading] = useState(true);
  const [authConfigError, setAuthConfigError] = useState('');
  const [googleButtonLoading, setGoogleButtonLoading] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState<{
    credential: string;
    email: string;
    nama_lengkap: string;
  } | null>(null);
  const googleButtonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then(async (res) => {
        const data = await readAuthResponse(res);
        if (!res.ok) throw new Error(data.message || 'Pengaturan login belum dapat dimuat.');
        return data;
      })
      .then((data) => {
        if (active) setAuthConfig(data);
      })
      .catch((error) => {
        if (active) setAuthConfigError(String(error.message || error));
      })
      .finally(() => {
        if (active) setAuthConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const token = new URLSearchParams(location.search).get('verify_email');
    if (!token) return;

    let active = true;
    setSubmitting(true);
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await readAuthResponse(res);
        if (!res.ok) throw new Error(data.message || 'Email belum dapat diverifikasi.');
        if (!active) return;
        setMessage({ type: 'success', text: data.message });
        setAllowResend(false);
        setSubmitting(false);
        navigate('/login', { replace: true });
      })
      .catch((error) => {
        if (active) setMessage({ type: 'error', text: String(error.message || error) });
      })
      .finally(() => {
        if (active) setSubmitting(false);
      });
    return () => {
      active = false;
    };
  }, [location.search, navigate]);

  const handleGoogleCredential = async (credential: string) => {
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const data = await readAuthResponse(res);
      if (!res.ok) {
        if (data.code === 'PHONE_REQUIRED') {
          const profileEmail = typeof data.profile?.email === 'string' ? data.profile.email : '';
          const profileName = typeof data.profile?.nama_lengkap === 'string' ? data.profile.nama_lengkap : '';
          setPendingGoogle({
            credential,
            email: profileEmail,
            nama_lengkap: profileName,
          });
          setNama((prev) => prev || profileName);
          setMode('register');
          setMessage(null);
          return;
        }
        throw new Error(data.message || 'Google Sign-In belum berhasil.');
      }
      setPendingGoogle(null);
      setSession(data.token, data.user);
      navigate(data.user.role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard');
    } catch (error) {
      setMessage({ type: 'error', text: String((error as Error).message) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingGoogle) return;
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credential: pendingGoogle.credential,
          nama_lengkap: nama.trim() || pendingGoogle.nama_lengkap,
          no_telepon: telepon.trim(),
          alamat: alamat.trim(),
        }),
      });
      const data = await readAuthResponse(res);
      if (!res.ok) {
        if (res.status === 401) {
          setPendingGoogle(null);
        }
        throw new Error(data.message || 'Pendaftaran dengan Google belum berhasil.');
      }
      setPendingGoogle(null);
      setSession(data.token, data.user);
      navigate(data.user.role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard');
    } catch (error) {
      setMessage({ type: 'error', text: String((error as Error).message) });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const clientId = authConfig?.googleClientId;
    const button = googleButtonRef.current;
    if (!clientId || !button || pendingGoogle) return;

    let active = true;
    setGoogleButtonLoading(true);
    const renderGoogleButton = () => {
      if (!active || !window.google || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) void handleGoogleCredential(response.credential);
        },
      });
      googleButtonRef.current.replaceChildren();
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        text: mode === 'register' ? 'signup_with' : 'signin_with',
        shape: 'rectangular',
        width: Math.max(240, Math.min(400, googleButtonRef.current.clientWidth || 380)),
      });
      setGoogleButtonLoading(false);
    };

    if (window.google) {
      renderGoogleButton();
    } else {
      let script = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderGoogleButton);
      script.addEventListener('error', () => {
        if (active) {
          setGoogleButtonLoading(false);
          setAuthConfigError('Tombol Google tidak dapat dimuat. Kamu tetap bisa masuk dengan email.');
        }
      }, { once: true });
      return () => {
        active = false;
        script?.removeEventListener('load', renderGoogleButton);
      };
    }

    return () => {
      active = false;
    };
  }, [authConfig?.googleClientId, mode, pendingGoogle]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (mode === 'register' && password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Konfirmasi password belum sama.' });
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await readAuthResponse(res);
        if (!res.ok) {
          if (data.code === 'EMAIL_NOT_VERIFIED') setAllowResend(true);
          throw new Error(data.message || 'Login gagal.');
        }
        setSession(data.token, data.user);
        navigate(data.user.role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard');
      } else {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama_lengkap: nama,
            email,
            password,
            no_telepon: telepon,
            alamat,
          }),
        });
        const data = await readAuthResponse(res);
        if (!res.ok) {
          if (data.code === 'VERIFICATION_EMAIL_FAILED') setAllowResend(true);
          throw new Error(data.message || 'Registrasi gagal.');
        }
        setAllowResend(true);
        setMessage({ type: 'success', text: 'Tautan verifikasi sudah dikirim. Cek kotak masuk email untuk mengaktifkan akun.' });
        setConfirmPassword('');
        setConfirmPasswordVisible(false);
        setMode('login');
      }
    } catch (err) {
      setMessage({ type: 'error', text: String((err as Error).message) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    try {
      const res = await fetch('/api/auth/verify-email/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await readAuthResponse(res);
      if (!res.ok) throw new Error(data.message || 'Tautan verifikasi belum dapat dikirim.');
      setMessage({ type: 'success', text: data.message });
      setAllowResend(false);
    } catch (error) {
      setMessage({ type: 'error', text: String((error as Error).message) });
    } finally {
      setResending(false);
    }
  };

  const googleAuthBlock = authConfig?.googleEnabled && !authConfigError ? (
    <div className="auth-google-section">
      {googleButtonLoading && <span role="status" className="auth-google-loading">Memuat tombol Google...</span>}
      <div className="auth-google-button" ref={googleButtonRef} />
      <div className="auth-divider">
        <span>{mode === 'login' ? 'atau masuk dengan email' : 'atau daftar dengan email'}</span>
      </div>
    </div>
  ) : null;

  return (
    <section className="auth-page motion-pop-in">
      <div className="auth-layout">
        <aside className="auth-visual" aria-label="Kitten Pet Care">
          <img
            className="auth-visual__image"
            src="/auth-cat-care.jpg"
            alt="Anak kucing Ragdoll bersantai di bantal lembut Kitten Pet Care"
            width="896"
            height="1200"
            fetchPriority="high"
          />
          <div className="auth-visual__scrim" aria-hidden="true" />
          <div className="auth-visual__copy">
            <div className="auth-visual__brand-row">
              <span className="auth-visual__icon" aria-hidden="true">
                <PawPrint size={18} />
              </span>
              <p className="auth-visual__brand">Kitten Pet Care</p>
            </div>
            <h2 className="auth-visual__headline">Perawatan tenang untuk si manis.</h2>
            <p className="auth-visual__caption">
              Atur jadwal kunjungan, pantau antrean langsung, dan simpan riwayat kesehatan kucingmu di satu tempat.
            </p>
          </div>

          <svg
            className="auth-visual__wave auth-visual__wave--desktop"
            viewBox="0 0 110 800"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M110,0 L48,0 C98,165 0,295 44,445 C82,575 18,690 58,800 L110,800 Z"
              fill="#ffffff"
            />
          </svg>
          <svg
            className="auth-visual__wave auth-visual__wave--mobile"
            viewBox="0 0 600 64"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,36 C160,72 320,0 600,32 L600,64 L0,64 Z"
              fill="#ffffff"
            />
          </svg>
        </aside>

        <div className="auth-form-panel">
          {!pendingGoogle && (
            <div className="auth-mode-switch" role="tablist" aria-label="Pilih akses portal">
              <span
                className={`auth-mode-switch__thumb ${mode === 'register' ? 'is-register' : ''}`}
                aria-hidden="true"
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-mode-switch__button ${mode === 'login' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('login');
                  setMessage(null);
                  setPasswordVisible(false);
                  setConfirmPasswordVisible(false);
                  setConfirmPassword('');
                }}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-mode-switch__button ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('register');
                  setMessage(null);
                  setPasswordVisible(false);
                  setConfirmPasswordVisible(false);
                  setConfirmPassword('');
                }}
              >
                Daftar pelanggan
              </button>
            </div>
          )}

          {pendingGoogle ? (
            <div key="google-complete" className="auth-panel-content">
              <h1 className="auth-title">Lengkapi data akun</h1>
              <p className="auth-intro">
                Satu langkah lagi — isi nomor WhatsApp aktif untuk menyelesaikan pendaftaran pelanggan.
              </p>

              <div className="auth-google-linked" role="status">
                <CheckCircle2 size={18} aria-hidden="true" />
                <div>
                  <strong>{pendingGoogle.nama_lengkap || 'Akun Google'}</strong>
                  <span>{pendingGoogle.email}</span>
                </div>
              </div>

              {message && (
                <div
                  className={`auth-message ${message.type === 'error' ? 'is-error' : 'is-success'}`}
                  role={message.type === 'error' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {message.type === 'error'
                    ? <TriangleAlert size={18} aria-hidden="true" />
                    : <CheckCircle2 size={18} aria-hidden="true" />}
                  <span>{message.text}</span>
                </div>
              )}

              <form onSubmit={handleCompleteGoogleRegister}>
                <div className="form-field">
                  <label htmlFor="g-nama">Nama lengkap</label>
                  <input
                    id="g-nama"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama sesuai identitas"
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="g-telp">Nomor WhatsApp</label>
                  <input
                    id="g-telp"
                    type="tel"
                    inputMode="tel"
                    value={telepon}
                    onChange={(e) => setTelepon(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    autoComplete="tel"
                    autoFocus
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="g-alamat">Alamat domisili <span>(opsional)</span></label>
                  <input
                    id="g-alamat"
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    placeholder="Jalan, kelurahan, kota"
                    autoComplete="street-address"
                  />
                </div>

                <button className="btn-primary auth-submit" type="submit" disabled={submitting}>
                  {submitting ? 'Menyimpan akun...' : 'Selesaikan pendaftaran'}
                </button>
              </form>

              <button
                type="button"
                className="auth-google-back"
                disabled={submitting}
                onClick={() => {
                  setPendingGoogle(null);
                  setMessage(null);
                }}
              >
                Gunakan akun Google lain
              </button>
            </div>
          ) : (
            <div key={mode} className="auth-panel-content">
              <h1 className="auth-title">{mode === 'login' ? 'Selamat datang kembali' : 'Buat akun pelanggan'}</h1>
              <p className="auth-intro">
                {mode === 'login'
                  ? 'Masuk untuk melihat jadwal dan perawatan kucingmu.'
                  : 'Daftar cepat dengan Google atau lengkapi formulir di bawah.'}
              </p>

              {googleAuthBlock}

              {mode === 'register' && authConfigError && (
                <div className="auth-config-note" role="status">
                  <TriangleAlert size={18} aria-hidden="true" />
                  <span>{authConfigError}</span>
                </div>
              )}

              {message && (
                <div
                  className={`auth-message ${message.type === 'error' ? 'is-error' : 'is-success'}`}
                  role={message.type === 'error' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {message.type === 'error'
                    ? <TriangleAlert size={18} aria-hidden="true" />
                    : <CheckCircle2 size={18} aria-hidden="true" />}
                  <span>{message.text}</span>
                </div>
              )}
              {allowResend && mode === 'login' && (
                <button
                  className="auth-resend"
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending || !email}
                >
                  <RefreshCw size={17} aria-hidden="true" />
                  {resending ? 'Mengirim ulang...' : 'Kirim ulang tautan verifikasi'}
                </button>
              )}

              <form onSubmit={handleSubmit}>
                {mode === 'register' && (
                  <>
                    <div className="form-field">
                      <label htmlFor="reg-nama">Nama lengkap</label>
                      <input
                        id="reg-nama"
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Nama sesuai identitas"
                        autoComplete="name"
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="reg-telp">Nomor WhatsApp</label>
                      <input
                        id="reg-telp"
                        type="tel"
                        value={telepon}
                        onChange={(e) => setTelepon(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        autoComplete="tel"
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="reg-alamat">Alamat domisili <span>(opsional)</span></label>
                      <input
                        id="reg-alamat"
                        value={alamat}
                        onChange={(e) => setAlamat(e.target.value)}
                        placeholder="Jalan, kelurahan, kota"
                        autoComplete="street-address"
                      />
                    </div>
                  </>
                )}

              <div className="form-field">
                <label htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="auth-pass">Password</label>
                <div className="auth-password-control">
                  <input
                    id="auth-pass"
                    type={passwordVisible ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Masukkan password' : 'Minimal 8 karakter'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                  <button
                    className="auth-password-toggle"
                    type="button"
                    aria-label={passwordVisible ? 'Sembunyikan password' : 'Tampilkan password'}
                    aria-pressed={passwordVisible}
                    onClick={() => setPasswordVisible((visible) => !visible)}
                  >
                    {passwordVisible
                      ? <EyeOff size={19} aria-hidden="true" />
                      : <Eye size={19} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {mode === 'register' && (
                <div className="form-field">
                  <label htmlFor="auth-confirm-pass">Konfirmasi password</label>
                  <div className="auth-password-control">
                    <input
                      id="auth-confirm-pass"
                      type={confirmPasswordVisible ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password"
                      autoComplete="new-password"
                      required
                    />
                    <button
                      className="auth-password-toggle"
                      type="button"
                      aria-label={confirmPasswordVisible ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                      aria-pressed={confirmPasswordVisible}
                      onClick={() => setConfirmPasswordVisible((visible) => !visible)}
                    >
                      {confirmPasswordVisible
                        ? <EyeOff size={19} aria-hidden="true" />
                        : <Eye size={19} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && !authConfigLoading && !authConfig?.emailVerificationEnabled && (
                <div className="auth-config-note" role="status">
                  <Mail size={18} aria-hidden="true" />
                  <span>Registrasi email menunggu pengaturan layanan pengiriman email. Kamu tetap bisa mencoba daftar dengan Google.</span>
                </div>
              )}

              <button
                className="btn-primary auth-submit"
                type="submit"
                disabled={submitting || (mode === 'register' && !authConfigLoading && !authConfig?.emailVerificationEnabled)}
              >
                {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk ke akun' : 'Buat akun'}
              </button>
            </form>

            {authConfigLoading && <p className="auth-provider-loading" role="status">Memuat opsi masuk...</p>}
          </div>
          )}
        </div>
      </div>
    </section>
  );
}
