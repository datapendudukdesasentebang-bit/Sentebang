import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Download,
  FilePlus2,
  Pencil,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  LetterRecord,
  LetterTypeKey,
  Resident,
  VillageProfile,
} from '../types/village';
import { LETTER_TEMPLATES } from '../types/village';
import {
  formatIndonesianDate,
  generateNextLetterNumber,
} from '../lib/utils';
import { buildLetterBody, generateVillageLetterPdf } from '../lib/pdf';
import { VillageEmblem } from './VillageEmblem';

interface LettersViewProps {
  residents: Resident[];
  letters: LetterRecord[];
  profile: VillageProfile;
  preselectedResident: Resident | null;
  isSaving: boolean;
  onClearPreselected: () => void;
  onSaveLetterArchive: (letter: Omit<LetterRecord, 'id' | 'rowIndex'>) => Promise<void>;
  onRequestUpdateLetter: (
    letter: LetterRecord,
    updated: Omit<LetterRecord, 'id' | 'rowIndex'>
  ) => void;
  onRequestDeleteLetter: (letter: LetterRecord) => void;
}

export function LettersView({
  residents,
  letters,
  profile,
  preselectedResident,
  isSaving,
  onClearPreselected,
  onSaveLetterArchive,
  onRequestUpdateLetter,
  onRequestDeleteLetter,
}: LettersViewProps) {
  const [subTab, setSubTab] = useState<'create' | 'archive'>('create');
  const [editingLetter, setEditingLetter] = useState<LetterRecord | null>(null);
  const [letterType, setLetterType] = useState<LetterTypeKey>('domisili');
  const [residentSearch, setResidentSearch] = useState('');
  const [selectedResident, setSelectedResident] = useState<Partial<Resident>>({});
  const [tanggalSurat, setTanggalSurat] = useState(new Date().toISOString().slice(0, 10));
  const [nomorSurat, setNomorSurat] = useState('');
  const [keperluan, setKeperluan] = useState(LETTER_TEMPLATES[0].defaultKeperluan);
  const [keteranganTambahan, setKeteranganTambahan] = useState('');
  const [extraFields, setExtraFields] = useState<Record<string, string>>({});
  const [archiveQuery, setArchiveQuery] = useState('');

  const activeTemplate = useMemo(
    () => LETTER_TEMPLATES.find((t) => t.key === letterType) ?? LETTER_TEMPLATES[0],
    [letterType]
  );

  // Auto-select preselected resident when triggered from the resident table
  useEffect(() => {
    if (preselectedResident) {
      setEditingLetter(null);
      setSelectedResident(preselectedResident);
      setResidentSearch(preselectedResident.nama);
      setSubTab('create');
      onClearPreselected();
    }
  }, [preselectedResident, onClearPreselected]);

  // Auto-generate official village letter number only when creating a NEW letter
  useEffect(() => {
    if (editingLetter) return;
    setNomorSurat(
      generateNextLetterNumber(activeTemplate.code, profile.kodeDesa, letters, tanggalSurat)
    );
  }, [editingLetter, activeTemplate.code, profile.kodeDesa, letters.length, tanggalSurat]);

  const handleTemplateChange = (key: LetterTypeKey) => {
    setLetterType(key);
    const tpl = LETTER_TEMPLATES.find((t) => t.key === key);
    if (tpl && !editingLetter) {
      setKeperluan(tpl.defaultKeperluan);
      setExtraFields({});
    }
  };

  const handleStartEditArchive = (item: LetterRecord) => {
    const matched = residents.find((r) => r.nik && r.nik === item.nik);
    let parsedExtra: Record<string, string> = {};
    try {
      parsedExtra = item.dataKhususJson ? JSON.parse(item.dataKhususJson) : {};
    } catch {
      parsedExtra = {};
    }

    setEditingLetter(item);
    setLetterType(item.jenisSurat || 'domisili');
    setNomorSurat(item.nomorSurat);
    setTanggalSurat(item.tanggalSurat || new Date().toISOString().slice(0, 10));
    setKeperluan(item.keperluan || '');
    setKeteranganTambahan(item.keteranganTambahan || '');
    setExtraFields(parsedExtra);
    setSelectedResident(
      matched ?? {
        nik: item.nik,
        nama: item.namaPenduduk,
      }
    );
    setResidentSearch(item.namaPenduduk || '');
    setSubTab('create');
  };

  const handleCancelEdit = () => {
    setEditingLetter(null);
    setKeperluan(activeTemplate.defaultKeperluan);
    setKeteranganTambahan('');
    setExtraFields({});
    setSelectedResident({});
    setResidentSearch('');
    const today = new Date().toISOString().slice(0, 10);
    setTanggalSurat(today);
    setNomorSurat(
      generateNextLetterNumber(activeTemplate.code, profile.kodeDesa, letters, today)
    );
  };

  const matchedResidents = useMemo(() => {
    const q = residentSearch.trim().toLowerCase();
    if (!q) return residents.slice(0, 6);
    return residents
      .filter(
        (r) =>
          r.nama.toLowerCase().includes(q) ||
          r.nik.includes(q) ||
          r.noKK.includes(q)
      )
      .slice(0, 8);
  }, [residents, residentSearch]);

  const filteredArchive = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    if (!q) return [...letters].reverse();
    return [...letters]
      .reverse()
      .filter(
        (l) =>
          l.nomorSurat.toLowerCase().includes(q) ||
          l.namaPenduduk.toLowerCase().includes(q) ||
          l.judulSurat.toLowerCase().includes(q) ||
          l.nik.includes(q)
      );
  }, [letters, archiveQuery]);

  const bodyPreview = useMemo(
    () =>
      buildLetterBody(
        letterType,
        selectedResident,
        profile,
        keperluan,
        extraFields,
        keteranganTambahan
      ),
    [letterType, selectedResident, profile, keperluan, extraFields, keteranganTambahan]
  );

  const handleDownloadPdf = () => {
    generateVillageLetterPdf({
      jenisSurat: letterType,
      nomorSurat,
      tanggalSurat,
      resident: selectedResident,
      profile,
      keperluan,
      extra: extraFields,
      keteranganTambahan,
    });
  };

  const buildPayload = (): Omit<LetterRecord, 'id' | 'rowIndex'> => ({
    nomorSurat,
    jenisSurat: letterType,
    judulSurat: activeTemplate.judul,
    tanggalSurat,
    nik: selectedResident.nik || '',
    namaPenduduk: selectedResident.nama || '',
    keperluan,
    keteranganTambahan,
    dataKhususJson: JSON.stringify(extraFields),
    penandatangan: profile.namaKepalaDesa,
    jabatanPenandatangan: profile.jabatanKepalaDesa,
    status: editingLetter?.status || 'Diterbitkan',
  });

  const handleSaveToArchive = async () => {
    if (editingLetter) {
      onRequestUpdateLetter(editingLetter, buildPayload());
      return;
    }
    await onSaveLetterArchive(buildPayload());
  };

  const handleReprintArchive = (item: LetterRecord) => {
    const matched = residents.find((r) => r.nik && r.nik === item.nik) ?? {
      nik: item.nik,
      nama: item.namaPenduduk,
    };
    let parsedExtra: Record<string, string> = {};
    try {
      parsedExtra = item.dataKhususJson ? JSON.parse(item.dataKhususJson) : {};
    } catch {
      parsedExtra = {};
    }
    generateVillageLetterPdf({
      jenisSurat: item.jenisSurat,
      nomorSurat: item.nomorSurat,
      tanggalSurat: item.tanggalSurat,
      resident: matched,
      profile,
      keperluan: item.keperluan,
      extra: parsedExtra,
      keteranganTambahan: item.keteranganTambahan,
    });
  };

  const fullAddress = [
    selectedResident.alamat,
    selectedResident.rt || selectedResident.rw
      ? `RT ${selectedResident.rt || '-'}/RW ${selectedResident.rw || '-'}`
      : '',
    selectedResident.dusun ? `Dusun ${selectedResident.dusun}` : '',
    `Desa ${profile.namaDesa}`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 rounded-lg bg-[#EBEEEC] p-1">
          <button
            type="button"
            onClick={() => setSubTab('create')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'create'
                ? 'bg-white text-[#14201A] shadow-sm'
                : 'text-[#526058] hover:text-[#14201A]'
            }`}
          >
            {editingLetter ? (
              <>
                <Pencil className="w-3.5 h-3.5" />
                Edit Surat
              </>
            ) : (
              <>
                <FilePlus2 className="w-3.5 h-3.5" />
                Buat Surat Baru
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('archive')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'archive'
                ? 'bg-white text-[#14201A] shadow-sm'
                : 'text-[#526058] hover:text-[#14201A]'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            Arsip Surat ({letters.length})
          </button>
        </div>

        {subTab === 'create' && (
          <div className="flex flex-wrap items-center gap-2">
            {editingLetter && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#526058] hover:text-[#14201A] hover:bg-[#F1F4F2] transition-colors whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Batal Edit
              </button>
            )}
            <button
              type="button"
              disabled={isSaving || !selectedResident.nama}
              onClick={handleSaveToArchive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B5E42] bg-white px-3.5 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving
                ? 'Menyimpan...'
                : editingLetter
                  ? 'Simpan Perubahan Surat'
                  : 'Simpan ke Arsip Sheet'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3.5 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
            <button
              type="button"
              disabled={!selectedResident.nama}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] px-4 py-2 text-xs font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh PDF A4
            </button>
          </div>
        )}
      </div>

      {/* Edit mode banner */}
      {subTab === 'create' && editingLetter && (
        <div className="rounded-xl border border-[#D7E3DC] bg-[#F4F8F6] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
          <p className="text-[#14201A]">
            Sedang mengedit arsip surat{' '}
            <span className="font-mono font-semibold text-[#1B5E42]">
              {editingLetter.nomorSurat}
            </span>{' '}
            ({editingLetter.namaPenduduk || 'Tanpa Nama'}) · Baris #{editingLetter.rowIndex}
          </p>
          <button
            type="button"
            onClick={handleCancelEdit}
            className="font-semibold text-[#526058] hover:text-[#14201A] underline"
          >
            Batal & buat surat baru
          </button>
        </div>
      )}

      {subTab === 'create' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form Panel */}
          <div className="xl:col-span-5 rounded-xl border border-[#E2E6E3] bg-white p-5 space-y-5 no-print">
            {/* Template selector */}
            <div>
              <label className="block text-xs font-semibold text-[#14201A] mb-1.5">
                01. Pilih Jenis Surat Desa
              </label>
              <select
                value={letterType}
                onChange={(e) => handleTemplateChange(e.target.value as LetterTypeKey)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm text-[#14201A] focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
              >
                {LETTER_TEMPLATES.map((tpl) => (
                  <option key={tpl.key} value={tpl.key}>
                    {tpl.code} — {tpl.shortLabel}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[#526058]">{activeTemplate.description}</p>
            </div>

            {/* Resident picker */}
            <div className="pt-4 border-t border-[#E2E6E3] space-y-2.5">
              <label className="block text-xs font-semibold text-[#14201A]">
                02. Pilih Penduduk dari Spreadsheet
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#738078] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={residentSearch}
                  onChange={(e) => setResidentSearch(e.target.value)}
                  placeholder="Ketik nama atau NIK warga..."
                  className="w-full rounded-lg border border-[#CFD6D2] bg-[#FAFBFB] pl-9 pr-3 py-2 text-xs text-[#14201A] focus:bg-white focus:border-[#1B5E42] focus:outline-none"
                />
              </div>

              {residents.length > 0 && (
                <div className="max-h-40 overflow-y-auto divide-y divide-[#EEF1EF] rounded-lg border border-[#E2E6E3]">
                  {matchedResidents.length === 0 ? (
                    <p className="px-3 py-2.5 text-xs text-[#738078]">
                      Tidak ada penduduk yang cocok.
                    </p>
                  ) : (
                    matchedResidents.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedResident(r);
                          setResidentSearch(r.nama);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs transition-colors hover:bg-[#F4F8F6] ${
                          selectedResident.id === r.id ? 'bg-[#ECF4F0]' : 'bg-white'
                        }`}
                      >
                        <p className="font-semibold text-[#14201A]">{r.nama}</p>
                        <p className="text-[11px] font-mono text-[#526058]">
                          {r.nik || '-'} · {r.dusun || '-'}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Editable quick override for nama/nik in case manual walk-in */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] text-[#526058] mb-1">
                    Nama pada Surat
                  </label>
                  <input
                    type="text"
                    value={selectedResident.nama || ''}
                    onChange={(e) =>
                      setSelectedResident((p) => ({ ...p, nama: e.target.value }))
                    }
                    placeholder="Isi manual atau pilih di atas"
                    className="w-full rounded-lg border border-[#CFD6D2] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#526058] mb-1">NIK</label>
                  <input
                    type="text"
                    value={selectedResident.nik || ''}
                    onChange={(e) =>
                      setSelectedResident((p) => ({ ...p, nik: e.target.value }))
                    }
                    placeholder="16 digit NIK"
                    className="w-full rounded-lg border border-[#CFD6D2] px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Numbering & date */}
            <div className="pt-4 border-t border-[#E2E6E3] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14201A] mb-1">
                  Nomor Surat
                </label>
                <input
                  type="text"
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14201A] mb-1">
                  Tanggal Surat
                </label>
                <input
                  type="date"
                  value={tanggalSurat}
                  onChange={(e) => setTanggalSurat(e.target.value)}
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            {/* Template-specific extra fields */}
            <div className="pt-4 border-t border-[#E2E6E3] space-y-3">
              <p className="text-xs font-semibold text-[#14201A]">03. Rincian Isi Surat</p>
              <div>
                <label className="block text-[11px] text-[#526058] mb-1">Keperluan Surat</label>
                <input
                  type="text"
                  value={keperluan}
                  onChange={(e) => setKeperluan(e.target.value)}
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-1.5 text-xs"
                />
              </div>

              {activeTemplate.extraFields.map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] text-[#526058] mb-1">{field.label}</label>
                  <input
                    type={field.type === 'date' ? 'date' : 'text'}
                    value={extraFields[field.key] || ''}
                    onChange={(e) =>
                      setExtraFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className="w-full rounded-lg border border-[#CFD6D2] px-3 py-1.5 text-xs"
                  />
                </div>
              ))}

              <div>
                <label className="block text-[11px] text-[#526058] mb-1">
                  Keterangan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={keteranganTambahan}
                  onChange={(e) => setKeteranganTambahan(e.target.value)}
                  placeholder="Kalimat tambahan bila diperlukan..."
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Right Live A4 Official Letter Preview */}
          <div className="xl:col-span-7">
            <div className="print-sheet mx-auto max-w-[740px] rounded-xl border border-[#D4DAD6] bg-white px-8 py-9 sm:px-12 sm:py-11 shadow-sm text-black font-serif">
              {/* Kop Surat */}
              <div className="flex items-center gap-4 pb-3 border-b-[3px] border-double border-black">
                <VillageEmblem
                  className="w-16 h-16 shrink-0"
                  logoUrl={profile.logoDataUrl}
                  alt={`Logo Desa ${profile.namaDesa}`}
                />
                <div className="flex-1 text-center leading-tight">
                  <p className="text-[13px] font-bold tracking-wide">
                    PEMERINTAH KABUPATEN {profile.kabupaten.toUpperCase()}
                  </p>
                  <p className="text-[13px] font-bold tracking-wide">
                    KECAMATAN {profile.kecamatan.toUpperCase()}
                  </p>
                  <p className="text-[19px] font-bold tracking-wide mt-0.5">
                    DESA {profile.namaDesa.toUpperCase()}
                  </p>
                  <p className="text-[11px] text-neutral-700 mt-1">
                    {profile.alamatKantor}
                    {profile.kodePos ? ` · Kode Pos ${profile.kodePos}` : ''}
                    {profile.telepon ? ` · Telp. ${profile.telepon}` : ''}
                  </p>
                  {profile.email && (
                    <p className="text-[10.5px] text-neutral-700">Email: {profile.email}</p>
                  )}
                </div>
              </div>

              {/* Letter Heading */}
              <div className="mt-7 text-center">
                <h2 className="text-[16px] font-bold underline underline-offset-4 tracking-wide">
                  {activeTemplate.judul}
                </h2>
                <p className="mt-1.5 text-[13px]">Nomor : {nomorSurat || '-'}</p>
              </div>

              {/* Letter Body */}
              <div className="mt-6 text-[13.5px] leading-[1.65] space-y-4">
                <p className="indent-8 text-justify">{bodyPreview.intro}</p>

                <table className="w-full text-[13px] leading-[1.55] ml-4">
                  <tbody>
                    {[
                      [
                        'Nama Lengkap',
                        (selectedResident.nama || '.........................').toUpperCase(),
                        true,
                      ],
                      ['NIK', selectedResident.nik || '.........................'],
                      ['No. KK', selectedResident.noKK || '-'],
                      [
                        'Tempat / Tgl. Lahir',
                        selectedResident.tempatLahir || selectedResident.tanggalLahir
                          ? `${selectedResident.tempatLahir || '-'}, ${
                              selectedResident.tanggalLahir
                                ? formatIndonesianDate(selectedResident.tanggalLahir)
                                : '-'
                            }`
                          : '-',
                      ],
                      ['Jenis Kelamin', selectedResident.jenisKelamin || '-'],
                      ['Agama', selectedResident.agama || '-'],
                      ['Status Perkawinan', selectedResident.statusPerkawinan || '-'],
                      ['Pekerjaan', selectedResident.pekerjaan || '-'],
                      ['Kewarganegaraan', selectedResident.kewarganegaraan || 'WNI'],
                      ['Alamat', fullAddress],
                      ...bodyPreview.extraRows,
                    ].map(([label, value, bold]) => (
                      <tr key={String(label)}>
                        <td className="w-[175px] align-top py-0.5">{label}</td>
                        <td className="w-4 align-top py-0.5">:</td>
                        <td className={`align-top py-0.5 ${bold ? 'font-bold' : ''}`}>
                          {value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <p className="indent-8 text-justify">{bodyPreview.statement}</p>
                <p className="indent-8 text-justify">{bodyPreview.closing}</p>
              </div>

              {/* Signature Block */}
              <div className="mt-12 flex justify-end">
                <div className="w-64 text-center text-[13px] leading-snug">
                  <p>
                    {profile.namaDesa}, {formatIndonesianDate(tanggalSurat)}
                  </p>
                  <p className="mt-0.5">
                    {profile.jabatanKepalaDesa || `Kepala Desa ${profile.namaDesa}`}
                  </p>
                  <div className="h-20" />
                  <p className="font-bold underline underline-offset-4">
                    {profile.namaKepalaDesa || '( .................................... )'}
                  </p>
                  {profile.nipKepalaDesa && (
                    <p className="text-[11.5px] mt-1">NIP. {profile.nipKepalaDesa}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Archive Tab */
        <div className="rounded-xl border border-[#E2E6E3] bg-white overflow-hidden">
          <div className="p-4 border-b border-[#E2E6E3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#738078] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                placeholder="Cari nomor surat, jenis surat, nama, atau NIK..."
                className="w-full rounded-lg border border-[#CFD6D2] bg-[#FAFBFB] pl-9 pr-3 py-2 text-xs focus:bg-white focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <p className="text-xs text-[#526058]">
              Tersinkronisasi dengan tab <span className="font-mono font-medium">Surat</span>
            </p>
          </div>

          {filteredArchive.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Archive className="w-8 h-8 text-[#9EAAA3] mx-auto mb-2.5" />
              <h3 className="font-display text-sm font-semibold text-[#14201A]">
                Belum Ada Arsip Surat
              </h3>
              <p className="text-xs text-[#526058] mt-1">
                Setiap surat yang disimpan dari tab Buat Surat Baru akan tercatat rapi di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-[#E2E6E3] bg-[#F7F8F7] text-[11px] font-semibold text-[#526058]">
                    <th className="px-4 py-3">Nomor Surat</th>
                    <th className="px-4 py-3">Jenis Surat</th>
                    <th className="px-4 py-3">Penduduk</th>
                    <th className="px-4 py-3">Keperluan</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EF] text-xs">
                  {filteredArchive.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAFBFB]">
                      <td className="px-4 py-3 font-mono text-[#14201A] whitespace-nowrap">
                        {item.nomorSurat}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#14201A]">
                        {item.judulSurat}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#14201A]">{item.namaPenduduk || '-'}</p>
                        <p className="text-[11px] font-mono text-[#738078]">{item.nik || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-[#526058] max-w-[220px] truncate">
                        {item.keperluan || '-'}
                      </td>
                      <td className="px-4 py-3 text-[#526058] whitespace-nowrap tabular-nums">
                        {formatIndonesianDate(item.tanggalSurat)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStartEditArchive(item)}
                            title="Edit Surat"
                            className="inline-flex items-center gap-1 rounded-md border border-[#1B5E42]/40 bg-[#ECF4F0] px-2.5 py-1 text-[11px] font-medium text-[#1B5E42] hover:bg-[#DCEBE3] transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReprintArchive(item)}
                            title="Unduh Ulang PDF"
                            className="inline-flex items-center gap-1 rounded-md border border-[#CFD6D2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#14201A] hover:bg-[#F1F4F2]"
                          >
                            <Download className="w-3 h-3" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteLetter(item)}
                            title="Hapus Arsip"
                            className="p-1.5 rounded-md text-[#526058] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
