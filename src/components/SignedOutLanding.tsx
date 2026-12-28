import { useState } from 'react';
import { BarChart3, Camera, FileSpreadsheet, FileText, ShieldCheck } from 'lucide-react';
import { VillageEmblem } from './VillageEmblem';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

const HERO_IMAGE = '/src/assets/images/hero_desa_sentebang_1798465770531.jpg';

export function SignedOutLanding({ onSignIn, isSigningIn, notice }: SignedOutLandingProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#14201A] flex flex-col">
      {/* Minimal clean top bar */}
      <header className="w-full border-b border-[#E2E6E3] bg-white">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <VillageEmblem className="w-7 h-7" />
            <span className="font-display text-lg font-bold tracking-tight text-[#14201A]">
              Sentebang Data
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#526058]">
            <span>Sistem Administrasi Kependudukan</span>
            <span aria-hidden="true">·</span>
            <span>Desa Sentebang</span>
          </div>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-6xl px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left column: Value proposition & Sign-In */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[#1B5E42] mb-3">
                Terhubung langsung ke Google Sheets & Google Drive
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.15] tracking-tight text-[#14201A] [text-wrap:balance]">
                Kelola data penduduk dan surat menyurat desa dalam satu ruang kerja.
              </h1>
              <p className="mt-5 text-[15px] leading-relaxed text-[#526058] max-w-xl">
                Hubungkan akun Google Anda untuk membaca, menambah, memperbarui, dan menyimpan data
                kependudukan langsung di spreadsheet milik desa—dilengkapi pemindaian foto KTP/KK
                otomatis, dashboard statistik, laporan PDF, serta generator surat resmi desa.
              </p>

              {/* Official Google Sign-In action */}
              <div className="mt-8 flex flex-col items-start gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span>{isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}</span>
                  </div>
                </button>

                <div className="flex items-center gap-2 text-xs text-[#526058]">
                  <ShieldCheck className="w-4 h-4 text-[#1B5E42] shrink-0" />
                  <span>
                    Izin akses hanya digunakan untuk mengelola spreadsheet desa di Google Sheets dan
                    Google Drive Anda.
                  </span>
                </div>

                {notice && (
                  <div className="mt-2 w-full max-w-md rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#991B1B]">
                    {notice}
                  </div>
                )}
              </div>

              {/* Clean unboxed capability list */}
              <div className="mt-10 pt-8 border-t border-[#E2E6E3] grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="flex items-start gap-3">
                  <FileSpreadsheet className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#14201A]">Sinkronisasi Google Sheets</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#526058]">
                      Buat sheet baru otomatis atau tautkan spreadsheet desa yang sudah ada.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Camera className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#14201A]">Input Manual & Foto KTP/KK</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#526058]">
                      Ekstrak otomatis 1 warga dari KTP atau satu keluarga langsung dari foto KK.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <BarChart3 className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#14201A]">Dashboard & Ekspor PDF</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#526058]">
                      Grafik demografi real-time, cetak laporan PDF A4, Excel, CSV, dan JSON.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#14201A]">Surat Menyurat Otomatis</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#526058]">
                      10 format surat resmi desa lengkap dengan kop surat dan arsip otomatis.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: Architectural civic photo */}
            <div className="lg:col-span-6 flex">
              <div className="relative w-full overflow-hidden rounded-2xl border border-[#E2E6E3] bg-[#14201A] min-h-[340px] lg:min-h-[520px]">
                {!imageError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Balai dan lingkungan asri Desa Sentebang"
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-[#1B5E42] via-[#144732] to-[#0E2E20] flex flex-col items-center justify-center p-8 text-white/90">
                    <VillageEmblem className="w-16 h-16 mb-4" />
                    <p className="font-display text-xl font-semibold">Pemerintah Desa Sentebang</p>
                    <p className="text-sm text-white/75 mt-1">
                      Sistem Data Kependudukan & Surat Menyurat
                    </p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1A13]/85 via-[#0D1A13]/25 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-7 text-white">
                  <p className="text-xs font-medium text-white/80">
                    Desa Sentebang · Administrasi Terpadu
                  </p>
                  <p className="mt-1.5 font-display text-xl font-semibold leading-snug">
                    Data warga tersimpan rapi, aman, dan selalu siap dicetak kapan saja.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
