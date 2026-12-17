import { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout, PublicLayout } from './components/PortalLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  AdminAntreanPage,
  AdminDashboardPage,
  AdminDokterPage,
  AdminKasirPage,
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
} from './pages/PelangganPages';
import { AntreanLivePortalPage } from './pages/AntreanLivePortalPage';
import { AntreanLivePage, AuthPage, BerandaPage, KatalogPage, KontakPage, LayananPage } from './pages/PublicPages';
import { UserRole } from './types';

function homeForRole(role: UserRole): string {
  return role === 'pelanggan' ? '/pelanggan/dashboard' : '/admin/dashboard';
}

function RequireRole({ role, children }: { role: UserRole | UserRole[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return <DashboardLayout>{children}</DashboardLayout>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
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
          <Route path="/pelanggan/riwayat" element={<RequireRole role="pelanggan"><PelangganRiwayatPage /></RequireRole>} />
          <Route path="/pelanggan/antrean" element={<RequireRole role="pelanggan"><AntreanLivePortalPage /></RequireRole>} />

          {/* Portal Admin & Kasir (WF-10 s.d. WF-12, WF-14 s.d. WF-16) */}
          <Route path="/admin/dashboard" element={<RequireRole role={['admin_kasir', 'dokter']}><AdminDashboardPage /></RequireRole>} />
          <Route path="/admin/verifikasi-bayar" element={<RequireRole role="admin_kasir"><AdminVerifikasiPage /></RequireRole>} />
          <Route path="/admin/antrean" element={<RequireRole role="admin_kasir"><AdminAntreanPage /></RequireRole>} />
          <Route path="/admin/kasir" element={<RequireRole role="admin_kasir"><AdminKasirPage /></RequireRole>} />
          <Route path="/admin/master" element={<RequireRole role="admin_kasir"><AdminMasterPage /></RequireRole>} />
          <Route path="/admin/laporan" element={<RequireRole role="admin_kasir"><AdminLaporanPage /></RequireRole>} />

          {/* Portal Dokter / drh. Marzha (WF-13) */}
          <Route path="/admin/dokter" element={<RequireRole role="dokter"><AdminDokterPage /></RequireRole>} />
          <Route path="/admin/antrean-live" element={<RequireRole role="dokter"><AntreanLivePortalPage /></RequireRole>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
