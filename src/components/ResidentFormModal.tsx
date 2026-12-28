import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type { Resident, ResidentFormData } from '../types/village';
import {
  AGAMA_OPTIONS,
  GOLONGAN_DARAH_OPTIONS,
  HUBUNGAN_KELUARGA_OPTIONS,
  PENDIDIKAN_OPTIONS,
  STATUS_KEPENDUDUKAN_OPTIONS,
  STATUS_PERKAWINAN_OPTIONS,
} from '../types/village';
import { formatFileSize, normalizeNik, parseNikHint } from '../lib/utils';

interface ResidentFormModalProps {
  isOpen: boolean;
  initialMode: 'manual' | 'photo';
  editingResident: Resident | null;
  existingResidents: Resident[];
  isSaving: boolean;
  onClose: () => void;
  onSaveNew: (items: ResidentFormData[]) => Promise<void>;
  onSaveEdit: (resident: Resident, data: ResidentFormData) => void;
}

const EMPTY_FORM: ResidentFormData = {
  nik: '',
  noKK: '',
  nama: '',
  tempatLahir: '',
  tanggalLahir: '',
  jenisKelamin: 'Laki-Laki',
  agama: 'Islam',
  statusPerkawinan: 'Belum Kawin',
  pendidikan: 'SLTA/Sederajat',
  pekerjaan: '',
  golonganDarah: 'Tidak Tahu',
  hubunganKeluarga: 'Kepala Keluarga',
  namaAyah: '',
  namaIbu: '',
  kewarganegaraan: 'WNI',
  alamat: '',
  rt: '',
  rw: '',
  dusun: '',
  statusKependudukan: 'Tetap',
  noTelepon: '',
  tanggalInput: new Date().toISOString().slice(0, 10),
  catatan: '',
};

interface OcrExtractedResponse {
  detectedType?: string;
  noKK?: string;
  alamat?: string;
  rt?: string;
  rw?: string;
  dusun?: string;
  records?: Array<Partial<ResidentFormData>>;
  catatanPembacaan?: string;
  error?: string;
}

