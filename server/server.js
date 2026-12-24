const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const crypto = require('crypto');
require('dotenv').config();

// ─── Helper: Sanitasi Teks agar TTS berbicara alami tanpa membaca simbol markdown/emoji ───
function sanitizeTextForTTS(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/[*_`~#>]+/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Microsoft Edge TTS — WebSocket client dengan Sec-MS-GEC Token ───
const WebSocket = require('ws');
const EDGE_TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_CLIENT_VERSION = '1-143.0.3650.75';
const WINDOWS_FILE_TIME_EPOCH = 11644473600n;

function generateSecMsGecToken() {
  const currentSeconds = BigInt(Math.floor(Date.now() / 1000));
  const ticks = (currentSeconds + WINDOWS_FILE_TIME_EPOCH) * 10000000n;
  const roundedTicks = ticks - (ticks % 3000000000n);
  const strToHash = `${roundedTicks}${EDGE_TRUSTED_CLIENT_TOKEN}`;
  return crypto.createHash('sha256').update(strToHash, 'ascii').digest('hex').toUpperCase();
}

const EDGE_TTS_VOICE_PROFILES = {
  'onyx':    { voice: 'id-ID-ArdiNeural',  rate: '-2%', pitch: '-2Hz' }, // Bapak Hendra — tegas, wibawa
  'echo':    { voice: 'id-ID-ArdiNeural',  rate: '-4%', pitch: '-5Hz' }, // Bapak Suryo — teknik, berwibawa
  'fable':   { voice: 'id-ID-ArdiNeural',  rate: '+0%', pitch: '+1Hz' }, // Bapak Anton — lugas, ramah
  'nova':    { voice: 'id-ID-GadisNeural', rate: '-1%', pitch: '+1Hz' }, // Ibu Ratna — jernih, profesional
  'alloy':   { voice: 'id-ID-GadisNeural', rate: '+0%', pitch: '+0Hz' },
  'shimmer': { voice: 'id-ID-GadisNeural', rate: '-2%', pitch: '+2Hz' },
};

// TikTok TTS voice mapping (HTTP-based fallback)
// id_001 = Indonesian Male, id_002 = Indonesian Female
const TIKTOK_TTS_VOICE_MAP = {
  'onyx':    'id_001',
  'echo':    'id_001',
  'fable':   'id_001',
  'nova':    'id_002',
  'alloy':   'id_002',
  'shimmer': 'id_002',
};

function generateEdgeTTS(rawText, voiceKey) {
  return new Promise((resolve, reject) => {
    const cleanText = sanitizeTextForTTS(rawText);
    if (!cleanText) return reject(new Error('Empty TTS text'));

    const profile = EDGE_TTS_VOICE_PROFILES[voiceKey] || EDGE_TTS_VOICE_PROFILES.onyx;
    const connId = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const gecToken = generateSecMsGecToken();
    const wsUrl = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${EDGE_TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${gecToken}&Sec-MS-GEC-Version=${EDGE_CLIENT_VERSION}&ConnectionId=${connId}`;

    const ws = new WebSocket(wsUrl, {
      headers: {
        'Pragma': 'no-cache',
        'Cache-Control': 'no-cache',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
        'Origin': 'chrome-extension://jdiccldimpdajkfdkhjokphbbflffglp',
      }
    });

    const audioChunks = [];
    let resolved = false;

    const finish = () => {
      if (!resolved) {
        resolved = true;
        if (audioChunks.length > 0) resolve(Buffer.concat(audioChunks));
        else reject(new Error('Edge TTS: no audio data received'));
      }
    };

    const timeout = setTimeout(() => {
      ws.terminate();
      finish();
    }, 12000);

    ws.on('open', () => {
      const ts = new Date().toISOString();
      ws.send(
        `X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
        `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`
      );
      const escaped = cleanText.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
      const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='id-ID'><voice name='${profile.voice}'><prosody rate='${profile.rate}' pitch='${profile.pitch}'>${escaped}</prosody></voice></speak>`;
      ws.send(
        `X-RequestId:${connId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${new Date().toISOString()}\r\nPath:ssml\r\n\r\n${ssml}`
      );
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        try {
          const headerLen = data.readUInt16BE(0);
          const audio = data.slice(2 + headerLen);
          if (audio.length > 0) audioChunks.push(audio);
        } catch (_) {}
      } else {
        const msg = data.toString();
        if (msg.includes('Path:turn.end')) {
          clearTimeout(timeout);
          ws.close();
          finish();
        }
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timeout);
      if (!resolved) { resolved = true; reject(err); }
    });

    ws.on('close', () => {
      clearTimeout(timeout);
      finish();
    });
  });
}

// ─── Google Translate TTS — Indonesian fallback (tl=id) ───
async function generateGoogleTTS(rawText) {
  const cleanText = sanitizeTextForTTS(rawText);
  if (!cleanText) throw new Error('Google TTS: empty text');

  // Split into chunks <= 180 chars respecting sentence/word boundaries
  const sentences = cleanText.match(/[^.!?]+[.!?]*/g) || [cleanText];
  const chunks = [];
  let current = '';
  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if ((current + ' ' + trimmed).trim().length <= 180) {
      current = (current + ' ' + trimmed).trim();
    } else {
      if (current) chunks.push(current);
      if (trimmed.length <= 180) {
        current = trimmed;
      } else {
        const words = trimmed.split(/\s+/);
        let part = '';
        for (const w of words) {
          if ((part + ' ' + w).trim().length <= 180) {
            part = (part + ' ' + w).trim();
          } else {
            if (part) chunks.push(part);
            part = w.slice(0, 180);
          }
        }
        current = part;
      }
    }
  }
  if (current) chunks.push(current);

  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=id&q=${encodeURIComponent(chunk)}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) throw new Error(`Google TTS HTTP ${resp.status}`);
    const arr = await resp.arrayBuffer();
    if (arr.byteLength > 0) buffers.push(Buffer.from(arr));
  }
  if (buffers.length === 0) throw new Error('Google TTS: no audio data');
  return Buffer.concat(buffers);
}

// ─── TikTok TTS — HTTP via Cloudflare Workers ───
async function generateTikTokTTS(rawText, voiceKey) {
  const text = sanitizeTextForTTS(rawText);
  if (!text) throw new Error('TikTok TTS: empty text');
  const voice = TIKTOK_TTS_VOICE_MAP[voiceKey] || 'id_001';
  if (text.length <= 280) {
    const resp = await fetch('https://tiktok-tts.weilnet.workers.dev/api/generation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice }),
      signal: AbortSignal.timeout(10000)
    });
    if (!resp.ok) throw new Error(`TikTok TTS proxy: ${resp.status}`);
    const json = await resp.json();
    if (json.success && json.data) {
      return Buffer.from(json.data, 'base64');
    }
  } else {
    const chunks = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
    const audioBuffers = [];
    for (const chunk of chunks) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;
      try {
        const resp = await fetch('https://tiktok-tts.weilnet.workers.dev/api/generation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed.slice(0, 280), voice }),
          signal: AbortSignal.timeout(10000)
        });
        if (resp.ok) {
          const json = await resp.json();
          if (json.success && json.data) {
            audioBuffers.push(Buffer.from(json.data, 'base64'));
          }
        }
      } catch (_) {}
    }
    if (audioBuffers.length > 0) {
      return Buffer.concat(audioBuffers);
    }
  }
  throw new Error('TikTok TTS: no audio data in response');
}

// ─── OpenAI Official TTS Helper (gpt-4o-mini-tts dengan instruksi suara Indonesia per persona -> fallback tts-1) ───
const OPENAI_TTS_PERSONA_INSTRUCTIONS = {
  'onyx': 'Berbicaralah sebagai Bapak Hendra, Senior HRD pria Indonesia. Gunakan pelafalan Bahasa Indonesia asli yang sangat natural, fasih, hangat, namun berwibawa tanpa aksen asing/Inggris. Tempo percakapan telepon santai dengan intonasi manusia nyata dan jeda napas alami.',
  'echo': 'Berbicaralah sebagai Bapak Suryo, Kepala Engineering pabrik pria Indonesia. Gunakan pelafalan Bahasa Indonesia asli yang sangat natural, tegas, tenang, dan lugas tanpa aksen asing/Inggris. Intonasi berwibawa seperti berbicara langsung di ruang wawancara.',
  'fable': 'Berbicaralah sebagai Bapak Anton, Kepala Logistik & Gudang pria Indonesia. Gunakan pelafalan Bahasa Indonesia asli yang natural, ramah, praktis, dan jelas tanpa aksen asing/Inggris, dengan tempo percakapan nyata.',
  'nova': 'Berbicaralah sebagai Ibu Ratna, Manager Quality Control wanita Indonesia. Gunakan pelafalan Bahasa Indonesia asli yang sangat natural, jernih, hangat, teliti, dan profesional tanpa aksen asing/Inggris, seperti berdialog langsung.',
  'alloy': 'Berbicaralah dalam Bahasa Indonesia asli yang sangat natural, jernih, hangat, dan profesional tanpa aksen asing/Inggris.',
  'shimmer': 'Berbicaralah dalam Bahasa Indonesia asli yang sangat natural, ramah, jelas, dan profesional tanpa aksen asing/Inggris.'
};

