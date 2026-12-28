import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const app = express();
app.use(express.json({ limit: '25mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia di lingkungan server. Silakan periksa panel Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.post('/api/auth/hash-password', (req: Request, res: Response) => {
  try {
    const { password } = req.body as { password?: unknown };
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi harus terdiri dari 6 hingga 128 karakter.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    res.json({ hash: derived, salt });
  } catch {
    res.status(500).json({ error: 'Gagal memproses kata sandi.' });
  }
});

app.post('/api/auth/verify-password', (req: Request, res: Response) => {
  try {
    const { password, hash, salt } = req.body as {
      password?: unknown;
      hash?: unknown;
      salt?: unknown;
    };
    if (
      typeof password !== 'string' ||
      typeof hash !== 'string' ||
      typeof salt !== 'string' ||
      !password ||
      password.length > 128 ||
      salt.length < 16 ||
      salt.length > 128 ||
      hash.length !== 128 ||
      !/^[0-9a-f]+$/i.test(hash) ||
      !/^[0-9a-f]+$/i.test(salt)
    ) {
      res.status(400).json({ valid: false, error: 'Data verifikasi tidak lengkap.' });
      return;
    }
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    if (derived.length !== expected.length) {
      res.json({ valid: false });
      return;
    }
    const valid = crypto.timingSafeEqual(derived, expected);
    res.json({ valid });
  } catch {
    res.json({ valid: false });
  }
});

app.post('/api/ocr/extract', async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType, documentType } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      documentType?: 'auto' | 'ktp' | 'kk';
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Data foto tidak ditemukan. Unggah foto KTP atau KK terlebih dahulu.' });
      return;
    }

    const cleanMime = typeof mimeType === 'string' && ALLOWED_MIME_TYPES.has(mimeType)
      ? mimeType
      : 'image/jpeg';
    const isPdf = cleanMime === 'application/pdf';

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    if (!cleanBase64 || cleanBase64.length < 100) {
      res.status(400).json({ error: 'Berkas foto atau PDF tidak valid atau terlalu kecil untuk dipindai.' });
      return;
    }

    const modeHint =
      documentType === 'ktp'
        ? 'Dokumen ini adalah KTP Indonesia (ekstrak 1 data penduduk).'
        : documentType === 'kk' || isPdf
          ? 'Dokumen ini adalah Kartu Keluarga (KK) Indonesia. Ekstrak seluruh anggota keluarga yang tertera pada tabel bagian atas dan bagian bawah (termasuk semua halaman jika PDF lebih dari 1 halaman) secara lengkap dan akurat.'
          : 'Deteksi apakah dokumen ini adalah KTP (1 orang) atau Kartu Keluarga/KK (bisa lebih dari 1 anggota keluarga).';

    const ai = getGeminiClient();

    const schema = {
      type: 'object',
      properties: {
        detectedType: {
          type: 'string',
          description: 'Jenis dokumen terdeteksi: KTP, KK, atau LAINNYA',
        },
        noKK: {
          type: 'string',
          description: 'Nomor Kartu Keluarga 16 digit jika ada (kosongkan jika tidak terlihat)',
        },
        alamat: {
          type: 'string',
          description: 'Alamat jalan/kampung/blok dari dokumen',
        },
        rt: {
          type: 'string',
          description: 'Nomor RT (3 digit atau angka saja, misal 001)',
        },
        rw: {
          type: 'string',
          description: 'Nomor RW (3 digit atau angka saja, misal 002)',
        },
        dusun: {
          type: 'string',
          description: 'Nama Dusun / Kampung / Lingkungan jika tertera',
        },
        records: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              nik: { type: 'string', description: 'NIK 16 digit angka saja' },
              noKK: { type: 'string', description: 'No KK 16 digit jika ada' },
              nama: { type: 'string', description: 'Nama lengkap sesuai dokumen (huruf kapital standar)' },
              tempatLahir: { type: 'string', description: 'Kota/Kabupaten tempat lahir' },
              tanggalLahir: { type: 'string', description: 'Tanggal lahir format YYYY-MM-DD' },
              jenisKelamin: { type: 'string', description: 'Laki-Laki atau Perempuan' },
              agama: {
                type: 'string',
                description: 'Islam, Kristen, Katolik, Hindu, Buddha, Konghucu, atau Kepercayaan Lainnya',
              },
              statusPerkawinan: {
                type: 'string',
                description: 'Belum Kawin, Kawin, Cerai Hidup, atau Cerai Mati',
              },
              pendidikan: { type: 'string', description: 'Pendidikan terakhir sesuai KK jika ada' },
              pekerjaan: { type: 'string', description: 'Jenis pekerjaan' },
              golonganDarah: {
                type: 'string',
                description: 'A, B, AB, O, atau Tidak Tahu',
              },
              hubunganKeluarga: {
                type: 'string',
                description: 'Kepala Keluarga, Istri, Anak, Famili Lain, Orang Tua, Menantu, Cucu, atau Lainnya',
              },
              namaAyah: { type: 'string', description: 'Nama ayah kandung jika ada di KK' },
              namaIbu: { type: 'string', description: 'Nama ibu kandung jika ada di KK' },
              kewarganegaraan: { type: 'string', description: 'WNI atau WNA' },
              alamat: { type: 'string', description: 'Alamat lengkap' },
              rt: { type: 'string', description: 'RT (misal 001)' },
              rw: { type: 'string', description: 'RW (misal 002)' },
              dusun: { type: 'string', description: 'Nama dusun jika tertera' },
            },
            required: ['nama', 'nik'],
          },
        },
        catatanPembacaan: {
          type: 'string',
          description: 'Catatan singkat jika ada bagian foto yang kurang jelas atau perlu diverifikasi petugas',
        },
      },
      required: ['detectedType', 'records'],
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Anda adalah asisten OCR administrasi kependudukan Indonesia (Dukcapil). Ekstrak teks dari foto KTP atau Kartu Keluarga (KK) secara presisi ke dalam JSON sesuai skema. Pastikan NIK dan No KK berupa digit angka saja tanpa spasi atau tanda baca. Format tanggalLahir wajib YYYY-MM-DD (misal 17-08-1990 menjadi 1990-08-17). Jika ada bagian yang buram atau tidak tercantum, biarkan string kosong ("") dan sebutkan di catatanPembacaan—jangan pernah mengarang angka NIK.',
      input: [
        isPdf
          ? {
              type: 'document',
              mime_type: 'application/pdf',
              data: cleanBase64,
            }
          : {
              type: 'image',
              mime_type: cleanMime,
              data: cleanBase64,
            },
        {
          type: 'text',
          text: `${modeHint} Normalisasi nilai jenisKelamin menjadi "Laki-Laki" atau "Perempuan", statusPerkawinan menjadi salah satu dari "Belum Kawin", "Kawin", "Cerai Hidup", "Cerai Mati", dan hubunganKeluarga bila tercantum pada KK.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Model tidak menghasilkan teks pembacaan dari foto tersebut. Pastikan foto tajam dan cukup terang.',
      });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: 'Format hasil pembacaan foto tidak valid. Silakan coba ulangi dengan foto yang lebih jelas.',
      });
      return;
    }

    res.json(parsed);
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    const status = typeof error.status === 'number' && error.status >= 400 ? error.status : 500;
    const message = error.message || 'Gagal memproses foto dokumen.';

    if (status === 403 || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      res.status(403).json({
        error: 'Akses layanan pemindaian foto ditolak. Periksa kunci API pada panel Settings > Secrets.',
      });
      return;
    }

    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Kuota layanan pemindaian foto sedang penuh. Coba beberapa saat lagi atau periksa paket API key di Settings > Secrets.',
      });
      return;
    }

    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Build output tidak ditemukan.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
