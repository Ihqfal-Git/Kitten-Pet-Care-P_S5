import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Check,
  Clock,
  MapPin,
  Minus,
  Phone,
  Plus,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Stethoscope,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { tanggalLokalHariIni } from '../lib/utils';
import { SlotItem } from '../types';

const PILAR_LAYANAN = [
  {
    num: '01',
    eyebrow: 'Kesehatan Klinis',
    title: 'Poli Medis drh. Marzha',
    desc: 'Penanganan cepat keluhan sakit, vaksinasi, dan pencatatan E-Rekam Medis agar riwayat alergi maupun pengobatan selalu aman terpantau.',
    image: '/service-vet.jpg',
    alt: 'Dokter hewan memeriksa kucing dengan stetoskop di ruang periksa Kitten Pet Care',
    tag: 'Kode antrean DR',
    cta: 'Lihat layanan medis',
    to: '/layanan',
    icon: Stethoscope,
  },
  {
    num: '02',
    eyebrow: 'Kebersihan & Kulit',
    title: 'Salon Grooming Terawasi',
    desc: 'Bulu bebas kusut, jamur, dan kutu dengan pemeriksaan kondisi fisik oleh dokter sebelum kucing dimandikan.',
    image: '/service-grooming.jpg',
    alt: 'Kucing Persia berbulu tebal disikat dengan lembut saat sesi salon grooming',
    tag: 'Kode antrean GR',
    cta: 'Pilihan perawatan bulu',
    to: '/layanan',
    icon: Scissors,
  },
  {
    num: '03',
    eyebrow: 'Titip Inap Aman',
    title: 'Penitipan Harian (Pet Boarding)',
    desc: 'Bepergian lebih tenang dengan kandang bersih, jadwal makan teratur, serta pengawasan kesehatan harian langsung oleh dokter hewan.',
    image: '/service-boarding.jpg',
    alt: 'Kucing oranye putih beristirahat tenang di tempat tidur empuk dalam kandang penitipan kaca dan kayu yang bersih',
    tag: 'Kandang terawasi',
    cta: 'Tanya ketersediaan kandang',
    to: '/layanan',
    icon: ShieldCheck,
  },
  {
    num: '04',
    eyebrow: 'Kebutuhan Harian',
    title: 'Pet Shop & Obat Resep',
    desc: 'Pakan, vitamin, dan tebus resep pulang tersedia langsung di meja depan tanpa perlu mencari ke toko lain.',
    image: '/service-shop.jpg',
    alt: 'Kucing oranye putih duduk di meja kayu pet shop klinik bersama tas belanja, pakan, vitamin, dan botol obat resep',
    tag: 'Siap dibawa pulang',
    cta: 'Jelajahi katalog toko',
    to: '/katalog',
    icon: ShoppingBag,
  },
];

const LANGKAH_RESERVASI = [
  {
    num: '01',
    title: 'Lengkapi profil kucing',
    desc: 'Catat nama, usia, berat, dan riwayat alergi agar dokter serta groomer tahu kondisi si kecil sebelum kedatangan.',
  },
  {
    num: '02',
    title: 'Pilih layanan & slot jam',
    desc: 'Tentukan Poli Medis (DR), Salon Grooming (GR), atau penitipan, lalu kunci tanggal dan jam yang tersedia.',
  },
  {
    num: '03',
    title: 'Unggah bukti transfer & pantau tiket',
    desc: 'Selesaikan pembayaran lunas dan unggah bukti dalam 30 menit. Tiket digital langsung tersimpan di dasbor Anda.',
  },
];

