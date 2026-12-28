import { FileText, Pencil, Trash2, X } from 'lucide-react';
import type { Resident } from '../types/village';
import { calculateAge, formatIndonesianDate } from '../lib/utils';

interface ResidentDetailModalProps {
  resident: Resident | null;
  onClose: () => void;
  onEdit: (resident: Resident) => void;
  onCreateLetter: (resident: Resident) => void;
  onDelete: (resident: Resident) => void;
}

export function ResidentDetailModal({
  resident,
  onClose,
  onEdit,
  onCreateLetter,
  onDelete,
}: ResidentDetailModalProps) {
  if (!resident) return null;

  const age = calculateAge(resident.tanggalLahir);

  const fields: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'NIK', value: resident.nik || '-', mono: true },
    { label: 'No. Kartu Keluarga (KK)', value: resident.noKK || '-', mono: true },
    { label: 'Jenis Kelamin', value: resident.jenisKelamin || '-' },
    {
      label: 'Tempat, Tanggal Lahir',
      value: `${resident.tempatLahir || '-'}, ${
        resident.tanggalLahir ? formatIndonesianDate(resident.tanggalLahir) : '-'
      }${age !== null ? ` (${age} tahun)` : ''}`,
    },
    { label: 'Agama', value: resident.agama || '-' },
    { label: 'Status Perkawinan', value: resident.statusPerkawinan || '-' },
    { label: 'Pendidikan Terakhir', value: resident.pendidikan || '-' },
    { label: 'Pekerjaan', value: resident.pekerjaan || '-' },
    { label: 'Golongan Darah', value: resident.golonganDarah || '-' },
    { label: 'Hubungan dalam Keluarga', value: resident.hubunganKeluarga || '-' },
    { label: 'Nama Ayah', value: resident.namaAyah || '-' },
    { label: 'Nama Ibu', value: resident.namaIbu || '-' },
    { label: 'Kewarganegaraan', value: resident.kewarganegaraan || 'WNI' },
    { label: 'Status Kependudukan', value: resident.statusKependudukan || 'Tetap' },
    { label: 'Dusun / Wilayah', value: resident.dusun || '-' },
    {
      label: 'RT / RW',
      value: resident.rt || resident.rw ? `RT ${resident.rt || '-'} / RW ${resident.rw || '-'}` : '-',
      mono: true,
    },
    { label: 'Alamat Lengkap', value: resident.alamat || '-' },
    { label: 'No. Telepon', value: resident.noTelepon || '-', mono: true },
    {
      label: 'Tanggal Dicatat',
      value: resident.tanggalInput ? formatIndonesianDate(resident.tanggalInput) : '-',
    },
    { label: 'Catatan', value: resident.catatan || '-' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14201A]/45 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-white border border-[#E2E6E3] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E6E3] px-6 py-5">
          <div>
            <p className="text-xs font-medium text-[#526058]">
              Baris #{resident.rowIndex} di Google Sheets ·{' '}
              <span className="font-mono">{resident.nik || 'NIK belum diisi'}</span>
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#14201A]">
              {resident.nama || '(Tanpa Nama)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F1F4F2] hover:text-[#14201A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {fields.map((f) => (
              <div
                key={f.label}
                className={f.label === 'Alamat Lengkap' || f.label === 'Catatan' ? 'sm:col-span-2' : ''}
              >
                <dt className="text-[11px] font-medium text-[#738078]">{f.label}</dt>
                <dd
                  className={`mt-0.5 text-sm text-[#14201A] ${
                    f.mono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6E3] bg-[#FAFBFB] px-6 py-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(resident);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateLetter(resident);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B5E42] bg-white px-3.5 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Buat Surat
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(resident);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] px-4 py-2 text-xs font-medium text-white hover:bg-[#144732] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