async function generateOpenAITTS(rawText, voice, speed, aiConfig) {
  const cleanText = sanitizeTextForTTS(rawText);
  if (!cleanText || !aiConfig.hasOfficialTts) throw new Error('OpenAI TTS not configured');

  const isMale = voice === 'onyx' || voice === 'echo' || voice === 'fable' || voice === 'ardi';
  const openAiVoice = isMale
    ? (voice === 'echo' || voice === 'fable' ? voice : 'onyx')
    : (voice === 'shimmer' || voice === 'alloy' ? voice : 'nova');
  const personaInstruction = OPENAI_TTS_PERSONA_INSTRUCTIONS[openAiVoice] || OPENAI_TTS_PERSONA_INSTRUCTIONS.onyx;

  // 1. Prioritaskan gpt-4o-mini-tts agar mendukung instructions Bahasa Indonesia natural
  try {
    const miniRes = await fetch(`${aiConfig.baseUrl}/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${aiConfig.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        input: cleanText,
        voice: openAiVoice,
        instructions: personaInstruction
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (miniRes.ok) {
      const contentType = miniRes.headers.get('content-type') || 'audio/mpeg';
      const buf = Buffer.from(await miniRes.arrayBuffer());
      if (buf.length > 0) {
        return { buffer: buf, contentType, voice: openAiVoice, model: 'gpt-4o-mini-tts' };
      }
    }
  } catch (_) {}

  // 2. Fallback ke tts-1
  const ttsRes = await fetch(`${aiConfig.baseUrl}/audio/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${aiConfig.apiKey}`
    },
    body: JSON.stringify({
      model: 'tts-1',
      input: cleanText,
      voice: openAiVoice,
      speed: speed || (isMale ? 0.94 : 0.98)
    }),
    signal: AbortSignal.timeout(12000)
  });

  if (!ttsRes.ok) {
    const errText = await ttsRes.text();
    throw new Error(`OpenAI TTS HTTP ${ttsRes.status}: ${errText.slice(0, 120)}`);
  }
  const contentType = ttsRes.headers.get('content-type') || 'audio/mpeg';
  const buf = Buffer.from(await ttsRes.arrayBuffer());
  if (buf.length === 0) throw new Error('OpenAI TTS returned empty buffer');
  return { buffer: buf, contentType, voice: openAiVoice, model: 'tts-1' };
}



const { 
  sendRegistrationOtpEmail, 
  sendPasswordResetOtpEmail, 
  sendWelcomeEmail 
} = require('./mailer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// ─── REVERSE PROXY / NGINX SUPPORT: Trust Proxy ───
// VPS aaPanel menggunakan Nginx sebagai reverse proxy di depan Express.
// 'trust proxy': 1 memastikan IP klien didapatkan dari reverse proxy pertama (Nginx).
app.set('trust proxy', 1);

// ─── SECURITY: Helmet – HTTP Security Headers ───
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' } // Allow /uploads/ static assets from frontend
}));

// ─── SECURITY: CORS – Allowlist domain ───
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'https://siapkerja.buatdigital.id,http://localhost:5173,http://localhost:3000,https://localhost,capacitor://localhost').split(',');
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (Postman, server-to-server) or Capacitor/Android localhost
    if (!origin || ALLOWED_ORIGINS.includes(origin) || origin === 'https://localhost' || origin === 'capacitor://localhost') {
      callback(null, true);
    } else {
      callback(new Error('CORS: Origin tidak diizinkan.'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Key', 'X-File-Name', 'Range', 'X-Syahaja-Signature', 'X-Syahaja-Event'],
  credentials: false
}));

// ─── SECURITY: Rate Limiters ───
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 10,
  message: { success: false, message: 'Terlalu banyak percobaan login. Coba lagi setelah 15 menit.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});
const otpSendLimiter = rateLimit({
  windowMs: 30 * 60 * 1000, // 30 menit
  max: 5,
  message: { success: false, message: 'Terlalu sering meminta kode OTP. Coba lagi setelah 30 menit.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});
const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 menit
  max: 10,
  message: { success: false, message: 'Terlalu banyak percobaan verifikasi. Coba lagi setelah 10 menit.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});
const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { success: false, message: 'Terlalu banyak permintaan. Coba lagi setelah beberapa menit.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});
app.use('/api/', generalApiLimiter);

const interviewChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { success: false, message: 'Batas simulasi wawancara tercapai sementara. Coba lagi dalam beberapa menit.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});

const paymentCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Terlalu banyak permintaan pembayaran dalam 15 menit terakhir. Silakan tunggu sebentar.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});
const interviewTtsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { success: false, message: 'Terlalu banyak permintaan audio suara AI. Coba lagi sebentar lagi.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});
const cvAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { success: false, message: 'Terlalu banyak permintaan AI CV Writer. Tunggu beberapa menit sebelum mencoba lagi.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }
});

// ─── SECURITY: requireAdmin Middleware ───
// Admin routes are protected by X-Admin-Key header matching ADMIN_SECRET_KEY in .env
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || '';
let hasWarnedAdminSecret = false;
if (!ADMIN_SECRET_KEY) {
  console.warn('[Security Notice] ADMIN_SECRET_KEY belum diisi di .env. Endpoint admin saat ini terbuka (isi ADMIN_SECRET_KEY jika ingin memproteksi dengan kunci rahasia).');
}

function requireAdmin(req, res, next) {
  const clientKey = req.headers['x-admin-key'] || '';
  if (!ADMIN_SECRET_KEY) {
    // If not configured in .env, allow access without spamming logs
    return next();
  }
  if (!clientKey || clientKey !== ADMIN_SECRET_KEY) {
    return res.status(401).json({ success: false, message: 'Akses ditolak. Kunci Admin tidak valid.' });
  }
  next();
}

// ─── BCRYPT Helper ───
const BCRYPT_ROUNDS = 10;
async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), BCRYPT_ROUNDS);
}
async function comparePassword(plainPassword, hashedPassword) {
  if (!plainPassword) return false;
  // Support legacy plain-text passwords during transition
  if (hashedPassword && !hashedPassword.startsWith('$2')) {
    // Plain-text comparison (legacy)
    return String(plainPassword) === String(hashedPassword);
  }
  return bcrypt.compare(String(plainPassword), String(hashedPassword || ''));
}

// ─── Uploads directory: must be declared early (used by video-stream route below) ───
const uploadsVideoDir = path.join(__dirname, 'uploads', 'videos');
if (!fs.existsSync(uploadsVideoDir)) {
  fs.mkdirSync(uploadsVideoDir, { recursive: true });
}

// ─── SECURITY: Allowed video extensions whitelist ───
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv']);
const MAX_VIDEO_SIZE_BYTES = 500 * 1024 * 1024; // 500MB max

// ─── VIDEO STREAM UPLOAD: Must be registered BEFORE express.json() middleware ───
// express.json() global middleware would consume/corrupt the raw binary body before it reaches this handler.
// Registering it here ensures req is a raw binary stream that can be piped directly to disk.

app.post('/api/upload/video-stream', (req, res) => {
  try {
    const rawFileName = req.headers['x-file-name'] ? decodeURIComponent(req.headers['x-file-name']) : 'video.mp4';
    const ext = path.extname(rawFileName).toLowerCase() || '.mp4';

    // SECURITY: Validate file extension
    if (!ALLOWED_VIDEO_EXTS.has(ext)) {
      return res.status(400).json({ success: false, message: `Format file tidak didukung. Gunakan: ${[...ALLOWED_VIDEO_EXTS].join(', ')}` });
    }

    const uniqueName = `vid-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;
    const filePath = path.join(uploadsVideoDir, uniqueName);

    let bytesReceived = 0;
    const writeStream = fs.createWriteStream(filePath);

    req.on('data', (chunk) => {
      bytesReceived += chunk.length;
      if (bytesReceived > MAX_VIDEO_SIZE_BYTES) {
        writeStream.destroy();
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        req.destroy();
        return res.status(413).json({ success: false, message: `File video terlalu besar. Maksimum ${Math.round(MAX_VIDEO_SIZE_BYTES / 1024 / 1024)}MB.` });
      }
    });

    req.pipe(writeStream);

    writeStream.on('finish', () => {
      try {
        const stats = fs.statSync(filePath);
        if (stats.size === 0) {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          return res.status(400).json({ success: false, message: 'File video yang diupload kosong (0 byte).' });
        }
        const videoUrl = `/uploads/videos/${uniqueName}`;
        console.log(`[Video Upload OK] ${uniqueName} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
        return res.json({ success: true, message: 'Video berhasil diunggah!', videoUrl, fileName: uniqueName, fileSize: stats.size });
      } catch (statErr) {
        console.error('[Video Stat Error]', statErr);
        res.status(500).json({ success: false, message: 'Gagal memverifikasi file video.' });
      }
    });

    writeStream.on('error', (err) => {
      console.error('[Video Stream Write Error]', err);
      res.status(500).json({ success: false, message: 'Gagal menulis file video ke server.' });
    });
  } catch (err) {
    console.error('[Video Stream Upload Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memproses upload video.' });
  }
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));


// Serve video files with HTTP 206 Range Streaming for smooth mobile iOS / Android & desktop playback
app.get('/uploads/videos/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsVideoDir, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'File video tidak ditemukan di server.' });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  const ext = path.extname(filename).toLowerCase();
  const contentType = ext === '.webm' ? 'video/webm' : ext === '.ogg' ? 'video/ogg' : 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (start >= fileSize) {
      res.status(416).send('Requested range not satisfiable\n' + start + ' >= ' + fileSize);
      return;
    }

    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(filePath, { start, end });
    const head = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType,
    };

    res.writeHead(206, head);
    file.pipe(res);
  } else {
    const head = {
      'Content-Length': fileSize,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
    };
    res.writeHead(200, head);
    fs.createReadStream(filePath).pipe(res);
  }
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MySQL Database Connection Pool
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'siapkerja_user',
  password: process.env.DB_PASSWORD || 'password123',
  database: process.env.DB_NAME || 'siapkerja_db',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0
};

const extractYoutubeId = (urlOrId) => {
  if (!urlOrId) return '';
  let str = String(urlOrId).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const match = str.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/|live\/))([\w-]{11})/);
  if (match && match[1]) return match[1];
  try {
    if (str.includes('http')) {
      const url = new URL(str);
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      for (const p of parts) {
        if (/^[a-zA-Z0-9_-]{11}$/.test(p)) return p;
      }
    }
  } catch (_) {}
  return str.length === 11 ? str : '';
};

let pool;
try {
  pool = mysql.createPool(dbConfig);
  console.log(`[MySQL] Pool initialized connecting to ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);
  
  // Auto-create/migrate tables if not exists
  (async () => {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id VARCHAR(64) NOT NULL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          phone VARCHAR(50) NOT NULL UNIQUE,
          email VARCHAR(191) NULL UNIQUE,
          school VARCHAR(255) DEFAULT 'SMK',
          npsn VARCHAR(20) DEFAULT NULL,
          major VARCHAR(255) DEFAULT 'Teknik Mesin',
          password VARCHAR(255) NOT NULL DEFAULT '123456',
          target_role ENUM('operator', 'qc', 'maintenance', 'logistics') NOT NULL DEFAULT 'operator',
          target_company VARCHAR(255) DEFAULT 'PT Astra Daihatsu / PT Yamaha Motor',
          overall_status VARCHAR(50) DEFAULT 'Perlu Latihan',
          completed_tests_count INT DEFAULT 0,
          is_admin BOOLEAN DEFAULT FALSE,
          is_verified BOOLEAN DEFAULT TRUE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_active DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS otp_verifications (
          id INT AUTO_INCREMENT PRIMARY KEY,
          email VARCHAR(191) NOT NULL,
          otp VARCHAR(10) NOT NULL,
          type ENUM('register', 'forgot_password') NOT NULL,
          payload LONGTEXT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          INDEX (email),
          INDEX (otp)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS test_scores (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id VARCHAR(64) NOT NULL,
          test_type VARCHAR(50) NOT NULL,
          score_summary VARCHAR(100) NULL,
          score_details JSON NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS education_videos (
          id VARCHAR(64) NOT NULL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description TEXT NULL,
          category VARCHAR(50) NOT NULL DEFAULT 'kraepelin',
          duration VARCHAR(20) NOT NULL DEFAULT '10:00',
          youtube_id VARCHAR(50) NOT NULL,
          thumbnail_url VARCHAR(500) NULL,
          speaker VARCHAR(150) NOT NULL,
          speaker_role VARCHAR(150) NULL,
          views_count VARCHAR(50) DEFAULT '1.2 rb',
          badge VARCHAR(50) NULL,
          is_featured BOOLEAN DEFAULT FALSE,
          key_takeaways JSON NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS partner_schools (
          id INT AUTO_INCREMENT PRIMARY KEY,
          school_name VARCHAR(255) NOT NULL UNIQUE,
          npsn VARCHAR(20) NULL,
          coordinator_name VARCHAR(255) NULL,
          coordinator_title VARCHAR(150) DEFAULT 'Koordinator BKK / Hubinmas',
          coordinator_nip VARCHAR(100) NULL,
          contact_phone VARCHAR(50) NULL,
          contact_email VARCHAR(191) NULL,
          notes TEXT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS payment_transactions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          external_ref VARCHAR(100) NOT NULL UNIQUE,
          invoice_id VARCHAR(100) NULL UNIQUE,
          user_id VARCHAR(64) NOT NULL,
          package_id VARCHAR(50) NOT NULL,
          package_name VARCHAR(120) NOT NULL,
          tokens_amount INT NOT NULL,
          amount INT NOT NULL,
          fee INT NOT NULL DEFAULT 0,
          total_amount INT NOT NULL,
          payment_method VARCHAR(32) NOT NULL DEFAULT 'QRIS',
          payment_provider VARCHAR(32) NULL,
          payment_url TEXT NULL,
          snap_redirect_url TEXT NULL,
          va_number VARCHAR(100) NULL,
          qr_image_data_url MEDIUMTEXT NULL,
          status ENUM('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
          tokens_credited BOOLEAN NOT NULL DEFAULT FALSE,
          paid_at DATETIME NULL,
          expired_at DATETIME NULL,
          raw_response JSON NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_payment_user (user_id),
          INDEX idx_payment_status (status),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Add email column to users if table already existed without email
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN email VARCHAR(191) NULL UNIQUE AFTER phone`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT TRUE AFTER is_admin`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN gender VARCHAR(20) DEFAULT 'Laki-laki' AFTER major`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN height DECIMAL(5,1) NULL AFTER gender`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN weight DECIMAL(5,1) NULL AFTER height`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN avatar_url LONGTEXT NULL AFTER weight`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN address TEXT NULL AFTER avatar_url`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN npsn VARCHAR(20) NULL AFTER school`);
      } catch (e) {
        try {
          await pool.query(`ALTER TABLE users ADD COLUMN npsn VARCHAR(20) NULL`);
        } catch (_) {}
      }
      try {
        const [colRows] = await pool.query("SHOW COLUMNS FROM users LIKE 'completed_tests_count'");
        if (colRows.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN completed_tests_count INT NOT NULL DEFAULT 0");
          console.log("[MySQL Schema] Successfully added column completed_tests_count to users table");
        }
      } catch (colErr) {
        console.warn("[MySQL Schema Check completed_tests_count]", colErr.message);
      }

      // Migrations for daily practice streak
      try {
        const [colStreak] = await pool.query("SHOW COLUMNS FROM users LIKE 'streak_days'");
        if (colStreak.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN streak_days INT NOT NULL DEFAULT 1");
          console.log("[MySQL Schema] Successfully added column streak_days to users table");
        }
      } catch (e) {}

      try {
        const [colLastPractice] = await pool.query("SHOW COLUMNS FROM users LIKE 'last_practice_date'");
        if (colLastPractice.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN last_practice_date VARCHAR(20) NULL");
          console.log("[MySQL Schema] Successfully added column last_practice_date to users table");
        }
      } catch (e) {}

      try {
        const [colPracticeDates] = await pool.query("SHOW COLUMNS FROM users LIKE 'practice_dates'");
        if (colPracticeDates.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN practice_dates JSON NULL");
          console.log("[MySQL Schema] Successfully added column practice_dates to users table");
        }
      } catch (e) {}

      // Migration for AI Interview Tokens
      try {
        const [colTokens] = await pool.query("SHOW COLUMNS FROM users LIKE 'interview_tokens'");
        if (colTokens.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN interview_tokens INT NOT NULL DEFAULT 1");
          await pool.query("UPDATE users SET interview_tokens = 99 WHERE is_admin = TRUE AND interview_tokens <= 1");
          console.log("[MySQL Schema] Successfully added column interview_tokens to users table");
        }
      } catch (e) {}

      // Migration for CV Builder Pro access & profile drafts
      try {
        const [colCvPro] = await pool.query("SHOW COLUMNS FROM users LIKE 'cv_pro_unlocked'");
        if (colCvPro.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN cv_pro_unlocked BOOLEAN NOT NULL DEFAULT FALSE");
          await pool.query("UPDATE users SET cv_pro_unlocked = TRUE WHERE is_admin = TRUE");
          console.log("[MySQL Schema] Successfully added column cv_pro_unlocked to users table");
        }
      } catch (e) {}

      // Migration for AI Interview Certificate Unlock & Training Module Progress
      try {
        const [colCert] = await pool.query("SHOW COLUMNS FROM users LIKE 'interview_cert_unlocked'");
        if (colCert.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN interview_cert_unlocked BOOLEAN NOT NULL DEFAULT FALSE");
          await pool.query("UPDATE users SET interview_cert_unlocked = TRUE WHERE is_admin = TRUE");
          console.log("[MySQL Schema] Successfully added column interview_cert_unlocked to users table");
        }
      } catch (e) {}

      try {
        const [colProg] = await pool.query("SHOW COLUMNS FROM users LIKE 'interview_training_progress'");
        if (colProg.length === 0) {
          await pool.query("ALTER TABLE users ADD COLUMN interview_training_progress LONGTEXT NULL");
          console.log("[MySQL Schema] Successfully added column interview_training_progress to users table");
        }
      } catch (e) {}

      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_cv_profiles (
          user_id VARCHAR(64) NOT NULL PRIMARY KEY,
          cv_data LONGTEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS interview_certificates (
          cert_number VARCHAR(64) NOT NULL PRIMARY KEY,
          user_id VARCHAR(64) NOT NULL,
          recipient_name VARCHAR(160) NOT NULL,
          school VARCHAR(180) DEFAULT '',
          major VARCHAR(160) DEFAULT '',
          target_role VARCHAR(64) NOT NULL,
          score INT NOT NULL,
          grade_label VARCHAR(80) NOT NULL,
          rubric_json TEXT NULL,
          recruiter_persona VARCHAR(120) DEFAULT 'Panel HRD AI',
          issued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_cert_user (user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Migrations for education_videos (upload & orientation support)
      try {
        await pool.query(`ALTER TABLE education_videos ADD COLUMN video_source VARCHAR(50) DEFAULT 'youtube' AFTER duration`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE education_videos ADD COLUMN video_url TEXT NULL AFTER video_source`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE education_videos ADD COLUMN orientation VARCHAR(20) DEFAULT 'landscape' AFTER video_url`);
      } catch (e) {}
      try {
        await pool.query(`ALTER TABLE education_videos MODIFY COLUMN youtube_id VARCHAR(100) NULL`);
      } catch (e) {}

      // Auto-sanitize existing education_videos youtube_id in MySQL
      try {
        const [vidRows] = await pool.query(`SELECT id, youtube_id FROM education_videos WHERE youtube_id IS NOT NULL AND youtube_id != ''`);
        for (const vr of vidRows) {
          const cleanId = extractYoutubeId(vr.youtube_id);
          if (cleanId && cleanId !== vr.youtube_id) {
            await pool.query('UPDATE education_videos SET youtube_id = ? WHERE id = ?', [cleanId, vr.id]);
            console.log(`[Video Auto-fix] Cleaned video ${vr.id} youtube_id from "${vr.youtube_id}" to "${cleanId}"`);
          }
        }
      } catch (e) {}

      // Auto-seed default Super Admin if not present
      try {
        await pool.query(`
          INSERT IGNORE INTO users 
            (id, name, phone, email, school, major, password, target_role, target_company, is_admin, is_verified, created_at, last_active)
          VALUES 
            ('SMK-ADMIN-001', 'Super Administrator', 'admin', 'admin@buatdigital.id', 'Management Pusat', 'Sistem Operasional', 'admin', 'operator', 'HQ Siap Masuk Kerja', TRUE, TRUE, NOW(), NOW())
        `);
      } catch (e) {}

      // Auto-recalculate & harmonize candidate overall_status with actual composite test scores
      try {
        const [allCandidates] = await pool.query(`SELECT id, target_role, overall_status FROM users WHERE is_admin = FALSE OR is_admin IS NULL`);
        const [allUserScores] = await pool.query(`SELECT user_id, test_type, score_details FROM test_scores ORDER BY id DESC`);

        let updatedCount = 0;
        for (const cand of allCandidates) {
          const userScores = allUserScores.filter(s => s.user_id === cand.id);
          const scores = extractUserScores(userScores);
          const compStats = calculateCompositeScoreAndStatus(scores, cand.target_role);
          const correctStatus = scores.completed6Count >= 4 ? compStats.overallStatus : 'Perlu Latihan';

          if (cand.overall_status !== correctStatus) {
            await pool.query('UPDATE users SET overall_status = ? WHERE id = ?', [correctStatus, cand.id]);
            updatedCount++;
            console.log(`[Status Auto-Sync] User ${cand.id} status corrected: "${cand.overall_status}" -> "${correctStatus}" (Skor Komposit: ${compStats.compositeScore})`);
          }
        }
        if (updatedCount > 0) {
          console.log(`[Status Auto-Sync] Harmonized ${updatedCount} candidates to strict industrial status criteria.`);
        }
      } catch (syncErr) {
        console.warn('[Status Auto-Sync Warning]', syncErr.message);
      }

      // Auto-deduplicate test_scores (clean up runaway duplicate sync rows & dual-recording)
      try {
        const [allScores] = await pool.query(
          'SELECT id, user_id, test_type, score_summary, score_details, created_at FROM test_scores ORDER BY id ASC'
        );

        const seenSessions = new Map();
        const duplicateIds = [];

        for (const s of allScores) {
          const timeMinute = Math.floor(new Date(s.created_at).getTime() / 60000);
          const userType = `${s.user_id}___${s.test_type}`;

          let isDupe = false;
          if (seenSessions.has(userType)) {
            const list = seenSessions.get(userType);
            for (const prev of list) {
              if (Math.abs(prev.minute - timeMinute) <= 1) {
                isDupe = true;
                break;
              }
            }
            if (isDupe) {
              duplicateIds.push(s.id);
            } else {
              list.push({ id: s.id, minute: timeMinute });
            }
          } else {
            seenSessions.set(userType, [{ id: s.id, minute: timeMinute }]);
          }
        }

        if (duplicateIds.length > 0) {
          for (let i = 0; i < duplicateIds.length; i += 500) {
            const batch = duplicateIds.slice(i, i + 500);
            await pool.query('DELETE FROM test_scores WHERE id IN (?)', [batch]);
          }
          console.log(`[Auto-Deduplicate] Successfully removed ${duplicateIds.length} duplicate test_scores records from database.`);

          // Recalculate completed_tests_count for all users
          try {
            await pool.query(`
              UPDATE users u
              LEFT JOIN (
                SELECT user_id, COUNT(*) as cnt FROM test_scores GROUP BY user_id
              ) sc ON u.id = sc.user_id
              SET u.completed_tests_count = COALESCE(sc.cnt, 0)
            `);
            console.log('[Auto-Deduplicate] Recalculated completed_tests_count for affected users.');
          } catch (_) {}
        }
      } catch (dedupErr) {
        console.warn('[Auto-Deduplicate Warning]', dedupErr.message);
      }

      // ─── SECURITY: Migrate plain-text passwords to bcrypt hash ───
      try {
        const [plainUsers] = await pool.query(
          `SELECT id, password FROM users WHERE password IS NOT NULL AND password != '' AND LEFT(password, 4) != '$2b$' AND LEFT(password, 4) != '$2a$'`
        );
        if (plainUsers.length > 0) {
          console.log(`[Password Migration] Found ${plainUsers.length} un-hashed passwords. Starting bcrypt migration...`);
          for (const u of plainUsers) {
            try {
              const hashed = await hashPassword(u.password);
              await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashed, u.id]);
            } catch (_) {}
          }
          console.log(`[Password Migration] Done. ${plainUsers.length} passwords successfully hashed with bcrypt.`);
        }
      } catch (migrErr) {
        console.warn('[Password Migration Warning]', migrErr.message);
      }

      console.log('[MySQL] Tables & Schemas verified successfully');
    } catch (e) {
      console.warn('[MySQL Schema Warning]:', e.message);
    }
  })();
} catch (err) {
  console.error('[MySQL] Pool initialization failed:', err.message);
}

// ----------------------------------------------------------------------------
// 1. HEALTH CHECK ENDPOINT
// ----------------------------------------------------------------------------
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 as isAlive, NOW() as serverTime');
    res.json({
      status: 'OK',
      message: 'SMK Siap Masuk Kerja Backend & MySQL Connected!',
      database: 'Connected',
      serverTime: rows[0].serverTime
    });
  } catch (err) {
    console.error('[Health Check] DB error:', err.message);
    res.status(500).json({
      status: 'Degraded',
      message: 'Server aktif namun koneksi database bermasalah.',
      database: 'Disconnected'
    });
  }
});


// ----------------------------------------------------------------------------
// 2. SEND REGISTRATION OTP TO EMAIL
// ----------------------------------------------------------------------------
app.post('/api/auth/send-registration-otp', otpSendLimiter, async (req, res) => {
  try {
    const { name, email, phone, school, npsn, major, password, targetRole } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Alamat email tidak valid.' });
    }
    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Nama lengkap dan nomor WhatsApp wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    // Check if phone or email is already registered
    const [existing] = await pool.query(
      'SELECT id, phone, email FROM users WHERE phone = ? OR email = ?',
      [cleanPhone, cleanEmail]
    );

    if (existing.length > 0) {
      if (existing.some(u => u.phone === cleanPhone)) {
        return res.status(400).json({ success: false, message: 'Nomor WhatsApp ini sudah terdaftar. Silakan login.' });
      }
      if (existing.some(u => u.email === cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Alamat email ini sudah terdaftar. Silakan login.' });
      }
    }

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // SECURITY: Hash password before storing in OTP payload
    const rawPassword = password || '123456';
    const hashedPasswordForPayload = await hashPassword(rawPassword);

    // Store in otp_verifications with 10 minutes expiry
    const payloadData = JSON.stringify({
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      school: school?.trim() || 'SMK',
      npsn: npsn?.trim() || null,
      major: major?.trim() || 'Teknik Mesin',
      password: hashedPasswordForPayload,
      targetRole: targetRole || 'operator'
    });

    await pool.query(
      `DELETE FROM otp_verifications WHERE email = ? AND type = 'register'`,
      [cleanEmail]
    );

    await pool.query(
      `INSERT INTO otp_verifications (email, otp, type, payload, expires_at)
       VALUES (?, ?, 'register', ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [cleanEmail, otpCode, payloadData]
    );

    // Send email via mailer
    const mailResult = await sendRegistrationOtpEmail(cleanEmail, name.trim(), otpCode);

    res.json({
      success: true,
      message: `Kode verifikasi 6-digit telah dikirimkan ke email ${cleanEmail}. Silakan periksa kotak masuk (atau folder spam) Anda.`,
      email: cleanEmail,
      deliveryMethod: mailResult.method
    });

  } catch (err) {
    console.error('[Send OTP Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mengirim kode verifikasi. Coba lagi.' });
  }
});

// ----------------------------------------------------------------------------
// 3. VERIFY REGISTRATION OTP & FINALIZE ACCOUNT
// ----------------------------------------------------------------------------
app.post('/api/auth/verify-registration-otp', otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email dan kode verifikasi wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const [rows] = await pool.query(
      `SELECT * FROM otp_verifications 
       WHERE email = ? AND otp = ? AND type = 'register' AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [cleanEmail, cleanOtp]
    );

    if (rows.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Kode verifikasi salah atau sudah kadaluarsa (lebih dari 10 menit). Silakan minta kode baru.' 
      });
    }

    const otpRecord = rows[0];
    const data = typeof otpRecord.payload === 'string' ? JSON.parse(otpRecord.payload) : otpRecord.payload;

    // Generate collision-free User ID
    const [existingIdRows] = await pool.query("SELECT id FROM users WHERE id LIKE 'SMK-2026-%'");
    const existingNums = new Set();
    existingIdRows.forEach(r => {
      const m = r.id && r.id.match(/^SMK-2026-(\d+)$/);
      if (m) existingNums.add(parseInt(m[1], 10));
    });
    let nextNum = 1;
    while (existingNums.has(nextNum)) {
      nextNum++;
    }
    const userId = `SMK-2026-${String(nextNum).padStart(4, '0')}`;

    const targetCompanies = {
      operator: 'Manufaktur Otomotif & Assembling (Toyota, Astra Group, Yamaha, Honda)',
      qc: 'Industri Elektronika & Presisi (Epson, Omron, Panasonic, Denso)',
      maintenance: 'Teknik Otomasi & Alat Berat (Astra Otoparts, Komatsu, Denso)',
      logistics: 'Logistik & Pergudangan FMCG (Mayora, Indofood, Unilever)'
    };

    const validRoles = ['operator', 'qc', 'maintenance', 'logistics'];
    const role = validRoles.includes(data.targetRole) ? data.targetRole : 'operator';
    const company = targetCompanies[role] || 'PT Astra Daihatsu Motor';

    await pool.query(
      `INSERT INTO users (id, name, phone, email, school, npsn, major, password, target_role, target_company, overall_status, is_admin, is_verified, created_at, last_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Perlu Latihan', FALSE, TRUE, NOW(), NOW())`,
      [userId, data.name, data.phone, cleanEmail, data.school, data.npsn || null, data.major, data.password, role, company]
    );

    console.log(`[User Registered OK] ${userId} - ${data.name} (${cleanEmail}) - ${data.school}`);

    // Delete verified OTP record
    await pool.query('DELETE FROM otp_verifications WHERE email = ? AND type = "register"', [cleanEmail]);

    const newUser = {
      id: userId,
      name: data.name,
      phone: data.phone,
      email: cleanEmail,
      school: data.school,
      npsn: data.npsn || undefined,
      major: data.major,
      targetRole: role,
      targetCompany: company,
      overallStatus: 'Perlu Latihan',
      completedTestsCount: 0,
      interviewTokens: 1,
      createdAt: new Date().toISOString(),
      isAdmin: false
    };

    // Send Welcome Email asynchronously
    sendWelcomeEmail(cleanEmail, data.name, role.toUpperCase(), company).catch(() => {});

    res.json({
      success: true,
      message: 'Pendaftaran & verifikasi email berhasil! Selamat datang di SMK Siap Masuk Kerja.',
      user: newUser
    });

  } catch (err) {
    console.error('[Verify Registration OTP Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memverifikasi pendaftaran. Coba lagi.' });
  }
});

// ----------------------------------------------------------------------------
// 4. FORGOT PASSWORD - REQUEST OTP
// ----------------------------------------------------------------------------
app.post('/api/auth/forgot-password-request', otpSendLimiter, async (req, res) => {
  try {
    const { identifier } = req.body; // Can be email or phone

    if (!identifier) {
      return res.status(400).json({ success: false, message: 'Masukkan alamat email atau nomor WhatsApp terdaftar.' });
    }

    const cleanInput = identifier.trim().toLowerCase();

    const [rows] = await pool.query(
      'SELECT id, name, email, phone FROM users WHERE email = ? OR phone = ? LIMIT 1',
      [cleanInput, cleanInput]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Akun dengan email atau nomor WhatsApp tersebut tidak ditemukan.' });
    }

    const user = rows[0];
    if (!user.email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Akun Anda belum memiliki email terdaftar. Silakan hubungi Administrator untuk reset kata sandi.' 
      });
    }

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    await pool.query(`DELETE FROM otp_verifications WHERE email = ? AND type = 'forgot_password'`, [user.email]);

    await pool.query(
      `INSERT INTO otp_verifications (email, otp, type, payload, expires_at)
       VALUES (?, ?, 'forgot_password', ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [user.email, otpCode, JSON.stringify({ userId: user.id })]
    );

    // Send reset OTP email
    const mailResult = await sendPasswordResetOtpEmail(user.email, user.name, otpCode);

    // Mask email for privacy (e.g., ah***@gmail.com)
    const [userPart, domainPart] = user.email.split('@');
    const maskedEmail = userPart.length > 2 
      ? `${userPart.substring(0, 2)}***@${domainPart}`
      : `${userPart}***@${domainPart}`;

    res.json({
      success: true,
      message: `Kode reset kata sandi telah dikirim ke email ${maskedEmail}.`,
      maskedEmail,
      email: user.email,
      deliveryMethod: mailResult.method
    });

  } catch (err) {
    console.error('[Forgot Password Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memproses permintaan reset. Coba lagi.' });
  }
});

// ----------------------------------------------------------------------------
// 5. RESET PASSWORD - VERIFY OTP & UPDATE PASSWORD
// ----------------------------------------------------------------------------
app.post('/api/auth/reset-password-confirm', otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email, kode verifikasi, dan kata sandi baru wajib diisi.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const [rows] = await pool.query(
      `SELECT * FROM otp_verifications 
       WHERE email = ? AND otp = ? AND type = 'forgot_password' AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [cleanEmail, cleanOtp]
    );

    if (rows.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Kode verifikasi salah atau sudah kadaluarsa (lebih dari 10 menit).' 
      });
    }

    // SECURITY: Hash new password before storing
    const hashedNewPassword = await hashPassword(newPassword);
    await pool.query('UPDATE users SET password = ? WHERE email = ?', [hashedNewPassword, cleanEmail]);

    // Delete used OTP
    await pool.query('DELETE FROM otp_verifications WHERE email = ? AND type = "forgot_password"', [cleanEmail]);

    res.json({
      success: true,
      message: 'Kata sandi Anda berhasil diperbarui! Silakan masuk menggunakan kata sandi baru.'
    });

  } catch (err) {
    console.error('[Reset Password Confirm Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui kata sandi. Coba lagi.' });
  }
});

// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// Helper: Extract all 6 industrial core assessment test scores + interview
// ----------------------------------------------------------------------------
function extractUserScores(scoreRows) {
  let kraepelinScore = null;
  let qcAccuracy = null;
  let mathScore = null;
  let multiplicationScore = null;
  let psychotestScore = null;
  let mechanicalScore = null;
  let interviewScore = null;
  let interviewRubric = null;

  if (Array.isArray(scoreRows)) {
    scoreRows.forEach(sr => {
      let details = sr.score_details;
      if (typeof details === 'string') {
        try { details = JSON.parse(details); } catch (_) { details = {}; }
      } else if (!details) {
        details = {};
      }

      // 1. Tes Kraepelin & Pauli
      if (sr.test_type === 'kraepelin' && !kraepelinScore) {
        kraepelinScore = details;
      }
      // 2. Ketelitian Kode QC
      if (sr.test_type === 'qc' && qcAccuracy === null) {
        qcAccuracy = details.accuracy !== undefined ? details.accuracy : (details.score !== undefined ? details.score : null);
      }
      // 3. Matematika Dasar
      if (sr.test_type === 'math' && mathScore === null) {
        mathScore = details.score !== undefined ? details.score : null;
      }
      // 4. Tabel Perkalian Kilat
      if (sr.test_type === 'multiplication' && !multiplicationScore) {
        multiplicationScore = details;
      }
      // 5. Psikotes & Penalaran
      if (sr.test_type === 'psychotest' && psychotestScore === null) {
        psychotestScore = details.score !== undefined ? details.score : null;
      }
      // 6. Mekanika Bennett
      if (sr.test_type === 'mechanical' && mechanicalScore === null) {
        mechanicalScore = details.score !== undefined ? details.score : null;
      }
      // 7. Interview AI HRD
      if (sr.test_type === 'interview' && interviewScore === null) {
        const evalObj = details.evaluation || details;
        interviewScore = evalObj.totalAcceptanceProbability ?? details.probability ?? details.score ?? null;
        interviewRubric = {
          starScore: evalObj.relevanceScore ?? evalObj.starScore ?? null,
          vocalScore: evalObj.articulationScore ?? evalObj.vocalScore ?? null,
          ethicsScore: evalObj.etiquetteScore ?? evalObj.ethicsScore ?? null,
          jobFitScore: evalObj.jobFitScore ?? null,
          summary: evalObj.summary || '',
          strengths: Array.isArray(evalObj.strengths) ? evalObj.strengths : [],
          weaknesses: Array.isArray(evalObj.weaknesses) ? evalObj.weaknesses : [],
          actionableFeedback: evalObj.actionableFeedback || '',
          recommendationStatus: evalObj.recommendationStatus || null,
          targetRole: details.targetRole || null,
          recruiterPersona: details.recruiterPersona || null,
          transcript: Array.isArray(details.transcript) ? details.transcript : []
        };
      }
    });
  }

  // Count strictly the 6 CORE industrial assessment dimensions (AI Interview counted separately)
  let completed6Count = 0;
  if (kraepelinScore) completed6Count++;
  if (qcAccuracy !== null) completed6Count++;
  if (mathScore !== null) completed6Count++;
  if (multiplicationScore) completed6Count++;
  if (psychotestScore !== null) completed6Count++;
  if (mechanicalScore !== null) completed6Count++;

  return {
    kraepelinScore,
    qcAccuracy,
    mathScore,
    multiplicationScore,
    psychotestScore,
    mechanicalScore,
    interviewScore,
    interviewRubric,
    completed6Count,
    totalAttempts: Array.isArray(scoreRows) ? scoreRows.length : 0
  };
}

