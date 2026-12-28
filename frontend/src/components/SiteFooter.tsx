import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function FooterBrandMark() {
  return (
    <span className="closing-brand__mark">
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="rgba(255,255,255,0.12)" />
        <path
          d="M16 24.5C16 24.5 7.5 19.2 7.5 13.1C7.5 10.6 9.5 8.5 12 8.5C13.6 8.5 15.1 9.3 16 10.6C16.9 9.3 18.4 8.5 20 8.5C22.5 8.5 24.5 10.6 24.5 13.1C24.5 19.2 16 24.5 16 24.5Z"
          fill="#FF8AC4"
        />
        <path d="M16 12.5V19.5M12.8 16H19.2" stroke="#2B1220" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>Kitten Pet Care</span>
    </span>
  );
}

// Footer "closing": menempel di dasar viewport (sticky bottom) dan terungkap seperti tirai
// saat konten halaman di atasnya bergulir ke atas. Di layar kecil menjadi footer normal.
export function SiteFooter() {
  const { user } = useAuth();
  const bookingTo = user
    ? user.role === 'pelanggan'
      ? '/pelanggan/reservasi'
      : '/admin/dashboard'
    : '/login';
  const bookingLabel = user ? 'Buka Portal Saya' : 'Booking Jadwal';

  return (
    <footer className="closing-footer" aria-labelledby="closing-title">
      <div className="closing-footer__bg" aria-hidden="true">
        <img src="/hero-cat.jpg" alt="" width={1376} height={768} loading="lazy" decoding="async" />
      </div>

      <div className="closing-footer__inner">
        <div className="closing-stage">
          <span className="closing-kicker">Mulai perawatan hari ini</span>
          <h2 id="closing-title" className="closing-title">
            Siap menjadwalkan <em>kunjungan</em>?
          </h2>
          <p className="closing-sub">
            Kunci kuota konsultasi drh. Marzha atau jadwal grooming langsung dari rumah. Tim kami siap menyambut Anda
            dan si kecil.
          </p>
          <div className="closing-actions">
            <Link to={bookingTo} className="closing-btn closing-btn--solid">
              <span>{bookingLabel}</span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <a
              href="https://wa.me/6285256928709"
              target="_blank"
              rel="noreferrer"
              className="closing-btn closing-btn--ghost"
            >
              <Phone size={16} aria-hidden="true" />
              <span>Chat WhatsApp Poli</span>
            </a>
          </div>
          <div className="closing-meta">
            <span>
              <Clock size={15} aria-hidden="true" />
              Poli Medis 09.00–18.00 WIB
            </span>
            <span>
              <Clock size={15} aria-hidden="true" />
              Salon &amp; Toko 09.00–20.00 WIB
            </span>
            <span>
              <MapPin size={15} aria-hidden="true" />
              Jl. Dr. Moh. Hatta No. 37, Padang
            </span>
          </div>
        </div>

        <div className="closing-columns">
          <img
            src="/cats/cat-3-walk.png"
            alt=""
            aria-hidden="true"
            width={406}
            height={317}
            className="closing-cat closing-cat--walk"
            loading="lazy"
          />
          <div className="closing-brand">
            <FooterBrandMark />
            <p>
              Klinik kesehatan kucing, salon grooming, penitipan harian, dan pet shop terpadu di Kota Padang bersama
              drh. Marzha.
            </p>
            <div className="closing-brand__contacts">
              <a href="https://wa.me/6285256928709" target="_blank" rel="noreferrer">
                <Phone size={15} aria-hidden="true" />
                <span>WA Poli Dokter: 0852-5692-8709</span>
              </a>
              <a href="https://wa.me/6285142251021" target="_blank" rel="noreferrer">
                <Phone size={15} aria-hidden="true" />
                <span>WA Pet Shop &amp; Grooming: 0851-4225-1021</span>
              </a>
            </div>
          </div>

          <nav aria-label="Menu halaman publik">
            <h3 className="closing-col-title">Jelajahi</h3>
            <ul className="closing-links">
              <li>
                <Link to="/">Beranda</Link>
              </li>
              <li>
                <Link to="/layanan">Layanan Klinik &amp; Grooming</Link>
              </li>
              <li>
                <Link to="/katalog">Katalog Toko Pet Shop</Link>
              </li>
              <li>
                <Link to="/antrean-live">Antrean Live</Link>
              </li>
              <li>
                <Link to="/kontak">Kontak &amp; Lokasi</Link>
              </li>
            </ul>
          </nav>

          <div>
            <h3 className="closing-col-title">Layanan &amp; Jam</h3>
            <ul className="closing-info">
              <li>
                <strong>Poli Medis drh. Marzha</strong>
                <span>09.00–18.00 WIB · antrean DR</span>
              </li>
              <li>
                <strong>Salon Grooming</strong>
                <span>09.00–20.00 WIB · antrean GR</span>
              </li>
              <li>
                <strong>Pet Boarding</strong>
                <span>Penitipan harian terawasi dokter</span>
              </li>
              <li>
                <strong>Pet Shop &amp; Kasir</strong>
                <span>09.00–20.00 WIB · buka setiap hari</span>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="closing-col-title">Kunjungi Kami</h3>
            <p className="closing-address">
              Jl. Dr. Moh. Hatta No. 37, Pasar Ambacang, Kec. Kuranji, Kota Padang, Sumatera Barat 25152.
            </p>
            <a
              href="https://maps.google.com/?q=Jl.+Dr.+Moh.+Hatta+No.+37+Pasar+Ambacang+Padang"
              target="_blank"
              rel="noreferrer"
              className="closing-map-link"
            >
              <MapPin size={15} aria-hidden="true" />
              <span>Buka rute di Google Maps</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="closing-bottom">
          <span>&copy; 2026 Kitten Pet Care Padang. Sistem Informasi Pelayanan Terpadu.</span>
          <span>Poli Medis drh. Marzha · Padang, Sumatera Barat</span>
        </div>
      </div>
    </footer>
  );
}
