import { useMemo, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { AppUser, Resident, UserRole } from '../types/village';
import { ROLE_LABELS } from '../types/village';
import { formatIndonesianDate } from '../lib/utils';

interface UserManagementViewProps {
  users: AppUser[];
  residents: Resident[];
  currentUser: AppUser;
  isSaving: boolean;
  onCreateUser: (user: Omit<AppUser, 'rowIndex'>) => Promise<void>;
  onRequestUpdateUser: (existing: AppUser, updated: Omit<AppUser, 'rowIndex'>) => void;
  onRequestDeleteUser: (user: AppUser) => void;
}

export function UserManagementView({
  users,
  residents,
  currentUser,
  isSaving,
  onCreateUser,
  onRequestUpdateUser,
  onRequestDeleteUser,
}: UserManagementViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AppUser | null>(null);

  const [username, setUsername] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [role, setRole] = useState<UserRole>('kadus');
  const [dusun, setDusun] = useState('');
  const [rt, setRt] = useState('');
  const [rw, setRw] = useState('');
  const [status, setStatus] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);

  const existingDusuns = useMemo(() => {
    const s = new Set<string>();
    residents.forEach((r) => {
      if (r.dusun?.trim()) s.add(r.dusun.trim());
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [residents]);

  const existingRts = useMemo(() => {
    const s = new Set<string>();
    residents.forEach((r) => {
      if (r.rt?.trim()) s.add(r.rt.trim());
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [residents]);

  const activeAdminCount = users.filter((u) => u.role === 'admin' && u.status === 'Aktif').length;

  const openAdd = (presetRole: UserRole = 'kadus') => {
    setEditing(null);
    setUsername('');
    setNamaLengkap('');
    setRole(presetRole);
    setDusun('');
    setRt('');
    setRw('');
    setStatus('Aktif');
    setPassword('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (user: AppUser) => {
    setEditing(user);
    setUsername(user.username);
    setNamaLengkap(user.namaLengkap);
    setRole(user.role);
    setDusun(user.dusun);
    setRt(user.rt);
    setRw(user.rw);
    setStatus(user.status);
    setPassword('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');
    if (cleanUsername.length < 3) {
      setFormError('Username minimal 3 karakter tanpa spasi.');
      return;
    }
    if (!namaLengkap.trim()) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }

    const dup = users.find(
      (u) => u.username.toLowerCase() === cleanUsername && (!editing || u.id !== editing.id)
    );
    if (dup) {
      setFormError(`Username "${cleanUsername}" sudah digunakan oleh akun lain.`);
      return;
    }

    if (role === 'kadus' && !dusun.trim()) {
      setFormError('Pilih atau ketik nama Dusun untuk akun Kepala Dusun.');
      return;
    }
    if (role === 'rt' && !rt.trim()) {
      setFormError('Masukkan nomor RT untuk akun Ketua RT.');
      return;
    }

    if (editing && editing.role === 'admin' && editing.status === 'Aktif') {
      if ((role !== 'admin' || status !== 'Aktif') && activeAdminCount <= 1) {
        setFormError('Tidak dapat menonaktifkan atau menurunkan peran Admin terakhir.');
        return;
      }
    }

    if (!editing && password.length < 6) {
      setFormError('Kata sandi akun baru minimal 6 karakter.');
      return;
    }
    if (editing && password && password.length < 6) {
      setFormError('Kata sandi baru minimal 6 karakter (atau kosongkan jika tidak diubah).');
      return;
    }

    setFormError(null);
    setIsHashing(true);
    try {
      let passwordHash = editing?.passwordHash || '';
      let salt = editing?.salt || '';

      if (!editing || password) {
        const res = await fetch('/api/auth/hash-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json()) as { hash?: string; salt?: string; error?: string };
        if (!res.ok || !data.hash || !data.salt) {
          throw new Error(data.error || 'Gagal mengenkripsi kata sandi.');
        }
        passwordHash = data.hash;
        salt = data.salt;
      }

      const payload: Omit<AppUser, 'rowIndex'> = {
        id: editing?.id || `usr-${Date.now()}`,
        username: cleanUsername,
        passwordHash,
        salt,
        namaLengkap: namaLengkap.trim(),
        role,
        dusun: role === 'admin' ? '' : dusun.trim(),
        rt: role === 'rt' ? rt.trim() : '',
        rw: role === 'rt' ? rw.trim() : '',
        status,
        tanggalDibuat: editing?.tanggalDibuat || new Date().toISOString().slice(0, 10),
      };

      if (editing) {
        setModalOpen(false);
        onRequestUpdateUser(editing, payload);
      } else {
        await onCreateUser(payload);
        setModalOpen(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setIsHashing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header strip */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ECF4F0] text-[#1B5E42]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#14201A]">
              Kelola Akun Admin, Kepala Dusun & Ketua RT
            </h2>
            <p className="text-xs text-[#526058] mt-0.5">
              Kata sandi disimpan dalam bentuk terenkripsi (hash) di tab{' '}
              <span className="font-mono font-medium">Pengguna</span>. Akun Kepala Dusun dan RT
              otomatis dibatasi pada wilayah masing-masing.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAdd('kadus')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B5E42] bg-white px-3 py-2 text-xs font-medium text-[#1B5E42] hover:bg-[#ECF4F0] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Kadus
          </button>
          <button
            type="button"
            onClick={() => openAdd('rt')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#144732] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Akun RT
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-[#E2E6E3] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-[#E2E6E3] bg-[#F7F8F7] text-[11px] font-semibold text-[#526058]">
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Cakupan Wilayah</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Dibuat</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF] text-xs">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                const canDelete =
                  !isSelf && !(u.role === 'admin' && u.status === 'Aktif' && activeAdminCount <= 1);
                const scopeLabel =
                  u.role === 'admin'
                    ? 'Seluruh Desa'
                    : u.role === 'kadus'
                      ? `Dusun ${u.dusun || '-'}`
                      : `RT ${u.rt || '-'}${u.rw ? ` / RW ${u.rw}` : ''}${
                          u.dusun ? ` · ${u.dusun}` : ''
                        }`;

                return (
                  <tr key={u.id} className="hover:bg-[#FAFBFB]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#14201A]">
                        {u.namaLengkap}
                        {isSelf && (
                          <span className="ml-1.5 text-[11px] font-normal text-[#1B5E42]">
                            (Anda)
                          </span>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#334039]">{u.username}</td>
                    <td className="px-4 py-3 font-medium text-[#14201A]">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="px-4 py-3 text-[#526058]">{scopeLabel}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          u.status === 'Aktif' ? 'text-[#1B5E42]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#738078] tabular-nums whitespace-nowrap">
                      {formatIndonesianDate(u.tanggalDibuat)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit / Reset Kata Sandi"
                          className="inline-flex items-center gap-1 rounded-md border border-[#CFD6D2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#14201A] hover:bg-[#F1F4F2]"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={!canDelete}
                          onClick={() => onRequestDeleteUser(u)}
                          title={
                            canDelete
                              ? 'Hapus Akun'
                              : 'Tidak dapat menghapus akun yang sedang aktif / Admin terakhir'
                          }
                          className="p-1.5 rounded-md text-[#526058] hover:text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-30"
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
      </div>

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14201A]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#E2E6E3] bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E2E6E3] px-6 py-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1B5E42]" />
                <h3 className="font-display text-base font-bold text-[#14201A]">
                  {editing ? `Edit Akun: ${editing.username}` : 'Tambah Akun Pengguna Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F1F4F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334039] mb-1">Peran</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                  >
                    <option value="admin">Admin Desa</option>
                    <option value="kadus">Kepala Dusun</option>
                    <option value="rt">Ketua RT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334039] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Aktif' | 'Nonaktif')}
                    className="w-full rounded-lg border border-[#CFD6D2] bg-white px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Contoh: Ahmad Hidayat"
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                  placeholder="Contoh: kadus_karya / rt001"
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
                />
              </div>

              {role !== 'admin' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className={role === 'kadus' ? 'sm:col-span-3' : 'sm:col-span-1'}>
                    <label className="block text-xs font-medium text-[#334039] mb-1">
                      Dusun {role === 'kadus' ? '*' : ''}
                    </label>
                    <input
                      type="text"
                      list="list-dusun-desa"
                      value={dusun}
                      onChange={(e) => setDusun(e.target.value)}
                      placeholder="Nama dusun"
                      className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                    />
                    <datalist id="list-dusun-desa">
                      {existingDusuns.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  </div>

                  {role === 'rt' && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-[#334039] mb-1">
                          RT *
                        </label>
                        <input
                          type="text"
                          list="list-rt-desa"
                          value={rt}
                          onChange={(e) => setRt(e.target.value.replace(/\D/g, '').slice(0, 3))}
                          placeholder="001"
                          className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
                        />
                        <datalist id="list-rt-desa">
                          {existingRts.map((item) => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#334039] mb-1">
                          RW (opsional)
                        </label>
                        <input
                          type="text"
                          value={rw}
                          onChange={(e) => setRw(e.target.value.replace(/\D/g, '').slice(0, 3))}
                          placeholder="001"
                          className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#334039] mb-1">
                  <KeyRound className="w-3.5 h-3.5 text-[#526058]" />
                  {editing ? 'Kata Sandi Baru (kosongkan jika tidak diganti)' : 'Kata Sandi'}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editing ? 'Biarkan kosong untuk mempertahankan' : 'Minimal 6 karakter'}
                  className="w-full rounded-lg border border-[#CFD6D2] px-3 py-2 text-sm focus:border-[#1B5E42] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6E3]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#CFD6D2] bg-white px-4 py-2 text-xs font-medium text-[#14201A] hover:bg-[#F1F4F2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isHashing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] px-4 py-2 text-xs font-medium text-white hover:bg-[#144732] disabled:opacity-60"
                >
                  {(isSaving || isHashing) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editing ? 'Simpan Perubahan' : 'Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
