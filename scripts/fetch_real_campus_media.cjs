'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const WORLD_JSON_PATH = path.join(__dirname, '..', 'public', 'data', 'world_ml.json');
const DB_PATH = path.join(__dirname, '..', 'data', 'navigator.db');

const USER_AGENT = 'MyStudexEduBot/1.0 (https://mystudex.top; contact@mystudex.top)';

// Official QS World University Rankings Top 30 (MIT #1)
const QS_TOP_30 = [
  { rank: 1, rx: /^Massachusetts Institute of Technology$/i },
  { rank: 2, rx: /^Imperial College London$/i },
  { rank: 3, rx: /^University of Oxford$/i },
  { rank: 4, rx: /^Harvard University$/i },
  { rank: 5, rx: /^University of Cambridge$/i },
  { rank: 6, rx: /^Stanford University$/i },
  { rank: 7, rx: /^ETH Zurich$/i },
  { rank: 8, rx: /^National University of Singapore$/i },
  { rank: 9, rx: /^University College London$/i },
  { rank: 10, rx: /^California Institute of Technology$/i },
  { rank: 11, rx: /^University of Pennsylvania$/i },
  { rank: 12, rx: /^University of California,\s*Berkeley$/i },
  { rank: 13, rx: /^(The )?University of Melbourne$/i },
  { rank: 14, rx: /^Peking University$/i },
  { rank: 15, rx: /^Nanyang Technological University$/i },
  { rank: 16, rx: /^Cornell University$/i },
  { rank: 17, rx: /^(The )?University of Hong Kong$/i },
  { rank: 18, rx: /^(The )?University of Sydney$/i },
  { rank: 19, rx: /^University of New South Wales$/i },
  { rank: 20, rx: /^Tsinghua University$/i },
  { rank: 21, rx: /^University of Chicago$/i },
  { rank: 22, rx: /^Princeton University$/i },
  { rank: 23, rx: /^Yale University$/i },
  { rank: 24, rx: /^(Université PSL|PSL Research University)$/i },
  { rank: 25, rx: /^University of Toronto$/i },
  { rank: 26, rx: /^(École Polytechnique Fédérale de Lausanne|EPFL)$/i },
  { rank: 27, rx: /^(The )?University of Edinburgh$/i },
  { rank: 28, rx: /^Technical University of Munich$/i },
  { rank: 29, rx: /^McGill University$/i },
  { rank: 30, rx: /^Australian National University$/i },
];

const STOCK_RX = /(unsplash\.com|pexels\.com|pixabay\.com|shutterstock\.com|istockphoto\.com)/i;
const BAD_PHOTO_NAME_RX = /(logo|seal|coat[_\s-]?of[_\s-]?arms|crest|wappen|blason|emblem|wordmark|signature|flag[_\s-]?of|location[_\s-]?map|locator|map[_\s-]?of|icon|banner|placeholder|blank|no[_\s-]?image)/i;
const PHOTO_EXT_RX = /\.(jpe?g|png|webp)(\?.*)?$/i;
const LOGO_EXT_RX = /\.(svg|png|jpe?g|webp)(\?.*)?$/i;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function toWikimediaThumb(rawUrl, width) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let u = rawUrl.trim();
  if (!u) return null;
  if (STOCK_RX.test(u)) return null;
  u = u.replace(/^http:\/\//i, 'https://');
  if (u.includes('commons.wikimedia.org/wiki/Special:FilePath/')) {
    const base = u.split('?')[0];
    return `${base}?width=${width}`;
  }
  return u;
}

function isValidCampusPhotoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const base = rawUrl.split('?')[0];
  if (STOCK_RX.test(base)) return false;
  let decoded = base;
  try { decoded = decodeURIComponent(base); } catch { /* ignore */ }
  const filename = decoded.split('/').pop() || '';
  if (!PHOTO_EXT_RX.test(filename)) return false;
  if (BAD_PHOTO_NAME_RX.test(filename)) return false;
  return true;
}

function isValidLogoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const base = rawUrl.split('?')[0];
  if (STOCK_RX.test(base)) return false;
  let decoded = base;
  try { decoded = decodeURIComponent(base); } catch { /* ignore */ }
  const filename = decoded.split('/').pop() || '';
  return LOGO_EXT_RX.test(filename);
}

function normalizeImageKey(url) {
  if (!url) return '';
  const base = url.split('?')[0];
  try {
    return decodeURIComponent(base).toLowerCase().trim();
  } catch {
    return base.toLowerCase().trim();
  }
}

