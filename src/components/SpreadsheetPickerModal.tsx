import { useState } from 'react';
import { ExternalLink, FileSpreadsheet, Link2, Plus, RefreshCw, X } from 'lucide-react';
import { extractSpreadsheetId, formatIndonesianDate } from '../lib/utils';

interface DriveSheetFile {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

interface SpreadsheetPickerModalProps {
  isOpen: boolean;
  canClose: boolean;
  files: DriveSheetFile[];
  isLoadingList: boolean;
  isBusy: boolean;
  error: string | null;
  onRefreshList: () => void;
  onCreateNew: (title: string) => void;
  onSelectExisting: (spreadsheetId: string) => void;
  onClose: () => void;
}

export function SpreadsheetPickerModal({
  isOpen,
  canClose,
  files,
  isLoadingList,
  isBusy,
  error,
  onRefreshList,
  onCreateNew,
  onSelectExisting,
  onClose,
}: SpreadsheetPickerModalProps) {
  const [newTitle, setNewTitle] = useState('Data Penduduk Desa Sentebang');
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(linkInput);
    if (!id) {
      setLinkError('Masukkan tautan Google Sheets atau Spreadsheet ID yang valid.');
      return;
    }
    setLinkError(null);
    onSelectExisting(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14201A]/45 backdrop-blur-[2px] no-print">
      <div className="w-full max-w-2xl bg-white border border-[#E2E6E3] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E6E3] px-6 py-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#14201A]">
              Pilih atau Buat Google Sheet
            </h2>
            <p className="mt-1 text-sm text-[#526058]">
              Tentukan spreadsheet Google Sheets yang menjadi pusat penyimpanan data penduduk, arsip
              surat, dan profil desa.
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F1F4F2] hover:text-[#14201A] transition-colors"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {error && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
              {error}
            </div>
          )}

          {/* Create new spreadsheet */}
          <div className="rounded-xl border border-[#D7E3DC] bg-[#F4F8F6] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#14201A]">
              <Plus className="w-4 h-4 text-[#1B5E42]" />
              <span>Buat Spreadsheet Desa Baru (Direkomendasikan)</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#526058]">
              Otomatis membuat tab <span className="font-mono font-medium">Penduduk</span>,{' '}
              <span className="font-mono font-medium">Surat</span>, dan{' '}
              <span className="font-mono font-medium">Pengaturan</span> lengkap dengan format kolom
              standar Dukcapil.
            </p>
            <div className="mt-3.5 flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nama spreadsheet baru"
                className="flex-1 rounded-lg border border-[#CFD6D2] bg-white px-3.5 py-2 text-sm text-[#14201A] focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
              />
              <button
                type="button"
                disabled={isBusy || !newTitle.trim()}
                onClick={() => onCreateNew(newTitle.trim())}
                className="rounded-lg bg-[#1B5E42] px-4 py-2 text-sm font-medium text-white hover:bg-[#144732] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isBusy ? 'Membuat...' : 'Buat Sheet Baru'}
              </button>
            </div>
          </div>

          {/* Existing spreadsheets found in Drive */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#14201A]">
                Spreadsheet dari Akun Google Anda
              </h3>
              <button
                type="button"
                onClick={onRefreshList}
                disabled={isLoadingList || isBusy}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E42] hover:text-[#144732] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingList ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>

            {isLoadingList ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] animate-pulse"
                  />
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#CFD6D2] px-4 py-6 text-center text-sm text-[#526058]">
                Belum ada spreadsheet yang terhubung dengan aplikasi ini. Silakan buat sheet baru di
                atas atau tempel tautan spreadsheet yang sudah ada di bawah.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E6E3] rounded-lg border border-[#E2E6E3] overflow-hidden">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 bg-white hover:bg-[#F7F8F7] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileSpreadsheet className="w-5 h-5 text-[#1B5E42] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#14201A] truncate">{file.name}</p>
                        <p className="text-xs text-[#526058]">
                          Diperbarui {formatIndonesianDate(file.modifiedTime)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-[#526058] hover:text-[#14201A]"
                          title="Buka di Google Sheets"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSelectExisting(file.id)}
                        className="rounded-lg border border-[#CFD6D2] bg-white px-3 py-1.5 text-xs font-medium text-[#14201A] hover:border-[#1B5E42] hover:text-[#1B5E42] transition-colors disabled:opacity-50"
                      >
                        Gunakan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Link by URL or ID */}
          <form onSubmit={handleLinkSubmit} className="pt-4 border-t border-[#E2E6E3]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#14201A]">
              <Link2 className="w-4 h-4 text-[#526058]" />
              <span>Hubungkan dengan Tautan / ID Google Sheets</span>
            </div>
            <p className="mt-1 text-xs text-[#526058]">
              Sudah punya spreadsheet data penduduk? Tempel URL Google Sheets di sini. Tab yang
              belum tersedia akan dibuatkan otomatis.
            </p>
            <div className="mt-3 flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={linkInput}
                onChange={(e) => {
                  setLinkInput(e.target.value);
                  if (linkError) setLinkError(null);
                }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 rounded-lg border border-[#CFD6D2] bg-white px-3.5 py-2 text-sm font-mono text-[#14201A] focus:border-[#1B5E42] focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/15"
              />
              <button
                type="submit"
                disabled={isBusy || !linkInput.trim()}
                className="rounded-lg border border-[#1B5E42] bg-white px-4 py-2 text-sm font-medium text-[#1B5E42] hover:bg-[#ECF4F0] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                Hubungkan
              </button>
            </div>
            {linkError && <p className="mt-2 text-xs text-[#B91C1C]">{linkError}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
