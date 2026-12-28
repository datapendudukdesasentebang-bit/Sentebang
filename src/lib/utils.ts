import * as XLSX from 'xlsx';
import type { FilterState, LetterRecord, Resident } from '../types/village';
import { AGE_GROUPS, RESIDENT_HEADERS } from '../types/village';

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function calculateAge(tanggalLahir: string): number | null {
  if (!tanggalLahir) return null;
  const match = tanggalLahir.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (!Number.isFinite(year) || year < 1900 || year > new Date().getFullYear()) return null;

  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() - month;
  if (m < 0 || (m === 0 && today.getDate() < day)) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function getAgeGroupKey(tanggalLahir: string): string {
  const age = calculateAge(tanggalLahir);
  if (age === null) return 'unknown';
  const group = AGE_GROUPS.find((g) => age >= g.min && age <= g.max);
  return group ? group.key : 'unknown';
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function formatIndonesianDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = INDONESIAN_MONTHS[monthIdx];
  if (!monthName) return isoDate;
  return `${day} ${monthName} ${year}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('id-ID').format(n);
}

export function formatPercent(part: number, total: number): string {
  if (total === 0) return '0%';
  return `${((part / total) * 100).toFixed(1).replace('.', ',')}%`;
}

export function generateNextLetterNumber(
  code: string,
  kodeDesa: string,
  existingLetters: LetterRecord[],
  isoDate: string = new Date().toISOString().slice(0, 10)
): string {
  const d = new Date(isoDate || Date.now());
  const year = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  const monthIdx = Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  const roman = ROMAN_MONTHS[monthIdx] || 'I';

  const sameYearCount = existingLetters.filter((l) => l.nomorSurat.endsWith(`/${year}`)).length;
  const seq = String(sameYearCount + 1).padStart(3, '0');
  const shortDesa = kodeDesa ? kodeDesa.replace(/\./g, '').slice(-4) : 'DS';
  return `${code}/${seq}/DS-${shortDesa}/${roman}/${year}`;
}

/**
 * Extract birth date and gender hint from a standard 16-digit Indonesian NIK.
 * Digits 7-12: DDMMYY (for females, DD is +40).
 */
export function parseNikHint(nik: string): {
  tanggalLahir?: string;
  jenisKelamin?: 'Laki-Laki' | 'Perempuan';
} | null {
  const clean = nik.replace(/\D/g, '');
  if (clean.length !== 16) return null;

  let day = Number(clean.slice(6, 8));
  const month = Number(clean.slice(8, 10));
  const yy = Number(clean.slice(10, 12));

  let jenisKelamin: 'Laki-Laki' | 'Perempuan' = 'Laki-Laki';
  if (day > 40) {
    day -= 40;
    jenisKelamin = 'Perempuan';
  }

  if (day < 1 || day > 31 || month < 1 || month > 12) {
    return null;
  }

  const currentYY = new Date().getFullYear() % 100;
  const fullYear = yy > currentYY ? 1900 + yy : 2000 + yy;
  const tanggalLahir = `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { tanggalLahir, jenisKelamin };
}

export function filterResidents(residents: Resident[], filters: FilterState): Resident[] {
  const q = filters.search.trim().toLowerCase();

  return residents.filter((r) => {
    if (q) {
      const haystack = [
        r.nik,
        r.noKK,
        r.nama,
        r.alamat,
        r.dusun,
        r.pekerjaan,
        r.tempatLahir,
        r.noTelepon,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filters.jenisKelamin !== 'all' && r.jenisKelamin !== filters.jenisKelamin) return false;
    if (filters.dusun !== 'all' && (r.dusun || 'Belum Diisi') !== filters.dusun) return false;
    if (filters.rt !== 'all' && (r.rt || 'Belum Diisi') !== filters.rt) return false;
    if (filters.agama !== 'all' && (r.agama || 'Belum Diisi') !== filters.agama) return false;
    if (filters.statusPerkawinan !== 'all' && (r.statusPerkawinan || 'Belum Diisi') !== filters.statusPerkawinan)
      return false;
    if (filters.pendidikan !== 'all' && (r.pendidikan || 'Belum Diisi') !== filters.pendidikan)
      return false;
    if (filters.statusKependudukan !== 'all' && (r.statusKependudukan || 'Tetap') !== filters.statusKependudukan)
      return false;
    if (filters.kelompokUsia !== 'all' && getAgeGroupKey(r.tanggalLahir) !== filters.kelompokUsia)
      return false;

    return true;
  });
}

export function hasActiveFilters(filters: FilterState): boolean {
  return (
    Boolean(filters.search.trim()) ||
    filters.jenisKelamin !== 'all' ||
    filters.dusun !== 'all' ||
    filters.rt !== 'all' ||
    filters.agama !== 'all' ||
    filters.statusPerkawinan !== 'all' ||
    filters.pendidikan !== 'all' ||
    filters.statusKependudukan !== 'all' ||
    filters.kelompokUsia !== 'all'
  );
}

export function describeActiveFilters(filters: FilterState): string {
  const parts: string[] = [];
  if (filters.search.trim()) parts.push(`Pencarian: "${filters.search.trim()}"`);
  if (filters.jenisKelamin !== 'all') parts.push(`JK: ${filters.jenisKelamin}`);
  if (filters.dusun !== 'all') parts.push(`Dusun: ${filters.dusun}`);
  if (filters.rt !== 'all') parts.push(`RT: ${filters.rt}`);
  if (filters.agama !== 'all') parts.push(`Agama: ${filters.agama}`);
  if (filters.statusPerkawinan !== 'all') parts.push(`Status Kawin: ${filters.statusPerkawinan}`);
  if (filters.pendidikan !== 'all') parts.push(`Pendidikan: ${filters.pendidikan}`);
  if (filters.statusKependudukan !== 'all') parts.push(`Status: ${filters.statusKependudukan}`);
  if (filters.kelompokUsia !== 'all') {
    const grp = AGE_GROUPS.find((g) => g.key === filters.kelompokUsia);
    if (grp) parts.push(`Usia: ${grp.label}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Semua Data Penduduk';
}

export function formatResidentRowForExport(r: Resident): Record<string, string> {
  return {
    NIK: r.nik,
    'No KK': r.noKK,
    'Nama Lengkap': r.nama,
    'Tempat Lahir': r.tempatLahir,
    'Tanggal Lahir': r.tanggalLahir,
    'Jenis Kelamin': r.jenisKelamin,
    Agama: r.agama,
    'Status Perkawinan': r.statusPerkawinan,
    'Pendidikan Terakhir': r.pendidikan,
    Pekerjaan: r.pekerjaan,
    'Golongan Darah': r.golonganDarah,
    'Hubungan Keluarga': r.hubunganKeluarga,
    'Nama Ayah': r.namaAyah,
    'Nama Ibu': r.namaIbu,
    Kewarganegaraan: r.kewarganegaraan,
    Alamat: r.alamat,
    RT: r.rt,
    RW: r.rw,
    Dusun: r.dusun,
    'Status Kependudukan': r.statusKependudukan,
    'No Telepon': r.noTelepon,
    'Tanggal Input': r.tanggalInput,
    Catatan: r.catatan,
  };
}

export function exportResidentsToCsv(residents: Resident[], fileName: string): void {
  const escapeCsv = (val: string) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = [
    RESIDENT_HEADERS.join(','),
    ...residents.map((r) => {
      const obj = formatResidentRowForExport(r);
      return RESIDENT_HEADERS.map((h) => {
        const val = obj[h] ?? '';
        // Prefix long digit strings with ="..." so Excel never turns NIK/NoKK into scientific notation
        if ((h === 'NIK' || h === 'No KK' || h === 'No Telepon') && val) {
          return `="${val.replace(/"/g, '""')}"`;
        }
        return escapeCsv(val);
      }).join(',');
    }),
  ];

  // UTF-8 BOM for proper Excel compatibility
  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${fileName}.csv`);
}

export function exportResidentsToExcel(residents: Resident[], fileName: string): void {
  const data = residents.map(formatResidentRowForExport);
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Penduduk');
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

export function exportResidentsToJson(residents: Resident[], fileName: string): void {
  const blob = new Blob([JSON.stringify(residents, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, `${fileName}.json`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function computeDemographics(residents: Resident[]) {
  const total = residents.length;
  const male = residents.filter((r) => r.jenisKelamin === 'Laki-Laki').length;
  const female = residents.filter((r) => r.jenisKelamin === 'Perempuan').length;
  const kkSet = new Set(residents.map((r) => r.noKK).filter(Boolean));
  const kkCount = kkSet.size;
  const headOfFamilyCount = residents.filter(
    (r) => r.hubunganKeluarga.toLowerCase() === 'kepala keluarga'
  ).length;

  const countBy = (fn: (r: Resident) => string) => {
    const map = new Map<string, number>();
    for (const r of residents) {
      const k = fn(r).trim() || 'Belum Diisi';
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  };

  const ageDistribution = AGE_GROUPS.map((g) => {
    const inGroup = residents.filter((r) => {
      const age = calculateAge(r.tanggalLahir);
      return age !== null && age >= g.min && age <= g.max;
    });
    return {
      key: g.key,
      name: g.label.split(' (')[0],
      label: g.label,
      total: inGroup.length,
      laki: inGroup.filter((r) => r.jenisKelamin === 'Laki-Laki').length,
      perempuan: inGroup.filter((r) => r.jenisKelamin === 'Perempuan').length,
    };
  });

  const dusunBreakdown = countBy((r) => r.dusun);
  const pendidikanBreakdown = countBy((r) => r.pendidikan);
  const agamaBreakdown = countBy((r) => r.agama);
  const kawinBreakdown = countBy((r) => r.statusPerkawinan);
  const pekerjaanBreakdown = countBy((r) => r.pekerjaan).slice(0, 10);
  const statusBreakdown = countBy((r) => r.statusKependudukan || 'Tetap');
  const uniqueDusuns = dusunBreakdown
    .map((d) => d.name)
    .filter((name) => name !== 'Belum Diisi');

  const rtRwBreakdown = countBy((r) =>
    r.rt || r.rw ? `RT ${r.rt || '-'}/RW ${r.rw || '-'}` : 'Belum Diisi'
  );

  return {
    total,
    male,
    female,
    kkCount: kkCount || headOfFamilyCount,
    headOfFamilyCount,
    ageDistribution,
    dusunBreakdown,
    pendidikanBreakdown,
    agamaBreakdown,
    kawinBreakdown,
    pekerjaanBreakdown,
    statusBreakdown,
    uniqueDusuns,
    rtRwBreakdown,
  };
}

export function normalizeNik(nik?: string): string {
  return (nik || '').replace(/\D/g, '');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Resize and compress a custom Kop Surat logo image so the resulting Data URL
 * always fits safely under Google Sheets' 50,000-character cell limit.
 */
export function compressLogoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar logo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar logo tidak didukung.'));
      img.onload = () => {
        const tryEncode = (maxDim: number, mime: string, quality?: number): string => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          if (mime === 'image/jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
          }
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL(mime, quality);
        };

        // Prefer PNG for crisp transparent crests if small enough for a Sheet cell
        let dataUrl = tryEncode(180, 'image/png');
        if (dataUrl.length > 44000) dataUrl = tryEncode(140, 'image/png');
        if (dataUrl.length > 44000) dataUrl = tryEncode(180, 'image/webp', 0.85);
        if (dataUrl.length > 44000) dataUrl = tryEncode(160, 'image/jpeg', 0.82);
        if (dataUrl.length > 44000) dataUrl = tryEncode(128, 'image/jpeg', 0.7);

        if (!dataUrl || dataUrl.length > 48000) {
          reject(
            new Error(
              'Ukuran berkas logo masih terlalu besar setelah dikompresi. Gunakan gambar PNG/JPG yang lebih sederhana.'
            )
          );
          return;
        }
        resolve(dataUrl);
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

export interface RegionStatRow {
  key: string;
  dusun: string;
  rt: string;
  rw: string;
  kk: number;
  laki: number;
  perempuan: number;
  total: number;
}

export function computeDusunDetailedStats(residents: Resident[]): RegionStatRow[] {
  const map = new Map<string, { kkSet: Set<string>; laki: number; perempuan: number; total: number }>();

  for (const r of residents) {
    const dusun = r.dusun?.trim() || 'Belum Diisi';
    if (!map.has(dusun)) {
      map.set(dusun, { kkSet: new Set(), laki: 0, perempuan: 0, total: 0 });
    }
    const bucket = map.get(dusun)!;
    bucket.total += 1;
    if (r.jenisKelamin === 'Laki-Laki') bucket.laki += 1;
    else if (r.jenisKelamin === 'Perempuan') bucket.perempuan += 1;
    if (r.noKK?.trim()) bucket.kkSet.add(r.noKK.trim());
  }

  return Array.from(map.entries())
    .map(([dusun, b]) => ({
      key: dusun,
      dusun,
      rt: '',
      rw: '',
      kk: b.kkSet.size,
      laki: b.laki,
      perempuan: b.perempuan,
      total: b.total,
    }))
    .sort((a, b) => b.total - a.total || a.dusun.localeCompare(b.dusun, 'id'));
}

export function computeRtDetailedStats(residents: Resident[]): RegionStatRow[] {
  const map = new Map<
    string,
    { dusun: string; rt: string; rw: string; kkSet: Set<string>; laki: number; perempuan: number; total: number }
  >();

  for (const r of residents) {
    const dusun = r.dusun?.trim() || 'Belum Diisi';
    const rt = r.rt?.trim() || '-';
    const rw = r.rw?.trim() || '-';
    const key = `${dusun}__${rt}__${rw}`;
    if (!map.has(key)) {
      map.set(key, { dusun, rt, rw, kkSet: new Set(), laki: 0, perempuan: 0, total: 0 });
    }
    const bucket = map.get(key)!;
    bucket.total += 1;
    if (r.jenisKelamin === 'Laki-Laki') bucket.laki += 1;
    else if (r.jenisKelamin === 'Perempuan') bucket.perempuan += 1;
    if (r.noKK?.trim()) bucket.kkSet.add(r.noKK.trim());
  }

  return Array.from(map.entries())
    .map(([key, b]) => ({
      key,
      dusun: b.dusun,
      rt: b.rt,
      rw: b.rw,
      kk: b.kkSet.size,
      laki: b.laki,
      perempuan: b.perempuan,
      total: b.total,
    }))
    .sort(
      (a, b) =>
        a.dusun.localeCompare(b.dusun, 'id') ||
        a.rw.localeCompare(b.rw, 'id', { numeric: true }) ||
        a.rt.localeCompare(b.rt, 'id', { numeric: true })
    );
}
