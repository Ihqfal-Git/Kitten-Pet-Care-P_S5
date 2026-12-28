export type RingkasanOmset = {
  jumlah_transaksi: number;
  total_omset_pos: number;
  jumlah_reservasi_lunas: number;
  total_reservasi_lunas: number;
};

export type TransaksiPos = {
  kode_transaksi: string;
  tanggal_transaksi: string;
  total_tagihan: number;
  uang_dibayar?: number;
  kembalian?: number;
  metode_pembayaran: string;
  status_pembayaran?: string;
  nama_pelanggan: string;
  nama_kasir?: string;
  ringkasan_item?: string | null;
};

export type ReservasiLunas = {
  kode_booking: string;
  tanggal_reservasi: string;
  jam_reservasi?: string | null;
  waktu_bayar?: string | null;
  total_biaya: number;
  bank_pengirim: string | null;
  status_pembayaran?: string;
  nama_pelanggan: string;
  nama_layanan?: string;
  nama_hewan?: string;
};

function formatRupiah(value: number): string {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

export function formatTanggalLaporan(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID');
}

export function formatWaktuLaporan(value?: string | null): string {
  if (!value) return '-';
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    return `${value.slice(0, 5).replace(':', '.')} WIB`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const jam = String(date.getHours()).padStart(2, '0');
  const menit = String(date.getMinutes()).padStart(2, '0');
  return `${jam}.${menit} WIB`;
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function unduhLaporanOmsetPdf(
  start: string,
  end: string,
  ringkasan: RingkasanOmset,
  rincianTransaksi: TransaksiPos[],
  rincianReservasi: ReservasiLunas[]
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const totalGabungan = Number(ringkasan.total_omset_pos || 0) + Number(ringkasan.total_reservasi_lunas || 0);

  pdf.setFontSize(15);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Kitten Pet Care Padang', 14, 16);
  pdf.setFontSize(9);
  pdf.setFont('helvetica', 'normal');
  pdf.text('Jl. Dr. Moh. Hatta No. 37, Padang', 14, 21.5);
  pdf.setFontSize(12);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Laporan Omset Klinik', 14, 30);
  pdf.setFontSize(9);
  pdf.setFont('helvetica', 'normal');
  pdf.text(`Periode: ${start} s.d. ${end}   |   Waktu cetak: ${new Date().toLocaleString('id-ID')}`, 14, 35.5);

  let summaryBottom = 41;
  autoTable(pdf, {
    startY: 41,
    head: [['Ringkasan Pendapatan', 'Jumlah', 'Total']],
    body: [
      ['Kasir POS', String(ringkasan.jumlah_transaksi || 0), formatRupiah(ringkasan.total_omset_pos)],
      ['Reservasi Lunas', String(ringkasan.jumlah_reservasi_lunas || 0), formatRupiah(ringkasan.total_reservasi_lunas)],
      ['Total Pendapatan Gabungan', '', formatRupiah(totalGabungan)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [157, 23, 77] },
    styles: { fontSize: 8, cellPadding: 2.2 },
    didDrawPage: ({ cursor }) => {
      if (cursor) summaryBottom = cursor.y;
    },
  });

  pdf.setFontSize(10.5);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Rincian Transaksi POS', 14, summaryBottom + 8);
  let transactionBottom = summaryBottom + 11;
  autoTable(pdf, {
    startY: summaryBottom + 11,
    head: [['Kode', 'Tanggal', 'Waktu', 'Ringkasan Item', 'Pelanggan', 'Kasir', 'Metode', 'Total']],
    body: rincianTransaksi.map((item) => [
      item.kode_transaksi,
      formatTanggalLaporan(item.tanggal_transaksi),
      formatWaktuLaporan(item.tanggal_transaksi),
      item.ringkasan_item || '-',
      item.nama_pelanggan,
      item.nama_kasir || '-',
      item.metode_pembayaran,
      formatRupiah(item.total_tagihan),
    ]),
    foot: [['', '', '', '', '', '', 'Total POS', formatRupiah(ringkasan.total_omset_pos)]],
    theme: 'grid',
    headStyles: { fillColor: [157, 23, 77] },
    footStyles: { fillColor: [252, 231, 243], textColor: [131, 24, 67], fontStyle: 'bold' },
    styles: { fontSize: 7.5, cellPadding: 2 },
    didDrawPage: ({ cursor }) => {
      if (cursor) transactionBottom = cursor.y;
    },
  });

  if (rincianReservasi.length > 0) {
    if (transactionBottom > 165) {
      pdf.addPage();
      transactionBottom = 16;
    } else {
      transactionBottom += 9;
    }
    pdf.setFontSize(10.5);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Rincian Reservasi Online Lunas', 14, transactionBottom);
    autoTable(pdf, {
      startY: transactionBottom + 3,
      head: [['Kode Booking', 'Tanggal', 'Waktu', 'Layanan / Hewan', 'Pelanggan', 'Metode/Bank', 'Status', 'Total']],
      body: rincianReservasi.map((item) => [
        item.kode_booking,
        formatTanggalLaporan(item.tanggal_reservasi),
        formatWaktuLaporan(item.waktu_bayar || item.jam_reservasi),
        `${item.nama_layanan || '-'} (${item.nama_hewan || '-'})`,
        item.nama_pelanggan,
        item.bank_pengirim || '-',
        item.status_pembayaran || 'Lunas',
        formatRupiah(item.total_biaya),
      ]),
      foot: [['', '', '', '', '', '', 'Total Reservasi', formatRupiah(ringkasan.total_reservasi_lunas)]],
      theme: 'grid',
      headStyles: { fillColor: [157, 23, 77] },
      footStyles: { fillColor: [252, 231, 243], textColor: [131, 24, 67], fontStyle: 'bold' },
      styles: { fontSize: 7.5, cellPadding: 2 },
    });
  }

  pdf.save(`laporan-omset-kpc-${start}-sd-${end}.pdf`);
}

export function unduhLaporanOmsetCsv(
  start: string,
  end: string,
  ringkasan: RingkasanOmset,
  rincianTransaksi: TransaksiPos[],
  rincianReservasi: ReservasiLunas[]
): void {
  const totalGabungan = Number(ringkasan.total_omset_pos || 0) + Number(ringkasan.total_reservasi_lunas || 0);
  const rows: string[] = [
    ['Kitten Pet Care Padang - Laporan Omset Klinik'].map(escapeCsvCell).join(','),
    ['Periode', `${start} s.d. ${end}`].map(escapeCsvCell).join(','),
    ['Total Kasir POS', Number(ringkasan.total_omset_pos || 0)].map(escapeCsvCell).join(','),
    ['Total Reservasi Lunas', Number(ringkasan.total_reservasi_lunas || 0)].map(escapeCsvCell).join(','),
    ['Total Omset Gabungan', totalGabungan].map(escapeCsvCell).join(','),
    '',
    ['Jenis', 'Kode', 'Tanggal', 'Waktu', 'Detail / Item / Layanan', 'Pelanggan', 'Kasir / Status', 'Metode / Bank', 'Total (Rp)']
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const t of rincianTransaksi) {
    rows.push(
      [
        'Kasir POS',
        t.kode_transaksi,
        formatTanggalLaporan(t.tanggal_transaksi),
        formatWaktuLaporan(t.tanggal_transaksi),
        t.ringkasan_item || '-',
        t.nama_pelanggan,
        t.nama_kasir || '-',
        t.metode_pembayaran,
        Number(t.total_tagihan || 0),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const r of rincianReservasi) {
    rows.push(
      [
        'Reservasi Lunas',
        r.kode_booking,
        formatTanggalLaporan(r.tanggal_reservasi),
        formatWaktuLaporan(r.waktu_bayar || r.jam_reservasi),
        `${r.nama_layanan || '-'} (${r.nama_hewan || '-'})`,
        r.nama_pelanggan,
        r.status_pembayaran || 'Lunas',
        r.bank_pengirim || '-',
        Number(r.total_biaya || 0),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `laporan-omset-kpc-${start}-sd-${end}.csv`);
}

export function unduhLaporanOmsetExcel(
  start: string,
  end: string,
  ringkasan: RingkasanOmset,
  rincianTransaksi: TransaksiPos[],
  rincianReservasi: ReservasiLunas[]
): void {
  const totalGabungan = Number(ringkasan.total_omset_pos || 0) + Number(ringkasan.total_reservasi_lunas || 0);
  const posRows = rincianTransaksi
    .map(
      (t) => `
      <tr>
        <td>${escapeHtml(t.kode_transaksi)}</td>
        <td>${escapeHtml(formatTanggalLaporan(t.tanggal_transaksi))}</td>
        <td>${escapeHtml(formatWaktuLaporan(t.tanggal_transaksi))}</td>
        <td>${escapeHtml(t.ringkasan_item || '-')}</td>
        <td>${escapeHtml(t.nama_pelanggan)}</td>
        <td>${escapeHtml(t.nama_kasir || '-')}</td>
        <td>${escapeHtml(t.metode_pembayaran)}</td>
        <td style="text-align:right">${Number(t.total_tagihan || 0)}</td>
      </tr>`
    )
    .join('');

  const resRows = rincianReservasi
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.kode_booking)}</td>
        <td>${escapeHtml(formatTanggalLaporan(r.tanggal_reservasi))}</td>
        <td>${escapeHtml(formatWaktuLaporan(r.waktu_bayar || r.jam_reservasi))}</td>
        <td>${escapeHtml(`${r.nama_layanan || '-'} (${r.nama_hewan || '-'})`)}</td>
        <td>${escapeHtml(r.nama_pelanggan)}</td>
        <td>${escapeHtml(r.bank_pengirim || '-')}</td>
        <td>${escapeHtml(r.status_pembayaran || 'Lunas')}</td>
        <td style="text-align:right">${Number(r.total_biaya || 0)}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Arial, sans-serif; font-size: 11pt; }
    h1 { font-size: 14pt; color: #9d174d; margin: 0 0 4px; }
    h2 { font-size: 11.5pt; color: #831843; margin: 16px 0 6px; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
    th { background: #9d174d; color: #fff; font-weight: bold; border: 1px solid #831843; padding: 6px; text-align: left; }
    td { border: 1px solid #d1d5db; padding: 5px 6px; vertical-align: top; }
    .total-row td { background: #fce7f3; color: #831843; font-weight: bold; }
  </style>
</head>
<body>
  <h1>Kitten Pet Care Padang — Laporan Omset Klinik</h1>
  <p>Periode: ${escapeHtml(start)} s.d. ${escapeHtml(end)}</p>

  <table>
    <thead><tr><th>Ringkasan Pendapatan</th><th>Jumlah</th><th>Total (Rp)</th></tr></thead>
    <tbody>
      <tr><td>Kasir POS</td><td>${Number(ringkasan.jumlah_transaksi || 0)}</td><td style="text-align:right">${Number(ringkasan.total_omset_pos || 0)}</td></tr>
      <tr><td>Reservasi Online Lunas</td><td>${Number(ringkasan.jumlah_reservasi_lunas || 0)}</td><td style="text-align:right">${Number(ringkasan.total_reservasi_lunas || 0)}</td></tr>
      <tr class="total-row"><td colspan="2">Total Omset Gabungan</td><td style="text-align:right">${totalGabungan}</td></tr>
    </tbody>
  </table>

  <h2>Rincian Transaksi POS</h2>
  <table>
    <thead>
      <tr><th>Kode</th><th>Tanggal</th><th>Waktu</th><th>Ringkasan Item</th><th>Pelanggan</th><th>Kasir</th><th>Metode</th><th>Total (Rp)</th></tr>
    </thead>
    <tbody>
      ${posRows || '<tr><td colspan="8">Belum ada transaksi POS pada periode ini.</td></tr>'}
      <tr class="total-row"><td colspan="7">Total Kasir POS</td><td style="text-align:right">${Number(ringkasan.total_omset_pos || 0)}</td></tr>
    </tbody>
  </table>

  <h2>Rincian Reservasi Online Lunas</h2>
  <table>
    <thead>
      <tr><th>Kode Booking</th><th>Tanggal</th><th>Waktu</th><th>Layanan / Hewan</th><th>Pelanggan</th><th>Metode/Bank</th><th>Status</th><th>Total (Rp)</th></tr>
    </thead>
    <tbody>
      ${resRows || '<tr><td colspan="8">Belum ada reservasi lunas pada periode ini.</td></tr>'}
      <tr class="total-row"><td colspan="7">Total Reservasi Lunas</td><td style="text-align:right">${Number(ringkasan.total_reservasi_lunas || 0)}</td></tr>
    </tbody>
  </table>
</body>
</html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  triggerDownload(blob, `laporan-omset-kpc-${start}-sd-${end}.xls`);
}