// ----------------------------------------------------------------------------
// Helper: Fair role-weighted, speed+accuracy, anti-cherry-picking assessment
// - Requires >= 4/6 core dimensions before granting Lolos Unggul/Standar
// - Kraepelin = 50% Panker (target 18/mnt) + 50% Janker
// - Multiplication = 50% Speed (target 35 soal) + 50% Accuracy
// - Knock-out: 1 core < 55 caps at Lolos Standar; >= 2 core < 55 => Perlu Latihan
// ----------------------------------------------------------------------------
const ROLE_DIMENSION_WEIGHTS = {
  operator: { kraepelin: 0.26, qc: 0.22, multiplication: 0.16, math: 0.14, psychotest: 0.12, mechanical: 0.10 },
  qc: { qc: 0.30, kraepelin: 0.24, psychotest: 0.16, math: 0.12, multiplication: 0.10, mechanical: 0.08 },
  maintenance: { mechanical: 0.30, math: 0.20, kraepelin: 0.16, psychotest: 0.14, qc: 0.10, multiplication: 0.10 },
  logistics: { qc: 0.24, math: 0.22, multiplication: 0.18, kraepelin: 0.16, psychotest: 0.12, mechanical: 0.08 }
};

function calculateCompositeScoreAndStatus(scores, targetRole = 'operator') {
  const weights = ROLE_DIMENSION_WEIGHTS[targetRole] || ROLE_DIMENSION_WEIGHTS.operator;
  const parts = [];
  let coreCompletedCount = 0;
  let failedCoreCount = 0;

  // 1. Kraepelin (50% speed Panker + 50% accuracy Janker)
  let kScore = null;
  if (scores.kraepelinScore?.janker !== undefined && scores.kraepelinScore?.janker !== null) {
    const janker = Math.max(0, Math.min(100, Number(scores.kraepelinScore.janker)));
    const panker = scores.kraepelinScore?.panker !== undefined && scores.kraepelinScore?.panker !== null ? Number(scores.kraepelinScore.panker) : null;
    kScore = panker !== null && panker > 0
      ? Math.round((Math.min(100, (panker / 18) * 100) * 0.5 + janker * 0.5) * 10) / 10
      : Math.round(janker * 10) / 10;
    coreCompletedCount++;
    parts.push({ score: kScore, weight: weights.kraepelin });
    if (kScore < 55) failedCoreCount++;
  }
  // 2. QC
  if (scores.qcAccuracy !== undefined && scores.qcAccuracy !== null) {
    const v = Math.max(0, Math.min(100, Number(scores.qcAccuracy)));
    coreCompletedCount++;
    parts.push({ score: v, weight: weights.qc });
    if (v < 55) failedCoreCount++;
  }
  // 3. Math
  if (scores.mathScore !== undefined && scores.mathScore !== null) {
    const v = Math.max(0, Math.min(100, Number(scores.mathScore)));
    coreCompletedCount++;
    parts.push({ score: v, weight: weights.math });
    if (v < 55) failedCoreCount++;
  }
  // 4. Multiplication (50% speed + 50% accuracy)
  if (scores.multiplicationScore?.accuracy !== undefined && scores.multiplicationScore?.accuracy !== null) {
    const acc = Math.max(0, Math.min(100, Number(scores.multiplicationScore.accuracy)));
    const completed = scores.multiplicationScore?.completed !== undefined && scores.multiplicationScore?.completed !== null
      ? Number(scores.multiplicationScore.completed)
      : null;
    const mScore = completed !== null && completed >= 0
      ? Math.round((Math.min(100, (completed / 35) * 100) * 0.5 + acc * 0.5) * 10) / 10
      : Math.round(acc * 10) / 10;
    coreCompletedCount++;
    parts.push({ score: mScore, weight: weights.multiplication });
    if (mScore < 55) failedCoreCount++;
  }
  // 5. Psychotest
  if (scores.psychotestScore !== undefined && scores.psychotestScore !== null) {
    const v = Math.max(0, Math.min(100, Number(scores.psychotestScore)));
    coreCompletedCount++;
    parts.push({ score: v, weight: weights.psychotest });
    if (v < 55) failedCoreCount++;
  }
  // 6. Mechanical
  if (scores.mechanicalScore !== undefined && scores.mechanicalScore !== null) {
    const v = Math.max(0, Math.min(100, Number(scores.mechanicalScore)));
    coreCompletedCount++;
    parts.push({ score: v, weight: weights.mechanical });
    if (v < 55) failedCoreCount++;
  }
  // Optional AI Interview (+0.15)
  if (scores.interviewScore !== undefined && scores.interviewScore !== null) {
    parts.push({ score: Math.max(0, Math.min(100, Number(scores.interviewScore))), weight: 0.15 });
  }

  if (parts.length === 0) {
    return { compositeScore: 0, overallStatus: 'Perlu Latihan', coreCompletedCount: 0, failedCoreCount: 0 };
  }

  const totalWeight = parts.reduce((acc, p) => acc + p.weight, 0);
  const weightedSum = parts.reduce((acc, p) => acc + (p.score * p.weight), 0);
  const composite = Math.round((weightedSum / totalWeight) * 10) / 10;

  let overallStatus = 'Perlu Latihan';
  if (coreCompletedCount >= 4 && composite > 0) {
    if (composite >= 80) {
      overallStatus = 'Lolos Unggul';
    } else if (composite >= 65) {
      overallStatus = 'Lolos Standar';
    }
    if (failedCoreCount >= 2) {
      overallStatus = 'Perlu Latihan';
    } else if (failedCoreCount === 1 && overallStatus === 'Lolos Unggul') {
      overallStatus = 'Lolos Standar';
    }
  }

  return { compositeScore: composite, overallStatus, coreCompletedCount, failedCoreCount };
}

// ----------------------------------------------------------------------------
// 6. LOGIN ENDPOINT (STUDENT BY PHONE/EMAIL OR SUPER ADMIN)
// ----------------------------------------------------------------------------
app.post('/api/login', loginLimiter, async (req, res) => {
  try {
    const { phone, password } = req.body;
    const cleanInput = phone?.trim();

    if (!cleanInput) {
      return res.status(400).json({ success: false, message: 'Nomor WhatsApp, Email, atau ID Pengguna wajib diisi.' });
    }

    // Super Admin Authentication
    if (cleanInput === 'admin' || cleanInput === '080000000000' || cleanInput === 'admin@buatdigital.id') {
      const [admins] = await pool.query('SELECT * FROM users WHERE is_admin = TRUE LIMIT 1');
      const admin = admins[0] || {
        id: 'SMK-ADMIN-001',
        name: 'Super Administrator',
        phone: 'admin',
        email: 'admin@buatdigital.id',
        school: 'Management Pusat',
        major: 'Sistem Operasional',
        target_role: 'administrator',
        is_admin: 1
      };

      // SECURITY: Use bcrypt-aware comparison for admin password
      const adminPwMatch = await comparePassword(password, admin.password);
      if (password && admin.password && !adminPwMatch) {
        return res.status(401).json({ success: false, message: 'Kata sandi Admin salah.' });
      }

      return res.json({
        success: true,
        message: 'Login Administrator Berhasil.',
        user: {
          id: admin.id,
          name: admin.name,
          phone: admin.phone,
          email: admin.email,
          school: admin.school,
          major: admin.major,
          targetRole: 'administrator',
          targetCompany: 'Management Pusat',
          isAdmin: true,
          createdAt: admin.created_at || new Date().toISOString()
        }
      });
    }

    // Regular Candidate login by phone OR email
    const [rows] = await pool.query('SELECT * FROM users WHERE phone = ? OR email = ?', [cleanInput, cleanInput.toLowerCase()]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Nomor WhatsApp atau Email belum terdaftar. Silakan registrasi terlebih dahulu.' });
    }

    const user = rows[0];

    // SECURITY: Use bcrypt-aware comparison
    const pwMatch = await comparePassword(password, user.password);
    if (password && user.password && !pwMatch) {
      return res.status(401).json({ success: false, message: 'Kata sandi tidak sesuai. Silakan periksa kembali atau gunakan Lupa Kata Sandi.' });
    }

    // Update last_active
    await pool.query('UPDATE users SET last_active = NOW() WHERE id = ?', [user.id]);

    // Fetch test counts and latest scores + complete test history
    const [scoreRows] = await pool.query(
      'SELECT id, test_type, score_summary, score_details, created_at FROM test_scores WHERE user_id = ? ORDER BY id DESC',
      [user.id]
    );


    const scores = extractUserScores(scoreRows);
    const compStats = calculateCompositeScoreAndStatus(scores, user.target_role);
    const resolvedStatus = scores.completed6Count >= 4 ? compStats.overallStatus : 'Perlu Latihan';

    const testHistory = scoreRows.map(sr => {
      let details = sr.score_details;
      if (typeof details === 'string') {
        try { details = JSON.parse(details); } catch (e) { details = {}; }
      }
      return {
        id: `score-${sr.id}`,
        testType: sr.test_type,
        testName: sr.score_summary || sr.test_type,
        score: details?.score ?? details?.accuracy ?? details?.probability ?? 0,
        totalQuestions: details?.totalQuestions,
        correctAnswers: details?.correctAnswers,
        completedAt: sr.created_at,
        details
      };
    });

    res.json({
      success: true,
      message: `Selamat datang kembali, ${user.name}!`,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        school: user.school,
        npsn: user.npsn || undefined,
        major: user.major,
        gender: user.gender || 'Laki-laki',
        height: user.height ? parseFloat(user.height) : undefined,
        weight: user.weight ? parseFloat(user.weight) : undefined,
        avatarUrl: user.avatar_url,
        address: user.address,
        targetRole: user.target_role,
        targetCompany: user.target_company,
        overallStatus: resolvedStatus,
        compositeScore: compStats.compositeScore,
        completedTestsCount: scores.completed6Count > 0 ? scores.completed6Count : scoreRows.length,
        kraepelinScore: scores.kraepelinScore,
        qcAccuracy: scores.qcAccuracy,
        mathScore: scores.mathScore,
        multiplicationScore: scores.multiplicationScore,
        psychotestScore: scores.psychotestScore,
        mechanicalScore: scores.mechanicalScore,
        interviewScore: scores.interviewScore,
        interviewRubric: scores.interviewRubric,
        interviewTokens: user.interview_tokens !== undefined && user.interview_tokens !== null ? user.interview_tokens : (user.is_admin ? 99 : 1),
        cvProUnlocked: Boolean(user.cv_pro_unlocked || user.is_admin),
        interviewCertUnlocked: Boolean(user.interview_cert_unlocked || user.is_admin),
        createdAt: user.created_at,
        isAdmin: Boolean(user.is_admin),
        streakDays: user.streak_days !== undefined && user.streak_days !== null ? user.streak_days : 3,
        lastPracticeDate: user.last_practice_date,
        practiceDates: user.practice_dates,
        testHistory
      }
    });

  } catch (err) {
    console.error('[Login Error]', err);
    res.status(500).json({ success: false, message: 'Gagal melakukan login. Coba lagi.' });
  }
});

// ----------------------------------------------------------------------------
// 7. GET ALL REGISTERED CANDIDATES (ADMIN DASHBOARD)
// ----------------------------------------------------------------------------
const handleGetCandidates = async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT 
        u.id, u.name, u.phone, u.email, u.school, u.npsn, u.major, u.gender, u.height, u.weight, u.avatar_url, u.address,
        u.target_role, u.target_company, u.overall_status, u.is_admin, u.interview_tokens, u.cv_pro_unlocked, u.interview_cert_unlocked, u.created_at, u.last_active,
        COUNT(ts.id) as completed_tests_count
      FROM users u
      LEFT JOIN test_scores ts ON u.id = ts.user_id
      WHERE (u.is_admin = FALSE OR u.is_admin = 0 OR u.is_admin IS NULL)
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);

    // Fetch score details for each user
    const [allScores] = await pool.query('SELECT user_id, test_type, score_summary, score_details FROM test_scores ORDER BY id DESC');

    const formattedUsers = users.map(u => {
      const userScores = allScores.filter(s => s.user_id === u.id);
      const scores = extractUserScores(userScores);
      const compStats = calculateCompositeScoreAndStatus(scores, u.target_role);
      const resolvedStatus = scores.completed6Count >= 4 ? compStats.overallStatus : 'Perlu Latihan';

      return {
        id: u.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        school: u.school,
        npsn: u.npsn || undefined,
        major: u.major,
        gender: u.gender || 'Laki-laki',
        height: u.height ? parseFloat(u.height) : undefined,
        weight: u.weight ? parseFloat(u.weight) : undefined,
        avatarUrl: u.avatar_url,
        address: u.address,
        targetRole: u.target_role,
        targetCompany: u.target_company,
        overallStatus: resolvedStatus,
        compositeScore: compStats.compositeScore,
        completedTestsCount: scores.completed6Count > 0 ? scores.completed6Count : parseInt(u.completed_tests_count || 0, 10),
        kraepelinScore: scores.kraepelinScore,
        qcAccuracy: scores.qcAccuracy,
        mathScore: scores.mathScore,
        multiplicationScore: scores.multiplicationScore,
        psychotestScore: scores.psychotestScore,
        mechanicalScore: scores.mechanicalScore,
        interviewScore: scores.interviewScore,
        interviewRubric: scores.interviewRubric,
        interviewTokens: u.interview_tokens !== undefined && u.interview_tokens !== null ? u.interview_tokens : (u.is_admin ? 99 : 1),
        cvProUnlocked: Boolean(u.cv_pro_unlocked || u.is_admin),
        interviewCertUnlocked: Boolean(u.interview_cert_unlocked || u.is_admin),
        createdAt: u.created_at,
        lastActive: u.last_active ? new Date(u.last_active).toLocaleString('id-ID') : 'Baru saja',
        isAdmin: Boolean(u.is_admin)
      };
    });

    res.json({
      success: true,
      totalCandidates: formattedUsers.length,
      candidates: formattedUsers,
      data: formattedUsers
    });
  } catch (err) {
    console.error('[Admin Candidates Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mengambil data kandidat.' });
  }
};

app.get('/api/admin/candidates', requireAdmin, handleGetCandidates);
app.get('/api/users', requireAdmin, handleGetCandidates);

// ----------------------------------------------------------------------------
// 7B. REALTIME DETAILED CANDIDATE REPORT (FOR INDIVIDUAL RAPOR MODAL & PDF)
// ----------------------------------------------------------------------------
app.get('/api/admin/candidate-report/:userId', requireAdmin, async (req, res) => {
  return handleCandidateReport(req, res);
});

app.get('/api/user/my-report/:userId', async (req, res) => {
  return handleCandidateReport(req, res);
});

const handleCandidateReport = async (req, res) => {
  try {
    const { userId } = req.params;
    const [userRows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);

    if (userRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Kandidat tidak ditemukan di database.' });
    }

    const u = userRows[0];

    // Fetch all test scores ordered chronologically descending
    const [scoreRows] = await pool.query(
      'SELECT id, test_type, score_summary, score_details, created_at FROM test_scores WHERE user_id = ? ORDER BY id DESC',
      [u.id]
    );

    // Deduplicate score rows on-the-fly for clean history presentation
    const seenCandidateSessions = [];
    const uniqueCandidateScoreRows = [];
    for (const sr of scoreRows) {
      const timeMin = Math.floor(new Date(sr.created_at).getTime() / 60000);
      const isDupe = seenCandidateSessions.some(
        s => s.test_type === sr.test_type && Math.abs(s.minute - timeMin) <= 1
      );
      if (!isDupe) {
        seenCandidateSessions.push({ test_type: sr.test_type, minute: timeMin });
        uniqueCandidateScoreRows.push(sr);
      }
    }

    const scores = extractUserScores(uniqueCandidateScoreRows);
    const compStats = calculateCompositeScoreAndStatus(scores, u.target_role);
    const resolvedStatus = scores.completed6Count >= 4 ? compStats.overallStatus : 'Perlu Latihan';

    const formattedHistory = uniqueCandidateScoreRows.map(sr => {
      let details = sr.score_details;
      if (typeof details === 'string') {
        try { details = JSON.parse(details); } catch (e) { details = {}; }
      }

      let testName = sr.score_summary || sr.test_type;
      if (sr.test_type === 'kraepelin' && !testName.toLowerCase().includes('kraepelin')) {
        testName = `Tes Kraepelin (${testName})`;
      }
      const scoreVal = details?.score ?? details?.accuracy ?? (details?.janker ? Math.round(details.janker) : undefined) ?? details?.probability ?? 0;

      return {
        id: `score-${sr.id}`,
        testType: sr.test_type,
        testName,
        score: scoreVal,
        completedAt: sr.created_at,
        details
      };
    });

    const candidateData = {
      id: u.id,
      name: u.name,
      phone: u.phone,
      email: u.email,
      school: u.school,
      npsn: u.npsn || undefined,
      major: u.major,
      gender: u.gender || 'Laki-laki',
      height: u.height ? parseFloat(u.height) : undefined,
      weight: u.weight ? parseFloat(u.weight) : undefined,
      avatarUrl: u.avatar_url,
      address: u.address,
      targetRole: u.target_role,
      targetCompany: u.target_company,
      overallStatus: resolvedStatus,
      compositeScore: compStats.compositeScore,
      completedTestsCount: scores.completed6Count > 0 ? scores.completed6Count : scoreRows.length,
      kraepelinScore: scores.kraepelinScore,
      qcAccuracy: scores.qcAccuracy,
      mathScore: scores.mathScore,
      multiplicationScore: scores.multiplicationScore,
      psychotestScore: scores.psychotestScore,
      mechanicalScore: scores.mechanicalScore,
      interviewScore: scores.interviewScore,
      interviewRubric: scores.interviewRubric,
      interviewTokens: u.interview_tokens !== undefined && u.interview_tokens !== null ? u.interview_tokens : (u.is_admin ? 99 : 1),
      cvProUnlocked: Boolean(u.cv_pro_unlocked || u.is_admin),
      interviewCertUnlocked: Boolean(u.interview_cert_unlocked || u.is_admin),
      createdAt: u.created_at,
      lastActive: u.last_active ? new Date(u.last_active).toLocaleString('id-ID') : 'Baru saja',
      isAdmin: Boolean(u.is_admin),
      testHistory: formattedHistory
    };

    res.json({
      success: true,
      candidate: candidateData,
      testScores: formattedHistory
    });
  } catch (err) {
    console.error('[Admin Candidate Report Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mengambil rapor peserta.' });
  }
};

// ----------------------------------------------------------------------------
// 7C. DELETE CANDIDATE FROM DATABASE (CASCADE TEST SCORES)
// ----------------------------------------------------------------------------
app.delete('/api/users/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM users WHERE id = ? AND is_admin = FALSE', [id]);
    res.json({ success: true, message: `Peserta dengan ID ${id} berhasil dihapus dari database.` });
  } catch (err) {
    console.error('[Delete User Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus peserta.' });
  }
});

// ----------------------------------------------------------------------------
// 7C.1 ADMIN UPDATE CANDIDATE DETAILS (SCHOOL, NPSN, MAJOR, BIO, ETC)
// ----------------------------------------------------------------------------
const handleAdminUpdateCandidate = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      phone,
      email,
      school,
      npsn,
      major,
      gender,
      height,
      weight,
      avatarUrl,
      address,
      targetRole,
      targetCompany,
      overallStatus
    } = req.body;

    if (!id) {
      return res.status(400).json({ success: false, message: 'ID peserta diperlukan.' });
    }

    const [existing] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Peserta tidak ditemukan di database.' });
    }
    const current = existing[0];

    // Check duplicate phone if changed
    if (phone && phone.trim() !== current.phone) {
      const [dupPhone] = await pool.query('SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1', [phone.trim(), id]);
      if (dupPhone.length > 0) {
        return res.status(400).json({ success: false, message: `Nomor WhatsApp ${phone} sudah digunakan oleh peserta lain (${dupPhone[0].id}).` });
      }
    }

    // Check duplicate email if changed
    if (email && email.trim() !== (current.email || '')) {
      const [dupEmail] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1', [email.trim(), id]);
      if (dupEmail.length > 0) {
        return res.status(400).json({ success: false, message: `Email ${email} sudah terdaftar pada peserta lain (${dupEmail[0].id}).` });
      }
    }

    const hVal = height !== undefined && height !== null && height !== '' ? parseFloat(height) : current.height;
    const wVal = weight !== undefined && weight !== null && weight !== '' ? parseFloat(weight) : current.weight;

    await pool.query(
      `UPDATE users SET 
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        email = ?,
        school = COALESCE(?, school),
        npsn = ?,
        major = COALESCE(?, major),
        gender = COALESCE(?, gender),
        height = ?,
        weight = ?,
        avatar_url = COALESCE(?, avatar_url),
        address = COALESCE(?, address),
        target_role = COALESCE(?, target_role),
        target_company = COALESCE(?, target_company),
        overall_status = COALESCE(?, overall_status),
        last_active = NOW()
       WHERE id = ?`,
      [
        name ? name.trim() : null,
        phone ? phone.trim() : null,
        email !== undefined ? (email ? email.trim() : null) : current.email,
        school ? school.trim() : null,
        npsn !== undefined ? (npsn ? npsn.trim() : null) : current.npsn,
        major ? major.trim() : null,
        gender || null,
        hVal !== undefined ? hVal : null,
        wVal !== undefined ? wVal : null,
        avatarUrl !== undefined ? avatarUrl : null,
        address !== undefined ? address : null,
        targetRole || null,
        targetCompany || null,
        overallStatus || null,
        id
      ]
    );

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    const u = rows[0];

    res.json({
      success: true,
      message: 'Data peserta berhasil diperbarui!',
      user: {
        id: u.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        school: u.school,
        npsn: u.npsn || undefined,
        major: u.major,
        gender: u.gender || 'Laki-laki',
        height: u.height !== null && u.height !== undefined ? parseFloat(u.height) : undefined,
        weight: u.weight !== null && u.weight !== undefined ? parseFloat(u.weight) : undefined,
        avatarUrl: u.avatar_url,
        address: u.address,
        targetRole: u.target_role,
        targetCompany: u.target_company,
        overallStatus: u.overall_status,
        createdAt: u.created_at,
        lastActive: u.last_active,
        isAdmin: Boolean(u.is_admin)
      }
    });
  } catch (err) {
    console.error('[Admin Update Candidate Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui data peserta.' });
  }
};

app.put('/api/admin/candidates/:id', requireAdmin, handleAdminUpdateCandidate);
app.post('/api/admin/candidates/:id/update', requireAdmin, handleAdminUpdateCandidate);