async function runSparql(query, attempt = 1) {
  const res = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/sparql-results+json',
      'User-Agent': USER_AGENT,
    },
    body: 'query=' + encodeURIComponent(query),
  });
  if ((res.status === 429 || res.status >= 500) && attempt <= 4) {
    await sleep(1200 * attempt);
    return runSparql(query, attempt + 1);
  }
  if (!res.ok) {
    throw new Error(`SPARQL HTTP ${res.status}`);
  }
  const json = await res.json();
  return json?.results?.bindings || [];
}

async function fetchWikipediaBatchImages(titles, attempt = 1) {
  const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=thumbnail|original&pithumbsize=800&titles=' +
    encodeURIComponent(titles.join('|'));
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if ((res.status === 429 || res.status >= 500) && attempt <= 3) {
    await sleep(1000 * attempt);
    return fetchWikipediaBatchImages(titles, attempt + 1);
  }
  if (!res.ok) return new Map();
  const data = await res.json();
  const q = data?.query || {};
  const normMap = new Map();
  for (const n of (q.normalized || [])) normMap.set(n.from, n.to);
  const redirMap = new Map();
  for (const r of (q.redirects || [])) redirMap.set(r.from, r.to);

  const pageByTitle = new Map();
  for (const p of Object.values(q.pages || {})) {
    if (p.missing) continue;
    const thumb = p.thumbnail?.source || null;
    const orig = p.original?.source || null;
    const chosen = (thumb && isValidCampusPhotoUrl(thumb)) ? thumb : ((orig && isValidCampusPhotoUrl(orig)) ? orig : null);
    if (chosen) pageByTitle.set(p.title, chosen);
  }

  const out = new Map();
  for (const rawTitle of titles) {
    let t = normMap.get(rawTitle) || rawTitle;
    t = redirMap.get(t) || t;
    const img = pageByTitle.get(t);
    if (img) out.set(rawTitle, img);
  }
  return out;
}

function applyQsRankings(universities) {
  const assignedRanks = new Map();
  const takenRanks = new Set();

  for (const entry of QS_TOP_30) {
    const match = universities.find((u) => entry.rx.test(String(u.name || '').trim()) && !assignedRanks.has(u.openalex_id));
    if (match) {
      assignedRanks.set(match.openalex_id, entry.rank);
      takenRanks.add(entry.rank);
    }
  }

  // Sort remaining by existing rank ascending, then cited_by_count descending
  const rest = universities
    .filter((u) => !assignedRanks.has(u.openalex_id))
    .sort((a, b) => {
      const ra = parseInt(String(a.global_ranking || '').replace('#', ''), 10) || 999999;
      const rb = parseInt(String(b.global_ranking || '').replace('#', ''), 10) || 999999;
      if (ra !== rb) return ra - rb;
      return (b.cited_by_count || 0) - (a.cited_by_count || 0);
    });

  let nextRank = 1;
  for (const u of rest) {
    while (takenRanks.has(nextRank)) nextRank++;
    assignedRanks.set(u.openalex_id, nextRank);
    takenRanks.add(nextRank);
    nextRank++;
  }

  for (const u of universities) {
    const r = assignedRanks.get(u.openalex_id);
    u.global_ranking = `#${r}`;
  }

  universities.sort((a, b) => {
    const ra = parseInt(String(a.global_ranking || '').replace('#', ''), 10) || 999999;
    const rb = parseInt(String(b.global_ranking || '').replace('#', ''), 10) || 999999;
    return ra - rb;
  });
}

