import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { tanggalLokalHariIni } from '../lib/utils';
import {
  AntreanItem,
  AntreanMedisRow,
  KategoriItem,
  LayananItem,
  ProdukItem,
  ReservasiItem,
} from '../types';

// WF-10: Dasbor Operasional Staf (/admin/dashboard)
export function AdminDashboardPage() {
  const { authHeaders, user } = useAuth();
  const isAdmin = user?.role === 'admin_kasir';
  const [medisCount, setMedisCount] = useState(0);
  const [groomingCount, setGroomingCount] = useState(0);
  const [pendingVerifikasi, setPendingVerifikasi] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/antrean/live').then((r) => {
        if (!r.ok) throw new Error('Gagal memuat antrean.');
        return r.json();
      }),
      isAdmin
        ? fetch('/api/admin/reservasi', { headers: authHeaders() }).then((r) => {
            if (!r.ok) throw new Error('Gagal memuat data verifikasi.');
            return r.json();
          })
        : Promise.resolve({ data: [] }),
    ])
      .then(([antreanData, resData]) => {
        setMedisCount((antreanData.medis || []).length);
        setGroomingCount((antreanData.grooming || []).length);
        const rows = (resData.data || []) as ReservasiItem[];
        setPendingVerifikasi(rows.filter((x) => x.status_pembayaran === 'Menunggu Verifikasi').length);
      })
      .catch((err) => setError(String((err as Error).message)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Dasbor Operasional Staf &amp; drh. Marzha</h1>
        <p className="page-subtitle">Ringkasan aktivitas harian klinik Kitten Pet Care Padang.</p>
      </div>
      {loading && <div className="alert alert-info">Memuat metrik operasional...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="grid-3">
        {isAdmin && (
          <section className="card">
            <div className="page-subtitle">Menunggu Verifikasi Transfer</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, margin: '0.25rem 0' }}>{pendingVerifikasi}</div>
            <Link to="/admin/verifikasi-bayar">Buka Verifikasi</Link>
          </section>
        )}
        <section className="card">
          <div className="page-subtitle">Antrean Poli Medis (DR)</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '0.25rem 0' }}>{medisCount}</div>
          <Link to="/admin/dokter">Buka Meja drh. Marzha</Link>
        </section>
        <section className="card">
          <div className="page-subtitle">Antrean Grooming (GR)</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '0.25rem 0' }}>{groomingCount}</div>
          <Link to={isAdmin ? '/admin/antrean' : '/admin/antrean-live'}>
            {isAdmin ? 'Kelola Antrean' : 'Pantau Antrean Live'}
          </Link>
        </section>
      </div>
    </div>
  );
}

