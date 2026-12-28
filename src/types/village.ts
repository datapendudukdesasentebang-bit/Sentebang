export interface Resident {
  id: string;
  rowIndex: number; // 1-based row number in Google Sheet (data starts at row 2)
  nik: string;
  noKK: string;
  nama: string;
  tempatLahir: string;
  tanggalLahir: string; // YYYY-MM-DD
  jenisKelamin: 'Laki-Laki' | 'Perempuan' | '';
  agama: string;
  statusPerkawinan: string;
  pendidikan: string;
  pekerjaan: string;
  golonganDarah: string;
  hubunganKeluarga: string;
  namaAyah: string;
  namaIbu: string;
  kewarganegaraan: string;
  alamat: string;
  rt: string;
  rw: string;
  dusun: string;
  statusKependudukan: 'Tetap' | 'Pendatang' | 'Pindah' | 'Meninggal' | string;
  noTelepon: string;
  tanggalInput: string;
  catatan: string;
}

export type ResidentFormData = Omit<Resident, 'id' | 'rowIndex'>;

export interface LetterRecord {
  id: string;
  rowIndex: number;
  nomorSurat: string;
  jenisSurat: LetterTypeKey;
  judulSurat: string;
  tanggalSurat: string; // YYYY-MM-DD
  nik: string;
  namaPenduduk: string;
  keperluan: string;
  keteranganTambahan: string;
  dataKhususJson: string;
  penandatangan: string;
  jabatanPenandatangan: string;
  status: 'Diterbitkan' | 'Arsip' | 'Dibatalkan' | string;
}

export interface VillageProfile {
  namaDesa: string;
  kodeDesa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  alamatKantor: string;
  kodePos: string;
  telepon: string;
  email: string;
  namaKepalaDesa: string;
  nipKepalaDesa: string;
  jabatanKepalaDesa: string;
  namaSekretarisDesa: string;
  nipSekretarisDesa: string;
  logoDataUrl?: string;
}

export interface SheetMetadata {
  spreadsheetId: string;
  title: string;
  url: string;
  tabs: Array<{
    sheetId: number;
    title: string;
    rowCount: number;
    columnCount: number;
  }>;
}

export interface FilterState {
  search: string;
  jenisKelamin: string;
  dusun: string;
  rt: string;
  agama: string;
  statusPerkawinan: string;
  pendidikan: string;
  statusKependudukan: string;
  kelompokUsia: string;
}

export type UserRole = 'admin' | 'kadus' | 'rt';

export interface AppUser {
  id: string;
  rowIndex: number;
  username: string;
  passwordHash: string;
  salt: string;
  namaLengkap: string;
  role: UserRole;
  dusun: string;
  rt: string;
  rw: string;
  status: 'Aktif' | 'Nonaktif';
  tanggalDibuat: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin Desa',
  kadus: 'Kepala Dusun',
  rt: 'Ketua RT',
};

export const USER_HEADERS = [
  'ID',
  'Username',
  'Password Hash',
  'Salt',
  'Nama Lengkap',
  'Peran',
  'Dusun',
  'RT',
  'RW',
  'Status',
  'Tanggal Dibuat',
] as const;

export type LetterTypeKey =
  | 'domisili'
  | 'usaha'
  | 'sktm'
  | 'skck'
  | 'kelahiran'
  | 'kematian'
  | 'pengantar_ktp_kk'
  | 'belum_menikah'
  | 'nikah_n1'
  | 'pindah';

export interface LetterTemplateMeta {
  key: LetterTypeKey;
  code: string;
  judul: string;
  shortLabel: string;
  description: string;
  defaultKeperluan: string;
  extraFields: Array<{
    key: string;
    label: string;
    placeholder: string;
    type?: 'text' | 'textarea' | 'date';
  }>;
}

export const RESIDENT_HEADERS = [
  'NIK',
  'No KK',
  'Nama Lengkap',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Jenis Kelamin',
  'Agama',
  'Status Perkawinan',
  'Pendidikan Terakhir',
  'Pekerjaan',
  'Golongan Darah',
  'Hubungan Keluarga',
  'Nama Ayah',
  'Nama Ibu',
  'Kewarganegaraan',
  'Alamat',
  'RT',
  'RW',
  'Dusun',
  'Status Kependudukan',
  'No Telepon',
  'Tanggal Input',
  'Catatan',
] as const;

