import { WA_API_TOKEN, WA_API_URL } from '../config/env';

function normalisasiNomorIndonesia(nomorTujuan: string): string | null {
  let nomor = nomorTujuan.replace(/\D/g, '');
  if (nomor.startsWith('00')) nomor = nomor.slice(2);
  if (nomor.startsWith('08')) {
    nomor = `62${nomor.slice(1)}`;
  } else if (nomor.startsWith('628')) {
    // sudah format E.164 Indonesia
  } else if (nomor.startsWith('8') && !nomorTujuan.trim().startsWith('+')) {
    nomor = `62${nomor}`;
  } else {
    return null;
  }
  if (nomor.length < 10 || nomor.length > 15) return null;
  return nomor;
}

export async function kirimWhatsApp(nomorTujuan: string, pesan: string): Promise<boolean> {
  const nomor = normalisasiNomorIndonesia(nomorTujuan);
  if (!WA_API_URL || !WA_API_TOKEN || !nomor) return false;

  try {
    const response = await fetch(WA_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${WA_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ to: nomor, message: pesan }),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });

    if (!response.ok) {
      console.error(`Gateway WhatsApp merespons HTTP ${response.status}.`);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Pengiriman WhatsApp gagal:', error);
    return false;
  }
}
