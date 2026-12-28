import type {
  AppUser,
  LetterRecord,
  Resident,
  ResidentFormData,
  SheetMetadata,
  UserRole,
  VillageProfile,
} from '../types/village';
import {
  DEFAULT_VILLAGE_PROFILE,
  LETTER_HEADERS,
  RESIDENT_HEADERS,
  SETTINGS_HEADERS,
  USER_HEADERS,
} from '../types/village';

export const TAB_PENDUDUK = 'Penduduk';
export const TAB_SURAT = 'Surat';
export const TAB_PENGATURAN = 'Pengaturan';
export const TAB_PENGGUNA = 'Pengguna';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function apiFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Permintaan gagal (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Ignore JSON parse errors
    }
    if (res.status === 401) {
      throw new SheetsApiError('Sesi Google telah berakhir. Silakan masuk kembali untuk melanjutkan.', 401);
    }
    if (res.status === 403) {
      throw new SheetsApiError(
        'Akses ditolak. Pastikan akun Google memiliki izin edit ke spreadsheet ini.',
        403
      );
    }
    if (res.status === 404) {
      throw new SheetsApiError(
        'Spreadsheet tidak ditemukan. Periksa kembali tautan atau ID Google Sheets.',
        404
      );
    }
    throw new SheetsApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

function escapeSheetName(name: string): string {
  const escaped = name.replace(/'/g, "''");
  return `'${escaped}'`;
}

function columnIndexToLetter(count: number): string {
  let num = count;
  let result = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    num = Math.floor((num - 1) / 26);
  }
  return result;
}