// ----------------------------------------------------------------------------
// 7C.2 ADMIN RESET CANDIDATE PASSWORD
// ----------------------------------------------------------------------------
app.post('/api/admin/candidates/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    let { newPassword } = req.body || {};

    if (!id) {
      return res.status(400).json({ success: false, message: 'ID peserta diperlukan.' });
    }

    if (!newPassword || !String(newPassword).trim()) {
      newPassword = 'password123';
    } else {
      newPassword = String(newPassword).trim();
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    }

    const [existing] = await pool.query('SELECT id, name, phone, email FROM users WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Peserta tidak ditemukan di database.' });
    }

    // SECURITY: Hash reset password before storing
    const hashedResetPassword = await hashPassword(newPassword);
    await pool.query('UPDATE users SET password = ?, last_active = NOW() WHERE id = ?', [hashedResetPassword, id]);

    res.json({
      success: true,
      message: `Kata sandi untuk ${existing[0].name} (${id}) berhasil direset!`,
      candidate: {
        id: existing[0].id,
        name: existing[0].name,
        phone: existing[0].phone,
        email: existing[0].email
      }
    });
  } catch (err) {
    console.error('[Admin Reset Password Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mereset kata sandi.' });
  }
});

// ----------------------------------------------------------------------------
// 7D. PARTNER SCHOOLS & BKK COORDINATOR MANAGEMENT
// ----------------------------------------------------------------------------
app.get('/api/admin/partner-schools', requireAdmin, async (req, res) => {
  try {
    // 1. Query unique schools from registered non-admin users
    const [schoolStats] = await pool.query(`
      SELECT 
        u.school as school_name,
        MAX(u.npsn) as npsn,
        COUNT(u.id) as total_students,
        MIN(u.created_at) as first_registered_at,
        MAX(u.last_active) as latest_active_at
      FROM users u
      WHERE (u.is_admin = FALSE OR u.is_admin = 0 OR u.is_admin IS NULL) 
        AND u.school IS NOT NULL 
        AND TRIM(u.school) != ''
      GROUP BY u.school
      ORDER BY total_students DESC, school_name ASC
    `);

    // 2. Fetch coordinator settings from partner_schools
    let coordinatorMap = new Map();
    try {
      const [coordinators] = await pool.query('SELECT * FROM partner_schools');
      coordinators.forEach(c => {
        if (c.school_name) {
          coordinatorMap.set(c.school_name.trim().toLowerCase(), c);
        }
      });
    } catch (_) {}

    const result = schoolStats.map(s => {
      const coord = coordinatorMap.get(s.school_name.trim().toLowerCase()) || {};
      return {
        schoolName: s.school_name,
        npsn: s.npsn || coord.npsn || undefined,
        totalStudents: parseInt(s.total_students || 0, 10),
        firstRegisteredAt: s.first_registered_at,
        latestActiveAt: s.latest_active_at,
        coordinatorName: coord.coordinator_name || '',
        coordinatorTitle: coord.coordinator_title || 'Koordinator BKK / Hubinmas',
        coordinatorNip: coord.coordinator_nip || '',
        contactPhone: coord.contact_phone || '',
        contactEmail: coord.contact_email || '',
        notes: coord.notes || '',
        isConfigured: Boolean(coord.coordinator_name && coord.coordinator_name.trim())
      };
    });

    res.json({
      success: true,
      totalSchools: result.length,
      schools: result
    });
  } catch (err) {
    console.error('[Get Partner Schools Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mengambil data sekolah mitra: ' + err.message });
  }
});

app.post('/api/admin/partner-schools/coordinator', requireAdmin, async (req, res) => {
  try {
    const { schoolName, npsn, coordinatorName, coordinatorTitle, coordinatorNip, contactPhone, contactEmail, notes } = req.body;

    if (!schoolName || !schoolName.trim()) {
      return res.status(400).json({ success: false, message: 'Nama sekolah wajib disertakan.' });
    }

    const cleanSchool = schoolName.trim();
    const cleanNpsn = npsn ? npsn.trim() : null;
    const cleanName = coordinatorName ? coordinatorName.trim() : null;
    const cleanTitle = coordinatorTitle ? coordinatorTitle.trim() : 'Koordinator BKK / Hubinmas';
    const cleanNip = coordinatorNip ? coordinatorNip.trim() : null;
    const cleanPhone = contactPhone ? contactPhone.trim() : null;
    const cleanEmail = contactEmail ? contactEmail.trim() : null;
    const cleanNotes = notes ? notes.trim() : null;

    await pool.query(`
      INSERT INTO partner_schools 
        (school_name, npsn, coordinator_name, coordinator_title, coordinator_nip, contact_phone, contact_email, notes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        npsn = COALESCE(VALUES(npsn), npsn),
        coordinator_name = VALUES(coordinator_name),
        coordinator_title = VALUES(coordinator_title),
        coordinator_nip = VALUES(coordinator_nip),
        contact_phone = VALUES(contact_phone),
        contact_email = VALUES(contact_email),
        notes = VALUES(notes),
        updated_at = NOW()
    `, [cleanSchool, cleanNpsn, cleanName, cleanTitle, cleanNip, cleanPhone, cleanEmail, cleanNotes]);

    res.json({
      success: true,
      message: `Data Koordinator BKK untuk ${cleanSchool} berhasil disimpan!`,
      coordinator: {
        schoolName: cleanSchool,
        npsn: cleanNpsn,
        coordinatorName: cleanName,
        coordinatorTitle: cleanTitle,
        coordinatorNip: cleanNip,
        contactPhone: cleanPhone,
        contactEmail: cleanEmail,
        notes: cleanNotes
      }
    });
  } catch (err) {
    console.error('[Save Coordinator Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan data koordinator: ' + err.message });
  }
});


// ----------------------------------------------------------------------------
// 8. USER PROFILE (GET & UPDATE)
// ----------------------------------------------------------------------------
app.get('/api/user/profile/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });
    }

    const u = rows[0];

    // Fetch test counts and latest scores + complete test history
    const [scoreRows] = await pool.query(
      'SELECT id, test_type, score_summary, score_details, created_at FROM test_scores WHERE user_id = ? ORDER BY id DESC',
      [u.id]
    );

    // Deduplicate score rows on-the-fly for clean history presentation:
    // Filter out dual-submissions within the same minute for the same test type
    const seenSessions = [];
    const uniqueScoreRows = [];
    for (const sr of scoreRows) {
      const timeMin = Math.floor(new Date(sr.created_at).getTime() / 60000);
      const isDupe = seenSessions.some(
        s => s.test_type === sr.test_type && Math.abs(s.minute - timeMin) <= 1
      );
      if (!isDupe) {
        seenSessions.push({ test_type: sr.test_type, minute: timeMin });
        uniqueScoreRows.push(sr);
      }
    }

    const scores = extractUserScores(uniqueScoreRows);
    const compStats = calculateCompositeScoreAndStatus(scores, u.target_role);
    const resolvedStatus = scores.completed6Count >= 4 ? compStats.overallStatus : 'Perlu Latihan';

    const testHistory = uniqueScoreRows.map(sr => {
      let details = sr.score_details;
      if (typeof details === 'string') {
        try { details = JSON.parse(details); } catch (e) { details = {}; }
      }
      let testName = sr.score_summary || sr.test_type;
      if (sr.test_type === 'kraepelin' && !testName.toLowerCase().includes('kraepelin')) {
        testName = `Tes Kraepelin (${testName})`;
      }
      const scoreVal = details?.score ?? details?.accuracy ?? (details?.janker ? Math.round(details.janker) : undefined) ?? details?.probability ?? 0;

      return {
        id: `score-${sr.id}`,
        testType: sr.test_type,
        testName,
        score: scoreVal,
        totalQuestions: details?.totalQuestions,
        correctAnswers: details?.correctAnswers,
        completedAt: sr.created_at,
        details
      };
    });

    res.json({
      success: true,
      user: {
        id: u.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        school: u.school,
        npsn: u.npsn || undefined,
        major: u.major,
        gender: u.gender || 'Laki-laki',
        height: u.height !== null && u.height !== undefined ? parseFloat(u.height) : undefined,
        weight: u.weight !== null && u.weight !== undefined ? parseFloat(u.weight) : undefined,
        avatarUrl: u.avatar_url,
        address: u.address,
        targetRole: u.target_role,
        targetCompany: u.target_company,
        overallStatus: resolvedStatus,
        compositeScore: compStats.compositeScore,
        completedTestsCount: scores.completed6Count > 0 ? scores.completed6Count : uniqueScoreRows.length,
        kraepelinScore: scores.kraepelinScore,
        qcAccuracy: scores.qcAccuracy,
        mathScore: scores.mathScore,
        multiplicationScore: scores.multiplicationScore,
        psychotestScore: scores.psychotestScore,
        mechanicalScore: scores.mechanicalScore,
        interviewScore: scores.interviewScore,
        interviewRubric: scores.interviewRubric,
        interviewTokens: u.interview_tokens !== undefined && u.interview_tokens !== null ? u.interview_tokens : (u.is_admin ? 99 : 1),
        createdAt: u.created_at,
        isAdmin: Boolean(u.is_admin),
        streakDays: u.streak_days !== undefined && u.streak_days !== null ? u.streak_days : 3,
        lastPracticeDate: u.last_practice_date,
        practiceDates: u.practice_dates,
        testHistory
      }
    });
  } catch (err) {
    console.error('[Get Profile Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memuat profil: ' + err.message });
  }
});

const handleUpdateProfile = async (req, res) => {
  try {
    const { userId, name, school, npsn, major, gender, height, weight, avatarUrl, address, targetRole } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId wajib disertakan.' });
    }

    const hVal = height !== undefined && height !== '' && height !== null ? parseFloat(height) : null;
    const wVal = weight !== undefined && weight !== '' && weight !== null ? parseFloat(weight) : null;

    await pool.query(
      `UPDATE users SET 
        name = COALESCE(?, name),
        school = COALESCE(?, school),
        npsn = ?,
        major = COALESCE(?, major),
        gender = COALESCE(?, gender),
        height = ?,
        weight = ?,
        avatar_url = COALESCE(?, avatar_url),
        address = COALESCE(?, address),
        target_role = COALESCE(?, target_role),
        last_active = NOW()
       WHERE id = ?`,
      [
        name || null, 
        school || null,
        npsn !== undefined ? (npsn || null) : undefined,
        major || null, 
        gender || null, 
        hVal, 
        wVal, 
        avatarUrl !== undefined ? avatarUrl : null, 
        address !== undefined ? address : null, 
        targetRole || null,
        userId
      ]
    );

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });
    }

    const u = rows[0];
    res.json({
      success: true,
      message: 'Profil berhasil diperbarui dan tersimpan di database!',
      user: {
        id: u.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        school: u.school,
        npsn: u.npsn || undefined,
        major: u.major,
        gender: u.gender || 'Laki-laki',
        height: u.height !== null && u.height !== undefined ? parseFloat(u.height) : undefined,
        weight: u.weight !== null && u.weight !== undefined ? parseFloat(u.weight) : undefined,
        avatarUrl: u.avatar_url,
        address: u.address,
        targetRole: u.target_role,
        targetCompany: u.target_company,
        overallStatus: u.overall_status,
        createdAt: u.created_at,
        isAdmin: Boolean(u.is_admin)
      }
    });
  } catch (err) {
    console.error('[Update Profile Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui profil: ' + err.message });
  }
};

app.put('/api/user/profile', handleUpdateProfile);
app.post('/api/user/profile', handleUpdateProfile);

// ----------------------------------------------------------------------------
// 8B. INTERVIEW TOKEN MANAGEMENT (MYSQL BACKED)
// ----------------------------------------------------------------------------
app.post('/api/user/interview-tokens/deduct', async (req, res) => {
  try {
    const { userId } = req.body || {};
    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId diperlukan.' });
    }

    const [rows] = await pool.query('SELECT id, is_admin, interview_tokens FROM users WHERE id = ? LIMIT 1', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const u = rows[0];
    if (u.is_admin) {
      return res.json({ success: true, interviewTokens: u.interview_tokens ?? 99 });
    }

    const [updateResult] = await pool.query(
      'UPDATE users SET interview_tokens = interview_tokens - 1, last_active = NOW() WHERE id = ? AND COALESCE(interview_tokens, 0) > 0',
      [userId]
    );

    if (updateResult.affectedRows === 0) {
      return res.status(402).json({
        success: false,
        interviewTokens: 0,
        message: 'Saldo kredit simulasi wawancara Anda sudah habis.'
      });
    }

    const [updated] = await pool.query('SELECT interview_tokens FROM users WHERE id = ? LIMIT 1', [userId]);
    res.json({
      success: true,
      interviewTokens: updated[0]?.interview_tokens ?? 0
    });
  } catch (err) {
    console.error('[Deduct Token Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memproses saldo kredit wawancara.' });
  }
});

app.post('/api/admin/interview-tokens/topup', requireAdmin, async (req, res) => {
  try {
    const { userId, amount } = req.body || {};
    const parsedAmount = parseInt(amount, 10);
    if (!userId || isNaN(parsedAmount) || parsedAmount <= 0 || parsedAmount > 500) {
      return res.status(400).json({ success: false, message: 'userId dan jumlah token valid (1-500) diperlukan.' });
    }

    const [updateResult] = await pool.query(
      'UPDATE users SET interview_tokens = COALESCE(interview_tokens, 0) + ?, last_active = NOW() WHERE id = ?',
      [parsedAmount, userId]
    );
    if (updateResult.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const [rows] = await pool.query('SELECT interview_tokens FROM users WHERE id = ? LIMIT 1', [userId]);
    res.json({
      success: true,
      interviewTokens: rows[0]?.interview_tokens ?? parsedAmount
    });
  } catch (err) {
    console.error('[TopUp Token Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menambah saldo kredit wawancara.' });
  }
});

// ============================================================================
// 8C. INTEGRASI PEMBAYARAN SYAHAJA PAY (SYPAY) UNTUK TOP-UP KREDIT INTERVIEW
// ============================================================================
const INTERVIEW_TOPUP_PACKAGES = [
  {
    id: 'pkg_basic',
    productType: 'interview_credits',
    tokens: 3,
    amount: 15000,
    badge: 'Paket Basic',
    title: '3 Sesi Interview',
    desc: '3 Sesi Panggilan Wawancara AI',
    isPopular: false
  },
  {
    id: 'pkg_popular',
    productType: 'interview_credits',
    tokens: 10,
    amount: 35000,
    badge: 'Paling Populer',
    title: '10 Sesi Interview',
    desc: '10 Sesi Panggilan + Evaluasi Lengkap',
    isPopular: true
  },
  {
    id: 'pkg_intensive',
    productType: 'interview_credits',
    tokens: 30,
    amount: 75000,
    badge: 'Paket Intensif Lolos',
    title: '30 Sesi Interview',
    desc: '30 Sesi Panggilan + Rekaman Transkrip',
    isPopular: false
  }
];

const CV_PRO_PACKAGE = {
  id: 'pkg_cv_pro',
  productType: 'cv_pro',
  tokens: 0,
  amount: 10000,
  badge: 'Akses Permanen',
  title: 'CV Builder Pro HRD-Ready',
  desc: '18 Template HRD & Kreatif (11 Kreatif QR + ATS/Modern/BUMN), AI Writer HRD & Unduh PDF HD tanpa batas',
  isPopular: true
};

const INTERVIEW_CERT_PACKAGE = {
  id: 'pkg_interview_cert',
  productType: 'interview_cert',
  tokens: 0,
  amount: 10000,
  badge: 'Sertifikat Resmi',
  title: 'Sertifikat Kelulusan AI Interview',
  desc: 'Unduh PDF Sertifikat Resmi AI Interview HD tanpa watermark dengan QR verifikasi & nomor registrasi',
  isPopular: false
};

const ALL_PAYMENT_PACKAGES = [...INTERVIEW_TOPUP_PACKAGES, CV_PRO_PACKAGE, INTERVIEW_CERT_PACKAGE];

const SYAHAJA_ALLOWED_METHODS = ['QRIS', 'VA_BCA', 'VA_BRI', 'VA_MANDIRI', 'VA_BNI', 'VA_PERMATA'];

function getSyahajaConfig() {
  const gatewayUrl = (process.env.SYAHAJA_GATEWAY_URL || 'https://sypay.buatdigital.id').trim().replace(/\/+$/, '');
  const clientKey = (process.env.SYAHAJA_CLIENT_KEY || '').trim();
  const secretKey = (process.env.SYAHAJA_SECRET_KEY || '').trim();
  const appPublicUrl = (process.env.APP_PUBLIC_URL || 'https://siapkerja.buatdigital.id').trim().replace(/\/+$/, '');
  const isConfigured = Boolean(gatewayUrl && clientKey && secretKey && !secretKey.includes('IsiDengan'));
  return { gatewayUrl, clientKey, secretKey, appPublicUrl, isConfigured };
}

function signSyahajaPayload(payload, secretKey) {
  const content = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return crypto.createHmac('sha256', secretKey).update(content).digest('hex');
}

function verifySyahajaSignature(payload, signature, secretKey) {
  if (!signature || !secretKey || typeof signature !== 'string') return false;
  const expected = signSyahajaPayload(payload, secretKey);
  try {
    const sigBuf = Buffer.from(signature.trim(), 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length === 0 || sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch (_) {
    return false;
  }
}

function toMysqlDateTime(value) {
  if (!value) return null;
  const dt = new Date(value);
  if (isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 19).replace('T', ' ');
}

function serializePaymentTransaction(row) {
  if (!row) return null;
  return {
    externalRef: row.external_ref,
    invoiceId: row.invoice_id || null,
    userId: row.user_id,
    packageId: row.package_id,
    packageName: row.package_name,
    tokensAmount: Number(row.tokens_amount || 0),
    amount: Number(row.amount || 0),
    fee: Number(row.fee || 0),
    totalAmount: Number(row.total_amount || row.amount || 0),
    paymentMethod: row.payment_method,
    paymentProvider: row.payment_provider || null,
    paymentUrl: row.payment_url || null,
    snapRedirectUrl: row.snap_redirect_url || null,
    vaNumber: row.va_number || null,
    qrImageDataUrl: row.qr_image_data_url || null,
    status: row.status,
    tokensCredited: Boolean(row.tokens_credited),
    paidAt: row.paid_at || null,
    expiredAt: row.expired_at || null,
    createdAt: row.created_at || null
  };
}

/**
 * Atomic & idempotent fulfillment: memastikan kredit interview hanya ditambahkan 1x walau webhook & polling datang bersamaan.
 */
async function fulfillPaidTopUpTransaction({ externalRef = null, invoiceId = null, paidAt = null }) {
  if (!externalRef && !invoiceId) {
    return { found: false };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let rows = [];
    if (externalRef && invoiceId) {
      [rows] = await conn.query(
        'SELECT * FROM payment_transactions WHERE external_ref = ? OR invoice_id = ? LIMIT 1 FOR UPDATE',
        [externalRef, invoiceId]
      );
    } else if (externalRef) {
      [rows] = await conn.query(
        'SELECT * FROM payment_transactions WHERE external_ref = ? LIMIT 1 FOR UPDATE',
        [externalRef]
      );
    } else {
      [rows] = await conn.query(
        'SELECT * FROM payment_transactions WHERE invoice_id = ? LIMIT 1 FOR UPDATE',
        [invoiceId]
      );
    }

    if (rows.length === 0) {
      await conn.rollback();
      return { found: false };
    }

    const tx = rows[0];
    if (tx.tokens_credited) {
      const [uRows] = await conn.query('SELECT interview_tokens, cv_pro_unlocked, interview_cert_unlocked, is_admin FROM users WHERE id = ? LIMIT 1', [tx.user_id]);
      await conn.commit();
      return {
        found: true,
        alreadyCredited: true,
        creditedNow: false,
        transaction: tx,
        interviewTokens: uRows[0]?.interview_tokens ?? 0,
        cvProUnlocked: Boolean(uRows[0]?.cv_pro_unlocked || uRows[0]?.is_admin),
        interviewCertUnlocked: Boolean(uRows[0]?.interview_cert_unlocked || uRows[0]?.is_admin)
      };
    }

    const paidAtMysql = toMysqlDateTime(paidAt);
    const [txUpdate] = await conn.query(
      `UPDATE payment_transactions
       SET status = 'PAID', tokens_credited = TRUE, paid_at = COALESCE(?, NOW()), updated_at = NOW()
       WHERE id = ? AND tokens_credited = FALSE`,
      [paidAtMysql, tx.id]
    );

    if (txUpdate.affectedRows === 1) {
      if (tx.package_id === 'pkg_cv_pro') {
        await conn.query(
          'UPDATE users SET cv_pro_unlocked = TRUE, last_active = NOW() WHERE id = ?',
          [tx.user_id]
        );
      } else if (tx.package_id === 'pkg_interview_cert') {
        await conn.query(
          'UPDATE users SET interview_cert_unlocked = TRUE, last_active = NOW() WHERE id = ?',
          [tx.user_id]
        );
      } else {
        await conn.query(
          'UPDATE users SET interview_tokens = COALESCE(interview_tokens, 0) + ?, last_active = NOW() WHERE id = ?',
          [Number(tx.tokens_amount || 0), tx.user_id]
        );
      }
    }

    const [updatedTxRows] = await conn.query('SELECT * FROM payment_transactions WHERE id = ? LIMIT 1', [tx.id]);
    const [userRows] = await conn.query('SELECT interview_tokens, cv_pro_unlocked, interview_cert_unlocked, is_admin FROM users WHERE id = ? LIMIT 1', [tx.user_id]);

    await conn.commit();
    return {
      found: true,
      alreadyCredited: false,
      creditedNow: txUpdate.affectedRows === 1,
      transaction: updatedTxRows[0] || tx,
      interviewTokens: userRows[0]?.interview_tokens ?? 0,
      cvProUnlocked: Boolean(userRows[0]?.cv_pro_unlocked || userRows[0]?.is_admin),
      interviewCertUnlocked: Boolean(userRows[0]?.interview_cert_unlocked || userRows[0]?.is_admin)
    };
  } catch (err) {
    try { await conn.rollback(); } catch (_) {}
    throw err;
  } finally {
    conn.release();
  }
}

// Ambil saldo token terbaru langsung dari MySQL
app.get('/api/user/interview-tokens/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [rows] = await pool.query('SELECT id, is_admin, interview_tokens FROM users WHERE id = ? LIMIT 1', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    const u = rows[0];
    const balance = u.interview_tokens !== undefined && u.interview_tokens !== null
      ? Number(u.interview_tokens)
      : (u.is_admin ? 99 : 1);
    res.json({ success: true, interviewTokens: balance });
  } catch (err) {
    console.error('[Get Interview Tokens Error]', err);
    res.status(500).json({ success: false, message: 'Gagal membaca saldo kredit interview.' });
  }
});

// Katalog paket top-up resmi dari server
app.get('/api/payment/packages', (req, res) => {
  const syConfig = getSyahajaConfig();
  res.json({
    success: true,
    gatewayConfigured: syConfig.isConfigured,
    allowedMethods: SYAHAJA_ALLOWED_METHODS,
    packages: INTERVIEW_TOPUP_PACKAGES,
    cvProPackage: CV_PRO_PACKAGE,
    interviewCertPackage: INTERVIEW_CERT_PACKAGE
  });
});

