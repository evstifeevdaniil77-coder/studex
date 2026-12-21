// Навигатор поступления — сервер без внешних зависимостей.
// Требуется Node.js 22.13+ (встроенный модуль node:sqlite и fetch).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

if (fs.existsSync(path.join(ROOT, '.env'))) {
  process.loadEnvFile(path.join(ROOT, '.env'));
}

const PORT = Number(process.env.PORT || 8000);
const DB_PATH = path.resolve(ROOT, process.env.DB_PATH || 'data/navigator.db');
const BOT_TOKEN = (process.env.BOT_TOKEN || process.env.TG_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const ADMIN_CHAT_ID = (process.env.ADMIN_CHAT_ID || '').trim();
const TG_BOT_TOKEN = (process.env.TG_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || BOT_TOKEN || '').trim();
const TG_ADMIN_CHAT_ID = (process.env.TG_ADMIN_CHAT_ID || process.env.TELEGRAM_CHAT_ID || ADMIN_CHAT_ID || '').trim();
const PARTNER_CHANNEL_ID = process.env.PARTNER_CHANNEL_ID || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const WEBAPP_URL = (process.env.WEBAPP_URL || 'https://mystudex.top').trim();
const YANDEX_METRIKA_ID = String(process.env.YANDEX_METRIKA_ID || '').trim();
const GA4_MEASUREMENT_ID = String(process.env.GA4_MEASUREMENT_ID || '').trim().toUpperCase();
const META_PIXEL_ID = String(process.env.META_PIXEL_ID || '').trim();
let BOT_USERNAME = (process.env.BOT_USERNAME || 'Stud3x_bot').replace(/^@/, '').trim();

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://mystudex.top',
  'https://www.mystudex.top',
  'https://studex-4myq.onrender.com',
]);

let ALLOWED_ORIGIN = '';
if (WEBAPP_URL) {
  try { ALLOWED_ORIGIN = new URL(WEBAPP_URL).origin; } catch { /* ignore invalid URL */ }
}

function isOriginAllowed(origin, req) {
  if (!origin) return true;
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return true;
  if (ALLOWED_ORIGIN && origin === ALLOWED_ORIGIN) return true;
  const host = req?.headers?.host;
  if (host && (origin === `https://${host}` || origin === `http://${host}`)) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (!isOriginAllowed(origin, req)) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return true;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const raw = (typeof fwd === 'string' && fwd.trim())
    ? fwd.split(',')[0].trim()
    : (req.socket.remoteAddress || 'unknown');
  return raw.replace(/^::ffff:/i, '').trim() || 'unknown';
}

function isLocalIp(ip) {
  if (!ip || ip === 'unknown') return true;
  const clean = ip.replace(/^::ffff:/i, '').trim().toLowerCase();
  return clean === '::1' || clean === 'localhost' || clean === '1' || clean.startsWith('127.');
}

function makeRateLimiter(maxPerMinute = 10) {
  const store = new Map();
  const windowMs = 60_000;
  return (ip) => {
    const now = Date.now();
    if (store.size > 2000) {
      for (const [k, list] of store) {
        if (!list.some((t) => now - t < windowMs)) store.delete(k);
      }
    }
    const hits = (store.get(ip) || []).filter((t) => now - t < windowMs);
    hits.push(now);
    store.set(ip, hits);
    return hits.length > maxPerMinute;
  };
}

const limitLeads = makeRateLimiter(10);
const limitShpar = makeRateLimiter(10);
const limitTrack = makeRateLimiter(45);
const limitApi = makeRateLimiter(80);
const MAX_BODY_BYTES = 50 * 1024; // 50 KB

// Онлайн-трекинг активных вкладок (онлайн = активен за последние 2 минуты)
const ONLINE_TTL_MS = 120_000;
const onlineVisitors = new Map(); // vid -> { ts, isTj }

function touchOnlineVisitor(vid, isTj = null) {
  const key = String(vid || '').trim().slice(0, 64);
  if (!key) return;
  const now = Date.now();
  const prev = onlineVisitors.get(key);
  const tjFlag = isTj === null ? Boolean(prev?.isTj) : Boolean(isTj);
  onlineVisitors.set(key, { ts: now, isTj: tjFlag });
  if (onlineVisitors.size > 2000) {
    for (const [k, rec] of onlineVisitors) {
      if (now - rec.ts > ONLINE_TTL_MS) onlineVisitors.delete(k);
    }
  }
}

function getOnlineCounts() {
  const now = Date.now();
  let total = 0;
  let tj = 0;
  for (const [k, rec] of onlineVisitors) {
    if (now - rec.ts <= ONLINE_TTL_MS) {
      total += 1;
      if (rec.isTj) tj += 1;
    } else {
      onlineVisitors.delete(k);
    }
  }
  return { total, tj };
}

// Жёсткий фильтр поисковых краулеров, автосканеров и HTTP-клиентов без браузера
const BOT_UA_RX = /bot|crawler|spider|slurp|google|yandex|bing|baidu|duckduck|curl|wget|python|axios|node-fetch|headless|lighthouse|uptime|playwright|puppeteer|facebookexternalhit|vkshare|go-http-client|pingdom|statuscake|healthcheck|ahrefs|semrush|mj12|scrapy|bytespider|petalbot|gptbot|claudebot|anthropic/i;

function isBotUserAgent(ua) {
  const s = String(ua || '').trim();
  if (!s) return true;
  return BOT_UA_RX.test(s);
}
const tgNotifyQueue = [];
let tgNotifyBusy = false;
let tgLastSentAt = 0;
const TG_MIN_GAP_MS = 2200;

let tgMissingEnvLogged = false;

function enqueueTgNotify(text) {
  if (!text) return;
  if (!TG_BOT_TOKEN || !TG_ADMIN_CHAT_ID) {
    if (!tgMissingEnvLogged) {
      tgMissingEnvLogged = true;
      console.error('[TG Notify] Пропущено: не заданы переменные TG_BOT_TOKEN / TG_ADMIN_CHAT_ID (или TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID).');
    }
    return;
  }
  if (tgNotifyQueue.length >= 50) tgNotifyQueue.shift();
  tgNotifyQueue.push(String(text).slice(0, 1000));
  if (!tgNotifyBusy) drainTgNotifyQueue();
}

async function drainTgNotifyQueue() {
  if (tgNotifyBusy) return;
  tgNotifyBusy = true;
  try {
    while (tgNotifyQueue.length > 0) {
      const waitMs = Math.max(0, TG_MIN_GAP_MS - (Date.now() - tgLastSentAt));
      if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
      const msg = tgNotifyQueue.shift();
      tgLastSentAt = Date.now();
      try {
        const resp = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: TG_ADMIN_CHAT_ID,
            text: msg,
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(8000),
        });
        const respText = await resp.text().catch(() => '');
        if (!resp.ok) {
          console.error(`[TG Notify] FAILED HTTP ${resp.status} -> ${respText}`);
        } else {
          console.log(`[TG Notify] Sent OK HTTP ${resp.status} -> ${respText.slice(0, 160)}`);
        }
      } catch (err) {
        console.error('[TG Notify] Network/fetch error:', err?.message || err);
      }
    }
  } finally {
    tgNotifyBusy = false;
  }
}

const geoCache = new Map();

async function lookupGeo(ip) {
  if (!ip || isLocalIp(ip)) return null;
  const cached = geoCache.get(ip);
  if (cached && Date.now() - cached.ts < 86_400_000) return cached.data;
  try {
    const r = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,city,isp&lang=ru`,
      { signal: AbortSignal.timeout(1500) },
    );
    if (!r.ok) return null;
    const d = await r.json();
    if (d && d.status === 'success') {
      const data = {
        country: String(d.country || '').trim(),
        city: String(d.city || '').trim(),
        isp: String(d.isp || '').trim(),
      };
      if (geoCache.size > 500) geoCache.clear();
      geoCache.set(ip, { ts: Date.now(), data });
      return data;
    }
  } catch { /* таймаут 1.5 сек или недоступность ip-api.com — не ломаем ответ */ }
  return null;
}

function parseUserAgent(ua) {
  const s = String(ua || '');
  let os = '💻 ПК';
  if (/iPhone/i.test(s)) os = '📱 iPhone';
  else if (/iPad/i.test(s)) os = '📱 iPad';
  else if (/Android/i.test(s)) os = '📱 Android';
  else if (/Windows/i.test(s)) os = '💻 Windows';
  else if (/Macintosh|Mac OS X/i.test(s)) os = '💻 Mac';
  else if (/Linux/i.test(s)) os = '💻 Linux';

  let browser = 'Браузер';
  if (/Telegram/i.test(s)) browser = 'Telegram';
  else if (/YaBrowser/i.test(s)) browser = 'Яндекс';
  else if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(s)) browser = 'Opera';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Chrome\/|CriOS\//i.test(s)) browser = 'Chrome';
  else if (/Safari\//i.test(s)) browser = 'Safari';

  return `${os} · ${browser}`;
}

async function apiTrack(req, res) {
  const ip = getClientIp(req);
  if (limitTrack(ip)) return sendJson(res, 429, { error: 'Слишком много событий.' });

  const hostHdr = String(req.headers.host || '').toLowerCase();
  if (isLocalIp(ip) || /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(hostHdr)) {
    return sendJson(res, 200, { ok: true, ignored: true, reason: 'local' });
  }

  const ua = String(req.headers['user-agent'] || '').trim();
  if (isBotUserAgent(ua)) {
    return sendJson(res, 200, { ok: true, ignored: true, reason: 'bot_ua' });
  }

  let d;
  try {
    d = JSON.parse(await readBody(req, 4096));
  } catch (e) {
    if (e?.message === 'too_large') return sendJson(res, 413, { error: 'Слишком большой запрос.' });
    return sendJson(res, 400, { error: 'Неверный JSON.' });
  }

  const type = String(d?.type || '').trim();
  const cleanStr = (v, max = 120) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

  if (type === 'heartbeat') {
    const vid = cleanStr(d.visitor_id || ip, 64);
    touchOnlineVisitor(vid);
    return sendJson(res, 200, { ok: true });
  }

  if (type === 'visit') {
    // Визиты обрабатываются через клиентский маячок POST /api/track-visit (после 4с или клика)
    return sendJson(res, 200, { ok: true, ignored: true, reason: 'use_track_visit' });
  }

  if (type === 'action') {
    // Действия (поиск, балл, 12 комбинаций, сохранения) НЕ шлём в чат — только инкрементируем счётчик для /stats
    try { q.insertAnalyticsAction.run(cleanStr(d.kind || 'action', 32), Date.now()); } catch { /* ignore */ }
    return sendJson(res, 200, { ok: true });
  }

  if (type === 'session_end') {
    // Итоги сессий не спамят в Telegram-чат
    return sendJson(res, 200, { ok: true, ignored: true });
  }

  return sendJson(res, 400, { error: 'Неизвестный тип события.' });
}

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' https://telegram.org https://mc.yandex.ru https://mc.yandex.com https://yastatic.net https://www.googletagmanager.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https: https://mc.yandex.ru https://mc.yandex.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://*.analytics.google.com",
  "connect-src 'self' https://mystudex.top https://www.mystudex.top https://mc.yandex.ru https://mc.yandex.com wss://mc.yandex.ru wss://mc.yandex.com https://mc.webvisor.com https://mc.webvisor.org wss://mc.webvisor.org https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://*.analytics.google.com https://www.facebook.com",
  "child-src 'self' blob: https://mc.yandex.ru",
  "frame-src 'self' blob: https://mc.yandex.ru https://www.googletagmanager.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function applySecurityHeaders(res) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CSP_HEADER);
}

async function resolveBotUsername() {
  if (!BOT_TOKEN) return;
  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`, { signal: AbortSignal.timeout(6000) });
    const d = await r.json();
    if (d.ok && d.result?.username) {
      BOT_USERNAME = d.result.username;
      console.log(`Telegram-бот: @${BOT_USERNAME}`);
    }
  } catch (e) {
    console.error('Telegram getMe:', e.message);
  }
}
// Курс задаёт администратор. Если не задан — цены в USD не показываются.
const USD_TJS_RATE = Number(process.env.USD_TJS_RATE) > 0 ? Number(process.env.USD_TJS_RATE) : null;
// Насколько баллов ниже проходного на договор ещё считается «риском».
const RISK_MARGIN = Number(process.env.RISK_MARGIN) >= 0 && process.env.RISK_MARGIN !== undefined
  ? Number(process.env.RISK_MARGIN) : 15;
const AD_COURSES_TEXT = process.env.AD_COURSES_TEXT || '';
const AD_PRIVATE_TEXT = process.env.AD_PRIVATE_TEXT || '';

