import { AdminAntreanLiveBoard, AntreanLiveBoard, useAntreanAdminLive, useAntreanLive } from '../components/AntreanLiveBoard';
import { useAuth } from '../context/AuthContext';

function AdminAntreanLiveSection() {
  const { authHeaders, token } = useAuth();
  const live = useAntreanAdminLive(authHeaders, token);

  return (
    <div className="queue-page">
      <div className="page-header">
        <h1 className="page-title">Antrean Live Hari Ini</h1>
        <p className="page-subtitle">
          Pantau panggilan, nama pemesan, kucing, layanan, kode booking, dan jam kunjungan secara real-time.
        </p>
      </div>

      <AdminAntreanLiveBoard data={live} />
    </div>
  );
}

function PublicOrCustomerAntreanLiveSection() {
  const live = useAntreanLive();

  return (
    <div className="queue-page">
      <div className="page-header">
        <h1 className="page-title">Antrean Live Hari Ini</h1>
        <p className="page-subtitle">
          Pantau panggilan di poli medis dan salon grooming.
        </p>
      </div>

      <AntreanLiveBoard data={live} />
    </div>
  );
}

// Antrean live di dalam portal: Admin melihat detail pemesan & jadwal, pelanggan melihat versi ringkas privat.
export function AntreanLivePortalPage() {
  const { user } = useAuth();
  if (user?.role === 'admin_kasir') {
    return <AdminAntreanLiveSection />;
  }
  return <PublicOrCustomerAntreanLiveSection />;
}
