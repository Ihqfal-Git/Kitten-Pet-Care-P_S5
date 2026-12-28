import { BankAccountItem, EwalletAccountItem, PaymentSettings } from '../types';

function normalizeProvider(value: string): string {
  return value
    .toLowerCase()
    .replace(/\bbank\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function getBankList(settings: PaymentSettings): BankAccountItem[] {
  if (Array.isArray(settings.daftar_bank) && settings.daftar_bank.length > 0) {
    return settings.daftar_bank;
  }
  return [
    {
      nama_bank: settings.nama_bank,
      nomor_rekening: settings.nomor_rekening,
      atas_nama: settings.atas_nama,
      is_utama: true,
    },
  ];
}

export function getEwalletList(settings: PaymentSettings): EwalletAccountItem[] {
  if (Array.isArray(settings.daftar_ewallet) && settings.daftar_ewallet.length > 0) {
    return settings.daftar_ewallet;
  }
  return [
    {
      nama_ewallet: settings.nama_ewallet,
      nomor_ewallet: settings.nomor_ewallet,
      atas_nama_ewallet: settings.atas_nama_ewallet,
      is_utama: true,
    },
  ];
}

export function findMatchingBank(
  settings: PaymentSettings,
  selectedBank: string
): { account: BankAccountItem; matched: boolean } {
  const list = getBankList(settings);
  const primary = list.find((item) => item.is_utama) || list[0];
  const needle = normalizeProvider(selectedBank);
  if (!needle || needle === 'lainnya') {
    return { account: primary, matched: false };
  }
  const exactOrPartial = list.find((item) => {
    const candidate = normalizeProvider(item.nama_bank);
    if (!candidate) return false;
    return candidate === needle || candidate.includes(needle) || needle.includes(candidate);
  });
  if (exactOrPartial) return { account: exactOrPartial, matched: true };
  return { account: primary, matched: false };
}

export function findMatchingEwallet(
  settings: PaymentSettings,
  selectedWallet: string
): { account: EwalletAccountItem; matched: boolean } {
  const list = getEwalletList(settings);
  const primary = list.find((item) => item.is_utama) || list[0];
  const needle = normalizeProvider(selectedWallet);
  if (!needle || needle === 'lainnya') {
    return { account: primary, matched: false };
  }
  const exactOrPartial = list.find((item) => {
    const candidate = normalizeProvider(item.nama_ewallet);
    if (!candidate) return false;
    return candidate === needle || candidate.includes(needle) || needle.includes(candidate);
  });
  if (exactOrPartial) return { account: exactOrPartial, matched: true };
  return { account: primary, matched: false };
}

export const BANK_PRESETS = [
  'BCA',
  'BCA Digital (blu)',
  'Bank BRI',
  'BNI',
  'Bank Mandiri',
  'BSI (Bank Syariah Indonesia)',
  'Bank Nagari',
  'Bank Nagari Syariah',
  'BTN',
  'BTN Syariah',
  'CIMB Niaga',
  'CIMB Niaga Syariah',
  'Bank Permata',
  'Bank Danamon',
  'Bank Mega',
  'Bank Mega Syariah',
  'Bank Muamalat',
  'Bank Panin',
  'OCBC NISP',
  'Maybank Indonesia',
  'BTPN / Jenius',
  'Bank Jago',
  'SeaBank',
  'Bank Neo Commerce (BNC)',
  'Allo Bank',
  'Krom Bank',
  'Superbank',
  'Bank BJB',
  'Bank DKI',
  'Bank Jateng',
  'Bank Jatim',
  'Bank Sumut',
  'Bank Riau Kepri Syariah',
  'Bank Sumsel Babel',
];

export const EWALLET_PRESETS = [
  'DANA',
  'GoPay',
  'OVO',
  'ShopeePay',
  'LinkAja',
  'i.saku',
  'Sakuku',
  'AstraPay',
  'DOKU Wallet',
  'PayTren',
  'KasPro',
  'OCTO Mobile',
];