// ---------- База данных ----------
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec(fs.readFileSync(path.join(ROOT, 'db', 'schema.sql'), 'utf8'));
// Безопасные миграции для существующих БД.
const leadCols = db.prepare('PRAGMA table_info(abroad_leads)').all().map((c) => c.name);
const leadMigrations = [
  ['target_university', "TEXT NOT NULL DEFAULT ''"],
  ['status', "TEXT NOT NULL DEFAULT 'new'"],
  ['claimed_by_id', 'INTEGER'],
  ['claimed_by_username', "TEXT NOT NULL DEFAULT ''"],
  ['claimed_at', 'TEXT'],
  ['partner_message_id', 'INTEGER'],
];
for (const [col, def] of leadMigrations) {
  if (!leadCols.includes(col)) {
    db.exec(`ALTER TABLE abroad_leads ADD COLUMN ${col} ${def}`);
  }
}

// Авторазворачивание базы каталога на чистом сервере (Render и т.п.) из data/seed_catalog.json.gz.
function seedDatabaseIfEmpty() {
  const specCount = db.prepare('SELECT COUNT(*) AS n FROM specialties').get().n;
  const worldCount = db.prepare('SELECT COUNT(*) AS n FROM world_institutions').get().n;
  if (specCount > 0 && worldCount > 0) return;

  const seedPath = path.join(ROOT, 'data', 'seed_catalog.json.gz');
  if (!fs.existsSync(seedPath)) {
    console.warn(`Сид каталога не найден: ${seedPath}`);
    return;
  }

  const t0 = Date.now();
  const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(seedPath)).toString('utf8'));
  db.exec('BEGIN');
  try {
    if (specCount === 0) {
      const insCluster = db.prepare('INSERT OR IGNORE INTO clusters (id, name) VALUES (?, ?)');
      for (const c of data.clusters || []) insCluster.run(c.id, c.name);

      const insInst = db.prepare(
        'INSERT OR IGNORE INTO institutions (type, region, name, address, phone) VALUES (?, ?, ?, ?, ?)'
      );
      for (const i of data.institutions || []) {
        insInst.run(i.type, i.region || '', i.name, i.address || '', i.phone || '');
      }

      const insSpec = db.prepare(
        `INSERT OR IGNORE INTO specialties
          (combo_id, level, cluster, code, specialty, university, city, study_form,
           tuition_type, price_tjs, language, vacant_seats, min_score_prev)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of data.specialties || []) {
        insSpec.run(
          s.combo_id, s.level, s.cluster, s.code, s.specialty, s.university,
          s.city || '', s.study_form || '', s.tuition_type, s.price_tjs ?? null,
          s.language || '', s.vacant_seats ?? null, s.min_score_prev ?? null
        );
      }
    }

    if (worldCount === 0) {
      const insWorld = db.prepare(
        `INSERT OR IGNORE INTO world_institutions
          (openalex_id, ror_id, name, institution_type, country_code, country, city,
           official_url, research_works_count, cited_by_count, global_ranking,
           instruction_language, min_ielts, min_toefl_ibt, base_tuition_usd,
           tuition_entry_details, scholarships_grants)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const w of data.world_institutions || []) {
        insWorld.run(
          w.openalex_id, w.ror_id ?? null, w.name, w.institution_type, w.country_code,
          w.country, w.city || '', w.official_url ?? null, w.research_works_count || 0,
          w.cited_by_count || 0, w.global_ranking ?? null, w.instruction_language ?? null,
          w.min_ielts ?? null, w.min_toefl_ibt ?? null, w.base_tuition_usd ?? null,
          w.tuition_entry_details ?? null, w.scholarships_grants ?? null
        );
      }
    }
    db.exec('COMMIT');
    console.log(
      `База развернута из сида за ${Date.now() - t0} мс ` +
      `(ММТ: ${db.prepare('SELECT COUNT(*) AS n FROM specialties').get().n}, ` +
      `вузов мира: ${db.prepare('SELECT COUNT(*) AS n FROM world_institutions').get().n})`
    );
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Ошибка разворачивания сида:', err);
  }
}
seedDatabaseIfEmpty();

// Базовые официальные пороги для топ-100 мировых вузов (IELTS 7.0) и проверенных
// популярных направлений (только если поля ещё NULL — не перезаписывают импорт из Excel).
function applyAbroadBaselines() {
  const curated = [
    // [openalex_id, min_ielts, min_toefl_ibt, base_tuition_usd, scholarships_grants, instruction_language]
    ['I181397559', '5.0', '46', '6500', 'Merit Scholarship (до 30%)', 'English'],                      // APU Malaysia
    ['I204275683', '5.0', '46', '3000', 'Гос. гранты РК и скидки', 'English / Russian'],               // Satbayev University
    ['I185571130', '5.5', '60', '3500', 'Стипендии для граждан СНГ', 'English / Russian'],             // Al-Farabi KazNU
    ['I60559429',  '6.0', '79', '0',    'Full Grant (Abay Kunanbayev / NU)', 'English'],               // Nazarbayev University
    ['I4210143550','5.5', '46', '9500', 'Taylor’s Excellence Award', 'English'],                       // Taylor's University
    ['I130343225', '5.5', '60', '4200', 'MIS Malaysia Scholarship', 'English'],                        // Universiti Putra Malaysia
    ['I132735039', '5.5', '66', '6500', 'Stipendium Hungaricum (Full Grant)', 'English'],              // University of Debrecen
    ['I106118109', '5.5', '66', '5000', 'Stipendium Hungaricum (Full Grant)', 'English'],              // Eötvös Loránd University
    ['I4654613',   '6.0', '79', '3600', 'NAWA / Banach Scholarship', 'English / Polish'],              // University of Warsaw
    ['I201799495', null,  '75', '1800', 'Türkiye Bursları (Full Grant)', 'English'],                   // METU (Только TOEFL 75+)
    ['I48912391',  null,  '75', '1600', 'Türkiye Bursları (Full Grant)', 'English'],                   // ITU (Только TOEFL 75+)
    ['I4405392',   null,  '79', '2000', 'Türkiye Bursları (Full Grant)', 'English'],                   // Boğaziçi (Только TOEFL 79+)
  ];
  const updCurated = db.prepare(`
    UPDATE world_institutions
       SET min_ielts = ?,
           min_toefl_ibt = ?,
           base_tuition_usd = COALESCE(base_tuition_usd, ?),
           scholarships_grants = COALESCE(scholarships_grants, ?),
           instruction_language = COALESCE(instruction_language, ?)
     WHERE openalex_id = ? AND min_ielts IS NULL AND min_toefl_ibt IS NULL
  `);
  for (const [id, ielts, toefl, tuition, grant, lang] of curated) {
    updCurated.run(ielts, toefl, tuition, grant, lang, id);
  }
  // Для топ-100 мировых вузов по научному весу ставим базовый порог min_ielts = 7.0
  db.exec(`
    UPDATE world_institutions
       SET min_ielts = '7.0'
     WHERE openalex_id IN (
       SELECT openalex_id FROM world_institutions
        ORDER BY research_works_count DESC
        LIMIT 100
     )
       AND min_ielts IS NULL AND min_toefl_ibt IS NULL
  `);
}
applyAbroadBaselines();

const q = {
  count: db.prepare('SELECT COUNT(*) AS n FROM specialties'),
  scored: db.prepare('SELECT COUNT(*) AS n FROM specialties WHERE min_score_prev IS NOT NULL'),
  clusters: db.prepare(`SELECT s.cluster AS id, COALESCE(c.name, '') AS name, COUNT(*) AS n
                          FROM specialties s LEFT JOIN clusters c ON c.id = s.cluster
                         GROUP BY s.cluster ORDER BY s.cluster`),
  cities: db.prepare("SELECT DISTINCT city FROM specialties WHERE city <> '' ORDER BY city"),
  languages: db.prepare("SELECT DISTINCT language FROM specialties WHERE language <> ''"),
  levels: db.prepare('SELECT DISTINCT level FROM specialties ORDER BY level'),
  studyForms: db.prepare("SELECT DISTINCT study_form FROM specialties WHERE study_form <> '' ORDER BY study_form"),
  maxPrice: db.prepare("SELECT MAX(price_tjs) AS max_price FROM specialties WHERE tuition_type = 'contract'"),
  worldCount: db.prepare('SELECT COUNT(*) AS n FROM world_institutions'),
  worldCountries: db.prepare('SELECT country, COUNT(*) AS n FROM world_institutions GROUP BY country ORDER BY n DESC, country ASC'),
  insertLead: db.prepare(`INSERT INTO abroad_leads
    (certificate, certificate_score, gpa, region, budget_usd, name, phone, messenger, target_university, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`),
  markSent: db.prepare('UPDATE abroad_leads SET telegram_sent = 1, partner_message_id = ? WHERE id = ?'),
  logEvent: db.prepare('INSERT INTO site_events (event_type, value, telegram_id) VALUES (?, ?, ?)'),
  getSaved: db.prepare(`SELECT id, telegram_id, username, item_type, item_id, title, institution, price_info, created_at
                          FROM user_saved_programs WHERE telegram_id = ?
                         ORDER BY CASE item_type WHEN 'mmt' THEN 0 ELSE 1 END, id ASC`),
  upsertSaved: db.prepare(`INSERT INTO user_saved_programs
    (telegram_id, username, item_type, item_id, title, institution, price_info)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (telegram_id, item_type, item_id) DO UPDATE SET
      username = excluded.username,
      title = excluded.title,
      institution = excluded.institution,
      price_info = excluded.price_info`),
  deleteSaved: db.prepare('DELETE FROM user_saved_programs WHERE telegram_id = ? AND item_type = ? AND item_id = ?'),
  mmtContact: db.prepare(`SELECT s.code, s.cluster, s.level, s.specialty, s.university,
                                 s.tuition_type, s.price_tjs, s.min_score_prev, i.address, i.phone
                            FROM specialties s
                            LEFT JOIN institutions i ON i.name = s.university
                           WHERE CAST(s.combo_id AS TEXT) = ?`),
  abroadById: db.prepare(`SELECT openalex_id, name, institution_type, country_code, country, city,
                                 min_ielts, min_toefl_ibt, base_tuition_usd, scholarships_grants
                            FROM world_institutions
                           WHERE openalex_id = ?`),
  insertDraft: null,
  insertAnalyticsVisit: null,
  countAnalyticsVisits: null,
};

