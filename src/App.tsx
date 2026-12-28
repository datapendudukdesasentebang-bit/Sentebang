import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type {
  AppUser,
  FilterState,
  LetterRecord,
  Resident,
  ResidentFormData,
  SheetMetadata,
  VillageProfile,
} from './types/village';
import { DEFAULT_VILLAGE_PROFILE, INITIAL_FILTERS, ROLE_LABELS } from './types/village';
import { clearAccessToken, googleSignIn, initAuth, logout } from './lib/auth';
import {
  appendLetterRecord,
  appendResidents,
  appendUserRecord,
  createVillageSpreadsheet,
  deleteSheetRows,
  ensureRequiredTabs,
  inspectSpreadsheet,
  listAppSpreadsheets,
  readAllVillageData,
  saveVillageProfile,
  SheetsApiError,
  TAB_PENDUDUK,
  TAB_PENGATURAN,
  TAB_PENGGUNA,
  TAB_SURAT,
  updateLetterRow,
  updateResidentRow,
  updateUserRow,
} from './lib/sheets';
import { filterResidents, formatNumber, normalizeNik } from './lib/utils';
import { VillageEmblem } from './components/VillageEmblem';
import { SignedOutLanding } from './components/SignedOutLanding';
import { RoleLoginView } from './components/RoleLoginView';
import { SpreadsheetPickerModal } from './components/SpreadsheetPickerModal';
import { DashboardView } from './components/DashboardView';
import { ResidentsTableView } from './components/ResidentsTableView';
import { ResidentDetailModal } from './components/ResidentDetailModal';
import { ResidentFormModal } from './components/ResidentFormModal';
import { LettersView } from './components/LettersView';
import { ReportsExportView } from './components/ReportsExportView';
import { SettingsView } from './components/SettingsView';
import { UserManagementView } from './components/UserManagementView';
import { ConfirmDialog } from './components/ConfirmDialog';

type NavSection = 'dashboard' | 'residents' | 'letters' | 'reports' | 'users' | 'settings';

const STORAGE_KEY_SHEET_ID = 'sentebang_active_spreadsheet_id';

interface PendingConfirm {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => Promise<void>;
}

