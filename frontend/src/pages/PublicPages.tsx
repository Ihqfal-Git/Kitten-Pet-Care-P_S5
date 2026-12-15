import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, MapPin, Phone, Search } from 'lucide-react';
import { io } from 'socket.io-client';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { AntreanItem, KategoriItem, LayananItem, ProdukItem } from '../types';

export { BerandaPage } from './BerandaPage';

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
                <article className="showcase-card">
                  <img src="/service-vet.jpg" alt="Poli Medis drh. Marzha" className="showcase-thumb" />
                  <div className="showcase-body">
                    <div>
                      <div className="eyebrow">Kode Antrean DR</div>
                      <h2 className="card-title">Poli Medis Dokter (drh. Marzha)</h2>
                      {medis.map((m) => (
                        <div className="list-row" key={m.id_layanan}>
                          <div>
                            <strong>{m.nama_layanan}</strong>
                            <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                              Estimasi {m.estimasi_durasi} menit
                            </div>
                          </div>
                          <span className="price-text">Rp {Number(m.tarif).toLocaleString('id-ID')}</span>
                        </div>
                      ))}
                    </div>
                    <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary">
                      Booking Poli Medis
                    </Link>
                  </div>
                </article>

                <article className="showcase-card">
                  <img src="/service-grooming.jpg" alt="Salon Grooming Kucing" className="showcase-thumb" />
                  <div className="showcase-body">
                    <div>
                      <div className="eyebrow">Kode Antrean GR</div>
                      <h2 className="card-title">Salon Grooming Kucing</h2>
                      {grooming.map((g) => (
                        <div className="list-row" key={g.id_layanan}>
                          <div>
                            <strong>{g.nama_layanan}</strong>
                            <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                              Estimasi {g.estimasi_durasi} menit
                            </div>
                          </div>
                          <span className="price-text">Rp {Number(g.tarif).toLocaleString('id-ID')}</span>
                        </div>
                      ))}
                    </div>
                    <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary">
                      Booking Salon Grooming
                    </Link>
                  </div>
                </article>
              </div>

              {penitipan.length > 0 && (
                <article className="card" style={{ marginTop: '1.5rem', borderColor: '#fbcfe8', background: 'var(--color-primary-surface)' }}>
                  <div className="eyebrow">Pet Boarding</div>
                  <h2 className="card-title">Penitipan Kucing Harian</h2>
                  <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
                    Layanan titip inap harian dengan kandang bersih, jadwal makan teratur, dan pengawasan kondisi fisik langsung oleh drh. Marzha.
                  </p>
                  <div className="grid-2">
                    {penitipan.map((p) => (
                      <div className="card" key={p.id_layanan}>
                        <div className="list-row">
                          <div>
                            <strong>{p.nama_layanan}</strong>
                            <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                              {p.deskripsi || 'Tarif per hari / 24 jam'}
                            </div>
                          </div>
                          <span className="price-text">Rp {Number(p.tarif).toLocaleString('id-ID')} / hari</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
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
    </div>
  );
}

// Halaman Khusus: Katalog Toko Pet Shop (/katalog) — Gaya Our Shop Kutto (Sidebar Filter + Grid)
export function KatalogPage() {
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

                <h2 className="card-title" style={{ marginTop: '1.25rem' }}>
                  Kategori
                </h2>
                <button
                  type="button"
                  className={`shop-cat-btn ${selectedKat === 'all' ? 'active' : ''}`}
                  onClick={() => setSelectedKat('all')}
                >
                  <span>Semua Produk</span>
                  <span>{produk.length}</span>
                </button>
                {kategori.map((k) => (
                  <button
                    type="button"
                    key={k.id_kategori}
                    className={`shop-cat-btn ${selectedKat === k.id_kategori ? 'active' : ''}`}
                    onClick={() => setSelectedKat(k.id_kategori)}
                  >
                    <span>{k.nama_kategori}</span>
                    <span>{produk.filter((p) => p.id_kategori === k.id_kategori).length}</span>
                  </button>
                ))}
              </aside>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h2 className="card-title" style={{ marginBottom: 0 }}>
                    Daftar Produk ({filteredProduk.length})
                  </h2>
                </div>

                {filteredProduk.length === 0 ? (
                  <div className="card">
                    <p className="page-subtitle">Tidak ada produk yang sesuai filter.</p>
                  </div>
                ) : (
                  <div className="grid-3">
                    {filteredProduk.map((item) => (
                      <article className="card" key={item.id_produk} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.7rem' }}>
                        <div>
                          <div className="eyebrow">{item.nama_kategori}</div>
                          <strong>{item.nama_produk}</strong>
                          <div className="page-subtitle" style={{ fontSize: '0.84rem' }}>
                            {item.deskripsi || 'Produk tersedia di meja depan kasir toko.'}
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--color-border)', paddingTop: '0.7rem' }}>
                          <span className="price-text">Rp {Number(item.harga_jual).toLocaleString('id-ID')}</span>
                          <span className={`badge ${item.stok > 0 ? 'badge-success' : 'badge-danger'}`}>
                            {item.stok > 0 ? `Stok ${item.stok} ${item.satuan}` : 'Habis'}
                          </span>
                        </div>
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
    </div>
  );
}

// Halaman Khusus: Papan Antrean Live Mobile Web (/antrean-live)
export function AntreanLivePage() {
  const [medis, setMedis] = useState<AntreanItem[]>([]);
  const [grooming, setGrooming] = useState<AntreanItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAntrean = async () => {
    try {
      const res = await fetch('/api/antrean/live');
      if (!res.ok) return;
      const data = await res.json();
      setMedis(data.medis || []);
      setGrooming(data.grooming || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAntrean();
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socket.on('antrean:updated', loadAntrean);
    const interval = setInterval(loadAntrean, 10000);
    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, []);

  const aktifMedis =
    medis.find((a) => a.status_antrean === 'Sedang Dilayani' || a.status_antrean === 'Dipanggil')
      ?.nomor_antrean || 'DR-00';
  const aktifGrooming =
    grooming.find((a) => a.status_antrean === 'Sedang Dilayani' || a.status_antrean === 'Dipanggil')
      ?.nomor_antrean || 'GR-00';

  return (
    <div className="public-page">
      <PageBanner title="Papan Antrean Live" current="Antrean Live" />

      <section className="band-white">
        <div className="section-inner">
          {loading && <div className="alert alert-info">Memuat status antrean hari ini...</div>}

          <div className="grid-2">
            <section className="queue-card-clinical">
              <div className="eyebrow">Poli Medis Dokter (drh. Marzha)</div>
              <div className="queue-big-num">{aktifMedis}</div>
              <div className="page-subtitle">
                Menunggu: {medis.filter((m) => m.status_antrean === 'Menunggu').length} • Total Hari Ini: {medis.length}
              </div>
            </section>

            <section className="queue-card-clinical">
              <div className="eyebrow">Salon Grooming Kucing</div>
              <div className="queue-big-num">{aktifGrooming}</div>
              <div className="page-subtitle">
                Menunggu: {grooming.filter((g) => g.status_antrean === 'Menunggu').length} • Total Hari Ini: {grooming.length}
              </div>
            </section>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

// Halaman Khusus: Kontak & Lokasi Klinik (/kontak) — Gaya Contact Us Kutto
export function KontakPage() {
  return (
    <div className="public-page">
      <PageBanner title="Kontak & Lokasi Klinik" current="Kontak" />

      <section className="band-white">
        <div className="section-inner">
          <div className="grid-2">
            <div className="card">
              <div className="eyebrow">Hubungi Langsung</div>
              <h2 className="card-title">Layanan Informasi &amp; WhatsApp Klinik</h2>
              <div className="list-row">
                <span>Poli Medis (drh. Marzha)</span>
                <a href="https://wa.me/6285256928709" target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>
                  0852-5692-8709
                </a>
              </div>
              <div className="list-row">
                <span>Pet Shop &amp; Salon Grooming</span>
                <a href="https://wa.me/6285142251021" target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>
                  0851-4225-1021
                </a>
              </div>
              <div className="list-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} aria-hidden="true" /> Jam Poli Dokter
                </span>
                <strong>09.00 - 18.00 WIB</strong>
              </div>
              <div className="list-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} aria-hidden="true" /> Jam Salon &amp; Toko
                </span>
                <strong>09.00 - 20.00 WIB</strong>
              </div>
            </div>

            <div className="card" style={{ background: 'var(--color-primary-surface)', borderColor: '#fbcfe8' }}>
              <div className="eyebrow">Alamat Lengkap</div>
              <h2 className="card-title">Kitten Pet Care Padang</h2>
              <p className="page-subtitle">
                Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Kecamatan Kuranji, Kota Padang, Sumatera Barat (Kode Pos 25152).
              </p>
              <div style={{ marginTop: '1.25rem' }}>
                <a
                  href="https://maps.google.com/?q=Jl.+Dr.+Moh.+Hatta+No.+37+Pasar+Ambacang+Padang"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary"
                >
                  <MapPin size={16} aria-hidden="true" />
                  <span>Lihat Rute di Google Maps</span>
                </a>
              </div>
            </div>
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
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nama, setNama] = useState('');
  const [telepon, setTelepon] = useState('');
  const [alamat, setAlamat] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Login gagal.');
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
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Registrasi gagal.');
        setMessage({ type: 'success', text: 'Akun berhasil dibuat. Silakan masuk.' });
        setMode('login');
      }
    } catch (err) {
      setMessage({ type: 'error', text: String((err as Error).message) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="card" style={{ maxWidth: 480, margin: '0 auto', borderRadius: 'var(--radius-md)', padding: '1.75rem' }}>
      <div className="eyebrow">Akses Portal</div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.1rem' }}>
        <button
          type="button"
          className={mode === 'login' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('login')}
        >
          Masuk Akun
        </button>
        <button
          type="button"
          className={mode === 'register' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('register')}
        >
          Daftar Pelanggan Baru
        </button>
      </div>

      <h1 className="card-title">{mode === 'login' ? 'Masuk ke Kitten Pet Care' : 'Registrasi Pemilik Kucing'}</h1>

      {message && (
        <div className={`alert ${message.type === 'error' ? 'alert-danger' : 'alert-success'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {mode === 'register' && (
          <>
            <div className="form-field">
              <label htmlFor="reg-nama">Nama Lengkap</label>
              <input id="reg-nama" value={nama} onChange={(e) => setNama(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="reg-telp">Nomor WhatsApp</label>
              <input id="reg-telp" value={telepon} onChange={(e) => setTelepon(e.target.value)} placeholder="0812xxxxxxxx" required />
            </div>
            <div className="form-field">
              <label htmlFor="reg-alamat">Alamat Domisili</label>
              <input id="reg-alamat" value={alamat} onChange={(e) => setAlamat(e.target.value)} />
            </div>
          </>
        )}

        <div className="form-field">
          <label htmlFor="auth-email">Email</label>
          <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="form-field">
          <label htmlFor="auth-pass">Password</label>
          <input id="auth-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>

        <button className="btn-primary" type="submit" disabled={submitting} style={{ width: '100%' }}>
          {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Buat Akun'}
        </button>
      </form>
    </section>
  );
}
