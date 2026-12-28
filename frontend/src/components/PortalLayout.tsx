import { FocusEvent, MouseEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  FileText,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PawPrint,
  ReceiptText,
  Search,
  ShieldCheck,
  ShoppingBag,
  Settings2,
  Store,
  TicketCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRevealOnScroll } from '../lib/useRevealOnScroll';
import { ConfirmDialog } from './ConfirmDialog';
import { NotificationCenter } from './NotificationCenter';

interface SidebarFlyoutState {
  visible: boolean;
  label: string;
  eyebrow?: string;
  top: number;
  tone: 'default' | 'active' | 'meta';
}

function BrandIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#FCE4EC" />
      <path
        d="M16 24.5C16 24.5 7.5 19.2 7.5 13.1C7.5 10.6 9.5 8.5 12 8.5C13.6 8.5 15.1 9.3 16 10.6C16.9 9.3 18.4 8.5 20 8.5C22.5 8.5 24.5 10.6 24.5 13.1C24.5 19.2 16 24.5 16 24.5Z"
        fill="#E6007E"
      />
      <path d="M16 12.5V19.5M12.8 16H19.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function BrandLogo() {
  return (
    <span className="brand-mark">
      <BrandIcon />
      <span className="sidebar-label">Kitten Pet Care</span>
    </span>
  );
}

