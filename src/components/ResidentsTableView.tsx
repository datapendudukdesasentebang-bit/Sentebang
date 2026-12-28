import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Eye,
  FileText,
  Filter,
  Home,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { FilterState, Resident, VillageProfile } from '../types/village';
import {
  AGE_GROUPS,
  AGAMA_OPTIONS,
  PENDIDIKAN_OPTIONS,
  STATUS_KEPENDUDUKAN_OPTIONS,
  STATUS_PERKAWINAN_OPTIONS,
} from '../types/village';
import {
  calculateAge,
  describeActiveFilters,
  exportResidentsToCsv,
  exportResidentsToExcel,
  formatIndonesianDate,
  formatNumber,
  hasActiveFilters,
  normalizeNik,
} from '../lib/utils';
import { generateResidentTablePdf } from '../lib/pdf';

interface ResidentsTableViewProps {
  residents: Resident[];
  filteredResidents: Resident[];
  filters: FilterState;
  profile: VillageProfile;
  isLoading: boolean;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onAddManual: () => void;
  onAddPhoto: () => void;
  onViewDetail: (resident: Resident) => void;
  onEdit: (resident: Resident) => void;
  onCreateLetter: (resident: Resident) => void;
  onRequestDelete: (residentsToDelete: Resident[]) => void;
}

type SortKey = 'nama' | 'nik' | 'noKK' | 'tanggalLahir' | 'dusun' | 'statusKependudukan';
type ViewMode = 'grouped' | 'table';
type GroupSortKey = 'noKK' | 'headName' | 'dusun' | 'memberCount';

const FAMILY_RELATION_RANK: Record<string, number> = {
  'kepala keluarga': 0,
  suami: 1,
  istri: 2,
  anak: 3,
  menantu: 4,
  cucu: 5,
  'orang tua': 6,
  mertua: 7,
  'famili lain': 8,
  pembantu: 9,
  lainnya: 10,
};

const NO_KK_EMPTY_KEY = '__NO_KK__';

interface KkGroup {
  key: string;
  noKK: string;
  hasNoKK: boolean;
  headName: string;
  dusun: string;
  rt: string;
  rw: string;
  alamat: string;
  members: Resident[];
  laki: number;
  perempuan: number;
}

function getRelationRank(rel: string): number {
  const key = (rel || '').trim().toLowerCase();
  if (key in FAMILY_RELATION_RANK) return FAMILY_RELATION_RANK[key];
  return 11;
}