// Гарантируем актуальную схему таблиц shpar_drafts (ntc_items_json + world_items_json + utm_json), bot_start_attributions и user_saved_programs
try {
  db.exec(`CREATE TABLE IF NOT EXISTS shpar_drafts (
    token TEXT PRIMARY KEY,
    items_json TEXT NOT NULL DEFAULT '[]',
    ntc_items_json TEXT NOT NULL DEFAULT '[]',
    world_items_json TEXT NOT NULL DEFAULT '[]',
    utm_json TEXT NOT NULL DEFAULT '{}',
    claimed_by_telegram_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  for (const colSql of [
    "ALTER TABLE shpar_drafts ADD COLUMN ntc_items_json TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE shpar_drafts ADD COLUMN world_items_json TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE shpar_drafts ADD COLUMN utm_json TEXT NOT NULL DEFAULT '{}'",
  ]) {
    try { db.exec(colSql); } catch { /* колонка уже существует */ }
  }
  db.exec(`CREATE TABLE IF NOT EXISTS bot_start_attributions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dedup_key TEXT NOT NULL UNIQUE,
    telegram_id INTEGER,
    payload_type TEXT NOT NULL,
    token TEXT NOT NULL DEFAULT '',
    utm_source TEXT NOT NULL DEFAULT '',
    utm_medium TEXT NOT NULL DEFAULT '',
    utm_campaign TEXT NOT NULL DEFAULT '',
    utm_content TEXT NOT NULL DEFAULT '',
    ts INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS idx_bot_start_attributions_ts ON bot_start_attributions(ts)');
  q.insertDraft = db.prepare(
    'INSERT INTO shpar_drafts (token, items_json, ntc_items_json, world_items_json, utm_json) VALUES (?, ?, ?, ?, ?)',
  );
} catch (err) {
  console.error('[DB] Не удалось инициализировать shpar_drafts:', err?.message || err);
}

// Серверная дедупликация Telegram-уведомлений: строго 1 уведомление на IP/visitor_id за 24 часа
const TG_DEDUP_TTL_MS = 24 * 60 * 60 * 1000;
const tgVisitDedupMap = new Map();

function checkAndMarkTgDedup24h(key) {
  const now = Date.now();
  const prev = tgVisitDedupMap.get(key);
  if (prev && now - prev < TG_DEDUP_TTL_MS) return false;
  tgVisitDedupMap.set(key, now);
  if (tgVisitDedupMap.size > 5000) {
    for (const [k, ts] of tgVisitDedupMap) {
      if (now - ts >= TG_DEDUP_TTL_MS) tgVisitDedupMap.delete(k);
    }
  }
  return true;
}

// Клиентский маячок реального визита (только JS-браузер, > 5с на сайте, дедупликация 24ч)
async function apiTrackVisit(req, res) {
  const ip = getClientIp(req);
  if (limitTrack(ip)) return sendJson(res, 429, { error: 'Слишком много событий.' });

  const hostHdr = String(req.headers.host || '').toLowerCase();
  if (isLocalIp(ip) || /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(hostHdr)) {
    return sendJson(res, 200, { ok: true, ignored: true, reason: 'local' });
  }

  const ua = String(req.headers['user-agent'] || '').trim();
  if (isBotUserAgent(ua)) {
    return sendJson(res, 200, { ok: true, ignored: true, reason: 'bot_ua' });
  }

  let d;
  try {
    d = JSON.parse(await readBody(req, 4096));
  } catch (e) {
    if (e?.message === 'too_large') return sendJson(res, 413, { error: 'Слишком большой запрос.' });
    return sendJson(res, 400, { error: 'Неверный JSON.' });
  }

  const cleanStr = (v, max = 120) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);
  const vid = cleanStr(d?.visitor_id || ip, 64);
  const timezone = cleanStr(d?.timezone || '', 64);
  const sysLang = cleanStr(d?.language || '', 32);
  const deviceType = cleanStr(d?.device || '', 24) || 'Desktop';
  const siteLang = cleanStr(d?.site_lang || 'RU', 8).toUpperCase();
  const screenSize = cleanStr(d?.screen || '', 24);
  const dwellSec = Number(d?.dwell_sec || 0);
  const isRealTj = timezone.toLowerCase() === 'asia/dushanbe' || /^tg\b/i.test(sysLang);

  touchOnlineVisitor(vid, isRealTj);
  try { q.insertAnalyticsVisit.run(vid, Date.now(), isRealTj ? 1 : 0); } catch { /* ignore */ }

  // В Telegram шлём СТРОГО если: живой браузер (> 5с), пользователь в РТ (Asia/Dushanbe или tg), и не чаще 1 раза за 24ч на IP
  if (dwellSec < 5 || !isRealTj) {
    return sendJson(res, 200, { ok: true, is_tj: isRealTj, notified: false });
  }
  const dedupKey = ip || vid;
  if (!checkAndMarkTgDedup24h(dedupKey)) {
    return sendJson(res, 200, { ok: true, is_tj: isRealTj, notified: false, reason: 'dedup_24h' });
  }

  const deviceLabel = parseUserAgent(ua);
  const geo = await lookupGeo(ip);
  const cfCountry = cleanStr(
    req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-country-code'] || '',
    16,
  );
  const locationStr = geo
    ? [geo.country, geo.city].filter(Boolean).join(', ') || 'Не определено'
    : (cfCountry || 'Не определено');
  const netStr = geo?.isp ? `${geo.isp} · ${ip}` : ip;

  const refRaw = cleanStr(d?.referrer || '', 180);
  let source = 'Прямой заход';
  if (refRaw) {
    try {
      source = new URL(refRaw).host || refRaw;
    } catch {
      source = refRaw;
    }
  }
  const deviceFull = screenSize
    ? `${deviceLabel} · ${deviceType} (${screenSize})`
    : `${deviceLabel} · ${deviceType}`;

  enqueueTgNotify(
    `🇹🇯 Реальный пользователь из Таджикистана (даже если IP под VPN)\n` +
    `Устройство: ${deviceFull}\n` +
    `Часовой пояс: ${timezone || 'не определён'}\n` +
    `Язык: ${sysLang || '—'} · сайт ${siteLang}\n` +
    `IP-локация: ${locationStr}\n` +
    `Сеть / IP: ${netStr}\n` +
    `Источник: ${source}`,
  );

  return sendJson(res, 200, { ok: true, is_tj: true, notified: true });
}

// Таблицы визитов и действий для команды /stats в StudexInfo Bot (сохраняются между рестартами)
db.exec(`
  CREATE TABLE IF NOT EXISTS analytics_visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_id TEXT NOT NULL DEFAULT '',
    ts INTEGER NOT NULL,
    is_tj INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_analytics_visits_ts ON analytics_visits(ts);
  CREATE TABLE IF NOT EXISTS analytics_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL DEFAULT '',
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_analytics_actions_ts ON analytics_actions(ts);
`);
try { db.exec('ALTER TABLE analytics_visits ADD COLUMN is_tj INTEGER NOT NULL DEFAULT 0'); } catch { /* уже существует */ }
q.insertAnalyticsVisit = db.prepare('INSERT INTO analytics_visits (visitor_id, ts, is_tj) VALUES (?, ?, ?)');
q.countAnalyticsVisits = db.prepare('SELECT COUNT(*) AS n FROM analytics_visits WHERE ts >= ? AND ts < ?');
q.countAnalyticsVisitsTj = db.prepare('SELECT COUNT(*) AS n FROM analytics_visits WHERE ts >= ? AND ts < ? AND is_tj = 1');
q.insertAnalyticsAction = db.prepare('INSERT INTO analytics_actions (kind, ts) VALUES (?, ?)');
q.countAnalyticsActions = db.prepare('SELECT COUNT(*) AS n FROM analytics_actions WHERE ts >= ? AND ts < ?');