export async function listAppSpreadsheets(
  token: string
): Promise<Array<{ id: string; name: string; modifiedTime: string; webViewLink?: string }>> {
  const query = encodeURIComponent(
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink)');
  const data = await apiFetch<{
    files?: Array<{ id: string; name: string; modifiedTime: string; webViewLink?: string }>;
  }>(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime%20desc&pageSize=25&fields=${fields}`,
    token
  );
  return data.files ?? [];
}

export async function inspectSpreadsheet(
  token: string,
  spreadsheetId: string
): Promise<SheetMetadata> {
  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title,gridProperties))'
  );
  const raw = await apiFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=${fields}`, token);

  return {
    spreadsheetId: raw.spreadsheetId,
    title: raw.properties?.title || 'Spreadsheet Tanpa Judul',
    url: raw.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${raw.spreadsheetId}`,
    tabs: (raw.sheets ?? []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function createVillageSpreadsheet(
  token: string,
  title: string,
  profile: VillageProfile = DEFAULT_VILLAGE_PROFILE
): Promise<SheetMetadata> {
  const created = await apiFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title,
        locale: 'id_ID',
      },
      sheets: [
        {
          properties: {
            title: TAB_PENDUDUK,
            gridProperties: { frozenRowCount: 1, rowCount: 1000, columnCount: RESIDENT_HEADERS.length },
          },
        },
        {
          properties: {
            title: TAB_SURAT,
            gridProperties: { frozenRowCount: 1, rowCount: 1000, columnCount: LETTER_HEADERS.length },
          },
        },
        {
          properties: {
            title: TAB_PENGATURAN,
            gridProperties: { frozenRowCount: 1, rowCount: 50, columnCount: 2 },
          },
        },
        {
          properties: {
            title: TAB_PENGGUNA,
            gridProperties: { frozenRowCount: 1, rowCount: 200, columnCount: USER_HEADERS.length },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const settingsRows = profileToRows(profile);

  // Write headers and initial settings
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `${escapeSheetName(TAB_PENDUDUK)}!A1:${columnIndexToLetter(RESIDENT_HEADERS.length)}1`,
            values: [Array.from(RESIDENT_HEADERS)],
          },
          {
            range: `${escapeSheetName(TAB_SURAT)}!A1:${columnIndexToLetter(LETTER_HEADERS.length)}1`,
            values: [Array.from(LETTER_HEADERS)],
          },
          {
            range: `${escapeSheetName(TAB_PENGATURAN)}!A1:B${settingsRows.length + 1}`,
            values: [Array.from(SETTINGS_HEADERS), ...settingsRows],
          },
          {
            range: `${escapeSheetName(TAB_PENGGUNA)}!A1:${columnIndexToLetter(USER_HEADERS.length)}1`,
            values: [Array.from(USER_HEADERS)],
          },
        ],
      }),
    }
  );

  // Style header rows with civic forest emerald background and white bold text
  const headerRequests = created.sheets.map((sheet) => ({
    repeatCell: {
      range: {
        sheetId: sheet.properties.sheetId,
        startRowIndex: 0,
        endRowIndex: 1,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.106, green: 0.369, blue: 0.259 }, // #1B5E42
          textFormat: {
            foregroundColor: { red: 1, green: 1, blue: 1 },
            bold: true,
            fontSize: 10,
          },
          verticalAlignment: 'MIDDLE',
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
    },
  }));

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ requests: headerRequests }),
    }
  );

  return inspectSpreadsheet(token, spreadsheetId);
}

export async function ensureRequiredTabs(
  token: string,
  metadata: SheetMetadata
): Promise<SheetMetadata> {
  const existingNames = new Set(metadata.tabs.map((t) => t.title));
  const missing: Array<{ title: string; headers: readonly string[] }> = [];

  if (!existingNames.has(TAB_PENDUDUK)) {
    missing.push({ title: TAB_PENDUDUK, headers: RESIDENT_HEADERS });
  }
  if (!existingNames.has(TAB_SURAT)) {
    missing.push({ title: TAB_SURAT, headers: LETTER_HEADERS });
  }
  if (!existingNames.has(TAB_PENGATURAN)) {
    missing.push({ title: TAB_PENGATURAN, headers: SETTINGS_HEADERS });
  }
  if (!existingNames.has(TAB_PENGGUNA)) {
    missing.push({ title: TAB_PENGGUNA, headers: USER_HEADERS });
  }

  if (missing.length === 0) {
    return metadata;
  }

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${metadata.spreadsheetId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: missing.map((tab) => ({
          addSheet: {
            properties: {
              title: tab.title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    }
  );

  const dataUpdates = missing.map((tab) => {
    if (tab.title === TAB_PENGATURAN) {
      const rows = profileToRows(DEFAULT_VILLAGE_PROFILE);
      return {
        range: `${escapeSheetName(tab.title)}!A1:B${rows.length + 1}`,
        values: [Array.from(SETTINGS_HEADERS), ...rows],
      };
    }
    return {
      range: `${escapeSheetName(tab.title)}!A1:${columnIndexToLetter(tab.headers.length)}1`,
      values: [Array.from(tab.headers)],
    };
  });

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${metadata.spreadsheetId}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: dataUpdates,
      }),
    }
  );

  return inspectSpreadsheet(token, metadata.spreadsheetId);
}

function residentToRow(r: ResidentFormData): string[] {
  // Prefix NIK/NoKK/NoTelepon with single quote so Google Sheets stores them as text and preserves leading zeros
  const asText = (v: string) => {
    const clean = (v || '').trim();
    return clean ? `'${clean}` : '';
  };
  return [
    asText(r.nik),
    asText(r.noKK),
    (r.nama || '').trim(),
    (r.tempatLahir || '').trim(),
    (r.tanggalLahir || '').trim(),
    (r.jenisKelamin || '').trim(),
    (r.agama || '').trim(),
    (r.statusPerkawinan || '').trim(),
    (r.pendidikan || '').trim(),
    (r.pekerjaan || '').trim(),
    (r.golonganDarah || '').trim(),
    (r.hubunganKeluarga || '').trim(),
    (r.namaAyah || '').trim(),
    (r.namaIbu || '').trim(),
    (r.kewarganegaraan || 'WNI').trim(),
    (r.alamat || '').trim(),
    asText(r.rt),
    asText(r.rw),
    (r.dusun || '').trim(),
    (r.statusKependudukan || 'Tetap').trim(),
    asText(r.noTelepon),
    (r.tanggalInput || new Date().toISOString().slice(0, 10)).trim(),
    (r.catatan || '').trim(),
  ];
}

