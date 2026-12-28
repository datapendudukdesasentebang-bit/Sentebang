import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Briefcase,
  Camera,
  FileDown,
  FileText,
  Home,
  MapPin,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react';
import type { LetterRecord, Resident, VillageProfile } from '../types/village';
import {
  computeDemographics,
  computeDusunDetailedStats,
  computeRtDetailedStats,
  formatIndonesianDate,
  formatNumber,
  formatPercent,
} from '../lib/utils';
import { VillageEmblem } from './VillageEmblem';

interface DashboardViewProps {
  residents: Resident[];
  letters: LetterRecord[];
  profile: VillageProfile;
  scopeLabel?: string;
  isLoading: boolean;
  onAddManual: () => void;
  onAddPhoto: () => void;
  onGoToTable: (filter?: { dusun?: string; rt?: string }) => void;
  onGoToLetters: () => void;
  onGoToReports: () => void;
}

const GENDER_COLORS = ['#1B5E42', '#D97706'];
const STATUS_COLORS = ['#1B5E42', '#2563EB', '#D97706', '#B91C1C'];

export function DashboardView({
  residents,
  letters,
  profile,
  scopeLabel,
  isLoading,
  onAddManual,
  onAddPhoto,
  onGoToTable,
  onGoToLetters,
  onGoToReports,
}: DashboardViewProps) {
  const [rtDusunFilter, setRtDusunFilter] = useState<string>('all');

  const dusunTableStats = useMemo(() => computeDusunDetailedStats(residents), [residents]);
  const rtAllStats = useMemo(() => computeRtDetailedStats(residents), [residents]);
  const rtFilteredStats = useMemo(
    () =>
      rtDusunFilter === 'all'
        ? rtAllStats
        : rtAllStats.filter((r) => r.dusun === rtDusunFilter),
    [rtAllStats, rtDusunFilter]
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-2xl border border-[#E2E6E3] bg-white animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl border border-[#E2E6E3] bg-white animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-80 rounded-xl border border-[#E2E6E3] bg-white animate-pulse" />
          <div className="lg:col-span-4 h-80 rounded-xl border border-[#E2E6E3] bg-white animate-pulse" />
        </div>
      </div>
    );
  }

  const stats = computeDemographics(residents);
  const todayIso = new Date().toISOString().slice(0, 10);
  const recentLetters = [...letters].reverse().slice(0, 5);
  const malePct = stats.total > 0 ? (stats.male / stats.total) * 100 : 0;
  const avgHousehold =
    stats.kkCount > 0 ? (stats.total / stats.kkCount).toFixed(1).replace('.', ',') : '0';

  if (residents.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E6E3] bg-white overflow-hidden">
        <div className="bg-gradient-to-br from-[#1B5E42] via-[#164E36] to-[#103928] px-8 py-12 sm:py-16 text-center text-white">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20">
            <VillageEmblem
              className="h-10 w-10"
              logoUrl={profile.logoDataUrl}
              alt={`Logo Desa ${profile.namaDesa}`}
            />
          </div>
          <h2 className="mt-5 font-display text-2xl font-bold tracking-tight">
            Selamat Datang di Sistem Data Desa {profile.namaDesa}
          </h2>
          <p className="mt-2.5 mx-auto max-w-lg text-sm leading-relaxed text-white/80">
            Spreadsheet Anda sudah siap digunakan. Mulai tambahkan data penduduk secara manual,
            unggah foto KTP/KK, atau langsung impor dari file PDF Kartu Keluarga (KK).
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddPhoto}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Pindai Foto / PDF KK
            </button>
            <button
              type="button"
              onClick={onAddManual}
              className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Input Data Manual
            </button>
          </div>
        </div>
      </div>
    );
  }

  const genderData = [
    { name: 'Laki-Laki', value: stats.male },
    { name: 'Perempuan', value: stats.female },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Refined Civic Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1B5E42] via-[#154C35] to-[#0F3626] p-6 sm:p-7 text-white">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-20 -bottom-16 h-44 w-44 rounded-full bg-white/[0.04]"
          aria-hidden="true"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/12 border border-white/20 p-2">
              <VillageEmblem
                className="w-full h-full"
                logoUrl={profile.logoDataUrl}
                alt={`Logo Desa ${profile.namaDesa}`}
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-white/75">
                {scopeLabel ? `${scopeLabel} · ` : ''}Desa {profile.namaDesa} · Kec.{' '}
                {profile.kecamatan} · {formatIndonesianDate(todayIso)}
              </p>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight [text-wrap:balance]">
                Ringkasan Kependudukan & Layanan Desa
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-white/80">
                Terdata{' '}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatNumber(stats.total)}
                </span>{' '}
                penduduk dalam{' '}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatNumber(stats.kkCount)}
                </span>{' '}
                KK dan{' '}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatNumber(letters.length)}
                </span>{' '}
                arsip surat keluar.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAddPhoto}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              Pindai Foto / PDF KK
            </button>
            <button
              type="button"
              onClick={onGoToLetters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Buat Surat
            </button>
            <button
              type="button"
              onClick={onGoToReports}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Laporan PDF
            </button>
          </div>
        </div>
      </section>

      {/* KPI Strip — Clean Single-Elevation Cards with Icon Anchors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 transition-colors hover:border-[#CFD6D2]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#526058]">Total Penduduk</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#14201A] tabular-nums">
            {formatNumber(stats.total)}
          </p>
          <p className="mt-1.5 text-xs text-[#526058]">
            {formatNumber(stats.uniqueDusuns.length || 1)} wilayah dusun · Jiwa
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 transition-colors hover:border-[#CFD6D2]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#526058]">Kepala Keluarga (KK)</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
              <Home className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#14201A] tabular-nums">
            {formatNumber(stats.kkCount)}
          </p>
          <p className="mt-1.5 text-xs text-[#526058]">
            Rata-rata <span className="font-mono tabular-nums">{avgHousehold}</span> jiwa / KK
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 transition-colors hover:border-[#CFD6D2]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#526058]">Laki-Laki</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#1B5E42] tabular-nums">
            {formatNumber(stats.male)}
          </p>
          <div className="mt-2 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-[#EDF1EE] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1B5E42]"
                style={{ width: `${malePct}%` }}
              />
            </div>
            <p className="text-xs text-[#526058] font-mono tabular-nums">
              {formatPercent(stats.male, stats.total)} dari total penduduk
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 transition-colors hover:border-[#CFD6D2]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#526058]">Perempuan</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#B45309] tabular-nums">
            {formatNumber(stats.female)}
          </p>
          <div className="mt-2 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-[#F5F2EB] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#D97706]"
                style={{ width: `${stats.total > 0 ? 100 - malePct : 0}%` }}
              />
            </div>
            <p className="text-xs text-[#526058] font-mono tabular-nums">
              {formatPercent(stats.female, stats.total)} dari total penduduk
            </p>
          </div>
        </div>
      </div>

      {/* Rekapitulasi Jumlah Penduduk per Dusun & per RT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-6 rounded-xl border border-[#E2E6E3] bg-white overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E6E3] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#1B5E42]" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#14201A]">
                  Jumlah Penduduk per Dusun
                </h2>
                <p className="text-[11px] text-[#526058]">
                  Klik baris dusun untuk melihat daftar warganya
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-[#526058] tabular-nums">
              {formatNumber(dusunTableStats.length)} dusun
            </span>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E6E3] bg-[#F7F8F7] text-[11px] font-semibold text-[#526058]">
                  <th className="px-4 py-2.5">Dusun / Wilayah</th>
                  <th className="px-3 py-2.5 text-right">KK</th>
                  <th className="px-3 py-2.5 text-right">Laki-Laki</th>
                  <th className="px-3 py-2.5 text-right">Perempuan</th>
                  <th className="px-3 py-2.5 text-right">Jumlah</th>
                  <th className="px-4 py-2.5 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {dusunTableStats.map((row) => (
                  <tr
                    key={row.key}
                    onClick={() =>
                      onGoToTable({
                        dusun: row.dusun === 'Belum Diisi' ? undefined : row.dusun,
                      })
                    }
                    className="cursor-pointer hover:bg-[#F4F8F6] transition-colors"
                  >
                    <td className="px-4 py-2.5 font-medium text-[#14201A]">{row.dusun}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#526058] tabular-nums">
                      {formatNumber(row.kk)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#1B5E42] tabular-nums">
                      {formatNumber(row.laki)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#B45309] tabular-nums">
                      {formatNumber(row.perempuan)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#14201A] tabular-nums">
                      {formatNumber(row.total)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#738078] tabular-nums">
                      {formatPercent(row.total, stats.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#D4DAD6] bg-[#FAFBFB] font-semibold text-[#14201A]">
                  <td className="px-4 py-2.5">Total Keseluruhan</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNumber(stats.kkCount)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#1B5E42] tabular-nums">
                    {formatNumber(stats.male)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#B45309] tabular-nums">
                    {formatNumber(stats.female)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNumber(stats.total)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="xl:col-span-6 rounded-xl border border-[#E2E6E3] bg-white overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E6E3] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Home className="w-4 h-4 text-[#1B5E42]" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#14201A]">
                  Jumlah Penduduk per RT
                </h2>
                <p className="text-[11px] text-[#526058]">
                  Rincian jumlah jiwa dan gender di setiap RT / RW
                </p>
              </div>
            </div>
            {dusunTableStats.length > 1 && (
              <select
                value={rtDusunFilter}
                onChange={(e) => setRtDusunFilter(e.target.value)}
                aria-label="Filter RT berdasarkan Dusun"
                className="rounded-lg border border-[#CFD6D2] bg-white px-2.5 py-1 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Dusun</option>
                {dusunTableStats.map((d) => (
                  <option key={d.dusun} value={d.dusun}>
                    {d.dusun}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="overflow-x-auto max-h-[340px] overflow-y-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-[#E2E6E3] bg-[#F7F8F7] text-[11px] font-semibold text-[#526058]">
                  <th className="px-4 py-2.5">RT / RW</th>
                  <th className="px-3 py-2.5">Dusun</th>
                  <th className="px-3 py-2.5 text-right">KK</th>
                  <th className="px-3 py-2.5 text-right">L</th>
                  <th className="px-3 py-2.5 text-right">P</th>
                  <th className="px-3 py-2.5 text-right">Jumlah</th>
                  <th className="px-4 py-2.5 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {rtFilteredStats.map((row) => (
                  <tr
                    key={row.key}
                    onClick={() =>
                      onGoToTable({
                        dusun: row.dusun === 'Belum Diisi' ? undefined : row.dusun,
                        rt: row.rt === '-' ? undefined : row.rt,
                      })
                    }
                    className="cursor-pointer hover:bg-[#F4F8F6] transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono font-medium text-[#14201A] whitespace-nowrap">
                      RT {row.rt} / RW {row.rw}
                    </td>
                    <td className="px-3 py-2.5 text-[#526058] truncate max-w-[140px]">
                      {row.dusun}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#526058] tabular-nums">
                      {formatNumber(row.kk)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#1B5E42] tabular-nums">
                      {formatNumber(row.laki)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#B45309] tabular-nums">
                      {formatNumber(row.perempuan)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#14201A] tabular-nums">
                      {formatNumber(row.total)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#738078] tabular-nums">
                      {formatPercent(row.total, stats.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#D4DAD6] bg-[#FAFBFB] font-semibold text-[#14201A]">
                  <td className="px-4 py-2.5" colSpan={2}>
                    Total {rtDusunFilter === 'all' ? 'Semua RT' : rtDusunFilter}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNumber(rtFilteredStats.reduce((s, r) => s + r.kk, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#1B5E42] tabular-nums">
                    {formatNumber(rtFilteredStats.reduce((s, r) => s + r.laki, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#B45309] tabular-nums">
                    {formatNumber(rtFilteredStats.reduce((s, r) => s + r.perempuan, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNumber(rtFilteredStats.reduce((s, r) => s + r.total, 0))}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatPercent(
                      rtFilteredStats.reduce((s, r) => s + r.total, 0),
                      stats.total
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Charts Row 1: Age Distribution & Gender */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 rounded-xl border border-[#E2E6E3] bg-white p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#14201A]">
                Distribusi Kelompok Usia
              </h2>
              <p className="text-xs text-[#526058] mt-0.5">
                Perbandingan penduduk laki-laki dan perempuan berdasarkan rentang usia
              </p>
            </div>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.ageDistribution}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEFEF" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#526058' }}
                  axisLine={{ stroke: '#E2E6E3' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#526058' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F4F8F6' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6E3',
                    borderRadius: 10,
                    fontSize: 12,
                    boxShadow: '0 6px 18px rgba(20,32,26,0.08)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar dataKey="laki" name="Laki-Laki" fill="#1B5E42" radius={[5, 5, 0, 0]} />
                <Bar dataKey="perempuan" name="Perempuan" fill="#D97706" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-xl border border-[#E2E6E3] bg-white p-6 flex flex-col">
          <div className="mb-2">
            <h2 className="font-display text-base font-semibold text-[#14201A]">
              Komposisi Jenis Kelamin
            </h2>
            <p className="text-xs text-[#526058] mt-0.5">Proporsi warga terdata</p>
          </div>
          <div className="relative h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={genderData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={3}
                  stroke="none"
                >
                  {genderData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={
                        entry.name === 'Laki-Laki'
                          ? GENDER_COLORS[0]
                          : GENDER_COLORS[1] || GENDER_COLORS[idx % 2]
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6E3',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-[#14201A] tabular-nums">
                {formatNumber(stats.total)}
              </span>
              <span className="text-[11px] text-[#738078]">Jiwa</span>
            </div>
          </div>
          <div className="mt-auto pt-4 border-t border-[#E2E6E3] space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#334039]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1B5E42]" aria-hidden="true" />
                Laki-Laki
              </span>
              <span className="font-mono font-semibold text-[#14201A] tabular-nums">
                {formatNumber(stats.male)} · {formatPercent(stats.male, stats.total)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#334039]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#D97706]" aria-hidden="true" />
                Perempuan
              </span>
              <span className="font-mono font-semibold text-[#14201A] tabular-nums">
                {formatNumber(stats.female)} · {formatPercent(stats.female, stats.total)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Charts Row 2: Dusun Breakdown & Education */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 rounded-xl border border-[#E2E6E3] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#14201A]">
                Sebaran per Dusun / Wilayah
              </h2>
              <p className="text-xs text-[#526058] mt-0.5">
                Klik nama dusun untuk langsung menyaring data
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTable()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E42] hover:underline whitespace-nowrap"
            >
              Lihat Tabel
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-3.5">
            {stats.dusunBreakdown.slice(0, 8).map((item) => {
              const pct = stats.total > 0 ? (item.value / stats.total) * 100 : 0;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() =>
                    onGoToTable(
                      item.name === 'Belum Diisi' ? undefined : { dusun: item.name }
                    )
                  }
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#14201A] group-hover:text-[#1B5E42] transition-colors truncate pr-3">
                      {item.name}
                    </span>
                    <span className="font-mono text-[#526058] tabular-nums shrink-0">
                      {formatNumber(item.value)} jiwa · {formatPercent(item.value, stats.total)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EDF1EE] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1B5E42] to-[#2E8560] transition-all duration-300"
                      style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-xl border border-[#E2E6E3] bg-white p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#14201A]">
              Pendidikan Terakhir
            </h2>
            <p className="text-xs text-[#526058] mt-0.5">
              Jumlah penduduk menurut jenjang pendidikan
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.pendidikanBreakdown.slice(0, 7)}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEFEF" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#526058' }}
                  axisLine={{ stroke: '#E2E6E3' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334039' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F4F8F6' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6E3',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" name="Jumlah" fill="#2A7B57" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 3: Pekerjaan Teratas & Riwayat Surat Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 rounded-xl border border-[#E2E6E3] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#1B5E42]" />
              <h2 className="font-display text-sm font-semibold text-[#14201A]">
                Pekerjaan Teratas
              </h2>
            </div>
            <span className="text-[11px] text-[#738078]">
              {stats.pekerjaanBreakdown.length} kategori utama
            </span>
          </div>
          <div className="divide-y divide-[#EEF1EF]">
            {stats.pekerjaanBreakdown.slice(0, 6).map((item) => (
              <div key={item.name} className="flex items-center justify-between py-2.5 text-xs">
                <span className="text-[#334039] truncate pr-4">{item.name}</span>
                <span className="font-mono text-[#14201A] tabular-nums shrink-0">
                  {formatNumber(item.value)} · {formatPercent(item.value, stats.total)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-xl border border-[#E2E6E3] bg-white p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1B5E42]" />
              <h2 className="font-display text-sm font-semibold text-[#14201A]">
                Surat Desa Terbaru
              </h2>
            </div>
            <button
              type="button"
              onClick={onGoToLetters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E42] hover:underline whitespace-nowrap"
            >
              Kelola Surat
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentLetters.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
              <p className="text-xs text-[#526058]">
                Belum ada surat yang diarsipkan. Buat surat desa pertama dari menu Surat Desa.
              </p>
              <button
                type="button"
                onClick={onGoToLetters}
                className="mt-3 rounded-lg border border-[#1B5E42] px-3.5 py-1.5 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0]"
              >
                Buat Surat Baru
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1EF]">
              {recentLetters.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#14201A] truncate">
                      {item.judulSurat}
                    </p>
                    <p className="text-[11px] text-[#526058] truncate">
                      {item.namaPenduduk || '-'} ·{' '}
                      <span className="font-mono">{item.nomorSurat}</span>
                    </p>
                  </div>
                  <span className="text-[11px] text-[#738078] tabular-nums shrink-0">
                    {formatIndonesianDate(item.tanggalSurat)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Compact Demographic Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-[#14201A] mb-3">Agama</h2>
          <div className="divide-y divide-[#EEF1EF]">
            {stats.agamaBreakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-2 text-xs">
                <span className="text-[#334039]">{item.name}</span>
                <span className="font-mono text-[#14201A] tabular-nums">
                  {formatNumber(item.value)} · {formatPercent(item.value, stats.total)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-[#14201A] mb-3">
            Status Perkawinan
          </h2>
          <div className="divide-y divide-[#EEF1EF]">
            {stats.kawinBreakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-2 text-xs">
                <span className="text-[#334039]">{item.name}</span>
                <span className="font-mono text-[#14201A] tabular-nums">
                  {formatNumber(item.value)} · {formatPercent(item.value, stats.total)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-[#14201A] mb-3">
            Status Kependudukan
          </h2>
          <div className="divide-y divide-[#EEF1EF]">
            {stats.statusBreakdown.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between py-2 text-xs">
                <span className="flex items-center gap-2 text-[#334039]">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }}
                    aria-hidden="true"
                  />
                  {item.name}
                </span>
                <span className="font-mono text-[#14201A] tabular-nums">
                  {formatNumber(item.value)} · {formatPercent(item.value, stats.total)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