const TESTIMONI = [
  {
    nama: 'Rina Putri',
    kucing: 'Milo (Persia, 2 Tahun)',
    ulasan:
      'Booking jam vaksin jadi gampang, tidak perlu antre lama di tempat dan catatan alerginya langsung tersimpan.',
    avatar: '/cats/cat-1-curl.png',
  },
  {
    nama: 'Fajar Pratama',
    kucing: 'Oyen (Domestik, 1 Tahun)',
    ulasan:
      'Sebelum mandi jamur diperiksa dulu sama drh. Marzha. Pulang grooming bulunya bersih dan tidak stres.',
    avatar: '/cats/cat-2-leap.png',
  },
  {
    nama: 'Nadia Sari',
    kucing: 'Luna (British Shorthair, 3 Tahun)',
    ulasan:
      'Titip inap 4 hari saat keluar kota sangat tenang karena dikabari kondisi makannya dan diawasi dokter.',
    avatar: '/cats/cat-3-walk.png',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Mengapa reservasi online mewajibkan pembayaran lunas 100%?',
    a: 'Pembayaran lunas mengunci kuota slot praktik drh. Marzha secara pasti agar tidak terjadi jadwal ganda. Anda memiliki batas waktu 30 menit untuk mengunggah bukti transfer.',
  },
  {
    q: 'Apa perbedaan nomor antrean DR dan GR?',
    a: 'Kode DR-xx khusus untuk Poli Medis dokter hewan (drh. Marzha), sedangkan kode GR-xx untuk Salon Grooming agar antrean tidak bercampur.',
  },
  {
    q: 'Apakah pasien datang langsung (walk-in) tetap dilayani?',
    a: 'Ya. Staf Admin & Kasir dapat menerbitkan tiket antrean walk-in (DR/GR) di meja depan untuk pasien darurat maupun pembelian ritel toko.',
  },
  {
    q: 'Bagaimana cara memesan penitipan harian?',
    a: 'Pilih layanan penitipan pada halaman booking atau hubungi WhatsApp Pet Shop & Grooming di 0851-4225-1021 untuk memastikan ketersediaan kandang pada tanggal Anda.',
  },
  {
    q: 'Kapan jam operasional klinik?',
    a: 'Poli Medis drh. Marzha melayani pukul 09.00–18.00 WIB. Salon Grooming, Pet Shop, dan kasir buka setiap hari pukul 09.00–20.00 WIB.',
  },
];

