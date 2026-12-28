import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { getSocket } from '../lib/socket';
import { findMatchingBank, findMatchingEwallet } from '../lib/paymentMatching';
import {
  CheckCircle2,
  CreditCard,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import ImageDropzone from '../components/ImageDropzone';
import { Modal } from '../components/Modal';
import { useToast } from '../components/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { PaymentSettings, ProdukItem } from '../types';

export interface PesananProdukItem {
  id_detail_pesanan: number;
  id_produk: number;
  nama_produk: string;
  satuan: string;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
  foto_produk?: string | null;
}

export interface PesananProdukRecord {
  id_pesanan: number;
  kode_pesanan: string;
  id_user: number;
  metode_pembayaran: 'Bayar di Klinik' | 'Transfer' | 'QRIS';
  status_pesanan:
    | 'Menunggu Pembayaran'
    | 'Menunggu Verifikasi'
    | 'Diproses'
    | 'Siap Diambil'
    | 'Selesai'
    | 'Ditolak'
    | 'Dibatalkan';
  total_tagihan: number;
  catatan_pelanggan: string | null;
  bukti_transfer: string | null;
  bank_pengirim: string | null;
  nominal_transfer: number | null;
  pesan_penolakan: string | null;
  created_at: string;
  updated_at: string;
  nama_pelanggan?: string;
  no_telepon?: string;
  items: PesananProdukItem[];
}

function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export function getPesananBadgeClass(status: string): string {
  switch (status) {
    case 'Siap Diambil':
      return 'cdash-badge--success';
    case 'Selesai':
      return 'cdash-badge--done';
    case 'Diproses':
    case 'Menunggu Verifikasi':
      return 'cdash-badge--info';
    case 'Menunggu Pembayaran':
      return 'cdash-badge--warning';
    case 'Ditolak':
      return 'cdash-badge--danger';
    default:
      return 'cdash-badge--muted';
  }
}

export function PelangganKatalogPage() {
  const { authHeaders } = useAuth();
  const notify = useToast();

  const [tab, setTab] = useState<'katalog' | 'pesanan'>('katalog');
  const [produkList, setProdukList] = useState<ProdukItem[]>([]);
  const [pesananList, setPesananList] = useState<PesananProdukRecord[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('Semua');

  // Cart state: id_produk -> qty
  const [cart, setCart] = useState<Record<number, number>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [metodeBayar, setMetodeBayar] = useState<'Bayar di Klinik' | 'Transfer' | 'QRIS'>('Bayar di Klinik');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Upload bukti modal state
  const [buktiTarget, setBuktiTarget] = useState<PesananProdukRecord | null>(null);
  const [bankPengirim, setBankPengirim] = useState('');
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cancel confirmation
  const [cancelTarget, setCancelTarget] = useState<PesananProdukRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = async () => {
    try {
      const [kRes, pRes, payRes] = await Promise.all([
        fetch('/api/katalog').then((r) => r.json()),
        fetch('/api/pesanan-produk', { headers: authHeaders() }).then((r) => r.json()),
        fetch('/api/payment-settings').then((r) => r.json()).catch(() => null),
      ]);
      setProdukList(Array.isArray(kRes?.produk) ? kRes.produk : []);
      setPesananList(Array.isArray(pRes?.data) ? pRes.data : []);
      if (payRes?.data) setPaymentSettings(payRes.data);
    } catch {
      notify('error', 'Gagal memuat katalog produk atau daftar pesanan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    const socket = getSocket();
    const handleReload = () => void loadData();
    socket.on('katalog:updated', handleReload);
    socket.on('pesanan:updated', handleReload);
    return () => {
      socket.off('katalog:updated', handleReload);
      socket.off('pesanan:updated', handleReload);
    };
  }, []);

  const kategoriOptions = useMemo(() => {
    const names = new Set<string>();
    for (const p of produkList) if (p.nama_kategori) names.add(p.nama_kategori);
    return ['Semua', ...Array.from(names)];
  }, [produkList]);

  const filteredProduk = useMemo(() => {
    const q = search.trim().toLowerCase();
    return produkList.filter((p) => {
      if (kategoriFilter !== 'Semua' && p.nama_kategori !== kategoriFilter) return false;
      if (!q) return true;
      return (
        p.nama_produk.toLowerCase().includes(q) ||
        (p.deskripsi || '').toLowerCase().includes(q) ||
        (p.nama_kategori || '').toLowerCase().includes(q)
      );
    });
  }, [produkList, search, kategoriFilter]);

  const cartEntries = useMemo(() => {
    return Object.entries(cart)
      .map(([idStr, qty]) => {
        const produk = produkList.find((p) => p.id_produk === Number(idStr));
        if (!produk || qty <= 0) return null;
        return { produk, qty, subtotal: Number(produk.harga_jual) * qty };
      })
      .filter((x): x is { produk: ProdukItem; qty: number; subtotal: number } => Boolean(x));
  }, [cart, produkList]);

  const totalQty = cartEntries.reduce((s, e) => s + e.qty, 0);
  const totalHarga = cartEntries.reduce((s, e) => s + e.subtotal, 0);

  const updateCartQty = (produk: ProdukItem, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => {
        const copy = { ...prev };
        delete copy[produk.id_produk];
        return copy;
      });
      return;
    }
    if (nextQty > produk.stok) {
      notify('error', `Stok "${produk.nama_produk}" hanya tersisa ${produk.stok} ${produk.satuan}.`);
      return;
    }
    setCart((prev) => ({ ...prev, [produk.id_produk]: nextQty }));
  };

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (cartEntries.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/pesanan-produk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          items: cartEntries.map((entry) => ({
            id_produk: entry.produk.id_produk,
            jumlah: entry.qty,
          })),
          metode_pembayaran: metodeBayar,
          catatan_pelanggan: catatan.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal membuat pesanan.');

      notify('success', data.message || 'Pesanan berhasil dibuat!');
      setCart({});
      setCatatan('');
      setCheckoutOpen(false);
      setTab('pesanan');
      await loadData();

      if (metodeBayar !== 'Bayar di Klinik' && data.data) {
        setBuktiTarget(data.data as PesananProdukRecord);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadBukti = async (e: FormEvent) => {
    e.preventDefault();
    if (!buktiTarget || !buktiFile || uploading) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('bukti_transfer', buktiFile);
      if (bankPengirim.trim()) formData.append('bank_pengirim', bankPengirim.trim());
      formData.append('nominal_transfer', String(buktiTarget.total_tagihan));

      const res = await fetch(`/api/pesanan-produk/${buktiTarget.id_pesanan}/bukti`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal mengunggah bukti bayar.');
      notify('success', data.message || 'Bukti pembayaran berhasil dikirim.');
      setBuktiTarget(null);
      setBuktiFile(null);
      setBankPengirim('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengunggah bukti bayar.');
    } finally {
      setUploading(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/pesanan-produk/${cancelTarget.id_pesanan}/batal`, {
        method: 'PATCH',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal membatalkan pesanan.');
      notify('success', data.message || 'Pesanan dibatalkan.');
      setCancelTarget(null);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membatalkan pesanan.');
    } finally {
      setCancelling(false);
    }
  };

  const activeOrdersCount = pesananList.filter(
    (p) => p.status_pesanan !== 'Selesai' && p.status_pesanan !== 'Dibatalkan'
  ).length;

  return (
    <div className="cshop">
      <section className="cpets-hero">
        <div className="cpets-hero__copy">
          <div className="cdash-hero__meta">
            <span className="cdash-hero__pill">
              <Store size={13} aria-hidden="true" />
              Ambil di Klinik
            </span>
          </div>
          <h1 className="cdash-hero__title">Katalog &amp; Pesanan Produk</h1>
          <p className="cdash-hero__subtitle">
            Pesan makanan, vitamin, dan kebutuhan kucing secara online lalu ambil langsung di klinik.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary cdash-hero__cta"
          onClick={() => setCheckoutOpen(true)}
          disabled={totalQty === 0}
        >
          <ShoppingCart size={18} aria-hidden="true" />
          <span>Keranjang ({totalQty})</span>
        </button>
      </section>

      <div className="cshop-tabs" role="tablist" aria-label="Menu katalog produk">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'katalog'}
          className={`cdash-tab ${tab === 'katalog' ? 'is-active' : ''}`}
          onClick={() => setTab('katalog')}
        >
          <ShoppingBag size={14} aria-hidden="true" />
          <span>Katalog Produk ({produkList.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pesanan'}
          className={`cdash-tab ${tab === 'pesanan' ? 'is-active' : ''}`}
          onClick={() => setTab('pesanan')}
        >
          <Package size={14} aria-hidden="true" />
          <span>
            Pesanan Saya ({activeOrdersCount > 0 ? `${activeOrdersCount} aktif` : pesananList.length})
          </span>
        </button>
      </div>

      {loading && <div className="alert alert-info">Memuat katalog produk...</div>}

      {tab === 'katalog' && !loading && (
        <>
          <div className="cshop-toolbar">
            <div className="cshop-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                placeholder="Cari makanan, vitamin, atau produk..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Cari produk"
              />
            </div>
            <div className="cshop-cats" role="group" aria-label="Filter kategori produk">
              {kategoriOptions.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cshop-cat-chip ${kategoriFilter === cat ? 'is-active' : ''}`}
                  onClick={() => setKategoriFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredProduk.length === 0 ? (
            <div className="cdash-empty">
              <Package size={28} aria-hidden="true" />
              <p>Produk tidak ditemukan untuk pencarian ini.</p>
            </div>
          ) : (
            <div className="cshop-grid">
              {filteredProduk.map((p) => {
                const qty = cart[p.id_produk] || 0;
                const stokHabis = Number(p.stok) <= 0;
                const stokMenipis = !stokHabis && Number(p.stok) <= 5;
                return (
                  <article className={`cshop-card ${stokHabis ? 'is-out' : ''}`} key={p.id_produk}>
                    <div className="cshop-card__media">
                      {p.foto_produk ? (
                        <img
                          src={`/api/katalog/produk/${p.id_produk}/foto`}
                          alt={p.nama_produk}
                          loading="lazy"
                        />
                      ) : (
                        <span className="cshop-card__placeholder" aria-hidden="true">
                          <Package size={28} />
                        </span>
                      )}
                      <span
                        className={`cshop-stock-pill ${
                          stokHabis ? 'is-out' : stokMenipis ? 'is-low' : ''
                        }`}
                      >
                        {stokHabis ? 'Habis' : `Stok ${p.stok}`}
                      </span>
                    </div>

                    <div className="cshop-card__body">
                      <span className="cshop-card__cat">{p.nama_kategori || 'Produk'}</span>
                      <h3 className="cshop-card__title">{p.nama_produk}</h3>
                      {p.deskripsi && <p className="cshop-card__desc">{p.deskripsi}</p>}
                    </div>

                    <div className="cshop-card__footer">
                      <div className="cshop-card__price-wrap">
                        <strong>{formatRupiah(p.harga_jual)}</strong>
                        <span>/ {p.satuan}</span>
                      </div>

                      {stokHabis ? (
                        <button type="button" className="btn-secondary cshop-card__btn" disabled>
                          Stok Habis
                        </button>
                      ) : qty > 0 ? (
                        <div className="cshop-stepper" aria-label={`Jumlah ${p.nama_produk}`}>
                          <button
                            type="button"
                            onClick={() => updateCartQty(p, qty - 1)}
                            aria-label={`Kurangi ${p.nama_produk}`}
                          >
                            <Minus size={14} />
                          </button>
                          <span>{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(p, qty + 1)}
                            aria-label={`Tambah ${p.nama_produk}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary cshop-card__btn"
                          onClick={() => updateCartQty(p, 1)}
                        >
                          <Plus size={15} aria-hidden="true" />
                          <span>Pesan</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {totalQty > 0 && (
            <div className="cshop-floating-cart">
              <div className="cshop-floating-cart__info">
                <strong>{totalQty} item di keranjang</strong>
                <span>{formatRupiah(totalHarga)}</span>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setCheckoutOpen(true)}
              >
                <ShoppingCart size={16} aria-hidden="true" />
                Checkout
              </button>
            </div>
          )}
        </>
      )}

      {tab === 'pesanan' && !loading && (
        <section className="card cdash-panel">
          <div className="cdash-panel__head">
            <div>
              <h2 className="cdash-panel__title">Pesanan Produk Saya</h2>
              <p className="cdash-panel__subtitle">
                Tunjukkan kode pesanan saat mengambil barang di kasir klinik.
              </p>
            </div>
          </div>

          {pesananList.length === 0 ? (
            <div className="cdash-empty">
              <ShoppingBag size={28} aria-hidden="true" />
              <p>Belum ada pesanan produk. Yuk pilih kebutuhan si meong di katalog.</p>
              <button type="button" className="btn-primary" onClick={() => setTab('katalog')}>
                Lihat Katalog
              </button>
            </div>
          ) : (
            <div className="cshop-orders">
              {pesananList.map((order) => {
                const canUpload =
                  order.status_pesanan === 'Menunggu Pembayaran' ||
                  order.status_pesanan === 'Ditolak';
                const canCancel =
                  canUpload ||
                  (order.metode_pembayaran === 'Bayar di Klinik' &&
                    order.status_pesanan === 'Diproses');

                return (
                  <article className="cshop-order-card" key={order.id_pesanan}>
                    <div className="cshop-order-card__head">
                      <div>
                        <strong className="cshop-order-card__code">{order.kode_pesanan}</strong>
                        <span className="cshop-order-card__date">
                          {new Date(order.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          · {order.metode_pembayaran}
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
                      <p className="cshop-order-note">Catatan: {order.catatan_pelanggan}</p>
                    )}

                    {order.status_pesanan === 'Ditolak' && order.pesan_penolakan && (
                      <div className="alert alert-danger" style={{ marginBottom: 0, fontSize: '0.82rem' }}>
                        Alasan penolakan: {order.pesan_penolakan}
                      </div>
                    )}

                    {order.status_pesanan === 'Siap Diambil' && (
                      <div className="alert alert-success" style={{ marginBottom: 0, fontSize: '0.82rem' }}>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        Pesananmu sudah siap diambil di klinik. Sebutkan kode <strong>{order.kode_pesanan}</strong> di kasir.
                      </div>
                    )}

                    <div className="cshop-order-card__foot">
                      <div>
                        <span className="cshop-order-card__total-label">Total</span>
                        <strong className="cshop-order-card__total-val">
                          {formatRupiah(order.total_tagihan)}
                        </strong>
                      </div>
                      <div className="cshop-order-card__actions">
                        {canUpload && (
                          <button
                            type="button"
                            className="btn-primary cshop-card__btn"
                            onClick={() => setBuktiTarget(order)}
                          >
                            <UploadCloud size={15} aria-hidden="true" />
                            <span>{order.status_pesanan === 'Ditolak' ? 'Unggah Ulang' : 'Bayar / Unggah Bukti'}</span>
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            className="cpets-delete-btn"
                            style={{ marginLeft: 0 }}
                            onClick={() => setCancelTarget(order)}
                          >
                            <XCircle size={15} aria-hidden="true" />
                            <span>Batalkan</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Checkout Modal */}
      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Ringkasan Keranjang"
        description="Pesanan diambil langsung di klinik Kitten Pet Care (tanpa ongkir)."
        size="md"
        closeDisabled={submitting}
        footer={
          <div className="modal-actions">
            <button
              type="button"
              className="modal-button modal-button--secondary"
              onClick={() => setCheckoutOpen(false)}
              disabled={submitting}
            >
              Tutup
            </button>
            <button
              type="submit"
              form="cshop-checkout-form"
              className="modal-button modal-button--primary"
              disabled={cartEntries.length === 0 || submitting}
            >
              {submitting ? 'Memproses...' : `Buat Pesanan · ${formatRupiah(totalHarga)}`}
            </button>
          </div>
        }
      >
        <form id="cshop-checkout-form" onSubmit={handleCheckout} className="cshop-checkout">
          {cartEntries.length === 0 ? (
            <p className="page-subtitle">Keranjang masih kosong.</p>
          ) : (
            <>
              <div className="cshop-checkout-list">
                {cartEntries.map(({ produk, qty, subtotal }) => (
                  <div className="cshop-checkout-row" key={produk.id_produk}>
                    <div className="cshop-checkout-row__info">
                      <strong>{produk.nama_produk}</strong>
                      <span>{formatRupiah(produk.harga_jual)} / {produk.satuan}</span>
                    </div>
                    <div className="cshop-stepper">
                      <button type="button" onClick={() => updateCartQty(produk, qty - 1)}>
                        <Minus size={13} />
                      </button>
                      <span>{qty}</span>
                      <button type="button" onClick={() => updateCartQty(produk, qty + 1)}>
                        <Plus size={13} />
                      </button>
                    </div>
                    <strong className="cshop-checkout-row__sub">{formatRupiah(subtotal)}</strong>
                    <button
                      type="button"
                      className="cshop-remove-btn"
                      onClick={() => updateCartQty(produk, 0)}
                      aria-label={`Hapus ${produk.nama_produk}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="form-field">
                <label>Metode Pembayaran</label>
                <div className="cshop-pay-methods">
                  {([
                    { value: 'Bayar di Klinik', label: 'Bayar di Klinik', icon: Store },
                    { value: 'Transfer', label: 'Transfer Bank', icon: CreditCard },
                    { value: 'QRIS', label: 'QRIS', icon: QrCode },
                  ] as const).map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      className={`cshop-pay-btn ${metodeBayar === value ? 'is-active' : ''}`}
                      onClick={() => setMetodeBayar(value)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="cshop-catatan">Catatan Pengambilan (opsional)</label>
                <textarea
                  id="cshop-catatan"
                  rows={2}
                  maxLength={500}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Diambil besok sore jam 16.00"
                />
              </div>

              <div className="cshop-checkout-total">
                <span>Total Pembayaran</span>
                <strong>{formatRupiah(totalHarga)}</strong>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Upload Bukti Pembayaran Modal */}
      <Modal
        open={Boolean(buktiTarget)}
        onClose={() => {
          setBuktiTarget(null);
          setBuktiFile(null);
        }}
        title={buktiTarget ? `Pembayaran ${buktiTarget.kode_pesanan}` : 'Unggah Bukti'}
        description={
          buktiTarget
            ? `Transfer tepat sebesar ${formatRupiah(buktiTarget.total_tagihan)} lalu unggah bukti bayar.`
            : undefined
        }
        size="md"
        closeDisabled={uploading}
        footer={
          <div className="modal-actions">
            <button
              type="button"
              className="modal-button modal-button--secondary"
              onClick={() => {
                setBuktiTarget(null);
                setBuktiFile(null);
              }}
              disabled={uploading}
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              form="cshop-bukti-form"
              className="modal-button modal-button--primary"
              disabled={!buktiFile || uploading}
            >
              {uploading ? 'Mengunggah...' : 'Kirim Bukti Bayar'}
            </button>
          </div>
        }
      >
        {buktiTarget && (
          <form id="cshop-bukti-form" onSubmit={handleUploadBukti} className="cshop-checkout">
            {paymentSettings && (() => {
              const bankMatch = findMatchingBank(paymentSettings, bankPengirim);
              const walletMatch = findMatchingEwallet(paymentSettings, bankPengirim);
              const useWallet = walletMatch.matched && !bankMatch.matched;
              return (
                <div className="cshop-bank-box">
                  <div>
                    <span>
                      {useWallet
                        ? `E-Wallet (${walletMatch.matched ? 'sesuai pilihan' : 'utama'})`
                        : `Bank Transfer (${bankMatch.matched ? 'sesuai pilihan' : 'utama'})`}
                    </span>
                    <strong>
                      {useWallet
                        ? `${walletMatch.account.nama_ewallet} · ${walletMatch.account.nomor_ewallet}`
                        : `${bankMatch.account.nama_bank} · ${bankMatch.account.nomor_rekening}`}
                    </strong>
                    <small>
                      a.n. {useWallet ? walletMatch.account.atas_nama_ewallet : bankMatch.account.atas_nama}
                    </small>
                  </div>
                  {paymentSettings.qris_image_url && buktiTarget.metode_pembayaran === 'QRIS' && (
                    <img
                      src={paymentSettings.qris_image_url}
                      alt="QRIS Kitten Pet Care"
                      className="cshop-qris-img"
                    />
                  )}
                </div>
              );
            })()}

            <div className="form-field">
              <label htmlFor="cshop-bank">Bank / E-Wallet Pengirim (opsional)</label>
              <input
                id="cshop-bank"
                value={bankPengirim}
                onChange={(e) => setBankPengirim(e.target.value)}
                placeholder="Contoh: BCA / DANA / GoPay"
              />
            </div>

            <div className="form-field">
              <label htmlFor="cshop-bukti-file">Foto Bukti Pembayaran</label>
              <ImageDropzone
                id="cshop-bukti-file"
                inputRef={fileInputRef}
                file={buktiFile}
                onFileSelect={setBuktiFile}
                onError={(msg) => {
                  if (msg) notify('error', msg);
                }}
                title="Pilih atau seret foto bukti pembayaran"
                hint="JPG, PNG, atau WEBP · maks. 5 MB"
                previewAlt="Pratinjau bukti pembayaran pesanan"
                removeLabel="Hapus bukti pilihan"
                compact
                required
              />
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Batalkan pesanan ${cancelTarget?.kode_pesanan || ''}?`}
        message="Stok produk pada pesanan ini akan otomatis dikembalikan ke katalog."
        confirmLabel="Ya, Batalkan"
        tone="danger"
        loading={cancelling}
        onConfirm={handleCancelOrder}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}