async function main() {
  console.log('Loading world_ml.json and navigator.db...');
  const universities = JSON.parse(fs.readFileSync(WORLD_JSON_PATH, 'utf8'));
  const db = new DatabaseSync(DB_PATH);

  // Build ROR ID map from SQLite world_institutions
  const rorByOa = new Map();
  for (const row of db.prepare('SELECT openalex_id, ror_id FROM world_institutions WHERE ror_id IS NOT NULL').all()) {
    const cleanRor = String(row.ror_id || '').replace(/^https?:\/\/ror\.org\//i, '').trim();
    if (cleanRor) rorByOa.set(row.openalex_id, cleanRor);
  }
  console.log(`Loaded ${universities.length} universities (${rorByOa.size} with ROR IDs).`);

  // Step 1: Fix QS World University Rankings (MIT #1)
  applyQsRankings(universities);
  console.log('Applied QS World Rankings. Top 6:', universities.slice(0, 6).map((u) => `${u.global_ranking} ${u.name}`).join(' | '));

  // Clear all previous/stock image_url & logo_url before fresh verified fetch
  for (const u of universities) {
    u.image_url = null;
    u.logo_url = null;
  }

  const mediaByOa = new Map(); // oa -> { imgs: [], logos: [] }
  const addMedia = (oa, img, logo) => {
    if (!oa) return;
    let entry = mediaByOa.get(oa);
    if (!entry) {
      entry = { imgs: [], logos: [] };
      mediaByOa.set(oa, entry);
    }
    if (img && isValidCampusPhotoUrl(img)) {
      const thumb = toWikimediaThumb(img, 800);
      if (thumb && !entry.imgs.includes(thumb)) entry.imgs.push(thumb);
    }
    if (logo && isValidLogoUrl(logo)) {
      const thumb = toWikimediaThumb(logo, 160);
      if (thumb && !entry.logos.includes(thumb)) entry.logos.push(thumb);
    }
  };

  // Step 2A: Batch Wikidata SPARQL by OpenAlex ID (P10283) across ALL 9,816 universities
  const BATCH_OA = 350;
  const oaIds = universities.map((u) => u.openalex_id).filter(Boolean);
  console.log(`Querying Wikidata SPARQL P10283 in ${Math.ceil(oaIds.length / BATCH_OA)} batches...`);
  for (let i = 0; i < oaIds.length; i += BATCH_OA) {
    const slice = oaIds.slice(i, i + BATCH_OA);
    const vals = slice.map((id) => `"${id}"`).join(' ');
    const query = `
      SELECT ?oa ?img ?logo ?coat WHERE {
        VALUES ?oa { ${vals} }
        ?item wdt:P10283 ?oa .
        OPTIONAL { ?item wdt:P18 ?img . }
        OPTIONAL { ?item wdt:P154 ?logo . }
        OPTIONAL { ?item wdt:P94 ?coat . }
        FILTER(BOUND(?img) || BOUND(?logo) || BOUND(?coat))
      }
    `;
    try {
      const rows = await runSparql(query);
      for (const b of rows) {
        const oa = b.oa?.value;
        addMedia(oa, b.img?.value, b.logo?.value || b.coat?.value);
      }
    } catch (err) {
      console.warn(`SPARQL P10283 batch ${i} failed:`, err.message);
    }
    if ((i / BATCH_OA) % 5 === 0) {
      console.log(`  P10283 progress: ${Math.min(i + BATCH_OA, oaIds.length)}/${oaIds.length} (matched: ${mediaByOa.size})`);
    }
    await sleep(220);
  }
  console.log(`After P10283 pass: ${mediaByOa.size} universities have Wikidata P18/P154/P94 media.`);

  // Step 2B: Batch Wikidata SPARQL by ROR ID (P6782) for universities still missing image_url
  const missingForRor = universities.filter((u) => {
    const m = mediaByOa.get(u.openalex_id);
    return (!m || !m.imgs.length) && rorByOa.has(u.openalex_id);
  });
  const oaByRor = new Map();
  for (const u of missingForRor) {
    oaByRor.set(rorByOa.get(u.openalex_id), u.openalex_id);
  }
  const rorList = [...oaByRor.keys()];
  const BATCH_ROR = 350;
  console.log(`Querying Wikidata SPARQL P6782 (ROR) for ${rorList.length} remaining universities...`);
  for (let i = 0; i < rorList.length; i += BATCH_ROR) {
    const slice = rorList.slice(i, i + BATCH_ROR);
    const vals = slice.map((id) => `"${id}"`).join(' ');
    const query = `
      SELECT ?ror ?img ?logo ?coat WHERE {
        VALUES ?ror { ${vals} }
        ?item wdt:P6782 ?ror .
        OPTIONAL { ?item wdt:P18 ?img . }
        OPTIONAL { ?item wdt:P154 ?logo . }
        OPTIONAL { ?item wdt:P94 ?coat . }
        FILTER(BOUND(?img) || BOUND(?logo) || BOUND(?coat))
      }
    `;
    try {
      const rows = await runSparql(query);
      for (const b of rows) {
        const oa = oaByRor.get(b.ror?.value);
        addMedia(oa, b.img?.value, b.logo?.value || b.coat?.value);
      }
    } catch (err) {
      console.warn(`SPARQL P6782 batch ${i} failed:`, err.message);
    }
    if ((i / BATCH_ROR) % 5 === 0) {
      console.log(`  P6782 progress: ${Math.min(i + BATCH_ROR, rorList.length)}/${rorList.length} (matched: ${mediaByOa.size})`);
    }
    await sleep(220);
  }
  console.log(`After P6782 ROR pass: ${mediaByOa.size} universities have Wikidata media.`);

  // Step 2C: English Wikipedia pageimages batch fallback for top 800 ranked universities still without campus photo
  const topMissingWiki = universities.slice(0, 800).filter((u) => {
    const m = mediaByOa.get(u.openalex_id);
    return !m || !m.imgs.length;
  });
  console.log(`Querying Wikipedia pageimages API for ${topMissingWiki.length} top-800 universities missing campus photo...`);
  const BATCH_WIKI = 40;
  for (let i = 0; i < topMissingWiki.length; i += BATCH_WIKI) {
    const slice = topMissingWiki.slice(i, i + BATCH_WIKI);
    const titles = slice.map((u) => u.name);
    try {
      const imgMap = await fetchWikipediaBatchImages(titles);
      for (const u of slice) {
        const found = imgMap.get(u.name);
        if (found) addMedia(u.openalex_id, found, null);
      }
    } catch (err) {
      console.warn(`Wikipedia batch ${i} failed:`, err.message);
    }
    await sleep(150);
  }

  // Step 3: Assign strictly unique verified image_url (Set) & official logo_url
  const usedImages = new Set();
  const usedLogos = new Set();
  let withPhoto = 0;
  let withLogo = 0;
  let duplicatesSkipped = 0;

  for (const u of universities) {
    const m = mediaByOa.get(u.openalex_id);
    if (m && m.imgs.length) {
      for (const cand of m.imgs) {
        if (!isValidCampusPhotoUrl(cand)) continue;
        const key = normalizeImageKey(cand);
        if (usedImages.has(key)) {
          duplicatesSkipped++;
          continue;
        }
        usedImages.add(key);
        u.image_url = cand;
        withPhoto++;
        break;
      }
    }
    if (m && m.logos.length) {
      for (const cand of m.logos) {
        if (!isValidLogoUrl(cand)) continue;
        const key = normalizeImageKey(cand);
        if (usedLogos.has(key)) continue;
        usedLogos.add(key);
        u.logo_url = cand;
        withLogo++;
        break;
      }
    }
  }

  // Verification audit before saving
  const verifySet = new Set();
  let dupErrors = 0;
  let stockErrors = 0;
  for (const u of universities) {
    if (u.image_url) {
      if (STOCK_RX.test(u.image_url)) stockErrors++;
      const k = normalizeImageKey(u.image_url);
      if (verifySet.has(k)) dupErrors++;
      verifySet.add(k);
    }
  }
  if (dupErrors > 0 || stockErrors > 0) {
    throw new Error(`Integrity check failed: dupErrors=${dupErrors}, stockErrors=${stockErrors}`);
  }

  // Step 4A: Save public/data/world_ml.json
  fs.writeFileSync(WORLD_JSON_PATH, JSON.stringify(universities), 'utf8');

  // Step 4B: Update data/navigator.db world_institutions (add image_url & logo_url columns if missing)
  const cols = new Set(db.prepare('PRAGMA table_info(world_institutions)').all().map((c) => c.name));
  if (!cols.has('image_url')) db.exec('ALTER TABLE world_institutions ADD COLUMN image_url TEXT');
  if (!cols.has('logo_url')) db.exec('ALTER TABLE world_institutions ADD COLUMN logo_url TEXT');

  db.exec('BEGIN TRANSACTION');
  try {
    const stmt = db.prepare('UPDATE world_institutions SET global_ranking = ?, image_url = ?, logo_url = ? WHERE openalex_id = ?');
    for (const u of universities) {
      stmt.run(u.global_ranking, u.image_url, u.logo_url, u.openalex_id);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    db.close();
  }

  console.log('\n=== REAL CAMPUS MEDIA FETCH COMPLETE ===');
  console.log(JSON.stringify({
    total_universities: universities.length,
    unique_verified_campus_photos: withPhoto,
    honest_null_photos: universities.length - withPhoto,
    unique_official_logos: withLogo,
    duplicate_images_skipped: duplicatesSkipped,
    duplicate_images_final: dupErrors,
    stock_urls_final: stockErrors,
    top_10: universities.slice(0, 10).map((u) => ({
      rank: u.global_ranking,
      name: u.name,
      has_photo: Boolean(u.image_url),
      has_logo: Boolean(u.logo_url),
    })),
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
