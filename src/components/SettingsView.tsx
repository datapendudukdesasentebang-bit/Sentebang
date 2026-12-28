import { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileSpreadsheet, ImagePlus, RotateCcw, Save } from 'lucide-react';
import type { SheetMetadata, VillageProfile } from '../types/village';
import { compressLogoToDataUrl } from '../lib/utils';
import { VillageEmblem } from './VillageEmblem';

interface SettingsViewProps {
  profile: VillageProfile;
  sheetMeta: SheetMetadata | null;
  isSaving: boolean;
  onSaveProfile: (next: VillageProfile) => void;
  onOpenSheetPicker: () => void;
}

export function SettingsView({
  profile,
  sheetMeta,
  isSaving,
  onSaveProfile,
  onOpenSheetPicker,
}: SettingsViewProps) {
  const [form, setForm] = useState<VillageProfile>(profile);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleLogoFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoError('Pilih berkas gambar logo berformat PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError('Ukuran berkas logo maksimal 5 MB.');
      return;
    }

    setLogoError(null);
    setIsProcessingLogo(true);
    try {
      const dataUrl = await compressLogoToDataUrl(file);
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Gagal memproses gambar logo.'
      );
    } finally {
      setIsProcessingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(form);
  };

  return (
    <div className="space-y-6">
      {/* Connected Spreadsheet Info */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#526058]">Google Sheet Aktif</p>
            <h2 className="font-display text-base font-semibold text-[#14201A] truncate">
              {sheetMeta?.title || 'Belum Terhubung'}
            </h2>
            {sheetMeta && (
              <p className="text-xs text-[#526058] mt-0.5 font-mono truncate">
                Tab: {sheetMeta.tabs.map((t) => t.title).join(' · ')}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {sheetMeta && (
            <a
              href={sheetMeta.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3.5 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka di Sheets
            </a>
          )}
          <button
            type="button"
            onClick={onOpenSheetPicker}
            className="rounded-lg border border-[#1B5E42] bg-white px-3.5 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] whitespace-nowrap"
          >
            Ganti / Buat Sheet
          </button>
        </div>
      </div>

      {/* Village Profile & Kop Surat Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E2E6E3] bg-white overflow-hidden"
      >
        <div className="border-b border-[#E2E6E3] px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[#14201A]">
            Profil Desa & Kop Surat Resmi
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            Logo dan identitas ini digunakan otomatis pada seluruh laporan PDF dan surat menyurat
            desa, serta tersimpan di tab <span className="font-mono font-medium">Pengaturan</span>.
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Live Kop Surat Preview + Logo Uploader */}
          <div className="rounded-xl border border-[#E2E6E3] bg-[#FAFBFB] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#14201A]">
                  Logo & Pratinjau Kop Surat
                </p>
                <p className="text-[11px] text-[#526058] mt-0.5">
                  Unggah lambang desa/kabupaten (PNG transparan disarankan). Otomatis disesuaikan
                  agar aman disimpan di Google Sheets.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleLogoFileChange(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={isProcessingLogo}
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B5E42] bg-white px-3 py-1.5 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {isProcessingLogo
                    ? 'Memproses...'
                    : form.logoDataUrl
                      ? 'Ganti Logo'
                      : 'Unggah Logo'}
                </button>
                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: '' }))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs font-medium text-[#526058] hover:text-[#14201A] hover:bg-[#F1F4F2] transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Logo Bawaan
                  </button>
                )}
              </div>
            </div>

            {logoError && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#991B1B]">
                {logoError}
              </div>
            )}

            <div className="flex items-center gap-4 pb-3 border-b-[3px] border-double border-black bg-white p-5 rounded-lg font-serif text-black shadow-sm">
              <VillageEmblem
                className="w-16 h-16 shrink-0"
                logoUrl={form.logoDataUrl}
                alt={`Logo Desa ${form.namaDesa}`}
              />
              <div className="flex-1 text-center leading-tight">
                <p className="text-xs font-bold tracking-wide">
                  PEMERINTAH KABUPATEN {(form.kabupaten || '...').toUpperCase()}
                </p>
                <p className="text-xs font-bold tracking-wide">
                  KECAMATAN {(form.kecamatan || '...').toUpperCase()}
                </p>
                <p className="text-lg font-bold mt-0.5 tracking-wide">
                  DESA {(form.namaDesa || '...').toUpperCase()}
                </p>
                <p className="text-[11px] text-neutral-700 mt-0.5">
                  {form.alamatKantor}
                  {form.kodePos ? ` · Kode Pos ${form.kodePos}` : ''}
                  {form.telepon ? ` · Telp. ${form.telepon}` : ''}
                </p>
                {form.email && (
                  <p className="text-[10.5px] text-neutral-700">Email: {form.email}</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">Nama Desa</label>
              <input
                type="text"
                value={form.namaDesa}
                onChange={(e) => setForm((p) => ({ ...p, namaDesa: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Kode Desa (Kemendagri)
              </label>
              <input
                type="text"
                value={form.kodeDesa}
                onChange={(e) => setForm((p) => ({ ...p, kodeDesa: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">Kecamatan</label>
              <input
                type="text"
                value={form.kecamatan}
                onChange={(e) => setForm((p) => ({ ...p, kecamatan: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Kabupaten / Kota
              </label>
              <input
                type="text"
                value={form.kabupaten}
                onChange={(e) => setForm((p) => ({ ...p, kabupaten: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">Provinsi</label>
              <input
                type="text"
                value={form.provinsi}
                onChange={(e) => setForm((p) => ({ ...p, provinsi: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">Kode Pos</label>
              <input
                type="text"
                value={form.kodePos}
                onChange={(e) => setForm((p) => ({ ...p, kodePos: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Alamat Kantor Desa
              </label>
              <input
                type="text"
                value={form.alamatKantor}
                onChange={(e) => setForm((p) => ({ ...p, alamatKantor: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Telepon Kantor
              </label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm((p) => ({ ...p, telepon: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Email Resmi Desa
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Nama Kepala Desa
              </label>
              <input
                type="text"
                value={form.namaKepalaDesa}
                onChange={(e) => setForm((p) => ({ ...p, namaKepalaDesa: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                NIP Kepala Desa (jika ada)
              </label>
              <input
                type="text"
                value={form.nipKepalaDesa}
                onChange={(e) => setForm((p) => ({ ...p, nipKepalaDesa: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Jabatan Penandatangan
              </label>
              <input
                type="text"
                value={form.jabatanKepalaDesa}
                onChange={(e) => setForm((p) => ({ ...p, jabatanKepalaDesa: e.target.value }))}
                placeholder="Kepala Desa Sentebang"
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334039] mb-1">
                Nama Sekretaris Desa
              </label>
              <input
                type="text"
                value={form.namaSekretarisDesa}
                onChange={(e) => setForm((p) => ({ ...p, namaSekretarisDesa: e.target.value }))}
                className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-[#E2E6E3] bg-[#FAFBFB] px-6 py-4">
          <button
            type="submit"
            disabled={isSaving || isProcessingLogo}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E42] px-5 py-2 text-sm font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Menyimpan...' : 'Simpan Profil & Logo'}
          </button>
        </div>
      </form>
    </div>
  );
}
