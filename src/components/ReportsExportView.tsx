import { useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Printer,
  Users,
} from 'lucide-react';
import type { FilterState, Resident, VillageProfile } from '../types/village';
import {
  computeDemographics,
  describeActiveFilters,
  exportResidentsToCsv,
  exportResidentsToExcel,
  exportResidentsToJson,
  formatIndonesianDate,
  formatNumber,
  formatPercent,
  hasActiveFilters,
} from '../lib/utils';
import {
  generateHouseholdSummaryPdf,
  generatePopulationReportPdf,
  generateResidentTablePdf,
} from '../lib/pdf';
import { VillageEmblem } from './VillageEmblem';

interface ReportsExportViewProps {
  residents: Resident[];
  filteredResidents: Resident[];
  filters: FilterState;
  profile: VillageProfile;
}

export function ReportsExportView({
  residents,
  filteredResidents,
  filters,
  profile,
}: ReportsExportViewProps) {
  const [scope, setScope] = useState<'all' | 'filtered'>(
    hasActiveFilters(filters) ? 'filtered' : 'all'
  );

  const activeSet = scope === 'filtered' ? filteredResidents : residents;
  const scopeLabel =
    scope === 'filtered' ? describeActiveFilters(filters) : 'Seluruh Data Penduduk Desa';
  const stats = computeDemographics(activeSet);
  const stamp = new Date().toISOString().slice(0, 10);
  const safeDesa = profile.namaDesa.replace(/\s+/g, '-');

  return (
    <div className="space-y-6">
      {/* Scope selector */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-base font-semibold text-[#14201A]">
            Cakupan Data Laporan & Ekspor
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">{scopeLabel}</p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-[#EBEEEC] p-1">
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              scope === 'all'
                ? 'bg-white text-[#14201A] shadow-sm'
                : 'text-[#526058] hover:text-[#14201A]'
            }`}
          >
            Semua Data ({formatNumber(residents.length)})
          </button>
          <button
            type="button"
            onClick={() => setScope('filtered')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              scope === 'filtered'
                ? 'bg-white text-[#14201A] shadow-sm'
                : 'text-[#526058] hover:text-[#14201A]'
            }`}
          >
            Sesuai Filter ({formatNumber(filteredResidents.length)})
          </button>
        </div>
      </div>

      {/* PDF Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 no-print">
        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 flex flex-col">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="mt-4 font-display text-sm font-semibold text-[#14201A]">
            Laporan Statistik & Demografi
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#526058] flex-1">
            Dokumen PDF A4 lengkap dengan kop surat desa, ringkasan KPI, tabel kelompok usia,
            dusun, pendidikan, agama, status kawin, pekerjaan, dan tanda tangan Kepala Desa.
          </p>
          <button
            type="button"
            disabled={activeSet.length === 0}
            onClick={() => generatePopulationReportPdf(activeSet, profile, scopeLabel)}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B5E42] px-4 py-2 text-xs font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh PDF Statistik
          </button>
        </div>

        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 flex flex-col">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
            <Users className="w-5 h-5" />
          </div>
          <h3 className="mt-4 font-display text-sm font-semibold text-[#14201A]">
            Daftar Data Penduduk (Landscape)
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#526058] flex-1">
            Tabel lengkap daftar warga berformat A4 mendatar (NIK, No. KK, Nama, TTL, Agama,
            Pendidikan, Pekerjaan, Dusun/RT/RW, dan Status).
          </p>
          <button
            type="button"
            disabled={activeSet.length === 0}
            onClick={() => generateResidentTablePdf(activeSet, profile, scopeLabel)}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#1B5E42] bg-white px-4 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh PDF Daftar
          </button>
        </div>

        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 flex flex-col">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="mt-4 font-display text-sm font-semibold text-[#14201A]">
            Rekapitulasi Kartu Keluarga (KK)
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#526058] flex-1">
            Ringkasan jumlah KK beserta nama kepala keluarga, wilayah dusun/RT/RW, dan banyaknya
            anggota dalam tiap keluarga.
          </p>
          <button
            type="button"
            disabled={activeSet.length === 0}
            onClick={() => generateHouseholdSummaryPdf(activeSet, profile)}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#1B5E42] bg-white px-4 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh PDF Rekap KK
          </button>
        </div>
      </div>

      {/* Data Export Row */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 no-print">
        <h3 className="font-display text-sm font-semibold text-[#14201A]">
          Ekspor Cadangan Data
        </h3>
        <p className="text-xs text-[#526058] mt-0.5 mb-4">
          Unduh seluruh baris sesuai cakupan aktif ke format spreadsheet atau cadangan JSON.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={activeSet.length === 0}
            onClick={() =>
              exportResidentsToExcel(activeSet, `Data-Penduduk-${safeDesa}-${stamp}`)
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#1B5E42]" />
            Ekspor Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={activeSet.length === 0}
            onClick={() => exportResidentsToCsv(activeSet, `Data-Penduduk-${safeDesa}-${stamp}`)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[#526058]" />
            Ekspor CSV (Excel Safe)
          </button>
          <button
            type="button"
            disabled={activeSet.length === 0}
            onClick={() => exportResidentsToJson(activeSet, `Cadangan-Penduduk-${safeDesa}-${stamp}`)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50"
          >
            <FileJson className="w-4 h-4 text-[#526058]" />
            Cadangan JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors ml-auto"
          >
            <Printer className="w-4 h-4 text-[#526058]" />
            Cetak Pratinjau Halaman
          </button>
        </div>
      </div>

      {/* Live Printable A4 Summary Preview */}
      <div className="print-sheet rounded-xl border border-[#D4DAD6] bg-white p-8 sm:p-10 text-black">
        <div className="flex items-center gap-4 pb-3 border-b-[3px] border-double border-black">
          <VillageEmblem
            className="w-14 h-14 shrink-0"
            logoUrl={profile.logoDataUrl}
            alt={`Logo Desa ${profile.namaDesa}`}
          />
          <div className="flex-1 text-center font-serif leading-tight">
            <p className="text-xs font-bold">
              PEMERINTAH KABUPATEN {profile.kabupaten.toUpperCase()} · KECAMATAN{' '}
              {profile.kecamatan.toUpperCase()}
            </p>
            <p className="text-lg font-bold mt-0.5">
              DESA {profile.namaDesa.toUpperCase()}
            </p>
            <p className="text-[11px] text-neutral-700 mt-0.5">{profile.alamatKantor}</p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <h3 className="text-sm font-bold tracking-wide">
            PRATINJAU RINGKASAN LAPORAN KEPENDUDUKAN
          </h3>
          <p className="text-xs text-neutral-600 mt-1">
            {scopeLabel} · Dicetak {formatIndonesianDate(stamp)}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="border border-neutral-300 rounded p-3">
            <p className="text-[11px] text-neutral-600">Total Penduduk</p>
            <p className="font-mono text-xl font-bold mt-1 tabular-nums">
              {formatNumber(stats.total)}
            </p>
          </div>
          <div className="border border-neutral-300 rounded p-3">
            <p className="text-[11px] text-neutral-600">Kepala Keluarga</p>
            <p className="font-mono text-xl font-bold mt-1 tabular-nums">
              {formatNumber(stats.kkCount)}
            </p>
          </div>
          <div className="border border-neutral-300 rounded p-3">
            <p className="text-[11px] text-neutral-600">Laki-Laki</p>
            <p className="font-mono text-xl font-bold mt-1 tabular-nums">
              {formatNumber(stats.male)} ({formatPercent(stats.male, stats.total)})
            </p>
          </div>
          <div className="border border-neutral-300 rounded p-3">
            <p className="text-[11px] text-neutral-600">Perempuan</p>
            <p className="font-mono text-xl font-bold mt-1 tabular-nums">
              {formatNumber(stats.female)} ({formatPercent(stats.female, stats.total)})
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div>
            <p className="font-semibold mb-2">Sebaran Kelompok Usia</p>
            <table className="w-full border-collapse border border-neutral-300">
              <thead>
                <tr className="bg-neutral-100">
                  <th className="border border-neutral-300 px-2.5 py-1.5 text-left">Kelompok</th>
                  <th className="border border-neutral-300 px-2 py-1.5 text-right">L</th>
                  <th className="border border-neutral-300 px-2 py-1.5 text-right">P</th>
                  <th className="border border-neutral-300 px-2.5 py-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {stats.ageDistribution.map((row) => (
                  <tr key={row.key}>
                    <td className="border border-neutral-300 px-2.5 py-1">{row.label}</td>
                    <td className="border border-neutral-300 px-2 py-1 text-right font-mono tabular-nums">
                      {formatNumber(row.laki)}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1 text-right font-mono tabular-nums">
                      {formatNumber(row.perempuan)}
                    </td>
                    <td className="border border-neutral-300 px-2.5 py-1 text-right font-mono font-semibold tabular-nums">
                      {formatNumber(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <p className="font-semibold mb-2">Sebaran per Dusun</p>
            <table className="w-full border-collapse border border-neutral-300">
              <thead>
                <tr className="bg-neutral-100">
                  <th className="border border-neutral-300 px-2.5 py-1.5 text-left">Dusun</th>
                  <th className="border border-neutral-300 px-2.5 py-1.5 text-right">Jumlah</th>
                  <th className="border border-neutral-300 px-2.5 py-1.5 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {stats.dusunBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="border border-neutral-300 px-2.5 py-3 text-center text-neutral-500">
                      Belum ada data
                    </td>
                  </tr>
                ) : (
                  stats.dusunBreakdown.map((row) => (
                    <tr key={row.name}>
                      <td className="border border-neutral-300 px-2.5 py-1">{row.name}</td>
                      <td className="border border-neutral-300 px-2.5 py-1 text-right font-mono tabular-nums">
                        {formatNumber(row.value)}
                      </td>
                      <td className="border border-neutral-300 px-2.5 py-1 text-right font-mono tabular-nums">
                        {formatPercent(row.value, stats.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