// Buat invoice top-up / aktivasi CV Pro via Syahaja Pay (SyPay)
app.post('/api/payment/topup/create', paymentCreateLimiter, async (req, res) => {
  try {
    const { userId, packageId, paymentMethod = 'QRIS' } = req.body || {};
    if (!userId || !packageId) {
      return res.status(400).json({ success: false, message: 'userId dan packageId wajib diisi.' });
    }

    const pkg = ALL_PAYMENT_PACKAGES.find(p => p.id === packageId);
    if (!pkg) {
      return res.status(400).json({ success: false, message: 'Paket pembayaran tidak valid.' });
    }

    const methodUpper = String(paymentMethod || 'QRIS').toUpperCase();
    if (!SYAHAJA_ALLOWED_METHODS.includes(methodUpper)) {
      return res.status(400).json({ success: false, message: 'Metode pembayaran tidak didukung.' });
    }

    const syConfig = getSyahajaConfig();
    if (!syConfig.isConfigured) {
      return res.status(503).json({
        success: false,
        message: 'Gateway pembayaran Syahaja Pay belum dikonfigurasi di server (.env).'
      });
    }

    const [userRows] = await pool.query(
      'SELECT id, name, email, phone, is_admin, cv_pro_unlocked, interview_cert_unlocked FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (userRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan di database.' });
    }
    const user = userRows[0];

    if (pkg.id === 'pkg_cv_pro' && (user.cv_pro_unlocked || user.is_admin)) {
      return res.json({
        success: true,
        alreadyUnlocked: true,
        cvProUnlocked: true,
        message: 'CV Builder Pro sudah aktif permanen di akun Anda.'
      });
    }

    if (pkg.id === 'pkg_interview_cert' && (user.interview_cert_unlocked || user.is_admin)) {
      return res.json({
        success: true,
        alreadyUnlocked: true,
        interviewCertUnlocked: true,
        message: 'Akses unduh Sertifikat AI Interview sudah aktif di akun Anda.'
      });
    }

    const isCvPro = pkg.id === 'pkg_cv_pro';
    const isInterviewCert = pkg.id === 'pkg_interview_cert';
    const refPrefix = isCvPro ? 'SIAPKERJA-CVPRO' : isInterviewCert ? 'SIAPKERJA-CERT' : 'SIAPKERJA-TOPUP';
    const externalRef = `${refPrefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const invoicePayload = {
      external_ref: externalRef,
      title: isCvPro
        ? 'Aktivasi CV Builder Pro HRD-Ready (Akses Permanen)'
        : isInterviewCert
        ? 'Sertifikat Kelulusan AI Interview (SMK Siap Masuk Kerja)'
        : `Top Up ${pkg.tokens} Kredit AI Interview (${pkg.badge})`,
      amount: pkg.amount,
      payment_method: methodUpper,
      payer_name: user.name || 'Peserta SiapKerja',
      payer_email: user.email || undefined,
      payer_phone: user.phone || undefined,
      callback_url: `${syConfig.appPublicUrl}/api/payment/syahaja-webhook`,
      redirect_url: isCvPro
        ? `${syConfig.appPublicUrl}/?tab=cv-builder&cv_pay_ref=${externalRef}`
        : isInterviewCert
        ? `${syConfig.appPublicUrl}/?tab=interview&cert_pay_ref=${externalRef}`
        : `${syConfig.appPublicUrl}/?tab=interview&topup_ref=${externalRef}`
    };

    // Hapus key undefined agar payload & signature identik dengan body JSON yang dikirim
    Object.keys(invoicePayload).forEach(k => invoicePayload[k] === undefined && delete invoicePayload[k]);

    const signature = signSyahajaPayload(invoicePayload, syConfig.secretKey);
    const syRes = await fetch(`${syConfig.gatewayUrl}/api/v1/invoices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Key': syConfig.clientKey,
        'X-Signature': signature
      },
      body: JSON.stringify(invoicePayload)
    });

    const syBody = await syRes.json().catch(() => ({}));
    if (!syRes.ok || !syBody?.data?.invoice_id) {
      const errMsg = syBody?.message || `HTTP ${syRes.status} dari Syahaja Pay`;
      console.error('[SyPay Create Invoice Failed]', errMsg, syBody);
      return res.status(502).json({
        success: false,
        message: `Gagal membuat tagihan pembayaran: ${errMsg}`
      });
    }

    const inv = syBody.data;
    const fee = Number(inv.fee || 0);
    const totalAmount = Number(inv.total_amount || (pkg.amount + fee));

    await pool.query(
      `INSERT INTO payment_transactions (
        external_ref, invoice_id, user_id, package_id, package_name, tokens_amount,
        amount, fee, total_amount, payment_method, payment_provider, payment_url,
        snap_redirect_url, va_number, qr_image_data_url, status, tokens_credited, expired_at, raw_response
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', FALSE, ?, ?)`,
      [
        externalRef,
        inv.invoice_id,
        user.id,
        pkg.id,
        `${pkg.title} (${pkg.badge})`,
        pkg.tokens,
        pkg.amount,
        fee,
        totalAmount,
        inv.payment_method || methodUpper,
        inv.payment_provider || null,
        inv.payment_url || null,
        inv.snap_redirect_url || null,
        inv.va_number || null,
        inv.qr_image_data_url || null,
        toMysqlDateTime(inv.expired_at),
        JSON.stringify(inv)
      ]
    );

    const [createdRows] = await pool.query(
      'SELECT * FROM payment_transactions WHERE external_ref = ? LIMIT 1',
      [externalRef]
    );

    console.log(`[SyPay Invoice Created] ref=${externalRef} inv=${inv.invoice_id} user=${user.id} pkg=${pkg.id} method=${methodUpper}`);
    res.status(201).json({
      success: true,
      transaction: serializePaymentTransaction(createdRows[0])
    });
  } catch (err) {
    console.error('[SyPay Create Error]', err);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan saat memproses permintaan pembayaran.' });
  }
});

// Cek status pembayaran (dengan sinkronisasi aktif ke Syahaja Pay jika masih PENDING)
app.get('/api/payment/status/:externalRef', async (req, res) => {
  try {
    const { externalRef } = req.params;
    const { userId } = req.query;

    const [rows] = await pool.query(
      'SELECT * FROM payment_transactions WHERE external_ref = ? LIMIT 1',
      [externalRef]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaksi pembayaran tidak ditemukan.' });
    }

    let tx = rows[0];
    if (userId && String(tx.user_id) !== String(userId)) {
      return res.status(403).json({ success: false, message: 'Akses ke transaksi ini ditolak.' });
    }

    const syConfig = getSyahajaConfig();
    if (tx.status === 'PENDING' && tx.invoice_id && syConfig.gatewayUrl) {
      try {
        const statusRes = await fetch(`${syConfig.gatewayUrl}/api/v1/invoices/${encodeURIComponent(tx.invoice_id)}/status`);
        const statusBody = await statusRes.json().catch(() => ({}));
        const upstreamStatus = String(statusBody?.data?.status || '').toUpperCase();

        if (upstreamStatus === 'PAID') {
          const fulfilled = await fulfillPaidTopUpTransaction({
            externalRef: tx.external_ref,
            invoiceId: tx.invoice_id,
            paidAt: statusBody?.data?.paid_at
          });
          if (fulfilled.found) {
            tx = fulfilled.transaction;
            return res.json({
              success: true,
              status: tx.status,
              tokensCredited: Boolean(tx.tokens_credited),
              interviewTokens: fulfilled.interviewTokens,
              cvProUnlocked: fulfilled.cvProUnlocked,
              transaction: serializePaymentTransaction(tx)
            });
          }
        } else if (upstreamStatus === 'EXPIRED' || upstreamStatus === 'REFUNDED') {
          await pool.query(
            'UPDATE payment_transactions SET status = ?, updated_at = NOW() WHERE id = ? AND status = ?',
            [upstreamStatus, tx.id, 'PENDING']
          );
          const [refetched] = await pool.query('SELECT * FROM payment_transactions WHERE id = ? LIMIT 1', [tx.id]);
          if (refetched[0]) tx = refetched[0];
        }
      } catch (upstreamErr) {
        console.warn('[SyPay Status Upstream Poll Warning]', upstreamErr.message);
      }
    }

    // Jika sudah PAID di DB namun karena skenario langka tokens_credited belum true, pastikan ter-credit
    if (tx.status === 'PAID' && !tx.tokens_credited) {
      const fulfilled = await fulfillPaidTopUpTransaction({ externalRef: tx.external_ref });
      if (fulfilled.found) tx = fulfilled.transaction;
    }

    const [uRows] = await pool.query('SELECT interview_tokens, cv_pro_unlocked, interview_cert_unlocked, is_admin FROM users WHERE id = ? LIMIT 1', [tx.user_id]);
    res.json({
      success: true,
      status: tx.status,
      tokensCredited: Boolean(tx.tokens_credited),
      interviewTokens: uRows[0]?.interview_tokens ?? undefined,
      cvProUnlocked: Boolean(uRows[0]?.cv_pro_unlocked || uRows[0]?.is_admin),
      interviewCertUnlocked: Boolean(uRows[0]?.interview_cert_unlocked || uRows[0]?.is_admin),
      transaction: serializePaymentTransaction(tx)
    });
  } catch (err) {
    console.error('[SyPay Status Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memeriksa status pembayaran.' });
  }
});

// Riwayat 10 transaksi top-up terakhir user
app.get('/api/payment/history/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [rows] = await pool.query(
      'SELECT * FROM payment_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
      [userId]
    );
    res.json({
      success: true,
      transactions: rows.map(serializePaymentTransaction)
    });
  } catch (err) {
    console.error('[SyPay History Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memuat riwayat transaksi top-up.' });
  }
});

// Webhook resmi dari Syahaja Pay (HMAC SHA-256 Verified)
app.post('/api/payment/syahaja-webhook', async (req, res) => {
  try {
    const syConfig = getSyahajaConfig();
    if (!syConfig.secretKey || syConfig.secretKey.includes('IsiDengan')) {
      console.error('[SyPay Webhook] SYAHAJA_SECRET_KEY belum dikonfigurasi.');
      return res.status(503).json({ received: false, message: 'Gateway secret not configured' });
    }

    const signature = req.headers['x-syahaja-signature'];
    const isValid = verifySyahajaSignature(req.body, signature, syConfig.secretKey);
    if (!isValid) {
      console.warn('[SyPay Webhook] Invalid HMAC signature rejected.');
      return res.status(401).json({ received: false, message: 'Invalid signature' });
    }

    const event = req.body?.event || req.headers['x-syahaja-event'] || '';
    const data = req.body?.data || {};
    const invoiceId = data.invoice_id || null;
    const externalRef = data.external_ref || null;
    const txStatus = String(data.status || '').toUpperCase();

    console.log(`[SyPay Webhook] Event=${event} Status=${txStatus} Ref=${externalRef} Inv=${invoiceId}`);

    if (event === 'payment.success' || txStatus === 'PAID') {
      const fulfilled = await fulfillPaidTopUpTransaction({
        externalRef,
        invoiceId,
        paidAt: data.paid_at
      });
      if (fulfilled.found && fulfilled.creditedNow) {
        console.log(`[SyPay Webhook] Credited +${fulfilled.transaction.tokens_amount} tokens to user ${fulfilled.transaction.user_id} (new balance: ${fulfilled.interviewTokens})`);
      }
    } else if (event === 'payment.refunded' || txStatus === 'REFUNDED' || txStatus === 'PARTIAL_REFUND') {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [rows] = await conn.query(
          'SELECT * FROM payment_transactions WHERE external_ref = ? OR invoice_id = ? LIMIT 1 FOR UPDATE',
          [externalRef, invoiceId]
        );
        if (rows.length > 0) {
          const tx = rows[0];
          const isFullRefund = txStatus === 'REFUNDED' || Number(data.refunded_amount || 0) >= Number(tx.total_amount || tx.amount || 0);
          if (tx.status !== 'REFUNDED') {
            await conn.query(
              "UPDATE payment_transactions SET status = 'REFUNDED', updated_at = NOW() WHERE id = ?",
              [tx.id]
            );
            if (isFullRefund && tx.tokens_credited) {
              if (tx.package_id === 'pkg_cv_pro') {
                await conn.query(
                  'UPDATE users SET cv_pro_unlocked = CASE WHEN is_admin = TRUE THEN TRUE ELSE FALSE END, last_active = NOW() WHERE id = ?',
                  [tx.user_id]
                );
              } else if (tx.package_id === 'pkg_interview_cert') {
                await conn.query(
                  'UPDATE users SET interview_cert_unlocked = CASE WHEN is_admin = TRUE THEN TRUE ELSE FALSE END, last_active = NOW() WHERE id = ?',
                  [tx.user_id]
                );
              } else {
                await conn.query(
                  'UPDATE users SET interview_tokens = GREATEST(0, COALESCE(interview_tokens, 0) - ?), last_active = NOW() WHERE id = ?',
                  [Number(tx.tokens_amount || 0), tx.user_id]
                );
              }
            }
          }
        }
        await conn.commit();
      } catch (refundErr) {
        try { await conn.rollback(); } catch (_) {}
        console.error('[SyPay Webhook Refund Error]', refundErr);
      } finally {
        conn.release();
      }
    }

    return res.json({ received: true });
  } catch (err) {
    console.error('[SyPay Webhook Error]', err);
    return res.status(500).json({ received: false, message: 'Internal server error' });
  }
});

// Admin: Ringkasan Keuangan & Daftar Transaksi Syahaja Pay Real-Time
app.get('/api/admin/payments', requireAdmin, async (req, res) => {
  try {
    const syConfig = getSyahajaConfig();

    const [txRows] = await pool.query(
      `SELECT pt.*,
              u.name AS user_name,
              u.school AS user_school,
              u.major AS user_major,
              u.phone AS user_phone,
              u.email AS user_email,
              u.interview_tokens AS user_current_tokens
       FROM payment_transactions pt
       LEFT JOIN users u ON pt.user_id = u.id
       ORDER BY pt.created_at DESC
       LIMIT 300`
    );

    const [aggRows] = await pool.query(
      `SELECT
        COUNT(*) AS totalTransactions,
        SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) AS paidCount,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pendingCount,
        SUM(CASE WHEN status = 'EXPIRED' THEN 1 ELSE 0 END) AS expiredCount,
        SUM(CASE WHEN status = 'REFUNDED' THEN 1 ELSE 0 END) AS refundedCount,
        COALESCE(SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END), 0) AS totalRevenuePaid,
        COALESCE(SUM(CASE WHEN status = 'PAID' THEN total_amount ELSE 0 END), 0) AS totalGrossPaid,
        COALESCE(SUM(CASE WHEN status = 'PAID' THEN tokens_amount ELSE 0 END), 0) AS totalTokensSold,
        SUM(CASE WHEN status = 'PAID' AND DATE(COALESCE(paid_at, created_at)) = CURDATE() THEN 1 ELSE 0 END) AS todayPaidCount,
        COALESCE(SUM(CASE WHEN status = 'PAID' AND DATE(COALESCE(paid_at, created_at)) = CURDATE() THEN amount ELSE 0 END), 0) AS todayRevenuePaid,
        SUM(CASE WHEN status = 'PAID' AND YEAR(COALESCE(paid_at, created_at)) = YEAR(CURDATE()) AND MONTH(COALESCE(paid_at, created_at)) = MONTH(CURDATE()) THEN 1 ELSE 0 END) AS monthPaidCount,
        COALESCE(SUM(CASE WHEN status = 'PAID' AND YEAR(COALESCE(paid_at, created_at)) = YEAR(CURDATE()) AND MONTH(COALESCE(paid_at, created_at)) = MONTH(CURDATE()) THEN amount ELSE 0 END), 0) AS monthRevenuePaid
       FROM payment_transactions`
    );

    const [methodRows] = await pool.query(
      `SELECT payment_method AS method, COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS revenue
       FROM payment_transactions
       WHERE status = 'PAID'
       GROUP BY payment_method
       ORDER BY cnt DESC, revenue DESC`
    );

    const [pkgRows] = await pool.query(
      `SELECT package_name AS packageName, COUNT(*) AS cnt
       FROM payment_transactions
       WHERE status = 'PAID'
       GROUP BY package_name
       ORDER BY cnt DESC
       LIMIT 1`
    );

    const agg = aggRows[0] || {};
    const paidCount = Number(agg.paidCount || 0);
    const favMethodRow = methodRows[0] || null;
    const favoriteMethod = favMethodRow ? favMethodRow.method : null;
    const favoriteMethodSharePct = favMethodRow && paidCount > 0
      ? Math.round((Number(favMethodRow.cnt) / paidCount) * 100)
      : 0;

    const transactions = txRows.map((row) => ({
      ...serializePaymentTransaction(row),
      userName: row.user_name || 'Pengguna Terhapus',
      userSchool: row.user_school || '-',
      userMajor: row.user_major || '-',
      userPhone: row.user_phone || '-',
      userEmail: row.user_email || '-',
      userCurrentTokens: row.user_current_tokens !== undefined && row.user_current_tokens !== null
        ? Number(row.user_current_tokens)
        : null
    }));

    res.json({
      success: true,
      summary: {
        totalTransactions: Number(agg.totalTransactions || 0),
        paidCount,
        pendingCount: Number(agg.pendingCount || 0),
        expiredCount: Number(agg.expiredCount || 0),
        refundedCount: Number(agg.refundedCount || 0),
        totalRevenuePaid: Number(agg.totalRevenuePaid || 0),
        totalGrossPaid: Number(agg.totalGrossPaid || 0),
        totalTokensSold: Number(agg.totalTokensSold || 0),
        todayPaidCount: Number(agg.todayPaidCount || 0),
        todayRevenuePaid: Number(agg.todayRevenuePaid || 0),
        monthPaidCount: Number(agg.monthPaidCount || 0),
        monthRevenuePaid: Number(agg.monthRevenuePaid || 0),
        favoriteMethod,
        favoriteMethodSharePct,
        topPackage: pkgRows[0]?.packageName || null,
        gatewayConfigured: syConfig.isConfigured,
        gatewayUrl: syConfig.gatewayUrl
      },
      transactions
    });
  } catch (err) {
    console.error('[Admin Payments List Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data transaksi pembayaran.' });
  }
});

// Admin: Sinkronkan Status Tagihan Tertentu ke Syahaja Pay
app.post('/api/admin/payments/:externalRef/sync', requireAdmin, async (req, res) => {
  try {
    const { externalRef } = req.params;
    const [rows] = await pool.query(
      'SELECT * FROM payment_transactions WHERE external_ref = ? LIMIT 1',
      [externalRef]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
    }

    let tx = rows[0];
    const syConfig = getSyahajaConfig();
    let creditedNow = false;
    let interviewTokens;
    let cvProUnlocked;
    let interviewCertUnlocked;

    if (tx.status === 'PENDING' && tx.invoice_id && syConfig.gatewayUrl) {
      const statusRes = await fetch(`${syConfig.gatewayUrl}/api/v1/invoices/${encodeURIComponent(tx.invoice_id)}/status`);
      const statusBody = await statusRes.json().catch(() => ({}));
      const upstreamStatus = String(statusBody?.data?.status || '').toUpperCase();

      if (upstreamStatus === 'PAID') {
        const fulfilled = await fulfillPaidTopUpTransaction({
          externalRef: tx.external_ref,
          invoiceId: tx.invoice_id,
          paidAt: statusBody?.data?.paid_at
        });
        if (fulfilled.found) {
          tx = fulfilled.transaction;
          creditedNow = Boolean(fulfilled.creditedNow);
          interviewTokens = fulfilled.interviewTokens;
          cvProUnlocked = fulfilled.cvProUnlocked;
          interviewCertUnlocked = fulfilled.interviewCertUnlocked;
        }
      } else if (upstreamStatus === 'EXPIRED' || upstreamStatus === 'REFUNDED') {
        await pool.query(
          'UPDATE payment_transactions SET status = ?, updated_at = NOW() WHERE id = ? AND status = ?',
          [upstreamStatus, tx.id, 'PENDING']
        );
        const [refetched] = await pool.query('SELECT * FROM payment_transactions WHERE id = ? LIMIT 1', [tx.id]);
        if (refetched[0]) tx = refetched[0];
      }
    } else if (tx.status === 'PAID' && !tx.tokens_credited) {
      const fulfilled = await fulfillPaidTopUpTransaction({ externalRef: tx.external_ref });
      if (fulfilled.found) {
        tx = fulfilled.transaction;
        creditedNow = Boolean(fulfilled.creditedNow);
        interviewTokens = fulfilled.interviewTokens;
        cvProUnlocked = fulfilled.cvProUnlocked;
        interviewCertUnlocked = fulfilled.interviewCertUnlocked;
      }
    }

    res.json({
      success: true,
      status: tx.status,
      creditedNow,
      interviewTokens,
      cvProUnlocked,
      interviewCertUnlocked,
      transaction: serializePaymentTransaction(tx)
    });
  } catch (err) {
    console.error('[Admin Payment Sync Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyinkronkan status tagihan dengan Syahaja Pay.' });
  }
});

// ============================================================================
// 8D. CV BUILDER PRO (DRAFT PROFIL CV & AI CV WRITER HRD-READY)
// ============================================================================
app.get('/api/cv/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [uRows] = await pool.query(
      'SELECT id, is_admin, cv_pro_unlocked FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (uRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    const u = uRows[0];
    const [cvRows] = await pool.query(
      'SELECT cv_data, updated_at FROM user_cv_profiles WHERE user_id = ? LIMIT 1',
      [userId]
    );

    let cvData = null;
    if (cvRows.length > 0 && cvRows[0].cv_data) {
      try {
        cvData = typeof cvRows[0].cv_data === 'string' ? JSON.parse(cvRows[0].cv_data) : cvRows[0].cv_data;
      } catch (_) {}
    }

    res.json({
      success: true,
      cvProUnlocked: Boolean(u.cv_pro_unlocked || u.is_admin),
      cvData,
      updatedAt: cvRows[0]?.updated_at || null
    });
  } catch (err) {
    console.error('[Get CV Profile Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data CV peserta.' });
  }
});

app.put('/api/cv/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { cvData } = req.body || {};
    if (!cvData || typeof cvData !== 'object') {
      return res.status(400).json({ success: false, message: 'Data CV tidak valid.' });
    }

    const [uRows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
    if (uRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const serialized = JSON.stringify(cvData);
    await pool.query(
      `INSERT INTO user_cv_profiles (user_id, cv_data)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE cv_data = VALUES(cv_data), updated_at = NOW()`,
      [userId, serialized]
    );

    res.json({ success: true, message: 'Draft CV berhasil disimpan.' });
  } catch (err) {
    console.error('[Save CV Profile Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan draft CV.' });
  }
});

// ============================================================================
// 8E. MODUL PELATIHAN INTERVIEW & STATUS SERTIFIKAT (MYSQL BACKED)
// ============================================================================
app.get('/api/interview/training/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [uRows] = await pool.query(
      'SELECT id, is_admin, interview_cert_unlocked, interview_training_progress FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (uRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    const u = uRows[0];
    let completedLessonIds = [];
    if (u.interview_training_progress) {
      try {
        const parsed = typeof u.interview_training_progress === 'string'
          ? JSON.parse(u.interview_training_progress)
          : u.interview_training_progress;
        if (Array.isArray(parsed)) {
          completedLessonIds = parsed.filter(id => typeof id === 'string').slice(0, 50);
        }
      } catch (_) {}
    }

    res.json({
      success: true,
      completedLessonIds,
      interviewCertUnlocked: Boolean(u.interview_cert_unlocked || u.is_admin)
    });
  } catch (err) {
    console.error('[Get Interview Training Progress Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memuat progres modul pelatihan interview.' });
  }
});