export default function App() {
  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Navigation & layout
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Spreadsheet & data state
  const [sheetMeta, setSheetMeta] = useState<SheetMetadata | null>(null);
  const [driveFiles, setDriveFiles] = useState<
    Array<{ id: string; name: string; modifiedTime: string; webViewLink?: string }>
  >([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isLoadingDriveList, setIsLoadingDriveList] = useState(false);
  const [isSheetBusy, setIsSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [residents, setResidents] = useState<Resident[]>([]);
  const [letters, setLetters] = useState<LetterRecord[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [activeRoleUser, setActiveRoleUser] = useState<AppUser | null>(null);
  const [profile, setProfile] = useState<VillageProfile>(DEFAULT_VILLAGE_PROFILE);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Filters
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);

  // Modals & cross-view state
  const [formOpen, setFormOpen] = useState(false);
  const [formInitialMode, setFormInitialMode] = useState<'manual' | 'photo'>('manual');
  const [editingResident, setEditingResident] = useState<Resident | null>(null);
  const [detailResident, setDetailResident] = useState<Resident | null>(null);
  const [letterPreselected, setLetterPreselected] = useState<Resident | null>(null);

  // Confirmation dialog (mandatory for all mutations/deletes on Google Sheets)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  // Transient feedback toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4000);
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof SheetsApiError && err.status === 401) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice('Sesi Google Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.');
        return;
      }
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat mengakses Google Sheets.';
      setDataError(message);
      showToast(message, 'error');
    },
    [showToast]
  );

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const loadDriveList = useCallback(
    async (accessToken: string) => {
      setIsLoadingDriveList(true);
      setSheetError(null);
      try {
        const files = await listAppSpreadsheets(accessToken);
        setDriveFiles(files);
        return files;
      } catch (err) {
        handleApiError(err);
        return [];
      } finally {
        setIsLoadingDriveList(false);
      }
    },
    [handleApiError]
  );

  const loadSpreadsheetData = useCallback(
    async (accessToken: string, meta: SheetMetadata) => {
      setIsLoadingData(true);
      setDataError(null);
      try {
        const readyMeta = await ensureRequiredTabs(accessToken, meta);
        setSheetMeta(readyMeta);
        const residentTab =
          readyMeta.tabs.find((t) => t.title === TAB_PENDUDUK)?.title ?? TAB_PENDUDUK;
        const letterTab =
          readyMeta.tabs.find((t) => t.title === TAB_SURAT)?.title ?? TAB_SURAT;
        const settingsTab =
          readyMeta.tabs.find((t) => t.title === TAB_PENGATURAN)?.title ?? TAB_PENGATURAN;
        const usersTab =
          readyMeta.tabs.find((t) => t.title === TAB_PENGGUNA)?.title ?? TAB_PENGGUNA;

        const data = await readAllVillageData(
          accessToken,
          readyMeta.spreadsheetId,
          residentTab,
          letterTab,
          settingsTab,
          usersTab
        );
        setResidents(data.residents);
        setLetters(data.letters);
        setProfile(data.profile);
        setUsers(data.users);
      } catch (err) {
        handleApiError(err);
      } finally {
        setIsLoadingData(false);
      }
    },
    [handleApiError]
  );

  const connectToSpreadsheetId = useCallback(
    async (accessToken: string, spreadsheetId: string) => {
      setIsSheetBusy(true);
      setSheetError(null);
      try {
        const meta = await inspectSpreadsheet(accessToken, spreadsheetId);
        localStorage.setItem(STORAGE_KEY_SHEET_ID, spreadsheetId);
        setIsPickerOpen(false);
        await loadSpreadsheetData(accessToken, meta);
        showToast(`Terhubung ke "${meta.title}"`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membuka spreadsheet tersebut.';
        setSheetError(msg);
        if (err instanceof SheetsApiError && err.status === 401) {
          handleApiError(err);
        }
      } finally {
        setIsSheetBusy(false);
      }
    },
    [loadSpreadsheetData, showToast, handleApiError]
  );

  // Auto-discover active spreadsheet on sign-in
  useEffect(() => {
    if (!token || needsAuth) return;

    let cancelled = false;
    (async () => {
      const savedId = localStorage.getItem(STORAGE_KEY_SHEET_ID);
      if (savedId) {
        try {
          const meta = await inspectSpreadsheet(token, savedId);
          if (!cancelled) {
            await loadSpreadsheetData(token, meta);
          }
          return;
        } catch {
          localStorage.removeItem(STORAGE_KEY_SHEET_ID);
        }
      }

      const files = await loadDriveList(token);
      if (cancelled) return;
      if (files.length === 1) {
        await connectToSpreadsheetId(token, files[0].id);
      } else {
        setIsPickerOpen(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, needsAuth, loadDriveList, loadSpreadsheetData, connectToSpreadsheetId]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setToken(result.accessToken);
      setUser(result.user);
      setNeedsAuth(false);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Proses masuk dibatalkan atau jendela pop-up diblokir. Izinkan pop-up lalu coba kembali.';
      setAuthNotice(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setToken(null);
    setUser(null);
    setActiveRoleUser(null);
    setSheetMeta(null);
    setResidents([]);
    setLetters([]);
    setUsers([]);
    setFormOpen(false);
    setEditingResident(null);
    setDetailResident(null);
    setLetterPreselected(null);
    setPendingConfirm(null);
    setMobileMenuOpen(false);
    setNeedsAuth(true);
    setActiveNav('dashboard');
  };

  const handleLogoutRole = () => {
    setActiveRoleUser(null);
    setActiveNav('dashboard');
    setFilters(INITIAL_FILTERS);
    setFormOpen(false);
    setEditingResident(null);
    setDetailResident(null);
    setLetterPreselected(null);
    setPendingConfirm(null);
    setMobileMenuOpen(false);
  };

  const handleCreateSpreadsheet = async (title: string) => {
    if (!token) return;
    setIsSheetBusy(true);
    setSheetError(null);
    try {
      const meta = await createVillageSpreadsheet(token, title, DEFAULT_VILLAGE_PROFILE);
      localStorage.setItem(STORAGE_KEY_SHEET_ID, meta.spreadsheetId);
      setIsPickerOpen(false);
      await loadSpreadsheetData(token, meta);
      showToast(`Spreadsheet "${meta.title}" berhasil dibuat.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat spreadsheet baru.';
      setSheetError(msg);
      if (err instanceof SheetsApiError && err.status === 401) {
        handleApiError(err);
      }
    } finally {
      setIsSheetBusy(false);
    }
  };

  const handleRefreshAll = async () => {
    if (!token || !sheetMeta) return;
    await loadSpreadsheetData(token, sheetMeta);
    showToast('Data berhasil disinkronkan dari Google Sheets.');
  };

  const handleSaveNewResidents = async (items: ResidentFormData[]) => {
    if (!token || !sheetMeta) return;

    // Hard guard: prevent duplicate NIKs against existing residents and within batch
    const existingMap = new Map<string, string>();
    for (const r of residents) {
      const k = normalizeNik(r.nik);
      if (k) existingMap.set(k, r.nama);
    }
    const batchSeen = new Set<string>();
    for (const item of items) {
      const k = normalizeNik(item.nik);
      if (!k) continue;
      const existingName = existingMap.get(k);
      if (existingName) {
        showToast(
          `Gagal menyimpan: NIK ${k} sudah terdaftar atas nama "${existingName}".`,
          'error'
        );
        return;
      }
      if (batchSeen.has(k)) {
        showToast(`Gagal menyimpan: terdapat NIK duplikat ${k} dalam daftar input.`, 'error');
        return;
      }
      batchSeen.add(k);
    }

    setIsSaving(true);
    try {
      await appendResidents(token, sheetMeta.spreadsheetId, TAB_PENDUDUK, items);
      setFormOpen(false);
      await loadSpreadsheetData(token, sheetMeta);
      showToast(
        items.length === 1
          ? `Data "${items[0].nama}" ditambahkan ke Google Sheets.`
          : `${items.length} data penduduk berhasil ditambahkan ke Google Sheets.`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const requestSaveEditResident = (resident: Resident, data: ResidentFormData) => {
    if (!token || !sheetMeta) return;

    // Hard guard: prevent editing a resident to another resident's NIK
    const cleanNik = normalizeNik(data.nik);
    if (cleanNik) {
      const conflict = residents.find(
        (r) => r.id !== resident.id && normalizeNik(r.nik) === cleanNik
      );
      if (conflict) {
        showToast(
          `Tidak dapat memperbarui: NIK ${cleanNik} sudah digunakan oleh "${conflict.nama}".`,
          'error'
        );
        return;
      }
    }

    setPendingConfirm({
      title: 'Perbarui Data Penduduk?',
      description: `Perubahan akan menimpa baris #${resident.rowIndex} pada tab Penduduk di spreadsheet "${sheetMeta.title}".`,
      details: [`${data.nik || '-'} · ${data.nama}`, `Dusun: ${data.dusun || '-'}`],
      confirmLabel: 'Ya, Perbarui Data',
      variant: 'primary',
      action: async () => {
        setIsSaving(true);
        try {
          await updateResidentRow(
            token,
            sheetMeta.spreadsheetId,
            TAB_PENDUDUK,
            resident.rowIndex,
            data
          );
          setFormOpen(false);
          setEditingResident(null);
          await loadSpreadsheetData(token, sheetMeta);
          showToast(`Data "${data.nama}" berhasil diperbarui.`);
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const requestDeleteResidents = (items: Resident[]) => {
    if (!token || !sheetMeta || items.length === 0) return;
    const tab = sheetMeta.tabs.find((t) => t.title === TAB_PENDUDUK);
    if (!tab) return;

    setPendingConfirm({
      title:
        items.length === 1
          ? `Hapus data "${items[0].nama}"?`
          : `Hapus ${items.length} data penduduk?`,
      description:
        'Baris yang dipilih akan dihapus secara permanen dari Google Sheets. Tindakan ini tidak dapat dibatalkan.',
      details: items.slice(0, 10).map((r) => `${r.nik || '-'} · ${r.nama}`),
      confirmLabel: items.length === 1 ? 'Hapus Data' : `Hapus ${items.length} Data`,
      variant: 'danger',
      action: async () => {
        await deleteSheetRows(
          token,
          sheetMeta.spreadsheetId,
          tab.sheetId,
          items.map((r) => r.rowIndex)
        );
        await loadSpreadsheetData(token, sheetMeta);
        showToast(`${items.length} data penduduk telah dihapus.`);
      },
    });
  };

  const handleSaveLetterArchive = async (letter: Omit<LetterRecord, 'id' | 'rowIndex'>) => {
    if (!token || !sheetMeta) return;
    setIsSaving(true);
    try {
      await appendLetterRecord(token, sheetMeta.spreadsheetId, TAB_SURAT, letter);
      await loadSpreadsheetData(token, sheetMeta);
      showToast(`Surat ${letter.nomorSurat} disimpan ke arsip Google Sheets.`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const requestUpdateLetter = (
    letter: LetterRecord,
    updated: Omit<LetterRecord, 'id' | 'rowIndex'>
  ) => {
    if (!token || !sheetMeta) return;
    setPendingConfirm({
      title: 'Perbarui Arsip Surat?',
      description: `Perubahan akan menimpa baris #${letter.rowIndex} pada tab Surat untuk nomor "${updated.nomorSurat}".`,
      details: [
        `${updated.judulSurat}`,
        `Atas nama: ${updated.namaPenduduk || '-'} (${updated.nik || '-'})`,
      ],
      confirmLabel: 'Ya, Perbarui Surat',
      variant: 'primary',
      action: async () => {
        setIsSaving(true);
        try {
          await updateLetterRow(
            token,
            sheetMeta.spreadsheetId,
            TAB_SURAT,
            letter.rowIndex,
            updated
          );
          await loadSpreadsheetData(token, sheetMeta);
          showToast(`Arsip surat ${updated.nomorSurat} berhasil diperbarui.`);
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const requestDeleteLetter = (letter: LetterRecord) => {
    if (!token || !sheetMeta) return;
    const tab = sheetMeta.tabs.find((t) => t.title === TAB_SURAT);
    if (!tab) return;

    setPendingConfirm({
      title: 'Hapus Arsip Surat?',
      description: `Arsip surat "${letter.nomorSurat}" atas nama ${letter.namaPenduduk || '-'} akan dihapus permanen dari tab Surat.`,
      confirmLabel: 'Hapus Arsip',
      variant: 'danger',
      action: async () => {
        await deleteSheetRows(token, sheetMeta.spreadsheetId, tab.sheetId, [letter.rowIndex]);
        await loadSpreadsheetData(token, sheetMeta);
        showToast('Arsip surat telah dihapus.');
      },
    });
  };

  const requestSaveProfile = (nextProfile: VillageProfile) => {
    if (!token || !sheetMeta) return;
    setPendingConfirm({
      title: 'Simpan Perubahan Profil Desa?',
      description: `Profil desa dan kop surat pada tab Pengaturan di "${sheetMeta.title}" akan diperbarui.`,
      details: [
        `Desa ${nextProfile.namaDesa}, Kec. ${nextProfile.kecamatan}, Kab. ${nextProfile.kabupaten}`,
        `Kepala Desa: ${nextProfile.namaKepalaDesa}`,
      ],
      confirmLabel: 'Ya, Simpan Profil',
      variant: 'primary',
      action: async () => {
        setIsSaving(true);
        try {
          await saveVillageProfile(token, sheetMeta.spreadsheetId, TAB_PENGATURAN, nextProfile);
          setProfile(nextProfile);
          showToast('Profil desa berhasil disimpan ke Google Sheets.');
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const executePendingConfirm = async () => {
    if (!pendingConfirm) return;
    setIsConfirmBusy(true);
    try {
      await pendingConfirm.action();
      setPendingConfirm(null);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const handleCreateFirstAdmin = async (params: {
    username: string;
    namaLengkap: string;
    password: string;
  }) => {
    if (!token || !sheetMeta) {
      throw new Error('Google Sheet belum terhubung.');
    }
    const res = await fetch('/api/auth/hash-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: params.password }),
    });
    const hashData = (await res.json()) as { hash?: string; salt?: string; error?: string };
    if (!res.ok || !hashData.hash || !hashData.salt) {
      throw new Error(hashData.error || 'Gagal mengenkripsi kata sandi.');
    }

    const newAdmin: Omit<AppUser, 'rowIndex'> = {
      id: `usr-${Date.now()}`,
      username: params.username,
      passwordHash: hashData.hash,
      salt: hashData.salt,
      namaLengkap: params.namaLengkap,
      role: 'admin',
      dusun: '',
      rt: '',
      rw: '',
      status: 'Aktif',
      tanggalDibuat: new Date().toISOString().slice(0, 10),
    };
    await appendUserRecord(token, sheetMeta.spreadsheetId, TAB_PENGGUNA, newAdmin);
    await loadSpreadsheetData(token, sheetMeta);
    setActiveRoleUser({ ...newAdmin, rowIndex: 2 });
    showToast(`Akun Admin "${newAdmin.username}" berhasil dibuat.`);
  };

  const handleCreateUser = async (newUser: Omit<AppUser, 'rowIndex'>) => {
    if (!token || !sheetMeta) return;
    setIsSaving(true);
    try {
      await appendUserRecord(token, sheetMeta.spreadsheetId, TAB_PENGGUNA, newUser);
      await loadSpreadsheetData(token, sheetMeta);
      showToast(`Akun ${ROLE_LABELS[newUser.role]} "${newUser.username}" berhasil ditambahkan.`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const requestUpdateUser = (existing: AppUser, updated: Omit<AppUser, 'rowIndex'>) => {
    if (!token || !sheetMeta) return;
    setPendingConfirm({
      title: `Perbarui Akun "${updated.username}"?`,
      description: `Data akun ${ROLE_LABELS[updated.role]} pada tab Pengguna akan diperbarui.`,
      confirmLabel: 'Ya, Perbarui Akun',
      variant: 'primary',
      action: async () => {
        setIsSaving(true);
        try {
          await updateUserRow(
            token,
            sheetMeta.spreadsheetId,
            TAB_PENGGUNA,
            existing.rowIndex,
            updated
          );
          await loadSpreadsheetData(token, sheetMeta);
          if (activeRoleUser?.id === existing.id) {
            setActiveRoleUser({ ...updated, rowIndex: existing.rowIndex });
          }
          showToast(`Akun "${updated.username}" berhasil diperbarui.`);
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const requestDeleteUser = (target: AppUser) => {
    if (!token || !sheetMeta) return;
    const tab = sheetMeta.tabs.find((t) => t.title === TAB_PENGGUNA);
    if (!tab) return;
    setPendingConfirm({
      title: `Hapus Akun "${target.username}"?`,
      description: `Akun ${ROLE_LABELS[target.role]} atas nama "${target.namaLengkap}" akan dihapus dari tab Pengguna.`,
      confirmLabel: 'Hapus Akun',
      variant: 'danger',
      action: async () => {
        await deleteSheetRows(token, sheetMeta.spreadsheetId, tab.sheetId, [target.rowIndex]);
        await loadSpreadsheetData(token, sheetMeta);
        showToast(`Akun "${target.username}" telah dihapus.`);
      },
    });
  };

  // Territory-scoped data based on active role login (Admin / Kepala Dusun / Ketua RT)
  const scopedResidents = useMemo(() => {
    if (!activeRoleUser || activeRoleUser.role === 'admin') return residents;
    if (activeRoleUser.role === 'kadus') {
      const targetDusun = activeRoleUser.dusun.trim().toLowerCase();
      return residents.filter((r) => (r.dusun || '').trim().toLowerCase() === targetDusun);
    }
    // Ketua RT
    const targetRt = activeRoleUser.rt.trim().replace(/^0+/, '') || activeRoleUser.rt.trim();
    const targetDusun = activeRoleUser.dusun.trim().toLowerCase();
    return residents.filter((r) => {
      const rRt = (r.rt || '').trim().replace(/^0+/, '') || (r.rt || '').trim();
      const rtMatches = rRt === targetRt;
      const dusunMatches = !targetDusun || (r.dusun || '').trim().toLowerCase() === targetDusun;
      return rtMatches && dusunMatches;
    });
  }, [residents, activeRoleUser]);

  const scopedLetters = useMemo(() => {
    if (!activeRoleUser || activeRoleUser.role === 'admin') return letters;
    const allowedNiks = new Set(scopedResidents.map((r) => normalizeNik(r.nik)).filter(Boolean));
    return letters.filter((l) => allowedNiks.has(normalizeNik(l.nik)));
  }, [letters, scopedResidents, activeRoleUser]);

  const roleScopeLabel = useMemo(() => {
    if (!activeRoleUser || activeRoleUser.role === 'admin') return 'Akses Penuh Admin Desa';
    if (activeRoleUser.role === 'kadus') {
      return `Wilayah Dusun ${activeRoleUser.dusun || '-'}`;
    }
    return `Wilayah RT ${activeRoleUser.rt || '-'}${
      activeRoleUser.rw ? ` / RW ${activeRoleUser.rw}` : ''
    }${activeRoleUser.dusun ? ` · Dusun ${activeRoleUser.dusun}` : ''}`;
  }, [activeRoleUser]);

  const filteredResidents = useMemo(
    () => filterResidents(scopedResidents, filters),
    [scopedResidents, filters]
  );

  const openAddModal = (mode: 'manual' | 'photo') => {
    setEditingResident(null);
    setFormInitialMode(mode);
    setFormOpen(true);
  };

  const openEditModal = (resident: Resident) => {
    setEditingResident(resident);
    setFormInitialMode('manual');
    setFormOpen(true);
  };

  const handleJumpToLetters = (resident: Resident) => {
    setLetterPreselected(resident);
    setActiveNav('letters');
  };

  // Loading auth splash
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <VillageEmblem className="w-11 h-11 animate-pulse" />
          <p className="text-sm text-[#526058]">Memeriksa sesi akun Google...</p>
        </div>
      </div>
    );
  }

  // Signed-out connect gate (zero fake data)
  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  // Role login gate (Admin Desa, Kepala Dusun, Ketua RT) once Google Sheet is connected
  if (sheetMeta && !activeRoleUser) {
    return (
      <>
        <RoleLoginView
          profile={profile}
          users={users}
          isLoadingUsers={isLoadingData}
          onLoginSuccess={(loggedInUser) => {
            setActiveRoleUser(loggedInUser);
            setActiveNav('dashboard');
            setFilters(INITIAL_FILTERS);
            showToast(`Masuk sebagai ${ROLE_LABELS[loggedInUser.role]} (${loggedInUser.namaLengkap})`);
          }}
          onCreateFirstAdmin={handleCreateFirstAdmin}
          onSwitchGoogleAccount={handleLogout}
        />
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg px-4 py-3 text-sm font-medium shadow-lg no-print ${
              toast.type === 'error' ? 'bg-[#991B1B] text-white' : 'bg-[#14201A] text-white'
            }`}
            role="status"
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  const isAdmin = activeRoleUser?.role === 'admin';

  const navItems: Array<{
    key: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { key: 'residents', label: 'Data Penduduk', icon: Users },
    { key: 'letters', label: 'Surat Desa', icon: FileText },
    { key: 'reports', label: 'Laporan & Ekspor', icon: FileDown },
    ...(isAdmin
      ? [
          { key: 'users' as NavSection, label: 'Akun Pengguna', icon: Shield },
          { key: 'settings' as NavSection, label: 'Pengaturan', icon: Settings },
        ]
      : []),
  ];

  const pageTitleMap: Record<NavSection, string> = {
    dashboard: 'Dashboard Statistik',
    residents: 'Data Penduduk',
    letters: 'Surat Menyurat Desa',
    reports: 'Laporan PDF & Ekspor Data',
    users: 'Kelola Akun Pengguna',
    settings: 'Pengaturan Desa & Sheet',
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#14201A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[252px] shrink-0 flex-col border-r border-[#E2E6E3] bg-white sticky top-0 h-screen no-print">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#E2E6E3]">
          <VillageEmblem
            className="w-8 h-8 shrink-0"
            logoUrl={profile.logoDataUrl}
            alt={`Logo Desa ${profile.namaDesa}`}
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#14201A] truncate">
              Sentebang Data
            </p>
            <p className="text-[11px] text-[#526058] truncate">Desa {profile.namaDesa}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveNav(item.key)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#ECF4F0] text-[#1B5E42]'
                    : 'text-[#526058] hover:bg-[#F4F6F5] hover:text-[#14201A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Sheet quick status */}
        <div className="px-4 py-3.5 border-t border-[#E2E6E3] space-y-2.5">
          {sheetMeta && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (token) loadDriveList(token);
                  setIsPickerOpen(true);
                }}
                className="flex items-center gap-2 text-[#334039] hover:text-[#1B5E42] min-w-0"
                title="Ganti Google Sheet"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#1B5E42] shrink-0" />
                <span className="truncate font-medium">{sheetMeta.title}</span>
              </button>
              <a
                href={sheetMeta.url}
                target="_blank"
                rel="noreferrer"
                className="text-[#738078] hover:text-[#14201A] shrink-0"
                title="Buka di Google Sheets"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EEF1EF]">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#14201A] truncate">
                {activeRoleUser?.namaLengkap || user?.displayName || 'Petugas Desa'}
              </p>
              <p className="text-[11px] text-[#1B5E42] font-medium truncate">
                {activeRoleUser ? ROLE_LABELS[activeRoleUser.role] : ''}
                {activeRoleUser?.role === 'kadus' && activeRoleUser.dusun
                  ? ` · ${activeRoleUser.dusun}`
                  : activeRoleUser?.role === 'rt' && activeRoleUser.rt
                    ? ` · RT ${activeRoleUser.rt}`
                    : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogoutRole}
              title="Keluar / Ganti Pengguna"
              className="rounded-lg p-1.5 text-[#526058] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#14201A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white h-full flex flex-col border-r border-[#E2E6E3]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E6E3]">
              <div className="flex items-center gap-2">
                <VillageEmblem
                  className="w-7 h-7"
                  logoUrl={profile.logoDataUrl}
                  alt={`Logo Desa ${profile.namaDesa}`}
                />
                <span className="font-display text-sm font-bold">Sentebang Data</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#526058]"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#ECF4F0] text-[#1B5E42]' : 'text-[#526058]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E2E6E3] space-y-2">
              <button
                type="button"
                onClick={handleLogoutRole}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#CFD6D2] px-3 py-2 text-xs font-medium text-[#14201A]"
              >
                <LogOut className="w-4 h-4" />
                Ganti Pengguna / Peran
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-[11px] font-medium text-[#B91C1C]"
              >
                Keluar Akun Google
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-[#E2E6E3] bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#526058] hover:bg-[#F1F4F2]"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#14201A] truncate">
                {pageTitleMap[activeNav]}
              </h1>
              {sheetMeta && (
                <p className="hidden sm:block text-[11px] text-[#526058] truncate">
                  {formatNumber(scopedResidents.length)} penduduk ·{' '}
                  {formatNumber(scopedLetters.length)} arsip surat · {roleScopeLabel}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!sheetMeta || isLoadingData}
              onClick={handleRefreshAll}
              title="Sinkronkan ulang dari Google Sheets"
              className="rounded-lg border border-[#CFD6D2] bg-white p-2 text-[#526058] hover:text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-40"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              disabled={!sheetMeta}
              onClick={() => openAddModal('photo')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#1B5E42] bg-white px-3.5 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              Pindai KTP / PDF KK
            </button>
            <button
              type="button"
              disabled={!sheetMeta}
              onClick={() => openAddModal('manual')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Tambah</span> Penduduk
            </button>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
          {dataError && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] no-print">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={handleRefreshAll}
                className="font-semibold underline hover:text-[#7F1D1D]"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!sheetMeta && !isLoadingData ? (
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-12 text-center">
              <FileSpreadsheet className="w-10 h-10 text-[#1B5E42] mx-auto mb-3" />
              <h2 className="font-display text-lg font-bold text-[#14201A]">
                Hubungkan Google Sheet Terlebih Dahulu
              </h2>
              <p className="mt-1.5 text-sm text-[#526058] max-w-md mx-auto">
                Pilih spreadsheet desa yang sudah ada atau buat file baru otomatis di akun Google
                Drive Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (token) loadDriveList(token);
                  setIsPickerOpen(true);
                }}
                className="mt-5 rounded-lg bg-[#1B5E42] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#144732]"
              >
                Pilih / Buat Google Sheet
              </button>
            </div>
          ) : activeNav === 'dashboard' ? (
            <DashboardView
              residents={scopedResidents}
              letters={scopedLetters}
              profile={profile}
              scopeLabel={roleScopeLabel}
              isLoading={isLoadingData}
              onAddManual={() => openAddModal('manual')}
              onAddPhoto={() => openAddModal('photo')}
              onGoToTable={(filter) => {
                setFilters({
                  ...INITIAL_FILTERS,
                  dusun: filter?.dusun || 'all',
                  rt: filter?.rt || 'all',
                });
                setActiveNav('residents');
              }}
              onGoToLetters={() => setActiveNav('letters')}
              onGoToReports={() => setActiveNav('reports')}
            />
          ) : activeNav === 'residents' ? (
            <ResidentsTableView
              residents={scopedResidents}
              filteredResidents={filteredResidents}
              filters={filters}
              profile={profile}
              isLoading={isLoadingData}
              onChangeFilters={setFilters}
              onResetFilters={() => setFilters(INITIAL_FILTERS)}
              onAddManual={() => openAddModal('manual')}
              onAddPhoto={() => openAddModal('photo')}
              onViewDetail={(r) => setDetailResident(r)}
              onEdit={openEditModal}
              onCreateLetter={handleJumpToLetters}
              onRequestDelete={requestDeleteResidents}
            />
          ) : activeNav === 'letters' ? (
            <LettersView
              residents={scopedResidents}
              letters={scopedLetters}
              profile={profile}
              preselectedResident={letterPreselected}
              isSaving={isSaving}
              onClearPreselected={() => setLetterPreselected(null)}
              onSaveLetterArchive={handleSaveLetterArchive}
              onRequestUpdateLetter={requestUpdateLetter}
              onRequestDeleteLetter={requestDeleteLetter}
            />
          ) : activeNav === 'reports' ? (
            <ReportsExportView
              residents={scopedResidents}
              filteredResidents={filteredResidents}
              filters={filters}
              profile={profile}
            />
          ) : activeNav === 'users' && isAdmin && activeRoleUser ? (
            <UserManagementView
              users={users}
              residents={residents}
              currentUser={activeRoleUser}
              isSaving={isSaving}
              onCreateUser={handleCreateUser}
              onRequestUpdateUser={requestUpdateUser}
              onRequestDeleteUser={requestDeleteUser}
            />
          ) : activeNav === 'settings' && isAdmin ? (
            <SettingsView
              profile={profile}
              sheetMeta={sheetMeta}
              isSaving={isSaving}
              onSaveProfile={requestSaveProfile}
              onOpenSheetPicker={() => {
                if (token) loadDriveList(token);
                setIsPickerOpen(true);
              }}
            />
          ) : (
            <DashboardView
              residents={scopedResidents}
              letters={scopedLetters}
              profile={profile}
              scopeLabel={roleScopeLabel}
              isLoading={isLoadingData}
              onAddManual={() => openAddModal('manual')}
              onAddPhoto={() => openAddModal('photo')}
              onGoToTable={(filter) => {
                setFilters({
                  ...INITIAL_FILTERS,
                  dusun: filter?.dusun || 'all',
                  rt: filter?.rt || 'all',
                });
                setActiveNav('residents');
              }}
              onGoToLetters={() => setActiveNav('letters')}
              onGoToReports={() => setActiveNav('reports')}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <SpreadsheetPickerModal
        isOpen={isPickerOpen}
        canClose={Boolean(sheetMeta)}
        files={driveFiles}
        isLoadingList={isLoadingDriveList}
        isBusy={isSheetBusy}
        error={sheetError}
        onRefreshList={() => {
          if (token) loadDriveList(token);
        }}
        onCreateNew={handleCreateSpreadsheet}
        onSelectExisting={(id) => {
          if (token) connectToSpreadsheetId(token, id);
        }}
        onClose={() => setIsPickerOpen(false)}
      />

      <ResidentDetailModal
        resident={detailResident}
        onClose={() => setDetailResident(null)}
        onEdit={openEditModal}
        onCreateLetter={handleJumpToLetters}
        onDelete={(r) => requestDeleteResidents([r])}
      />

      <ResidentFormModal
        isOpen={formOpen}
        initialMode={formInitialMode}
        editingResident={editingResident}
        existingResidents={residents}
        isSaving={isSaving}
        onClose={() => {
          setFormOpen(false);
          setEditingResident(null);
        }}
        onSaveNew={handleSaveNewResidents}
        onSaveEdit={requestSaveEditResident}
      />

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        details={pendingConfirm?.details}
        confirmLabel={pendingConfirm?.confirmLabel}
        variant={pendingConfirm?.variant}
        isLoading={isConfirmBusy}
        onConfirm={executePendingConfirm}
        onCancel={() => {
          if (!isConfirmBusy) setPendingConfirm(null);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg px-4 py-3 text-sm font-medium shadow-lg no-print ${
            toast.type === 'error'
              ? 'bg-[#991B1B] text-white'
              : 'bg-[#14201A] text-white'
          }`}
          role="status"
        >
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
