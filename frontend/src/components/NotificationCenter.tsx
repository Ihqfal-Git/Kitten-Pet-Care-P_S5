import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  CreditCard,
  PawPrint,
  RefreshCw,
  Scissors,
  TicketCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';

interface NotificationItem {
  id_notifikasi: number;
  judul: string;
  pesan: string;
  tipe: string;
  status_baca: number | boolean;
  created_at: string;
}

interface NotificationResponse {
  data?: NotificationItem[];
  unread_count?: number;
  message?: string;
}

function isRead(notification: NotificationItem): boolean {
  return notification.status_baca === true || notification.status_baca === 1;
}

function getNotificationPath(
  notification: NotificationItem,
  role: 'pelanggan' | 'admin_kasir' | undefined
): string | null {
  const content = `${notification.tipe} ${notification.judul} ${notification.pesan}`.toLowerCase();
  if (role === 'admin_kasir') {
    if (content.includes('antrean') || content.includes('tiket')) return '/admin/antrean';
    if (content.includes('pembayaran') || content.includes('reservasi') || content.includes('booking')) {
      return '/admin/verifikasi-bayar';
    }
  }
  if (
    role === 'pelanggan' &&
    ['reservasi', 'booking', 'pembayaran', 'antrean', 'tiket'].some((keyword) => content.includes(keyword))
  ) {
    return '/pelanggan/status-booking';
  }
  return null;
}

function formatNotificationDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Waktu tidak tercatat';

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function playNotificationChime(context: AudioContext): void {
  if (context.state !== 'running') return;

  const start = context.currentTime;
  [880, 1174].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const toneStart = start + index * 0.12;

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, toneStart);
    volume.gain.setValueAtTime(0.0001, toneStart);
    volume.gain.exponentialRampToValueAtTime(0.1, toneStart + 0.025);
    volume.gain.exponentialRampToValueAtTime(0.0001, toneStart + 0.34);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(toneStart);
    oscillator.stop(toneStart + 0.36);
  });
}

function NotificationTypeIcon({ notification }: { notification: NotificationItem }) {
  const label = `${notification.tipe} ${notification.judul}`.toLowerCase();
  const iconProps = { size: 19, 'aria-hidden': true as const };

  if (label.includes('pembayaran')) return <CreditCard {...iconProps} />;
  if (label.includes('antrean') || label.includes('tiket')) return <TicketCheck {...iconProps} />;
  if (label.includes('grooming')) return <Scissors {...iconProps} />;
  if (label.includes('reservasi') || label.includes('booking')) return <CalendarDays {...iconProps} />;
  if (label.includes('hewan') || label.includes('kucing')) return <PawPrint {...iconProps} />;
  return <Bell {...iconProps} />;
}