app.post('/api/interview/training/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { completedLessonIds } = req.body || {};
    if (!Array.isArray(completedLessonIds)) {
      return res.status(400).json({ success: false, message: 'completedLessonIds harus berupa array.' });
    }

    const sanitized = Array.from(
      new Set(
        completedLessonIds
          .filter(id => typeof id === 'string' && id.trim().length > 0)
          .map(id => id.trim().slice(0, 64))
      )
    ).slice(0, 50);

    const [updateRes] = await pool.query(
      'UPDATE users SET interview_training_progress = ?, last_active = NOW() WHERE id = ?',
      [JSON.stringify(sanitized), userId]
    );
    if (updateRes.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, completedLessonIds: sanitized });
  } catch (err) {
    console.error('[Save Interview Training Progress Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan progres modul pelatihan interview.' });
  }
});

// Daftarkan sertifikat AI Interview yang terbit agar QR verifikasi valid di MySQL
app.post('/api/interview/certificate/issue', async (req, res) => {
  try {
    const {
      userId,
      certNumber,
      targetRole = 'operator',
      score,
      gradeLabel,
      rubric = null,
      recruiterPersona = 'Panel HRD AI',
      completedAt
    } = req.body || {};

    if (!userId || !certNumber) {
      return res.status(400).json({ success: false, message: 'userId dan certNumber wajib diisi.' });
    }

    const cleanCertNo = String(certNumber).trim().toUpperCase().slice(0, 64);
    const numScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));

    const [uRows] = await pool.query(
      'SELECT id, name, school, major, target_role, is_admin, interview_cert_unlocked FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (uRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    const u = uRows[0];

    if (numScore < 75 && !u.is_admin) {
      return res.status(400).json({ success: false, message: 'Skor minimal 75 diperlukan untuk menerbitkan sertifikat.' });
    }

    const computedGrade =
      gradeLabel ||
      (numScore >= 90 ? 'LULUS SANGAT UNGGUL (GRADE A+)' : numScore >= 80 ? 'LULUS SANGAT BAIK (GRADE A)' : 'LULUS KOMPETEN (GRADE B+)');
    const issuedAtMysql = completedAt ? toMysqlDateTime(completedAt) : null;
    const rubricStr = rubric && typeof rubric === 'object' ? JSON.stringify(rubric) : null;

    await pool.query(
      `INSERT INTO interview_certificates
        (cert_number, user_id, recipient_name, school, major, target_role, score, grade_label, rubric_json, recruiter_persona, issued_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()))
       ON DUPLICATE KEY UPDATE
        recipient_name = VALUES(recipient_name),
        school = VALUES(school),
        major = VALUES(major),
        target_role = VALUES(target_role),
        score = GREATEST(score, VALUES(score)),
        grade_label = VALUES(grade_label),
        rubric_json = COALESCE(VALUES(rubric_json), rubric_json),
        recruiter_persona = VALUES(recruiter_persona),
        updated_at = NOW()`,
      [
        cleanCertNo,
        u.id,
        u.name || 'Peserta SMK',
        u.school || '',
        u.major || '',
        String(targetRole || u.target_role || 'operator').slice(0, 64),
        numScore,
        String(computedGrade).slice(0, 80),
        rubricStr,
        String(recruiterPersona || 'Panel HRD AI').slice(0, 120),
        issuedAtMysql
      ]
    );

    res.json({ success: true, certNumber: cleanCertNo });
  } catch (err) {
    console.error('[Issue Interview Cert Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mendaftarkan nomor sertifikat ke server.' });
  }
});

// Endpoint PUBLIK (tanpa login) untuk memvalidasi keaslian QR Code sertifikat AI Interview
app.get('/api/interview/certificate/verify/:certNumber', async (req, res) => {
  try {
    const cleanCertNo = String(req.params.certNumber || '').trim().toUpperCase().slice(0, 64);
    if (!cleanCertNo) {
      return res.json({ success: true, valid: false, message: 'Nomor sertifikat kosong.' });
    }

    const [rows] = await pool.query(
      `SELECT c.*, u.interview_cert_unlocked, u.is_admin
       FROM interview_certificates c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE UPPER(c.cert_number) = ?
       LIMIT 1`,
      [cleanCertNo]
    );

    if (rows.length > 0) {
      const r = rows[0];
      let rubric = null;
      if (r.rubric_json) {
        try { rubric = JSON.parse(r.rubric_json); } catch (_) {}
      }
      return res.json({
        success: true,
        valid: true,
        certificate: {
          certNumber: r.cert_number,
          recipientName: r.recipient_name,
          school: r.school || '',
          major: r.major || '',
          targetRole: r.target_role || 'operator',
          score: Number(r.score || 0),
          gradeLabel: r.grade_label,
          rubric,
          recruiterPersona: r.recruiter_persona || 'Panel HRD AI',
          issuedAt: r.issued_at,
          isPaidOfficial: Boolean(r.interview_cert_unlocked || r.is_admin)
        }
      });
    }

    // Fallback cerdas untuk sertifikat yang sudah dicetak sebelum tabel registry dibuat (mis. SMK-INT-2026-MIN001-88)
    const match = cleanCertNo.match(/^SMK-INT-(\d{4})-([A-Z0-9]+)-(\d{1,3})$/);
    if (match) {
      const [, , idSuffix, rawScoreStr] = match;
      const parsedScore = Math.max(0, Math.min(100, parseInt(rawScoreStr, 10) || 0));
      const [allUsers] = await pool.query(
        'SELECT id, name, school, major, target_role, is_admin, interview_cert_unlocked FROM users'
      );
      const matchedUser = allUsers.find((u) => {
        const normalized = String(u.id || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-6);
        return normalized === idSuffix;
      });

      if (matchedUser) {
        const [scoreRows] = await pool.query(
          "SELECT score_summary, score_details, created_at FROM test_scores WHERE user_id = ? AND test_type = 'interview' ORDER BY id DESC LIMIT 10",
          [matchedUser.id]
        );
        let bestRecorded = 0;
        let bestRubric = null;
        let bestPersona = 'Panel HRD AI';
        let bestDate = null;

        for (const sr of scoreRows) {
          let details = sr.score_details;
          if (typeof details === 'string') {
            try { details = JSON.parse(details); } catch (_) { details = {}; }
          }
          const sc = Number(details?.score ?? details?.evaluation?.totalAcceptanceProbability ?? details?.probability ?? 0);
          if (sc >= bestRecorded) {
            bestRecorded = sc;
            bestRubric = details?.evaluation || null;
            bestPersona = details?.recruiterPersona || 'Panel HRD AI';
            bestDate = sr.created_at;
          }
        }

        const isEligible = Boolean(matchedUser.is_admin || (bestRecorded >= 75 && parsedScore >= 75 && parsedScore <= bestRecorded));
        if (isEligible && parsedScore >= 75) {
          const finalScore = matchedUser.is_admin ? parsedScore : bestRecorded;
          const gradeLabel =
            finalScore >= 90
              ? 'LULUS SANGAT UNGGUL (GRADE A+)'
              : finalScore >= 80
              ? 'LULUS SANGAT BAIK (GRADE A)'
              : 'LULUS KOMPETEN (GRADE B+)';

          await pool.query(
            `INSERT IGNORE INTO interview_certificates
              (cert_number, user_id, recipient_name, school, major, target_role, score, grade_label, rubric_json, recruiter_persona, issued_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()))`,
            [
              cleanCertNo,
              matchedUser.id,
              matchedUser.name || 'Peserta SMK',
              matchedUser.school || '',
              matchedUser.major || '',
              matchedUser.target_role || 'operator',
              finalScore,
              gradeLabel,
              bestRubric ? JSON.stringify(bestRubric) : null,
              bestPersona,
              bestDate ? toMysqlDateTime(bestDate) : null
            ]
          );

          return res.json({
            success: true,
            valid: true,
            certificate: {
              certNumber: cleanCertNo,
              recipientName: matchedUser.name || 'Peserta SMK',
              school: matchedUser.school || '',
              major: matchedUser.major || '',
              targetRole: matchedUser.target_role || 'operator',
              score: finalScore,
              gradeLabel,
              rubric: bestRubric,
              recruiterPersona: bestPersona,
              issuedAt: bestDate || new Date().toISOString(),
              isPaidOfficial: Boolean(matchedUser.interview_cert_unlocked || matchedUser.is_admin)
            }
          });
        }
      }
    }

    return res.json({
      success: true,
      valid: false,
      message: 'Nomor sertifikat tidak ditemukan atau belum terdaftar resmi pada database SMK - Siap Masuk Kerja.'
    });
  } catch (err) {
    console.error('[Verify Interview Cert Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memverifikasi nomor sertifikat.' });
  }
});

app.post('/api/cv/ai-enhance', cvAiLimiter, async (req, res) => {
  try {
    const { userId, mode = 'summary', cvData = {}, targetExperienceIndex = 0 } = req.body || {};
    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId wajib diisi.' });
    }

    const [uRows] = await pool.query(
      'SELECT id, name, school, major, target_role, is_admin, cv_pro_unlocked FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (uRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const user = uRows[0];
    if (!user.cv_pro_unlocked && !user.is_admin) {
      return res.status(402).json({
        success: false,
        requiresCvPro: true,
        message: 'Fitur AI CV Writer HRD hanya tersedia untuk akun CV Builder Pro.'
      });
    }

    const targetPos = cvData.targetPosition || user.target_role || 'Operator Produksi / Staf Industri';
    const major = cvData.educations?.[0]?.major || user.major || 'Teknik';
    const school = cvData.educations?.[0]?.schoolName || user.school || 'SMK';
    const expList = Array.isArray(cvData.experiences) ? cvData.experiences : [];
    const targetExp = expList[targetExperienceIndex] || expList[0] || {};
    const hardSkillsText = Array.isArray(cvData.hardSkills) ? cvData.hardSkills.join(', ') : '';

    let systemPrompt = 'Anda adalah Senior HRD Recruiter & Career Coach untuk lulusan SMK/SMA yang melamar ke perusahaan manufaktur besar (Astra, Toyota, Honda, Epson, Denso, Mayora) dan BUMN. Gunakan Bahasa Indonesia yang formal, lugas, jujur, persuasif, dan bebas kata klise kosong. Balas HANYA dengan JSON valid tanpa markdown.';
    let userPrompt = '';

    if (mode === 'summary') {
      userPrompt = `Buatkan ringkasan profil CV (Tentang Saya) sebanyak 3-4 kalimat yang kuat dan disukai HRD untuk kandidat berikut:
- Nama: ${cvData.fullName || user.name}
- Posisi Dilamar: ${targetPos}
- Pendidikan: ${school} Jurusan ${major}
- Pengalaman/PKL: ${expList.map(e => `${e.role || ''} di ${e.company || ''}`).filter(Boolean).join('; ') || 'Lulusan baru siap dilatih dengan kedisiplinan tinggi'}
- Keahlian: ${hardSkillsText || major}
Fokus pada kesiapan kerja shift/SOP/K3/5R, ketelitian, dan nilai tambah lulusan SMK.
Format JSON: { "summary": "..." }`;
    } else if (mode === 'experience') {
      const existingBullets = Array.isArray(targetExp.bullets) ? targetExp.bullets.join('; ') : '';
      userPrompt = `Ubah catatan pengalaman PKL/kerja berikut menjadi 3-4 poin pencapaian/tanggung jawab CV profesional berbahasa Indonesia dengan kata kerja aktif (Mengoperasikan, Memeriksa, Memelihara, Menerapkan SOP/5R/K3, Mendukung target):
- Peran/Posisi: ${targetExp.role || 'Peserta PKL / Operator'}
- Perusahaan/Bengkel: ${targetExp.company || 'Industri / Mitra PKL'}
- Catatan awal kandidat: ${existingBullets || 'Membantu proses kerja harian, pengecekan barang, dan menjaga kebersihan area kerja'}
- Posisi dilamar: ${targetPos}
Format JSON: { "bullets": ["poin 1", "poin 2", "poin 3"] }`;
    } else if (mode === 'skills') {
      userPrompt = `Rekomendasikan skill paling dicari sistem ATS & HRD pabrik/industri Indonesia untuk posisi "${targetPos}" dengan latar jurusan "${major}":
Berikan 6 hardSkills teknis/operasional yang relevan & realistis untuk lulusan SMK dan 5 softSkills kerja industri (seperti 5R/5S, K3, kerja tim shift, ketelitian).
Format JSON: { "hardSkills": ["..."], "softSkills": ["..."] }`;
    } else {
      userPrompt = `Lakukan audit cepat seperti HRD Recruiter terhadap draft CV berikut:
- Posisi Target: ${targetPos}
- Summary: ${cvData.summary || '(kosong)'}
- Pengalaman: ${JSON.stringify(expList)}
- Pendidikan: ${JSON.stringify(cvData.educations || [])}
- Hard Skills: ${hardSkillsText}
- Sertifikat: ${JSON.stringify(cvData.certifications || [])}
Berikan kesan pertama HRD yang jujur (2 kalimat), 2-3 kekuatan utama, dan 3 saran perbaikan paling konkret agar lebih mudah lolos screening HRD.
Format JSON: { "hrImpression": "...", "strengths": ["..."], "improvements": ["..."] }`;
    }

    const aiConfig = getAiConfig();
    let parsedResult = null;

    if (aiConfig.provider !== 'none' && aiConfig.apiKey) {
      try {
        const aiRes = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${aiConfig.apiKey}`
          },
          body: JSON.stringify({
            model: aiConfig.model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.65,
            max_tokens: 480
          }),
          signal: AbortSignal.timeout(15000)
        });
        if (aiRes.ok) {
          const aiJson = await aiRes.json();
          const rawContent = aiJson?.choices?.[0]?.message?.content || '';
          parsedResult = safeParseAiJson(rawContent);
        }
      } catch (aiErr) {
        console.warn('[CV AI Enhance Upstream Warning]', aiErr.message);
      }
    }

    // Rule-based fallback jika AI API gagal/offline
    if (!parsedResult) {
      if (mode === 'summary') {
        parsedResult = {
          summary: `Lulusan ${school} jurusan ${major} yang disiplin, cekatan, dan terbiasa bekerja sesuai standar operasional (SOP), prinsip 5R, serta keselamatan kerja (K3). Memiliki dasar teknis yang kuat dan pengalaman praktik lapangan yang siap mendukung target produksi sebagai ${targetPos}. Siap bekerja dalam sistem shift, teliti terhadap mutu, dan cepat beradaptasi dengan ritme kerja industri.`
        };
      } else if (mode === 'experience') {
        parsedResult = {
          bullets: [
            `Menerapkan standar keselamatan kerja (K3) dan budaya 5R di area ${targetExp.company || 'kerja'} selama masa penugasan.`,
            `Mendukung kelancaran operasional harian sebagai ${targetExp.role || 'peserta PKL'} dengan menjaga ketepatan waktu dan kualitas hasil kerja.`,
            'Melakukan pemeriksaan rutin kondisi peralatan kerja serta melaporkan kendala teknis kepada pembimbing lapangan sesuai prosedur.'
          ]
        };
      } else if (mode === 'skills') {
        parsedResult = {
          hardSkills: ['Membaca Alat Ukur (Jangka Sorong/Mikrometer)', 'Standar K3 & 5R', 'Pengecekan Kualitas (QC)', 'Pemeliharaan Mesin Dasar', 'Microsoft Excel', `Kompetensi Dasar ${major}`],
          softSkills: ['Disiplin & Tepat Waktu', 'Ketelitian Tinggi', 'Kerja Tim Lintas Shift', 'Siap Bekerja di Bawah Target', 'Komunikasi Kerja Jelas']
        };
      } else {
        parsedResult = {
          hrImpression: 'Struktur CV sudah mengarah ke standar industri, namun poin pengalaman dan angka hasil kerja masih bisa dipertajam agar menonjol dibanding pelamar lain.',
          strengths: [
            'Latar pendidikan SMK relevan dengan kebutuhan posisi operasional dan teknis.',
            'Format tersusun rapi sehingga mudah dipindai HRD dalam waktu singkat.'
          ],
          improvements: [
            'Tambahkan detail alat, mesin, atau tugas spesifik yang pernah ditangani saat PKL.',
            'Cantumkan sertifikat pelatihan, LKS, atau kompetensi kejuruan bila ada.',
            'Aktifkan lencana skor tes SiapKerja sebagai bukti objektif ketelitian dan kecepatan kerja.'
          ]
        };
      }
    }

    res.json({
      success: true,
      mode,
      provider: parsedResult ? (aiConfig.provider !== 'none' ? aiConfig.provider : 'fallback') : 'fallback',
      result: parsedResult
    });
  } catch (err) {
    console.error('[CV AI Enhance Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memproses AI CV Writer.' });
  }
});

// ----------------------------------------------------------------------------
// 9. CHANGE PASSWORD (FROM PROFILE TAB)
// ----------------------------------------------------------------------------
app.post('/api/user/change-password', async (req, res) => {
  try {
    const { userId, currentPassword, newPassword } = req.body;

    if (!userId || !currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Data kata sandi tidak lengkap.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    }

    let [rows] = await pool.query('SELECT id, password, is_admin FROM users WHERE id = ? LIMIT 1', [userId]);
    
    // If not found by ID and userId is admin
    if (rows.length === 0 && (userId === 'SMK-ADMIN-001' || userId === 'admin')) {
      [rows] = await pool.query('SELECT id, password, is_admin FROM users WHERE is_admin = TRUE OR phone = "admin" LIMIT 1');
    }

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const targetUser = rows[0];
    const pwMatch = await comparePassword(currentPassword, targetUser.password);
    if (!pwMatch) {
      return res.status(400).json({ success: false, message: 'Kata sandi saat ini tidak sesuai.' });
    }

    const hashedNewPassword = await hashPassword(newPassword);
    await pool.query('UPDATE users SET password = ?, last_active = NOW() WHERE id = ?', [hashedNewPassword, targetUser.id]);

    res.json({
      success: true,
      message: 'Kata sandi berhasil diubah! Gunakan kata sandi baru untuk login selanjutnya.'
    });

  } catch (err) {
    console.error('[Change Password Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mengubah kata sandi. Coba lagi.' });
  }
});

// ----------------------------------------------------------------------------
// 10. SAVE TEST SCORE RESULTS & RECORD USER TESTS
// ----------------------------------------------------------------------------
app.post('/api/scores', async (req, res) => {
  try {
    const { userId, testType, scoreSummary, scoreDetails } = req.body;

    if (!userId || !testType) {
      return res.status(400).json({ success: false, message: 'userId dan testType wajib dikirim.' });
    }

    // Prevent duplicate insertion if this user recorded this testType within 30 seconds
    const [recent] = await pool.query(
      'SELECT id FROM test_scores WHERE user_id = ? AND test_type = ? AND created_at >= NOW() - INTERVAL 30 SECOND LIMIT 1',
      [userId, testType]
    );
    if (recent.length > 0) {
      return res.json({ success: true, message: 'Skor sudah dicatat (duplikat dicegah).' });
    }

    await pool.query(
      `INSERT INTO test_scores (user_id, test_type, score_summary, score_details, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [userId, testType, scoreSummary || 'Hasil Tes', JSON.stringify(scoreDetails || {})]
    );

    await pool.query('UPDATE users SET last_active = NOW() WHERE id = ?', [userId]);

    res.json({ success: true, message: 'Nilai tes berhasil disimpan ke MySQL.' });
  } catch (err) {
    console.error('[Save Score Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan skor: ' + err.message });
  }
});

// Centralized real-time test recorder from client app
app.post('/api/user/record-test', async (req, res) => {
  try {
    const { userId, record, stats } = req.body;

    if (!userId || !record || !record.testType) {
      return res.status(400).json({ success: false, message: 'userId dan record.testType wajib disertakan.' });
    }

    // 1. Guard against runaway sync loops: Ignore records that were already loaded from database (id starts with 'score-')
    if (record.id && typeof record.id === 'string' && record.id.startsWith('score-')) {
      return res.json({ success: true, message: 'Record already synced from database (skipped).' });
    }

    const testType = record.testType;
    const scoreSummary = record.testName || `Tes ${testType}`;
    const scoreDetails = {
      score: record.score !== undefined ? record.score : 0,
      totalQuestions: record.totalQuestions,
      correctAnswers: record.correctAnswers,
      ...(record.details || {})
    };

    // 2. Prevent duplicate insertions if submitted within 15 seconds with identical type & summary
    const [recent] = await pool.query(
      `SELECT id FROM test_scores 
       WHERE user_id = ? AND test_type = ? AND score_summary = ? 
         AND created_at >= NOW() - INTERVAL 15 SECOND 
       LIMIT 1`,
      [userId, testType, scoreSummary]
    );

    if (recent.length > 0) {
      return res.json({ success: true, message: 'Hasil tes sudah tersimpan (duplikat dicegah).' });
    }

    // Insert to test_scores
    await pool.query(
      `INSERT INTO test_scores (user_id, test_type, score_summary, score_details, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [userId, testType, scoreSummary, JSON.stringify(scoreDetails)]
    );

    // Calculate accurate dynamic status from actual test scores
    let updatedStatus = 'Perlu Latihan';
    try {
      const [roleRows] = await pool.query('SELECT target_role FROM users WHERE id = ? LIMIT 1', [userId]);
      const [userScoreRows] = await pool.query(
        'SELECT test_type, score_details FROM test_scores WHERE user_id = ? ORDER BY id DESC',
        [userId]
      );
      const userScores = extractUserScores(userScoreRows);
      const compStats = calculateCompositeScoreAndStatus(userScores, roleRows[0]?.target_role || 'operator');
      updatedStatus = compStats.overallStatus;
    } catch (calcErr) {
      if (stats?.overallStatus) updatedStatus = stats.overallStatus;
    }

    await pool.query(
      'UPDATE users SET overall_status = ?, last_active = NOW() WHERE id = ?',
      [updatedStatus, userId]
    );

    // Refresh completed test count on user (safe optional update)
    try {
      const [countRows] = await pool.query('SELECT COUNT(*) as total FROM test_scores WHERE user_id = ?', [userId]);
      const totalCompleted = countRows[0]?.total || 1;
      await pool.query('UPDATE users SET completed_tests_count = ? WHERE id = ?', [totalCompleted, userId]);
    } catch (countErr) {
      console.warn('[Record Test] Warning updating completed_tests_count:', countErr.message);
    }

    // Dynamic daily practice streak tracking on user
    try {
      const todayIso = new Date().toISOString().split('T')[0];
      await pool.query(
        `UPDATE users SET 
          streak_days = CASE 
            WHEN last_practice_date = ? THEN streak_days 
            WHEN last_practice_date = DATE_SUB(?, INTERVAL 1 DAY) THEN COALESCE(streak_days, 0) + 1 
            ELSE 1 
          END,
          last_practice_date = ?
         WHERE id = ?`,
        [todayIso, todayIso, todayIso, userId]
      );
    } catch (streakErr) {
      console.warn('[Record Test] Warning updating streak:', streakErr.message);
    }

    res.json({ success: true, message: 'Hasil tes berhasil dicatat ke database MySQL.' });
  } catch (err) {
    console.error('[Record Test Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mencatat hasil tes: ' + err.message });
  }
});


app.post('/api/upload/video', requireAdmin, async (req, res) => {
  try {
    const { fileData, fileName } = req.body;
    if (!fileData) {
      return res.status(400).json({ success: false, message: 'Tidak ada data file video yang dikirim.' });
    }

    const ext = fileName ? path.extname(fileName).toLowerCase() : '.mp4';
    if (!ALLOWED_VIDEO_EXTS.has(ext)) {
      return res.status(400).json({ success: false, message: `Format file tidak didukung. Gunakan: ${[...ALLOWED_VIDEO_EXTS].join(', ')}` });
    }

    const base64Data = fileData.replace(/^data:video\/\w+;base64,/, '').replace(/^data:application\/octet-stream;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length > MAX_VIDEO_SIZE_BYTES) {
      return res.status(413).json({ success: false, message: `Ukuran video melebihi batas maksimum ${Math.round(MAX_VIDEO_SIZE_BYTES / 1024 / 1024)}MB.` });
    }

    const uniqueName = `vid-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext || '.mp4'}`;
    const filePath = path.join(uploadsVideoDir, uniqueName);

    fs.writeFileSync(filePath, buffer);
    const videoUrl = `/uploads/videos/${uniqueName}`;

    res.json({
      success: true,
      message: 'Video berhasil diupload ke server!',
      videoUrl,
      fileName: uniqueName
    });
  } catch (err) {
    console.error('[Upload Video Error]', err);
    res.status(500).json({ success: false, message: 'Gagal mengunggah video. Coba lagi.' });
  }
});

app.get('/api/videos', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM education_videos ORDER BY is_featured DESC, created_at DESC');
    const formatted = rows.map(r => {
      const cleanYt = extractYoutubeId(r.youtube_id || '');
      return {
        id: r.id,
        title: r.title,
        description: r.description || '',
        category: r.category,
        duration: r.duration,
        sourceType: r.video_source || (cleanYt ? 'youtube' : 'upload'),
        youtubeId: cleanYt,
        videoUrl: r.video_url || '',
        orientation: r.orientation || 'landscape',
        thumbnailUrl: r.thumbnail_url || (cleanYt ? `https://img.youtube.com/vi/${cleanYt}/hqdefault.jpg` : 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80'),
        speaker: r.speaker,
        speakerRole: r.speaker_role || '',
        viewsCount: r.views_count || '1.2 rb',
        badge: r.badge || '',
        isFeatured: Boolean(r.is_featured),
        keyTakeaways: typeof r.key_takeaways === 'string' ? JSON.parse(r.key_takeaways || '[]') : (r.key_takeaways || [])
      };
    });
    res.json({ success: true, data: formatted });
  } catch (err) {
    console.error('[Get Videos Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memuat video: ' + err.message });
  }
});