function rowToResident(row: string[], rowIndex: number): Resident {
  const get = (idx: number) => (row[idx] ?? '').toString().trim();
  const genderRaw = get(5).toLowerCase();
  let jenisKelamin: Resident['jenisKelamin'] = '';
  if (genderRaw.startsWith('l') || genderRaw === 'pria') {
    jenisKelamin = 'Laki-Laki';
  } else if (genderRaw.startsWith('p') || genderRaw === 'wanita') {
    jenisKelamin = 'Perempuan';
  }

  return {
    id: `row-${rowIndex}`,
    rowIndex,
    nik: get(0),
    noKK: get(1),
    nama: get(2),
    tempatLahir: get(3),
    tanggalLahir: get(4),
    jenisKelamin,
    agama: get(6),
    statusPerkawinan: get(7),
    pendidikan: get(8),
    pekerjaan: get(9),
    golonganDarah: get(10),
    hubunganKeluarga: get(11),
    namaAyah: get(12),
    namaIbu: get(13),
    kewarganegaraan: get(14) || 'WNI',
    alamat: get(15),
    rt: get(16),
    rw: get(17),
    dusun: get(18),
    statusKependudukan: get(19) || 'Tetap',
    noTelepon: get(20),
    tanggalInput: get(21),
    catatan: get(22),
  };
}

function letterToRow(l: Omit<LetterRecord, 'id' | 'rowIndex'>): string[] {
  const asText = (v: string) => {
    const clean = (v || '').trim();
    return clean ? `'${clean}` : '';
  };
  return [
    l.nomorSurat.trim(),
    l.jenisSurat,
    l.judulSurat,
    l.tanggalSurat,
    asText(l.nik),
    l.namaPenduduk,
    l.keperluan,
    l.keteranganTambahan,
    l.dataKhususJson,
    l.penandatangan,
    l.jabatanPenandatangan,
    l.status || 'Diterbitkan',
  ];
}

function rowToLetter(row: string[], rowIndex: number): LetterRecord {
  const get = (idx: number) => (row[idx] ?? '').toString().trim();
  return {
    id: `letter-${rowIndex}`,
    rowIndex,
    nomorSurat: get(0),
    jenisSurat: (get(1) || 'domisili') as LetterRecord['jenisSurat'],
    judulSurat: get(2),
    tanggalSurat: get(3),
    nik: get(4),
    namaPenduduk: get(5),
    keperluan: get(6),
    keteranganTambahan: get(7),
    dataKhususJson: get(8),
    penandatangan: get(9),
    jabatanPenandatangan: get(10),
    status: get(11) || 'Diterbitkan',
  };
}

function profileToRows(p: VillageProfile): string[][] {
  return [
    ['namaDesa', p.namaDesa],
    ['kodeDesa', p.kodeDesa],
    ['kecamatan', p.kecamatan],
    ['kabupaten', p.kabupaten],
    ['provinsi', p.provinsi],
    ['alamatKantor', p.alamatKantor],
    ['kodePos', p.kodePos],
    ['telepon', p.telepon ? `'${p.telepon}` : ''],
    ['email', p.email],
    ['namaKepalaDesa', p.namaKepalaDesa],
    ['nipKepalaDesa', p.nipKepalaDesa ? `'${p.nipKepalaDesa}` : ''],
    ['jabatanKepalaDesa', p.jabatanKepalaDesa],
    ['namaSekretarisDesa', p.namaSekretarisDesa],
    ['nipSekretarisDesa', p.nipSekretarisDesa ? `'${p.nipSekretarisDesa}` : ''],
    ['logoDataUrl', p.logoDataUrl || ''],
  ];
}

