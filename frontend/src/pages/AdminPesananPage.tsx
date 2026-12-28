import { useEffect, useState } from 'react';
import { getSocket } from '../lib/socket';
import { Check, Package, RefreshCw, ShoppingBag, X } from 'lucide-react';
import { ImageLightbox } from '../components/ImageLightbox';
import { Modal } from '../components/Modal';
import { ProtectedImage } from '../components/ProtectedImage';
import { useToast } from '../components/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { getPesananBadgeClass, PesananProdukRecord } from './PelangganKatalogPage';

function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

const FILTER_OPTIONS = [
  'Semua',
  'Menunggu Verifikasi',
  'Diproses',
  'Siap Diambil',
  'Menunggu Pembayaran',
  'Selesai',
  'Dibatalkan',
] as const;

export function AdminPesananPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();

  const [orders, setOrders] = useState<PesananProdukRecord[]>([]);
  const [filter, setFilter] = useState<string>('Semua');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PesananProdukRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

  const loadOrders = async (activeFilter = filter) => {
    try {
      const qs = activeFilter && activeFilter !== 'Semua' ? `?status=${encodeURIComponent(activeFilter)}` : '';
      const res = await fetch(`/api/admin/pesanan-produk${qs}`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal memuat pesanan.');
      setOrders(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat pesanan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders(filter);
  }, [filter]);

  useEffect(() => {
    const socket = getSocket();
    const handlePesananUpdated = () => void loadOrders(filter);
    socket.on('pesanan:updated', handlePesananUpdated);
    return () => {
      socket.off('pesanan:updated', handlePesananUpdated);
    };
  }, [filter]);

  const updateStatus = async (order: PesananProdukRecord, statusBaru: string, reason?: string) => {
    setBusyId(order.id_pesanan);
    try {
      const res = await fetch(`/api/admin/pesanan-produk/${order.id_pesanan}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          status_pesanan: statusBaru,
          pesan_penolakan: reason || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal memperbarui status pesanan.');
      notify('success', data.message || `Status pesanan diubah ke ${statusBaru}.`);
      setRejectTarget(null);
      setRejectReason('');
      await loadOrders(filter);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="cshop">
      <section className="cpets-hero">
        <div className="cpets-hero__copy">
          <div className="cdash-hero__meta">
            <span className="cdash-hero__pill">
              <ShoppingBag size={13} aria-hidden="true" />
              Ambil di Klinik
            </span>
          </div>
          <h1 className="cdash-hero__title">Pesanan Produk Pelanggan</h1>
          <p className="cdash-hero__subtitle">
            Verifikasi bukti transfer, siapkan barang, dan tandai selesai saat pelanggan mengambil di kasir.
          </p>
        </div>
        <button type="button" className="btn-secondary cdash-hero__cta" onClick={() => void loadOrders(filter)}>
          <RefreshCw size={16} aria-hidden="true" />
          <span>Muat Ulang</span>
        </button>
      </section>

      <div className="cshop-cats" role="tablist" aria-label="Filter status pesanan">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt}
            type="button"
            role="tab"
            aria-selected={filter === opt}
            className={`cshop-cat-chip ${filter === opt ? 'is-active' : ''}`}
            onClick={() => setFilter(opt)}
          >
            {opt}
          </button>
        ))}
      </div>

      {loading && <div className="alert alert-info">Memuat pesanan produk...</div>}

      {!loading && orders.length === 0 ? (
        <div className="cdash-empty">
          <Package size={28} aria-hidden="true" />
          <p>Belum ada pesanan produk pada filter ini.</p>
        </div>
      ) : (
        <div className="cshop-orders">
          {orders.map((order) => {
            const busy = busyId === order.id_pesanan;
            const locked = order.status_pesanan === 'Selesai' || order.status_pesanan === 'Dibatalkan';
            return (
              <article className="cshop-order-card" key={order.id_pesanan}>
                <div className="cshop-order-card__head">
                  <div>
                    <strong className="cshop-order-card__code">{order.kode_pesanan}</strong>
                    <span className="cshop-order-card__date">
                      {order.nama_pelanggan || 'Pelanggan'}
                      {order.no_telepon ? ` (${order.no_telepon})` : ''} · {order.metode_pembayaran}
                    </span>
                  </div>
                  <span className={`cdash-badge ${getPesananBadgeClass(order.status_pesanan)}`}>
                    {order.status_pesanan}
                  </span>
                </div>

                <div className="cshop-order-items">
                  {order.items.map((item) => (
                    <div className="cshop-order-item" key={item.id_detail_pesanan}>
                      <span>
                        {item.jumlah}× {item.nama_produk}
                      </span>
                      <strong>{formatRupiah(item.subtotal)}</strong>
                    </div>
                  ))}
                </div>

                {order.catatan_pelanggan && (
                  <p className="cshop-order-note">Catatan pelanggan: {order.catatan_pelanggan}</p>
                )}

                {order.bukti_transfer && (
                  <div className="cshop-admin-proof">
                    <button
                      type="button"
                      className="lightbox-thumbnail-button"
                      onClick={() =>
                        setLightbox({
                          src: `/api/pesanan-produk/${order.id_pesanan}/bukti`,
                          alt: `Bukti bayar ${order.kode_pesanan}`,
                        })
                      }
                    >
                      <ProtectedImage
                        src={`/api/pesanan-produk/${order.id_pesanan}/bukti`}
                        alt={`Bukti bayar ${order.kode_pesanan}`}
                        className="cshop-admin-proof__img"
                        width="72"
                        height="72"
                      />
                    </button>
                    <div>
                      <strong>Bukti Pembayaran Terlampir</strong>
                      <small>
                        {order.bank_pengirim ? `${order.bank_pengirim} · ` : ''}
                        {formatRupiah(order.nominal_transfer ?? order.total_tagihan)} (klik foto untuk perbesar)
                      </small>
                    </div>
                  </div>
                )}

                <div className="cshop-order-card__foot">
                  <div>
                    <span className="cshop-order-card__total-label">Total</span>
                    <strong className="cshop-order-card__total-val">
                      {formatRupiah(order.total_tagihan)}
                    </strong>
                  </div>

                  {!locked && (
                    <div className="cshop-order-card__actions">
                      {order.status_pesanan === 'Menunggu Verifikasi' && (
                        <>
                          <button
                            type="button"
                            className="btn-primary cshop-card__btn"
                            disabled={busy}
                            onClick={() => void updateStatus(order, 'Diproses')}
                          >
                            <Check size={15} aria-hidden="true" />
                            <span>Terima</span>
                          </button>
                          <button
                            type="button"
                            className="cpets-delete-btn"
                            style={{ marginLeft: 0 }}
                            disabled={busy}
                            onClick={() => {
                              setRejectTarget(order);
                              setRejectReason('');
                            }}
                          >
                            <X size={15} aria-hidden="true" />
                            <span>Tolak Bukti</span>
                          </button>
                        </>
                      )}
                      {order.status_pesanan === 'Diproses' && (
                        <button
                          type="button"
                          className="btn-primary cshop-card__btn"
                          disabled={busy}
                          onClick={() => void updateStatus(order, 'Siap Diambil')}
                        >
                          <Package size={15} aria-hidden="true" />
                          <span>Tandai Siap Diambil</span>
                        </button>
                      )}
                      {order.status_pesanan === 'Siap Diambil' && (
                        <button
                          type="button"
                          className="btn-primary cshop-card__btn"
                          disabled={busy}
                          onClick={() => void updateStatus(order, 'Selesai')}
                        >
                          <Check size={15} aria-hidden="true" />
                          <span>Selesai Diambil</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-secondary cshop-card__btn"
                        disabled={busy}
                        onClick={() => void updateStatus(order, 'Dibatalkan')}
                      >
                        Batalkan
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Tolak Bukti ${rejectTarget?.kode_pesanan || ''}`}
        size="sm"
        footer={
          <div className="modal-actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={() => setRejectTarget(null)}>
              Batal
            </button>
            <button
              type="button"
              className="modal-button modal-button--primary"
              disabled={!rejectTarget || busyId === rejectTarget.id_pesanan}
              onClick={() => rejectTarget && void updateStatus(rejectTarget, 'Ditolak', rejectReason.trim())}
            >
              Kirim Penolakan
            </button>
          </div>
        }
      >
        <div className="form-field">
          <label htmlFor="reject-order-reason">Alasan Penolakan</label>
          <textarea
            id="reject-order-reason"
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Contoh: Nominal transfer kurang atau foto buram."
          />
        </div>
      </Modal>

      <ImageLightbox
        open={Boolean(lightbox)}
        src={lightbox?.src || null}
        alt={lightbox?.alt || 'Bukti bayar'}
        caption={lightbox?.alt}
        protectedImage
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}

