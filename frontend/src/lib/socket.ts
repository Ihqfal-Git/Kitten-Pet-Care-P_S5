import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '/';

let sharedSocket: Socket | null = null;

/**
 * Mengembalikan 1 instance Socket.IO bersama (singleton) untuk seluruh tab browser.
 * Komponen cukup memanggil `socket.on(event, handler)` dan wajib membersihkan dengan
 * `socket.off(event, handler)` saat unmount — jangan memanggil `socket.disconnect()`.
 */
export function getSocket(): Socket {
  if (!sharedSocket) {
    sharedSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });
  }
  return sharedSocket;
}