export function ResidentsTableView({
  residents,
  filteredResidents,
  filters,
  profile,
  isLoading,
  onChangeFilters,
  onResetFilters,
  onAddManual,
  onAddPhoto,
  onViewDetail,
  onEdit,
  onCreateLetter,
  onRequestDelete,
}: ResidentsTableViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
  const [showFilters, setShowFilters] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [groupSortKey, setGroupSortKey] = useState<GroupSortKey>('noKK');
  const [groupSortDir, setGroupSortDir] = useState<'asc' | 'desc'>('asc');
  const [pageSize, setPageSize] = useState(25);
  const [kkPageSize, setKkPageSize] = useState(15);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set());

  const uniqueDusuns = useMemo(() => {
    const s = new Set<string>();
    for (const r of residents) {
      if (r.dusun?.trim()) s.add(r.dusun.trim());
    }
    return Array.from(s).sort();
  }, [residents]);

  const uniqueRts = useMemo(() => {
    const s = new Set<string>();
    for (const r of residents) {
      if (r.rt?.trim()) s.add(r.rt.trim());
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [residents]);

  const sorted = useMemo(() => {
    const copy = [...filteredResidents];
    copy.sort((a, b) => {
      const av = (a[sortKey] || '').toString().toLowerCase();
      const bv = (b[sortKey] || '').toString().toLowerCase();
      const cmp = av.localeCompare(bv, 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filteredResidents, sortKey, sortDir]);

  // Group filtered residents by No. KK
  const kkGroups = useMemo<KkGroup[]>(() => {
    const map = new Map<string, Resident[]>();
    for (const r of filteredResidents) {
      const normalized = normalizeNik(r.noKK);
      const rawTrim = (r.noKK || '').trim();
      const key = normalized || rawTrim || NO_KK_EMPTY_KEY;
      const list = map.get(key);
      if (list) list.push(r);
      else map.set(key, [r]);
    }

    const groups: KkGroup[] = [];
    for (const [key, members] of map.entries()) {
      const ordered = [...members].sort((a, b) => {
        const ra = getRelationRank(a.hubunganKeluarga);
        const rb = getRelationRank(b.hubunganKeluarga);
        if (ra !== rb) return ra - rb;
        if (ra === 3 && a.tanggalLahir && b.tanggalLahir) {
          return a.tanggalLahir.localeCompare(b.tanggalLahir);
        }
        return (a.nama || '').localeCompare(b.nama || '', 'id');
      });

      const head =
        ordered.find((m) => (m.hubunganKeluarga || '').trim().toLowerCase() === 'kepala keluarga') ??
        ordered[0];
      const withDusun = ordered.find((m) => m.dusun?.trim()) ?? head;
      const withRt = ordered.find((m) => m.rt?.trim() || m.rw?.trim()) ?? head;
      const withAlamat = ordered.find((m) => m.alamat?.trim()) ?? head;

      let laki = 0;
      let perempuan = 0;
      for (const m of ordered) {
        if (m.jenisKelamin === 'Laki-Laki') laki++;
        else if (m.jenisKelamin === 'Perempuan') perempuan++;
      }

      groups.push({
        key,
        noKK: key === NO_KK_EMPTY_KEY ? 'Belum Ada No. KK' : head.noKK?.trim() || key,
        hasNoKK: key !== NO_KK_EMPTY_KEY,
        headName: head.nama || '(Tanpa Nama)',
        dusun: withDusun.dusun?.trim() || '',
        rt: withRt.rt?.trim() || '',
        rw: withRt.rw?.trim() || '',
        alamat: withAlamat.alamat?.trim() || '',
        members: ordered,
        laki,
        perempuan,
      });
    }

    groups.sort((a, b) => {
      // Always keep residents without No. KK at the bottom
      if (a.hasNoKK !== b.hasNoKK) return a.hasNoKK ? -1 : 1;
      let cmp = 0;
      if (groupSortKey === 'memberCount') {
        cmp = a.members.length - b.members.length;
      } else if (groupSortKey === 'headName') {
        cmp = a.headName.localeCompare(b.headName, 'id');
      } else if (groupSortKey === 'dusun') {
        cmp = a.dusun.localeCompare(b.dusun, 'id') || a.rt.localeCompare(b.rt, 'id', { numeric: true });
      } else {
        cmp = a.noKK.localeCompare(b.noKK, 'id', { numeric: true });
      }
      if (cmp === 0) cmp = a.headName.localeCompare(b.headName, 'id');
      return groupSortDir === 'asc' ? cmp : -cmp;
    });

    return groups;
  }, [filteredResidents, groupSortKey, groupSortDir]);

  // Flat list aligned with active view mode for PDF/Excel/CSV export
  const exportList = useMemo(
    () => (viewMode === 'grouped' ? kkGroups.flatMap((g) => g.members) : sorted),
    [viewMode, kkGroups, sorted]
  );

  const activePageSize = viewMode === 'grouped' ? kkPageSize : pageSize;
  const totalUnits = viewMode === 'grouped' ? kkGroups.length : sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalUnits / activePageSize));
  const currentPage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, currentPage, pageSize]);

  const pageGroups = useMemo(() => {
    const start = (currentPage - 1) * kkPageSize;
    return kkGroups.slice(start, start + kkPageSize);
  }, [kkGroups, currentPage, kkPageSize]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.jenisKelamin !== 'all') count++;
    if (filters.dusun !== 'all') count++;
    if (filters.rt !== 'all') count++;
    if (filters.agama !== 'all') count++;
    if (filters.statusPerkawinan !== 'all') count++;
    if (filters.pendidikan !== 'all') count++;
    if (filters.statusKependudukan !== 'all') count++;
    if (filters.kelompokUsia !== 'all') count++;
    return count;
  }, [filters]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleGroupCollapse = (key: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allOnPageCollapsed =
    pageGroups.length > 0 && pageGroups.every((g) => collapsedKeys.has(g.key));

  const toggleAllGroupsOnPage = () => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (allOnPageCollapsed) {
        pageGroups.forEach((g) => next.delete(g.key));
      } else {
        pageGroups.forEach((g) => next.add(g.key));
      }
      return next;
    });
  };

  const allOnPageSelected =
    pageItems.length > 0 && pageItems.every((item) => selectedIds.has(item.id));

  const toggleAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        pageItems.forEach((i) => next.delete(i.id));
      } else {
        pageItems.forEach((i) => next.add(i.id));
      }
      return next;
    });
  };

  const toggleGroupSelection = (members: Resident[]) => {
    const allSelected = members.length > 0 && members.every((m) => selectedIds.has(m.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        members.forEach((m) => next.delete(m.id));
      } else {
        members.forEach((m) => next.add(m.id));
      }
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedResidents = useMemo(
    () => residents.filter((r) => selectedIds.has(r.id)),
    [residents, selectedIds]
  );

  const handleBulkDelete = () => {
    if (selectedResidents.length === 0) return;
    onRequestDelete(selectedResidents);
    setSelectedIds(new Set());
  };

  const updateFilter = (key: keyof FilterState, value: string) => {
    onChangeFilters({ ...filters, [key]: value });
    setPage(1);
  };

  const validKkCount = useMemo(
    () => kkGroups.filter((g) => g.hasNoKK).length,
    [kkGroups]
  );

  const fileStamp = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Filter Toggle, Export, Actions */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#738078] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Cari NIK, No. KK, nama, dusun, alamat, atau pekerjaan..."
              className="w-full rounded-lg border border-[#CFD6D2] bg-[#FAFBFB] pl-10 pr-4 py-2 text-sm text-[#14201A] placeholder:text-[#738078] focus:bg-white focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* View Mode Toggle: Per No. KK vs Daftar Tabel */}
            <div
              className="inline-flex rounded-lg border border-[#CFD6D2] bg-[#F7F8F7] p-0.5"
              role="group"
              aria-label="Mode tampilan data penduduk"
            >
              <button
                type="button"
                onClick={() => {
                  setViewMode('grouped');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'grouped'
                    ? 'bg-[#1B5E42] text-white shadow-sm'
                    : 'text-[#526058] hover:text-[#14201A]'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                Per No. KK
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('table');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-[#1B5E42] text-white shadow-sm'
                    : 'text-[#526058] hover:text-[#14201A]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Tabel
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                showFilters || activeFilterCount > 0
                  ? 'border-[#1B5E42] bg-[#ECF4F0] text-[#1B5E42]'
                  : 'border-[#CFD6D2] bg-white text-[#14201A] hover:bg-[#F1F4F2]'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>

            {hasActiveFilters(filters) && (
              <button
                type="button"
                onClick={() => {
                  onResetFilters();
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#526058] hover:text-[#14201A] hover:bg-[#F1F4F2] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}

            <button
              type="button"
              disabled={exportList.length === 0}
              onClick={() =>
                generateResidentTablePdf(
                  exportList,
                  profile,
                  `${describeActiveFilters(filters)}${viewMode === 'grouped' ? ' (Dikelompokkan per No. KK)' : ''}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50 whitespace-nowrap"
              title="Unduh Daftar PDF"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>

            <button
              type="button"
              disabled={exportList.length === 0}
              onClick={() =>
                exportResidentsToExcel(exportList, `Data-Penduduk-${profile.namaDesa}-${fileStamp}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50 whitespace-nowrap"
              title="Unduh Excel .xlsx"
            >
              Excel
            </button>

            <button
              type="button"
              disabled={exportList.length === 0}
              onClick={() =>
                exportResidentsToCsv(exportList, `Data-Penduduk-${profile.namaDesa}-${fileStamp}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50 whitespace-nowrap"
              title="Unduh CSV"
            >
              CSV
            </button>
          </div>
        </div>

        {/* Multi-facet Filter Panel */}
        {showFilters && (
          <div className="pt-3 border-t border-[#E2E6E3] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">
                Jenis Kelamin
              </label>
              <select
                value={filters.jenisKelamin}
                onChange={(e) => updateFilter('jenisKelamin', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua</option>
                <option value="Laki-Laki">Laki-Laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">
                Dusun / Wilayah
              </label>
              <select
                value={filters.dusun}
                onChange={(e) => updateFilter('dusun', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Dusun</option>
                {uniqueDusuns.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                <option value="Belum Diisi">Belum Diisi</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">RT</label>
              <select
                value={filters.rt}
                onChange={(e) => updateFilter('rt', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs font-mono text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua RT</option>
                {uniqueRts.map((item) => (
                  <option key={item} value={item}>
                    RT {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">
                Kelompok Usia
              </label>
              <select
                value={filters.kelompokUsia}
                onChange={(e) => updateFilter('kelompokUsia', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Usia</option>
                {AGE_GROUPS.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">
                Status Kependudukan
              </label>
              <select
                value={filters.statusKependudukan}
                onChange={(e) => updateFilter('statusKependudukan', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Status</option>
                {STATUS_KEPENDUDUKAN_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">Agama</label>
              <select
                value={filters.agama}
                onChange={(e) => updateFilter('agama', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Agama</option>
                {AGAMA_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">
                Status Perkawinan
              </label>
              <select
                value={filters.statusPerkawinan}
                onChange={(e) => updateFilter('statusPerkawinan', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Status</option>
                {STATUS_PERKAWINAN_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#526058] mb-1">
                Pendidikan Terakhir
              </label>
              <select
                value={filters.pendidikan}
                onChange={(e) => updateFilter('pendidikan', e.target.value)}
                className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
              >
                <option value="all">Semua Jenjang Pendidikan</option>
                {PENDIDIKAN_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Active count, group controls & Bulk selection bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#526058]">
          <div>
            Menampilkan{' '}
            <span className="font-mono font-semibold text-[#14201A] tabular-nums">
              {formatNumber(sorted.length)}
            </span>{' '}
            dari{' '}
            <span className="font-mono font-semibold text-[#14201A] tabular-nums">
              {formatNumber(residents.length)}
            </span>{' '}
            penduduk
            {viewMode === 'grouped' && sorted.length > 0 && (
              <>
                {' '}
                dalam{' '}
                <span className="font-mono font-semibold text-[#1B5E42] tabular-nums">
                  {formatNumber(validKkCount)}
                </span>{' '}
                No. KK
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'grouped' && pageGroups.length > 0 && (
              <>
                <div className="inline-flex items-center gap-1.5">
                  <span className="hidden sm:inline text-[11px] text-[#738078]">Urutkan:</span>
                  <select
                    value={groupSortKey}
                    onChange={(e) => {
                      setGroupSortKey(e.target.value as GroupSortKey);
                      setPage(1);
                    }}
                    aria-label="Urutkan kelompok KK"
                    className="rounded-md border border-[#CFD6D2] bg-white px-2 py-1 text-xs text-[#14201A] focus:border-[#1B5E42] focus:outline-none"
                  >
                    <option value="noKK">No. KK</option>
                    <option value="headName">Kepala Keluarga</option>
                    <option value="dusun">Wilayah / Dusun</option>
                    <option value="memberCount">Jumlah Anggota</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setGroupSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                    title={groupSortDir === 'asc' ? 'Urut Naik' : 'Urut Turun'}
                    className="rounded-md border border-[#CFD6D2] bg-white p-1 text-[#526058] hover:text-[#14201A] hover:bg-[#F1F4F2]"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={toggleAllGroupsOnPage}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CFD6D2] bg-white px-2.5 py-1 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2]"
                >
                  {allOnPageCollapsed ? (
                    <>
                      <ChevronsUpDown className="w-3.5 h-3.5" />
                      Buka Semua
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="w-3.5 h-3.5" />
                      Tutup Semua
                    </>
                  )}
                </button>
              </>
            )}

            {selectedResidents.length > 0 && (
              <div className="flex items-center gap-2 pl-2 border-l border-[#E2E6E3]">
                <span className="font-medium text-[#14201A]">
                  {selectedResidents.length} dipilih
                </span>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="inline-flex items-center gap-1 rounded-md bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Terpilih
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-2.5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-10 rounded bg-[#F1F4F2] animate-pulse" />
            ))}
          </div>
        ) : residents.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h3 className="font-display text-base font-semibold text-[#14201A]">
              Belum Ada Data Penduduk
            </h3>
            <p className="mt-1.5 text-sm text-[#526058]">
              Tambahkan data pertama secara manual atau pindai foto KTP / Kartu Keluarga.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={onAddPhoto}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] px-4 py-2 text-sm font-medium text-white hover:bg-[#144732] transition-colors"
              >
                <Camera className="w-4 h-4" />
                Pindai Foto
              </button>
              <button
                type="button"
                onClick={onAddManual}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-sm font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Input Manual
              </button>
            </div>
          </div>
        ) : sorted.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h3 className="font-display text-base font-semibold text-[#14201A]">
              Tidak Ada Data yang Cocok
            </h3>
            <p className="mt-1 text-sm text-[#526058]">
              Coba ubah kata kunci pencarian atau reset filter yang aktif.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Semua Filter
            </button>
          </div>
        ) : viewMode === 'grouped' ? (
          <>
            <div className="divide-y divide-[#E2E6E3]">
              {pageGroups.map((group) => {
                const isCollapsed = collapsedKeys.has(group.key);
                const allGroupSelected =
                  group.members.length > 0 &&
                  group.members.every((m) => selectedIds.has(m.id));
                const someGroupSelected =
                  !allGroupSelected && group.members.some((m) => selectedIds.has(m.id));
                const locationText = [
                  group.dusun ? `Dusun ${group.dusun}` : '',
                  group.rt || group.rw ? `RT ${group.rt || '-'} / RW ${group.rw || '-'}` : '',
                  group.alamat || '',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <div key={group.key} className="bg-white">
                    {/* KK Group Header */}
                    <div
                      className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        allGroupSelected
                          ? 'bg-[#ECF4F0]'
                          : group.hasNoKK
                            ? 'bg-[#F4F8F6]/70 hover:bg-[#ECF4F0]/60'
                            : 'bg-[#FFFBEB]/70 hover:bg-[#FEF3C7]/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={allGroupSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someGroupSelected;
                          }}
                          onChange={() => toggleGroupSelection(group.members)}
                          aria-label={`Pilih semua anggota KK ${group.noKK}`}
                          className="rounded border-[#CFD6D2] accent-[#1B5E42] shrink-0"
                        />
                        <button
                          type="button"
                          onClick={() => toggleGroupCollapse(group.key)}
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="w-4 h-4 text-[#526058] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#1B5E42] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                              <span
                                className={`font-mono text-xs sm:text-sm font-bold tabular-nums ${
                                  group.hasNoKK ? 'text-[#14201A]' : 'text-[#B45309] italic font-sans font-semibold'
                                }`}
                              >
                                {group.hasNoKK ? `No. KK: ${group.noKK}` : 'Belum Ada No. KK'}
                              </span>
                              <span className="text-xs font-medium text-[#1B5E42] truncate">
                                KK: {group.headName}
                              </span>
                            </div>
                            {locationText && (
                              <p className="text-[11px] text-[#526058] truncate mt-0.5">
                                {locationText}
                              </p>
                            )}
                          </div>
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-[11px] shrink-0 pl-7 sm:pl-0">
                        <span className="font-mono font-semibold text-[#14201A] tabular-nums">
                          {formatNumber(group.members.length)} jiwa
                        </span>
                        <span className="text-[#CBD5D0]">|</span>
                        <span className="font-mono text-[#1B5E42] tabular-nums">
                          {formatNumber(group.laki)} L
                        </span>
                        <span className="font-mono text-[#B45309] tabular-nums">
                          {formatNumber(group.perempuan)} P
                        </span>
                      </div>
                    </div>

                    {/* Family Members Table */}
                    {!isCollapsed && (
                      <div className="overflow-x-auto border-t border-[#E2E6E3]">
                        <table className="w-full text-left border-collapse min-w-[900px]">
                          <thead>
                            <tr className="border-b border-[#EEF1EF] bg-[#FAFBFB] text-[10px] font-semibold text-[#738078] uppercase tracking-wider">
                              <th className="w-10 px-3 py-2 text-center"></th>
                              <th className="px-3 py-2">Nama & Hubungan</th>
                              <th className="px-3 py-2">NIK</th>
                              <th className="px-3 py-2">JK</th>
                              <th className="px-3 py-2">Tempat, Tgl Lahir</th>
                              <th className="px-3 py-2">Pendidikan</th>
                              <th className="px-3 py-2">Pekerjaan & Agama</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="px-3 py-2 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F4F2] text-xs">
                            {group.members.map((r) => {
                              const age = calculateAge(r.tanggalLahir);
                              const isSelected = selectedIds.has(r.id);
                              const isHead =
                                (r.hubunganKeluarga || '').trim().toLowerCase() ===
                                'kepala keluarga';
                              return (
                                <tr
                                  key={r.id}
                                  className={`transition-colors ${
                                    isSelected ? 'bg-[#ECF4F0]/55' : 'hover:bg-[#FAFBFB]'
                                  }`}
                                >
                                  <td className="px-3 py-2.5 text-center">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => toggleOne(r.id)}
                                      aria-label={`Pilih ${r.nama}`}
                                      className="rounded border-[#CFD6D2] accent-[#1B5E42]"
                                    />
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <button
                                      type="button"
                                      onClick={() => onViewDetail(r)}
                                      className="text-left group"
                                    >
                                      <p className="font-semibold text-[#14201A] group-hover:text-[#1B5E42] transition-colors">
                                        {r.nama || '(Tanpa Nama)'}
                                      </p>
                                      <p className="text-[11px] text-[#526058]">
                                        <span className={isHead ? 'font-semibold text-[#1B5E42]' : ''}>
                                          {r.hubunganKeluarga || '-'}
                                        </span>
                                        {r.statusPerkawinan ? ` · ${r.statusPerkawinan}` : ''}
                                      </p>
                                    </button>
                                  </td>
                                  <td className="px-3 py-2.5 font-mono text-[#14201A] tabular-nums whitespace-nowrap">
                                    {r.nik || '-'}
                                  </td>
                                  <td className="px-3 py-2.5 text-[#334039] whitespace-nowrap">
                                    {r.jenisKelamin === 'Laki-Laki'
                                      ? 'L'
                                      : r.jenisKelamin === 'Perempuan'
                                        ? 'P'
                                        : '-'}
                                  </td>
                                  <td className="px-3 py-2.5 text-[#334039]">
                                    <p>{r.tempatLahir || '-'}</p>
                                    <p className="text-[11px] text-[#526058] tabular-nums">
                                      {r.tanggalLahir ? formatIndonesianDate(r.tanggalLahir) : '-'}
                                      {age !== null ? ` · ${age} th` : ''}
                                    </p>
                                  </td>
                                  <td className="px-3 py-2.5 text-[#334039]">
                                    <p className="truncate max-w-[140px]">{r.pendidikan || '-'}</p>
                                  </td>
                                  <td className="px-3 py-2.5 text-[#334039]">
                                    <p className="truncate max-w-[160px]">{r.pekerjaan || '-'}</p>
                                    <p className="text-[11px] text-[#526058]">{r.agama || '-'}</p>
                                  </td>
                                  <td className="px-3 py-2.5 whitespace-nowrap">
                                    <span
                                      className={`text-xs font-medium ${
                                        r.statusKependudukan === 'Meninggal'
                                          ? 'text-[#B91C1C]'
                                          : r.statusKependudukan === 'Pindah'
                                            ? 'text-[#B45309]'
                                            : r.statusKependudukan === 'Pendatang'
                                              ? 'text-[#1D4ED8]'
                                              : 'text-[#1B5E42]'
                                      }`}
                                    >
                                      {r.statusKependudukan || 'Tetap'}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => onViewDetail(r)}
                                        title="Lihat Detail"
                                        className="p-1.5 rounded-md text-[#526058] hover:text-[#14201A] hover:bg-[#EDF1EE] transition-colors"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onCreateLetter(r)}
                                        title="Buat Surat Desa"
                                        className="p-1.5 rounded-md text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors"
                                      >
                                        <FileText className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onEdit(r)}
                                        title="Edit Data"
                                        className="p-1.5 rounded-md text-[#526058] hover:text-[#14201A] hover:bg-[#EDF1EE] transition-colors"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onRequestDelete([r])}
                                        title="Hapus Data"
                                        className="p-1.5 rounded-md text-[#526058] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer (per KK) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6E3] bg-[#FAFBFB] px-4 py-3 text-xs text-[#526058]">
              <div className="flex items-center gap-2">
                <span>KK per halaman</span>
                <select
                  value={kkPageSize}
                  onChange={(e) => {
                    setKkPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded border border-[#CFD6D2] bg-white px-2 py-1 text-xs text-[#14201A]"
                >
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums">
                  Halaman {currentPage} / {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-[#CFD6D2] bg-white p-1.5 text-[#14201A] hover:bg-[#F1F4F2] disabled:opacity-40"
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border border-[#CFD6D2] bg-white p-1.5 text-[#14201A] hover:bg-[#F1F4F2] disabled:opacity-40"
                    aria-label="Halaman berikutnya"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px]">
                <thead>
                  <tr className="border-b border-[#E2E6E3] bg-[#F7F8F7] text-[11px] font-semibold text-[#526058]">
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleAllOnPage}
                        aria-label="Pilih semua baris di halaman ini"
                        className="rounded border-[#CFD6D2] accent-[#1B5E42]"
                      />
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('nama')}
                        className="inline-flex items-center gap-1 hover:text-[#14201A]"
                      >
                        Nama Lengkap
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('nik')}
                        className="inline-flex items-center gap-1 hover:text-[#14201A]"
                      >
                        NIK / No. KK
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3">JK</th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('tanggalLahir')}
                        className="inline-flex items-center gap-1 hover:text-[#14201A]"
                      >
                        Tempat, Tgl Lahir
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('dusun')}
                        className="inline-flex items-center gap-1 hover:text-[#14201A]"
                      >
                        Wilayah
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3">Pekerjaan & Agama</th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('statusKependudukan')}
                        className="inline-flex items-center gap-1 hover:text-[#14201A]"
                      >
                        Status
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EF] text-xs">
                  {pageItems.map((r) => {
                    const age = calculateAge(r.tanggalLahir);
                    const isSelected = selectedIds.has(r.id);
                    return (
                      <tr
                        key={r.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-[#ECF4F0]/55' : 'hover:bg-[#FAFBFB]'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleOne(r.id)}
                            aria-label={`Pilih ${r.nama}`}
                            className="rounded border-[#CFD6D2] accent-[#1B5E42]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => onViewDetail(r)}
                            className="text-left group"
                          >
                            <p className="font-semibold text-[#14201A] group-hover:text-[#1B5E42] transition-colors">
                              {r.nama || '(Tanpa Nama)'}
                            </p>
                            <p className="text-[11px] text-[#526058]">
                              {r.hubunganKeluarga || '-'}
                              {r.statusPerkawinan ? ` · ${r.statusPerkawinan}` : ''}
                            </p>
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">
                          <p className="text-[#14201A]">{r.nik || '-'}</p>
                          <p className="text-[11px] text-[#738078]">{r.noKK || '-'}</p>
                        </td>
                        <td className="px-3 py-2.5 text-[#334039] whitespace-nowrap">
                          {r.jenisKelamin === 'Laki-Laki'
                            ? 'L'
                            : r.jenisKelamin === 'Perempuan'
                              ? 'P'
                              : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-[#334039]">
                          <p>{r.tempatLahir || '-'}</p>
                          <p className="text-[11px] text-[#526058] tabular-nums">
                            {r.tanggalLahir ? formatIndonesianDate(r.tanggalLahir) : '-'}
                            {age !== null ? ` · ${age} th` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-[#334039]">
                          <p>{r.dusun || '-'}</p>
                          <p className="text-[11px] text-[#526058] font-mono tabular-nums">
                            {r.rt || r.rw ? `RT ${r.rt || '-'} / RW ${r.rw || '-'}` : '-'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-[#334039]">
                          <p className="truncate max-w-[160px]">{r.pekerjaan || '-'}</p>
                          <p className="text-[11px] text-[#526058]">{r.agama || '-'}</p>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              r.statusKependudukan === 'Meninggal'
                                ? 'text-[#B91C1C]'
                                : r.statusKependudukan === 'Pindah'
                                  ? 'text-[#B45309]'
                                  : r.statusKependudukan === 'Pendatang'
                                    ? 'text-[#1D4ED8]'
                                    : 'text-[#1B5E42]'
                            }`}
                          >
                            {r.statusKependudukan || 'Tetap'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onViewDetail(r)}
                              title="Lihat Detail"
                              className="p-1.5 rounded-md text-[#526058] hover:text-[#14201A] hover:bg-[#EDF1EE] transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onCreateLetter(r)}
                              title="Buat Surat Desa"
                              className="p-1.5 rounded-md text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit(r)}
                              title="Edit Data"
                              className="p-1.5 rounded-md text-[#526058] hover:text-[#14201A] hover:bg-[#EDF1EE] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDelete([r])}
                              title="Hapus Data"
                              className="p-1.5 rounded-md text-[#526058] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6E3] bg-[#FAFBFB] px-4 py-3 text-xs text-[#526058]">
              <div className="flex items-center gap-2">
                <span>Baris per halaman</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded border border-[#CFD6D2] bg-white px-2 py-1 text-xs text-[#14201A]"
                >
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums">
                  Halaman {currentPage} / {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-[#CFD6D2] bg-white p-1.5 text-[#14201A] hover:bg-[#F1F4F2] disabled:opacity-40"
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border border-[#CFD6D2] bg-white p-1.5 text-[#14201A] hover:bg-[#F1F4F2] disabled:opacity-40"
                    aria-label="Halaman berikutnya"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
