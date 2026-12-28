import { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Home,
  Loader2,
  LogOut,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AppUser, UserRole, VillageProfile } from '../types/village';
import { ROLE_LABELS } from '../types/village';
import { VillageEmblem } from './VillageEmblem';

interface RoleLoginViewProps {
  profile: VillageProfile;
  users: AppUser[];
  isLoadingUsers: boolean;
  onLoginSuccess: (user: AppUser) => void;
  onCreateFirstAdmin: (params: {
    username: string;
    namaLengkap: string;
    password: string;
  }) => Promise<void>;
  onSwitchGoogleAccount: () => void;
}

export function RoleLoginView({
  profile,
  users,
  isLoadingUsers,
  onLoginSuccess,
  onCreateFirstAdmin,
  onSwitchGoogleAccount,
}: RoleLoginViewProps) {
  const needsSetup = !isLoadingUsers && users.length === 0;

  // Login state
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // First-run Admin bootstrap state
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');

  const handleFirstAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminName.trim()) {
      setError('Nama lengkap Admin Desa wajib diisi.');
      return;
    }
    const cleanUser = adminUsername.trim().toLowerCase().replace(/\s+/g, '');
    if (cleanUser.length < 3) {
      setError('Username minimal 3 karakter tanpa spasi.');
      return;
    }
    if (adminPassword.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (adminPassword !== adminConfirm) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onCreateFirstAdmin({
        username: cleanUser,
        namaLengkap: adminName.trim(),
        password: adminPassword,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun Admin pertama.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      setError('Masukkan username dan kata sandi terlebih dahulu.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const candidate = users.find(
        (u) => u.username.toLowerCase() === cleanUser && u.role === selectedRole
      );
      if (!candidate) {
        setError('Username atau kata sandi tidak sesuai untuk peran ini.');
        return;
      }
      if (candidate.status !== 'Aktif') {
        setError('Akun ini sedang dinonaktifkan oleh Admin Desa.');
        return;
      }

      const res = await fetch('/api/auth/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password,
          hash: candidate.passwordHash,
          salt: candidate.salt,
        }),
      });
      const data = (await res.json()) as { valid?: boolean };
      if (!res.ok || !data.valid) {
        setError('Username atau kata sandi tidak sesuai untuk peran ini.');
        return;
      }

      setPassword('');
      onLoginSuccess(candidate);
    } catch {
      setError('Gagal memverifikasi akun. Periksa koneksi lalu coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleCards: Array<{
    key: UserRole;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'admin', label: 'Admin', desc: 'Akses penuh desa', icon: Shield },
    { key: 'kadus', label: 'Kepala Dusun', desc: 'Wilayah dusun', icon: Users },
    { key: 'rt', label: 'Ketua RT', desc: 'Wilayah RT', icon: Home },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F7] flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-[#E2E6E3] shadow-sm p-2">
            <VillageEmblem
              className="w-full h-full"
              logoUrl={profile.logoDataUrl}
              alt={`Logo Desa ${profile.namaDesa}`}
            />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#14201A]">
            {needsSetup ? 'Buat Akun Admin Desa' : 'Masuk ke Sentebang Data'}
          </h1>
          <p className="mt-1 text-sm text-[#526058]">
            Pemerintah Desa {profile.namaDesa} · Kec. {profile.kecamatan}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 sm:p-7 shadow-sm">
          {isLoadingUsers ? (
            <div className="py-10 flex flex-col items-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#1B5E42]" />
              <p className="text-xs text-[#526058]">Memuat daftar akun dari Google Sheets...</p>
            </div>
          ) : needsSetup ? (
            <form onSubmit={handleFirstAdminSubmit} className="space-y-4">
              <div className="rounded-lg border border-[#D7E3DC] bg-[#F4F8F6] px-4 py-3 text-xs leading-relaxed text-[#334039]">
                Belum ada akun pengelola di tab <span className="font-mono font-medium">Pengguna</span>.
                Buat akun <strong>Admin Desa</strong> pertama untuk mengaktifkan login peran Admin,
                Kepala Dusun, dan Ketua RT.
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">
                  Nama Lengkap Admin
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full rounded-lg border border-[#CFD6D2] px-3.5 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">
                  Username Admin
                </label>
                <input
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-lg border border-[#CFD6D2] px-3.5 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">
                  Kata Sandi (minimal 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Buat kata sandi yang kuat"
                  className="w-full rounded-lg border border-[#CFD6D2] px-3.5 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">
                  Konfirmasi Kata Sandi
                </label>
                <input
                  type="password"
                  required
                  value={adminConfirm}
                  onChange={(e) => setAdminConfirm(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full rounded-lg border border-[#CFD6D2] px-3.5 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B5E42] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#144732] transition-colors disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    Simpan & Masuk sebagai Admin
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#526058] mb-2">
                  Pilih Peran Masuk
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {roleCards.map((rc) => {
                    const Icon = rc.icon;
                    const active = selectedRole === rc.key;
                    return (
                      <button
                        key={rc.key}
                        type="button"
                        onClick={() => {
                          setSelectedRole(rc.key);
                          setError(null);
                        }}
                        className={`flex flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition-colors ${
                          active
                            ? 'border-[#1B5E42] bg-[#ECF4F0] text-[#1B5E42]'
                            : 'border-[#E2E6E3] bg-white text-[#526058] hover:border-[#CFD6D2] hover:text-[#14201A]'
                        }`}
                      >
                        <Icon className="w-4 h-4 mb-1.5" />
                        <span className="text-xs font-semibold whitespace-nowrap">{rc.label}</span>
                        <span className="text-[10px] opacity-80 mt-0.5 whitespace-nowrap">
                          {rc.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">Username</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={`Masukkan username ${ROLE_LABELS[selectedRole]}`}
                  className="w-full rounded-lg border border-[#CFD6D2] px-3.5 py-2 text-sm font-mono focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334039] mb-1">Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-lg border border-[#CFD6D2] pl-3.5 pr-10 py-2 text-sm focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#738078] hover:text-[#14201A]"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B5E42] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#144732] transition-colors disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Memverifikasi...
                  </>
                ) : (
                  `Masuk sebagai ${ROLE_LABELS[selectedRole]}`
                )}
              </button>

              <p className="text-[11px] text-center text-[#738078] pt-1">
                Akun Kepala Dusun dan Ketua RT dikelola oleh Admin Desa melalui menu{' '}
                <strong>Akun Pengguna</strong>.
              </p>
            </form>
          )}
        </div>

        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onSwitchGoogleAccount}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526058] hover:text-[#14201A]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Ganti Akun Google
          </button>
        </div>
      </div>
    </div>
  );
}
