import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tanggalLokalHariIni } from '../lib/utils';
import { HewanItem, LayananItem, ReservasiItem, SlotItem } from '../types';

interface NotifikasiItem {
  id_notifikasi: number;
  judul: string;
  pesan: string;
  tipe: string;
  status_baca: number | boolean;
  created_at: string;
}

// WF-05: Dasbor Pelanggan (/pelanggan/dashboard)
export function PelangganDashboardPage() {
  const { user, authHeaders } = useAuth();
  const [hewan, setHewan] = useState<HewanItem[]>([]);
  const [reservasi, setReservasi] = useState<ReservasiItem[]>([]);
  const [notifikasi, setNotifikasi] = useState<NotifikasiItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/hewan', { headers: authHeaders() }).then((r) => r.json()),
      fetch('/api/reservasi', { headers: authHeaders() }).then((r) => r.json()),
      fetch('/api/notifikasi', { headers: authHeaders() }).then((r) => r.json()),
    ])
      .then(([hData, rData, nData]) => {
        setHewan(hData.data || []);
        setReservasi(rData.data || []);
        setNotifikasi(nData.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const tandaiDibaca = async (id: number) => {
    const res = await fetch(`/api/notifikasi/${id}/baca`, { method: 'PATCH', headers: authHeaders() });
    if (res.ok) {
      setNotifikasi((prev) =>
        prev.map((n) => (n.id_notifikasi === id ? { ...n, status_baca: true } : n))
      );
    }
  };

  const belumDibaca = notifikasi.filter((n) => !n.status_baca).length;
  const tiketAktif = reservasi.find((r) => r.nomor_antrean && r.status_antrean !== 'Selesai');

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Dasbor Pelanggan</h1>
        <p className="page-subtitle">
          Halo, {user?.nama_lengkap} {user?.no_member ? `(Member ${user.no_member})` : ''}
        </p>
      </div>

      {loading && <div className="alert alert-info">Memuat ringkasan akun...</div>}

      {tiketAktif && (
        <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>
            Tiket Antrean Aktif: <strong>{tiketAktif.nomor_antrean}</strong> ({tiketAktif.nama_hewan} - {tiketAktif.nama_layanan})
          </span>
          <Link to="/pelanggan/antrean" style={{ fontWeight: 700 }}>
            Pantau Antrean Live
          </Link>
        </div>
      )}

      {notifikasi.length > 0 && (
        <section className="card" style={{ marginBottom: '1rem' }}>
          <h2 className="card-title">
            Notifikasi {belumDibaca > 0 ? `(${belumDibaca} belum dibaca)` : ''}
          </h2>
          {notifikasi.map((n) => (
            <div className="list-row" key={n.id_notifikasi} style={{ flexWrap: 'wrap' }}>
              <div>
                <strong>{n.judul}</strong>{' '}
                <span className={`badge ${n.status_baca ? 'badge-info' : 'badge-success'}`}>
                  {n.status_baca ? 'Dibaca' : 'Baru'}
                </span>
                <div className="page-subtitle" style={{ fontSize: '0.85rem' }}>
                  {n.pesan}
                </div>
                <div className="page-subtitle" style={{ fontSize: '0.78rem' }}>
                  {new Date(n.created_at).toLocaleString('id-ID')}
                </div>
              </div>
              {!n.status_baca && (
                <button type="button" className="btn-secondary" onClick={() => tandaiDibaca(n.id_notifikasi)}>
                  Tandai Dibaca
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Kucing Terdaftar ({hewan.length})</h2>
          {hewan.length === 0 ? (
            <p className="page-subtitle">Belum ada data kucing. Tambahkan profil kucing sebelum booking.</p>
          ) : (
            hewan.slice(0, 4).map((h) => (
              <div className="list-row" key={h.id_hewan}>
                <span>
                  <strong>{h.nama_hewan}</strong> ({h.jenis_kelamin})
                </span>
                <span className="page-subtitle">{h.ras || 'Umum'}</span>
              </div>
            ))
          )}
          <div style={{ marginTop: '0.9rem' }}>
            <Link to="/pelanggan/hewan" className="btn-secondary">
              Kelola Data Kucing
            </Link>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Reservasi Terbaru ({reservasi.length})</h2>
          {reservasi.length === 0 ? (
            <p className="page-subtitle">Belum ada riwayat reservasi.</p>
          ) : (
            reservasi.slice(0, 4).map((r) => (
              <div className="list-row" key={r.id_reservasi}>
                <div>
                  <strong>{r.kode_booking}</strong>
                  <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                    {r.nama_hewan} - {r.status_pembayaran}
                  </div>
                </div>
                {r.status_pembayaran === 'Menunggu Pembayaran' || r.status_pembayaran === 'Ditolak' ? (
                  <Link to={`/pelanggan/reservasi/${r.id_reservasi}/bayar`} className="btn-primary">
                    Bayar
                  </Link>
                ) : (
                  <span className="badge badge-info">{r.nomor_antrean || r.status_pembayaran}</span>
                )}
              </div>
            ))
          )}
          <div style={{ marginTop: '0.9rem' }}>
            <Link to="/pelanggan/reservasi" className="btn-primary">
              Buat Booking Baru
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

// WF-06: Manajemen Data Kucing (/pelanggan/hewan)
export function PelangganHewanPage() {
  const { authHeaders } = useAuth();
  const [hewan, setHewan] = useState<HewanItem[]>([]);
  const [nama, setNama] = useState('');
  const [ras, setRas] = useState('');
  const [kelamin, setKelamin] = useState<'Jantan' | 'Betina'>('Jantan');
  const [berat, setBerat] = useState('');
  const [catatan, setCatatan] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadHewan = async () => {
    setError('');
    try {
      const res = await fetch('/api/hewan', { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal memuat data kucing.');
      setHewan((await res.json()).data || []);
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHewan();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/hewan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        nama_hewan: nama,
        ras,
        jenis_kelamin: kelamin,
        berat_badan: berat ? Number(berat) : null,
        catatan_khusus: catatan,
      }),
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setNama('');
      setRas('');
      setBerat('');
      setCatatan('');
      loadHewan();
    }
  };

  const handleDelete = async (id: number) => {
    const res = await fetch(`/api/hewan/${id}`, { method: 'DELETE', headers: authHeaders() });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) loadHewan();
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Data Kucing Peliharaan</h1>
        <p className="page-subtitle">Catat identitas fisik dan riwayat alergi agar drh. Marzha dapat memeriksa dengan aman.</p>
      </div>

      {loading && <div className="alert alert-info">Memuat data kucing...</div>}
      {error && <div className="alert alert-danger">{error}</div>}
      {msg && <div className="alert alert-info">{msg}</div>}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Tambah Profil Kucing</h2>
          <form onSubmit={handleCreate}>
            <div className="form-field">
              <label htmlFor="h-nama">Nama Kucing</label>
              <input id="h-nama" value={nama} onChange={(e) => setNama(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="h-ras">Ras</label>
              <input id="h-ras" value={ras} onChange={(e) => setRas(e.target.value)} placeholder="Persia, Domestik, dll." />
            </div>
            <div className="form-field">
              <label htmlFor="h-jk">Jenis Kelamin</label>
              <select id="h-jk" value={kelamin} onChange={(e) => setKelamin(e.target.value as 'Jantan' | 'Betina')}>
                <option value="Jantan">Jantan</option>
                <option value="Betina">Betina</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="h-bb">Berat Badan (kg)</label>
              <input id="h-bb" type="number" step="0.1" value={berat} onChange={(e) => setBerat(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="h-catatan">Catatan Khusus / Riwayat Alergi</label>
              <textarea id="h-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary">
              Simpan Data Kucing
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">Daftar Kucing ({hewan.length})</h2>
          {hewan.length === 0 ? (
            <p className="page-subtitle">Belum ada kucing terdaftar.</p>
          ) : (
            hewan.map((h) => (
              <div className="list-row" key={h.id_hewan}>
                <div>
                  <strong>{h.nama_hewan}</strong> ({h.jenis_kelamin})
                  <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                    {h.ras || 'Umum'} {h.berat_badan ? `| ${h.berat_badan} kg` : ''}
                  </div>
                  {h.catatan_khusus && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--color-danger)', fontWeight: 600 }}>
                      Catatan/Alergi: {h.catatan_khusus}
                    </div>
                  )}
                </div>
                <button type="button" className="btn-secondary" onClick={() => handleDelete(h.id_hewan)}>
                  Hapus
                </button>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

// WF-07: 3-Step Booking Wizard (/pelanggan/reservasi)
export function PelangganBookingPage() {
  const { authHeaders } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [hewan, setHewan] = useState<HewanItem[]>([]);
  const [layanan, setLayanan] = useState<LayananItem[]>([]);
  const [slots, setSlots] = useState<SlotItem[]>([]);

  const [idHewan, setIdHewan] = useState('');
  const [keluhan, setKeluhan] = useState('');
  const [idLayanan, setIdLayanan] = useState('');
  const [tanggal, setTanggal] = useState(() => tanggalLokalHariIni());
  const [idSlot, setIdSlot] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/hewan', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => setHewan(d.data || []));
    fetch('/api/katalog')
      .then((r) => r.json())
      .then((d) => setLayanan(d.layanan || []));
  }, []);

  useEffect(() => {
    setIdSlot('');
    fetch(`/api/jadwal-slot?tanggal=${tanggal}`)
      .then((r) => r.json())
      .then((d) => setSlots(d.slots || []));
  }, [tanggal]);

  const selectedHewan = hewan.find((h) => h.id_hewan === Number(idHewan));
  const selectedLayanan = layanan.find((l) => l.id_layanan === Number(idLayanan));
  const selectedSlot = slots.find((s) => s.id_slot === Number(idSlot));

  const submitBooking = async () => {
    setError('');
    const res = await fetch('/api/reservasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        id_hewan: Number(idHewan),
        id_layanan: Number(idLayanan),
        id_slot: Number(idSlot),
        tanggal_reservasi: tanggal,
        keluhan_awal: keluhan,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.message || 'Gagal membuat reservasi.');
      return;
    }
    navigate(`/pelanggan/reservasi/${data.data.id_reservasi}/bayar`);
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Booking Jadwal Layanan Online (Langkah {step} dari 3)</h1>
        <p className="page-subtitle">Reservasi mengunci kuota selama 30 menit dengan pembayaran lunas 100% di awal.</p>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <section className="card" style={{ maxWidth: 640 }}>
        {step === 1 && (
          <div>
            <h2 className="card-title">Langkah 1: Pilih Pasien Kucing &amp; Keluhan</h2>
            <div className="form-field">
              <label htmlFor="b-hewan">Kucing</label>
              <select id="b-hewan" value={idHewan} onChange={(e) => setIdHewan(e.target.value)}>
                <option value="">-- Pilih Kucing --</option>
                {hewan.map((h) => (
                  <option key={h.id_hewan} value={h.id_hewan}>
                    {h.nama_hewan} ({h.jenis_kelamin})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="b-keluhan">Keluhan / Catatan Awal</label>
              <textarea id="b-keluhan" rows={3} value={keluhan} onChange={(e) => setKeluhan(e.target.value)} />
            </div>
            <button type="button" className="btn-primary" disabled={!idHewan} onClick={() => setStep(2)}>
              Lanjut ke Pilih Jadwal
            </button>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="card-title">Langkah 2: Pilih Layanan, Tanggal &amp; Slot Kuota</h2>
            <div className="form-field">
              <label htmlFor="b-layanan">Paket Layanan</label>
              <select id="b-layanan" value={idLayanan} onChange={(e) => setIdLayanan(e.target.value)}>
                <option value="">-- Pilih Layanan --</option>
                {layanan.map((l) => (
                  <option key={l.id_layanan} value={l.id_layanan}>
                    {l.nama_layanan} - Rp {Number(l.tarif).toLocaleString('id-ID')}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="b-tgl">Tanggal Kunjungan</label>
              <input id="b-tgl" type="date" min={tanggalLokalHariIni()} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="b-slot">Slot Waktu Praktik</label>
              <select id="b-slot" value={idSlot} onChange={(e) => setIdSlot(e.target.value)}>
                <option value="">-- Pilih Slot --</option>
                {slots.map((s) => (
                  <option key={s.id_slot} value={s.id_slot} disabled={s.sisa_kuota <= 0}>
                    {s.hari} {s.jam_mulai.slice(0, 5)}-{s.jam_selesai.slice(0, 5)} (Sisa Kuota: {s.sisa_kuota})
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn-secondary" onClick={() => setStep(1)}>
                Kembali
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!idLayanan || !idSlot}
                onClick={() => setStep(3)}
              >
                Lanjut ke Ringkasan
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="card-title">Langkah 3: Konfirmasi Ringkasan Lunas 100%</h2>
            <div className="list-row">
              <span>Pasien Kucing</span>
              <strong>{selectedHewan?.nama_hewan}</strong>
            </div>
            <div className="list-row">
              <span>Layanan</span>
              <strong>{selectedLayanan?.nama_layanan}</strong>
            </div>
            <div className="list-row">
              <span>Jadwal</span>
              <strong>
                {tanggal} ({selectedSlot?.jam_mulai.slice(0, 5)} - {selectedSlot?.jam_selesai.slice(0, 5)})
              </strong>
            </div>
            <div className="list-row">
              <span>Total Wajib Transfer Lunas (100%)</span>
              <strong className="price-text">
                Rp {Number(selectedLayanan?.tarif || 0).toLocaleString('id-ID')}
              </strong>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-secondary" onClick={() => setStep(2)}>
                Kembali
              </button>
              <button type="button" className="btn-primary" onClick={submitBooking}>
                Konfirmasi &amp; Lanjut Bayar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

// WF-08: Pembayaran & Unggah Bukti Bayar (/pelanggan/reservasi/:id/bayar)
export function PelangganBayarPage() {
  const { id } = useParams();
  const { authHeaders } = useAuth();
  const navigate = useNavigate();
  const [reservasi, setReservasi] = useState<ReservasiItem | null>(null);
  const [bank, setBank] = useState('BCA / QRIS');
  const [nominal, setNominal] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/reservasi', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => {
        const found = (d.data || []).find((r: ReservasiItem) => r.id_reservasi === Number(id));
        if (found) {
          setReservasi(found);
          setNominal(String(found.total_biaya));
        }
      });
  }, [id]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setMsg('Pilih file gambar struk transfer terlebih dahulu.');
      return;
    }
    const formData = new FormData();
    formData.append('bukti_transfer', file);
    formData.append('bank_pengirim', bank);
    formData.append('nominal_transfer', nominal);

    const res = await fetch(`/api/reservasi/${id}/bukti`, {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });
    const data = await res.json();
    setMsg(data.message || '');
    if (res.ok) {
      setTimeout(() => navigate('/pelanggan/dashboard'), 1200);
    }
  };

  return (
    <section className="card" style={{ maxWidth: 560 }}>
      <h1 className="card-title">Pembayaran Lunas 100% &amp; Unggah Bukti Transfer</h1>
      {msg && <div className="alert alert-info">{msg}</div>}

      {reservasi && (
        <div className="alert alert-info">
          Kode Booking: <strong>{reservasi.kode_booking}</strong> | Total Transfer:{' '}
          <strong>Rp {Number(reservasi.total_biaya).toLocaleString('id-ID')}</strong> (Batas waktu hold slot: 30 menit).
        </div>
      )}

      <form onSubmit={handleUpload}>
        <div className="form-field">
          <label htmlFor="bayar-bank">Bank / Metode Pengirim</label>
          <input id="bayar-bank" value={bank} onChange={(e) => setBank(e.target.value)} required />
        </div>
        <div className="form-field">
          <label htmlFor="bayar-nom">Nominal Transfer (Rp)</label>
          <input id="bayar-nom" type="number" value={nominal} onChange={(e) => setNominal(e.target.value)} required />
        </div>
        <div className="form-field">
          <label htmlFor="bayar-file">Foto Bukti Transfer / Struk QRIS</label>
          <input id="bayar-file" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} required />
        </div>
        <button type="submit" className="btn-primary">
          Kirim Bukti Pembayaran
        </button>
      </form>
    </section>
  );
}

// WF-09: Riwayat Transaksi & Rekam Medis Kucing (/pelanggan/riwayat)
export function PelangganRiwayatPage() {
  const { authHeaders } = useAuth();
  const [transaksi, setTransaksi] = useState<Array<{ id_transaksi: number; kode_transaksi: string; tanggal_transaksi: string; total_tagihan: number; metode_pembayaran: string }>>([]);
  const [rekamMedis, setRekamMedis] = useState<Array<{ id_pelayanan: number; nama_hewan: string; tanggal_pelayanan: string; diagnosa: string; tindakan_medis: string; resep_obat: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/riwayat', { headers: authHeaders() })
      .then((r) => {
        if (!r.ok) throw new Error('Gagal memuat riwayat.');
        return r.json();
      })
      .then((d) => {
        setTransaksi(d.transaksi || []);
        setRekamMedis(d.rekamMedis || []);
      })
      .catch((err) => setError(String((err as Error).message)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Riwayat Medis &amp; Kuitansi Transaksi</h1>
        <p className="page-subtitle">Catatan pemeriksaan drh. Marzha dan bukti pembayaran kasir.</p>
      </div>
      {loading && <div className="alert alert-info">Memuat riwayat medis dan transaksi...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Riwayat Rekam Medis ({rekamMedis.length})</h2>
          {rekamMedis.length === 0 ? (
            <p className="page-subtitle">Belum ada riwayat pemeriksaan medis.</p>
          ) : (
            rekamMedis.map((m) => (
              <div className="list-row" key={m.id_pelayanan} style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                <strong>
                  {m.nama_hewan} — {new Date(m.tanggal_pelayanan).toLocaleDateString('id-ID')}
                </strong>
                <div>Diagnosa: {m.diagnosa}</div>
                <div className="page-subtitle" style={{ fontSize: '0.85rem' }}>
                  Tindakan: {m.tindakan_medis} {m.resep_obat ? `| Resep: ${m.resep_obat}` : ''}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card">
          <h2 className="card-title">Riwayat Transaksi Kasir ({transaksi.length})</h2>
          {transaksi.length === 0 ? (
            <p className="page-subtitle">Belum ada riwayat transaksi kasir.</p>
          ) : (
            transaksi.map((t) => (
              <div className="list-row" key={t.id_transaksi}>
                <div>
                  <strong>{t.kode_transaksi}</strong>
                  <div className="page-subtitle" style={{ fontSize: '0.82rem' }}>
                    {new Date(t.tanggal_transaksi).toLocaleDateString('id-ID')} ({t.metode_pembayaran})
                  </div>
                </div>
                <span className="price-text">Rp {Number(t.total_tagihan).toLocaleString('id-ID')}</span>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