function getProfileInitials(name?: string): string {
  if (!name) return '';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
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
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const utilityAddress = 'Jl. Dr. Moh. Hatta No. 37, Padang • Buka setiap hari 09.00 - 20.00 WIB';

  useRevealOnScroll(location.pathname);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className="top-utility-bar">
        <div className="top-utility-inner">
          <div className="top-utility-address">
            <span className="top-utility-track">
              <span>{utilityAddress}</span>
              <span aria-hidden="true">{utilityAddress}</span>
            </span>
          </div>
          <span className="top-utility-phone">
            WA Klinik: <strong>0852-5692-8709</strong>
          </span>
        </div>
      </div>

      <header className={`pub-header${isScrolled ? ' is-scrolled' : ''}`}>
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
          <>
            <div
              className="pub-mobile-backdrop"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
            <div className="pub-mobile-drawer" role="dialog" aria-label="Menu navigasi">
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
              <div className="pub-mobile-actions">
                {!user ? (
                  <>
                    <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary">
                      Masuk
                    </Link>
                    <Link to="/pelanggan/reservasi" onClick={() => setMobileOpen(false)} className="btn-primary">
                      Booking Jadwal
                    </Link>
                  </>
                ) : (
                  <Link
                    to={user.role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard'}
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary pub-mobile-actions__full"
                  >
                    Buka Dasbor ({user.nama_lengkap})
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
        <div className="nav-scallop-edge" aria-hidden="true" />
      </header>
      <main className={fullBleed ? undefined : 'subpage-container'}>
        <div key={location.pathname} className="route-stage">
          {children}
        </div>
      </main>
    </>
  );
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const [topbarScrolled, setTopbarScrolled] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [flyout, setFlyout] = useState<SidebarFlyoutState>({
    visible: false,
    label: '',
    top: 0,
    tone: 'default',
  });
  const profileWrapRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);

  useRevealOnScroll(location.pathname);

  useEffect(() => {
    const onScroll = () => setTopbarScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setFlyout((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileWrapRef.current?.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        profileTriggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [profileOpen]);

  const showFlyout = useCallback(
    (
      event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>,
      label: string,
      options?: { eyebrow?: string; tone?: 'default' | 'active' | 'meta' }
    ) => {
      if (window.innerWidth <= 900) return;
      const rect = event.currentTarget.getBoundingClientRect();
      setFlyout({
        visible: true,
        label,
        eyebrow: options?.eyebrow,
        top: rect.top + rect.height / 2,
        tone: options?.tone ?? 'default',
      });
    },
    []
  );

  const hideFlyout = useCallback(() => {
    setFlyout((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const handleLogout = () => {
    setLogoutDialogOpen(false);
    clearSession();
    navigate('/login');
  };

  const pelangganLinks = [
    { to: '/pelanggan/dashboard', label: 'Dasbor Pelanggan', mobileLabel: 'Dasbor', icon: LayoutDashboard },
    { to: '/pelanggan/hewan', label: 'Data Hewan', mobileLabel: 'Hewan', icon: PawPrint },
    { to: '/pelanggan/reservasi', label: 'Booking Jadwal', mobileLabel: 'Booking', icon: CalendarCheck },
    { to: '/pelanggan/status-booking', label: 'Status Booking', mobileLabel: 'Status', icon: ListChecks },
    { to: '/pelanggan/riwayat', label: 'Riwayat & Struk', mobileLabel: 'Riwayat', icon: ReceiptText },
  ];

  const adminGroups = [
    {
      label: 'Staf',
      icon: LayoutDashboard,
      links: [
        { to: '/admin/dashboard', label: 'Dasbor Staf', mobileLabel: 'Dasbor', icon: LayoutDashboard },
        { to: '/admin/verifikasi-bayar', label: 'Verifikasi Transfer', mobileLabel: 'Transfer', icon: ShieldCheck },
        { to: '/admin/antrean', label: 'Kelola Antrean', mobileLabel: 'Antrean', icon: ClipboardList },
        { to: '/admin/master', label: 'Master Data', mobileLabel: 'Master', icon: PawPrint },
      ],
    },
    {
      label: 'Dokter',
      icon: Activity,
      links: [{ to: '/admin/dokter', label: 'Poli drh. Marzha', mobileLabel: 'Dokter', icon: Activity }],
    },
    {
      label: 'Kasir',
      icon: Store,
      links: [{ to: '/admin/kasir', label: 'Kasir POS', mobileLabel: 'Kasir', icon: Store }],
    },
  ];

  const topbarUtilityLinks =
    user?.role === 'admin_kasir'
      ? [
          { to: '/admin/pesanan', label: 'Pesanan Produk', icon: ShoppingBag },
          { to: '/admin/antrean-live', label: 'Antrean Live', icon: TicketCheck },
          { to: '/admin/laporan', label: 'Laporan Omset', icon: FileText },
        ]
      : [
          { to: '/pelanggan/katalog', label: 'Katalog Produk', icon: ShoppingBag },
          { to: '/pelanggan/antrean', label: 'Antrean Live', icon: TicketCheck },
        ];

  const nextSteps: Record<string, { to: string; label: string; reason: string }> = {
    '/admin/dashboard': {
      to: '/admin/verifikasi-bayar',
      label: 'Verifikasi Transfer',
      reason: 'Pastikan pembayaran reservasi cocok sebelum kunjungan diproses.',
    },
    '/admin/verifikasi-bayar': {
      to: '/admin/antrean',
      label: 'Kelola Antrean',
      reason: 'Setelah pembayaran disetujui, pantau kedatangan dan panggil pelanggan dari antrean.',
    },
    '/admin/antrean': {
      to: '/admin/dokter',
      label: 'Poli drh. Marzha',
      reason: 'Tiket medis yang mulai dilayani berlanjut ke pemeriksaan dokter. Untuk grooming, lanjutkan ke kasir setelah layanan selesai.',
    },
    '/admin/dokter': {
      to: '/admin/kasir',
      label: 'Kasir POS',
      reason: 'Setelah rekam medis disimpan, kasir dapat menyelesaikan pembayaran layanan dan obat.',
    },
    '/admin/kasir': {
      to: '/admin/antrean',
      label: 'Kelola Antrean',
      reason: 'Setelah transaksi dicatat, kembali ke antrean untuk memproses pelanggan berikutnya.',
    },
    '/admin/antrean-live': {
      to: '/admin/antrean',
      label: 'Kelola Antrean',
      reason: 'Papan live untuk memantau. Pengelolaan panggilan dan status dilakukan dari halaman antrean.',
    },
    '/admin/master': {
      to: '/admin/kasir',
      label: 'Kasir POS',
      reason: 'Periksa ketersediaan layanan dan produk yang baru diperbarui pada alur transaksi.',
    },
    '/admin/laporan': {
      to: '/admin/dashboard',
      label: 'Dasbor Staf',
      reason: 'Setelah meninjau omset, kembali ke ringkasan operasional untuk menentukan tindak lanjut.',
    },
  };
  const nextStep = nextSteps[location.pathname];
  const mobileNavLinks =
    user?.role === 'admin_kasir'
      ? adminGroups.flatMap((group) => group.links)
      : pelangganLinks;
  const portalRoleLabel = user?.role === 'admin_kasir' ? 'Portal Staf' : 'Portal Pelanggan';
  const dashboardHomePath = user?.role === 'admin_kasir' ? '/admin/dashboard' : '/pelanggan/dashboard';
  const profileInitials = getProfileInitials(user?.nama_lengkap);

  return (
    <div className="app-shell">
      <header className={`dashboard-topbar${topbarScrolled ? ' is-scrolled' : ''}`}>
        <div className="dashboard-topbar__left">
          <Link
            to={dashboardHomePath}
            className="dashboard-topbar__brand"
            aria-label="Kitten Pet Care"
          >
            <BrandIcon />
            <span className="dashboard-topbar__title">Kitten Pet Care</span>
            <span className="dashboard-topbar__role">{portalRoleLabel}</span>
          </Link>
        </div>

        <div className="dashboard-topbar__actions">
          <div className="topbar-utility-links" role="group" aria-label="Pintasan Dasbor">
            {topbarUtilityLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                aria-label={item.label}
                onClick={() => setProfileOpen(false)}
                className={({ isActive }) => `topbar-icon-btn${isActive ? ' active' : ''}`}
              >
                <item.icon size={20} strokeWidth={1.9} aria-hidden="true" />
                <span className="topbar-icon-btn__tooltip" role="tooltip">
                  {item.label}
                </span>
              </NavLink>
            ))}
          </div>
          <NotificationCenter />
          <span className="topbar-divider" aria-hidden="true" />
          <div className="profile-menu-wrap" ref={profileWrapRef}>
            <button
              ref={profileTriggerRef}
              type="button"
              className={`profile-trigger${profileOpen ? ' is-open' : ''}`}
              aria-label={`Menu akun ${user?.nama_lengkap ?? 'Pengguna'}`}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-controls="dashboard-profile-menu"
              onClick={() => {
                setProfileOpen((prev) => !prev);
              }}
            >
              <span className="profile-avatar" aria-hidden="true">
                {profileInitials || <UserRound size={19} strokeWidth={1.9} />}
              </span>
            </button>

            <div
              id="dashboard-profile-menu"
              role="menu"
              className={`profile-menu${profileOpen ? ' is-open' : ''}`}
              aria-hidden={!profileOpen}
            >
              <div className="profile-menu__header">
                <span className="profile-menu__name">{user?.nama_lengkap ?? 'Pengguna'}</span>
                <span className="profile-menu__role">
                  {portalRoleLabel}
                  {user?.no_sip ? ` • ${user.no_sip}` : ''}
                </span>
              </div>
              <div className="profile-menu__divider" aria-hidden="true" />
              <Link
                to="/"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                className="profile-menu__item"
                onClick={() => {
                  setProfileOpen(false);
                }}
              >
                <Home size={18} strokeWidth={1.9} aria-hidden="true" />
                <span>Halaman Publik</span>
              </Link>
              {user?.role === 'admin_kasir' && (
                <Link
                  to="/admin/profil"
                  role="menuitem"
                  tabIndex={profileOpen ? 0 : -1}
                  className="profile-menu__item"
                  onClick={() => setProfileOpen(false)}
                >
                  <Settings2 size={18} strokeWidth={1.9} aria-hidden="true" />
                  <span>Kelola Profil</span>
                </Link>
              )}
              <button
                type="button"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                className="profile-menu__item profile-menu__item--danger"
                onClick={() => {
                  setProfileOpen(false);
                  setLogoutDialogOpen(true);
                }}
              >
                <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <aside
        id="portal-sidebar"
        className="sidebar"
        aria-label="Menu Portal"
        onScroll={hideFlyout}
        onMouseLeave={hideFlyout}
      >
        <div className="sidebar-inner">
          <nav className="sidebar-nav">
            {user?.role === 'admin_kasir'
              ? adminGroups.map((group) => (
                  <section
                    className="sidebar-menu-group"
                    key={group.label}
                    aria-labelledby={`sidebar-group-${group.label.toLowerCase()}`}
                  >
                    <p
                      className="sidebar-menu-group__title"
                      id={`sidebar-group-${group.label.toLowerCase()}`}
                      onMouseEnter={(e) => showFlyout(e, group.label, { eyebrow: 'Kategori Menu' })}
                    >
                      <group.icon size={15} aria-hidden="true" />
                      <span className="sidebar-label">{group.label}</span>
                    </p>
                    {group.links.map((item) => {
                      const isActivePath = location.pathname === item.to;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          aria-label={item.label}
                          onMouseEnter={(e) =>
                            showFlyout(e, item.label, {
                              eyebrow: group.label,
                              tone: isActivePath ? 'active' : 'default',
                            })
                          }
                          onFocus={(e) =>
                            showFlyout(e, item.label, {
                              eyebrow: group.label,
                              tone: isActivePath ? 'active' : 'default',
                            })
                          }
                          onBlur={hideFlyout}
                          className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        >
                          <item.icon size={20} strokeWidth={1.9} aria-hidden="true" />
                          <span className="sidebar-label">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </section>
                ))
              : pelangganLinks.map((item) => {
                  const isActivePath = location.pathname === item.to;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      aria-label={item.label}
                      onMouseEnter={(e) =>
                        showFlyout(e, item.label, {
                          eyebrow: 'Menu Pelanggan',
                          tone: isActivePath ? 'active' : 'default',
                        })
                      }
                      onFocus={(e) =>
                        showFlyout(e, item.label, {
                          eyebrow: 'Menu Pelanggan',
                          tone: isActivePath ? 'active' : 'default',
                        })
                      }
                      onBlur={hideFlyout}
                      className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                    >
                      <item.icon size={20} strokeWidth={1.9} aria-hidden="true" />
                      <span className="sidebar-label">{item.label}</span>
                    </NavLink>
                  );
                })}
          </nav>
        </div>
      </aside>

      <div
        className={`sidebar-flyout sidebar-flyout--${flyout.tone}${flyout.visible ? ' is-visible' : ''}`}
        style={{ top: `${flyout.top}px` }}
        aria-hidden="true"
      >
        {flyout.eyebrow && <span className="sidebar-flyout__eyebrow">{flyout.eyebrow}</span>}
        <span className="sidebar-flyout__label">{flyout.label}</span>
      </div>

      <main className="main-area">
        {user?.role === 'admin_kasir' &&
          nextStep &&
          location.pathname !== '/admin/dashboard' &&
          location.pathname !== '/admin/verifikasi-bayar' &&
          location.pathname !== '/admin/antrean' &&
          location.pathname !== '/admin/antrean-live' &&
          location.pathname !== '/admin/master' &&
          location.pathname !== '/admin/dokter' &&
          location.pathname !== '/admin/kasir' &&
          location.pathname !== '/admin/laporan' && (
          <section className="admin-next-step" aria-label="Saran urutan kerja">
            <span className="admin-next-step__icon">
              <ArrowRight size={19} aria-hidden="true" />
            </span>
            <div className="admin-next-step__content">
              <p className="admin-next-step__eyebrow">Menu berikutnya</p>
              <p className="admin-next-step__copy">
                Setelah selesai di halaman ini, lanjutkan ke <strong>{nextStep.label}</strong>.
              </p>
              <p className="admin-next-step__reason">{nextStep.reason}</p>
            </div>
            <Link className="admin-next-step__link" to={nextStep.to}>
              Buka {nextStep.label}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>
        )}
        <div key={location.pathname} className="route-stage">
          {children}
        </div>
      </main>
      <nav className="mobile-bottom-nav" aria-label="Navigasi portal">
        {mobileNavLinks.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `mobile-bottom-nav__link${isActive ? ' active' : ''}`}
            aria-label={item.label}
            title={item.label}
          >
            <item.icon size={19} strokeWidth={1.9} aria-hidden="true" />
            <span>{item.mobileLabel}</span>
          </NavLink>
        ))}
      </nav>
      <ConfirmDialog
        open={logoutDialogOpen}
        title="Keluar dari akun?"
        message="Sesi akun akan diakhiri di perangkat ini. Kamu bisa masuk kembali kapan saja."
        confirmLabel="Ya, Keluar"
        tone="danger"
        onConfirm={handleLogout}
        onClose={() => setLogoutDialogOpen(false)}
      />
    </div>
  );
}
