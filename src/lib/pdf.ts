import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { LetterTypeKey, Resident, VillageProfile } from '../types/village';
import { LETTER_TEMPLATES } from '../types/village';
import {
  calculateAge,
  computeDemographics,
  formatIndonesianDate,
  formatNumber,
  formatPercent,
} from './utils';

function drawKopSurat(doc: jsPDF, profile: VillageProfile): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 16;

  // Draw custom uploaded logo if available, otherwise clean geometric village crest emblem
  const cx = marginX + 12;
  const cy = 22;
  let customLogoDrawn = false;
  if (profile.logoDataUrl && profile.logoDataUrl.startsWith('data:image/')) {
    try {
      const mimeMatch = profile.logoDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);/i);
      const format =
        mimeMatch?.[1]?.toLowerCase() === 'png'
          ? 'PNG'
          : mimeMatch?.[1]?.toLowerCase() === 'webp'
            ? 'WEBP'
            : 'JPEG';
      doc.addImage(profile.logoDataUrl, format, cx - 10, cy - 10, 20, 20, undefined, 'FAST');
      customLogoDrawn = true;
    } catch {
      customLogoDrawn = false;
    }
  }

  if (!customLogoDrawn) {
    doc.setDrawColor(27, 94, 66);
    doc.setFillColor(27, 94, 66);
    doc.setLineWidth(0.6);
    doc.circle(cx, cy, 10, 'S');
    doc.circle(cx, cy, 8.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(27, 94, 66);
    doc.text('PEMDES', cx, cy - 0.5, { align: 'center' });
    doc.setFontSize(6);
    doc.text(profile.kodeDesa ? profile.kodeDesa.slice(-4) : 'DESA', cx, cy + 3, {
      align: 'center',
    });
  }

  // Official Letterhead text
  const textCenterX = pageWidth / 2 + 5;
  doc.setTextColor(20, 32, 26);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text(`PEMERINTAH KABUPATEN ${profile.kabupaten.toUpperCase()}`, textCenterX, 15, {
    align: 'center',
  });
  doc.text(`KECAMATAN ${profile.kecamatan.toUpperCase()}`, textCenterX, 20.5, {
    align: 'center',
  });
  doc.setFontSize(15);
  doc.text(`DESA ${profile.namaDesa.toUpperCase()}`, textCenterX, 27, {
    align: 'center',
  });

  doc.setFont('times', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(55, 65, 60);
  const contactLine = [
    profile.alamatKantor,
    profile.kodePos ? `Kode Pos ${profile.kodePos}` : '',
    profile.telepon ? `Telp. ${profile.telepon}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  doc.text(contactLine, textCenterX, 32.5, { align: 'center' });

  if (profile.email) {
    doc.text(`Email: ${profile.email}`, textCenterX, 36.5, { align: 'center' });
  }

  // Double horizontal line
  const lineY = profile.email ? 39.5 : 36;
  doc.setDrawColor(20, 32, 26);
  doc.setLineWidth(0.9);
  doc.line(marginX, lineY, pageWidth - marginX, lineY);
  doc.setLineWidth(0.3);
  doc.line(marginX, lineY + 1.2, pageWidth - marginX, lineY + 1.2);

  return lineY + 8;
}

function drawSignatureBlock(doc: jsPDF, profile: VillageProfile, startY: number, isoDate?: string) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = startY;
  if (y + 42 > pageHeight - 14) {
    doc.addPage();
    y = 24;
  }

  const sigX = pageWidth - 56;
  const dateStr = formatIndonesianDate(isoDate || new Date().toISOString().slice(0, 10));

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 32, 26);
  doc.text(`${profile.namaDesa}, ${dateStr}`, sigX, y, { align: 'center' });
  doc.text(profile.jabatanKepalaDesa || `Kepala Desa ${profile.namaDesa}`, sigX, y + 5.5, {
    align: 'center',
  });

  doc.setFont('times', 'bold');
  doc.text(profile.namaKepalaDesa || '( .................................... )', sigX, y + 28, {
    align: 'center',
  });
  const nameWidth = doc.getTextWidth(profile.namaKepalaDesa || '( .................................... )');
  doc.setLineWidth(0.3);
  doc.line(sigX - nameWidth / 2, y + 29, sigX + nameWidth / 2, y + 29);

  if (profile.nipKepalaDesa) {
    doc.setFont('times', 'normal');
    doc.setFontSize(9.5);
    doc.text(`NIP. ${profile.nipKepalaDesa}`, sigX, y + 33.5, { align: 'center' });
  }
}

export function generatePopulationReportPdf(
  residents: Resident[],
  profile: VillageProfile,
  filterSummary: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const stats = computeDemographics(residents);
  let y = drawKopSurat(doc, profile);

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 32, 26);
  doc.text('LAPORAN STATISTIK & DEMOGRAFI PENDUDUK', pageWidth / 2, y, { align: 'center' });

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(82, 96, 88);
  doc.text(
    `Cakupan: ${filterSummary} · Dicetak: ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  y += 8;

  // KPI Summary table
  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Total Penduduk', 'Kepala Keluarga (KK)', 'Laki-Laki', 'Perempuan']],
    body: [
      [
        `${formatNumber(stats.total)} Jiwa`,
        `${formatNumber(stats.kkCount)} KK`,
        `${formatNumber(stats.male)} (${formatPercent(stats.male, stats.total)})`,
        `${formatNumber(stats.female)} (${formatPercent(stats.female, stats.total)})`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9.5, halign: 'center' },
    bodyStyles: { fontSize: 11, fontStyle: 'bold', halign: 'center', textColor: [20, 32, 26] },
  });

  const getLastY = () => (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;

  y = getLastY() + 8;

  // 1. Kelompok Usia
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 32, 26);
  doc.text('1. Distribusi Kelompok Usia', 16, y);
  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 16, right: 16 },
    head: [['Kelompok Usia', 'Laki-Laki', 'Perempuan', 'Jumlah', 'Persentase']],
    body: stats.ageDistribution.map((row) => [
      row.label,
      formatNumber(row.laki),
      formatNumber(row.perempuan),
      formatNumber(row.total),
      formatPercent(row.total, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right' },
    },
  });

  // 2. Sebaran per Dusun
  y = getLastY() + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('2. Sebaran Penduduk per Dusun / Wilayah', 16, y);
  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 16, right: 16 },
    head: [['Dusun / Wilayah', 'Jumlah Penduduk', 'Persentase']],
    body: stats.dusunBreakdown.map((row) => [
      row.name,
      formatNumber(row.value),
      formatPercent(row.value, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  // 3. Pendidikan Terakhir
  y = getLastY() + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('3. Komposisi Pendidikan Terakhir', 16, y);
  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 16, right: 16 },
    head: [['Pendidikan Terakhir', 'Jumlah', 'Persentase']],
    body: stats.pendidikanBreakdown.map((row) => [
      row.name,
      formatNumber(row.value),
      formatPercent(row.value, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  // 4. Agama & Status Perkawinan
  y = getLastY() + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('4. Komposisi Agama & Status Perkawinan', 16, y);
  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 16, right: 110 },
    head: [['Agama', 'Jumlah', '%']],
    body: stats.agamaBreakdown.map((row) => [
      row.name,
      formatNumber(row.value),
      formatPercent(row.value, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });
  const afterAgamaY = getLastY();

  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 110, right: 16 },
    head: [['Status Perkawinan', 'Jumlah', '%']],
    body: stats.kawinBreakdown.map((row) => [
      row.name,
      formatNumber(row.value),
      formatPercent(row.value, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  y = Math.max(afterAgamaY, getLastY()) + 8;

  // 5. Status Kependudukan & Pekerjaan Teratas
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('5. Status Kependudukan', 16, y);
  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 16, right: 16 },
    head: [['Status Kependudukan', 'Jumlah', 'Persentase']],
    body: stats.statusBreakdown.map((row) => [
      row.name,
      formatNumber(row.value),
      formatPercent(row.value, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  y = getLastY() + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('6. Pekerjaan Teratas', 16, y);
  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 16, right: 16 },
    head: [['Jenis Pekerjaan', 'Jumlah', 'Persentase']],
    body: stats.pekerjaanBreakdown.map((row) => [
      row.name,
      formatNumber(row.value),
      formatPercent(row.value, stats.total),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  drawSignatureBlock(doc, profile, getLastY() + 12);

  doc.save(`Laporan-Statistik-Desa-${profile.namaDesa.replace(/\s+/g, '-')}.pdf`);
}

export function generateResidentTablePdf(
  residents: Resident[],
  profile: VillageProfile,
  filterSummary: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const y = drawKopSurat(doc, profile);
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(20, 32, 26);
  doc.text('DAFTAR DATA PENDUDUK DESA', pageWidth / 2, y, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(82, 96, 88);
  doc.text(
    `${filterSummary} · Total: ${formatNumber(residents.length)} jiwa · Dicetak ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`,
    pageWidth / 2,
    y + 5,
    { align: 'center' }
  );

  autoTable(doc, {
    startY: y + 9,
    margin: { left: 12, right: 12 },
    head: [
      [
        'No',
        'NIK',
        'No KK',
        'Nama Lengkap',
        'L/P',
        'Tempat, Tgl Lahir (Usia)',
        'Agama',
        'Pendidikan',
        'Pekerjaan',
        'Dusun / RT / RW',
        'Status',
      ],
    ],
    body: residents.map((r, idx) => {
      const age = calculateAge(r.tanggalLahir);
      const ttl = `${r.tempatLahir || '-'}, ${r.tanggalLahir ? formatIndonesianDate(r.tanggalLahir) : '-'}${age !== null ? ` (${age} th)` : ''}`;
      const loc = [r.dusun, r.rt || r.rw ? `RT ${r.rt || '-'}/RW ${r.rw || '-'}` : '']
        .filter(Boolean)
        .join(' · ');
      return [
        String(idx + 1),
        r.nik || '-',
        r.noKK || '-',
        r.nama || '-',
        r.jenisKelamin === 'Laki-Laki' ? 'L' : r.jenisKelamin === 'Perempuan' ? 'P' : '-',
        ttl,
        r.agama || '-',
        r.pendidikan || '-',
        r.pekerjaan || '-',
        loc || '-',
        r.statusKependudukan || 'Tetap',
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.2, textColor: [20, 32, 26] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { font: 'courier', fontSize: 6.8, cellWidth: 27 },
      2: { font: 'courier', fontSize: 6.8, cellWidth: 27 },
      4: { halign: 'center', cellWidth: 9 },
    },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  drawSignatureBlock(doc, profile, lastY + 10);

  doc.save(`Daftar-Penduduk-Desa-${profile.namaDesa.replace(/\s+/g, '-')}.pdf`);
}

export function generateHouseholdSummaryPdf(
  residents: Resident[],
  profile: VillageProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const y = drawKopSurat(doc, profile);
  const pageWidth = doc.internal.pageSize.getWidth();

  const kkMap = new Map<string, Resident[]>();
  for (const r of residents) {
    const key = r.noKK || `TANPA-KK-${r.nik || r.nama}`;
    if (!kkMap.has(key)) kkMap.set(key, []);
    kkMap.get(key)!.push(r);
  }

  const rows = Array.from(kkMap.entries()).map(([kk, members], idx) => {
    const head =
      members.find((m) => m.hubunganKeluarga.toLowerCase() === 'kepala keluarga') ?? members[0];
    const loc = [head.dusun, head.rt || head.rw ? `RT ${head.rt || '-'}/RW ${head.rw || '-'}` : '']
      .filter(Boolean)
      .join(' · ');
    return [
      String(idx + 1),
      kk.startsWith('TANPA-KK-') ? '(Belum diisi)' : kk,
      head.nama || '-',
      loc || head.alamat || '-',
      String(members.length),
    ];
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(20, 32, 26);
  doc.text('REKAPITULASI KARTU KELUARGA (KK)', pageWidth / 2, y, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 96, 88);
  doc.text(
    `Total: ${formatNumber(rows.length)} KK · ${formatNumber(residents.length)} Jiwa`,
    pageWidth / 2,
    y + 5,
    { align: 'center' }
  );

  autoTable(doc, {
    startY: y + 9,
    margin: { left: 16, right: 16 },
    head: [['No', 'Nomor KK', 'Kepala Keluarga', 'Dusun / RT / RW', 'Anggota']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [27, 94, 66], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.8 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { font: 'courier', cellWidth: 38 },
      4: { halign: 'right', cellWidth: 18 },
    },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  drawSignatureBlock(doc, profile, lastY + 12);

  doc.save(`Rekap-KK-Desa-${profile.namaDesa.replace(/\s+/g, '-')}.pdf`);
}

export interface LetterBodyParagraphs {
  intro: string;
  statement: string;
  closing: string;
  extraRows: Array<[string, string]>;
}

export function buildLetterBody(
  type: LetterTypeKey,
  resident: Partial<Resident>,
  profile: VillageProfile,
  keperluan: string,
  extra: Record<string, string>,
  keteranganTambahan: string
): LetterBodyParagraphs {
  const desa = profile.namaDesa;
  const kec = profile.kecamatan;
  const kab = profile.kabupaten;
  const nama = resident.nama || '.........................';
  const extraRows: Array<[string, string]> = [];

  const intro = `Yang bertanda tangan di bawah ini Kepala Desa ${desa}, Kecamatan ${kec}, Kabupaten ${kab}, dengan ini menerangkan dengan sebenarnya bahwa:`;
  let statement = '';

  switch (type) {
    case 'domisili':
      statement = `Orang tersebut di atas adalah benar-benar penduduk Desa ${desa}, Kecamatan ${kec}, Kabupaten ${kab}, dan saat ini berdomisili tetap pada alamat sebagaimana tersebut di atas${extra.lamaTinggal ? ` (${extra.lamaTinggal})` : ''}. Surat keterangan ini diberikan untuk keperluan: ${keperluan || '-'}.`;
      if (extra.alamatDomisili) extraRows.push(['Alamat Domisili', extra.alamatDomisili]);
      break;
    case 'usaha':
      if (extra.namaUsaha) extraRows.push(['Nama / Jenis Usaha', extra.namaUsaha]);
      if (extra.bidangUsaha) extraRows.push(['Bidang Usaha', extra.bidangUsaha]);
      if (extra.lokasiUsaha) extraRows.push(['Lokasi Usaha', extra.lokasiUsaha]);
      if (extra.tahunMulai) extraRows.push(['Berdiri Sejak', extra.tahunMulai]);
      statement = `Berdasarkan pengamatan dan data yang ada di kantor desa, nama tersebut di atas benar memiliki dan menjalankan usaha "${extra.namaUsaha || '............'}" di wilayah Desa ${desa}. Surat keterangan usaha ini diterbitkan untuk keperluan: ${keperluan || '-'}.`;
      break;
    case 'sktm':
      if (extra.penghasilanPerBulan) extraRows.push(['Perkiraan Penghasilan', extra.penghasilanPerBulan]);
      if (extra.jumlahTanggungan) extraRows.push(['Tanggungan Keluarga', extra.jumlahTanggungan]);
      if (extra.tujuanInstansi) extraRows.push(['Ditujukan Kepada', extra.tujuanInstansi]);
      statement = `Orang tersebut di atas adalah benar warga Desa ${desa} yang tergolong dalam keluarga kurang mampu secara ekonomi. Surat keterangan ini diberikan untuk keperluan: ${keperluan || '-'}.`;
      break;
    case 'skck':
      if (extra.instansiTujuan) extraRows.push(['Tujuan Pengajuan', extra.instansiTujuan]);
      statement = `Berdasarkan catatan yang ada pada Pemerintah Desa ${desa}, sepanjang pengetahuan kami yang bersangkutan ${extra.catatanPerilaku || 'berkelakuan baik, tidak pernah tersangkut perkara hukum, serta tidak sedang dalam pengawasan pihak berwajib'}. Surat pengantar ini diberikan untuk mengurus SKCK dengan keperluan: ${keperluan || '-'}.`;
      break;
    case 'pengantar_ktp_kk':
      if (extra.jenisLayanan) extraRows.push(['Jenis Layanan', extra.jenisLayanan]);
      if (extra.tujuanKantor) extraRows.push(['Kantor Tujuan', extra.tujuanKantor]);
      statement = `Warga tersebut di atas benar terdaftar sebagai penduduk Desa ${desa}, Kecamatan ${kec}, Kabupaten ${kab}. Surat pengantar ini diberikan untuk keperluan: ${keperluan || 'pengurusan KTP/KK'}.`;
      break;
    case 'belum_menikah':
      if (extra.tujuanSurat) extraRows.push(['Ditujukan Untuk', extra.tujuanSurat]);
      statement = `Sepanjang pengetahuan kami dan berdasarkan data administrasi kependudukan Desa ${desa}, yang bersangkutan sampai dengan surat ini diterbitkan benar berstatus BELUM PERNAH MENIKAH baik secara agama maupun secara hukum negara. Surat ini dipergunakan untuk keperluan: ${keperluan || '-'}.`;
      break;
    case 'nikah_n1':
      if (extra.namaCalonPasangan) extraRows.push(['Nama Calon Pasangan', extra.namaCalonPasangan]);
      if (extra.nikCalonPasangan) extraRows.push(['NIK Calon Pasangan', extra.nikCalonPasangan]);
      if (extra.alamatCalonPasangan) extraRows.push(['Alamat Calon Pasangan', extra.alamatCalonPasangan]);
      if (extra.kuaTujuan) extraRows.push(['KUA Tujuan', extra.kuaTujuan]);
      statement = `Warga tersebut di atas bermaksud melangsungkan pernikahan dengan ${extra.namaCalonPasangan || '....................'}. Surat pengantar ini diberikan guna kelengkapan administrasi pendaftaran pernikahan di ${extra.kuaTujuan || 'KUA setempat'}.`;
      break;
    case 'kelahiran':
      if (extra.namaBayi) extraRows.push(['Nama Anak / Bayi', extra.namaBayi]);
      if (extra.jenisKelaminBayi) extraRows.push(['Jenis Kelamin Bayi', extra.jenisKelaminBayi]);
      if (extra.tanggalLahirBayi)
        extraRows.push(['Tanggal Lahir Bayi', formatIndonesianDate(extra.tanggalLahirBayi)]);
      if (extra.tempatKelahiran) extraRows.push(['Tempat Kelahiran', extra.tempatKelahiran]);
      if (extra.namaPasanganOrangTua)
        extraRows.push(['Nama Pasangan', extra.namaPasanganOrangTua]);
      statement = `Bahwa pada tanggal ${extra.tanggalLahirBayi ? formatIndonesianDate(extra.tanggalLahirBayi) : '..............'} di ${extra.tempatKelahiran || '..............'} telah lahir seorang anak bernama ${extra.namaBayi || '..............'} dari orang tua atas nama ${nama}${extra.namaPasanganOrangTua ? ` dan ${extra.namaPasanganOrangTua}` : ''}. Surat ini dibuat untuk keperluan: ${keperluan || 'pengurusan Akta Kelahiran'}.`;
      break;
    case 'kematian':
      if (extra.tanggalWafat)
        extraRows.push(['Tanggal Meninggal', formatIndonesianDate(extra.tanggalWafat)]);
      if (extra.tempatWafat) extraRows.push(['Tempat Meninggal', extra.tempatWafat]);
      if (extra.penyebabWafat) extraRows.push(['Penyebab Meninggal', extra.penyebabWafat]);
      if (extra.namaPelapor) extraRows.push(['Pelapor', extra.namaPelapor]);
      statement = `Bahwa yang bersangkutan telah meninggal dunia pada tanggal ${extra.tanggalWafat ? formatIndonesianDate(extra.tanggalWafat) : '..............'} bertempat di ${extra.tempatWafat || '..............'}${extra.penyebabWafat ? ` dikarenakan ${extra.penyebabWafat}` : ''}. Surat keterangan kematian ini diterbitkan untuk keperluan: ${keperluan || 'administrasi keluarga dan Akta Kematian'}.`;
      break;
    case 'pindah':
      if (extra.alamatTujuan) extraRows.push(['Alamat Tujuan Pindah', extra.alamatTujuan]);
      if (extra.alasanPindah) extraRows.push(['Alasan Pindah', extra.alasanPindah]);
      if (extra.jumlahPengikut) extraRows.push(['Jumlah Pengikut', extra.jumlahPengikut]);
      statement = `Warga tersebut di atas mengajukan pindah domisili dari Desa ${desa} menuju ${extra.alamatTujuan || '..............'}${extra.alasanPindah ? ` dengan alasan ${extra.alasanPindah}` : ''}. Surat pengantar ini diberikan untuk keperluan: ${keperluan || 'pengurusan dokumen pindah (SKPWNI)'}.`;
      break;
  }

  if (keteranganTambahan.trim()) {
    statement += ` ${keteranganTambahan.trim()}`;
  }

  const closing =
    'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.';

  return { intro, statement, closing, extraRows };
}

export function generateVillageLetterPdf(params: {
  jenisSurat: LetterTypeKey;
  nomorSurat: string;
  tanggalSurat: string;
  resident: Partial<Resident>;
  profile: VillageProfile;
  keperluan: string;
  extra: Record<string, string>;
  keteranganTambahan: string;
}): void {
  const { jenisSurat, nomorSurat, tanggalSurat, resident, profile, keperluan, extra, keteranganTambahan } =
    params;
  const tpl = LETTER_TEMPLATES.find((t) => t.key === jenisSurat) ?? LETTER_TEMPLATES[0];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = drawKopSurat(doc, profile);

  // Title + Underline + Nomor Surat
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text(tpl.judul, pageWidth / 2, y + 2, { align: 'center' });
  const titleW = doc.getTextWidth(tpl.judul);
  doc.setLineWidth(0.4);
  doc.line(pageWidth / 2 - titleW / 2, y + 3.2, pageWidth / 2 + titleW / 2, y + 3.2);

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Nomor : ${nomorSurat}`, pageWidth / 2, y + 8.5, { align: 'center' });

  y += 18;
  const body = buildLetterBody(jenisSurat, resident, profile, keperluan, extra, keteranganTambahan);

  // Intro paragraph
  const introLines = doc.splitTextToSize(body.intro, pageWidth - 36);
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  doc.text(introLines, 18, y);
  y += introLines.length * 5.8 + 4;

  // Identity Rows
  const fullAddr = [
    resident.alamat,
    resident.rt || resident.rw ? `RT ${resident.rt || '-'}/RW ${resident.rw || '-'}` : '',
    resident.dusun ? `Dusun ${resident.dusun}` : '',
    `Desa ${profile.namaDesa}`,
  ]
    .filter(Boolean)
    .join(', ');

  const identityRows: Array<[string, string]> = [
    ['Nama Lengkap', (resident.nama || '-').toUpperCase()],
    ['NIK', resident.nik || '-'],
    ['No. KK', resident.noKK || '-'],
    [
      'Tempat / Tgl. Lahir',
      `${resident.tempatLahir || '-'}, ${resident.tanggalLahir ? formatIndonesianDate(resident.tanggalLahir) : '-'}`,
    ],
    ['Jenis Kelamin', resident.jenisKelamin || '-'],
    ['Agama', resident.agama || '-'],
    ['Status Perkawinan', resident.statusPerkawinan || '-'],
    ['Pekerjaan', resident.pekerjaan || '-'],
    ['Kewarganegaraan', resident.kewarganegaraan || 'WNI'],
    ['Alamat', fullAddr],
    ...body.extraRows,
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 26, right: 18 },
    body: identityRows.map(([k, v]) => [k, ':', v]),
    theme: 'plain',
    styles: {
      font: 'times',
      fontSize: 10.5,
      textColor: [0, 0, 0],
      cellPadding: { top: 1.4, bottom: 1.4, left: 0.5, right: 0.5 },
    },
    columnStyles: {
      0: { cellWidth: 46 },
      1: { cellWidth: 5 },
      2: { cellWidth: 112 },
    },
    didParseCell(hookData) {
      if (hookData.row.index === 0 && hookData.column.index === 2) {
        hookData.cell.styles.fontStyle = 'bold';
      }
    },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40) + 6;

  // Statement paragraph
  const stmtLines = doc.splitTextToSize(body.statement, pageWidth - 36);
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  doc.text(stmtLines, 18, y);
  y += stmtLines.length * 5.8 + 5;

  // Closing paragraph
  const closeLines = doc.splitTextToSize(body.closing, pageWidth - 36);
  doc.text(closeLines, 18, y);
  y += closeLines.length * 5.8 + 14;

  drawSignatureBlock(doc, profile, y, tanggalSurat);

  const safeName = (resident.nama || 'Surat').replace(/[^a-zA-Z0-9]+/g, '-');
  doc.save(`${tpl.shortLabel.replace(/\s+/g, '-')}-${safeName}.pdf`);
}
