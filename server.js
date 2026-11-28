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
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID || '';
const PARTNER_CHANNEL_ID = process.env.PARTNER_CHANNEL_ID || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const WEBAPP_URL = (process.env.WEBAPP_URL || 'https://studex-4myq.onrender.com').trim();
let BOT_USERNAME = (process.env.BOT_USERNAME || '').replace(/^@/, '').trim();

let ALLOWED_ORIGIN = '';
if (WEBAPP_URL) {
  try { ALLOWED_ORIGIN = new URL(WEBAPP_URL).origin; } catch { /* ignore invalid URL */ }
}

function isOriginAllowed(origin, req) {
  if (!origin) return true;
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
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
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
  insertDraft: db.prepare('INSERT INTO shpar_drafts (token, items_json) VALUES (?, ?)'),
};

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

function readBody(req, limit = 10_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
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

// Справочник официальных сайтов и общежитий вузов РТ.
const TJ_UNI_WEBSITES = {
  'Донишгоҳи миллии Тоҷикистон': 'https://tnu.tj',
  'Донишгоҳи давлатии тиббии Тоҷикистон ба номи Абуалӣ ибни Сино': 'https://tajmedun.tj',
  'Донишгоҳи техникии Тоҷикистон ба номи академик М. С. Осимӣ': 'https://ttu.tj',
  'Донишгоҳи (славянии) Россия ва Тоҷикистон': 'https://rtsu.tj',
  'Донишгоҳи технологии Тоҷикистон': 'https://tut.tj',
  'Донишгоҳи давлатии омӯзгории Тоҷикистон ба номи Садриддин Айнӣ': 'https://tgpu.tj',
  'Донишгоҳи аграрии Тоҷикистон ба номи Шириншоҳ Шоҳтемур': 'https://tajagroun.tj',
  'Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон': 'https://tgfeu.tj',
  'Донишгоҳи давлатии тиҷорати Тоҷикистон': 'https://tguk.tj',
  'Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон': 'https://iutet.tj',
  'Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон ба номи Сотим Улуғзода': 'https://ddzt.tj',
  'Академияи идоракунии давлатии назди Президенти Ҷумҳурии Тоҷикистон': 'https://apa.tj',
  'Донишгоҳи Осиёи Марказӣ': 'https://ucentralasia.org',
  'Донишгоҳи давлатии Хуҷанд ба номи академик Бобоҷон Ғафуров': 'https://hgu.tj',
  'Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон': 'https://tsulbp.tj',
  'Донишгоҳи давлатии Бохтар ба номи Носири Хусрав': 'https://nosirikhusrav.tj',
  'Донишгоҳи давлатии Кӯлоб ба номи Абӯабдуллоҳи Рӯдакӣ': 'https://kgu.tj',
  'Донишгоҳи давлатии Данғара': 'https://dsu.tj',
  'Донишгоҳи давлатии Хоруғ ба номи Моёншо Назаршоев': 'https://khogu.tj',
  'Донишгоҳи давлатии тиббии Хатлон': 'https://khatmedun.tj',
  'Донишкадаи политехникии Донишгоҳи техникии Тоҷикистон ба номи академик М. С. Осимӣ дар шаҳри Хуҷанд': 'https://kpitu.tj',
  'Донишкадаи иқтисод ва савдои Донишгоҳи давлатии тиҷорати Тоҷикистон дар шаҳри Хуҷанд': 'https://iet.tj',
  'Донишкадаи кӯҳӣ-металлургии Тоҷикистон': 'https://gmit.tj',
  'Донишкадаи энергетикии Тоҷикистон': 'https://tpei.tj',
  'Донишкадаи давлатии фарҳанг ва санъати Тоҷикистон ба номи Мирзо Турсунзода': 'https://ddfst.tj',
  'Донишкадаи давлатии санъати тасвирӣ ва дизайни Тоҷикистон': 'https://ddstdt.tj',
  'Донишкадаи тарбияи ҷисмонии Тоҷикистон ба номи С. Раҳимов': 'https://tajsport.tj',
  'Филиали Донишгоҳи давлатии Москва ба номи М. В. Ломоносов дар шаҳри Душанбе': 'https://msu.tj',
  'Филиали Донишгоҳи миллии таҳқиқотии технологӣ "МИСиС" дар шаҳри Душанбе': 'https://df.misis.ru',
  'Филиали "Донишгоҳи миллии тадқиқотӣ"-и Донишкадаи энергетикии Москва дар шаҳри Душанбе': 'https://dfmpei.tj',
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
    (r.level === 'ВУЗ' ? { minP: 2800, maxP: 5500, avgP: 4000 } : { minP: 1200, maxP: 2800, avgP: 1900 });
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

// Реальные справочные цены 2026–2027 гг. для топовых мировых и популярных региональных вузов (USD/год).
const ABROAD_UNI_PRICES_2026 = {
  // США — Топ вузы (2026–2027)
  I63966007:  { tuition: 66720, living: '~$26,040/год (полная стоимость ~$92,760/год)', grants: 'Need-blind · Гранты до 100%', ielts: '7.0' }, // MIT
  I136199984: { tuition: 59320, living: '~$27,600/год (полная стоимость ~$86,920/год)', grants: 'Need-blind · Гранты до 100%', ielts: '7.0' }, // Harvard
  I97018004:  { tuition: 67730, living: '~$26,400/год (полная стоимость ~$94,130/год)', grants: 'Need-based · Гранты до 100%', ielts: '7.0' }, // Stanford
  I122411786: { tuition: 65900, living: '~$24,800/год (полная стоимость ~$90,700/год)', grants: 'Need-based · Гранты до 100%', ielts: '7.0' }, // Caltech
  I20089843:  { tuition: 65210, living: '~$23,900/год (полная стоимость ~$89,110/год)', grants: 'Need-blind · Гранты до 100%', ielts: '7.0' }, // Princeton
  I32971472:  { tuition: 69900, living: '~$24,500/год (полная стоимость ~$94,400/год)', grants: 'Need-blind · Гранты до 100%', ielts: '7.0' }, // Yale
  I78577930:  { tuition: 71170, living: '~$24,800/год (полная стоимость ~$95,970/год)', grants: 'Need-based гранты по CSS Profile', ielts: '7.0' }, // Columbia
  I79576946:  { tuition: 68680, living: '~$23,600/год (полная стоимость ~$92,280/год)', grants: 'Need-based финансовая помощь', ielts: '7.0' }, // UPenn
  I205783295: { tuition: 68380, living: '~$23,200/год (полная стоимость ~$91,580/год)', grants: 'Need-based гранты Cornell', ielts: '7.0' }, // Cornell
  I145311948: { tuition: 66670, living: '~$22,800/год (полная стоимость ~$89,470/год)', grants: 'Need-based гранты JHU', ielts: '7.0' }, // Johns Hopkins
  I40347166:  { tuition: 69320, living: '~$23,400/год (полная стоимость ~$92,720/год)', grants: 'Merit & Need-based Scholarships', ielts: '7.0' }, // UChicago
  I170897317: { tuition: 68750, living: '~$22,900/год (полная стоимость ~$91,650/год)', grants: 'Karsh International Scholarship (100%)', ielts: '7.0' }, // Duke
  I111979921: { tuition: 68320, living: '~$23,500/год (полная стоимость ~$91,820/год)', grants: 'Need-based помощь иностранцам', ielts: '7.0' }, // Northwestern
  I57206974:  { tuition: 64520, living: '~$26,800/год (полная стоимость ~$91,320/год)', grants: 'NYU Promise / Merit Aid', ielts: '7.0' }, // NYU
  I95457486:  { tuition: 51030, living: '~$25,400/год (полная стоимость ~$76,430/год)', grants: 'Стипендии для иностранных студентов ограничены', ielts: '6.5' }, // UC Berkeley
  I161318765: { tuition: 50320, living: '~$24,800/год (полная стоимость ~$75,120/год)', grants: 'Международный контракт (Out-of-state)', ielts: '7.0' }, // UCLA
  I27837315:  { tuition: 60950, living: '~$18,900/год (полная стоимость ~$79,850/год)', grants: 'Международные merit-стипендии', ielts: '7.0' }, // Univ of Michigan

  // Великобритания и Канада
  I40120149:  { tuitionMin: 48600, tuitionMax: 65000, living: '~$19,500/год', grants: 'Reach Oxford / Clarendon (до 100%)', ielts: '7.5' }, // Oxford
  I241749:    { tuitionMin: 47500, tuitionMax: 75000, living: '~$19,200/год', grants: 'Cambridge Trust Scholarships', ielts: '7.5' }, // Cambridge
  I47508984:  { tuition: 53000, living: '~$21,500/год', grants: 'President’s Undergraduate Scholarships', ielts: '7.0' }, // Imperial
  I45129253:  { tuition: 43500, living: '~$21,000/год', grants: 'UCL Global Undergraduate Scholarship (100%)', ielts: '6.5' }, // UCL
  I98677209:  { tuition: 38500, living: '~$16,500/год', grants: 'Edinburgh Global Scholarships', ielts: '6.5' }, // Edinburgh
  I28407311:  { tuition: 36500, living: '~$15,500/год', grants: 'Global Futures Scholarship', ielts: '6.5' }, // Manchester
  I185261750: { tuition: 46200, living: '~$16,800/год', grants: 'Lester B. Pearson Scholarship (100%)', ielts: '6.5' }, // Toronto
  I141945490: { tuition: 36800, living: '~$15,500/год', grants: 'UBC International Major Entrance Scholarship', ielts: '6.5' }, // UBC
  I5023651:   { tuition: 34500, living: '~$14,800/год', grants: 'McGill Entrance Scholarships', ielts: '6.5' }, // McGill

  // Европа (Швейцария, Германия, Италия, Чехия, Польша, Венгрия, Нидерланды, Франция, Швеция)
  I35440088:  { tuition: 1750,  living: '~$22,000/год', grants: 'Гос. субсидия Швейцарии + ESOP', ielts: '7.0' }, // ETH Zurich
  I62916508:  { tuitionMin: 4500, tuitionMax: 6800, living: '~$14,500/год', grants: 'DAAD / освобождение от сбора по стипендии', ielts: '6.5' }, // TU Munich
  I887968799: { tuition: 720,   living: '~$12,500/год', grants: 'Гос. вуз ФРГ (только семестровый взнос) · DAAD', ielts: '6.5' }, // RWTH Aachen
  I8204097:   { tuition: 350,   living: '~$14,500/год', grants: 'Гос. вуз ФРГ (бесплатное обучение) · DAAD', ielts: '6.5' }, // LMU Munich
  I93860229:  { tuition: 4200,  living: '~$11,500/год', grants: 'DSU Lombardy (100% грант + стипендия €7,000)', ielts: '6.0' }, // Politecnico di Milano
  I9360294:   { tuition: 3600,  living: '~$10,500/год', grants: 'ER.GO (100% грант по доходу семьи)', ielts: '6.0' }, // Bologna
  I21250087:  { tuitionMin: 0, tuitionMax: 6500, living: '~$8,500/год', grants: 'На чешском языке — $0/год (гос. бюджет)', ielts: '6.0' }, // Charles Univ
  I98358874:  { tuition: 18500, living: '~$13,500/год', grants: 'Justus & Louise van Effen Excellence Scholarship', ielts: '6.5' }, // TU Delft
  I99464096:  { tuitionMin: 2000, tuitionMax: 8200, living: '~$11,500/год', grants: 'Субсидированный тариф Бельгии', ielts: '6.5' }, // KU Leuven
  I39804081:  { tuitionMin: 3100, tuitionMax: 4200, living: '~$13,000/год', grants: 'Eiffel / Campus France Scholarships', ielts: '6.0' }, // Sorbonne
  I28166907:  { tuition: 19500, living: '~$12,500/год', grants: 'KI Global Master’s Scholarships', ielts: '6.5' }, // Karolinska
  I4654613:   { tuition: 3600,  living: '~$7,200/год',  grants: 'NAWA / Banach Scholarship (Full Grant)', ielts: '6.0' }, // Univ of Warsaw
  I132735039: { tuition: 6500,  living: '~$6,800/год',  grants: 'Stipendium Hungaricum (100% грант + общежитие)', ielts: '5.5' }, // Debrecen
  I106118109: { tuition: 5000,  living: '~$7,200/год',  grants: 'Stipendium Hungaricum (100% грант + общежитие)', ielts: '5.5' }, // ELTE

  // Россия, Казахстан и Турция
  I19880235:  { tuition: 5200,  living: '~$3,800/год (с общежитием МГУ ~$2,400)', grants: 'Квота Правительства РФ (100% бюджет для РТ)', ielts: '5.5' }, // МГУ Ломоносова
  I118501908: { tuition: 5000,  living: '~$4,200/год',  grants: 'Гранты НИУ ВШЭ до 100% + Квота РФ', ielts: '6.0' }, // НИУ ВШЭ
  I153845743: { tuition: 4800,  living: '~$3,200/год',  grants: 'Квота Правительства РФ + олимпиада Phystech', ielts: '5.5' }, // МФТИ
  I173089394: { tuition: 4100,  living: '~$3,400/год',  grants: 'Квота РФ + ITMO Open Scholarship (100%)', ielts: '5.5' }, // ИТМО
  I177537411: { tuition: 4300,  living: '~$3,400/год',  grants: 'Квота Россотрудничества (100% бюджет)', ielts: '5.5' }, // МГТУ Баумана
  I17877952:  { tuition: 6800,  living: '~$3,800/год',  grants: 'Квота Правительства РФ по медицине', ielts: '5.5' }, // Сеченовский
  I184139950: { tuition: 7200,  living: '~$4,500/год',  grants: 'Гос. квота МИД / Россотрудничества', ielts: '6.0' }, // МГИМО
  I60559429:  { tuition: 15000, freeByGrant: true, living: '~$3,200/год (кампус в Астане)', grants: 'Abay Kunanbayev / NU Grant (покрывает 100% обучения у 95% студентов)', ielts: '6.0' }, // Назарбаев Университет
  I185571130: { tuition: 3500,  living: '~$2,800/год',  grants: 'Стипендии МНВО РК для граждан СНГ', ielts: '5.5' }, // КазНУ Аль-Фараби
  I204275683: { tuition: 3000,  living: '~$2,800/год',  grants: 'Гос. гранты РК и скидки за GPA', ielts: '5.0' }, // Satbayev
  I201799495: { tuition: 1800,  living: '~$5,200/год',  grants: 'Türkiye Bursları (100% грант + проживание + перелёт)' }, // METU
  I48912391:  { tuition: 1600,  living: '~$6,000/год',  grants: 'Türkiye Bursları (100% грант + проживание)' }, // ITU
  I4405392:   { tuition: 2000,  living: '~$6,200/год',  grants: 'Türkiye Bursları (100% грант + проживание)' }, // Boğaziçi

  // Азия (Корея, Китай, Япония, Сингапур, Малайзия)
  I157485424: { tuition: 0,     living: '~$4,800/год (стипендия ~$300/мес покрывает кампус)', grants: 'KAIST International Scholarship (100% грант при GPA 2.7+)', ielts: '6.5' }, // KAIST
  I139264467: { tuition: 5200,  living: '~$7,200/год',  grants: 'GKS (Global Korea Scholarship — 100% грант)', ielts: '6.0' }, // Seoul National
  I99065089:  { tuition: 4200,  living: '~$4,500/год',  grants: 'CSC / Beijing Government Scholarship (до 100%)', ielts: '6.5' }, // Tsinghua
  I20231570:  { tuition: 4200,  living: '~$4,600/год',  grants: 'CSC Chinese Government Scholarship (100%)', ielts: '6.5' }, // Peking
  I74801974:  { tuition: 3600,  living: '~$9,800/год',  grants: 'MEXT Scholarship (100% грант + стипендия)', ielts: '6.5' }, // Univ of Tokyo
  I22299242:  { tuition: 3600,  living: '~$8,800/год',  grants: 'MEXT / Kyoto iUP Scholarship (до 100%)', ielts: '6.5' }, // Kyoto Univ
  I165932596: { tuition: 29500, living: '~$13,500/год', grants: 'ASEAN / Science & Technology Scholarship + Tuition Grant', ielts: '6.5' }, // NUS
  I130343225: { tuition: 4200,  living: '~$4,500/год',  grants: 'MIS Malaysia Scholarship', ielts: '5.5' }, // UPM Malaysia
  I4210143550:{ tuition: 9500,  living: '~$5,200/год',  grants: 'Taylor’s Excellence Award (до 30%)', ielts: '5.5' }, // Taylor's
  I181397559: { tuition: 6500,  living: '~$4,800/год',  grants: 'APU Merit Scholarship (до 30%)', ielts: '5.0' }, // APU Malaysia
};

// Честные средние вилки 2026–2027 гг. по странам для остальных вузов OpenAlex (без учёта грантов).
const ABROAD_COUNTRY_COSTS_2026 = {
  US: { minU: 35000, maxU: 65000, living: '~$18,000–$25,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  GB: { minU: 24000, maxU: 48000, living: '~$15,000–$20,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  CA: { minU: 22000, maxU: 45000, living: '~$13,000–$18,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  AU: { minU: 25000, maxU: 45000, living: '~$16,000–$21,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  SG: { minU: 22000, maxU: 38000, living: '~$12,000–$16,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  DE: { minU: 0,     maxU: 3000,  living: '~$11,000–$14,000/год', note: 'Гос. вузы ФРГ · средняя цена по стране (без учета грантов)' },
  AT: { minU: 1600,  maxU: 3500,  living: '~$11,000–$14,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  CH: { minU: 1700,  maxU: 4500,  living: '~$20,000–$25,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  NO: { minU: 0,     maxU: 15000, living: '~$13,000–$16,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  CZ: { minU: 0,     maxU: 7500,  living: '~$7,500–$10,000/год',  note: 'На чешском $0 · на англ. средняя цена по стране' },
  IT: { minU: 1500,  maxU: 4500,  living: '~$9,000–$12,500/год',  note: 'Средняя цена по стране (без учета грантов DSU)' },
  ES: { minU: 2000,  maxU: 6500,  living: '~$9,500–$13,000/год',  note: 'Средняя цена по стране (без учета грантов)' },
  FR: { minU: 3000,  maxU: 6000,  living: '~$10,500–$14,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  NL: { minU: 10000, maxU: 18500, living: '~$12,000–$15,500/год', note: 'Средняя цена по стране (без учета грантов)' },
  BE: { minU: 2000,  maxU: 8500,  living: '~$10,500–$13,500/год', note: 'Средняя цена по стране (без учета грантов)' },
  SE: { minU: 11000, maxU: 18000, living: '~$11,000–$14,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  FI: { minU: 9000,  maxU: 16000, living: '~$10,000–$13,000/год', note: 'Средняя цена по стране (без учета грантов)' },
  DK: { minU: 10000, maxU: 17000, living: '~$12,000–$15,500/год', note: 'Средняя цена по стране (без учета грантов)' },
  PL: { minU: 2500,  maxU: 5500,  living: '~$6,500–$9,000/год',   note: 'Средняя цена по стране (без учета грантов)' },
  HU: { minU: 3500,  maxU: 7500,  living: '~$6,500–$8,500/год',   note: 'Средняя цена по стране (без учета грантов)' },
  TR: { minU: 2000,  maxU: 8000,  living: '~$4,500–$7,000/год',   note: 'Средняя цена по стране (без учета грантов)' },
  RU: { minU: 3000,  maxU: 7000,  living: '~$3,000–$5,000/год',   note: 'Средняя цена по стране (без учета квот РФ)' },
  KZ: { minU: 2000,  maxU: 5000,  living: '~$2,800–$4,200/год',   note: 'Средняя цена по стране (без учета грантов)' },
  BY: { minU: 2200,  maxU: 4500,  living: '~$2,800–$4,000/год',   note: 'Средняя цена по стране (без учета грантов)' },
  UZ: { minU: 1500,  maxU: 3800,  living: '~$2,500–$3,800/год',   note: 'Средняя цена по стране (без учета грантов)' },
  KG: { minU: 1200,  maxU: 3000,  living: '~$2,400–$3,500/год',   note: 'Средняя цена по стране (без учета грантов)' },
  CN: { minU: 2800,  maxU: 6000,  living: '~$3,500–$5,500/год',   note: 'Средняя цена по стране (без учета грантов CSC)' },
  KR: { minU: 4500,  maxU: 9500,  living: '~$6,000–$9,000/год',   note: 'Средняя цена по стране (без учета грантов GKS)' },
  JP: { minU: 3800,  maxU: 8500,  living: '~$8,000–$11,500/год',  note: 'Средняя цена по стране (без учета грантов MEXT)' },
  MY: { minU: 3500,  maxU: 8000,  living: '~$4,000–$6,000/год',   note: 'Средняя цена по стране (без учета грантов)' },
  AE: { minU: 10000, maxU: 22000, living: '~$9,000–$14,000/год',  note: 'Средняя цена по стране (без учета грантов)' },
  IN: { minU: 2000,  maxU: 5500,  living: '~$2,500–$4,000/год',   note: 'Средняя цена по стране (без учета грантов)' },
  BR: { minU: 0,     maxU: 4500,  living: '~$5,000–$7,500/год',   note: 'Гос. вузы $0 · средняя цена по стране' },
};

function getAbroadTuitionInfo(r) {
  const countryRef = ABROAD_COUNTRY_COSTS_2026[r.country_code] ||
    (r.institution_type === 'College'
      ? { minU: 2500, maxU: 6500, living: '~$4,000–$7,500/год', note: 'Средняя цена по стране (без учета грантов)' }
      : { minU: 3000, maxU: 9500, living: '~$5,000–$9,000/год', note: 'Средняя цена по стране (без учета грантов)' });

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

function evaluateAbroadInstitution(r, { userIelts, userToefl, userGpa, userBudget }) {
  const tInfo = getAbroadTuitionInfo(r);
  const reqIelts = parseFirstNumber(r.min_ielts || tInfo.refIelts);
  const reqToefl = parseFirstNumber(r.min_toefl_ibt);
  const tuition = tInfo.exactUsd;
  const effTuition = tInfo.minUsd;
  const grantStr = r.scholarships_grants || tInfo.grantsNote || '';
  const hasFullGrant = /full|100%|need-blind|need-based|stipendium|burslar|csc|kaist|dsu|er\.go|квота|чешск|mext|gks/i.test(grantStr) || tuition === 0;
  const hasDiscount = Boolean(grantStr) && !hasFullGrant;
  const toeflOnly = reqIelts === null && reqToefl !== null;
  const isVerified = reqIelts !== null || reqToefl !== null || tuition !== null;

  const hasScore = userIelts !== null || userToefl !== null;
  const hasGpa = userGpa !== null;
  const hasBudget = userBudget !== null && userBudget >= 0;
  const hasAnyInput = hasScore || hasGpa || hasBudget;

  const tuitionShort = tInfo.tuitionDisplay;
  const grantSummary = hasFullGrant
    ? (grantStr ? `${grantStr}` : tuitionShort)
    : (hasDiscount ? `${tuitionShort} · ${grantStr}` : tuitionShort);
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

  // 1) Общая база OpenAlex без проверенных порогов IELTS — но с ориентиром по цене и фильтром по бюджету
  if (!isVerified) {
    if (hasBudget && effTuition > userBudget * 1.2) {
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
        status: 'unknown',
        badge: hasAnyInput ? 'Требования уточняются' : 'Впишите IELTS и GPA для оценки шансов',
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
    const reqLabel = reqIelts !== null ? `Мин. IELTS ${r.min_ielts}` : (reqToefl !== null ? `Только TOEFL ${r.min_toefl_ibt}+` : 'Проверенный вуз');
    return {
      group: 'verified_idle',
      sortDiff: 0,
      tuition_info,
      admission_chance: {
        status: 'unknown',
        badge: 'Впишите IELTS и GPA для оценки шансов',
        label: reqLabel,
      },
      grant_chance: {
        label: hasFullGrant ? `Доступен полный грант (${r.scholarships_grants || '100%'})` : (hasDiscount ? 'Скидка за оценки: 10%–30%' : 'Обучение на контракте'),
        summary: grantSummary,
        highlight: hasFullGrant,
      },
      reason: `${reqLabel}. Впишите свой IELTS/TOEFL, GPA и бюджет, чтобы увидеть шанс.`,
    };
  }

  // 3) Проверенный вуз + есть ввод ученика
  let diff = null;
  if (userIelts !== null && reqIelts !== null) {
    diff = Number((userIelts - reqIelts).toFixed(2));
  } else if (userToefl !== null && reqToefl !== null) {
    diff = Number(((userToefl - reqToefl) / 15).toFixed(2));
  }

  // Турецкие вузы, принимающие только TOEFL, когда введён IELTS
  if (toeflOnly && userIelts !== null && userToefl === null) {
    return {
      group: 'unknown',
      sortDiff: 50,
      tuition_info,
      admission_chance: {
        status: 'unknown',
        badge: `Только TOEFL ${r.min_toefl_ibt}+`,
        label: `Нужен TOEFL iBT ${r.min_toefl_ibt}+`,
      },
      grant_chance: {
        label: hasFullGrant ? `Полный грант (${r.scholarships_grants})` : 'Грант: проверка по анкете',
        summary: grantSummary,
        highlight: hasFullGrant,
      },
      reason: `Этот вуз принимает TOEFL iBT от ${r.min_toefl_ibt} баллов вместо IELTS.`,
    };
  }

  const gpaOk = !hasGpa || userGpa >= 4.0;
  const gpaBorder = hasGpa && userGpa >= 3.5 && userGpa < 4.0;
  const gpaLow = hasGpa && userGpa < 3.5;

  const budgetOk = !hasBudget || effTuition <= userBudget || hasFullGrant;
  const budgetNear = hasBudget && !hasFullGrant && effTuition > userBudget && effTuition <= userBudget * 1.2;
  const budgetWayOver = hasBudget && !hasFullGrant && effTuition > userBudget * 1.2;

  const reqShort = reqIelts !== null ? `IELTS ${r.min_ielts}+` : (reqToefl !== null ? `TOEFL ${r.min_toefl_ibt}+` : 'по анкете');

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
        badge: hasFullGrant ? 'Высокий шанс · Грант доступен' : 'Высокий шанс',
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

  // MEDIUM: не хватает <= 0.5 IELTS, или GPA 3.5–3.9, или бюджет в пределах +20%
  const scoreNear = diff !== null && diff < 0 && diff >= -0.5;
  if (!gpaLow && !budgetWayOver && (scoreNear || gpaBorder || budgetNear) && (diff === null || diff >= -0.5)) {
    const badge = scoreNear
      ? 'Реальный шанс · Нужен +0.5 IELTS / Foundation'
      : (gpaBorder ? 'Реальный шанс · Подтяните GPA' : 'Реальный шанс · Бюджет +20%');
    const label = scoreNear ? `Через Foundation · ${reqShort}` : `Реальный · ${reqShort}`;
    const reason = scoreNear
      ? `До прямого поступления (${reqShort}) не хватает ≤ 0.5 балла — можно через Foundation.`
      : (gpaBorder ? `GPA ${userGpa} чуть ниже 4.0, но поступление реально при сильном пакете документов.` : `Контракт чуть выше бюджета — помогут частичные скидки.`);
    return {
      group: 'medium',
      sortDiff: diff !== null ? Math.abs(diff) : 0.3,
      tuition_info,
      admission_chance: { status: 'medium', badge, label },
      grant_chance: {
        label: hasFullGrant ? `Возможен грант (${r.scholarships_grants})` : (hasDiscount ? 'Скидка за оценки: 10%–30%' : 'Частичные скидки по анкете'),
        summary: grantSummary,
        highlight: hasFullGrant || hasDiscount,
      },
      reason,
    };
  }

  // LOW: не хватает > 0.5 IELTS, GPA < 3.5, или бюджет значительно ниже контракта без полного гранта
  const reason = (diff !== null && diff < -0.5)
    ? `Требуется ${reqShort} — текущих баллов пока недостаточно.`
    : (budgetWayOver ? `Контракт (${tuitionShort}) существенно выше указанного бюджета.` : `Требуется более высокий GPA (от 3.5–4.0).`);
  return {
    group: 'low',
    sortDiff: diff !== null ? Math.abs(diff) : 10,
    tuition_info,
    admission_chance: {
      status: 'low',
      badge: 'Низкий шанс / Не хватает баллов',
      label: `Низкий · ${reqShort}`,
    },
    grant_chance: {
      label: hasFullGrant ? `Грант (${r.scholarships_grants}) требует выше баллы` : 'Полный грант маловероятен',
      summary: grantSummary,
      highlight: false,
    },
    reason,
  };
}

// 5 направлений обучения для зарубежных вузов (аналог 5 кластеров ММТ).
const ABROAD_DIRECTIONS = {
  1: {
    name: 'IT, инженерия и техника',
    re: /\b(tech|technolog\w*|polytech\w*|politecnic\w*|engineer\w*|informat\w*|comput\w*|cyber\w*|mining|aviation|aerospace|transport|physic\w*|math\w*|science|sciences|mit|eth|kaist|rwth|tum|itu|metu|caltech|satbayev|bauman)\b/i,
  },
  2: {
    name: 'Экономика, бизнес и финансы',
    re: /\b(econ\w*|busin\w*|financ\w*|manag\w*|commerc\w*|trade|bank\w*|account\w*|touris\w*|hospitality|market\w*|entrepreneur\w*|hse|lse|insead|hec|wharton|corvinus|plekhanov|sgh)\b/i,
  },
  3: {
    name: 'Филология, языки и искусство',
    re: /\b(art|arts|music\w*|design|linguist\w*|philolog\w*|pedagog\w*|educat\w*|teach\w*|cultur\w*|film|theat\w*|conservat\w*|humanit\w*|languag\w*|literat\w*|journal\w*|media|architecture|normal\s+univ\w*)\b/i,
  },
  4: {
    name: 'Право, политика и общество',
    re: /\b(law|legal|jurid\w*|politic\w*|policy|diplom\w*|international\s+relations|public\s+admin\w*|govern\w*|social\s+scien\w*|sociol\w*|histor\w*|psycholog\w*|sciences\s+po|mgimo|kutafin)\b/i,
  },
  5: {
    name: 'Медицина и биология',
    re: /\b(medic\w*|health|biolog\w*|biomed\w*|pharm\w*|dent\w*|nurs\w*|veterin\w*|agricult\w*|agrar\w*|sport\w*|clinic\w*|hospital|sechenov|pirogov|karolinska|johns\s+hopkins|charit\w*)\b/i,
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

function apiAbroadSearch(res, params) {
  const limit = Math.min(50, Math.max(1, Number(params.get('limit')) || 20));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const country = (params.get('country') || '').trim();
  const type = (params.get('type') || '').trim();
  const search = (params.get('query') || params.get('q') || '').trim();
  const rawDir = toNumber(params.get('direction'));
  const direction = rawDir !== null && rawDir >= 1 && rawDir <= 5 && Number.isInteger(rawDir) ? rawDir : null;
  const userIelts = toNumber(params.get('ielts'));
  const userToefl = toNumber(params.get('toefl'));
  const userGpa = toNumber(params.get('gpa'));
  const userBudget = toNumber(params.get('budget'));
  const showAll = params.get('show_all') === '1' || params.get('show_all') === 'true';

  const where = [];
  const args = [];
  if (country) { where.push('country = ?'); args.push(country); logEvent('country_search', country); }
  if (type === 'University' || type === 'College') { where.push('institution_type = ?'); args.push(type); }
  if (search) {
    where.push('(name LIKE ? COLLATE NOCASE OR city LIKE ? COLLATE NOCASE)');
    args.push(`%${search}%`, `%${search}%`);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const ctx = { userIelts, userToefl, userGpa, userBudget };
  const hasAnyInput = userIelts !== null || userToefl !== null || userGpa !== null || (userBudget !== null && userBudget >= 0);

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

async function sendTelegramMessage(chatId, text, replyMarkup = null) {
  if (!BOT_TOKEN || !chatId) return null;
  const body = { chat_id: chatId, text };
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
  } catch {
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
  try { d = JSON.parse(await readBody(req)); } catch { return sendJson(res, 400, { error: 'Неверный JSON.' }); }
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
  try { d = JSON.parse(await readBody(req, 40_000)); } catch { return sendJson(res, 400, { error: 'Неверный JSON.' }); }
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
  const blocks = ['✅ Твоя шпаргалка Studex успешно сохранена в боте!'];
  const infoButtons = [];

  if (mmtRows.length) {
    blocks.push(`📋 БЛАНК ММТ — ТАДЖИКИСТАН (${mmtRows.length}/12):`);
    mmtRows.forEach((r, idx) => {
      const prio = idx + 1;
      const num = String(prio).padStart(2, '0');
      const info = q.mmtContact.get(r.item_id);
      const uni = info?.university || r.institution;
      const spec = info?.specialty || r.title;
      const code = info?.code || r.item_id;
      const scoreStr = info && info.min_score_prev !== null ? `${info.min_score_prev} б.` : 'ожидается НТЦ';
      const tInfo = info
        ? buildMmtTuitionInfo({ university: uni, level: info.level || 'ВУЗ', tuition_type: info.tuition_type, price_tjs: info.price_tjs })
        : { display: r.price_info || 'ориентир по вузу' };
      blocks.push(`${num}. Код ${code} (ID ${r.item_id}) — ${spec}\n   🏛 ${uni}\n   📊 Проходной: ${scoreStr} · 💰 ${tInfo.display}`);
      const shortSpec = spec.length > 13 ? spec.slice(0, 13) + '…' : spec;
      infoButtons.push({
        text: `ℹ️ ${prio}. ${shortTjUni(uni)} — ${shortSpec}`.slice(0, 42),
        callback_data: `info_saved:${r.id}:${prio}`,
      });
    });
  }

  if (abroadRows.length) {
    blocks.push(`🌍 ЗАРУБЕЖНЫЕ ВУЗЫ (${abroadRows.length}):`);
    abroadRows.forEach((r, idx) => {
      const prio = idx + 1;
      const num = String(prio).padStart(2, '0');
      const w = q.abroadById.get(r.item_id);
      const name = w?.name || r.title;
      const loc = w ? [w.country, w.city].filter(Boolean).join(', ') : r.institution;
      const reqStr = w?.min_ielts ? `IELTS ${w.min_ielts}+` : (w?.min_toefl_ibt ? `TOEFL ${w.min_toefl_ibt}+` : 'по анкете');
      const tDisp = w ? getAbroadTuitionInfo(w).display : (r.price_info || '$3,000–$9,000/год (ориентир)');
      const grantNote = w?.scholarships_grants ? ` · 🎓 ${w.scholarships_grants}` : '';
      blocks.push(`З-${num}. ${name} (${loc})\n   📊 Порог: ${reqStr} · 💰 ${tDisp}${grantNote}`);
      const shortName = name.length > 20 ? name.slice(0, 20) + '…' : name;
      infoButtons.push({
        text: `ℹ️ З-${prio}. ${shortName}`.slice(0, 42),
        callback_data: `info_saved:${r.id}:${prio}`,
      });
    });
  }

  blocks.push('👇 Нажми на кнопку вуза ниже, чтобы открыть полную карточку (адрес, предметы, общежитие и цены):');

  const chunks = [];
  let cur = '';
  for (const b of blocks) {
    const next = cur ? `${cur}\n\n${b}` : b;
    if (next.length > 3900 && cur) {
      chunks.push(cur);
      cur = b;
    } else {
      cur = next;
    }
  }
  if (cur) chunks.push(cur);

  const inline_keyboard = [];
  const capped = infoButtons.slice(0, 24);
  for (let i = 0; i < capped.length; i += 2) {
    inline_keyboard.push(capped.slice(i, i + 2));
  }
  const actRow = [];
  if (mmtRows.length) actRow.push({ text: '📄 Бланк ММТ с контактами', callback_data: 'export_mmt' });
  actRow.push({ text: '🗑 Удалить позиции', callback_data: 'manage_saved' });
  inline_keyboard.push(actRow);
  if (WEBAPP_URL.startsWith('https://')) {
    inline_keyboard.push([{ text: '🌐 Открыть Studex', web_app: { url: WEBAPP_URL } }]);
  }

  let sent = null;
  for (let i = 0; i < chunks.length; i += 1) {
    const isLast = i === chunks.length - 1;
    sent = await sendTelegramMessage(tgId, chunks[i], isLast ? { inline_keyboard } : null);
  }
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
  try { d = JSON.parse(await readBody(req, 60_000)); } catch { return sendJson(res, 400, { error: 'Неверный формат данных.' }); }
  const rawItems = Array.isArray(d.items) ? d.items : [];
  const clean = [];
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
      clean.push({ item_type: itemType, item_id: itemId, title, institution, price_info: priceInfo });
    }
  }

  if (clean.length === 0) {
    return sendJson(res, 400, { error: 'Шпаргалка пуста. Сначала добавьте хотя бы 1 программу или вуз.' });
  }
  if (!BOT_USERNAME) {
    return sendJson(res, 503, { error: 'Имя Telegram-бота (BOT_USERNAME) не настроено.' });
  }

  let token = '';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateDraftToken();
    try {
      q.insertDraft.run(candidate, JSON.stringify(clean));
      token = candidate;
      break;
    } catch { /* коллизия — пробуем другой токен */ }
  }
  if (!token) return sendJson(res, 500, { error: 'Не удалось создать ссылку. Попробуйте ещё раз.' });

  const deepLink = `https://t.me/${BOT_USERNAME}?start=${token}`;
  sendJson(res, 201, { ok: true, token, deep_link: deepLink, count: clean.length });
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
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const PUBLIC = path.join(ROOT, 'public');

function serveStatic(res, pathname) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const file = path.resolve(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не найдено'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

// ---------- Маршруты ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      const corsOk = applyCors(req, res);
      if (req.method === 'OPTIONS') {
        res.writeHead(corsOk ? 204 : 403);
        return res.end();
      }
      if (!corsOk) return sendJson(res, 403, { error: 'Origin не разрешён политикой CORS.' });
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
  resolveBotUsername();
});