function rowsToProfile(rows: string[][]): VillageProfile {
  const map = new Map<string, string>();
  for (const row of rows) {
    const key = (row[0] ?? '').toString().trim();
    const val = (row[1] ?? '').toString().trim();
    if (key) map.set(key, val);
  }
  return {
    namaDesa: map.get('namaDesa') ?? DEFAULT_VILLAGE_PROFILE.namaDesa,
    kodeDesa: map.get('kodeDesa') ?? DEFAULT_VILLAGE_PROFILE.kodeDesa,
    kecamatan: map.get('kecamatan') ?? DEFAULT_VILLAGE_PROFILE.kecamatan,
    kabupaten: map.get('kabupaten') ?? DEFAULT_VILLAGE_PROFILE.kabupaten,
    provinsi: map.get('provinsi') ?? DEFAULT_VILLAGE_PROFILE.provinsi,
    alamatKantor: map.get('alamatKantor') ?? DEFAULT_VILLAGE_PROFILE.alamatKantor,
    kodePos: map.get('kodePos') ?? DEFAULT_VILLAGE_PROFILE.kodePos,
    telepon: map.get('telepon') ?? DEFAULT_VILLAGE_PROFILE.telepon,
    email: map.get('email') ?? DEFAULT_VILLAGE_PROFILE.email,
    namaKepalaDesa: map.get('namaKepalaDesa') ?? DEFAULT_VILLAGE_PROFILE.namaKepalaDesa,
    nipKepalaDesa: map.get('nipKepalaDesa') ?? DEFAULT_VILLAGE_PROFILE.nipKepalaDesa,
    jabatanKepalaDesa: map.get('jabatanKepalaDesa') ?? DEFAULT_VILLAGE_PROFILE.jabatanKepalaDesa,
    namaSekretarisDesa: map.get('namaSekretarisDesa') ?? DEFAULT_VILLAGE_PROFILE.namaSekretarisDesa,
    nipSekretarisDesa: map.get('nipSekretarisDesa') ?? DEFAULT_VILLAGE_PROFILE.nipSekretarisDesa,
    logoDataUrl: map.get('logoDataUrl') ?? '',
  };
}

function userToRow(u: Omit<AppUser, 'rowIndex'>): string[] {
  const asText = (v: string) => {
    const clean = (v || '').trim();
    return clean ? `'${clean}` : '';
  };
  return [
    u.id,
    u.username.trim().toLowerCase(),
    u.passwordHash,
    u.salt,
    u.namaLengkap.trim(),
    u.role,
    u.dusun.trim(),
    asText(u.rt),
    asText(u.rw),
    u.status || 'Aktif',
    u.tanggalDibuat || new Date().toISOString().slice(0, 10),
  ];
}

function rowToUser(row: string[], rowIndex: number): AppUser {
  const get = (idx: number) => (row[idx] ?? '').toString().trim();
  const rawRole = get(5).toLowerCase();
  const role: UserRole =
    rawRole === 'admin' ? 'admin' : rawRole === 'kadus' ? 'kadus' : 'rt';
  return {
    id: get(0) || `user-${rowIndex}`,
    rowIndex,
    username: get(1).toLowerCase(),
    passwordHash: get(2),
    salt: get(3),
    namaLengkap: get(4),
    role,
    dusun: get(6),
    rt: get(7),
    rw: get(8),
    status: get(9) === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    tanggalDibuat: get(10),
  };
}