export const LETTER_HEADERS = [
  'Nomor Surat',
  'Jenis Surat',
  'Judul Surat',
  'Tanggal Surat',
  'NIK',
  'Nama Penduduk',
  'Keperluan',
  'Keterangan Tambahan',
  'Data Khusus JSON',
  'Penandatangan',
  'Jabatan Penandatangan',
  'Status',
] as const;

export const SETTINGS_HEADERS = ['Kunci', 'Nilai'] as const;

export const DEFAULT_VILLAGE_PROFILE: VillageProfile = {
  namaDesa: 'Sentebang',
  kodeDesa: '61.01.07.2005',
  kecamatan: 'Jawai',
  kabupaten: 'Sambas',
  provinsi: 'Kalimantan Barat',
  alamatKantor: 'Jl. Raya Sentebang No. 01, Desa Sentebang',
  kodePos: '79454',
  telepon: '',
  email: 'datapendudukdesasentebang@gmail.com',
  namaKepalaDesa: 'Nama Kepala Desa',
  nipKepalaDesa: '',
  jabatanKepalaDesa: 'Kepala Desa Sentebang',
  namaSekretarisDesa: 'Nama Sekretaris Desa',
  nipSekretarisDesa: '',
  logoDataUrl: '',
};

export const AGAMA_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
  'Kepercayaan Lainnya',
];

export const STATUS_PERKAWINAN_OPTIONS = [
  'Belum Kawin',
  'Kawin',
  'Cerai Hidup',
  'Cerai Mati',
];

export const PENDIDIKAN_OPTIONS = [
  'Tidak/Belum Sekolah',
  'Belum Tamat SD/Sederajat',
  'Tamat SD/Sederajat',
  'SLTP/Sederajat',
  'SLTA/Sederajat',
  'Diploma I/II',
  'Akademi/Diploma III/S.Muda',
  'Diploma IV/Strata I',
  'Strata II',
  'Strata III',
];

export const GOLONGAN_DARAH_OPTIONS = ['A', 'B', 'AB', 'O', 'Tidak Tahu'];

export const HUBUNGAN_KELUARGA_OPTIONS = [
  'Kepala Keluarga',
  'Suami',
  'Istri',
  'Anak',
  'Menantu',
  'Cucu',
  'Orang Tua',
  'Mertua',
  'Famili Lain',
  'Pembantu',
  'Lainnya',
];

export const STATUS_KEPENDUDUKAN_OPTIONS = [
  'Tetap',
  'Pendatang',
  'Pindah',
  'Meninggal',
];

export const AGE_GROUPS = [
  { key: 'balita', label: 'Balita (0–4 thn)', min: 0, max: 4 },
  { key: 'anak', label: 'Anak (5–11 thn)', min: 5, max: 11 },
  { key: 'remaja', label: 'Remaja (12–17 thn)', min: 12, max: 17 },
  { key: 'dewasa_muda', label: 'Dewasa Muda (18–25 thn)', min: 18, max: 25 },
  { key: 'produktif', label: 'Produktif (26–45 thn)', min: 26, max: 45 },
  { key: 'pra_lansia', label: 'Pra-Lansia (46–59 thn)', min: 46, max: 59 },
  { key: 'lansia', label: 'Lansia (60+ thn)', min: 60, max: 200 },
] as const;

