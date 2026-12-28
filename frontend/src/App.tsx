import { ReactNode, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { DashboardLayout, PublicLayout } from './components/PortalLayout';
import { ToastProvider } from './components/ToastProvider';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  AdminAntreanPage,
  AdminDashboardPage,
  AdminDokterPage,
  AdminKasirPage,
  AdminKelolaProfilPage,
  AdminLaporanPage,
  AdminMasterPage,
  AdminVerifikasiPage,
} from './pages/AdminPages';
import {
  PelangganBayarPage,
  PelangganBookingPage,
  PelangganDashboardPage,
  PelangganHewanPage,
  PelangganRiwayatPage,
  PelangganStatusBookingPage,
} from './pages/PelangganPages';
import { PelangganKatalogPage } from './pages/PelangganKatalogPage';
import { AdminPesananPage } from './pages/AdminPesananPage';
import { AntreanLivePortalPage } from './pages/AntreanLivePortalPage';
import { AntreanLivePage, AuthPage, BerandaPage, KatalogPage, KontakPage, LayananPage } from './pages/PublicPages';
import { UserRole } from './types';

function homeForRole(role: UserRole): string {
  return role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard';
}

function RequireRole({ role, children }: { role: UserRole | UserRole[]; children: ReactNode }) {
  const { user, isSessionChecking } = useAuth();
  if (isSessionChecking) {
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1rem' }}>
        <div className="alert alert-info" role="status">Memeriksa sesi akun...</div>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return <DashboardLayout>{children}</DashboardLayout>;
}

function RouteTransitionEffects() {
  const { pathname, hash } = useLocation();
  const isFirstRender = useRef(true);
  const [navSeq, setNavSeq] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
    } else if (!isFirstRender.current) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    setNavSeq((seq) => seq + 1);
  }, [pathname, hash]);

  if (navSeq === 0) return null;

  return <div key={navSeq} className="route-progress-bar" aria-hidden="true" />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <RouteTransitionEffects />
          <Routes>
          {/* Portal Publik */}
          <Route path="/" element={<PublicLayout fullBleed><BerandaPage /></PublicLayout>} />
          <Route path="/layanan" element={<PublicLayout fullBleed><LayananPage /></PublicLayout>} />
          <Route path="/katalog" element={<PublicLayout fullBleed><KatalogPage /></PublicLayout>} />
          <Route path="/antrean-live" element={<PublicLayout fullBleed><AntreanLivePage /></PublicLayout>} />
          <Route path="/kontak" element={<PublicLayout fullBleed><KontakPage /></PublicLayout>} />
          <Route path="/login" element={<PublicLayout><AuthPage /></PublicLayout>} />

          {/* Portal Pelanggan (WF-05 s.d. WF-09) */}
          <Route path="/pelanggan/dashboard" element={<RequireRole role="pelanggan"><PelangganDashboardPage /></RequireRole>} />
          <Route path="/pelanggan/hewan" element={<RequireRole role="pelanggan"><PelangganHewanPage /></RequireRole>} />
          <Route path="/pelanggan/reservasi" element={<RequireRole role="pelanggan"><PelangganBookingPage /></RequireRole>} />
          <Route path="/pelanggan/reservasi/:id/bayar" element={<RequireRole role="pelanggan"><PelangganBayarPage /></RequireRole>} />
          <Route path="/pelanggan/status-booking" element={<RequireRole role="pelanggan"><PelangganStatusBookingPage /></RequireRole>} />
          <Route path="/pelanggan/riwayat" element={<RequireRole role="pelanggan"><PelangganRiwayatPage /></RequireRole>} />
          <Route path="/pelanggan/katalog" element={<RequireRole role="pelanggan"><PelangganKatalogPage /></RequireRole>} />
          <Route path="/pelanggan/antrean" element={<RequireRole role="pelanggan"><AntreanLivePortalPage /></RequireRole>} />

          {/* Portal Admin & Kasir (WF-10 s.d. WF-12, WF-14 s.d. WF-16) */}
          <Route path="/admin/dashboard" element={<RequireRole role="admin_kasir"><AdminDashboardPage /></RequireRole>} />
          <Route path="/admin/verifikasi-bayar" element={<RequireRole role="admin_kasir"><AdminVerifikasiPage /></RequireRole>} />
          <Route path="/admin/antrean" element={<RequireRole role="admin_kasir"><AdminAntreanPage /></RequireRole>} />
          <Route path="/admin/kasir" element={<RequireRole role="admin_kasir"><AdminKasirPage /></RequireRole>} />
          <Route path="/admin/master" element={<RequireRole role="admin_kasir"><AdminMasterPage /></RequireRole>} />
          <Route path="/admin/profil" element={<RequireRole role="admin_kasir"><AdminKelolaProfilPage /></RequireRole>} />
          <Route path="/admin/laporan" element={<RequireRole role="admin_kasir"><AdminLaporanPage /></RequireRole>} />
          <Route path="/admin/pesanan" element={<RequireRole role="admin_kasir"><AdminPesananPage /></RequireRole>} />

          {/* Fungsi pemeriksaan klinis internal (WF-13) */}
          <Route path="/admin/dokter" element={<RequireRole role="admin_kasir"><AdminDokterPage /></RequireRole>} />
          <Route path="/admin/antrean-live" element={<RequireRole role="admin_kasir"><AntreanLivePortalPage /></RequireRole>} />

          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
