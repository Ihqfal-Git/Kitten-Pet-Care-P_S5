import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Calendar,
  Clock,
  MapPin,
  Minus,
  Phone,
  Plus,
  Scissors,
  Search,
  Star,
  Stethoscope,
} from 'lucide-react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { tanggalLokalHariIni } from '../lib/utils';
import { AntreanItem, KategoriItem, LayananItem, ProdukItem, SlotItem } from '../types';

function WaveDivider({ flip = false }: { flip?: boolean }) {
  return (
    <div className={`wave-divider ${flip ? 'rose-to-white' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 1440 40" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
        <path
          d="M0,20 C240,42 480,0 720,20 C960,40 1200,2 1440,20 L1440,40 L0,40 Z"
          fill={flip ? '#FFFFFF' : '#FFF5F8'}
        />
      </svg>
    </div>
  );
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

function SiteFooter() {
  return (
    <>
      <footer className="site-footer-band">
        <img src="/cats/cat-3-walk.png" alt="" aria-hidden="true" className="cat-companion cat-pos-walk" />
        <div className="section-inner footer-grid">
          <div>
            <strong style={{ fontSize: '1.1rem' }}>Kitten Pet Care Padang</strong>
            <p className="page-subtitle" style={{ fontSize: '0.88rem', marginTop: '0.5rem' }}>
              Klinik kesehatan kucing, salon grooming, dan pet shop terintegrasi di Kota Padang bersama drh. Marzha.
            </p>
            <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.88rem' }}>
              <a href="https://wa.me/6285256928709" target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                <Phone size={15} aria-hidden="true" />
                <span>WA Poli Dokter: 0852-5692-8709</span>
              </a>
              <a href="https://wa.me/6285142251021" target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                <Phone size={15} aria-hidden="true" />
                <span>WA Pet Shop &amp; Grooming: 0851-4225-1021</span>
              </a>
            </div>
          </div>
          <div>
            <strong style={{ display: 'block', marginBottom: '0.6rem' }}>Menu Halaman</strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.9rem' }}>
              <Link to="/">Beranda</Link>
              <Link to="/layanan">Layanan Klinik &amp; Grooming</Link>
              <Link to="/katalog">Katalog Toko Pet Shop</Link>
              <Link to="/antrean-live">Antrean Live</Link>
              <Link to="/kontak">Kontak &amp; Lokasi</Link>
            </div>
          </div>
          <div>
            <strong style={{ display: 'block', marginBottom: '0.6rem' }}>Jam Operasional</strong>
            <div style={{ fontSize: '0.88rem', color: 'var(--color-text-muted)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <span>Poli Dokter: 09.00 - 18.00 WIB</span>
              <span>Salon Grooming: 09.00 - 20.00 WIB</span>
              <span>Pet Shop &amp; Kasir: 09.00 - 20.00 WIB</span>
            </div>
          </div>
          <div>
            <strong style={{ display: 'block', marginBottom: '0.6rem' }}>Lokasi Klinik</strong>
            <p style={{ fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Kec. Kuranji, Kota Padang, Sumatera Barat.
            </p>
            <a
              href="https://maps.google.com/?q=Jl.+Dr.+Moh.+Hatta+No.+37+Pasar+Ambacang+Padang"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ marginTop: '0.65rem', minHeight: 38, padding: '0.4rem 0.85rem', fontSize: '0.84rem' }}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>Buka Google Maps</span>
            </a>
          </div>
        </div>
      </footer>
      <div className="footer-bottom">
        <div className="section-inner" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>&copy; 2026 Kitten Pet Care Padang. Sistem Informasi Pelayanan Terpadu.</span>
          <span>Poli Medis drh. Marzha</span>
        </div>
      </div>
    </>
  );
}

// WF-01: Beranda (/) — Fokus Pengenalan Klinik, Cek Kuota Jadwal, Alur Kunjungan & FAQ (Tanpa duplikasi Layanan/Katalog/Antrean)
export function BerandaPage() {
  const { user } = useAuth();
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [showTop, setShowTop] = useState(false);

  const [selectedTanggal, setSelectedTanggal] = useState(() => tanggalLokalHariIni());
  const [slotHasil, setSlotHasil] = useState<SlotItem[] | null>(null);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    fetch(`/api/jadwal-slot?tanggal=${selectedTanggal}`)
      .then((r) => (r.ok ? r.json() : { slots: [] }))
      .then((d) => setSlots(d.slots || []))
      .catch(() => undefined);
  }, [selectedTanggal]);

  const handleCekKuota = (e: FormEvent) => {
    e.preventDefault();
    setSlotHasil(slots);
  };

  return (
    <div>
      {/* 1. Hero Banner */}
      <section className="hero-banner" style={{ backgroundImage: `url('/hero-cat.jpg')` }}>
        <div className="hero-scrim" aria-hidden="true" />
        <div className="section-inner" style={{ width: '100%' }}>
          <div className="hero-content">
            <h1 className="hero-headline">
              Perawatan <span className="hero-highlight-badge">Terpadu</span> Untuk Kucing Kesayangan
            </h1>
            <p className="hero-sub">
              Klinik kesehatan hewan, salon grooming, dan pet shop di Kota Padang. Ditangani langsung oleh <strong>drh. Marzha</strong> dengan reservasi slot terjadwal.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Link
                to={user ? (user.role === 'pelanggan' ? '/pelanggan/reservasi' : '/admin/dashboard') : '/login'}
                className="btn-primary"
              >
                <span>{user ? 'Buka Portal Saya' : 'Booking Jadwal Online'}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/layanan" className="btn-white">
                Jelajahi Layanan
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Quick-Action Bar: Cek Kuota & Pintu Masuk ke Menu Khusus */}
      <div className="section-inner quick-bar-wrap">
        <div className="quick-bar">
          <form className="quick-bar-search" onSubmit={handleCekKuota}>
            <Calendar size={18} color="#C2185B" aria-hidden="true" />
            <input
              type="date"
              aria-label="Pilih tanggal cek kuota"
              value={selectedTanggal}
              onChange={(e) => setSelectedTanggal(e.target.value)}
              style={{
                border: '1px solid #fbcfe8',
                borderRadius: 6,
                padding: '0.45rem 0.6rem',
                fontSize: '0.88rem',
                background: '#ffffff',
                flex: 1,
                minHeight: 40,
              }}
            />
            <button type="submit" className="btn-primary" style={{ minHeight: 40, padding: '0.45rem 0.9rem' }}>
              Cek Kuota
            </button>
          </form>

          <Link to="/layanan" className="quick-bar-link">
            <Stethoscope size={18} aria-hidden="true" />
            <span>Menu Layanan</span>
          </Link>
          <Link to="/katalog" className="quick-bar-link">
            <Scissors size={18} aria-hidden="true" />
            <span>Katalog Toko</span>
          </Link>
          <Link to="/antrean-live" className="quick-bar-link alt">
            <Activity size={18} aria-hidden="true" />
            <span>Antrean Live</span>
          </Link>
        </div>

        {slotHasil && (
          <div className="card" style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.88rem' }}>Kuota {selectedTanggal}:</strong>
              {slotHasil.slice(0, 4).map((s) => (
                <span key={s.id_slot} className={`badge ${s.sisa_kuota > 0 ? 'badge-success' : 'badge-danger'}`}>
                  {s.jam_mulai.slice(0, 5)}-{s.jam_selesai.slice(0, 5)} (Sisa {s.sisa_kuota})
                </span>
              ))}
            </div>
            <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary" style={{ minHeight: 38, padding: '0.4rem 0.9rem' }}>
              Lanjut Booking
            </Link>
          </div>
        )}

        {/* Elemen 3: Trust & Social Proof Strip */}
        <div className="grid-3" style={{ marginTop: '1.25rem', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
          <div className="card" style={{ textAlign: 'center', padding: '1rem' }}>
            <div className="tabular" style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-primary-hover)' }}>
              2020
            </div>
            <div className="page-subtitle" style={{ fontSize: '0.84rem', marginTop: '0.15rem' }}>
              Melayani Kucing Padang Sejak September 2020
            </div>
          </div>
          <div className="card" style={{ textAlign: 'center', padding: '1rem' }}>
            <div className="tabular" style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-primary-hover)' }}>
              drh. Marzha
            </div>
            <div className="page-subtitle" style={{ fontSize: '0.84rem', marginTop: '0.15rem' }}>
              Dokter Hewan Berizin Resmi (SIP Aktif)
            </div>
          </div>
          <div className="card" style={{ textAlign: 'center', padding: '1rem' }}>
            <div className="tabular" style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-primary-hover)' }}>
              4.9 / 5.0
            </div>
            <div className="page-subtitle" style={{ fontSize: '0.84rem', marginTop: '0.15rem' }}>
              Rata-Rata Penilaian Pemilik Kucing
            </div>
          </div>
          <div className="card" style={{ textAlign: 'center', padding: '1rem' }}>
            <div className="tabular" style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-primary-hover)' }}>
              1.200+
            </div>
            <div className="page-subtitle" style={{ fontSize: '0.84rem', marginTop: '0.15rem' }}>
              Kunjungan Medis &amp; Grooming Tercatat
            </div>
          </div>
        </div>
      </div>

      {/* 3. Seksi Profil Klinik & Praktik Tunggal drh. Marzha */}
      <WaveDivider />
      <section className="band-rose">
        <img src="/cats/cat-4-hang.png" alt="" aria-hidden="true" className="cat-companion cat-pos-hang" />
        <img src="/cats/cat-1-curl.png" alt="" aria-hidden="true" className="cat-companion cat-pos-curl" />
        <div className="section-inner">
          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div>
              <div className="eyebrow">Tentang Kitten Pet Care</div>
              <h2 className="page-title">Klinik Khusus Kucing Bersama drh. Marzha</h2>
              <p className="page-subtitle" style={{ marginTop: '0.75rem' }}>
                Berdiri sejak 2020 di Kota Padang, Kitten Pet Care memadukan praktik dokter hewan berizin resmi dengan perawatan grooming higienis dan ketersediaan kebutuhan harian kucing.
              </p>
              <div className="card" style={{ marginTop: '1.15rem' }}>
                <div className="list-row">
                  <span>Dokter Penanggung Jawab</span>
                  <strong>drh. Marzha (SIP Resmi)</strong>
                </div>
                <div className="list-row">
                  <span>Beroperasi Sejak</span>
                  <strong>September 2020 • Kota Padang</strong>
                </div>
                <div className="list-row">
                  <span>Keunggulan Perawatan</span>
                  <strong>Cek Fisik Dokter Sebelum Grooming</strong>
                </div>
                <div className="list-row">
                  <span>Sistem Antrean Ruang</span>
                  <strong>Terpisah (Medis &amp; Grooming)</strong>
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <img
                src="/service-vet.jpg"
                alt="Pemeriksaan klinis kucing oleh dokter hewan di Kitten Pet Care"
                style={{ width: '100%', height: 320, objectFit: 'cover', display: 'block' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Seksi Alur 3 Langkah & FAQ Akordeon */}
      <WaveDivider flip />
      <section className="band-white">
        <img src="/cats/cat-2-leap.png" alt="" aria-hidden="true" className="cat-companion cat-pos-leap" />
        <div className="section-inner">
          {/* Elemen 4: Ringkasan 4 Pilar Layanan Berfokus Manfaat (Detail tarif ada di /layanan & /katalog) */}
          <div style={{ marginBottom: '2.5rem' }}>
            <div className="section-heading-center" style={{ marginBottom: '1.5rem' }}>
              <div className="eyebrow">Solusi Perawatan</div>
              <h2 className="page-title">4 Layanan Utama untuk Kucing Anda</h2>
              <p className="page-subtitle">
                Dirancang agar kucing lebih tenang, sehat, dan pemilik tidak perlu berpindah tempat.
              </p>
            </div>
            <div className="grid-2">
              <div className="card">
                <div className="eyebrow">01 • Kesehatan Klinis</div>
                <h3 className="card-title">Poli Medis drh. Marzha</h3>
                <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>
                  Penanganan cepat keluhan sakit, vaksinasi, dan pencatatan E-Rekam Medis agar riwayat alergi maupun pengobatan selalu aman terpantau.
                </p>
              </div>
              <div className="card">
                <div className="eyebrow">02 • Kebersihan &amp; Kulit</div>
                <h3 className="card-title">Salon Grooming Terawasi</h3>
                <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>
                  Bulu bebas kusut, jamur, dan kutu dengan pemeriksaan kondisi fisik gratis oleh dokter sebelum kucing dimandikan.
                </p>
              </div>
              <div className="card">
                <div className="eyebrow">03 • Titip Inap Aman</div>
                <h3 className="card-title">Penitipan Harian (Pet Boarding)</h3>
                <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>
                  Bepergian lebih tenang dengan kandang bersih, jadwal makan teratur, serta pengawasan kesehatan harian langsung oleh dokter hewan.
                </p>
              </div>
              <div className="card">
                <div className="eyebrow">04 • Kebutuhan Harian</div>
                <h3 className="card-title">Pet Shop &amp; Obat Resep</h3>
                <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>
                  Pakan, vitamin, dan tebus resep pulang tersedia langsung di meja depan tanpa perlu mencari ke toko lain.
                </p>
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="eyebrow">Alur Kunjungan</div>
              <h2 className="card-title">3 Langkah Reservasi Online</h2>
              <div className="list-row">
                <span>1. Lengkapi profil kucing &amp; riwayat alergi</span>
                <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>Langkah 1</span>
              </div>
              <div className="list-row">
                <span>2. Pilih layanan &amp; slot jam yang tersedia</span>
                <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>Langkah 2</span>
              </div>
              <div className="list-row">
                <span>3. Unggah bukti transfer lunas &amp; pantau tiket</span>
                <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>Langkah 3</span>
              </div>
              <div style={{ marginTop: '1rem' }}>
                <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-primary">
                  Mulai Booking Sekarang
                </Link>
              </div>
            </div>

            <div>
              <div className="eyebrow">Pertanyaan Umum</div>
              <h2 className="page-title" style={{ fontSize: '1.65rem', marginBottom: '1rem' }}>
                Informasi Sebelum Berkunjung
              </h2>
              <div className="faq-list">
                {[
                  {
                    q: 'Mengapa reservasi online mewajibkan pembayaran lunas 100%?',
                    a: 'Pembayaran lunas mengunci kuota slot praktik drh. Marzha secara pasti agar tidak terjadi jadwal ganda. Anda memiliki batas waktu 30 menit untuk mengunggah bukti transfer.',
                  },
                  {
                    q: 'Apa perbedaan nomor antrean DR dan GR?',
                    a: 'Kode DR-xx khusus untuk Poli Medis dokter hewan (drh. Marzha), sedangkan kode GR-xx untuk Salon Grooming agar antrean tidak bercampur.',
                  },
                  {
                    q: 'Apakah pasien datang langsung (Walk-In) tetap dilayani?',
                    a: 'Ya. Staf Admin & Kasir dapat menerbitkan tiket antrean Walk-In (DR/GR) di meja depan untuk pasien darurat maupun ritel toko.',
                  },
                ].map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div className="faq-item" key={item.q}>
                      <button
                        type="button"
                        className="faq-trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      >
                        <span>{item.q}</span>
                        <span className="faq-icon" aria-hidden="true">
                          {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                        </span>
                      </button>
                      {isOpen && <div className="faq-answer">{item.a}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Elemen 6: Testimoni Pemilik Kucing (Data Contoh / Dummy) */}
          <div style={{ marginTop: '2.5rem' }}>
            <div className="section-heading-center" style={{ marginBottom: '1.5rem' }}>
              <div className="eyebrow">Cerita Pemilik Kucing</div>
              <h2 className="page-title">Pengalaman Klien di Kitten Pet Care</h2>
            </div>
            <div className="grid-3">
              {[
                {
                  nama: 'Rina Putri',
                  kucing: 'Milo (Persia, 2 Tahun)',
                  ulasan:
                    'Booking jam vaksin jadi gampang, tidak perlu antre lama di tempat dan catatan alerginya langsung tersimpan.',
                },
                {
                  nama: 'Fajar Pratama',
                  kucing: 'Oyen (Domestik, 1 Tahun)',
                  ulasan:
                    'Sebelum mandi jamur diperiksa dulu sama drh. Marzha. Pulang grooming bulunya bersih dan tidak stres.',
                },
                {
                  nama: 'Nadia Sari',
                  kucing: 'Luna (British Shorthair, 3 Tahun)',
                  ulasan:
                    'Titip inap 4 hari saat keluar kota sangat tenang karena dikabari kondisi makannya dan diawasi dokter.',
                },
              ].map((t) => (
                <article className="card" key={t.nama} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '0.2rem', color: 'var(--color-accent)', marginBottom: '0.5rem' }} aria-label="Rating 5 dari 5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={15} fill="currentColor" aria-hidden="true" />
                      ))}
                    </div>
                    <p className="page-subtitle" style={{ fontSize: '0.9rem', color: 'var(--color-text-main)' }}>
                      &ldquo;{t.ulasan}&rdquo;
                    </p>
                  </div>
                  <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.65rem' }}>
                    <strong style={{ display: 'block', fontSize: '0.92rem' }}>{t.nama}</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{t.kucing}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* CTA Bawah Halaman */}
          <div className="showcase-promo" style={{ marginTop: '2.5rem', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ flex: '1 1 320px' }}>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>
                Siap Menjadwalkan Kunjungan Kucing Anda?
              </h2>
              <p style={{ marginTop: '0.35rem', fontSize: '0.92rem', opacity: 0.95 }}>
                Kunci kuota konsultasi drh. Marzha atau perawatan grooming langsung secara online.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              <Link to={user ? '/pelanggan/reservasi' : '/login'} className="btn-white">
                Booking Jadwal Online
              </Link>
              <a
                href="https://wa.me/6285256928709"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
              >
                <Phone size={16} aria-hidden="true" />
                <span>Chat WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />

      {showTop && (
        <button
          type="button"
          className="scroll-top-btn"
          aria-label="Kembali ke atas"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      )}
    </div>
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
    <div>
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
    <div>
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
    <div>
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
    <div>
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