app.post('/api/videos', requireAdmin, async (req, res) => {
  try {
    const { 
      id, 
      title, 
      description, 
      category, 
      duration, 
      sourceType, 
      youtubeId, 
      videoUrl, 
      orientation, 
      thumbnailUrl, 
      speaker, 
      speakerRole, 
      viewsCount, 
      badge, 
      isFeatured, 
      keyTakeaways 
    } = req.body;
    
    if (!title || !speaker) {
      return res.status(400).json({ success: false, message: 'Judul dan Pemateri wajib diisi.' });
    }

    const cleanYt = extractYoutubeId(youtubeId || '');
    const src = sourceType || (videoUrl ? 'upload' : 'youtube');
    if (src === 'youtube' && !cleanYt) {
      return res.status(400).json({ success: false, message: 'Link YouTube atau Video ID wajib diisi dan harus valid.' });
    }
    if (src === 'upload' && !videoUrl) {
      return res.status(400).json({ success: false, message: 'File video belum dipilih atau diunggah.' });
    }

    const videoId = id || `vid-${Date.now()}`;
    const orient = orientation === 'portrait' ? 'portrait' : 'landscape';
    const thumb = thumbnailUrl || (cleanYt ? `https://img.youtube.com/vi/${cleanYt}/hqdefault.jpg` : 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80');

    await pool.query(
      `INSERT INTO education_videos 
        (id, title, description, category, duration, video_source, video_url, orientation, youtube_id, thumbnail_url, speaker, speaker_role, views_count, badge, is_featured, key_takeaways, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        description = VALUES(description),
        category = VALUES(category),
        duration = VALUES(duration),
        video_source = VALUES(video_source),
        video_url = VALUES(video_url),
        orientation = VALUES(orientation),
        youtube_id = VALUES(youtube_id),
        thumbnail_url = VALUES(thumbnail_url),
        speaker = VALUES(speaker),
        speaker_role = VALUES(speaker_role),
        views_count = VALUES(views_count),
        badge = VALUES(badge),
        is_featured = VALUES(is_featured),
        key_takeaways = VALUES(key_takeaways),
        updated_at = NOW()`,
      [
        videoId,
        title,
        description || '',
        category || 'kraepelin',
        duration || '10:00',
        src,
        videoUrl || null,
        orient,
        cleanYt || null,
        thumb,
        speaker,
        speakerRole || '',
        viewsCount || 'Baru',
        badge || '',
        isFeatured ? 1 : 0,
        JSON.stringify(keyTakeaways || [])
      ]
    );

    res.json({ success: true, message: 'Video edukasi berhasil disimpan ke database.', videoId });
  } catch (err) {
    console.error('[Save Video Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan video.' });
  }
});

app.delete('/api/videos/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM education_videos WHERE id = ?', [id]);
    res.json({ success: true, message: 'Video berhasil dihapus dari database.' });
  } catch (err) {
    console.error('[Delete Video Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus video.' });
  }
});

// ----------------------------------------------------------------------------
// AI CONFIGURATION & RESOLVER HELPER (OPENAI DIRECT / SUMOPOD GATEWAY)
// ----------------------------------------------------------------------------
function getAiConfig() {
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const sumopodKey = (process.env.SUMOPOD_API_KEY || '').trim();

  // If OPENAI_API_KEY is provided OR if SUMOPOD_API_KEY starts with 'sk-proj-' / 'sk-svcacct-' (OpenAI format)
  const isDirectOpenAi = Boolean(
    openAiKey || 
    (sumopodKey && (sumopodKey.startsWith('sk-proj-') || sumopodKey.startsWith('sk-svcacct-') || sumopodKey.length > 100))
  );
  const primaryKey = openAiKey || sumopodKey;

  if (isDirectOpenAi && primaryKey) {
    return {
      provider: 'openai',
      displayName: 'OpenAI Official (platform.openai.com)',
      apiKey: primaryKey,
      baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      model: process.env.OPENAI_MODEL || process.env.SUMOPOD_MODEL || 'gpt-4o-mini',
      hasOfficialTts: true
    };
  }

  if (sumopodKey) {
    let baseUrl = (process.env.SUMOPOD_BASE_URL || 'https://ai.sumopod.com/v1').replace(/\/+$/, '');
    if (baseUrl.includes('api.sumopod.com')) baseUrl = 'https://ai.sumopod.com/v1';
    return {
      provider: 'sumopod',
      displayName: 'Sumopod.com AI Gateway',
      apiKey: sumopodKey,
      baseUrl,
      model: process.env.SUMOPOD_MODEL || 'gpt-4o-mini',
      hasOfficialTts: false
    };
  }

  return {
    provider: 'none',
    displayName: 'Internal Engine',
    apiKey: '',
    baseUrl: '',
    model: 'gpt-4o-mini',
    hasOfficialTts: false
  };
}

// ----------------------------------------------------------------------------
// AI INTERVIEW DYNAMIC CONVERSATION & EVALUATION (OPENAI / SUMOPOD / GEMINI)
// ----------------------------------------------------------------------------

function safeParseAiJson(rawText) {
  if (!rawText) return null;
  const cleaned = String(rawText).replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch (__) {}
    }
    return null;
  }
}

app.post('/api/interview/generate-followup', interviewChatLimiter, async (req, res) => {
  try {
    const { 
      targetRole = 'operator', 
      interviewerPersona = 'Bapak Hendra (Senior HRD Otomotif)', 
      userAnswer = '', 
      questionIndex = 1,
      baseQuestionText = '',
      conversationHistory = [], // Array of { role: 'user' | 'assistant', content: string }
      candidateProfile = {},
      maxTurns = 10,
      interviewMode = 'full',
      interviewerStyle = 'professional',
      topicIndex = 0,
      totalTopics = 10,
      probingCountOnTopic = 0,
      isIceBreakingTurn = false,
      topicTheme = '',
      encourageFollowUp = false
    } = req.body || {};

    const cleanAnswer = String(userAnswer || '').trim().slice(0, 2000);
    const wordCount = cleanAnswer.split(/\s+/).filter(Boolean).length;
    const candidateName = String(candidateProfile?.name || '').trim();
    const firstName = candidateName ? candidateName.split(/\s+/)[0] : '';
    const candidateSchool = String(candidateProfile?.school || '').trim();
    const candidateMajor = String(candidateProfile?.major || '').trim();
    const targetCompany = String(candidateProfile?.targetCompany || '').trim();

    const aiConfig = getAiConfig();
    const geminiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    const profileContext = [
      candidateName ? `Nama Kandidat: ${candidateName}` : null,
      candidateSchool ? `Asal Sekolah: ${candidateSchool}` : null,
      candidateMajor ? `Jurusan: ${candidateMajor}` : null,
      targetCompany ? `Target Perusahaan: ${targetCompany}` : null
    ].filter(Boolean).join(' | ') || 'Lulusan SMK';

    const modeLabel = interviewMode === 'hrd'
      ? 'Wawancara HRD Umum (Screening Karakter, Fisik/MCU, Komitmen Kontrak & Mental)'
      : interviewMode === 'user'
        ? 'Wawancara User Teknis (Kompetensi Alat/Mesin, K3, 5S, Mutu & Troubleshooting)'
        : 'Wawancara Panel Lengkap (HRD + User Teknis Pabrik)';

    const styleInstruction = interviewerStyle === 'strict'
      ? 'GAYA PEWAWANCARA TEGAS (STRESS INTERVIEW HALUS): Bicara singkat, lugas, serius, langsung ke inti, dan jangan mudah terkesan atau memuji. Uji ketenangan mental pelamar dengan pertanyaan susulan yang kritis namun tetap sopan profesional tanpa merendahkan.'
      : 'GAYA PEWAWANCARA PROFESIONAL LAPANGAN: Hangat namun objektif dan teliti layaknya HRD pabrik senior di Indonesia. Tidak asal memuji jawaban klise; selalu pastikan jawaban punya bukti nyata.';

    const phaseInstruction = isIceBreakingTurn
      ? `FASE PEMBUKAAN / ICE-BREAKING: Kandidat baru saja merespons cek suara dan sapaan awal Anda. Berikan tanggapan singkat yang ramah (5-10 kata), lalu masuk secara alami ke pertanyaan pembuka tentang tema: "${topicTheme || 'Perkenalan diri, sekolah, jurusan, dan pengalaman PKL'}" (panduan: "${baseQuestionText}"). Anda WAJIB mengisi "isProbing": false dan "shouldWrapUp": false.`
      : `FASE WAWANCARA INTI — MODE TEKTOKAN ORGANIK (FUNNELING):
- Tema panduan berikutnya (${topicIndex}/${totalTopics}): "${topicTheme || baseQuestionText || 'Kesiapan dan kompetensi kerja'}".
- Contoh pertanyaan tema ini (pakai sebagai inspirasi arah tema, rangkai dengan gaya bicara Anda sendiri agar nyambung): "${baseQuestionText || 'Kesiapan dan kompetensi kerja'}".
- Jumlah tektokan/pendalaman (probing) yang sudah dilakukan pada topik sebelumnya: ${probingCountOnTopic} (batas maksimal probing pada 1 topik adalah 2 kali).
- PRINSIP UTAMA PERCAKAPAN HRD NYATA (BUKAN KUESIONER):
  1) WAJIB TEKTOKAN JIKA CERITA KANDIDAT MENARIK / SINGKAT / KLISE:
     - Jika probingCountOnTopic === 0 AND (${encourageFollowUp ? 'topik ini membutuhkan tektokan mendalam ATAU ' : ''}jawaban pelamar masih singkat < 12 kata ATAU hanya normatif/klise tanpa contoh nyata) serta topicIndex < ${totalTopics}:
       JANGAN langsung melompat ke tema baru! Set "isProbing": true dan ajukan 1 pertanyaan lanjutan yang LANGSUNG menyambung detail spesifik ucapan pelamar barusan:
       * Bila pelamar bercerita hal spesifik (misal PKL di bengkel bubut, pakai mikrometer, bantu wiring panel, pernah dimarahi leader, dll.): gali lebih dalam detail pengalaman itu dengan rasa ingin tahu alami HRD (misal menanyakan ukuran toleransi, cara cek, tindakan saat ada kendala, atau hasil akhirnya).
       * Bila pelamar menjawab singkat atau klise ("saya disiplin, siap kerja keras, siap shift"): uji dengan pertanyaan behavioral STAR ("Coba ceritakan satu kejadian nyata waktu PKL...").
  2) Jika probingCountOnTopic === 1 dan topicIndex < ${totalTopics}: Anda boleh melanjutkan 1 tektokan terakhir ("isProbing": true) bila cerita kandidat masih belum tuntas, ATAU jika sudah cukup tergali, tanggapi inti ceritanya lalu transisikan secara halus ke tema berikutnya ("isProbing": false).
  3) Jika probingCountOnTopic >= 2: WAJIB berhenti tektokan ("isProbing": false) dan pindah secara alami ke tema panduan berikutnya ("${topicTheme || baseQuestionText}").
  4) Jika kandidat bertanya balik (misal saat sesi tanya jawab) atau minta penjelasan/pengulangan: jawab realistis dan informatif sebagai HRD pabrik, lalu arahkan kelanjutan sesi.
  5) Jika topicIndex >= ${totalTopics} dan tanya balik kandidat sudah dijawab (atau kandidat bilang tidak ada pertanyaan): tutup wawancara secara realistis ala HRD pabrik (seluruh jawaban dicatat untuk direview tim, informasi tahap selanjutnya seperti wawancara lanjutan / MCU akan dikabari lewat WhatsApp atau email dalam 3 sampai 7 hari kerja, TANPA janji diterima) dan set "shouldWrapUp": true.`;

    const systemPrompt = `Anda adalah ${interviewerPersona}, pewawancara nyata di industri manufaktur Indonesia yang sedang berdialog langsung via telepon dengan seorang pelamar lulusan SMK.
Posisi yang dilamar: ${String(targetRole).toUpperCase()}.
Mode Sesi: ${modeLabel}.
Profil Kandidat: ${profileContext}.
Giliran percakapan ke-${questionIndex}.

${styleInstruction}

${phaseInstruction}

ATURAN LISAN & ANTI-ROBOTIK:
1. Gunakan Bahasa Indonesia lisan yang 100% natural seperti dialog HRD sungguhan di Indonesia (gunakan "Anda"; sesekali panggil nama depan "${firstName || 'Anda'}" secara wajar).
2. DILARANG KERAS mengulang kalimat pembuka template seperti "Baik, saya catat...", "Oke baik...", "Terima kasih atas penjelasannya...", "Oh begitu ya", atau "Menarik sekali". Langsung timpal detail konkret ucapan terakhir kandidat sebelum bertanya!
3. DILARANG memakai simbol markdown (*, **, #, bullet, angka daftar), tanda kurung panggung, atau emoji karena teks langsung dibacakan suara AI (TTS).
4. DILARANG mengulang pertanyaan yang sudah ditanyakan pada riwayat percakapan.
5. Panjang "fullSpoken": maksimal 2-3 kalimat padat dan enak didengar (sekitar 20-55 kata).

Kembalikan HANYA objek JSON valid tanpa markdown:
{
  "acknowledgement": "Reaksi lisan 1 kalimat yang langsung menimpali detail ucapan terakhir kandidat",
  "nextQuestion": "Pertanyaan tektokan / pertanyaan tema berikutnya / penutup tanpa simbol markdown",
  "fullSpoken": "Gabungan alami acknowledgement + nextQuestion siap dibacakan suara",
  "isProbing": false,
  "shouldWrapUp": false
}`;

    // Build clean history without duplicating the latest userAnswer
    const historySlice = Array.isArray(conversationHistory) ? conversationHistory.slice(-16) : [];
    const cleanedHistory = [];
    for (const msg of historySlice) {
      if (msg && msg.role && msg.content) {
        cleanedHistory.push({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: String(msg.content).trim().slice(0, 1500)
        });
      }
    }
    const lastTurn = cleanedHistory[cleanedHistory.length - 1];
    const hasLatestAnswerInHistory = lastTurn && lastTurn.role === 'user' && lastTurn.content === cleanAnswer;
    const messages = [{ role: 'system', content: systemPrompt }, ...cleanedHistory];
    if (!hasLatestAnswerInHistory) {
      messages.push({
        role: 'user',
        content: cleanAnswer || 'Selamat pagi, saya siap mengikuti wawancara.'
      });
    }

    // 1. Prioritize OpenAI / Sumopod
    if (aiConfig.apiKey) {
      try {
        const aiRes = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${aiConfig.apiKey}`
          },
          body: JSON.stringify({
            model: aiConfig.model,
            messages,
            temperature: 0.8,
            max_tokens: 320
          }),
          signal: AbortSignal.timeout(15000)
        });

        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const rawContent = aiData?.choices?.[0]?.message?.content || '';
          const parsed = safeParseAiJson(rawContent);
          if (parsed && (parsed.fullSpoken || parsed.nextQuestion)) {
            const ack = sanitizeTextForTTS(parsed.acknowledgement || 'Baik, terima kasih atas penjelasannya.');
            const nextQ = sanitizeTextForTTS(parsed.nextQuestion || baseQuestionText || 'Bisa ceritakan lebih lanjut kesiapan kerja Anda?');
            const fullSpoken = sanitizeTextForTTS(parsed.fullSpoken || `${ack} ${nextQ}`);
            return res.json({
              success: true,
              isAiGenerated: true,
              provider: aiConfig.provider,
              model: aiConfig.model,
              acknowledgement: ack,
              nextQuestion: nextQ,
              fullSpoken,
              isProbing: Boolean(parsed.isProbing),
              shouldWrapUp: Boolean(parsed.shouldWrapUp)
            });
          }
        } else {
          const errText = await aiRes.text();
          console.warn(`[${aiConfig.provider} API Error]`, aiRes.status, errText.slice(0, 200));
        }
      } catch (err) {
        console.warn(`[${aiConfig.provider} Call Exception]`, err.message);
      }
    }

    // 2. Direct Gemini Fallback (with full conversation context)
    if (geminiKey) {
      try {
        const transcriptLines = cleanedHistory
          .map(m => `${m.role === 'assistant' ? interviewerPersona : (firstName || 'Kandidat')}: ${m.content}`)
          .join('\n');
        const fullPrompt = `${systemPrompt}\n\nRIWAYAT PERCAKAPAN SEJAUH INI:\n${transcriptLines}${hasLatestAnswerInHistory ? '' : `\n${firstName || 'Kandidat'}: ${cleanAnswer}`}`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: fullPrompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.72, maxOutputTokens: 400 }
            }),
            signal: AbortSignal.timeout(15000)
          }
        );

        if (geminiRes.ok) {
          const gData = await geminiRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
          const parsed = safeParseAiJson(rawText);
          if (parsed && (parsed.fullSpoken || parsed.nextQuestion)) {
            const ack = sanitizeTextForTTS(parsed.acknowledgement || 'Baik, terima kasih atas jawaban Anda.');
            const nextQ = sanitizeTextForTTS(parsed.nextQuestion || baseQuestionText || 'Mari kita lanjutkan ke topik berikutnya.');
            const fullSpoken = sanitizeTextForTTS(parsed.fullSpoken || `${ack} ${nextQ}`);
            return res.json({
              success: true,
              isAiGenerated: true,
              provider: 'gemini',
              model: geminiModel,
              acknowledgement: ack,
              nextQuestion: nextQ,
              fullSpoken,
              isProbing: Boolean(parsed.isProbing),
              shouldWrapUp: Boolean(parsed.shouldWrapUp)
            });
          }
        } else {
          console.warn('[Gemini FollowUp Error]', geminiRes.status);
        }
      } catch (geminiErr) {
        console.warn('[Gemini Fallback Error]', geminiErr.message);
      }
    }

    // 3. Fallback Heuristik yang Kontekstual
    if (isIceBreakingTurn) {
      const iceAck = interviewerStyle === 'strict'
        ? 'Baik, suara Anda jelas. Kita langsung mulai.'
        : 'Baik, terima kasih. Suara Anda terdengar jelas di sini.';
      const firstQ = baseQuestionText || 'Silakan perkenalkan diri Anda secara singkat, ceritakan asal sekolah, jurusan, serta pengalaman PKL Anda.';
      return res.json({
        success: true,
        isAiGenerated: false,
        provider: 'heuristic',
        acknowledgement: iceAck,
        nextQuestion: firstQ,
        fullSpoken: `${iceAck} ${firstQ}`,
        isProbing: false,
        shouldWrapUp: false
      });
    }

    if (wordCount > 0 && wordCount < 10 && probingCountOnTopic < 1 && topicIndex < totalTopics - 1) {
      const probingAck = interviewerStyle === 'strict'
        ? 'Jawaban Anda masih terlalu singkat.'
        : 'Baik, saya tangkap poin awalnya.';
      const probingQ = 'Boleh diceritakan lebih spesifik contoh nyata saat PKL atau praktik di sekolah supaya saya mendapat gambaran lengkapnya?';
      return res.json({
        success: true,
        isAiGenerated: false,
        provider: 'heuristic',
        acknowledgement: probingAck,
        nextQuestion: probingQ,
        fullSpoken: `${probingAck} ${probingQ}`,
        isProbing: true,
        shouldWrapUp: false
      });
    }

    const fallbackAck = [
      'Baik, saya catat penjelasan Anda barusan.',
      'Oke, poin pengalaman yang Anda ceritakan saya tangkap.',
      'Paham, komitmen seperti itu memang perlu dibuktikan di lapangan.',
      'Baik, kita lanjut ke poin berikutnya.'
    ][(questionIndex - 1) % 4];
    const nextTopicQ = baseQuestionText || 'Bagaimana cara Anda menjaga ketelitian dan keselamatan kerja saat menghadapi target produksi yang padat?';

    res.json({
      success: true,
      isAiGenerated: false,
      provider: 'heuristic',
      acknowledgement: fallbackAck,
      nextQuestion: nextTopicQ,
      fullSpoken: `${fallbackAck} ${nextTopicQ}`,
      isProbing: false,
      shouldWrapUp: topicIndex >= totalTopics
    });

  } catch (err) {
    console.error('[Generate FollowUp Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memproses respons pewawancara AI.' });
  }
});

// ----------------------------------------------------------------------------
// AI INTERVIEW COMPREHENSIVE SCORECARD EVALUATION ENDPOINT
// ----------------------------------------------------------------------------
// Helper deteksi filler words Bahasa Indonesia pada transkrip kandidat
function detectInterviewFillerWords(candidateTurns) {
  const combined = (candidateTurns || []).map(t => t.text || '').join(' ').toLowerCase();
  const matches = combined.match(/\b(ee+|eh+|em+|hmm+|anu|apa ya|gitu lah|gitu sih|kayak|kayaknya)\b/g) || [];
  return {
    fillerWordsCount: matches.length,
    fillerWordsDetected: Array.from(new Set(matches)).slice(0, 6)
  };
}

app.post('/api/interview/evaluate-session', interviewChatLimiter, async (req, res) => {
  try {
    const {
      candidateName = 'Kandidat',
      targetRole = 'operator',
      interviewerPersona = 'Bapak Hendra',
      transcript = [], // Array of { speaker: string, text: string, role?: string }
      interviewMode = 'full',
      interviewerStyle = 'professional'
    } = req.body || {};

    const aiConfig = getAiConfig();
    const geminiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const limitedTranscript = Array.isArray(transcript) ? transcript.slice(-40) : [];

    // 1. Rigorous Candidate Response Verification
    const candidateTurns = limitedTranscript.filter(t => 
      t && (
        t.role === 'user' ||
        (t.speaker && (
          t.speaker === candidateName || 
          t.speaker.toLowerCase().includes('anda') || 
          t.speaker.toLowerCase().includes('kandidat')
        ))
      )
    );

    const candidateWordCount = candidateTurns
      .map(t => t.text || '')
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    const { fillerWordsCount, fillerWordsDetected } = detectInterviewFillerWords(candidateTurns);

    // CASE 1: Candidate did not speak at all or disconnected immediately (< 4 words)
    if (candidateTurns.length === 0 || candidateWordCount < 4) {
      return res.json({
        success: true,
        isAiEvaluated: true,
        evaluation: {
          totalAcceptanceProbability: 0,
          relevanceScore: 0,
          articulationScore: 0,
          etiquetteScore: 10,
          jobFitScore: 0,
          summary: 'Sesi wawancara diakhiri tanpa adanya jawaban atau respons suara dari kandidat. HRD tidak dapat memberikan nilai kelulusan karena Anda belum menjawab pertanyaan yang diajukan.',
          strengths: ['Panggilan telepon berhasil tersambung ke ruang interview'],
          weaknesses: [
            'Kandidat tidak memberikan jawaban sama sekali atas pertanyaan HRD',
            'Panggilan ditutup sebelum proses wawancara berlangsung'
          ],
          actionableFeedback: 'Nyalakan mikrofon Anda dan berbicaralah dengan lantang saat HRD selesai memberikan pertanyaan. Jangan menutup panggilan sebelum Anda menjawab agar kemampuan Anda dapat dinilai secara objektif.',
          recommendationStatus: 'Belum Memenuhi Kualifikasi',
          fillerWordsCount: 0,
          fillerWordsDetected: [],
          answerHighlights: []
        }
      });
    }

    // CASE 2: Very minimal response / Abrupt disconnection early on (1 turn, < 15 words)
    if (candidateTurns.length === 1 && candidateWordCount < 15) {
      return res.json({
        success: true,
        isAiEvaluated: true,
        evaluation: {
          totalAcceptanceProbability: 15,
          relevanceScore: 15,
          articulationScore: 20,
          etiquetteScore: 35,
          jobFitScore: 10,
          summary: 'Sesi wawancara diakhiri terlalu cepat. Kandidat hanya memberikan 1 jawaban yang sangat singkat lalu mengakhiri panggilan, sehingga tidak memenuhi standar minimum kelulusan asesmen HRD.',
          strengths: ['Merespons pembuka di awal sesi wawancara'],
          weaknesses: [
            'Jawaban terputus dan sangat minim informasi',
            'Sesi dihentikan sebelum pertanyaan kompetensi teknis & motivasi kerja digali'
          ],
          actionableFeedback: 'Ikuti sesi wawancara hingga selesai (minimal 6-10 pertanyaan). Jelaskan pengalaman, keterampilan teknis, dan kesiapan shift kerja Anda secara terstruktur menggunakan metode STAR.',
          recommendationStatus: 'Belum Memenuhi Kualifikasi',
          fillerWordsCount,
          fillerWordsDetected,
          answerHighlights: [
            {
              topic: 'Pembukaan / Perkenalan Diri',
              candidateQuote: String(candidateTurns[0]?.text || '').slice(0, 180),
              critique: 'Jawaban terlalu singkat sehingga HRD belum dapat menilai latar belakang, PKL, maupun kesiapan kerja Anda.',
              betterAnswer: 'Selamat pagi Pak, nama saya Ahmad lulusan SMK Teknik Mesin. Selama PKL 6 bulan di bagian perakitan, saya terbiasa mengikuti target harian dan aturan K3.',
              rating: 'needs_improvement'
            }
          ]
        }
      });
    }

    // Helper normalisasi skor evaluasi 4 pilar + rekomendasi HRD + bedah jawaban
    const finalizeEvaluation = (parsed) => {
      const rel = Math.max(0, Math.min(100, Number(parsed.relevanceScore) || 50));
      const art = Math.max(0, Math.min(100, Number(parsed.articulationScore) || 50));
      const eti = Math.max(0, Math.min(100, Number(parsed.etiquetteScore) || 50));
      const fit = Math.max(0, Math.min(100, Number(parsed.jobFitScore) || 50));
      const weighted = Math.round((rel * 0.35) + (art * 0.20) + (eti * 0.20) + (fit * 0.25));

      let finalTotal = Number(parsed.totalAcceptanceProbability);
      if (isNaN(finalTotal) || finalTotal < weighted - 8 || finalTotal > weighted + 8) {
        finalTotal = weighted;
      }

      if (candidateTurns.length <= 1) {
        finalTotal = Math.min(35, finalTotal);
      } else if (candidateTurns.length === 2) {
        finalTotal = Math.min(48, finalTotal);
      }

      const derivedRec =
        finalTotal >= 75
          ? 'Direkomendasikan ke Tahap MCU / User'
          : finalTotal >= 55
            ? 'Dipertimbangkan (Cadangan)'
            : 'Belum Memenuhi Kualifikasi';

      const validRecs = [
        'Direkomendasikan ke Tahap MCU / User',
        'Dipertimbangkan (Cadangan)',
        'Belum Memenuhi Kualifikasi'
      ];
      const recStatus = validRecs.includes(parsed.recommendationStatus) ? parsed.recommendationStatus : derivedRec;

      const highlights = Array.isArray(parsed.answerHighlights)
        ? parsed.answerHighlights
            .filter(h => h && h.candidateQuote && h.critique)
            .slice(0, 3)
            .map(h => ({
              topic: String(h.topic || 'Topik Wawancara').slice(0, 80),
              candidateQuote: String(h.candidateQuote || '').slice(0, 220),
              critique: String(h.critique || '').slice(0, 260),
              betterAnswer: String(h.betterAnswer || '').slice(0, 320),
              rating: h.rating === 'strong' ? 'strong' : 'needs_improvement'
            }))
        : [];

      return {
        totalAcceptanceProbability: finalTotal,
        relevanceScore: rel,
        articulationScore: art,
        etiquetteScore: eti,
        jobFitScore: fit,
        summary: parsed.summary || 'Sesi wawancara selesai.',
        strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0 ? parsed.strengths : ['Aktif merespons pertanyaan HRD'],
        weaknesses: Array.isArray(parsed.weaknesses) && parsed.weaknesses.length > 0 ? parsed.weaknesses : ['Perlu memperkaya contoh konkret pengalaman PKL/praktik'],
        actionableFeedback: parsed.actionableFeedback || 'Latihlah artikulasi dan jelaskan pengalaman dengan metode STAR (Situasi, Tugas, Aksi, Hasil).',
        recommendationStatus: recStatus,
        fillerWordsCount,
        fillerWordsDetected,
        answerHighlights: highlights
      };
    };

    // Format full dialogue transcript
    const transcriptFormatted = limitedTranscript
      .map(t => `${t.speaker}: ${String(t.text || '').slice(0, 1000)}`)
      .join('\n');

    const evalPrompt = `Anda adalah Tim Asesor Rekrutmen & Asesmen HRD Industri Manufaktur untuk posisi "${String(targetRole).toUpperCase()}" (Mode: ${interviewMode}, Gaya: ${interviewerStyle}).
Berikut adalah transkrip rekaman percakapan suara wawancara antara pewawancara (${interviewerPersona}) dengan kandidat (${candidateName}):

--- TRANSKRIP LENGKAP ---
${transcriptFormatted}
--- AKHIR TRANSKRIP ---

PANDUAN PENILAIAN ASESMEN HRD:
1. Hitung jumlah pertanyaan substansial yang benar-benar dijawab oleh kandidat (${candidateName}).
2. Bobot 4 Pilar Penilaian:
   - Relevance (Metode STAR, bukti konkret PKL/sekolah & ketepatan jawaban): bobot 35%
   - Articulation (Kelancaran, kejelasan penyampaian & minim filler words; terdeteksi ${fillerWordsCount}x filler words): bobot 20%
   - Etiquette (Kesopanan, kerendahan hati mengakui kekurangan/kesalahan & sikap profesional): bobot 20%
   - Job Fit (Kesiapan fisik/MCU, 3 shift, kontrak PKWT, izin ortu & budaya 5S/K3): bobot 25%
   PENTING: Nilai totalAcceptanceProbability HARUS matematis selaras dengan (Relevance*0.35 + Articulation*0.20 + Etiquette*0.20 + JobFit*0.25).
3. Pedoman Jumlah Giliran Pertanyaan yang Selesai:
   - Jika kandidat menyelesaikan 6+ giliran dengan jawaban berbobot & contoh nyata: skor 75% - 95%.
   - Jika jawaban hanya klise/normatif tanpa bukti konkret meski selesai banyak giliran: skor 55% - 74%.
   - Jika kandidat menyelesaikan 3 - 5 pertanyaan: skor 48% - 70%.
   - Jika kandidat hanya menjawab 1 - 2 pertanyaan: skor 25% - 45%.
4. Pilih 2-3 ucapan penting kandidat dari transkrip untuk "answerHighlights" (sertakan kutipan asli kandidat dari transkrip, kritik jujur HRD, dan contoh perbaikan jawaban yang lebih meyakinkan bagi HRD pabrik).
5. DILARANG MENGARANG kutipan jawaban yang tidak pernah diucapkan kandidat di transkrip.

Kembalikan HANYA format JSON valid tanpa markdown:
{
  "totalAcceptanceProbability": <integer 0 - 100>,
  "relevanceScore": <integer 0 - 100>,
  "articulationScore": <integer 0 - 100>,
  "etiquetteScore": <integer 0 - 100>,
  "jobFitScore": <integer 0 - 100>,
  "recommendationStatus": "<Pilih persis salah satu: 'Direkomendasikan ke Tahap MCU / User' | 'Dipertimbangkan (Cadangan)' | 'Belum Memenuhi Kualifikasi'>",
  "summary": "<Analisis performa kandidat secara objektif dan jujur 2-3 kalimat>",
  "strengths": ["<Kelebihan riil jawaban kandidat>", "<Kelebihan riil lainnya>"],
  "weaknesses": ["<Kekurangan atau kelemahan riil kandidat>", "<Kekurangan riil lainnya>"],
  "actionableFeedback": "<Saran konkret langkah demi langkah agar kandidat dapat lolos wawancara nyata di pabrik>",
  "answerHighlights": [
    {
      "topic": "<Topik pertanyaan, misal: Kesiapan Shift Malam / Kelemahan Diri>",
      "candidateQuote": "<Kutipan singkat asli ucapan kandidat dari transkrip>",
      "critique": "<Kritik/evaluasi jujur HRD dalam 1 kalimat>",
      "betterAnswer": "<Contoh jawaban ideal yang lebih kuat dan realistis untuk lulusan SMK>",
      "rating": "<'strong' atau 'needs_improvement'>"
    }
  ]
}`;

    // 1. OpenAI / Sumopod Evaluator
    if (aiConfig.apiKey && transcriptFormatted.length > 20) {
      try {
        const evalRes = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${aiConfig.apiKey}`
          },
          body: JSON.stringify({
            model: aiConfig.model,
            messages: [{ role: 'system', content: evalPrompt }],
            temperature: 0.3,
            max_tokens: 1100
          }),
          signal: AbortSignal.timeout(20000)
        });

        if (evalRes.ok) {
          const evalData = await evalRes.json();
          const parsed = safeParseAiJson(evalData?.choices?.[0]?.message?.content || '');
          if (parsed) {
            return res.json({
              success: true,
              isAiEvaluated: true,
              evaluation: finalizeEvaluation(parsed)
            });
          }
        }
      } catch (err) {
        console.warn('[Evaluate Session OpenAI/Sumopod Exception]', err.message);
      }
    }

    // 2. Gemini Evaluator Fallback
    if (geminiKey && transcriptFormatted.length > 20) {
      try {
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: evalPrompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 1100 }
            }),
            signal: AbortSignal.timeout(20000)
          }
        );

        if (gRes.ok) {
          const gData = await gRes.json();
          const parsed = safeParseAiJson(gData?.candidates?.[0]?.content?.parts?.[0]?.text || '');
          if (parsed) {
            return res.json({
              success: true,
              isAiEvaluated: true,
              evaluation: finalizeEvaluation(parsed)
            });
          }
        }
      } catch (gErr) {
        console.warn('[Evaluate Session Gemini Exception]', gErr.message);
      }
    }

    // Heuristic Fallback based on genuine candidate metrics
    const baseScore = Math.min(92, Math.max(20, Math.round(15 + (candidateTurns.length * 8) + (candidateWordCount * 0.15))));
    const fallbackStatus = baseScore >= 75
      ? 'Direkomendasikan ke Tahap MCU / User'
      : baseScore >= 55
        ? 'Dipertimbangkan (Cadangan)'
        : 'Belum Memenuhi Kualifikasi';

    res.json({
      success: true,
      isAiEvaluated: false,
      evaluation: {
        totalAcceptanceProbability: baseScore,
        relevanceScore: Math.min(95, baseScore),
        articulationScore: Math.min(95, Math.max(20, baseScore - 5)),
        etiquetteScore: Math.min(98, baseScore + 5),
        jobFitScore: Math.min(95, baseScore),
        summary: `Kandidat telah menyelesaikan ${candidateTurns.length} giliran percakapan dengan ${candidateWordCount} kata terartikulasi.`,
        strengths: ['Menunjukkan komitmen dan kesiapan merespons pertanyaan'],
        weaknesses: ['Perlu mempertajam contoh konkret pengalaman kerja/PKL dengan metode STAR'],
        actionableFeedback: 'Latihlah artikulasi secara teratur dan berikan jawaban yang lebih terstruktur mengenai kesiapan kerja Anda di lini industri.',
        recommendationStatus: fallbackStatus,
        fillerWordsCount,
        fillerWordsDetected,
        answerHighlights: []
      }
    });
  } catch (err) {
    console.error('[Evaluate Error]', err);
    res.status(500).json({ success: false, message: 'Gagal menyusun laporan evaluasi wawancara.' });
  }
});