export function NotificationCenter() {
  const { token, user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<'semua' | 'belum'>('semua');
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundIssue, setSoundIssue] = useState('');
  const [deviceNotificationsEnabled, setDeviceNotificationsEnabled] = useState(false);
  const [deviceNotificationsBusy, setDeviceNotificationsBusy] = useState(false);
  const [deviceNotificationIssue, setDeviceNotificationIssue] = useState('');
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const knownIdsRef = useRef<Set<number> | null>(null);

  const unlockSound = useCallback(() => {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) {
      setSoundIssue('Browser ini belum mendukung suara notifikasi.');
      return;
    }

    const context = audioContextRef.current ?? new AudioContextConstructor();
    audioContextRef.current = context;
    if (context.state === 'running') {
      setSoundIssue('');
      return;
    }

    void context.resume().then(
      () => setSoundIssue(''),
      () => setSoundIssue('Browser belum mengizinkan suara. Coba aktifkan kembali suara notifikasi.')
    );
  }, []);

  const showDeviceNotifications = useCallback(async (items: NotificationItem[]) => {
    if (
      !deviceNotificationsEnabled ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    ) {
      return;
    }

    const latest = items[0];
    const destination = getNotificationPath(latest, user?.role) || '/';
    const multiple = items.length > 1;
    const options: NotificationOptions = {
      body: multiple
        ? `Ada ${items.length} kabar baru. Buka aplikasi untuk melihat detail.`
        : latest.pesan,
      icon: '/cats/cat-1-curl.png',
      badge: '/cats/cat-1-curl.png',
      tag: `kitten-notification-${latest.id_notifikasi}`,
      data: { url: destination },
    };

    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(
          multiple ? 'Ada kabar baru dari Kitten Pet Care' : latest.judul,
          options
        );
      } else {
        const notification = new Notification(
          multiple ? 'Ada kabar baru dari Kitten Pet Care' : latest.judul,
          options
        );
        notification.onclick = () => {
          window.focus();
          window.location.assign(destination);
          notification.close();
        };
      }
    } catch {
      setDeviceNotificationIssue('Pop-up perangkat belum dapat ditampilkan. Periksa izin notifikasi browser.');
    }
  }, [deviceNotificationsEnabled, user?.role]);

  useEffect(() => {
    try {
      const enabled = localStorage.getItem('kitten-pet-care-device-notifications') === 'enabled';
      setDeviceNotificationsEnabled(
        enabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
      );
    } catch {
      setDeviceNotificationIssue('Preferensi pop-up perangkat tidak dapat dibaca browser.');
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!token) return;

    const isFirstLoad = knownIdsRef.current === null;
    if (isFirstLoad) setLoading(true);

    try {
      const response = await fetch('/api/notifikasi', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await response.json()) as NotificationResponse;
      if (!response.ok) throw new Error(payload.message || 'Notifikasi belum berhasil dimuat.');
      if (!Array.isArray(payload.data)) throw new Error('Data notifikasi belum dapat dibaca.');

      const nextNotifications = payload.data;
      const previousIds = knownIdsRef.current;
      if (previousIds) {
        const newUnread = nextNotifications.filter(
          (notification) => !previousIds.has(notification.id_notifikasi) && !isRead(notification)
        );
        if (newUnread.length > 0) {
          setAnnouncement(`Ada ${newUnread.length} notifikasi baru.`);
          if (soundEnabled) {
            const context = audioContextRef.current;
            if (context?.state === 'running') {
              playNotificationChime(context);
            } else {
              setSoundIssue('Ketuk halaman sekali agar browser mengizinkan bunyi notifikasi.');
            }
          }
          void showDeviceNotifications(newUnread);
        }
      }

      const newestIds = new Set(nextNotifications.map((notification) => notification.id_notifikasi));
      if (isFirstLoad) {
        knownIdsRef.current = newestIds;
        setNotifications(nextNotifications);
        setHasMore(nextNotifications.length >= 50);
        setUnreadCount(
          typeof payload.unread_count === 'number' && Number.isFinite(payload.unread_count)
            ? payload.unread_count
            : nextNotifications.filter((notification) => !isRead(notification)).length
        );
      } else {
        setNotifications((current) => {
          const oldestFreshId =
            nextNotifications.length > 0
              ? nextNotifications[nextNotifications.length - 1].id_notifikasi
              : Number.POSITIVE_INFINITY;
          const preservedOlder = current.filter(
            (notification) =>
              !newestIds.has(notification.id_notifikasi) &&
              notification.id_notifikasi < oldestFreshId
          );
          const merged = [...nextNotifications, ...preservedOlder];
          if (typeof payload.unread_count !== 'number' || !Number.isFinite(payload.unread_count)) {
            setUnreadCount(merged.filter((notification) => !isRead(notification)).length);
          }
          return merged;
        });
        const nextKnown = new Set(knownIdsRef.current ?? []);
        newestIds.forEach((id) => nextKnown.add(id));
        knownIdsRef.current = nextKnown;
        if (typeof payload.unread_count === 'number' && Number.isFinite(payload.unread_count)) {
          setUnreadCount(payload.unread_count);
        }
      }
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Notifikasi belum berhasil dimuat.');
    } finally {
      if (isFirstLoad) setLoading(false);
    }
  }, [showDeviceNotifications, soundEnabled, token]);

  const loadOlderNotifications = async () => {
    if (!token || loadingMore || !hasMore || notifications.length === 0) return;

    const lastNotification = notifications[notifications.length - 1];
    setLoadingMore(true);
    try {
      const response = await fetch(
        `/api/notifikasi?before_id=${encodeURIComponent(String(lastNotification.id_notifikasi))}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const payload = (await response.json()) as NotificationResponse;
      if (!response.ok) throw new Error(payload.message || 'Notifikasi lama belum berhasil dimuat.');
      if (!Array.isArray(payload.data)) throw new Error('Data notifikasi belum dapat dibaca.');

      const olderBatch = payload.data;
      const nextKnown = new Set(knownIdsRef.current ?? []);
      olderBatch.forEach((notification) => nextKnown.add(notification.id_notifikasi));
      knownIdsRef.current = nextKnown;

      setNotifications((current) => {
        const currentIds = new Set(current.map((notification) => notification.id_notifikasi));
        const uniqueOlder = olderBatch.filter(
          (notification) => !currentIds.has(notification.id_notifikasi)
        );
        const merged = [...current, ...uniqueOlder];
        if (typeof payload.unread_count !== 'number' || !Number.isFinite(payload.unread_count)) {
          setUnreadCount(merged.filter((notification) => !isRead(notification)).length);
        }
        return merged;
      });
      if (typeof payload.unread_count === 'number' && Number.isFinite(payload.unread_count)) {
        setUnreadCount(payload.unread_count);
      }
      setHasMore(olderBatch.length >= 50);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Notifikasi lama belum berhasil dimuat.');
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    knownIdsRef.current = null;
    setNotifications([]);
    setUnreadCount(0);
    setHasMore(false);
    setLoadingMore(false);
    setError('');
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;

    void loadNotifications();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadNotifications();
    }, 20000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void loadNotifications();
    };
    const socket = getSocket();
    const handleNotifikasiUpdated = () => void loadNotifications();
    socket.on('notifikasi:updated', handleNotifikasiUpdated);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      socket.off('notifikasi:updated', handleNotifikasiUpdated);
    };
  }, [loadNotifications, token]);

  useEffect(() => {
    if (!soundEnabled) return undefined;

    document.addEventListener('pointerdown', unlockSound, { once: true });
    document.addEventListener('keydown', unlockSound, { once: true });
    return () => {
      document.removeEventListener('pointerdown', unlockSound);
      document.removeEventListener('keydown', unlockSound);
    };
  }, [soundEnabled, unlockSound]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const markAsRead = async (id: number) => {
    if (!token || markingAll) return;
    const wasUnread = notifications.some(
      (notification) => notification.id_notifikasi === id && !isRead(notification)
    );
    setMarkingId(id);
    try {
      const response = await fetch(`/api/notifikasi/${id}/baca`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await response.json()) as NotificationResponse;
      if (!response.ok) throw new Error(payload.message || 'Notifikasi belum berhasil diperbarui.');
      setNotifications((current) =>
        current.map((notification) =>
          notification.id_notifikasi === id ? { ...notification, status_baca: true } : notification
        )
      );
      if (wasUnread) setUnreadCount((current) => Math.max(0, current - 1));
      setError('');
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : 'Notifikasi belum berhasil diperbarui.');
    } finally {
      setMarkingId(null);
    }
  };

  const markAllAsRead = async () => {
    if (!token || unreadCount === 0 || markingAll || markingId !== null) return;
    setMarkingAll(true);
    try {
      const response = await fetch('/api/notifikasi/baca-semua', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await response.json()) as NotificationResponse;
      if (!response.ok) throw new Error(payload.message || 'Notifikasi belum berhasil diperbarui.');
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, status_baca: true }))
      );
      setUnreadCount(0);
      setAnnouncement(`Semua ${unreadCount} notifikasi ditandai sudah dibaca.`);
      setError('');
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : 'Notifikasi belum berhasil diperbarui.');
    } finally {
      setMarkingAll(false);
    }
  };

  const toggleSound = () => {
    const nextEnabled = !soundEnabled;
    setSoundEnabled(nextEnabled);
    setSoundIssue('');
    if (nextEnabled) unlockSound();
  };

  const toggleDeviceNotifications = async () => {
    setDeviceNotificationIssue('');
    setDeviceNotificationsBusy(true);
    try {
      if (deviceNotificationsEnabled) {
        localStorage.setItem('kitten-pet-care-device-notifications', 'disabled');
        setDeviceNotificationsEnabled(false);
        setDeviceNotificationIssue('Pop-up perangkat dinonaktifkan.');
        return;
      }

      if (typeof Notification === 'undefined') {
        setDeviceNotificationIssue('Browser ini belum mendukung pop-up notifikasi perangkat.');
        return;
      }
      if (!window.isSecureContext) {
        setDeviceNotificationIssue('Pop-up perangkat hanya tersedia melalui HTTPS atau localhost.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setDeviceNotificationIssue(
          permission === 'denied'
            ? 'Izin ditolak. Aktifkan notifikasi situs melalui pengaturan browser.'
            : 'Izin notifikasi belum diberikan.'
        );
        return;
      }

      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.register('/notification-worker.js');
        await navigator.serviceWorker.ready;
      }
      localStorage.setItem('kitten-pet-care-device-notifications', 'enabled');
      setDeviceNotificationsEnabled(true);
      setDeviceNotificationIssue('Notifikasi perangkat aktif saat situs terbuka.');
    } catch (error) {
      setDeviceNotificationIssue(
        error instanceof Error
          ? `Pop-up perangkat belum dapat diaktifkan: ${error.message}`
          : 'Pop-up perangkat belum dapat diaktifkan.'
      );
    } finally {
      setDeviceNotificationsBusy(false);
    }
  };

  const visibleNotifications =
    filter === 'belum'
      ? notifications.filter((notification) => !isRead(notification))
      : notifications;

  return (
    <div className="notification-center" ref={rootRef}>
      <span className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
      <button
        type="button"
        className="notification-trigger"
        aria-label={`Notifikasi, ${unreadCount} belum dibaca`}
        aria-expanded={isOpen}
        aria-controls="notification-panel"
        onClick={() => setIsOpen((open) => !open)}
        ref={buttonRef}
      >
        <Bell size={20} aria-hidden="true" />
        <span className="notification-trigger__label">Notifikasi</span>
        {unreadCount > 0 && <span className="notification-trigger__dot" aria-hidden="true" />}
      </button>

      {isOpen && (
        <section
          className="notification-panel"
          id="notification-panel"
          aria-label="Daftar notifikasi"
        >
          <header className="notification-panel__header">
            <div className="notification-panel__title">
              <h2>Notifikasi</h2>
              <p>
                {unreadCount > 0
                  ? `${unreadCount} belum dibaca`
                  : 'Semua sudah dibaca'}
              </p>
            </div>
            <div className="notification-panel__icon-actions" role="group" aria-label="Kontrol notifikasi">
              <button
                type="button"
                className={`notification-icon-button${soundEnabled ? ' is-active' : ''}`}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Matikan suara notifikasi' : 'Nyalakan suara notifikasi'}
                title={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
                onClick={toggleSound}
              >
                {soundEnabled ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className={`notification-icon-button${deviceNotificationsEnabled ? ' is-active' : ''}`}
                aria-pressed={deviceNotificationsEnabled}
                disabled={deviceNotificationsBusy}
                aria-label={deviceNotificationsEnabled ? 'Nonaktifkan pop-up perangkat' : 'Aktifkan pop-up perangkat'}
                title={deviceNotificationsEnabled ? 'Nonaktifkan pop-up' : 'Aktifkan pop-up'}
                onClick={() => void toggleDeviceNotifications()}
              >
                {deviceNotificationsEnabled ? <BellRing size={16} aria-hidden="true" /> : <BellOff size={16} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="notification-icon-button"
                onClick={() => void markAllAsRead()}
                disabled={unreadCount === 0 || markingAll || markingId !== null}
                aria-label="Tandai semua sudah dibaca"
                title="Tandai semua sudah dibaca"
              >
                <CheckCheck size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="notification-icon-button"
                onClick={() => void loadNotifications()}
                aria-label="Muat ulang notifikasi"
                title="Muat ulang"
              >
                <RefreshCw size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="notification-icon-button notification-close-button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup panel notifikasi"
                title="Tutup"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="notification-panel__tabs" role="tablist" aria-label="Filter notifikasi">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'semua'}
              className={`notification-tab${filter === 'semua' ? ' is-active' : ''}`}
              onClick={() => setFilter('semua')}
            >
              Semua <span>{notifications.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'belum'}
              className={`notification-tab${filter === 'belum' ? ' is-active' : ''}`}
              onClick={() => setFilter('belum')}
            >
              Belum dibaca <span>{unreadCount}</span>
            </button>
          </div>

          {soundIssue && <p className="notification-panel__hint">{soundIssue}</p>}
          {deviceNotificationIssue && (
            <p className="notification-panel__hint" role="status">
              {deviceNotificationIssue}
            </p>
          )}
          {error && (
            <div className="notification-panel__error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => void loadNotifications()}>
                Coba lagi
              </button>
            </div>
          )}

          {loading ? (
            <div className="notification-panel__state" role="status">
              <RefreshCw size={18} aria-hidden="true" />
              <span>Memuat kabar untukmu...</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="notification-panel__state">
              <PawPrint size={22} aria-hidden="true" />
              <p>Belum ada kabar dari klinik. Notifikasi baru akan muncul di sini.</p>
            </div>
          ) : visibleNotifications.length === 0 ? (
            <div className="notification-panel__state">
              <CheckCheck size={20} aria-hidden="true" />
              <p>Tidak ada notifikasi yang belum dibaca.</p>
            </div>
          ) : (
            <ul className="notification-list">
              {visibleNotifications.map((notification) => {
                const read = isRead(notification);
                const path = getNotificationPath(notification, user?.role);
                const content = (
                  <>
                    <span className="notification-item__icon">
                      <NotificationTypeIcon notification={notification} />
                    </span>
                    <div className="notification-item__content">
                      <div className="notification-item__heading">
                        <h3>{notification.judul}</h3>
                        {!read && <span className="notification-item__dot" aria-label="Belum dibaca" />}
                      </div>
                      <p>{notification.pesan}</p>
                      <time dateTime={notification.created_at}>
                        {formatNotificationDate(notification.created_at)}
                      </time>
                    </div>
                  </>
                );
                return (
                  <li
                    className={`notification-item ${read ? '' : 'notification-item--unread'}`}
                    key={notification.id_notifikasi}
                  >
                    {path ? (
                      <Link
                        to={path}
                        className="notification-item__link"
                        onClick={() => {
                          setIsOpen(false);
                          if (!read) void markAsRead(notification.id_notifikasi);
                        }}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className="notification-item__body">{content}</div>
                    )}
                    {!read && (
                      <button
                        type="button"
                        className="notification-item__read"
                        onClick={() => void markAsRead(notification.id_notifikasi)}
                        disabled={markingId !== null || markingAll}
                      >
                        <Check size={15} aria-hidden="true" />
                        {markingId === notification.id_notifikasi ? 'Menyimpan...' : 'Tandai dibaca'}
                      </button>
                    )}
                  </li>
                );
              })}
              {hasMore && filter === 'semua' && (
                <li className="notification-load-more">
                  <button
                    type="button"
                    className="notification-load-more__button"
                    onClick={() => void loadOlderNotifications()}
                    disabled={loadingMore}
                  >
                    {loadingMore ? 'Memuat...' : 'Muat lebih lama'}
                  </button>
                </li>
              )}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