function formatDeltaPct(curr, prev) {
  if (prev <= 0) return curr > 0 ? '+100%' : '0%';
  const pct = Math.round(((curr - prev) / prev) * 100);
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

function formatTrendTag(curr, prev) {
  if (curr === prev) return 'ровно';
  if (prev <= 0 && curr > 0) return 'стрельнул';
  const ratio = prev > 0 ? curr / prev : 1;
  if (ratio >= 1.25) return 'стрельнул';
  if (ratio > 1.0) return 'растёт';
  return 'просел';
}

function buildInfoBotStatsHtml() {
  const now = Date.now();
  const { total: onlineNow, tj: onlineTj } = getOnlineCounts();

  // Текущий день и вчера (сдвиг UTC+5 — Душанбе)
  const TZ_OFFSET_MS = 5 * 3600 * 1000;
  const localNow = now + TZ_OFFSET_MS;
  const startOfTodayLocal = localNow - (localNow % 86_400_000);
  const todayStart = startOfTodayLocal - TZ_OFFSET_MS;
  const yesterdayStart = todayStart - 86_400_000;

  const hourMs = 3_600_000;
  const lastHourStart = now - hourMs;
  const prevHourStart = now - 2 * hourMs;

  const todayVisits = q.countAnalyticsVisits.get(todayStart, now + 1).n;
  const yesterdayVisits = q.countAnalyticsVisits.get(yesterdayStart, todayStart).n;
  const lastHourVisits = q.countAnalyticsVisits.get(lastHourStart, now + 1).n;
  const prevHourVisits = q.countAnalyticsVisits.get(prevHourStart, lastHourStart).n;

  const todayTj = q.countAnalyticsVisitsTj.get(todayStart, now + 1).n;
  const yesterdayTj = q.countAnalyticsVisitsTj.get(yesterdayStart, todayStart).n;
  const todayActions = q.countAnalyticsActions.get(todayStart, now + 1).n;
  const yesterdayActions = q.countAnalyticsActions.get(yesterdayStart, todayStart).n;

  const dayDelta = formatDeltaPct(todayVisits, yesterdayVisits);
  const tjDayDelta = formatDeltaPct(todayTj, yesterdayTj);
  const actDelta = formatDeltaPct(todayActions, yesterdayActions);
  const hourDelta = formatDeltaPct(lastHourVisits, prevHourVisits);
  const hourTrend = formatTrendTag(lastHourVisits, prevHourVisits);

  const table = [
    'Метрика         | Сейчас | Было  | Итог',
    '----------------+--------+-------+-----------',
    `Онлайн (2 мин)  | ${String(onlineNow).padEnd(6)} | —     | 🇹🇯 РТ: ${onlineTj}`,
    `Сегодня / Вчера | ${String(todayVisits).padEnd(6)} | ${String(yesterdayVisits).padEnd(5)} | ${dayDelta}`,
    `🇹🇯 РТ (Dushanbe)| ${String(todayTj).padEnd(6)} | ${String(yesterdayTj).padEnd(5)} | ${tjDayDelta}`,
    `Действия (24ч)  | ${String(todayActions).padEnd(6)} | ${String(yesterdayActions).padEnd(5)} | ${actDelta}`,
    `Час / Прошлый   | ${String(lastHourVisits).padEnd(6)} | ${String(prevHourVisits).padEnd(5)} | ${hourDelta} (${hourTrend})`,
  ].join('\n');

  return (
    `<b>📊 Статистика MyStudex</b>\n\n` +
    `<b>1) Онлайн прямо сейчас:</b> ${onlineNow} (🇹🇯 из Таджикистана: ${onlineTj})\n` +
    `<b>2) Динамика живого актива (без ботов):</b>\n` +
    `<pre>${escHtml(table)}</pre>`
  );
}

// Long-polling обработчик команды /stats в приватном StudexInfo Bot (только TG_BOT_TOKEN и TG_ADMIN_CHAT_ID)
const INFO_BOT_TOKEN = (process.env.TG_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();

function startInfoBotPoller() {
  if (!INFO_BOT_TOKEN || !TG_ADMIN_CHAT_ID) return;
  if (BOT_TOKEN && INFO_BOT_TOKEN === BOT_TOKEN) {
    console.log('[InfoBot] Пропуск polling /stats: TG_BOT_TOKEN совпадает с основным BOT_TOKEN.');
    return;
  }
  let offset = 0;
  console.log('[InfoBot] Команда /stats активна для TG_ADMIN_CHAT_ID.');

  const loop = async () => {
    while (true) {
      try {
        const url = `https://api.telegram.org/bot${INFO_BOT_TOKEN}/getUpdates?timeout=25&offset=${offset}&allowed_updates=${encodeURIComponent('["message"]')}`;
        const r = await fetch(url, { signal: AbortSignal.timeout(35_000) });
        if (!r.ok) {
          const txt = await r.text().catch(() => '');
          console.error(`[InfoBot] getUpdates HTTP ${r.status}: ${txt.slice(0, 160)}`);
          await new Promise((res) => setTimeout(res, 5000));
          continue;
        }
        const data = await r.json();
        if (data?.ok && Array.isArray(data.result)) {
          for (const upd of data.result) {
            offset = Math.max(offset, Number(upd.update_id || 0) + 1);
            const msg = upd.message;
            if (!msg || !msg.text) continue;
            const chatId = String(msg.chat?.id || '');
            if (chatId !== String(TG_ADMIN_CHAT_ID)) continue;
            const cmd = msg.text.trim().split(/\s+/)[0].toLowerCase();
            if (cmd === '/stats' || cmd.startsWith('/stats@')) {
              const html = buildInfoBotStatsHtml();
              const sr = await fetch(`https://api.telegram.org/bot${INFO_BOT_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: TG_ADMIN_CHAT_ID,
                  text: html,
                  parse_mode: 'HTML',
                  disable_web_page_preview: true,
                }),
                signal: AbortSignal.timeout(8000),
              });
              if (!sr.ok) {
                console.error(`[InfoBot] /stats sendMessage HTTP ${sr.status}:`, await sr.text().catch(() => ''));
              }
            }
          }
        }
      } catch (err) {
        if (err?.name !== 'TimeoutError') {
          await new Promise((res) => setTimeout(res, 4000));
        }
      }
    }
  };
  loop();
}

function logEvent(type, value = '', tgId = null) {
  try { q.logEvent.run(type, String(value || ''), tgId); } catch { /* ignore */ }
}

// ---------- Справочники анкеты ----------
const REGIONS = [
  'Европа',
  'Великобритания',
  'США и Канада',
  'Россия и страны СНГ',
  'Турция',
  'Китай, Корея, Япония',
  'Малайзия и Юго-Восточная Азия',
  'ОАЭ и Ближний Восток',
  'Пока не решили',
];

// ---------- Вспомогательные функции ----------
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = MAX_BODY_BYTES) {
  const effectiveLimit = Math.min(limit, MAX_BODY_BYTES);
  return new Promise((resolve, reject) => {
    const cl = Number(req.headers['content-length']);
    if (Number.isFinite(cl) && cl > effectiveLimit) {
      req.resume();
      return reject(new Error('too_large'));
    }
    let size = 0;
    let exceeded = false;
    const chunks = [];
    req.on('data', (c) => {
      if (exceeded) return;
      size += c.length;
      if (size > effectiveLimit) {
        exceeded = true;
        chunks.length = 0;
        req.resume();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (exceeded) return reject(new Error('too_large'));
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function toNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.').trim());
  return Number.isFinite(n) ? n : null;
}

// Метка программы:
//   pending — проходной балл не опубликован (min_score_prev = NULL), баллы не придумываем;
//   high    — бюджет, балл не ниже прошлогоднего проходного;
//   working — договор, балл не ниже прошлогоднего проходного;
//   risk    — балл ниже проходного не более чем на RISK_MARGIN;
//   null    — балл слишком низкий, программа не показывается.
function chanceFor(score, row) {
  const min = row.min_score_prev;
  if (min === null) return 'pending';
  if (score === null) return 'pending';
  if (score >= min) return row.tuition_type === 'budget' ? 'high' : 'working';
  if (score >= min - RISK_MARGIN) return 'risk';
  return null;
}

// Языки в базе бывают составными («тоҷикӣ, русӣ») — для фильтра разбиваем на отдельные.
function splitLanguages(rows) {
  const set = new Set();
  for (const { language } of rows) {
    for (const l of language.split(',')) if (l.trim()) set.add(l.trim());
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'ru'));
}

// ---------- API ----------
function apiStats(res, params) {
  const tgId = toNumber(params.get('telegram_id'));
  logEvent('visit', '', tgId && Number.isInteger(tgId) ? tgId : null);
  sendJson(res, 200, {
    specialties: q.count.get().n,
    scored: q.scored.get().n,
    clusters: q.clusters.all(),
    levels: q.levels.all().map((r) => r.level),
    studyForms: q.studyForms.all().map((r) => r.study_form),
    cities: q.cities.all().map((r) => r.city),
    languages: splitLanguages(q.languages.all()),
    maxPriceTjs: q.maxPrice.get().max_price || 0,
    worldCount: q.worldCount.get().n,
    worldCountries: q.worldCountries.all(),
    botUsername: BOT_USERNAME,
    usdRate: USD_TJS_RATE,
    riskMargin: RISK_MARGIN,
    regions: REGIONS,
    ads: { courses: AD_COURSES_TEXT, private: AD_PRIVATE_TEXT },
  });
}

// Единый справочник цен 2026–2027 гг. и сайтов вузов (общий для server.js и bot/main.py).
const TUITION_2026 = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'data', 'tuition_2026.json'), 'utf8')
);
const SPECIALTIES_RU = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'specialties_ru.json'), 'utf8'));
  } catch {
    return {};
  }
})();
const TJ_UNI_WEBSITES = TUITION_2026.tj_websites || {};
const TJ_DEFAULTS = TUITION_2026.tj_defaults || {
  'ВУЗ': { minP: 2800, maxP: 5500, avgP: 4000 },
  'Колледж': { minP: 1200, maxP: 2800, avgP: 1900 },
};

function getTjDormitoryInfo(uniName, level) {
  if (/Осиёи Марказӣ/i.test(uniName)) return 'Кампус с проживанием на территории вуза';
  if (/ғайридавлатӣ/i.test(uniName)) return 'По запросу в приёмной комиссии';
  if (level === 'ВУЗ') return 'Есть студенческое общежитие (для иногородних)';
  if (/ҷумҳуриявӣ|давлатӣ/i.test(uniName)) return 'Есть общежитие (места распределяет комиссия)';
  return 'Уточняется в приёмной комиссии';
}

// Справочные диапазоны контракта по каждому вузу/колледжу РТ (из реальных данных специальностей).
const uniPriceMap = new Map();
for (const u of db.prepare(
  `SELECT university, level, MIN(price_tjs) AS minP, MAX(price_tjs) AS maxP, ROUND(AVG(price_tjs)) AS avgP
     FROM specialties
    WHERE tuition_type = 'contract' AND price_tjs IS NOT NULL AND price_tjs > 0
    GROUP BY university, level`
).all()) {
  uniPriceMap.set(`${u.university}||${u.level}`, { minP: u.minP, maxP: u.maxP, avgP: u.avgP });
}

function buildMmtTuitionInfo(r) {
  const ref = uniPriceMap.get(`${r.university}||${r.level}`) ||
    (TJ_DEFAULTS[r.level] || TJ_DEFAULTS['ВУЗ']);
  const uniRange = ref.minP === ref.maxP
    ? `${ref.minP.toLocaleString('ru-RU')} сомони/год`
    : `${ref.minP.toLocaleString('ru-RU')}–${ref.maxP.toLocaleString('ru-RU')} сомони/год`;

  if (r.tuition_type === 'budget') {
    return {
      effectivePrice: 0,
      isEstimate: false,
      display: 'Бюджет · 0 сомони/год',
      uniContractRange: uniRange,
    };
  }
  if (r.price_tjs !== null && r.price_tjs > 0) {
    return {
      effectivePrice: r.price_tjs,
      isEstimate: false,
      display: `${r.price_tjs.toLocaleString('ru-RU')} сомони/год`,
      uniContractRange: uniRange,
    };
  }
  return {
    effectivePrice: ref.minP,
    isEstimate: true,
    display: `${uniRange} (ориентир за год)`,
    uniContractRange: uniRange,
  };
}

const CHANCE_ORDER = { high: 0, working: 1, risk: 2, pending: 3 };

function apiSearch(res, params) {
  const cluster = Number(params.get('cluster'));
  if (!Number.isInteger(cluster) || cluster < 1 || cluster > 5) {
    return sendJson(res, 400, { error: 'Выберите кластер от 1 до 5.' });
  }
  logEvent('cluster_search', String(cluster));
  const rawScore = (params.get('score') || '').trim();
  const score = toNumber(rawScore);
  if (rawScore && (score === null || score < 0 || score > 1000)) {
    return sendJson(res, 400, { error: 'Введите балл ММТ числом.' });
  }
  // Пока проходные баллы не опубликованы, балл ученика не обязателен.
  if (score === null && q.scored.get().n > 0) {
    return sendJson(res, 400, { error: 'Введите ваш балл ММТ.' });
  }

  const where = ['s.cluster = ?'];
  const args = [cluster];
  const level = (params.get('level') || '').trim();
  const studyForm = (params.get('study_form') || '').trim();
  const city = (params.get('city') || '').trim();
  const language = (params.get('language') || '').trim();
  const budgetOnly = params.get('budget_only') === '1' || params.get('budget_only') === 'true';
  const maxPrice = toNumber(params.get('max_price'));
  if (level) { where.push('s.level = ?'); args.push(level); }
  if (studyForm) { where.push('s.study_form = ?'); args.push(studyForm); }
  if (city) { where.push('s.city = ?'); args.push(city); }
  if (language) {
    where.push("(', ' || s.language || ',') LIKE ?");
    args.push(`%, ${language},%`);
  }
  if (budgetOnly) {
    where.push("s.tuition_type = 'budget'");
  }

  const rows = db.prepare(
    `SELECT s.combo_id, s.level, s.cluster, s.code, s.specialty, s.university, s.city,
            s.study_form, s.tuition_type, s.price_tjs, s.language, s.vacant_seats, s.min_score_prev,
            i.region AS inst_region, i.address AS inst_address, i.phone AS inst_phone
       FROM specialties s
       LEFT JOIN institutions i ON i.name = s.university
      WHERE ${where.join(' AND ')}`
  ).all(...args);

  const results = [];
  for (const r of rows) {
    const tInfo = buildMmtTuitionInfo(r);
    if (!budgetOnly && maxPrice !== null && maxPrice >= 0 && tInfo.effectivePrice > maxPrice) {
      continue;
    }
    const chance = chanceFor(score, r);
    if (chance) {
      results.push({
        ...r,
        name_tj: r.specialty,
        name_ru: SPECIALTIES_RU[r.specialty] || r.specialty,
        chance,
        effective_price_tjs: tInfo.effectivePrice,
        price_is_estimate: tInfo.isEstimate,
        price_display: tInfo.display,
        uni_contract_range: tInfo.uniContractRange,
        official_url: TJ_UNI_WEBSITES[r.university] || null,
        dormitory: getTjDormitoryInfo(r.university, r.level),
      });
    }
  }
  // Сначала «Светофор» (если баллы есть), затем программы без баллов.
  // Внутри группы: бюджет, затем контракт от дешёвого к дорогому, затем больше мест.
  results.sort((a, b) =>
    CHANCE_ORDER[a.chance] - CHANCE_ORDER[b.chance] ||
    (a.tuition_type === 'budget' ? 0 : 1) - (b.tuition_type === 'budget' ? 0 : 1) ||
    a.effective_price_tjs - b.effective_price_tjs ||
    (b.vacant_seats ?? 0) - (a.vacant_seats ?? 0) ||
    a.specialty.localeCompare(b.specialty, 'ru'));

  sendJson(res, 200, {
    total: results.length,
    scoresPublished: rows.some((r) => r.min_score_prev !== null),
    results,
  });
}

function parseFirstNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const m = String(raw).replace(/\s+/g, '').replace(',', '.').match(/\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

// Единый справочник 2026–2027 гг. из data/tuition_2026.json.
const ABROAD_UNI_PRICES_2026 = TUITION_2026.abroad_universities || {};
const ABROAD_COUNTRY_COSTS_2026 = TUITION_2026.abroad_countries || {};
const ABROAD_DEFAULTS_2026 = TUITION_2026.abroad_defaults || {};

function getAbroadTuitionInfo(r) {
  const countryRef = ABROAD_COUNTRY_COSTS_2026[r.country_code] ||
    (r.institution_type === 'College'
      ? (ABROAD_DEFAULTS_2026.College || { minU: 2500, maxU: 6500, living: '~$4,000–$7,500/год', note: 'Средняя цена по стране (без учета грантов)' })
      : (ABROAD_DEFAULTS_2026.University || { minU: 3000, maxU: 9500, living: '~$5,000–$9,000/год', note: 'Средняя цена по стране (без учета грантов)' }));

  const ref2026 = ABROAD_UNI_PRICES_2026[r.openalex_id];
  if (ref2026) {
    if (ref2026.freeByGrant) {
      const tDisp = `$0 по гранту (контракт $${ref2026.tuition.toLocaleString('en-US')}/год)`;
      return {
        exactUsd: 0,
        minUsd: 0,
        maxUsd: ref2026.tuition,
        isEstimate: false,
        tuitionDisplay: tDisp,
        tuitionNote: ref2026.grants,
        livingDisplay: ref2026.living,
        grantsNote: ref2026.grants,
        refIelts: ref2026.ielts || null,
        display: tDisp,
      };
    }
    if (ref2026.tuition !== undefined) {
      const tDisp = ref2026.tuition === 0
        ? 'Полный грант · $0/год'
        : `$${ref2026.tuition.toLocaleString('en-US')}/год`;
      return {
        exactUsd: ref2026.tuition,
        minUsd: ref2026.tuition,
        maxUsd: ref2026.tuition,
        isEstimate: false,
        tuitionDisplay: tDisp,
        tuitionNote: ref2026.grants || 'Проверенный прайс 2026–2027',
        livingDisplay: ref2026.living || countryRef.living,
        grantsNote: ref2026.grants || null,
        refIelts: ref2026.ielts || null,
        display: tDisp,
      };
    }
    const tRange = ref2026.tuitionMin === 0
      ? `$0–$${ref2026.tuitionMax.toLocaleString('en-US')}/год`
      : `$${ref2026.tuitionMin.toLocaleString('en-US')}–$${ref2026.tuitionMax.toLocaleString('en-US')}/год`;
    return {
      exactUsd: ref2026.tuitionMin,
      minUsd: ref2026.tuitionMin,
      maxUsd: ref2026.tuitionMax,
      isEstimate: false,
      tuitionDisplay: tRange,
      tuitionNote: ref2026.grants || 'Проверенный диапазон 2026–2027',
      livingDisplay: ref2026.living || countryRef.living,
      grantsNote: ref2026.grants || null,
      refIelts: ref2026.ielts || null,
      display: tRange,
    };
  }

  const exactDb = parseFirstNumber(r.base_tuition_usd);
  if (exactDb !== null) {
    const tDisp = exactDb === 0
      ? 'Полный грант · $0/год'
      : `$${exactDb.toLocaleString('en-US')}/год`;
    return {
      exactUsd: exactDb,
      minUsd: exactDb,
      maxUsd: exactDb,
      isEstimate: false,
      tuitionDisplay: tDisp,
      tuitionNote: r.scholarships_grants || 'Проверенный прайс',
      livingDisplay: countryRef.living,
      grantsNote: r.scholarships_grants || null,
      refIelts: null,
      display: tDisp,
    };
  }

  const { minU, maxU, living, note } = countryRef;
  const tDisp = minU === 0
    ? `$0–$${maxU.toLocaleString('en-US')}/год`
    : `~$${minU.toLocaleString('en-US')}–$${maxU.toLocaleString('en-US')}/год`;
  return {
    exactUsd: null,
    minUsd: minU,
    maxUsd: maxU,
    isEstimate: true,
    tuitionDisplay: tDisp,
    tuitionNote: note,
    livingDisplay: living,
    grantsNote: null,
    refIelts: null,
    display: `${tDisp} (${note.toLowerCase()})`,
  };
}

function ieltsToToefl(ielts) {
  if (ielts >= 7.5) return 105;
  if (ielts >= 7.0) return 96;
  if (ielts >= 6.5) return 85;
  if (ielts >= 6.0) return 72;
  return 55;
}

function toeflToIelts(toefl) {
  if (toefl >= 105) return 7.5;
  if (toefl >= 95) return 7.0;
  if (toefl >= 85) return 6.5;
  if (toefl >= 72) return 6.0;
  return 5.5;
}

function evaluateAbroadInstitution(r, { userIelts, userToefl, noCert, userGpa, userBudget }) {
  const tInfo = getAbroadTuitionInfo(r);
  const reqIelts = parseFirstNumber(r.min_ielts || tInfo.refIelts);
  const reqToefl = parseFirstNumber(r.min_toefl_ibt);
  const tuition = tInfo.exactUsd;
  const effTuition = tInfo.minUsd;
  const grantStr = r.scholarships_grants || tInfo.grantsNote || '';
  const hasFullGrant = /full|100%|need-blind|need-based|stipendium|burslar|csc|kaist|dsu|er\.go|квота|чешск|mext|gks/i.test(grantStr) || tuition === 0;
  const hasDiscount = Boolean(grantStr) && !hasFullGrant;
  const isVerified = reqIelts !== null || reqToefl !== null || tuition !== null;

  const hasScore = userIelts !== null || userToefl !== null;
  const hasGpa = userGpa !== null;
  const hasBudget = userBudget !== null && userBudget >= 0;
  const hasAnyInput = hasScore || noCert || hasGpa || hasBudget;

  const tuitionShort = tInfo.tuitionDisplay;
  const grantSummary = hasFullGrant
    ? (grantStr ? `${grantStr}` : tuitionShort)
    : (hasDiscount ? `${tuitionShort} · ${grantStr}` : tuitionShort);

  const effReqIelts = reqIelts !== null ? reqIelts : (reqToefl !== null ? toeflToIelts(reqToefl) : null);
  const effReqToefl = reqToefl !== null ? reqToefl : (reqIelts !== null ? ieltsToToefl(reqIelts) : null);

  const tuition_info = {
    exact_usd: tInfo.exactUsd,
    min_usd: tInfo.minUsd,
    max_usd: tInfo.maxUsd,
    is_estimate: tInfo.isEstimate,
    tuition_display: tInfo.tuitionDisplay,
    tuition_note: tInfo.tuitionNote,
    living_display: tInfo.livingDisplay,
    display: tInfo.display,
  };

  // Режим «Без сертификата»: оставляем вузы РФ/СНГ, Турции, Китая, Малайзии, Венгрии (Foundation / подготовительный факультет) и вузы без жёсткого IELTS >= 6.5
  if (noCert) {
    const cc = (r.country_code || '').toUpperCase();
    const foundationFriendly = ['RU', 'KZ', 'BY', 'KG', 'UZ', 'AZ', 'AM', 'TJ', 'TR', 'CN', 'MY', 'HU', 'PL', 'AE'].includes(cc)
      || /foundation|подготов|русск|russian|внутренн/i.test(`${r.instruction_language || ''} ${r.tuition_entry_details || ''} ${grantStr}`);
    const strictHighIelts = effReqIelts !== null && effReqIelts >= 6.5 && !foundationFriendly;
    const budgetOver = hasBudget && !hasFullGrant && effTuition > userBudget;

    if (strictHighIelts || budgetOver) {
      return {
        group: 'low',
        sortDiff: 99,
        tuition_info,
        admission_chance: {
          status: 'low',
          badge: strictHighIelts ? `Требуется IELTS ${effReqIelts}+` : 'Выше указанного бюджета',
          label: 'Нужен сертификат или выше бюджет',
        },
        grant_chance: { label: 'Грант: проверка по анкете', summary: grantSummary, highlight: false },
        reason: strictHighIelts ? `Вуз требует сертификат IELTS ${effReqIelts}+.` : `Контракт выше указанного бюджета.`,
      };
    }

    return {
      group: foundationFriendly ? 'high' : 'unknown',
      sortDiff: foundationFriendly ? 0 : 20,
      tuition_info,
      admission_chance: {
        status: 'high',
        badge: ['RU', 'KZ', 'BY', 'KG', 'UZ'].includes(cc) ? 'Без IELTS ✓ · Подходит' : 'Foundation ✓ · Подходит',
        label: 'Поступление без IELTS / через Foundation',
      },
      grant_chance: {
        label: hasFullGrant ? `Доступен полный грант (${r.scholarships_grants || '100%'})` : 'Обучение на контракте / грант по анкете',
        summary: grantSummary,
        highlight: hasFullGrant,
      },
      reason: 'Доступно поступление по внутренним экзаменам или через подготовительный год (Foundation).',
    };
  }

  // Строгая проверка минимального порога IELTS / TOEFL: если порог вуза выше балла пользователя -> скрываем (group: 'low')
  let diff = null;
  let scoreFailed = false;
  let matchChip = null;

  if (userIelts !== null) {
    const targetIelts = effReqIelts !== null ? effReqIelts : 6.0;
    diff = Number((userIelts - targetIelts).toFixed(2));
    if (effReqIelts !== null && userIelts < effReqIelts) {
      scoreFailed = true;
    } else {
      const shownIelts = effReqIelts !== null ? effReqIelts : userIelts;
      matchChip = `IELTS ${shownIelts} ✓ · Подходит`;
    }
  } else if (userToefl !== null) {
    const targetToefl = effReqToefl !== null ? effReqToefl : 78;
    diff = Number(((userToefl - targetToefl) / 15).toFixed(2));
    if (effReqToefl !== null && userToefl < effReqToefl) {
      scoreFailed = true;
    } else {
      const shownToefl = effReqToefl !== null ? effReqToefl : userToefl;
      matchChip = `TOEFL ${shownToefl}+ ✓ · Подходит`;
    }
  }

  // 1) Общая база OpenAlex без проверенных порогов IELTS — но с ориентиром по цене и фильтром по бюджету
  if (!isVerified) {
    if (hasBudget && effTuition > userBudget) {
      return {
        group: 'low',
        sortDiff: 99,
        tuition_info,
        admission_chance: {
          status: 'low',
          badge: 'Выше указанного бюджета',
          label: 'Требуется больший бюджет или грант',
        },
        grant_chance: {
          label: 'Грант: проверка по анкете',
          summary: tuitionShort,
          highlight: false,
        },
        reason: `Средняя стоимость обучения в стране (${tuitionShort}) выше указанного бюджета.`,
      };
    }
    return {
      group: 'unknown',
      sortDiff: 99,
      tuition_info,
      admission_chance: {
        status: hasScore ? 'high' : 'unknown',
        badge: matchChip || (hasAnyInput ? 'Требования уточняются' : 'Выберите IELTS/TOEFL для оценки'),
        label: 'IELTS и порог уточняются',
      },
      grant_chance: {
        label: 'Грант: проверка по анкете',
        summary: tuitionShort,
        highlight: false,
      },
      reason: 'Вуз из базы OpenAlex: точные требования IELTS и гранты уточняем по запросу.',
    };
  }

  // 2) Если ученик ещё не ввёл ни балл, ни GPA, ни бюджет
  if (!hasAnyInput) {
    const reqLabel = reqIelts !== null ? `Мин. IELTS ${r.min_ielts}` : (reqToefl !== null ? `TOEFL ${r.min_toefl_ibt}+` : 'Проверенный вуз');
    return {
      group: 'verified_idle',
      sortDiff: 0,
      tuition_info,
      admission_chance: {
        status: 'unknown',
        badge: reqLabel,
        label: reqLabel,
      },
      grant_chance: {
        label: hasFullGrant ? `Доступен полный грант (${r.scholarships_grants || '100%'})` : (hasDiscount ? 'Скидка за оценки: 10%–30%' : 'Обучение на контракте'),
        summary: grantSummary,
        highlight: hasFullGrant,
      },
      reason: `${reqLabel}. Выберите свой IELTS/TOEFL и бюджет, чтобы увидеть совпадение.`,
    };
  }

  const reqShort = effReqIelts !== null ? `IELTS ${effReqIelts}+` : (effReqToefl !== null ? `TOEFL ${effReqToefl}+` : 'по анкете');

  // Если минимальный порог IELTS/TOEFL выше балла пользователя — сразу в low (скрывается из выдачи)
  if (scoreFailed) {
    return {
      group: 'low',
      sortDiff: diff !== null ? Math.abs(diff) : 10,
      tuition_info,
      admission_chance: {
        status: 'low',
        badge: `Нужен ${reqShort}`,
        label: `Порог выше · ${reqShort}`,
      },
      grant_chance: {
        label: hasFullGrant ? `Грант (${r.scholarships_grants}) требует ${reqShort}` : 'Порог языка выше выбранного',
        summary: grantSummary,
        highlight: false,
      },
      reason: `Минимальный порог вуза (${reqShort}) выше выбранного результата сертификата.`,
    };
  }

  const gpaOk = !hasGpa || userGpa >= 4.0;
  const gpaBorder = hasGpa && userGpa >= 3.5 && userGpa < 4.0;
  const gpaLow = hasGpa && userGpa < 3.5;

  const budgetOk = !hasBudget || effTuition <= userBudget || hasFullGrant;
  const budgetNear = hasBudget && !hasFullGrant && effTuition > userBudget && effTuition <= userBudget * 1.15;
  const budgetWayOver = hasBudget && !hasFullGrant && effTuition > userBudget * 1.15;

  // HIGH: язык >= порога, GPA >= 4.0 (или не задан), бюджет ок или есть полный грант
  if ((diff === null || diff >= 0) && gpaOk && budgetOk) {
    const strongForGrant = (!hasGpa || userGpa >= 4.5) && (!hasScore || (userIelts !== null ? userIelts >= 6.0 : userToefl >= 80));
    const grantLabel = hasFullGrant
      ? (strongForGrant ? 'Шанс на полный грант: Высокий (GPA 4.5+ и IELTS 6.0+)' : `Доступен полный грант (${r.scholarships_grants})`)
      : (hasDiscount ? 'Скидка за оценки: 10%–30%' : 'Контракт укладывается в бюджет');
    return {
      group: 'high',
      sortDiff: diff !== null ? diff : 0,
      tuition_info,
      admission_chance: {
        status: 'high',
        badge: matchChip || (hasFullGrant ? 'Высокий шанс · Грант доступен' : 'Высокий шанс'),
        label: `Высокий · ${reqShort}`,
      },
      grant_chance: {
        label: grantLabel,
        summary: grantSummary,
        highlight: hasFullGrant || hasDiscount,
      },
      reason: `Подходите по требованиям (${reqShort}${hasGpa ? ', GPA ' + userGpa : ''}) и условиям финансирования.`,
    };
  }

  // MEDIUM: язык подходит, но бюджет чуть выше (+15%) или GPA 3.5–3.9
  if (!gpaLow && !budgetWayOver && (gpaBorder || budgetNear)) {
    const badge = matchChip || (gpaBorder ? 'Реальный шанс · Подтяните GPA' : 'Реальный шанс · Бюджет +15%');
    return {
      group: 'medium',
      sortDiff: diff !== null ? Math.abs(diff) : 0.3,
      tuition_info,
      admission_chance: { status: 'medium', badge, label: `Реальный · ${reqShort}` },
      grant_chance: {
        label: hasFullGrant ? `Возможен грант (${r.scholarships_grants})` : (hasDiscount ? 'Скидка за оценки: 10%–30%' : 'Частичные скидки по анкете'),
        summary: grantSummary,
        highlight: hasFullGrant || hasDiscount,
      },
      reason: `Языковой порог (${reqShort}) выполнен, контракт близок к выбранному бюджету.`,
    };
  }

  return {
    group: 'low',
    sortDiff: diff !== null ? Math.abs(diff) : 10,
    tuition_info,
    admission_chance: {
      status: 'low',
      badge: budgetWayOver ? 'Выше бюджета' : 'Низкий шанс',
      label: `Низкий · ${reqShort}`,
    },
    grant_chance: {
      label: hasFullGrant ? `Грант (${r.scholarships_grants}) требует выше баллы` : 'Полный грант маловероятен',
      summary: grantSummary,
      highlight: false,
    },
    reason: budgetWayOver ? `Контракт (${tuitionShort}) выше указанного бюджета.` : `Требуется более высокий GPA.`,
  };
}

// 5 направлений обучения для зарубежных вузов (аналог 5 кластеров ММТ).
const ABROAD_DIRECTIONS = {
  1: {
    name: 'IT, инженерия и техника',
    re: /\b(tech|technolog\w*|polytech\w*|politecnic\w*|engineer\w*|informat\w*|comput\w*|cyber\w*|mining|aviation|aerospace|transport|mit|eth|kaist|rwth|tum|itu|metu|caltech|satbayev|bauman)\b/i,
  },
  2: {
    name: 'Экономика и бизнес',
    re: /\b(econ\w*|busin\w*|financ\w*|manag\w*|commerc\w*|trade|bank\w*|account\w*|touris\w*|hospitality|market\w*|entrepreneur\w*|hse|lse|insead|hec|wharton|corvinus|plekhanov|sgh)\b/i,
  },
  3: {
    name: 'Медицина и биотех',
    re: /\b(medic\w*|health|biolog\w*|biomed\w*|biotech\w*|pharm\w*|dent\w*|nurs\w*|veterin\w*|clinic\w*|hospital|sechenov|pirogov|karolinska|johns\s+hopkins|charit\w*)\b/i,
  },
  4: {
    name: 'Гуманитарные науки и право',
    re: /\b(law|legal|jurid\w*|politic\w*|policy|diplom\w*|international\s+relations|public\s+admin\w*|govern\w*|social\s+scien\w*|sociol\w*|histor\w*|psycholog\w*|art|arts|linguist\w*|philolog\w*|pedagog\w*|educat\w*|humanit\w*|languag\w*|journal\w*|media|sciences\s+po|mgimo|kutafin)\b/i,
  },
  5: {
    name: 'Естественные науки',
    re: /\b(physic\w*|math\w*|chemist\w*|science|sciences|natur\w*|geolog\w*|geograph\w*|ecolog\w*|environ\w*|agricult\w*|agrar\w*|astron\w*|nuclear)\b/i,
  },
};

// Проверенные курируемые вузы и их подтверждённые направления (1..5).
const CURATED_DIRECTIONS = {
  'University of Warsaw': [1, 2, 3, 4],
  'Universiti Putra Malaysia': [1, 2, 5],
  'Middle East Technical University': [1, 2, 4],
  'Istanbul Technical University': [1],
  'Eötvös Loránd University': [1, 3, 4],
  'University of Debrecen': [1, 2, 3, 4, 5],
  'Al-Farabi Kazakh National University': [1, 2, 3, 4, 5],
  'Boğaziçi University': [1, 2, 3, 4],
  'Nazarbayev University': [1, 2, 3, 4, 5],
  "Taylor's University": [1, 2, 3, 4, 5],
  'Satbayev University': [1],
  'Asia Pacific University of Technology & Innovation': [1, 2],
};

// Возвращает 2 (профильный вуз), 1 (проверенный многопрофильный вуз), 0 (не подходит под направление).
function matchAbroadDirection(r, direction) {
  if (!direction || !ABROAD_DIRECTIONS[direction]) return 1;
  const hay = `${r.name || ''} ${r.tuition_entry_details || ''} ${r.scholarships_grants || ''}`;
  const exactRe = ABROAD_DIRECTIONS[direction].re;
  if (exactRe.test(hay)) return 2;

  const curated = CURATED_DIRECTIONS[r.name];
  if (curated) return curated.includes(direction) ? 2 : 0;

  // Многопрофильный проверенный вуз (например Harvard, Oxford, Toronto): подходит, если он не узкопрофильный по другому направлению
  const isVerified = r.min_ielts !== null || r.min_toefl_ibt !== null;
  if (isVerified) {
    const narrowOther = Object.entries(ABROAD_DIRECTIONS)
      .some(([k, cfg]) => Number(k) !== direction && cfg.re.test(r.name || ''));
    if (!narrowOther) return 1;
  }
  return 0;
}

const REGION_GROUP_CODES = {
  us_ca: ['US', 'CA'],
  eu:    ['GB', 'DE', 'FR', 'CH', 'NL', 'IT', 'ES', 'SE', 'PL', 'HU', 'AT', 'BE', 'CZ', 'FI', 'NO', 'DK', 'IE', 'PT'],
  us_eu: ['US', 'CA', 'GB', 'DE', 'FR', 'CH', 'NL', 'IT', 'ES', 'SE', 'PL', 'HU', 'AT', 'BE', 'CZ', 'FI', 'NO', 'DK', 'IE', 'PT'],
  cis:   ['RU', 'KZ', 'BY', 'UZ', 'KG', 'AZ', 'AM', 'GE', 'TJ'],
  asia:  ['CN', 'JP', 'KR', 'SG', 'MY', 'HK', 'TW', 'TR', 'AE', 'QA', 'IN', 'TH'],
};

function apiAbroadSearch(res, params) {
  const limit = Math.min(50, Math.max(1, Number(params.get('limit')) || 20));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const country = (params.get('country') || '').trim();
  const regionGroup = (params.get('region_group') || '').trim();
  const type = (params.get('type') || '').trim();
  const search = (params.get('query') || params.get('q') || '').trim();
  const rawDir = toNumber(params.get('direction'));
  const direction = rawDir !== null && rawDir >= 1 && rawDir <= 5 && Number.isInteger(rawDir) ? rawDir : null;
  const userIelts = toNumber(params.get('ielts'));
  const userToefl = toNumber(params.get('toefl'));
  const noCert = params.get('no_cert') === '1' || params.get('no_cert') === 'true';
  const userGpa = toNumber(params.get('gpa'));
  const userBudget = toNumber(params.get('budget'));
  const showAll = params.get('show_all') === '1' || params.get('show_all') === 'true';

  const where = [];
  const args = [];
  if (country) { where.push('country = ?'); args.push(country); logEvent('country_search', country); }
  else if (REGION_GROUP_CODES[regionGroup]) {
    const codes = REGION_GROUP_CODES[regionGroup];
    where.push(`country_code IN (${codes.map(() => '?').join(',')})`);
    args.push(...codes);
  }
  if (type === 'University' || type === 'College') { where.push('institution_type = ?'); args.push(type); }
  if (search) {
    where.push('(name LIKE ? COLLATE NOCASE OR city LIKE ? COLLATE NOCASE OR country LIKE ? COLLATE NOCASE)');
    args.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const ctx = { userIelts, userToefl, noCert, userGpa, userBudget };
  const hasAnyInput = userIelts !== null || userToefl !== null || noCert || userGpa !== null || (userBudget !== null && userBudget >= 0);

  // Быстрый путь без параметров оценки и без фильтра по направлению: прямая SQL-пагинация
  if (!hasAnyInput && !direction) {
    const offset = (page - 1) * limit;
    const total = db.prepare(`SELECT COUNT(*) AS n FROM world_institutions ${clause}`).get(...args).n;
    const rows = db.prepare(
      `SELECT openalex_id, ror_id, name, institution_type, country_code, country, city,
              official_url, research_works_count, cited_by_count,
              global_ranking, instruction_language, min_ielts, min_toefl_ibt,
              base_tuition_usd, tuition_entry_details, scholarships_grants
         FROM world_institutions ${clause}
        ORDER BY CASE WHEN min_ielts IS NOT NULL OR min_toefl_ibt IS NOT NULL THEN 0 ELSE 1 END,
                 research_works_count DESC, name ASC
        LIMIT ? OFFSET ?`
    ).all(...args, limit, offset);

    const results = rows.map((r) => {
      const ev = evaluateAbroadInstitution(r, ctx);
      const ref2026 = ABROAD_UNI_PRICES_2026[r.openalex_id];
      return {
        ...r,
        min_ielts: r.min_ielts || ref2026?.ielts || null,
        scholarships_grants: r.scholarships_grants || ref2026?.grants || null,
        tuition_info: ev.tuition_info,
        admission_chance: ev.admission_chance,
        grant_chance: ev.grant_chance,
        reason: ev.reason,
      };
    });
    return sendJson(res, 200, {
      total, hiddenCount: 0, page, limit, direction: null,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      results,
    });
  }

  // Полное ранжирование (с учётом направления 1..5 и 4 групп high -> medium -> unknown -> low)
  const allRows = db.prepare(
    `SELECT openalex_id, ror_id, name, institution_type, country_code, country, city,
            official_url, research_works_count, cited_by_count,
            global_ranking, instruction_language, min_ielts, min_toefl_ibt,
            base_tuition_usd, tuition_entry_details, scholarships_grants
       FROM world_institutions ${clause}`
  ).all(...args);

  const buckets = { high: [], medium: [], unknown: [], low: [] };
  for (const r of allRows) {
    const dirRank = matchAbroadDirection(r, direction);
    if (direction && dirRank === 0) continue;
    const ev = evaluateAbroadInstitution(r, ctx);
    const ref2026 = ABROAD_UNI_PRICES_2026[r.openalex_id];
    const enriched = {
      ...r,
      min_ielts: r.min_ielts || ref2026?.ielts || null,
      scholarships_grants: r.scholarships_grants || ref2026?.grants || null,
      _diff: ev.sortDiff,
      _dirRank: dirRank,
      _verified: (r.min_ielts !== null || r.min_toefl_ibt !== null || Boolean(ref2026)) ? 1 : 0,
      tuition_info: ev.tuition_info,
      admission_chance: ev.admission_chance,
      grant_chance: ev.grant_chance,
      reason: ev.reason,
    };
    const key = ev.group === 'verified_idle' ? 'high' : ev.group;
    buckets[key].push(enriched);
  }

  const cmp = (a, b) =>
    b._verified - a._verified ||
    b._dirRank - a._dirRank ||
    a._diff - b._diff ||
    b.research_works_count - a.research_works_count;

  buckets.high.sort(cmp);
  buckets.medium.sort(cmp);
  buckets.unknown.sort(cmp);
  buckets.low.sort(cmp);

  const combined = (showAll || !hasAnyInput)
    ? [...buckets.high, ...buckets.medium, ...buckets.unknown, ...buckets.low]
    : [...buckets.high, ...buckets.medium, ...buckets.unknown];

  const total = combined.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;

  sendJson(res, 200, {
    total,
    direction,
    hiddenCount: (showAll || !hasAnyInput) ? 0 : buckets.low.length,
    counts: {
      high: buckets.high.length,
      medium: buckets.medium.length,
      unknown: buckets.unknown.length,
      low: buckets.low.length,
    },
    page: safePage,
    limit,
    totalPages,
    results: combined.slice(start, start + limit).map(({ _diff, _dirRank, _verified, ...rest }) => rest),
  });
}

// Простое ограничение частоты заявок с одного адреса.
const leadHits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const hits = (leadHits.get(ip) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  leadHits.set(ip, hits);
  return hits.length > 5;
}

function validateLead(d) {
  const errors = {};
  const certificate = ['IELTS', 'TOEFL', 'NONE'].includes(d.certificate) ? d.certificate : null;
  if (!certificate) errors.certificate = 'Выберите сертификат или «Нет сертификата».';

  let certificateScore = null;
  if (certificate === 'IELTS') {
    certificateScore = toNumber(d.certificate_score);
    if (certificateScore === null || certificateScore < 0 || certificateScore > 9 || (certificateScore * 2) % 1 !== 0) {
      errors.certificate_score = 'Балл IELTS — от 0 до 9 с шагом 0,5.';
    }
  } else if (certificate === 'TOEFL') {
    certificateScore = toNumber(d.certificate_score);
    if (certificateScore === null || certificateScore < 0 || certificateScore > 120 || !Number.isInteger(certificateScore)) {
      errors.certificate_score = 'Балл TOEFL iBT — целое число от 0 до 120.';
    }
  }

  const gpa = toNumber(d.gpa);
  if (gpa === null || gpa < 1 || gpa > 5) errors.gpa = 'Средний балл аттестата — число от 1 до 5.';

  const region = REGIONS.includes(d.region) ? d.region : null;
  if (!region) errors.region = 'Выберите регион из списка.';

  const budget = toNumber(d.budget_usd);
  if (budget === null || budget < 0 || budget > 1_000_000 || !Number.isInteger(budget)) {
    errors.budget_usd = 'Введите бюджет целым числом в долларах.';
  }

  const name = String(d.name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 100) errors.name = 'Введите имя (от 2 до 100 символов).';

  const phone = String(d.phone || '').trim();
  const digits = phone.replace(/\D/g, '');
  if (!/^[+\d\s()-]+$/.test(phone) || digits.length < 9 || digits.length > 15) {
    errors.phone = 'Введите номер телефона, например +992 900 00 00 00.';
  }

  const messenger = ['Telegram', 'WhatsApp'].includes(d.messenger) ? d.messenger : null;
  if (!messenger) errors.messenger = 'Выберите, где с вами связаться.';

  const targetUniversity = String(d.target_university || '').trim().replace(/\s+/g, ' ').slice(0, 200);

  return {
    errors,
    lead: { certificate, certificateScore, gpa, region, budget, name, phone, messenger, targetUniversity },
  };
}

// Соответствие регионов анкеты ISO-кодам стран в world_institutions (для автоподбора).
const REGION_COUNTRIES = {
  'Европа': ['DE', 'FR', 'IT', 'ES', 'NL', 'PL', 'CZ', 'AT', 'SE', 'CH', 'HU', 'FI', 'BE', 'NO'],
  'Великобритания': ['GB'],
  'США и Канада': ['US', 'CA'],
  'Россия и страны СНГ': ['RU', 'KZ', 'BY', 'UZ', 'KG', 'AM', 'AZ'],
  'Турция': ['TR'],
  'Китай, Корея, Япония': ['CN', 'KR', 'JP'],
  'Малайзия и Юго-Восточная Азия': ['MY', 'SG', 'TH', 'ID', 'VN', 'PH'],
  'ОАЭ и Ближний Восток': ['AE', 'SA', 'QA', 'IL', 'JO'],
};

function autoMatchWorldInstitutions(lead) {
  const codes = REGION_COUNTRIES[lead.region] || null;
  if (codes && codes.length) {
    const placeholders = codes.map(() => '?').join(',');
    return db.prepare(
      `SELECT openalex_id, name, institution_type, country, city, official_url,
              min_ielts, base_tuition_usd, research_works_count
         FROM world_institutions
        WHERE country_code IN (${placeholders})
        ORDER BY research_works_count DESC
        LIMIT 5`
    ).all(...codes);
  }
  return db.prepare(
    `SELECT openalex_id, name, institution_type, country, city, official_url,
            min_ielts, base_tuition_usd, research_works_count
       FROM world_institutions
      ORDER BY research_works_count DESC
      LIMIT 5`
  ).all();
}

function escapeHtmlTg(val) {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  if (/^(nan|none|null|undefined)$/i.test(s)) return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendTelegramMessage(chatId, text, replyMarkup = null, parseMode = null) {
  if (!BOT_TOKEN || !chatId) return null;
  const body = { chat_id: chatId, text, disable_web_page_preview: true };
  if (parseMode) body.parse_mode = parseMode;
  if (replyMarkup) body.reply_markup = replyMarkup;
  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const payload = await r.json().catch(() => ({}));
    if (!r.ok || !payload.ok) {
      console.error('Telegram:', r.status, JSON.stringify(payload));
      return null;
    }
    return payload.result?.message_id || true;
  } catch (e) {
    console.error('Telegram:', e.message);
    return null;
  }
}

async function notifyPartnerChannel(id, l) {
  const targetChat = PARTNER_CHANNEL_ID || ADMIN_CHAT_ID;
  if (!BOT_TOKEN || !targetChat) return null;
  const cert = l.certificate === 'NONE' ? 'Нет' : `${l.certificate} ${l.certificateScore}`;
  const lines = [
    `НОВЫЙ ЛИД #${id} · Studex (За рубежом)`,
    `Имя: ${l.name}`,
    `Контакт: ${l.phone} (${l.messenger})`,
    `Сертификат: ${cert}`,
    `GPA аттестата: ${l.gpa}`,
    `Регион: ${l.region}`,
    `Бюджет / год: ${l.budget} USD`,
  ];
  if (l.targetUniversity) lines.push(`Интересующий вуз: ${l.targetUniversity}`);
  return sendTelegramMessage(targetChat, lines.join('\n'), {
    inline_keyboard: [[
      { text: 'Забрать лид в работу', callback_data: `claim_lead:${id}` },
    ]],
  });
}

async function apiLead(req, res) {
  const ip = getClientIp(req);
  let data;
  try {
    data = JSON.parse(await readBody(req));
  } catch (e) {
    if (e?.message === 'too_large') return sendJson(res, 413, { error: 'Слишком большой запрос (максимум 50 КБ).' });
    return sendJson(res, 400, { error: 'Неверный формат заявки.' });
  }
  // Скрытое поле-ловушка для ботов.
  if (data.website) return sendJson(res, 200, { ok: true, matches: [] });
  if (limitLeads(ip)) return sendJson(res, 429, { error: 'Слишком много заявок (лимит 10 в минуту). Попробуйте чуть позже.' });

  const { errors, lead } = validateLead(data);
  if (Object.keys(errors).length) return sendJson(res, 400, { error: 'Проверьте поля анкеты.', fields: errors });

  const { lastInsertRowid } = q.insertLead.run(
    lead.certificate, lead.certificateScore, lead.gpa, lead.region,
    lead.budget, lead.name, lead.phone, lead.messenger, lead.targetUniversity,
  );
  const id = Number(lastInsertRowid);
  const matches = autoMatchWorldInstitutions(lead);
  const msgId = await notifyPartnerChannel(id, lead);
  if (msgId) q.markSent.run(typeof msgId === 'number' ? msgId : null, id);
  sendJson(res, 201, { ok: true, id, matches });
}

// ---------- Сохранённые программы (Mini App <-> Telegram-бот) ----------
function parseTgId(raw) {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function apiGetSaved(res, params) {
  const tgId = parseTgId(params.get('telegram_id'));
  if (!tgId) return sendJson(res, 400, { error: 'Нужен telegram_id.' });
  sendJson(res, 200, { items: q.getSaved.all(tgId) });
}

async function apiAddSaved(req, res) {
  let d;
  try { d = JSON.parse(await readBody(req)); } catch (e) {
    if (e?.message === 'too_large') return sendJson(res, 413, { error: 'Слишком большой запрос (максимум 50 КБ).' });
    return sendJson(res, 400, { error: 'Неверный JSON.' });
  }
  const tgId = parseTgId(d.telegram_id);
  const itemType = d.item_type === 'mmt' || d.item_type === 'abroad' ? d.item_type : null;
  const itemId = String(d.item_id || '').trim();
  const title = String(d.title || '').trim().slice(0, 200);
  const institution = String(d.institution || '').trim().slice(0, 250);
  const priceInfo = String(d.price_info || '').trim().slice(0, 120);
  const username = String(d.username || '').trim().slice(0, 64);
  if (!tgId || !itemType || !itemId || !title || !institution) {
    return sendJson(res, 400, { error: 'Заполните обязательные поля сохранения.' });
  }
  q.upsertSaved.run(tgId, username, itemType, itemId, title, institution, priceInfo);
  sendJson(res, 200, { ok: true, items: q.getSaved.all(tgId) });
}

function apiDeleteSaved(res, params) {
  const tgId = parseTgId(params.get('telegram_id'));
  const itemType = params.get('item_type');
  const itemId = (params.get('item_id') || '').trim();
  if (!tgId || !itemType || !itemId) return sendJson(res, 400, { error: 'Неверные параметры удаления.' });
  q.deleteSaved.run(tgId, itemType, itemId);
  sendJson(res, 200, { ok: true, items: q.getSaved.all(tgId) });
}

function shortTjUni(uni) {
  const map = [
    ['Донишгоҳи миллии Тоҷикистон', 'ТНУ'],
    ['Донишгоҳи давлатии тиббии Тоҷикистон', 'ТГМУ'],
    ['Донишгоҳи давлатии тиббии Хатлон', 'ХГМУ'],
    ['Донишгоҳи техникии Тоҷикистон', 'ТТУ'],
    ['Донишгоҳи (славянии) Россия ва Тоҷикистон', 'РТСУ'],
    ['Донишгоҳи технологии Тоҷикистон', 'ТУТ'],
    ['Донишгоҳи давлатии омӯзгории Тоҷикистон', 'ТГПУ'],
    ['Донишгоҳи аграрии Тоҷикистон', 'ТАУ'],
    ['Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон', 'ТГФЭУ'],
    ['Донишгоҳи давлатии тиҷорати Тоҷикистон', 'ТГУК'],
    ['Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон', 'МУТПТ'],
    ['Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон', 'ТГИЯ'],
    ['Академияи идоракунии давлатии', 'АГУ'],
    ['Донишгоҳи Осиёи Марказӣ', 'УЦА'],
    ['Донишгоҳи давлатии Хуҷанд', 'ХГУ'],
    ['Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон', 'ТГУПБП'],
    ['Донишгоҳи давлатии Бохтар', 'БГУ'],
    ['Донишгоҳи давлатии Кӯлоб', 'КГУ'],
    ['Донишгоҳи давлатии Данғара', 'ДГУ'],
    ['Донишгоҳи давлатии Хоруғ', 'ХорГУ'],
    ['Донишкадаи политехникии', 'ХПИТТУ'],
    ['Ломоносов', 'МГУ Душанбе'],
    ['МИСиС', 'МИСиС'],
    ['энергетикии Москва', 'МЭИ Душанбе'],
  ];
  for (const [needle, abbr] of map) {
    if (uni.toLowerCase().includes(needle.toLowerCase())) return abbr;
  }
  return uni.split(/\s+/).slice(0, 2).join(' ').slice(0, 14);
}

async function apiSyncSavedTelegram(req, res) {
  if (limitShpar(getClientIp(req))) {
    return sendJson(res, 429, { error: 'Слишком много запросов (лимит 10 в минуту). Подождите минуту.' });
  }
  let d;
  try { d = JSON.parse(await readBody(req, 40_000)); } catch (e) {
    if (e?.message === 'too_large') return sendJson(res, 413, { error: 'Слишком большой запрос (максимум 50 КБ).' });
    return sendJson(res, 400, { error: 'Неверный JSON.' });
  }
  const tgId = parseTgId(d.telegram_id);
  if (!tgId) {
    const botRef = BOT_USERNAME ? `@${BOT_USERNAME}` : 'Telegram-бота Studex';
    return sendJson(res, 400, { error: `Откройте Studex внутри ${botRef}, чтобы синхронизировать список.` });
  }
  const username = String(d.username || '').trim().slice(0, 64);
  const rawItems = Array.isArray(d.items) ? d.items : [];
  let mmtCount = 0;

  for (const it of rawItems) {
    const itemType = it.item_type === 'abroad' ? 'abroad' : 'mmt';
    if (itemType === 'mmt') {
      if (mmtCount >= 12) continue;
      mmtCount += 1;
    }
    const itemId = String(it.item_id || '').trim();
    const title = String(it.title || '').trim().slice(0, 200);
    const institution = String(it.institution || '').trim().slice(0, 250);
    const priceInfo = String(it.price_info || '').trim().slice(0, 120);
    if (itemId && title && institution) {
      q.upsertSaved.run(tgId, username, itemType, itemId, title, institution, priceInfo);
    }
  }

  const saved = q.getSaved.all(tgId);
  if (saved.length === 0) {
    return sendJson(res, 400, { error: 'Шпаргалка пуста. Сначала добавьте хотя бы 1 позицию.' });
  }

  const mmtRows = saved.filter((r) => r.item_type === 'mmt').slice(0, 12);
  const abroadRows = saved.filter((r) => r.item_type === 'abroad');
  const ordered = [...mmtRows, ...abroadRows];
  const total = ordered.length;
  const first = ordered[0];
  const prevIdx = (total - 1) % total;
  const nextIdx = total > 1 ? 1 : 0;

  let cardText = '';
  const inline_keyboard = [
    [
      { text: '←', callback_data: `shpar:${prevIdx}` },
      { text: `1 / ${total}`, callback_data: 'noop' },
      { text: '→', callback_data: `shpar:${nextIdx}` },
    ],
  ];

  if (first.item_type === 'mmt') {
    const info = q.mmtContact.get(first.item_id);
    const uni = info?.university || first.institution;
    const spec = info?.specialty || first.title;
    const code = info?.code || first.item_id;
    const cluster = info?.cluster || 1;
    const level = info?.level || 'ВУЗ';
    const isBudget = info?.tuition_type === 'budget';
    const payStr = isBudget
      ? 'Бюджет · 0 сомони/год'
      : (info?.price_tjs ? `Договор · ${Number(info.price_tjs).toLocaleString('ru-RU')} сомони/год` : (first.price_info || 'Договор · уточняется'));
    const seatsTxt = info?.vacant_seats ? `${info.vacant_seats} мест` : 'по квоте';
    const lines = [
      `<b>[1 / ${total}] ${escapeHtmlTg(spec)}</b>`,
      `Код: <code>${escapeHtmlTg(code)}</code> · Кластер ${escapeHtmlTg(cluster)} · ${escapeHtmlTg(level)}`,
      '',
      `▪ <b>Вуз:</b> ${escapeHtmlTg(shortTjUni(uni))}`,
      `▪ <b>Оплата:</b> ${escapeHtmlTg(payStr)}`,
      `▪ <b>Места:</b> ${escapeHtmlTg(seatsTxt)}`,
    ];
    const cParts = [];
    if (info?.inst_address) cParts.push(`Адрес: ${escapeHtmlTg(info.inst_address)}`);
    if (info?.inst_phone) cParts.push(`Тел.: ${escapeHtmlTg(info.inst_phone)}`);
    if (cParts.length) {
      lines.push('');
      lines.push(`<blockquote>${cParts.join(' · ')}</blockquote>`);
    }
    cardText = lines.join('\n');
    inline_keyboard.push([
      { text: 'Подробнее о вузе', callback_data: `uni_detail:${first.item_id}:s:0` },
      { text: 'Похожие (3)', callback_data: `sim:${first.item_id}:s:0` },
    ]);
  } else {
    const w = q.abroadById.get(first.item_id);
    const name = w?.name || first.title;
    const loc = w ? [w.country, w.city].filter(Boolean).join(', ') : first.institution;
    cardText = [
      `<b>[1 / ${total}] ${escapeHtmlTg(name)}</b>`,
      `${escapeHtmlTg(loc)}`,
      '',
      `▪ <b>Категория:</b> ${escapeHtmlTg(first.price_info || 'Международный университет')}`,
    ].join('\n');
    if (w?.official_url) {
      inline_keyboard.push([{ text: 'Официальный сайт ↗', url: w.official_url }]);
    }
  }

  inline_keyboard.push([
    { text: 'Удалить из списка', callback_data: `del_idx:${first.id}:0` },
    { text: 'Сводка таблицей', callback_data: 'shpar_table' },
  ]);

  const sent = await sendTelegramMessage(tgId, cardText, { inline_keyboard }, 'HTML');
  sendJson(res, 200, { ok: true, count: saved.length, mmtCount: mmtRows.length, abroadCount: abroadRows.length, telegramSent: Boolean(sent) });
}

function generateDraftToken() {
  const rnd = crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, '').toLowerCase();
  return 's_' + rnd.slice(0, 8);
}

async function apiCreateShparLink(req, res) {
  if (limitShpar(getClientIp(req))) {
    return sendJson(res, 429, { error: 'Слишком много запросов (лимит 10 в минуту). Подождите минуту.' });
  }
  let d;
  try { d = JSON.parse(await readBody(req, 50_000)); } catch (e) {
    if (e?.message === 'too_large') return sendJson(res, 413, { error: 'Слишком большой запрос (максимум 50 КБ).' });
    return sendJson(res, 400, { error: 'Неверный формат данных.' });
  }
  const rawItems = Array.isArray(d.items) ? d.items : [];
  const rawNtc = Array.isArray(d.ntc_items) ? d.ntc_items : [];
  const rawWorld = Array.isArray(d.world_items) ? d.world_items : [];
  const combined = rawItems.length
    ? rawItems
    : [
        ...rawNtc.map((it) => ({ ...it, item_type: 'mmt' })),
        ...rawWorld.map((it) => ({ ...it, item_type: 'abroad' })),
      ];
  const clean = [];
  const cleanNtc = [];
  const cleanWorld = [];
  let mmtCount = 0;

  for (const it of combined) {
    const itemType = (it.item_type === 'abroad' || it.category === 'world') ? 'abroad' : 'mmt';
    if (itemType === 'mmt') {
      if (mmtCount >= 12) continue;
      mmtCount += 1;
    }
    const itemId = String(it.item_id || it.combo_id || it.openalex_id || it.id || '').trim() || `item_${clean.length + 1}`;
    const title = String(it.title || it.specialty || it.name_ru || it.name || '').trim().slice(0, 200);
    const institution = String(it.institution || it.university || it.subtitle || it.country || '').trim().slice(0, 250) || 'Studex';
    const priceInfo = String(it.price_info || it.meta || it.price_display || '').trim().slice(0, 120);
    if (title) {
      const rec = { item_type: itemType, item_id: itemId, title, institution, price_info: priceInfo };
      clean.push(rec);
      if (itemType === 'mmt') cleanNtc.push(rec);
      else cleanWorld.push(rec);
    }
  }

  if (clean.length === 0) {
    return sendJson(res, 400, { error: 'Шпаргалка пуста. Сначала добавьте хотя бы 1 программу или вуз.' });
  }
  const activeBotUsername = BOT_USERNAME || 'Stud3x_bot';

  const rawUtm = (d.utm && typeof d.utm === 'object') ? d.utm : {};
  const cleanUtm = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const v = String(rawUtm[k] || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
    if (v) cleanUtm[k] = v;
  }

  let token = '';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateDraftToken();
    try {
      q.insertDraft.run(
        candidate,
        JSON.stringify(clean),
        JSON.stringify(cleanNtc),
        JSON.stringify(cleanWorld),
        JSON.stringify(cleanUtm),
      );
      token = candidate;
      break;
    } catch { /* коллизия — пробуем другой токен */ }
  }
  if (!token) return sendJson(res, 500, { error: 'Не удалось создать ссылку. Попробуйте ещё раз.' });

  const deepLink = `https://t.me/${activeBotUsername}?start=${token}`;
  sendJson(res, 201, {
    ok: true,
    token,
    url: deepLink,
    deep_link: deepLink,
    count: clean.length,
    ntc_count: cleanNtc.length,
    world_count: cleanWorld.length,
  });
}

function apiBotStatus(res) {
  sendJson(res, 200, {
    ok: true,
    bot_configured: Boolean(BOT_TOKEN),
    bot_username: BOT_USERNAME || 'Stud3x_bot',
  });
}

// ---------- Защищённая админ-панель /admin/stats ----------
function checkAdminAuth(req, params) {
  if (!ADMIN_PASSWORD) return false;
  if (params.get('key') === ADMIN_PASSWORD) return true;
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Basic ')) {
    const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
    const pass = decoded.includes(':') ? decoded.split(':').slice(1).join(':') : decoded;
    if (pass === ADMIN_PASSWORD) return true;
  }
  return false;
}

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function apiAdminStats(req, res, params) {
  if (!checkAdminAuth(req, params)) {
    res.writeHead(401, {
      'WWW-Authenticate': 'Basic realm="Studex Admin Stats"',
      'Content-Type': 'text/plain; charset=utf-8',
    });
    return res.end('Требуется пароль администратора (ADMIN_PASSWORD).');
  }

  const stats = {
    visits: db.prepare("SELECT COUNT(*) AS n FROM site_events WHERE event_type = 'visit'").get().n,
    uniqueTelegramUsers: db.prepare('SELECT COUNT(DISTINCT telegram_id) AS n FROM user_saved_programs').get().n,
    savedTotal: db.prepare('SELECT COUNT(*) AS n FROM user_saved_programs').get().n,
    topClusters: db.prepare(
      `SELECT value AS cluster, COUNT(*) AS n FROM site_events
        WHERE event_type = 'cluster_search' AND value <> ''
        GROUP BY value ORDER BY n DESC LIMIT 5`
    ).all(),
    topCountries: db.prepare(
      `SELECT value AS country, COUNT(*) AS n FROM site_events
        WHERE event_type = 'country_search' AND value <> ''
        GROUP BY value ORDER BY n DESC LIMIT 10`
    ).all(),
    leadsTotal: db.prepare('SELECT COUNT(*) AS n FROM abroad_leads').get().n,
    leadsNew: db.prepare("SELECT COUNT(*) AS n FROM abroad_leads WHERE status = 'new'").get().n,
    leadsClaimed: db.prepare("SELECT COUNT(*) AS n FROM abroad_leads WHERE status = 'claimed'").get().n,
    byPartner: db.prepare(
      `SELECT claimed_by_username AS partner, COUNT(*) AS n FROM abroad_leads
        WHERE status = 'claimed' AND claimed_by_username <> ''
        GROUP BY claimed_by_username ORDER BY n DESC`
    ).all(),
  };

  if (params.get('format') === 'json' || (req.headers.accept || '').includes('application/json')) {
    return sendJson(res, 200, stats);
  }

  const listRows = (arr, k, empty) => (arr.length
    ? arr.map((r) => `<tr><td>${escHtml(r[k])}</td><td>${r.n}</td></tr>`).join('')
    : `<tr><td colspan="2">${empty}</td></tr>`);

  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Studex · Админ-статистика</title>
<style>
  body{margin:0;padding:24px;background:#0B0B0B;color:#F4F1EA;font-family:Arial,sans-serif}
  .wrap{max-width:900px;margin:0 auto}
  h1,h2{text-transform:uppercase;letter-spacing:.04em}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin:18px 0}
  .card{background:#141414;border:3px solid #F4F1EA;box-shadow:6px 6px 0 #FF5B1F;padding:14px}
  .val{font-size:2rem;font-weight:800;color:#FF5B1F}
  table{width:100%;border-collapse:collapse;margin:10px 0 24px;background:#141414;border:3px solid #F4F1EA}
  th,td{padding:10px 12px;border-bottom:2px solid #2C2B28;text-align:left}
  th{color:#B5B0A4;text-transform:uppercase;font-size:.8rem}
</style></head><body><div class="wrap">
  <h1>Studex · Сводная статистика</h1>
  <div class="grid">
    <div class="card"><div>Заходов на сайт</div><div class="val">${stats.visits}</div></div>
    <div class="card"><div>Telegram-пользователей</div><div class="val">${stats.uniqueTelegramUsers}</div></div>
    <div class="card"><div>Сохранённых программ</div><div class="val">${stats.savedTotal}</div></div>
    <div class="card"><div>Лидов всего</div><div class="val">${stats.leadsTotal}</div></div>
    <div class="card"><div>Лидов в работе</div><div class="val">${stats.leadsClaimed}</div></div>
    <div class="card"><div>Новых лидов</div><div class="val">${stats.leadsNew}</div></div>
  </div>
  <h2>Популярные кластеры ММТ</h2>
  <table><tr><th>Кластер</th><th>Поисков</th></tr>${listRows(stats.topClusters, 'cluster', 'Нет данных')}</table>
  <h2>Популярные страны (За рубежом)</h2>
  <table><tr><th>Страна</th><th>Поисков</th></tr>${listRows(stats.topCountries, 'country', 'Нет данных')}</table>
  <h2>Лиды по партнёрам</h2>
  <table><tr><th>Партнёр</th><th>Забрано лидов</th></tr>${listRows(stats.byPartner, 'partner', 'Пока никто не забрал')}</table>
</div></body></html>`;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

// ---------- Статика ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};
const PUBLIC = path.join(ROOT, 'public');

function serveStatic(res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Некорректный путь');
  }
  // Блокируем доступ к скрытым файлам (.env, .git/*) и любым путям вне public/
  const segments = decoded.split(/[\\/]+/).filter(Boolean);
  if (segments.some((seg) => seg.startsWith('.') || seg === '..')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Доступ запрещён');
  }
  const rel = pathname === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const file = path.resolve(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Доступ запрещён');
  }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не найдено'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });
    res.end(buf);
  });
}

// ---------- Маршруты ----------
const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  try {
    const url = new URL(req.url, 'http://localhost');
    // Предварительная проверка размера тела входящего POST/PUT запроса (лимит 50 KB)
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      const cl = Number(req.headers['content-length']);
      if (Number.isFinite(cl) && cl > MAX_BODY_BYTES) {
        req.resume();
        return sendJson(res, 413, { error: 'Слишком большой запрос (максимум 50 КБ).' });
      }
    }
    if (url.pathname.startsWith('/api/')) {
      const corsOk = applyCors(req, res);
      if (req.method === 'OPTIONS') {
        res.writeHead(corsOk ? 204 : 403);
        return res.end();
      }
      if (!corsOk) return sendJson(res, 403, { error: 'Origin не разрешён политикой CORS.' });
      if (limitApi(getClientIp(req))) {
        res.setHeader('Retry-After', '60');
        return sendJson(res, 429, { error: 'Слишком много запросов. Подождите минуту.' });
      }
    }
    if (req.method === 'GET' && url.pathname === '/analytics-config.js') {
      const ymSafe = /^\d+$/.test(YANDEX_METRIKA_ID) ? Number(YANDEX_METRIKA_ID) : null;
      const gaSafe = /^G-[A-Z0-9]+$/.test(GA4_MEASUREMENT_ID) ? GA4_MEASUREMENT_ID : '';
      const metaSafe = /^\d+$/.test(META_PIXEL_ID) ? META_PIXEL_ID : '';
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      });
      return res.end(`window.STUDEX_ANALYTICS=${JSON.stringify({ ymId: ymSafe, ga4Id: gaSafe, metaPixelId: metaSafe })};\n`);
    }
    if (req.method === 'GET' && url.pathname === '/api/stats') return apiStats(res, url.searchParams);
    if (req.method === 'GET' && url.pathname === '/api/specialties') return apiSearch(res, url.searchParams);
    if (req.method === 'GET' && (url.pathname === '/api/abroad/search' || url.pathname === '/api/world-institutions')) {
      return apiAbroadSearch(res, url.searchParams);
    }
    if (req.method === 'GET' && url.pathname === '/api/saved') return apiGetSaved(res, url.searchParams);
    if (req.method === 'POST' && url.pathname === '/api/saved') return await apiAddSaved(req, res);
    if (req.method === 'DELETE' && url.pathname === '/api/saved') return apiDeleteSaved(res, url.searchParams);
    if (req.method === 'POST' && url.pathname === '/api/saved/sync-telegram') return await apiSyncSavedTelegram(req, res);
    if (req.method === 'POST' && url.pathname === '/api/track') return await apiTrack(req, res);
    if (req.method === 'POST' && url.pathname === '/api/track-visit') return await apiTrackVisit(req, res);
    if (req.method === 'GET' && url.pathname === '/api/bot/status') return apiBotStatus(res);
    if (req.method === 'POST' && url.pathname === '/api/shpar/create-link') return await apiCreateShparLink(req, res);
    if (req.method === 'POST' && (url.pathname === '/api/abroad-leads' || url.pathname === '/api/abroad/lead')) return await apiLead(req, res);
    if (req.method === 'GET' && url.pathname === '/admin/stats') return apiAdminStats(req, res, url.searchParams);
    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'Не найдено' });
    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, url.pathname);
    res.writeHead(405); res.end();
  } catch (e) {
    console.error(e);
    if (!res.headersSent) sendJson(res, 500, { error: 'Ошибка сервера. Попробуйте ещё раз.' });
  }
});

server.listen(PORT, () => {
  console.log(`Навигатор поступления: http://localhost:${PORT}`);
  console.log(`База: ${DB_PATH} (специальностей: ${q.count.get().n})`);
  if (!BOT_TOKEN || !ADMIN_CHAT_ID) console.log('Внимание: BOT_TOKEN / ADMIN_CHAT_ID не заданы — заявки сохраняются без уведомления.');
  console.log(`TG_TOKEN_SET: ${Boolean(TG_BOT_TOKEN)} (len=${TG_BOT_TOKEN.length})`);
  console.log(`TG_CHAT_ID_SET: ${Boolean(TG_ADMIN_CHAT_ID)} (chat_id=${TG_ADMIN_CHAT_ID || 'unset'})`);
  resolveBotUsername();
  startInfoBotPoller();
});