// WF-11: Verifikasi Pembayaran Transfer Side-by-Side (/admin/verifikasi-bayar)
export function AdminVerifikasiPage() {
  const { authHeaders } = useAuth();
  const [rows, setRows] = useState<ReservasiItem[]>([]);
  const [selected, setSelected] = useState<ReservasiItem | null>(null);
  const [alasan, setAlasan] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    setError('');
    try {
      const res = await fetch('/api/admin/reservasi', { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat daftar verifikasi pembayaran.');
      const data = (await res.json()).data || [];
      setRows(data);
      setSelected((prev) => {
        if (prev) {
          const fresh = data.find((r: ReservasiItem) => r.id_reservasi === prev.id_reservasi);
          if (fresh) return fresh;
        }
        return data[0] || null;
      });
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDecision = async (keputusan: 'Lunas' | 'Ditolak') => {
    if (!selected) return;
    const res = await fetch(`/api/admin/reservasi/${selected.id_reservasi}/verifikasi`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ keputusan, alasan_penolakan: alasan }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    setAlasan('');
    await loadData();
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Verifikasi Pembayaran Transfer (Side-by-Side)</h1>
        <p className="page-subtitle">Cocokkan foto struk transfer di kiri dengan rincian nominal pesanan di kanan.</p>
      </div>

      {loading && <div className="alert alert-info">Memuat data pengajuan verifikasi...</div>}
      {error && <div className="alert alert-danger">{error}</div>}
      {msg && <div className="alert alert-info">{msg}</div>}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Daftar Pengajuan &amp; Foto Struk</h2>
          {rows.map((r) => (
            <div className="list-row" key={r.id_reservasi}>
              <div>
                <strong>{r.kode_booking}</strong> — {r.nama_pelanggan}
                <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                  {r.status_pembayaran}
                </div>
              </div>
              <button type="button" className="btn-secondary" onClick={() => setSelected(r)}>
                Periksa
              </button>
            </div>
          ))}
        </section>

        <section className="card">
          <h2 className="card-title">Komparasi Rincian &amp; Keputusan</h2>
          {!selected ? (
            <p className="page-subtitle">Pilih satu pengajuan reservasi untuk diverifikasi.</p>
          ) : (
            <div>
              {selected.bukti_transfer ? (
                <img
                  src={selected.bukti_transfer}
                  alt={`Bukti transfer ${selected.kode_booking}`}
                  style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 6, marginBottom: '0.75rem', border: '1px solid var(--color-border)' }}
                />
              ) : (
                <div className="alert alert-info">Pelanggan belum mengunggah foto bukti transfer.</div>
              )}
              <div className="list-row">
                <span>Pelanggan / Hewan</span>
                <strong>{selected.nama_pelanggan} ({selected.nama_hewan})</strong>
              </div>
              <div className="list-row">
                <span>Layanan</span>
                <strong>{selected.nama_layanan}</strong>
              </div>
              <div className="list-row">
                <span>Kewajiban Lunas 100%</span>
                <strong className="price-text">Rp {Number(selected.total_biaya).toLocaleString('id-ID')}</strong>
              </div>
              {selected.status_pembayaran === 'Menunggu Verifikasi' && (
                <div style={{ marginTop: '0.9rem' }}>
                  <div className="form-field">
                    <label htmlFor="alasan-tolak">Alasan Penolakan (jika ditolak)</label>
                    <input id="alasan-tolak" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-primary" onClick={() => handleDecision('Lunas')}>
                      Setujui Lunas &amp; Terbit Tiket
                    </button>
                    <button type="button" className="btn-danger" onClick={() => handleDecision('Ditolak')}>
                      Tolak Pembayaran
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// WF-12: Kelola Antrean Dual Queue & Walk-In (/admin/antrean)
export function AdminAntreanPage() {
  const { authHeaders } = useAuth();
  const [medis, setMedis] = useState<AntreanItem[]>([]);
  const [grooming, setGrooming] = useState<AntreanItem[]>([]);
  const [hewanList, setHewanList] = useState<
    Array<{ id_hewan: number; nama_hewan: string; nama_pemilik: string; no_telepon: string }>
  >([]);
  const [selectedHewanId, setSelectedHewanId] = useState('');
  const [msg, setMsg] = useState('');

  const loadAntrean = async () => {
    const res = await fetch('/api/antrean/live');
    if (res.ok) {
      const data = await res.json();
      setMedis(data.medis || []);
      setGrooming(data.grooming || []);
    }
  };

  const loadHewan = async () => {
    const res = await fetch('/api/admin/hewan', { headers: authHeaders() });
    if (res.ok) setHewanList((await res.json()).data || []);
  };

  useEffect(() => {
    loadAntrean();
    loadHewan();
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socket.on('antrean:updated', loadAntrean);
    return () => {
      socket.disconnect();
    };
  }, []);

  const terbitWalkIn = async (jenis: 'medis' | 'grooming') => {
    if (jenis === 'medis' && !selectedHewanId) {
      setMsg('Pilih kucing terdaftar terlebih dahulu untuk menerbitkan tiket walk-in medis.');
      return;
    }
    const res = await fetch('/api/antrean/walk-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        jenis_antrean: jenis,
        id_hewan: jenis === 'medis' ? Number(selectedHewanId) : null,
      }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    loadAntrean();
  };

  const ubahStatus = async (id: number, status_antrean: string) => {
    await fetch(`/api/antrean/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ status_antrean }),
    });
    loadAntrean();
  };

  const renderQueueList = (list: AntreanItem[]) =>
    list.length === 0 ? (
      <p className="page-subtitle">Belum ada antrean pada jalur ini.</p>
    ) : (
      list.map((a) => (
        <div className="list-row" key={a.id_antrean} style={{ flexWrap: 'wrap' }}>
          <div>
            <strong>{a.nomor_antrean}</strong> <span className="badge badge-info">{a.status_antrean}</span>
          </div>
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary" onClick={() => ubahStatus(a.id_antrean, 'Dipanggil')}>
              Panggil
            </button>
            <button type="button" className="btn-primary" onClick={() => ubahStatus(a.id_antrean, 'Sedang Dilayani')}>
              Layani
            </button>
            <button type="button" className="btn-secondary" onClick={() => ubahStatus(a.id_antrean, 'Dilewati')}>
              Lewati
            </button>
            <button type="button" className="btn-secondary" onClick={() => ubahStatus(a.id_antrean, 'Selesai')}>
              Selesai
            </button>
          </div>
        </div>
      ))
    );

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Manajemen Antrean Dual Queue (DR &amp; GR)</h1>
        <p className="page-subtitle">Terbitkan tiket Walk-In darurat atau panggil antrean Poli Medis dan Grooming.</p>
      </div>

      {msg && <div className="alert alert-info">{msg}</div>}

      <section className="card" style={{ marginBottom: '1rem' }}>
        <div className="form-field" style={{ maxWidth: 520 }}>
          <label htmlFor="wi-hewan">Pasien Kucing untuk Walk-In Medis (DR)</label>
          <select id="wi-hewan" value={selectedHewanId} onChange={(e) => setSelectedHewanId(e.target.value)}>
            <option value="">-- Pilih Kucing Terdaftar --</option>
            {hewanList.map((h) => (
              <option key={h.id_hewan} value={h.id_hewan}>
                {h.nama_hewan} — {h.nama_pemilik} ({h.no_telepon})
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary"
            disabled={!selectedHewanId}
            onClick={() => terbitWalkIn('medis')}
          >
            + Tiket Walk-In Medis (DR)
          </button>
          <button type="button" className="btn-secondary" onClick={() => terbitWalkIn('grooming')}>
            + Tiket Walk-In Grooming (GR)
          </button>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Poli Medis Dokter (DR)</h2>
          {renderQueueList(medis)}
        </section>
        <section className="card">
          <h2 className="card-title">Salon Grooming (GR)</h2>
          {renderQueueList(grooming)}
        </section>
      </div>
    </div>
  );
}

// WF-13: Meja Periksa drh. Marzha & E-Rekam Medis (/admin/dokter)
export function AdminDokterPage() {
  const { authHeaders } = useAuth();
  const [antrean, setAntrean] = useState<AntreanMedisRow[]>([]);
  const [selected, setSelected] = useState<AntreanMedisRow | null>(null);
  const [keluhan, setKeluhan] = useState('');
  const [diagnosa, setDiagnosa] = useState('');
  const [tindakan, setTindakan] = useState('');
  const [resep, setResep] = useState('');
  const [catatan, setCatatan] = useState('');
  const [berat, setBerat] = useState('');
  const [msg, setMsg] = useState('');

  const loadMedis = async () => {
    const res = await fetch('/api/admin/pelayanan/antrean', { headers: authHeaders() });
    if (res.ok) setAntrean((await res.json()).data || []);
  };

  useEffect(() => {
    loadMedis();
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socket.on('antrean:updated', loadMedis);
    return () => {
      socket.disconnect();
    };
  }, []);

  const handleSimpan = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !selected.id_hewan) {
      setMsg('Pilih antrean pasien yang terhubung dengan profil hewan.');
      return;
    }
    const res = await fetch('/api/admin/pelayanan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        id_antrean: selected.id_antrean,
        id_hewan: selected.id_hewan,
        keluhan_pasien: keluhan || selected.keluhan_awal || '-',
        diagnosa,
        tindakan_medis: tindakan,
        resep_obat: resep,
        catatan_dokter: catatan,
        berat_badan_baru: berat ? Number(berat) : null,
      }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setDiagnosa('');
      setTindakan('');
      setResep('');
      setCatatan('');
      loadMedis();
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Meja Periksa drh. Marzha &amp; E-Rekam Medis</h1>
        <p className="page-subtitle">Catat hasil diagnosa, tindakan medis, dan resep pulang untuk diteruskan ke Kasir POS.</p>
      </div>

      {msg && <div className="alert alert-info">{msg}</div>}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Antrean Poli Medis Hari Ini</h2>
          {antrean.length === 0 ? (
            <p className="page-subtitle">Belum ada antrean medis hari ini.</p>
          ) : (
            antrean.map((a) => (
              <div className="list-row" key={a.id_antrean}>
                <div>
                  <strong>{a.nomor_antrean}</strong> — {a.nama_hewan || 'Pasien Walk-In'}
                  <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                    {a.nama_pemilik || 'Tamu'} | Status: {a.status_antrean}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={Boolean(a.id_pelayanan)}
                  onClick={() => {
                    setSelected(a);
                    setKeluhan(a.keluhan_awal || '');
                    setBerat(a.berat_badan ? String(a.berat_badan) : '');
                  }}
                >
                  {a.id_pelayanan ? 'Sudah Diperiksa' : 'Periksa'}
                </button>
              </div>
            ))
          )}
        </section>

        <section className="card">
          <h2 className="card-title">Formulir E-Rekam Medis</h2>
          {!selected ? (
            <p className="page-subtitle">Pilih nomor antrean medis di sebelah kiri untuk mulai memeriksa.</p>
          ) : (
            <form onSubmit={handleSimpan}>
              {selected.catatan_khusus && (
                <div className="alert alert-danger">
                  PERINGATAN ALERGI / KONDISI KHUSUS: {selected.catatan_khusus}
                </div>
              )}
              <div className="form-field">
                <label htmlFor="m-bb">Berat Badan Terbaru (kg)</label>
                <input id="m-bb" type="number" step="0.1" value={berat} onChange={(e) => setBerat(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="m-kel">Keluhan Pasien</label>
                <textarea id="m-kel" rows={2} value={keluhan} onChange={(e) => setKeluhan(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="m-diag">Diagnosa Medis</label>
                <textarea id="m-diag" rows={2} value={diagnosa} onChange={(e) => setDiagnosa(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="m-tind">Tindakan Medis</label>
                <textarea id="m-tind" rows={2} value={tindakan} onChange={(e) => setTindakan(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="m-resep">Resep Obat Pulang</label>
                <input id="m-resep" value={resep} onChange={(e) => setResep(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="m-cat">Catatan Dokter</label>
                <input id="m-cat" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary">
                Simpan Rekam Medis &amp; Teruskan ke Kasir
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

// WF-14: Kasir Meja Depan POS 2-Kolom & Struk Thermal 58mm (/admin/kasir)
export function AdminKasirPage() {
  const { authHeaders } = useAuth();
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [produk, setProduk] = useState<ProdukItem[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<
    Array<{ key: string; nama: string; id_layanan?: number; id_produk?: number; jumlah: number; harga_satuan: number }>
  >([]);
  const [bayar, setBayar] = useState('');
  const [metode, setMetode] = useState<'Tunai' | 'QRIS' | 'Transfer' | 'Debit'>('Tunai');
  const [receipt, setReceipt] = useState<{ kode: string; total: number; bayar: number; kembali: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [reservasiList, setReservasiList] = useState<ReservasiItem[]>([]);
  const [kodeBooking, setKodeBooking] = useState('');
  const [reservasiTertaut, setReservasiTertaut] = useState<ReservasiItem | null>(null);
  const [reservasiMsg, setReservasiMsg] = useState('');

  const loadKatalog = async () => {
    const res = await fetch('/api/katalog');
    if (res.ok) {
      const data = await res.json();
      setLayanan(data.layanan || []);
      setProduk(data.produk || []);
    }
  };

  const loadReservasi = async () => {
    const res = await fetch('/api/admin/reservasi', { headers: authHeaders() });
    if (res.ok) setReservasiList((await res.json()).data || []);
  };

  useEffect(() => {
    loadKatalog();
    loadReservasi();
  }, []);

  const cekReservasi = () => {
    const kode = kodeBooking.trim().toLowerCase();
    if (!kode) {
      setReservasiMsg('Masukkan kode booking terlebih dahulu.');
      setReservasiTertaut(null);
      return;
    }
    const found = reservasiList.find((r) => r.kode_booking.toLowerCase() === kode);
    if (!found) {
      setReservasiMsg('Kode booking tidak ditemukan.');
      setReservasiTertaut(null);
      return;
    }
    if (found.status_pembayaran !== 'Lunas') {
      setReservasiMsg(
        `Reservasi ${found.kode_booking} berstatus "${found.status_pembayaran}". Hanya reservasi Lunas yang dapat ditautkan.`
      );
      setReservasiTertaut(null);
      return;
    }
    setReservasiTertaut(found);
    setReservasiMsg(
      `Reservasi Lunas: ${found.nama_layanan} untuk ${found.nama_hewan} (${found.nama_pelanggan}). Layanan reservasi tidak ditagihkan ulang di POS.`
    );
  };

  const lepasReservasi = () => {
    setReservasiTertaut(null);
    setKodeBooking('');
    setReservasiMsg('');
  };

  const addItem = (item: { key: string; nama: string; id_layanan?: number; id_produk?: number; harga_satuan: number }) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.key === item.key);
      if (existing) {
        return prev.map((c) => (c.key === item.key ? { ...c, jumlah: c.jumlah + 1 } : c));
      }
      return [...prev, { ...item, jumlah: 1 }];
    });
  };

  const totalTagihan = cart.reduce((sum, c) => sum + c.jumlah * c.harga_satuan, 0);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/kasir/transaksi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        uang_dibayar: Number(bayar),
        metode_pembayaran: metode,
        id_reservasi: reservasiTertaut ? reservasiTertaut.id_reservasi : null,
        id_user_pelanggan: reservasiTertaut ? reservasiTertaut.id_user : null,
        items: cart.map((c) => ({
          id_layanan: c.id_layanan || null,
          id_produk: c.id_produk || null,
          jumlah: c.jumlah,
        })),
      }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setReceipt({
        kode: data.data.kode_transaksi,
        total: data.data.total_tagihan,
        bayar: data.data.uang_dibayar,
        kembali: data.data.kembalian,
      });
      setCart([]);
      setBayar('');
      lepasReservasi();
      loadKatalog();
      loadReservasi();
    }
  };

  const q = search.toLowerCase();

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Kasir Point of Sale (POS) Meja Depan</h1>
        <p className="page-subtitle">Mendukung transaksi ritel non-member, jasa tambahan, dan cetak struk thermal 58mm.</p>
      </div>

      {msg && <div className="alert alert-info">{msg}</div>}

      <div className="grid-2">
        <section className="card">
          <div className="form-field">
            <label htmlFor="pos-cari">Cari Produk / Layanan (atau Scan Barcode)</label>
            <input id="pos-cari" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ketik nama barang/layanan..." />
          </div>
          <h2 className="card-title">Produk Toko</h2>
          {produk
            .filter((p) => p.nama_produk.toLowerCase().includes(q))
            .map((p) => (
              <div className="list-row" key={p.id_produk}>
                <div>
                  <strong>{p.nama_produk}</strong>
                  <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                    Stok: {p.stok} | Rp {Number(p.harga_jual).toLocaleString('id-ID')}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={p.stok <= 0}
                  onClick={() =>
                    addItem({
                      key: `p-${p.id_produk}`,
                      nama: p.nama_produk,
                      id_produk: p.id_produk,
                      harga_satuan: Number(p.harga_jual),
                    })
                  }
                >
                  + Tambah
                </button>
              </div>
            ))}
          <h2 className="card-title" style={{ marginTop: '1rem' }}>
            Layanan Klinik
          </h2>
          {layanan
            .filter((l) => l.nama_layanan.toLowerCase().includes(q))
            .map((l) => (
              <div className="list-row" key={l.id_layanan}>
                <div>
                  <strong>{l.nama_layanan}</strong>
                  <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                    Rp {Number(l.tarif).toLocaleString('id-ID')}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    addItem({
                      key: `l-${l.id_layanan}`,
                      nama: l.nama_layanan,
                      id_layanan: l.id_layanan,
                      harga_satuan: Number(l.tarif),
                    })
                  }
                >
                  + Tambah
                </button>
              </div>
            ))}
        </section>

        <section className="card">
          <h2 className="card-title">Struk Tagihan Aktif</h2>
          <div className="form-field">
            <label htmlFor="pos-booking">Kode Booking Reservasi Lunas (opsional)</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <input
                id="pos-booking"
                value={kodeBooking}
                onChange={(e) => setKodeBooking(e.target.value)}
                placeholder="Contoh: BK-20261215-1234"
                style={{ flex: '1 1 200px' }}
              />
              <button type="button" className="btn-secondary" onClick={cekReservasi}>
                Cek Kode
              </button>
              {reservasiTertaut && (
                <button type="button" className="btn-secondary" onClick={lepasReservasi}>
                  Lepas
                </button>
              )}
            </div>
          </div>
          {reservasiMsg && (
            <div className={`alert ${reservasiTertaut ? 'alert-success' : 'alert-info'}`}>{reservasiMsg}</div>
          )}
          {cart.length === 0 ? (
            <p className="page-subtitle">Keranjang transaksi masih kosong.</p>
          ) : (
            cart.map((c) => (
              <div className="list-row" key={c.key}>
                <span>
                  {c.nama} x{c.jumlah}
                </span>
                <span className="price-text">
                  Rp {(c.jumlah * c.harga_satuan).toLocaleString('id-ID')}
                </span>
              </div>
            ))
          )}
          <div className="list-row" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '0.5rem' }}>
            <span>Total Tagihan</span>
            <span>Rp {totalTagihan.toLocaleString('id-ID')}</span>
          </div>

          <form onSubmit={handleCheckout} style={{ marginTop: '1rem' }}>
            <div className="form-field">
              <label htmlFor="pos-metode">Metode Pembayaran</label>
              <select id="pos-metode" value={metode} onChange={(e) => setMetode(e.target.value as 'Tunai' | 'QRIS' | 'Transfer' | 'Debit')}>
                <option value="Tunai">Tunai</option>
                <option value="QRIS">QRIS</option>
                <option value="Transfer">Transfer</option>
                <option value="Debit">Debit</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="pos-bayar">Uang Dibayar (Rp)</label>
              <input id="pos-bayar" type="number" min={totalTagihan} value={bayar} onChange={(e) => setBayar(e.target.value)} required />
            </div>
            <button type="submit" className="btn-primary" disabled={cart.length === 0} style={{ width: '100%' }}>
              Selesaikan Pembayaran
            </button>
            {cart.length === 0 && reservasiTertaut && (
              <p className="page-subtitle" style={{ marginTop: '0.5rem' }}>
                Tidak ada tagihan tambahan. Reservasi sudah lunas sehingga tidak perlu transaksi POS.
              </p>
            )}
          </form>

          {receipt && (
            <div style={{ marginTop: '1rem' }}>
              <div className="receipt-58mm">
                <strong>KITTEN PET CARE PADANG</strong>
                <div>Jl. Dr. Moh. Hatta No. 37</div>
                <div>No: {receipt.kode}</div>
                <hr style={{ margin: '4px 0' }} />
                <div>Total  : Rp {receipt.total.toLocaleString('id-ID')}</div>
                <div>Bayar  : Rp {receipt.bayar.toLocaleString('id-ID')}</div>
                <div>Kembali: Rp {receipt.kembali.toLocaleString('id-ID')}</div>
                <hr style={{ margin: '4px 0' }} />
                <div>Terima kasih.</div>
              </div>
              <button type="button" className="btn-secondary" style={{ marginTop: '0.5rem' }} onClick={() => window.print()}>
                Cetak Struk Thermal 58mm
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

interface EditMaster {
  jenis: 'produk' | 'layanan';
  id: number;
  nama: string;
  nominal: string;
  qty: string;
}

// WF-15: Master Data Layanan & Produk (/admin/master)
export function AdminMasterPage() {
  const { authHeaders } = useAuth();
  const [kategori, setKategori] = useState<KategoriItem[]>([]);
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [produk, setProduk] = useState<ProdukItem[]>([]);
  const [namaProduk, setNamaProduk] = useState('');
  const [idKatProduk, setIdKatProduk] = useState('');
  const [hargaProduk, setHargaProduk] = useState('');
  const [stokProduk, setStokProduk] = useState('10');
  const [namaLayanan, setNamaLayanan] = useState('');
  const [idKatLayanan, setIdKatLayanan] = useState('');
  const [tarifLayanan, setTarifLayanan] = useState('');
  const [durasiLayanan, setDurasiLayanan] = useState('30');
  const [edit, setEdit] = useState<EditMaster | null>(null);
  const [msg, setMsg] = useState('');

  const loadKatalog = async () => {
    const res = await fetch('/api/admin/master/katalog', { headers: authHeaders() });
    if (res.ok) {
      const d = await res.json();
      setKategori(d.kategori || []);
      setLayanan(d.layanan || []);
      setProduk(d.produk || []);
    }
  };

  useEffect(() => {
    loadKatalog();
  }, []);

  const handleAddProduk = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/master/produk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        id_kategori: Number(idKatProduk),
        nama_produk: namaProduk,
        harga_jual: Number(hargaProduk),
        stok: Number(stokProduk),
      }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setNamaProduk('');
      setHargaProduk('');
      loadKatalog();
    }
  };

  const handleAddLayanan = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/master/layanan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        id_kategori: Number(idKatLayanan),
        nama_layanan: namaLayanan,
        tarif: Number(tarifLayanan),
        estimasi_durasi: Number(durasiLayanan),
      }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setNamaLayanan('');
      setTarifLayanan('');
      loadKatalog();
    }
  };

  const simpanEdit = async () => {
    if (!edit) return;
    const url =
      edit.jenis === 'produk'
        ? `/api/admin/master/produk/${edit.id}`
        : `/api/admin/master/layanan/${edit.id}`;
    const body =
      edit.jenis === 'produk'
        ? { nama_produk: edit.nama, harga_jual: Number(edit.nominal), stok: Number(edit.qty) }
        : { nama_layanan: edit.nama, tarif: Number(edit.nominal), estimasi_durasi: Number(edit.qty) };
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setEdit(null);
      loadKatalog();
    }
  };

  const toggleAktif = async (jenis: 'produk' | 'layanan', id: number, aktif: boolean) => {
    const url = jenis === 'produk' ? `/api/admin/master/produk/${id}` : `/api/admin/master/layanan/${id}`;
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ status_aktif: !aktif }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) loadKatalog();
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Pemeliharaan Master Data Produk &amp; Layanan</h1>
        <p className="page-subtitle">Tambah, ubah harga/stok, atau nonaktifkan produk dan layanan klinik.</p>
      </div>
      {msg && <div className="alert alert-info">{msg}</div>}

      <div className="grid-2" style={{ marginBottom: '1rem' }}>
        <section className="card">
          <h2 className="card-title">Tambah Produk Baru</h2>
          <form onSubmit={handleAddProduk}>
            <div className="form-field">
              <label htmlFor="mp-kat">Kategori Produk</label>
              <select id="mp-kat" value={idKatProduk} onChange={(e) => setIdKatProduk(e.target.value)} required>
                <option value="">-- Pilih Kategori --</option>
                {kategori
                  .filter((k) => k.tipe === 'produk')
                  .map((k) => (
                    <option key={k.id_kategori} value={k.id_kategori}>
                      {k.nama_kategori}
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="mp-nama">Nama Produk</label>
              <input id="mp-nama" value={namaProduk} onChange={(e) => setNamaProduk(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="mp-harga">Harga Jual (Rp)</label>
              <input id="mp-harga" type="number" min={0} value={hargaProduk} onChange={(e) => setHargaProduk(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="mp-stok">Stok Awal</label>
              <input id="mp-stok" type="number" min={0} value={stokProduk} onChange={(e) => setStokProduk(e.target.value)} required />
            </div>
            <button type="submit" className="btn-primary">
              Simpan Produk Baru
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">Tambah Layanan Baru</h2>
          <form onSubmit={handleAddLayanan}>
            <div className="form-field">
              <label htmlFor="ml-kat">Kategori Layanan</label>
              <select id="ml-kat" value={idKatLayanan} onChange={(e) => setIdKatLayanan(e.target.value)} required>
                <option value="">-- Pilih Kategori --</option>
                {kategori
                  .filter((k) => k.tipe === 'layanan')
                  .map((k) => (
                    <option key={k.id_kategori} value={k.id_kategori}>
                      {k.nama_kategori}
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="ml-nama">Nama Layanan</label>
              <input id="ml-nama" value={namaLayanan} onChange={(e) => setNamaLayanan(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="ml-tarif">Tarif (Rp)</label>
              <input id="ml-tarif" type="number" min={0} value={tarifLayanan} onChange={(e) => setTarifLayanan(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="ml-durasi">Estimasi Durasi (menit)</label>
              <input id="ml-durasi" type="number" min={1} value={durasiLayanan} onChange={(e) => setDurasiLayanan(e.target.value)} required />
            </div>
            <button type="submit" className="btn-primary">
              Simpan Layanan Baru
            </button>
          </form>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Daftar Produk ({produk.length})</h2>
          {produk.length === 0 && <p className="page-subtitle">Belum ada produk.</p>}
          {produk.map((p) => {
            const aktif = Boolean(p.status_aktif);
            return (
              <div className="list-row" key={p.id_produk} style={{ flexWrap: 'wrap' }}>
                {edit && edit.jenis === 'produk' && edit.id === p.id_produk ? (
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      value={edit.nama}
                      onChange={(e) => setEdit({ ...edit, nama: e.target.value })}
                      aria-label="Nama produk"
                    />
                    <input
                      type="number"
                      value={edit.nominal}
                      onChange={(e) => setEdit({ ...edit, nominal: e.target.value })}
                      aria-label="Harga jual"
                      style={{ width: 120 }}
                    />
                    <input
                      type="number"
                      value={edit.qty}
                      onChange={(e) => setEdit({ ...edit, qty: e.target.value })}
                      aria-label="Stok"
                      style={{ width: 90 }}
                    />
                    <button type="button" className="btn-primary" onClick={simpanEdit}>
                      Simpan
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => setEdit(null)}>
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <strong>{p.nama_produk}</strong>{' '}
                      <span className={`badge ${aktif ? 'badge-success' : 'badge-danger'}`}>
                        {aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                        {p.nama_kategori} | Rp {Number(p.harga_jual).toLocaleString('id-ID')} | Stok {p.stok} {p.satuan}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setEdit({
                            jenis: 'produk',
                            id: p.id_produk,
                            nama: p.nama_produk,
                            nominal: String(p.harga_jual),
                            qty: String(p.stok),
                          })
                        }
                      >
                        Ubah
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => toggleAktif('produk', p.id_produk, aktif)}>
                        {aktif ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>

        <section className="card">
          <h2 className="card-title">Daftar Layanan ({layanan.length})</h2>
          {layanan.length === 0 && <p className="page-subtitle">Belum ada layanan.</p>}
          {layanan.map((l) => {
            const aktif = Boolean(l.status_aktif);
            return (
              <div className="list-row" key={l.id_layanan} style={{ flexWrap: 'wrap' }}>
                {edit && edit.jenis === 'layanan' && edit.id === l.id_layanan ? (
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      value={edit.nama}
                      onChange={(e) => setEdit({ ...edit, nama: e.target.value })}
                      aria-label="Nama layanan"
                    />
                    <input
                      type="number"
                      value={edit.nominal}
                      onChange={(e) => setEdit({ ...edit, nominal: e.target.value })}
                      aria-label="Tarif"
                      style={{ width: 120 }}
                    />
                    <input
                      type="number"
                      value={edit.qty}
                      onChange={(e) => setEdit({ ...edit, qty: e.target.value })}
                      aria-label="Estimasi durasi"
                      style={{ width: 90 }}
                    />
                    <button type="button" className="btn-primary" onClick={simpanEdit}>
                      Simpan
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => setEdit(null)}>
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <strong>{l.nama_layanan}</strong>{' '}
                      <span className={`badge ${aktif ? 'badge-success' : 'badge-danger'}`}>
                        {aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                        {l.nama_kategori} | Rp {Number(l.tarif).toLocaleString('id-ID')} | {l.estimasi_durasi} menit
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setEdit({
                            jenis: 'layanan',
                            id: l.id_layanan,
                            nama: l.nama_layanan,
                            nominal: String(l.tarif),
                            qty: String(l.estimasi_durasi),
                          })
                        }
                      >
                        Ubah
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => toggleAktif('layanan', l.id_layanan, aktif)}>
                        {aktif ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

// WF-16: Laporan Omset Finansial (/admin/laporan)
export function AdminLaporanPage() {
  const { authHeaders } = useAuth();
  const [start, setStart] = useState(() => tanggalLokalHariIni().slice(0, 7) + '-01');
  const [end, setEnd] = useState(() => tanggalLokalHariIni());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    ringkasan?: { jumlah_transaksi: number; total_omset_pos: number; jumlah_reservasi_lunas: number; total_reservasi_lunas: number };
    rincianTransaksi?: Array<{ kode_transaksi: string; tanggal_transaksi: string; total_tagihan: number; metode_pembayaran: string; nama_pelanggan: string }>;
  }>({});

  const loadLaporan = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/laporan?start=${start}&end=${end}`, { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat laporan omset.');
      setData(await res.json());
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLaporan();
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Rekapitulasi Laporan Omset Klinik</h1>
        <p className="page-subtitle">Laporan pendapatan gabungan Kasir POS dan Reservasi Online Lunas.</p>
      </div>
      {loading && <div className="alert alert-info">Menghitung rekap laporan omset...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <section className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="lap-start">Dari Tanggal</label>
            <input id="lap-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="lap-end">Sampai Tanggal</label>
            <input id="lap-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <button type="button" className="btn-primary" onClick={loadLaporan}>
            Tampilkan Laporan
          </button>
        </div>
      </section>

      <div className="grid-2" style={{ marginBottom: '1rem' }}>
        <section className="card">
          <div className="page-subtitle">Omset Kasir POS ({data.ringkasan?.jumlah_transaksi || 0} transaksi)</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>
            Rp {Number(data.ringkasan?.total_omset_pos || 0).toLocaleString('id-ID')}
          </div>
        </section>
        <section className="card">
          <div className="page-subtitle">Reservasi Lunas ({data.ringkasan?.jumlah_reservasi_lunas || 0} booking)</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>
            Rp {Number(data.ringkasan?.total_reservasi_lunas || 0).toLocaleString('id-ID')}
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Rincian Transaksi POS</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tanggal</th>
                <th>Pelanggan</th>
                <th>Metode</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {(data.rincianTransaksi || []).map((t) => (
                <tr key={t.kode_transaksi}>
                  <td>{t.kode_transaksi}</td>
                  <td>{new Date(t.tanggal_transaksi).toLocaleDateString('id-ID')}</td>
                  <td>{t.nama_pelanggan}</td>
                  <td>{t.metode_pembayaran}</td>
                  <td>Rp {Number(t.total_tagihan).toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

