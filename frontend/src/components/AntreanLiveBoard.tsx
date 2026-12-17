import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { AntreanItem } from '../types';

export interface AntreanLiveData {
  medis: AntreanItem[];
  grooming: AntreanItem[];
  loading: boolean;
  lastUpdated: Date | null;
  aktifMedis: string;
  aktifGrooming: string;
  reload: () => Promise<void>;
}

// Sumber data papan antrean live: REST awal + Socket.IO + polling cadangan 10 detik.
export function useAntreanLive(): AntreanLiveData {
  const [medis, setMedis] = useState<AntreanItem[]>([]);
  const [grooming, setGrooming] = useState<AntreanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/antrean/live');
      if (!res.ok) return;
      const data = await res.json();
      setMedis(data.medis || []);
      setGrooming(data.grooming || []);
      setLastUpdated(new Date());
    } catch {
      // Jaringan putus sesaat: biarkan data terakhir tetap tampil sampai percobaan berikutnya.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socket.on('antrean:updated', reload);
    const interval = setInterval(reload, 10000);
    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [reload]);

  const aktifMedis =
    medis.find((a) => a.status_antrean === 'Sedang Dilayani' || a.status_antrean === 'Dipanggil')
      ?.nomor_antrean || 'DR-00';
  const aktifGrooming =
    grooming.find((a) => a.status_antrean === 'Sedang Dilayani' || a.status_antrean === 'Dipanggil')
      ?.nomor_antrean || 'GR-00';

  return { medis, grooming, loading, lastUpdated, aktifMedis, aktifGrooming, reload };
}

export function AntreanLiveBoard({ data }: { data: AntreanLiveData }) {
  const { medis, grooming, loading, aktifMedis, aktifGrooming } = data;

  return (
    <>
      {loading && <div className="alert alert-info">Memuat status antrean hari ini...</div>}

      <div className="grid-2">
        <section className="queue-card-clinical">
          <div className="eyebrow">Poli Medis Dokter (drh. Marzha)</div>
          <div className="queue-big-num">{aktifMedis}</div>
          <div className="page-subtitle">
            Menunggu: {medis.filter((m) => m.status_antrean === 'Menunggu').length} • Total Hari Ini:{' '}
            {medis.length}
          </div>
        </section>

        <section className="queue-card-clinical">
          <div className="eyebrow">Salon Grooming Kucing</div>
          <div className="queue-big-num">{aktifGrooming}</div>
          <div className="page-subtitle">
            Menunggu: {grooming.filter((g) => g.status_antrean === 'Menunggu').length} • Total Hari Ini:{' '}
            {grooming.length}
          </div>
        </section>
      </div>
    </>
  );
}