export const LETTER_TEMPLATES: LetterTemplateMeta[] = [
  {
    key: 'domisili',
    code: '470',
    judul: 'SURAT KETERANGAN DOMISILI',
    shortLabel: 'Keterangan Domisili',
    description: 'Menerangkan tempat tinggal/domisili resmi penduduk di wilayah desa.',
    defaultKeperluan: 'Persyaratan administrasi perbankan / instansi terkait',
    extraFields: [
      { key: 'lamaTinggal', label: 'Lama Berdomisili', placeholder: 'Contoh: Sejak tahun 2015 / Lahir' },
      { key: 'alamatDomisili', label: 'Alamat Domisili (jika berbeda)', placeholder: 'Kosongkan jika sesuai data KTP' },
    ],
  },
  {
    key: 'usaha',
    code: '510',
    judul: 'SURAT KETERANGAN USAHA',
    shortLabel: 'Keterangan Usaha (SKU)',
    description: 'Menerangkan bahwa warga memiliki dan menjalankan usaha di wilayah desa.',
    defaultKeperluan: 'Pengajuan permodalan / kredit usaha rakyat (KUR)',
    extraFields: [
      { key: 'namaUsaha', label: 'Nama / Jenis Usaha', placeholder: 'Contoh: Warung Sembako Sumber Rejeki' },
      { key: 'bidangUsaha', label: 'Bidang Usaha', placeholder: 'Contoh: Perdagangan / Pertanian / Perikanan' },
      { key: 'lokasiUsaha', label: 'Lokasi Usaha', placeholder: 'Contoh: Dusun Sentebang RT 001 / RW 001' },
      { key: 'tahunMulai', label: 'Berdiri Sejak', placeholder: 'Contoh: Tahun 2020' },
    ],
  },
  {
    key: 'sktm',
    code: '401',
    judul: 'SURAT KETERANGAN TIDAK MAMPU',
    shortLabel: 'Tidak Mampu (SKTM)',
    description: 'Menerangkan kondisi ekonomi warga untuk beasiswa, kesehatan, atau bantuan sosial.',
    defaultKeperluan: 'Pengajuan beasiswa pendidikan / keringanan biaya rumah sakit',
    extraFields: [
      { key: 'tujuanInstansi', label: 'Ditujukan Kepada / Instansi', placeholder: 'Contoh: RSUD / Universitas / Dinas Sosial' },
      { key: 'penghasilanPerBulan', label: 'Perkiraan Penghasilan', placeholder: 'Contoh: Rp 1.200.000 / bulan' },
      { key: 'jumlahTanggungan', label: 'Jumlah Tanggungan Keluarga', placeholder: 'Contoh: 3 orang' },
    ],
  },
  {
    key: 'skck',
    code: '331',
    judul: 'SURAT PENGANTAR SKCK',
    shortLabel: 'Pengantar SKCK',
    description: 'Surat pengantar dari desa untuk penerbitan SKCK di Polsek/Polres.',
    defaultKeperluan: 'Melamar pekerjaan / pendaftaran CPNS / persyaratan instansi',
    extraFields: [
      { key: 'instansiTujuan', label: 'Polsek / Polres Tujuan', placeholder: 'Contoh: Polsek Jawai / Polres Sambas' },
      { key: 'catatanPerilaku', label: 'Keterangan Perilaku', placeholder: 'Berkelakuan baik dan tidak pernah tersangkut perkara hukum' },
    ],
  },
  {
    key: 'pengantar_ktp_kk',
    code: '471',
    judul: 'SURAT PENGANTAR KTP / KK',
    shortLabel: 'Pengantar KTP / KK',
    description: 'Pengantar ke Kecamatan atau Disdukcapil untuk pembuatan atau perubahan KTP/KK.',
    defaultKeperluan: 'Perekaman KTP-el / perubahan data Kartu Keluarga',
    extraFields: [
      { key: 'jenisLayanan', label: 'Jenis Layanan Dukcapil', placeholder: 'Contoh: Pembuatan KTP-el Baru / Pembaruan KK' },
      { key: 'tujuanKantor', label: 'Kantor Tujuan', placeholder: 'Contoh: Kantor Kecamatan Jawai / Disdukcapil' },
    ],
  },
  {
    key: 'belum_menikah',
    code: '474.2',
    judul: 'SURAT KETERANGAN BELUM MENIKAH',
    shortLabel: 'Belum Menikah',
    description: 'Menerangkan bahwa warga berstatus belum pernah menikah secara agama maupun negara.',
    defaultKeperluan: 'Persyaratan melamar pekerjaan / administrasi pernikahan',
    extraFields: [
      { key: 'tujuanSurat', label: 'Ditujukan Untuk', placeholder: 'Contoh: HRD Perusahaan / KUA Kecamatan' },
    ],
  },
  {
    key: 'nikah_n1',
    code: '474.2',
    judul: 'SURAT PENGANTAR NIKAH',
    shortLabel: 'Pengantar Nikah',
    description: 'Surat pengantar administrasi rencana pernikahan warga ke KUA kecamatan.',
    defaultKeperluan: 'Pendaftaran nikah di Kantor Urusan Agama (KUA)',
    extraFields: [
      { key: 'namaCalonPasangan', label: 'Nama Calon Pasangan', placeholder: 'Nama lengkap calon suami/istri' },
      { key: 'nikCalonPasangan', label: 'NIK Calon Pasangan', placeholder: '16 digit NIK calon pasangan' },
      { key: 'alamatCalonPasangan', label: 'Alamat Calon Pasangan', placeholder: 'Alamat lengkap calon pasangan' },
      { key: 'kuaTujuan', label: 'KUA Tujuan', placeholder: 'Contoh: KUA Kecamatan Jawai' },
    ],
  },
  {
    key: 'kelahiran',
    code: '472.11',
    judul: 'SURAT KETERANGAN KELAHIRAN',
    shortLabel: 'Keterangan Kelahiran',
    description: 'Menerangkan peristiwa kelahiran bayi warga untuk penerbitan Akta Kelahiran.',
    defaultKeperluan: 'Pengurusan Akta Kelahiran di Disdukcapil',
    extraFields: [
      { key: 'namaBayi', label: 'Nama Bayi / Anak', placeholder: 'Nama lengkap anak yang lahir' },
      { key: 'jenisKelaminBayi', label: 'Jenis Kelamin Bayi', placeholder: 'Laki-Laki / Perempuan' },
      { key: 'tanggalLahirBayi', label: 'Tanggal Lahir Bayi', placeholder: 'YYYY-MM-DD', type: 'date' },
      { key: 'tempatKelahiran', label: 'Tempat Lahir / Faskes', placeholder: 'Contoh: Puskesmas Sentebang / Rumah' },
      { key: 'namaPasanganOrangTua', label: 'Nama Pasangan (Suami/Istri)', placeholder: 'Nama ibu atau ayah bayi lainnya' },
    ],
  },
  {
    key: 'kematian',
    code: '472.12',
    judul: 'SURAT KETERANGAN KEMATIAN',
    shortLabel: 'Keterangan Kematian',
    description: 'Menerangkan peristiwa meninggal dunia seorang warga desa.',
    defaultKeperluan: 'Pengurusan Akta Kematian dan administrasi keluarga',
    extraFields: [
      { key: 'tanggalWafat', label: 'Tanggal Meninggal Dunia', placeholder: 'YYYY-MM-DD', type: 'date' },
      { key: 'tempatWafat', label: 'Tempat Meninggal', placeholder: 'Contoh: Rumah Duka / RSUD' },
      { key: 'penyebabWafat', label: 'Penyebab Meninggal', placeholder: 'Contoh: Sakit / Usia Lanjut' },
      { key: 'namaPelapor', label: 'Nama Pelapor (Keluarga)', placeholder: 'Nama anggota keluarga pelapor' },
    ],
  },
  {
    key: 'pindah',
    code: '475',
    judul: 'SURAT KETERANGAN PINDAH',
    shortLabel: 'Keterangan Pindah',
    description: 'Pengantar pindah domisili warga keluar desa/kecamatan/kabupaten.',
    defaultKeperluan: 'Pengurusan Surat Keterangan Pindah WNI (SKPWNI)',
    extraFields: [
      { key: 'alamatTujuan', label: 'Alamat Tujuan Pindah', placeholder: 'Desa/Kelurahan, Kecamatan, Kabupaten/Kota, Provinsi' },
      { key: 'alasanPindah', label: 'Alasan Pindah', placeholder: 'Contoh: Pekerjaan / Pendidikan / Ikut Keluarga' },
      { key: 'jumlahPengikut', label: 'Jumlah Anggota Ikut Pindah', placeholder: 'Contoh: 2 orang (termasuk yang bersangkutan)' },
    ],
  },
];

export const INITIAL_FILTERS: FilterState = {
  search: '',
  jenisKelamin: 'all',
  dusun: 'all',
  rt: 'all',
  agama: 'all',
  statusPerkawinan: 'all',
  pendidikan: 'all',
  statusKependudukan: 'all',
  kelompokUsia: 'all',
};
