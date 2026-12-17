import { AntreanLiveBoard, useAntreanLive } from '../components/AntreanLiveBoard';

// Antrean live untuk pelanggan & dokter di dalam portal (sidebar tetap terlihat).
export function AntreanLivePortalPage() {
  const live = useAntreanLive();

  return (
    <>
      <div
        className="page-header"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 className="page-title">Antrean Live Hari Ini</h1>
          <p className="page-subtitle">
            Pantau nomor yang sedang dilayani di poli medis dan salon grooming. Data diperbarui otomatis
            setiap 10 detik.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => void live.reload()}>
          Muat ulang
        </button>
      </div>

      <AntreanLiveBoard data={live} />

      <p className="page-subtitle" style={{ marginTop: '0.9rem', fontSize: '0.85rem' }} role="status">
        {live.lastUpdated
          ? `Terakhir diperbarui pukul ${live.lastUpdated.toLocaleTimeString('id-ID')}`
          : 'Belum ada data terbaru.'}
      </p>
    </>
  );
}