// WF-01: Beranda (/) — Layout editorial bergambar: hero, profil klinik, 4 pilar layanan,
// alur reservasi, testimoni, FAQ, dan footer closing yang terungkap saat scroll.
export function BerandaPage() {
  const { user } = useAuth();
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [showTop, setShowTop] = useState(false);

  const [selectedTanggal, setSelectedTanggal] = useState(() => tanggalLokalHariIni());
  const [slotHasil, setSlotHasil] = useState<SlotItem[] | null>(null);

  const bookingTo = user
    ? user.role === 'pelanggan'
      ? '/pelanggan/reservasi'
      : '/admin/dashboard'
    : '/login';
  const bookingLabel = user ? 'Buka Portal Saya' : 'Booking Jadwal';

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch(`/api/jadwal-slot?tanggal=${selectedTanggal}`)
      .then((r) => (r.ok ? r.json() : { slots: [] }))
      .then((d) => {
        if (alive) setSlots(d.slots || []);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selectedTanggal]);

  const handleCekKuota = (e: FormEvent) => {
    e.preventDefault();
    setSlotHasil(slots);
  };

  return (
    <div className="public-page landing-page">
      {/* 1–2. Hero Banner & Quick-Action Bar: dipertahankan persis seperti desain semula */}
      <div className="lp-top">
        <section className="hero-banner" style={{ backgroundImage: `url('/hero-cat.jpg')` }}>
          <div className="hero-scrim" aria-hidden="true" />
          <div className="section-inner" style={{ width: '100%' }}>
            <div className="hero-content">
              <h1 className="hero-headline">
                Perawatan <span className="hero-highlight-badge">Terpadu</span> Untuk Kucing Kesayangan
              </h1>
              <p className="hero-sub">
                Klinik kesehatan hewan, salon grooming, dan pet shop di Kota Padang. Ditangani langsung oleh{' '}
                <strong>drh. Marzha</strong> dengan reservasi slot terjadwal.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.5rem' }}>
                <Link to={bookingTo} className="btn-primary">
                  <span>{bookingLabel}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link to="/layanan" className="btn-white">
                  Jelajahi Layanan
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="section-inner quick-bar-wrap">
          <div className="quick-bar">
            <form className="quick-bar-search" onSubmit={handleCekKuota}>
              <input
                type="date"
                aria-label="Pilih tanggal cek kuota"
                value={selectedTanggal}
                onChange={(e) => {
                  setSelectedTanggal(e.target.value);
                  setSlotHasil(null);
                }}
                style={{
                  border: '1px solid #fbcfe8',
                  borderRadius: 6,
                  padding: '0.45rem 0.65rem',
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
            <div
              className="card motion-pop-in"
              role="status"
              style={{
                marginTop: '0.75rem',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.6rem',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.88rem' }}>Kuota {selectedTanggal}:</strong>
                {slotHasil.slice(0, 4).map((s) => (
                  <span
                    key={`${s.id_slot}-${s.jam_mulai}`}
                    className={`badge ${s.sisa_kuota > 0 ? 'badge-success' : 'badge-danger'}`}
                  >
                    {s.jam_mulai.slice(0, 5)}-{s.jam_selesai.slice(0, 5)} (Sisa {s.sisa_kuota})
                  </span>
                ))}
                {slotHasil.length > 4 && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    +{slotHasil.length - 4} slot lain
                  </span>
                )}
              </div>
              <Link to={bookingTo} className="btn-primary" style={{ minHeight: 38, padding: '0.4rem 0.9rem' }}>
                Lanjut Booking
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* 3. Fakta singkat */}
      <section className="lp-trust" aria-label="Fakta singkat Kitten Pet Care" data-reveal>
        <div className="lp-container">
          <ul className="lp-hero__trust">
            <li>
              <strong>2020</strong>
              <span>Melayani kucing Padang sejak September 2020</span>
            </li>
            <li>
              <strong>drh. Marzha</strong>
              <span>Dokter hewan berizin resmi (SIP aktif)</span>
            </li>
            <li>
              <strong>4.9 / 5.0</strong>
              <span>Rata-rata penilaian pemilik kucing</span>
            </li>
            <li>
              <strong>1.200+</strong>
              <span>Kunjungan medis &amp; grooming tercatat</span>
            </li>
          </ul>
        </div>
      </section>
      {/* 3. Tentang Kitten Pet Care */}
      <section className="lp-section lp-about" aria-labelledby="about-title">
        <div className="lp-container">
          <header className="lp-heading" data-reveal>
            <span className="lp-eyebrow">Tentang Kitten Pet Care</span>
            <h2 id="about-title" className="lp-title">
              Klinik khusus kucing yang <em>mengerti</em> ritme perawatannya.
            </h2>
            <p className="lp-lede">
              Satu tim yang sama mendampingi kucing Anda — dari pemeriksaan dokter, grooming, hingga pulang membawa
              kebutuhan harian.
            </p>
          </header>

          <div className="lp-about__grid">
            <div className="lp-about__gallery" data-reveal>
              <figure className="lp-about__photo lp-about__photo--main">
                <img
                  src="/service-vet.jpg"
                  alt="Dokter hewan memeriksa kucing oranye dengan stetoskop di meja periksa"
                  loading="lazy"
                  decoding="async"
                />
              </figure>
              <figure className="lp-about__photo lp-about__photo--sub">
                <img
                  src="/service-grooming.jpg"
                  alt="Kucing Persia berbulu tebal disikat dengan lembut di salon grooming"
                  loading="lazy"
                  decoding="async"
                />
              </figure>
              <div className="lp-about__year">
                <img
                  src="/cats/cat-1-curl.png"
                  alt=""
                  aria-hidden="true"
                  width={196}
                  height={260}
                  className="lp-about__doodle"
                  loading="lazy"
                />
                <strong>Sejak 2020</strong>
                <span>Medis, grooming &amp; pet shop dalam satu atap</span>
              </div>
            </div>

            <div className="lp-about__copy" data-reveal>
              <p className="lp-about__lead">
                Berdiri sejak 2020 di Kota Padang, Kitten Pet Care memadukan praktik dokter hewan berizin resmi dengan
                perawatan grooming higienis dan ketersediaan kebutuhan harian kucing.
              </p>
              <p>
                Setiap kucing yang datang untuk grooming diperiksa kondisi fisiknya lebih dulu oleh drh. Marzha. Bila ada
                keluhan kulit, jamur, atau kutu, penanganan disesuaikan agar perawatan berjalan aman dan nyaman.
              </p>

              <dl className="lp-facts">
                <div>
                  <dt>Dokter penanggung jawab</dt>
                  <dd>drh. Marzha (SIP resmi)</dd>
                </div>
                <div>
                  <dt>Keunggulan perawatan</dt>
                  <dd>Cek fisik dokter sebelum grooming</dd>
                </div>
                <div>
                  <dt>Sistem antrean ruang</dt>
                  <dd>Terpisah — Poli Medis (DR) &amp; Grooming (GR)</dd>
                </div>
                <div>
                  <dt>Lokasi klinik</dt>
                  <dd>Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Padang</dd>
                </div>
              </dl>

              <div className="lp-about__actions">
                <span className="lp-chip">
                  <Sparkles size={14} aria-hidden="true" />
                  Tenang, higienis, terjadwal
                </span>
                <Link to="/kontak" className="lp-link">
                  <span>Lihat lokasi &amp; kontak</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Empat pilar layanan */}
      <section className="lp-section lp-services" aria-labelledby="services-title">
        <div className="lp-container">
          <header className="lp-heading" data-reveal>
            <span className="lp-eyebrow">Solusi Perawatan</span>
            <h2 id="services-title" className="lp-title">
              Empat pilar perawatan, <em>satu atap</em>.
            </h2>
            <p className="lp-lede">
              Dirancang agar kucing lebih tenang, sehat, dan pemilik tidak perlu berpindah tempat.
            </p>
          </header>

          <div className="lp-pilar-grid">
            {PILAR_LAYANAN.map((item) => {
              const Icon = item.icon;
              return (
                <article className="lp-pilar-card" key={item.title} data-reveal>
                  <figure className="lp-pilar-card__media">
                    <img src={item.image} alt={item.alt} loading="lazy" decoding="async" />
                    <span className="lp-pilar-card__tag">
                      <Icon size={14} aria-hidden="true" />
                      {item.tag}
                    </span>
                  </figure>
                  <div className="lp-pilar-card__body">
                    <div className="lp-pilar-card__meta">
                      <span className="lp-pilar-card__num">{item.num}</span>
                      <span>{item.eyebrow}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.desc}</p>
                    <Link to={item.to} className="lp-link">
                      <span>{item.cta}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Alur reservasi */}
      <section className="lp-section lp-steps" aria-labelledby="steps-title">
        <div className="lp-container">
          <div className="lp-steps__panel">
            <div className="lp-steps__copy" data-reveal>
              <span className="lp-eyebrow lp-eyebrow--light">Alur Kunjungan</span>
              <h2 id="steps-title" className="lp-title lp-title--light">
                Tiga langkah, kucing Anda <em>siap</em> ditangani.
              </h2>
              <ol className="lp-steps__list">
                {LANGKAH_RESERVASI.map((step) => (
                  <li key={step.num}>
                    <span className="lp-steps__num" aria-hidden="true">
                      {step.num}
                    </span>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="lp-steps__actions">
                <Link to={bookingTo} className="lp-btn-pink">
                  <span>Mulai Booking Sekarang</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link to="/antrean-live" className="lp-btn-ghost">
                  <Activity size={16} aria-hidden="true" />
                  <span>Pantau Antrean Live</span>
                </Link>
              </div>
            </div>

            <div className="lp-steps__visual" data-reveal>
              <figure className="lp-steps__figure">
                <img
                  src="/hero-cat.jpg"
                  alt="Kucing British Shorthair abu-abu menunggu giliran perawatan di Kitten Pet Care"
                  loading="lazy"
                  decoding="async"
                />
              </figure>
              <div className="lp-ticket">
                <div className="lp-ticket__head">
                  <span>Tiket kunjungan digital</span>
                  <span className="lp-ticket__status">
                    <Check size={13} aria-hidden="true" />
                    Lunas 100%
                  </span>
                </div>
                <div className="lp-ticket__row">
                  <span>Kode antrean</span>
                  <strong>DR / GR</strong>
                </div>
                <div className="lp-ticket__row">
                  <span>
                    <MapPin size={13} aria-hidden="true" />
                    Lokasi
                  </span>
                  <strong>Jl. Dr. Moh. Hatta No. 37</strong>
                </div>
                <div className="lp-ticket__row">
                  <span>
                    <Clock size={13} aria-hidden="true" />
                    Batas unggah bukti
                  </span>
                  <strong>30 menit</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Testimoni pemilik kucing */}
      <section className="lp-section lp-testi" aria-labelledby="testi-title">
        <div className="lp-container">
          <header className="lp-heading" data-reveal>
            <span className="lp-eyebrow">Cerita Pemilik Kucing</span>
            <h2 id="testi-title" className="lp-title">
              Pengalaman klien di <em>Kitten Pet Care</em>.
            </h2>
          </header>

          <div className="lp-testi__grid">
            {TESTIMONI.map((t) => (
              <article className="lp-testi-card" key={t.nama} data-reveal>
                <div className="lp-testi-card__top">
                  <span className="lp-testi-card__avatar" aria-hidden="true">
                    <img src={t.avatar} alt="" loading="lazy" />
                  </span>
                  <span className="lp-testi-card__stars" aria-label="Rating 5 dari 5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={14} fill="currentColor" aria-hidden="true" />
                    ))}
                  </span>
                </div>
                <p className="lp-testi-card__quote">&ldquo;{t.ulasan}&rdquo;</p>
                <div className="lp-testi-card__foot">
                  <strong>{t.nama}</strong>
                  <span>{t.kucing}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ akordeon */}
      <section className="lp-section lp-faq" id="faq" aria-labelledby="faq-title">
        <div className="lp-container">
          <div className="lp-faq__grid">
            <div className="lp-faq__intro" data-reveal>
              <span className="lp-eyebrow">Pertanyaan Umum</span>
              <h2 id="faq-title" className="lp-title">
                Informasi sebelum <em>berkunjung</em>.
              </h2>
              <p className="lp-lede">
                Hal-hal yang paling sering ditanyakan pemilik kucing sebelum memesan jadwal atau datang ke klinik.
              </p>

              <div className="lp-faq__help">
                <img
                  src="/cats/cat-4-hang.png"
                  alt=""
                  aria-hidden="true"
                  width={142}
                  height={443}
                  className="lp-faq__cat"
                  loading="lazy"
                />
                <div>
                  <strong>Masih ada pertanyaan?</strong>
                  <p>Tim kami siap membantu lewat WhatsApp.</p>
                  <a href="https://wa.me/6285256928709" target="_blank" rel="noreferrer">
                    <Phone size={15} aria-hidden="true" />
                    <span>0852-5692-8709</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="lp-faq__list" data-reveal>
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div className={`lp-faq-item${isOpen ? ' is-open' : ''}`} key={item.q}>
                    <button
                      type="button"
                      id={`faq-trigger-${idx}`}
                      className="lp-faq-item__trigger"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    >
                      <span>{item.q}</span>
                      <span className="lp-faq-item__icon" aria-hidden="true">
                        {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                      </span>
                    </button>
                    <div
                      id={`faq-panel-${idx}`}
                      className="lp-faq-item__panel"
                      role="region"
                      aria-labelledby={`faq-trigger-${idx}`}
                      aria-hidden={!isOpen}
                    >
                      <div className="lp-faq-item__panel-inner">
                        <p>{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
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