export function ResidentFormModal({
  isOpen,
  initialMode,
  editingResident,
  existingResidents,
  isSaving,
  onClose,
  onSaveNew,
  onSaveEdit,
}: ResidentFormModalProps) {
  const [mode, setMode] = useState<'manual' | 'photo'>(initialMode);
  const [form, setForm] = useState<ResidentFormData>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Photo / PDF KK OCR state
  const [docType, setDocType] = useState<'auto' | 'ktp' | 'kk'>('auto');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [fileMime, setFileMime] = useState<string>('image/jpeg');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [detectedType, setDetectedType] = useState<string | null>(null);
  const [extractedList, setExtractedList] = useState<ResidentFormData[]>([]);
  const [activeExtractIdx, setActiveExtractIdx] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const isPdfSelected = fileMime === 'application/pdf';

  // Map normalized NIK -> Resident for strict uniqueness checks
  const existingNikMap = useMemo(() => {
    const map = new Map<string, Resident>();
    for (const r of existingResidents) {
      const key = normalizeNik(r.nik);
      if (key) map.set(key, r);
    }
    return map;
  }, [existingResidents]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setScanError(null);
    setScanNote(null);
    setDetectedType(null);
    setExtractedList([]);
    setActiveExtractIdx(0);
    setPreviewUrl(null);
    setFileName('');
    setFileSize(0);
    setImageBase64(null);
    setFileMime('image/jpeg');
    setDocType('auto');

    if (editingResident) {
      setMode('manual');
      setForm({
        nik: editingResident.nik,
        noKK: editingResident.noKK,
        nama: editingResident.nama,
        tempatLahir: editingResident.tempatLahir,
        tanggalLahir: editingResident.tanggalLahir,
        jenisKelamin: editingResident.jenisKelamin || 'Laki-Laki',
        agama: editingResident.agama || 'Islam',
        statusPerkawinan: editingResident.statusPerkawinan || 'Belum Kawin',
        pendidikan: editingResident.pendidikan || '',
        pekerjaan: editingResident.pekerjaan,
        golonganDarah: editingResident.golonganDarah || 'Tidak Tahu',
        hubunganKeluarga: editingResident.hubunganKeluarga || '',
        namaAyah: editingResident.namaAyah,
        namaIbu: editingResident.namaIbu,
        kewarganegaraan: editingResident.kewarganegaraan || 'WNI',
        alamat: editingResident.alamat,
        rt: editingResident.rt,
        rw: editingResident.rw,
        dusun: editingResident.dusun,
        statusKependudukan: editingResident.statusKependudukan || 'Tetap',
        noTelepon: editingResident.noTelepon,
        tanggalInput: editingResident.tanggalInput || new Date().toISOString().slice(0, 10),
        catatan: editingResident.catatan,
      });
    } else {
      setMode(initialMode);
      setForm({
        ...EMPTY_FORM,
        tanggalInput: new Date().toISOString().slice(0, 10),
      });
    }
  }, [isOpen, initialMode, editingResident]);

  // Strict duplicate NIK check for manual input
  const manualDuplicateError = useMemo(() => {
    const cleanNik = normalizeNik(form.nik);
    if (!cleanNik) return null;
    const owner = existingNikMap.get(cleanNik);
    if (!owner) return null;
    if (editingResident && owner.id === editingResident.id) return null;
    return `NIK ${cleanNik} sudah terdaftar atas nama "${owner.nama}". Nomor NIK tidak boleh sama dengan penduduk yang sudah ada.`;
  }, [form.nik, existingNikMap, editingResident]);

  // Strict duplicate NIK check for batch extracted records (against existing sheet AND within batch)
  const extractedDuplicateReasons = useMemo(() => {
    const countsInBatch = new Map<string, number>();
    for (const item of extractedList) {
      const k = normalizeNik(item.nik);
      if (k) countsInBatch.set(k, (countsInBatch.get(k) ?? 0) + 1);
    }

    return extractedList.map((item) => {
      const k = normalizeNik(item.nik);
      if (!k) return null;
      const existingOwner = existingNikMap.get(k);
      if (existingOwner) {
        return `NIK ${k} sudah terdaftar atas nama "${existingOwner.nama}" di Google Sheet.`;
      }
      if ((countsInBatch.get(k) ?? 0) > 1) {
        return `NIK ${k} terduplikasi di dalam hasil pemindaian ini.`;
      }
      return null;
    });
  }, [extractedList, existingNikMap]);

  const duplicateCountInBatch = useMemo(
    () => extractedDuplicateReasons.filter(Boolean).length,
    [extractedDuplicateReasons]
  );

  if (!isOpen) return null;

  const isEditing = Boolean(editingResident);

  const handleNikChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 16);
    const hint = parseNikHint(clean);
    setForm((prev) => ({
      ...prev,
      nik: clean,
      tanggalLahir: !prev.tanggalLahir && hint?.tanggalLahir ? hint.tanggalLahir : prev.tanggalLahir,
      jenisKelamin: hint?.jenisKelamin && !isEditing ? hint.jenisKelamin : prev.jenisKelamin,
    }));
    if (formError) setFormError(null);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    const cleanNik = normalizeNik(form.nik);
    if (cleanNik && cleanNik.length !== 16) {
      setFormError('NIK harus terdiri dari tepat 16 digit angka (atau kosongkan sementara).');
      return;
    }
    if (manualDuplicateError) {
      setFormError(manualDuplicateError);
      return;
    }
    setFormError(null);

    if (editingResident) {
      onSaveEdit(editingResident, { ...form, nik: cleanNik, nama: form.nama.trim() });
    } else {
      await onSaveNew([{ ...form, nik: cleanNik, nama: form.nama.trim() }]);
    }
  };

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');

    if (!isImage && !isPdf) {
      setScanError('Harap pilih foto (JPG, PNG, WebP) atau berkas PDF Kartu Keluarga.');
      return;
    }
    const maxBytes = isPdf ? 15 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setScanError(`Ukuran berkas maksimal ${isPdf ? '15 MB untuk PDF' : '10 MB untuk foto'}.`);
      return;
    }

    setScanError(null);
    setScanNote(null);
    setExtractedList([]);
    setDetectedType(null);
    setFileName(file.name);
    setFileSize(file.size);
    setFileMime(isPdf ? 'application/pdf' : file.type || 'image/jpeg');
    if (isPdf) {
      setDocType('kk');
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setPreviewUrl(result);
      setImageBase64(result);
    };
    reader.readAsDataURL(file);
  };

  const handleRunScan = async () => {
    if (!imageBase64) return;
    setIsScanning(true);
    setScanError(null);
    setScanNote(null);
    try {
      const res = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: fileMime,
          documentType: isPdfSelected ? 'kk' : docType,
        }),
      });
      const data = (await res.json()) as OcrExtractedResponse;
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memindai dokumen.');
      }

      const records = data.records ?? [];
      if (records.length === 0) {
        throw new Error(
          'Tidak ditemukan data penduduk yang terbaca dari dokumen ini. Pastikan berkas jelas dan tidak buram.'
        );
      }

      const today = new Date().toISOString().slice(0, 10);
      const sourceLabel = isPdfSelected ? 'Diinput dari PDF KK' : 'Diinput dari pindai foto dokumen';
      const normalized: ResidentFormData[] = records.map((rec) => {
        const cleanNik = normalizeNik(rec.nik).slice(0, 16);
        const hint = parseNikHint(cleanNik);
        return {
          nik: cleanNik,
          noKK: normalizeNik(rec.noKK || data.noKK).slice(0, 16),
          nama: (rec.nama || '').trim(),
          tempatLahir: (rec.tempatLahir || '').trim(),
          tanggalLahir: rec.tanggalLahir || hint?.tanggalLahir || '',
          jenisKelamin:
            rec.jenisKelamin === 'Perempuan' || rec.jenisKelamin === 'Laki-Laki'
              ? rec.jenisKelamin
              : hint?.jenisKelamin || 'Laki-Laki',
          agama: rec.agama || 'Islam',
          statusPerkawinan: rec.statusPerkawinan || 'Belum Kawin',
          pendidikan: rec.pendidikan || '',
          pekerjaan: rec.pekerjaan || '',
          golonganDarah: rec.golonganDarah || 'Tidak Tahu',
          hubunganKeluarga:
            rec.hubunganKeluarga || (records.length === 1 ? 'Kepala Keluarga' : ''),
          namaAyah: rec.namaAyah || '',
          namaIbu: rec.namaIbu || '',
          kewarganegaraan: rec.kewarganegaraan || 'WNI',
          alamat: rec.alamat || data.alamat || '',
          rt: normalizeNik(rec.rt || data.rt),
          rw: normalizeNik(rec.rw || data.rw),
          dusun: rec.dusun || data.dusun || '',
          statusKependudukan: 'Tetap',
          noTelepon: '',
          tanggalInput: today,
          catatan: sourceLabel,
        };
      });

      setDetectedType(data.detectedType || (isPdfSelected ? 'PDF KK' : 'Dokumen'));
      setScanNote(data.catatanPembacaan || null);
      setExtractedList(normalized);
      setActiveExtractIdx(0);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kendala saat memindai dokumen.';
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const updateExtractedField = (idx: number, key: keyof ResidentFormData, value: string) => {
    setExtractedList((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: value } : item))
    );
    if (scanError) setScanError(null);
  };

  const removeExtractedItem = (idx: number) => {
    setExtractedList((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setActiveExtractIdx((curr) => Math.max(0, Math.min(curr, next.length - 1)));
      return next;
    });
  };

  const removeAllDuplicates = () => {
    const seen = new Set<string>();
    const filtered = extractedList.filter((item) => {
      const k = normalizeNik(item.nik);
      if (!k) return true;
      if (existingNikMap.has(k)) return false;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    setExtractedList(filtered);
    setActiveExtractIdx(0);
    setScanError(null);
  };

  const handleSaveExtractedAll = async () => {
    const valid = extractedList.filter((item) => item.nama.trim().length > 0);
    if (valid.length === 0) {
      setScanError('Pastikan minimal satu nama penduduk telah terisi sebelum menyimpan.');
      return;
    }
    if (duplicateCountInBatch > 0) {
      setScanError(
        `Terdapat ${duplicateCountInBatch} data dengan NIK duplikat. Perbaiki nomor NIK atau klik "Hapus Duplikat" terlebih dahulu.`
      );
      return;
    }
    setScanError(null);
    await onSaveNew(valid);
  };

  const activeExtracted = extractedList[activeExtractIdx];
  const activeDuplicateReason = extractedDuplicateReasons[activeExtractIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14201A]/45 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-white border border-[#E2E6E3] rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E6E3] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#14201A]">
              {isEditing ? `Edit Data: ${editingResident?.nama}` : 'Tambah Data Penduduk'}
            </h2>
            <p className="text-xs text-[#526058] mt-0.5">
              {isEditing
                ? 'Perubahan akan langsung memperbarui baris di Google Sheets setelah konfirmasi.'
                : 'Pilih input manual, unggah foto KTP/KK, atau unggah file PDF Kartu Keluarga (KK).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isScanning}
            aria-label="Tutup form"
            className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F1F4F2] hover:text-[#14201A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher (only for new entries) */}
        {!isEditing && (
          <div className="border-b border-[#E2E6E3] bg-[#FAFBFB] px-6 py-2.5">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#EBEEEC] p-1">
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'manual'
                    ? 'bg-white text-[#14201A] shadow-sm'
                    : 'text-[#526058] hover:text-[#14201A]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Input Manual
              </button>
              <button
                type="button"
                onClick={() => setMode('photo')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'photo'
                    ? 'bg-white text-[#14201A] shadow-sm'
                    : 'text-[#526058] hover:text-[#14201A]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                Pindai Foto / PDF KK
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        {mode === 'manual' ? (
          <form onSubmit={handleManualSubmit} className="flex-1 overflow-y-auto flex flex-col">
            <div className="flex-1 px-6 py-5 space-y-6">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {manualDuplicateError && !formError && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{manualDuplicateError}</span>
                </div>
              )}

              {/* Section 1: Identitas Pribadi */}
              <div>
                <h3 className="text-xs font-semibold text-[#1B5E42] mb-3">
                  01. Identitas Pribadi
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      NIK (16 Digit, harus unik)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.nik}
                      onChange={(e) => handleNikChange(e.target.value)}
                      placeholder="610107xxxxxxxxxx"
                      className={`w-full rounded-lg border px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 ${
                        manualDuplicateError
                          ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                          : 'border-[#CFD6D2] focus:border-[#1B5E42] focus:ring-[#1B5E42]/15'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      No. Kartu Keluarga (KK)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.noKK}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          noKK: e.target.value.replace(/\D/g, '').slice(0, 16),
                        }))
                      }
                      placeholder="610107xxxxxxxxxx"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Nama Lengkap <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.nama}
                      onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                      placeholder="Sesuai KTP / KK"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Tempat Lahir
                    </label>
                    <input
                      type="text"
                      value={form.tempatLahir}
                      onChange={(e) => setForm((p) => ({ ...p, tempatLahir: e.target.value }))}
                      placeholder="Contoh: Sambas"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      value={form.tanggalLahir}
                      onChange={(e) => setForm((p) => ({ ...p, tanggalLahir: e.target.value }))}
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Jenis Kelamin
                    </label>
                    <select
                      value={form.jenisKelamin}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          jenisKelamin: e.target.value as ResidentFormData['jenisKelamin'],
                        }))
                      }
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      <option value="Laki-Laki">Laki-Laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">Agama</label>
                    <select
                      value={form.agama}
                      onChange={(e) => setForm((p) => ({ ...p, agama: e.target.value }))}
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      {AGAMA_OPTIONS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Status Perkawinan
                    </label>
                    <select
                      value={form.statusPerkawinan}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, statusPerkawinan: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      {STATUS_PERKAWINAN_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Golongan Darah
                    </label>
                    <select
                      value={form.golonganDarah}
                      onChange={(e) => setForm((p) => ({ ...p, golonganDarah: e.target.value }))}
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      {GOLONGAN_DARAH_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Pendidikan, Pekerjaan & Keluarga */}
              <div className="pt-4 border-t border-[#E2E6E3]">
                <h3 className="text-xs font-semibold text-[#1B5E42] mb-3">
                  02. Pendidikan, Pekerjaan & Keluarga
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Pendidikan Terakhir
                    </label>
                    <select
                      value={form.pendidikan}
                      onChange={(e) => setForm((p) => ({ ...p, pendidikan: e.target.value }))}
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      <option value="">-- Pilih --</option>
                      {PENDIDIKAN_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Pekerjaan
                    </label>
                    <input
                      type="text"
                      value={form.pekerjaan}
                      onChange={(e) => setForm((p) => ({ ...p, pekerjaan: e.target.value }))}
                      placeholder="Petani / Nelayan / Wiraswasta / Pelajar"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Hubungan dalam Keluarga
                    </label>
                    <select
                      value={form.hubunganKeluarga}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, hubunganKeluarga: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      <option value="">-- Pilih --</option>
                      {HUBUNGAN_KELUARGA_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Nama Ayah
                    </label>
                    <input
                      type="text"
                      value={form.namaAyah}
                      onChange={(e) => setForm((p) => ({ ...p, namaAyah: e.target.value }))}
                      placeholder="Nama ayah kandung"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Nama Ibu
                    </label>
                    <input
                      type="text"
                      value={form.namaIbu}
                      onChange={(e) => setForm((p) => ({ ...p, namaIbu: e.target.value }))}
                      placeholder="Nama ibu kandung"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Kewarganegaraan
                    </label>
                    <select
                      value={form.kewarganegaraan}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, kewarganegaraan: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      <option value="WNI">WNI</option>
                      <option value="WNA">WNA</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: Alamat & Status */}
              <div className="pt-4 border-t border-[#E2E6E3]">
                <h3 className="text-xs font-semibold text-[#1B5E42] mb-3">
                  03. Alamat Wilayah & Status Kependudukan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Alamat / Jalan
                    </label>
                    <input
                      type="text"
                      value={form.alamat}
                      onChange={(e) => setForm((p) => ({ ...p, alamat: e.target.value }))}
                      placeholder="Jl. Raya Sentebang No. ..."
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">RT</label>
                    <input
                      type="text"
                      value={form.rt}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, rt: e.target.value.replace(/\D/g, '').slice(0, 3) }))
                      }
                      placeholder="001"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1B5E42] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">RW</label>
                    <input
                      type="text"
                      value={form.rw}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, rw: e.target.value.replace(/\D/g, '').slice(0, 3) }))
                      }
                      placeholder="001"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1B5E42] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Dusun / Wilayah
                    </label>
                    <input
                      type="text"
                      value={form.dusun}
                      onChange={(e) => setForm((p) => ({ ...p, dusun: e.target.value }))}
                      placeholder="Contoh: Dusun Karya"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Status Kependudukan
                    </label>
                    <select
                      value={form.statusKependudukan}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, statusKependudukan: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    >
                      {STATUS_KEPENDUDUKAN_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      No. Telepon / WA
                    </label>
                    <input
                      type="text"
                      value={form.noTelepon}
                      onChange={(e) => setForm((p) => ({ ...p, noTelepon: e.target.value }))}
                      placeholder="08xxxxxxxxxx"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1">Catatan</label>
                    <input
                      type="text"
                      value={form.catatan}
                      onChange={(e) => setForm((p) => ({ ...p, catatan: e.target.value }))}
                      placeholder="Opsional"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E6E3] bg-[#FAFBFB] px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-sm font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving || Boolean(manualDuplicateError)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E42] px-5 py-2 text-sm font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : isEditing ? (
                  'Simpan Perubahan'
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Simpan ke Google Sheet
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* Photo / PDF KK OCR Mode */
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="flex-1 px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#334039] mb-1.5">
                      Jenis Dokumen
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { key: 'auto', label: 'Otomatis' },
                        { key: 'ktp', label: 'KTP (1 Orang)' },
                        { key: 'kk', label: 'KK (Keluarga)' },
                      ].map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setDocType(opt.key as 'auto' | 'ktp' | 'kk')}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                            docType === opt.key
                              ? 'border-[#1B5E42] bg-[#ECF4F0] text-[#1B5E42]'
                              : 'border-[#CFD6D2] bg-white text-[#526058] hover:text-[#14201A]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Hidden file inputs (Photo/PDF KK and Camera) */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />

                  {/* Dropzone / Preview */}
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileSelected(e.dataTransfer.files?.[0]);
                    }}
                    className="relative rounded-xl border-2 border-dashed border-[#CFD6D2] bg-[#FAFBFB] overflow-hidden min-h-[240px] flex flex-col items-center justify-center text-center p-4"
                  >
                    {previewUrl ? (
                      isPdfSelected ? (
                        <div className="w-full flex flex-col items-center justify-center py-6 px-4 gap-3">
                          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#ECF4F0] text-[#1B5E42]">
                            <FileText className="w-7 h-7" />
                          </div>
                          <div className="max-w-full">
                            <p className="text-sm font-semibold text-[#14201A] break-all">
                              {fileName || 'Dokumen-KK.pdf'}
                            </p>
                            <p className="mt-1 text-xs text-[#526058]">
                              PDF Kartu Keluarga · {formatFileSize(fileSize)}
                            </p>
                          </div>
                          <p className="text-[11px] text-[#1B5E42] font-medium">
                            Siap dibaca seluruh anggota keluarga
                          </p>
                        </div>
                      ) : (
                        <img
                          src={previewUrl}
                          alt="Pratinjau foto dokumen KTP atau KK"
                          className="max-h-[280px] w-full object-contain rounded-lg"
                        />
                      )
                    ) : (
                      <div className="space-y-2 py-6">
                        <Upload className="w-8 h-8 text-[#738078] mx-auto" />
                        <p className="text-sm font-medium text-[#14201A]">
                          Tarik & lepas foto KTP/KK atau file PDF KK
                        </p>
                        <p className="text-xs text-[#526058]">
                          PDF KK (maks. 15 MB) · JPG, PNG, WebP (maks. 10 MB)
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Pilih Foto / PDF KK
                    </button>
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2]"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Ambil Kamera
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!imageBase64 || isScanning}
                    onClick={handleRunScan}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B5E42] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-50"
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {isPdfSelected ? 'Membaca Isi PDF KK...' : 'Membaca Data dari Foto...'}
                      </>
                    ) : isPdfSelected ? (
                      'Baca Data PDF KK Otomatis'
                    ) : (
                      'Baca Data Otomatis'
                    )}
                  </button>

                  {scanError && (
                    <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{scanError}</span>
                    </div>
                  )}
                </div>

                {/* Extracted results review panel */}
                <div className="lg:col-span-7 flex flex-col">
                  {extractedList.length === 0 ? (
                    <div className="flex-1 rounded-xl border border-[#E2E6E3] bg-[#FAFBFB] p-6 flex flex-col items-center justify-center text-center min-h-[280px]">
                      <FileText className="w-9 h-9 text-[#9EAAA3] mb-3" />
                      <h3 className="font-display text-sm font-semibold text-[#14201A]">
                        Hasil Pembacaan Otomatis
                      </h3>
                      <p className="mt-1 text-xs text-[#526058] max-w-sm leading-relaxed">
                        Unggah foto KTP, foto KK, atau <strong>file PDF Kartu Keluarga (KK)</strong>,
                        lalu klik tombol baca otomatis. Seluruh anggota keluarga akan muncul di sini
                        dan otomatis dicek agar tidak ada NIK yang sama.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#E2E6E3] bg-white overflow-hidden flex flex-col flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6E3] bg-[#F4F8F6] px-4 py-3">
                        <div className="text-xs">
                          <span className="font-semibold text-[#1B5E42]">
                            Terdeteksi {detectedType} · {extractedList.length} penduduk
                          </span>
                          <span className="text-[#526058] ml-2">
                            Periksa kembali sebelum menyimpan
                          </span>
                        </div>
                        {duplicateCountInBatch > 0 && (
                          <button
                            type="button"
                            onClick={removeAllDuplicates}
                            className="inline-flex items-center gap-1 rounded-md bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                            Hapus Duplikat ({duplicateCountInBatch})
                          </button>
                        )}
                      </div>

                      {duplicateCountInBatch > 0 && (
                        <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-[11px] text-[#991B1B] flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {duplicateCountInBatch} baris memiliki NIK yang sudah ada atau ganda.
                            Perbaiki NIK atau hapus baris duplikat untuk menyimpan.
                          </span>
                        </div>
                      )}

                      {scanNote && (
                        <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-[11px] text-[#92400E]">
                          Catatan: {scanNote}
                        </div>
                      )}

                      {/* Tabs for multiple extracted KK members */}
                      {extractedList.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E2E6E3] px-3 py-2 bg-[#FAFBFB]">
                          {extractedList.map((item, idx) => {
                            const hasDup = Boolean(extractedDuplicateReasons[idx]);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveExtractIdx(idx)}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                                  activeExtractIdx === idx
                                    ? hasDup
                                      ? 'bg-[#B91C1C] text-white'
                                      : 'bg-[#1B5E42] text-white'
                                    : hasDup
                                      ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]'
                                      : 'bg-white border border-[#E2E6E3] text-[#334039] hover:bg-[#F1F4F2]'
                                }`}
                              >
                                {idx + 1}. {item.nama || 'Tanpa Nama'}
                                {hasDup ? ' (!)' : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {activeExtracted && (
                        <div className="p-4 space-y-3 overflow-y-auto max-h-[360px]">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-[#14201A]">
                              Data #{activeExtractIdx + 1}: {activeExtracted.nama || '-'}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeExtractedItem(activeExtractIdx)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B91C1C] hover:underline"
                            >
                              <Trash2 className="w-3 h-3" />
                              Hapus dari daftar
                            </button>
                          </div>

                          {activeDuplicateReason && (
                            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#991B1B] flex items-start gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{activeDuplicateReason}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">NIK</label>
                              <input
                                type="text"
                                value={activeExtracted.nik}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'nik',
                                    e.target.value.replace(/\D/g, '').slice(0, 16)
                                  )
                                }
                                className={`w-full rounded border px-2.5 py-1.5 font-mono ${
                                  activeDuplicateReason
                                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                                    : 'border-[#CFD6D2]'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                No. KK
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.noKK}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'noKK',
                                    e.target.value.replace(/\D/g, '').slice(0, 16)
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5 font-mono"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Nama Lengkap
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.nama}
                                onChange={(e) =>
                                  updateExtractedField(activeExtractIdx, 'nama', e.target.value)
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Tempat Lahir
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.tempatLahir}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'tempatLahir',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Tanggal Lahir
                              </label>
                              <input
                                type="date"
                                value={activeExtracted.tanggalLahir}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'tanggalLahir',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5 font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Jenis Kelamin
                              </label>
                              <select
                                value={activeExtracted.jenisKelamin}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'jenisKelamin',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] bg-white px-2.5 py-1.5"
                              >
                                <option value="Laki-Laki">Laki-Laki</option>
                                <option value="Perempuan">Perempuan</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">Agama</label>
                              <select
                                value={activeExtracted.agama}
                                onChange={(e) =>
                                  updateExtractedField(activeExtractIdx, 'agama', e.target.value)
                                }
                                className="w-full rounded border border-[#CFD6D2] bg-white px-2.5 py-1.5"
                              >
                                {AGAMA_OPTIONS.map((a) => (
                                  <option key={a} value={a}>
                                    {a}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Status Perkawinan
                              </label>
                              <select
                                value={activeExtracted.statusPerkawinan}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'statusPerkawinan',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] bg-white px-2.5 py-1.5"
                              >
                                {STATUS_PERKAWINAN_OPTIONS.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Pekerjaan
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.pekerjaan}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'pekerjaan',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Pendidikan
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.pendidikan}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'pendidikan',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Hubungan Keluarga
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.hubunganKeluarga}
                                onChange={(e) =>
                                  updateExtractedField(
                                    activeExtractIdx,
                                    'hubunganKeluarga',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#526058] mb-1">Dusun</label>
                              <input
                                type="text"
                                value={activeExtracted.dusun}
                                onChange={(e) =>
                                  updateExtractedField(activeExtractIdx, 'dusun', e.target.value)
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[11px] text-[#526058] mb-1">RT</label>
                                <input
                                  type="text"
                                  value={activeExtracted.rt}
                                  onChange={(e) =>
                                    updateExtractedField(activeExtractIdx, 'rt', e.target.value)
                                  }
                                  className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5 font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-[#526058] mb-1">RW</label>
                                <input
                                  type="text"
                                  value={activeExtracted.rw}
                                  onChange={(e) =>
                                    updateExtractedField(activeExtractIdx, 'rw', e.target.value)
                                  }
                                  className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5 font-mono"
                                />
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] text-[#526058] mb-1">
                                Alamat
                              </label>
                              <input
                                type="text"
                                value={activeExtracted.alamat}
                                onChange={(e) =>
                                  updateExtractedField(activeExtractIdx, 'alamat', e.target.value)
                                }
                                className="w-full rounded border border-[#CFD6D2] px-2.5 py-1.5"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E6E3] bg-[#FAFBFB] px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving || isScanning}
                className="rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-sm font-medium text-[#14201A] hover:bg-[#F1F4F2]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  extractedList.length === 0 ||
                  duplicateCountInBatch > 0 ||
                  isSaving ||
                  isScanning
                }
                onClick={handleSaveExtractedAll}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E42] px-5 py-2 text-sm font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Simpan {extractedList.length > 0 ? `${extractedList.length} ` : ''}Data ke Sheet
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
