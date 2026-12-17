import { ReactNode, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarCheck, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function BrandLogo() {
  return (
    <span className="brand-mark">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#FCE4EC" />
        <path
          d="M16 24.5C16 24.5 7.5 19.2 7.5 13.1C7.5 10.6 9.5 8.5 12 8.5C13.6 8.5 15.1 9.3 16 10.6C16.9 9.3 18.4 8.5 20 8.5C22.5 8.5 24.5 10.6 24.5 13.1C24.5 19.2 16 24.5 16 24.5Z"
          fill="#E6007E"
        />
        <path d="M16 12.5V19.5M12.8 16H19.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>Kitten Pet Care</span>
    </span>
  );
}

export function PublicLayout({
  children,
  fullBleed = false,
}: {
  children: ReactNode;
  fullBleed?: boolean;
}) {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="top-utility-bar">
        <div className="top-utility-inner">
          <span>Jl. Dr. Moh. Hatta No. 37, Padang • Buka setiap hari 09.00 - 20.00 WIB</span>
          <span>
            WA Klinik: <strong>0852-5692-8709</strong>
          </span>
        </div>
      </div>

      <header className="pub-header">
        <div className="pub-header-inner">
          <NavLink to="/" aria-label="Beranda Kitten Pet Care">
            <BrandLogo />
          </NavLink>

          <nav className="pub-nav-center" aria-label="Navigasi Utama">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Beranda
            </NavLink>
            <NavLink to="/layanan" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Layanan
            </NavLink>
            <NavLink to="/katalog" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Katalog Toko
            </NavLink>
            <NavLink to="/antrean-live" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Antrean Live
            </NavLink>
            <NavLink to="/kontak" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Kontak
            </NavLink>
          </nav>

          <div className="pub-nav-actions">
            <span className="nav-divider" aria-hidden="true" />
            <Link
              to="/katalog"
              className="nav-link"
              aria-label="Cari layanan dan produk di katalog"
              style={{ padding: '0.5rem' }}
            >
              <Search size={18} aria-hidden="true" />
            </Link>
            {!user ? (
              <>
                <Link to="/login" className="nav-link">
                  Masuk
                </Link>
                <Link to="/login" className="btn-primary">
                  <CalendarCheck size={16} aria-hidden="true" />
                  <span>Booking Jadwal</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={user.role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard'}
                  className="btn-primary"
                >
                  Dasbor ({user.nama_lengkap})
                </Link>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    clearSession();
                    navigate('/');
                  }}
                >
                  Keluar
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn-secondary pub-mobile-toggle"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Tutup Menu' : 'Buka Menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="pub-mobile-drawer">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Beranda
            </NavLink>
            <NavLink to="/layanan" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Layanan
            </NavLink>
            <NavLink to="/katalog" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Katalog Toko
            </NavLink>
            <NavLink to="/antrean-live" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Antrean Live
            </NavLink>
            <NavLink to="/kontak" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Kontak
            </NavLink>
            {!user ? (
              <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-primary" style={{ marginTop: '0.35rem' }}>
                Masuk / Booking Jadwal
              </Link>
            ) : (
              <Link
                to={user.role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard'}
                onClick={() => setMobileOpen(false)}
                className="btn-primary"
                style={{ marginTop: '0.35rem' }}
              >
                Buka Dasbor ({user.nama_lengkap})
              </Link>
            )}
          </div>
        )}
        <div className="nav-scallop-edge" aria-hidden="true" />
      </header>
      <main className={fullBleed ? undefined : 'subpage-container'}>{children}</main>
    </>
  );
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const pelangganLinks = [
    { to: '/pelanggan/dashboard', label: 'Dasbor Pelanggan' },
    { to: '/pelanggan/hewan', label: 'Data Kucing' },
    { to: '/pelanggan/reservasi', label: 'Booking Jadwal' },
    { to: '/pelanggan/riwayat', label: 'Riwayat & Struk' },
    { to: '/pelanggan/antrean', label: 'Antrean Live' },
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Dasbor Staf' },
    { to: '/admin/verifikasi-bayar', label: 'Verifikasi Transfer' },
    { to: '/admin/antrean', label: 'Kelola Antrean' },
    { to: '/admin/kasir', label: 'Kasir POS' },
    { to: '/admin/master', label: 'Master Data' },
    { to: '/admin/laporan', label: 'Laporan Omset' },
  ];

  const dokterLinks = [
    { to: '/admin/dashboard', label: 'Dasbor Staf' },
    { to: '/admin/dokter', label: 'Poli drh. Marzha' },
    { to: '/admin/antrean-live', label: 'Antrean Live' },
  ];

  const links =
    user?.role === 'admin_kasir' ? adminLinks : user?.role === 'dokter' ? dokterLinks : pelangganLinks;

  return (
    <div className="app-shell">
      <div className="mobile-bar">
        <BrandLogo />
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? 'Tutup Menu' : 'Menu'}
        </button>
      </div>

      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Menu Portal">
        <div>
          <NavLink to="/">
            <BrandLogo />
          </NavLink>
          <div className="sidebar-meta">
            {user?.nama_lengkap}
            {user?.no_sip ? ` • ${user.no_sip}` : ''}
          </div>
          <nav className="sidebar-nav">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <NavLink to="/" className="btn-secondary">
            Halaman Publik
          </NavLink>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              clearSession();
              navigate('/login');
            }}
          >
            Keluar
          </button>
        </div>
      </aside>

      <main className="main-area">{children}</main>
    </div>
  );
}