// ----------------------------------------------------------------------------
// AI INTERVIEW TTS PROXY — Suara Persona HRD Bahasa Indonesia Natural
// ----------------------------------------------------------------------------
async function synthesizeInterviewSpeech(text, voice, speed) {
  const aiConfig = getAiConfig();
  const isMale = voice === 'onyx' || voice === 'echo' || voice === 'fable' || voice === 'ardi';
  const ttsMode = String(process.env.TTS_PROVIDER || '').toLowerCase();
  const allowLegacyEdgeWs = process.env.ENABLE_EDGE_WS_TTS === 'true';
  const errors = [];

  const tryOpenAi = async () => {
    if (!aiConfig.hasOfficialTts) return null;
    try {
      const result = await generateOpenAITTS(text, voice, speed, aiConfig);
      return {
        buffer: result.buffer,
        contentType: result.contentType,
        provider: `openai-${result.model}`,
        voice: result.voice
      };
    } catch (e) {
      errors.push(`OpenAI: ${e.message}`);
      console.warn('[OpenAI TTS Fallback]', e.message);
      return null;
    }
  };

  // Tier 1: OpenAI gpt-4o-mini-tts (dengan instruksi persona Indonesia) -> tts-1 jika API key aktif dan mode bukan 'free'
  if (aiConfig.hasOfficialTts && ttsMode !== 'free') {
    const oai = await tryOpenAi();
    if (oai) return { result: oai, errors };
  }

  // Tier 2: Legacy Edge WebSocket v1 hanya dipanggil jika diaktifkan eksplisit (mencegah spam 403)
  if (allowLegacyEdgeWs) {
    try {
      const profile = EDGE_TTS_VOICE_PROFILES[voice] || (isMale ? EDGE_TTS_VOICE_PROFILES.onyx : EDGE_TTS_VOICE_PROFILES.nova);
      const audioBuffer = await generateEdgeTTS(text, voice);
      if (audioBuffer && audioBuffer.length > 0) {
        return {
          result: {
            buffer: audioBuffer,
            contentType: 'audio/mpeg',
            provider: isMale ? 'microsoft-edge-male' : 'microsoft-edge-female',
            voice: profile.voice
          },
          errors
        };
      }
    } catch (e) {
      errors.push(`Edge: ${e.message}`);
      console.warn('[Edge TTS Fallback]', e.message);
    }
  }

  // Tier 3: Gender-matched Indonesian free voice fallback (TikTok / Google)
  if (isMale) {
    try {
      const audioBuffer = await generateTikTokTTS(text, voice);
      if (audioBuffer && audioBuffer.length > 0) {
        return { result: { buffer: audioBuffer, contentType: 'audio/mpeg', provider: 'tiktok-male', voice: 'id_001' }, errors };
      }
    } catch (e) { errors.push(`TikTok: ${e.message}`); }

    try {
      const audioBuffer = await generateGoogleTTS(text);
      if (audioBuffer && audioBuffer.length > 0) {
        return { result: { buffer: audioBuffer, contentType: 'audio/mpeg', provider: 'google-id', voice: 'id' }, errors };
      }
    } catch (e) { errors.push(`Google: ${e.message}`); }
  } else {
    try {
      const audioBuffer = await generateGoogleTTS(text);
      if (audioBuffer && audioBuffer.length > 0) {
        return { result: { buffer: audioBuffer, contentType: 'audio/mpeg', provider: 'google-female', voice: 'id-female' }, errors };
      }
    } catch (e) { errors.push(`Google: ${e.message}`); }

    try {
      const audioBuffer = await generateTikTokTTS(text, voice);
      if (audioBuffer && audioBuffer.length > 0) {
        return { result: { buffer: audioBuffer, contentType: 'audio/mpeg', provider: 'tiktok-female', voice: 'id_002' }, errors };
      }
    } catch (e) { errors.push(`TikTok: ${e.message}`); }
  }

  return { result: null, errors };
}

app.post('/api/interview/speak', interviewTtsLimiter, async (req, res) => {
  try {
    const { text = '', voice = 'onyx', speed = 0.95 } = req.body || {};
    const cleanText = sanitizeTextForTTS(text).slice(0, 1000);
    if (!cleanText) {
      return res.status(400).json({ success: false, message: 'Teks suara wajib diisi.' });
    }

    const { result } = await synthesizeInterviewSpeech(cleanText, voice, speed);
    if (result) {
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('X-TTS-Provider', result.provider);
      res.setHeader('X-TTS-Voice', result.voice);
      return res.end(result.buffer);
    }

    // Client Web Speech API Fallback
    res.status(503).json({ success: false, message: 'TTS service unavailable. Use Web Speech API fallback.' });
  } catch (err) {
    console.error('[TTS Proxy Error]', err);
    res.status(500).json({ success: false, message: 'Gagal memproses audio suara wawancara.' });
  }
});

// GET for admin diagnostic testing: /api/interview/speak-test?voice=onyx&text=Halo+Pak+Hendra
app.get('/api/interview/speak-test', requireAdmin, async (req, res) => {
  try {
    const voice = String(req.query.voice || 'onyx');
    const text = sanitizeTextForTTS(String(req.query.text || 'Selamat pagi, saya Bapak Hendra dari divisi HRD. Senang bertemu dengan Anda hari ini.')).slice(0, 1000);
    const aiConfig = getAiConfig();

    const { result, errors } = await synthesizeInterviewSpeech(text, voice, 0.95);
    if (result) {
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('X-TTS-Provider', result.provider);
      res.setHeader('X-TTS-Voice', result.voice);
      return res.end(result.buffer);
    }

    res.status(503).json({
      error: 'TTS unavailable',
      aiConfig: {
        provider: aiConfig.provider,
        hasOfficialTts: aiConfig.hasOfficialTts
      },
      details: errors
    });
  } catch (err) {
    console.error('[TTS Test Error]', err);
    res.status(500).json({ error: 'TTS test failed' });
  }
});

// ----------------------------------------------------------------------------
// AI INTERVIEW API CONNECTION DIAGNOSTIC / TEST ENDPOINT (ADMIN ONLY)
// ----------------------------------------------------------------------------
app.get('/api/interview/test-connection', requireAdmin, async (req, res) => {
  const startTime = Date.now();
  const aiConfig = getAiConfig();
  const geminiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

  if (aiConfig.apiKey) {
    try {
      // 1. Test Chat Completion
      const aiRes = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${aiConfig.apiKey}`
        },
        body: JSON.stringify({
          model: aiConfig.model,
          messages: [
            { role: 'system', content: 'Kamu adalah asisten HRD AI. Jawab singkat maksimal 1 kalimat.' },
            { role: 'user', content: 'Tes koneksi API. Balas dengan konfirmasi singkat.' }
          ],
          max_tokens: 60
        })
      });

      const latencyMs = Date.now() - startTime;

      if (aiRes.ok) {
        const aiData = await aiRes.json();
        const reply = aiData?.choices?.[0]?.message?.content || '';

        let ttsStatus = 'TikTok / Google Indonesian TTS Fallback';
        if (aiConfig.hasOfficialTts && String(process.env.TTS_PROVIDER || '').toLowerCase() !== 'free') {
          ttsStatus = 'OpenAI gpt-4o-mini-tts (Bahasa Indonesia Natural) / tts-1';
        }

        return res.json({
          status: 'SUCCESS',
          connected: true,
          provider: aiConfig.displayName,
          model: aiConfig.model,
          baseUrl: aiConfig.baseUrl,
          latency: `${latencyMs}ms`,
          chatCompletion: 'OK (Aktif)',
          ttsEngine: ttsStatus,
          aiResponse: reply.trim(),
          message: aiConfig.hasOfficialTts 
            ? 'Koneksi ke OpenAI API Key RESMI berhasil 100%! Fitur chat & suara Indonesia natural aktif.'
            : 'Koneksi ke AI Gateway berhasil dan aktif 100%!'
        });
      } else {
        const errBody = await aiRes.text();
        return res.status(aiRes.status).json({
          status: 'ERROR',
          connected: false,
          provider: aiConfig.displayName,
          model: aiConfig.model,
          baseUrl: aiConfig.baseUrl,
          statusCode: aiRes.status,
          errorDetails: errBody.slice(0, 300),
          message: 'Gagal terhubung ke AI API. Periksa kembali validitas API Key atau nama model di file .env.'
        });
      }
    } catch (err) {
      return res.status(500).json({
        status: 'EXCEPTION',
        connected: false,
        provider: aiConfig.displayName,
        latency: `${Date.now() - startTime}ms`,
        message: 'Koneksi jaringan ke server AI mengalami kendala.'
      });
    }
  }

  if (geminiKey) {
    return res.json({
      status: 'CONFIGURED',
      connected: true,
      provider: 'Google Gemini (Direct)',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      message: 'API Key AI belum terdeteksi, namun GEMINI_API_KEY aktif sebagai fallback.'
    });
  }

  return res.json({
    status: 'NOT_CONFIGURED',
    connected: false,
    provider: 'Heuristic Internal Engine',
    message: 'API Key belum terpasang di file .env.'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Express] SMK Siap Masuk Kerja API listening on http://0.0.0.0:${PORT}`);
});