export async function readAllVillageData(
  token: string,
  spreadsheetId: string,
  residentTab: string = TAB_PENDUDUK,
  letterTab: string = TAB_SURAT,
  settingsTab: string = TAB_PENGATURAN,
  usersTab: string = TAB_PENGGUNA
): Promise<{
  residents: Resident[];
  letters: LetterRecord[];
  profile: VillageProfile;
  users: AppUser[];
}> {
  const ranges = [
    `${escapeSheetName(residentTab)}!A1:W`,
    `${escapeSheetName(letterTab)}!A1:L`,
    `${escapeSheetName(settingsTab)}!A1:B50`,
    `${escapeSheetName(usersTab)}!A1:K`,
  ]
    .map((r) => `ranges=${encodeURIComponent(r)}`)
    .join('&');

  const res = await apiFetch<{
    valueRanges?: Array<{ values?: string[][] }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${ranges}&valueRenderOption=FORMATTED_VALUE`,
    token
  );

  const vRanges = res.valueRanges ?? [];
  const residentValues = vRanges[0]?.values ?? [];
  const letterValues = vRanges[1]?.values ?? [];
  const settingsValues = vRanges[2]?.values ?? [];
  const userValues = vRanges[3]?.values ?? [];

  const residents: Resident[] = [];
  for (let i = 1; i < residentValues.length; i++) {
    const row = residentValues[i];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;
    residents.push(rowToResident(row, i + 1));
  }

  const letters: LetterRecord[] = [];
  for (let i = 1; i < letterValues.length; i++) {
    const row = letterValues[i];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;
    letters.push(rowToLetter(row, i + 1));
  }

  const users: AppUser[] = [];
  for (let i = 1; i < userValues.length; i++) {
    const row = userValues[i];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;
    users.push(rowToUser(row, i + 1));
  }

  const profile = settingsValues.length > 1
    ? rowsToProfile(settingsValues.slice(1))
    : DEFAULT_VILLAGE_PROFILE;

  return { residents, letters, profile, users };
}

export async function appendResidents(
  token: string,
  spreadsheetId: string,
  tabName: string,
  items: ResidentFormData[]
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A:W`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: items.map(residentToRow),
      }),
    }
  );
}

export async function updateResidentRow(
  token: string,
  spreadsheetId: string,
  tabName: string,
  rowIndex: number,
  data: ResidentFormData
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A${rowIndex}:W${rowIndex}`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [residentToRow(data)],
      }),
    }
  );
}

export async function deleteSheetRows(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowIndices: number[]
): Promise<void> {
  if (rowIndices.length === 0) return;
  // Sort descending so deleting bottom rows does not shift upper row indices
  const sortedDesc = Array.from(new Set(rowIndices)).sort((a, b) => b - a);
  const requests = sortedDesc.map((rowIndex) => ({
    deleteDimension: {
      range: {
        sheetId,
        dimension: 'ROWS',
        startIndex: rowIndex - 1,
        endIndex: rowIndex,
      },
    },
  }));

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );
}

export async function appendLetterRecord(
  token: string,
  spreadsheetId: string,
  tabName: string,
  letter: Omit<LetterRecord, 'id' | 'rowIndex'>
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A:L`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [letterToRow(letter)],
      }),
    }
  );
}

export async function updateLetterRow(
  token: string,
  spreadsheetId: string,
  tabName: string,
  rowIndex: number,
  letter: Omit<LetterRecord, 'id' | 'rowIndex'>
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A${rowIndex}:L${rowIndex}`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [letterToRow(letter)],
      }),
    }
  );
}

export async function saveVillageProfile(
  token: string,
  spreadsheetId: string,
  tabName: string,
  profile: VillageProfile
): Promise<void> {
  const rows = profileToRows(profile);
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A1:B${rows.length + 1}`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [Array.from(SETTINGS_HEADERS), ...rows],
      }),
    }
  );
}

export async function appendUserRecord(
  token: string,
  spreadsheetId: string,
  tabName: string,
  user: Omit<AppUser, 'rowIndex'>
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A:K`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [userToRow(user)],
      }),
    }
  );
}

export async function updateUserRow(
  token: string,
  spreadsheetId: string,
  tabName: string,
  rowIndex: number,
  user: Omit<AppUser, 'rowIndex'>
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(tabName)}!A${rowIndex}:K${rowIndex}`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [userToRow(user)],
      }),
    }
  );
}
