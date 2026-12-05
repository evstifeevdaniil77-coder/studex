const fs = require('fs');
const vm = require('vm');

const appCode = fs.readFileSync('C:/studex/public/app.js', 'utf8');
const mmt = JSON.parse(fs.readFileSync('C:/studex/public/data/mmt_ml.json', 'utf8'));
const world = JSON.parse(fs.readFileSync('C:/studex/public/data/world_ml.json', 'utf8'));

const mmtMap = new Map(mmt.map((r) => [Number(r.combo_id), r]));
const state = {
  cluster: 1,
  score: 240,
  mmtBudget: 5000,
  mmtShowOverBudget: false,
  level: '',
  tuitionFilter: '',
  mmtAllRows: mmt,
  mmtMlMap: mmtMap,
  abroadGpa: 3.5,
  abroadBudget: 10000,
  abroadIelts: '6.5',
  abroadRegion: '',
  abroadMajor: '',
  abroadTier: '',
  abroadGrantsOnly: false,
  abroadStrictBudget: false,
};

function extractBetween(startMarker, endMarker) {
  const s = appCode.indexOf(startMarker);
  const e = appCode.indexOf(endMarker, s);
  if (s < 0 || e < 0) throw new Error('Marker not found: ' + startMarker);
  return appCode.slice(s, e);
}

const helpersCode = [
  extractBetween('const CITY_RU =', 'const state = {'),
  extractBetween('function getMmtMl(', 'function buildCard('),
  extractBetween('function evaluateAbroadFit(', 'function formatWorldTuition('),
].join('\n');

const sandbox = {
  state,
  $: () => null,
  usd: new Intl.NumberFormat('en-US'),
  pickSearchInput: { value: '' },
  globalSearch: { value: '' },
  STUDY_FORM_LABELS: {
    'рӯзона': 'Очная',
    'ғоибона': 'Заочная',
    'фосилавӣ': 'Дистанционная',
    'шабона': 'Вечерняя',
  },
  Math, Number, String, Array, Map, Set, Object, Boolean, RegExp, parseFloat, parseInt, isFinite,
};
vm.createContext(sandbox);
vm.runInContext(helpersCode, sandbox);

function testMmt(q) {
  sandbox.pickSearchInput.value = q;
  const res = sandbox.filteredPick();
  return {
    count: res.items.length,
    overBudget: res.overBudgetCount,
    top3: res.items.slice(0, 3).map((r) =>
      `${r.specialty} | ${sandbox.getShortTjUni(r.university).short} (${r.city}) | ${r.tuition_type} ${r.price_tjs} TJS | cutoff=${r.estimated_cutoff_score} chance=${sandbox.calcPersonalMmtChance(r)}%`
    ),
  };
}

function testWorld(q) {
  const qLow = q.trim().toLowerCase();
  const { tokenGroups, directBoostTerms, countryMatch, uniAliasMatch, isHumanMed } = sandbox.expandSearchQuery(qLow);
  const filtered = [];
  const searchBonusMap = new Map();
  const vetRx = /байтор|ветерин|veterinar/i;
  for (const u of world) {
    if (isHumanMed && vetRx.test(u.name || '')) continue;
    if (tokenGroups.length) {
      const fieldsTxt = Array.isArray(u.fields) ? u.fields.join(' ') : '';
      const topicsTxt = Array.isArray(u.top_topics) ? u.top_topics.join(' ') : '';
      const nameLow = (u.name || '').toLowerCase();
      const countryLow = (u.country || '').toLowerCase();
      const hay = `${nameLow} ${countryLow} ${u.city || ''} ${u.country_code || ''} ${fieldsTxt} ${topicsTxt} ${u.instruction_language || ''} ${u.scholarships || ''} ${u.global_ranking || ''} ${u.ml_tier || ''} ${u.ml_tier_label || ''}`.toLowerCase();
      if (!tokenGroups.every((alts) => alts.some((term) => sandbox.matchTermInText(hay, term)))) continue;
      let qBonus = 0;
      const primaryTarget = uniAliasMatch || qLow;
      if (primaryTarget && sandbox.matchTermInText(nameLow, primaryTarget)) {
        qBonus += 42;
        if (nameLow.startsWith(primaryTarget)) qBonus += 14;
        if (/\b(division|branch|school of|faculty of|poliklinik)\b/i.test(nameLow)) qBonus -= 18;
      }
      if (countryMatch && countryLow === countryMatch) qBonus += 25;
      const specHay = `${nameLow} ${topicsTxt.toLowerCase()}`;
      for (const bt of directBoostTerms) {
        if (sandbox.matchTermInText(nameLow, bt)) qBonus += 24;
        else if (sandbox.matchTermInText(specHay, bt)) qBonus += 12;
      }
      searchBonusMap.set(u.openalex_id, Math.min(70, qBonus));
    }
    filtered.push(u);
  }
  const fitCache = new Map();
  const rankScoreCache = new Map();
  for (const u of filtered) {
    const fit = sandbox.evaluateAbroadFit(u).fit;
    fitCache.set(u.openalex_id, fit);
    const rankNum = parseInt(String(u.global_ranking || '').replace('#', ''), 10) || 9999;
    const prestige = Math.max(0, 40 - Math.log10(rankNum) * 10) + (u.ml_tier === 'Tier 1' ? 8 : u.ml_tier === 'Tier 2' ? 4 : 0);
    const qBonus = searchBonusMap.get(u.openalex_id) || 0;
    rankScoreCache.set(u.openalex_id, qBonus + fit * 0.65 + prestige);
  }
  filtered.sort((a, b) => {
    const sa = rankScoreCache.get(a.openalex_id) || 0;
    const sb = rankScoreCache.get(b.openalex_id) || 0;
    if (Math.abs(sb - sa) > 1e-6) return sb - sa;
    return (b.cited_by_count || 0) - (a.cited_by_count || 0);
  });
  return {
    count: filtered.length,
    top3: filtered.slice(0, 3).map((u) =>
      `${u.name} (${u.country}, ${u.global_ranking}, ${u.ml_tier}) | $${u.tuition_usd}/yr | IELTS ${u.min_ielts} | Match ${fitCache.get(u.openalex_id)}%`
    ),
  };
}

const queries = [
  ['1. Германия (World)', 'Германия', 'world'],
  ['2a. Олмон (World)', 'Олмон', 'world'],
  ['2b. Хитой (World)', 'Хитой', 'world'],
  ['3a. Harvard (World)', 'Harvard', 'world'],
  ['3b. Гарвард (World)', 'Гарвард', 'world'],
  ['4a. медицина (MMT)', 'медицина', 'mmt'],
  ['4b. медицина (World)', 'медицина', 'world'],
  ['5a. стоматология (MMT)', 'стоматология', 'mmt'],
  ['5b. дандонпизишкӣ (MMT)', 'дандонпизишкӣ', 'mmt'],
  ['5c. стоматология (World)', 'стоматология', 'world'],
  ['6a. IT (MMT)', 'IT', 'mmt'],
  ['6b. программирование (MMT)', 'программирование', 'mmt'],
  ['6c. IT (World)', 'IT', 'world'],
  ['6d. программирование (World)', 'программирование', 'world'],
  ['7a. экономика (MMT)', 'экономика', 'mmt'],
  ['7b. молия (MMT)', 'молия', 'mmt'],
  ['7c. экономика (World)', 'экономика', 'world'],
  ['8a. ТНУ (MMT)', 'ТНУ', 'mmt'],
  ['8b. Донишгоҳи миллӣ (MMT)', 'Донишгоҳи миллӣ', 'mmt'],
  ['9a. Душанбе (MMT)', 'Душанбе', 'mmt'],
  ['9b. Худжанд (MMT)', 'Худжанд', 'mmt'],
  ['10a. грант (World)', 'грант', 'world'],
  ['10b. бесплатно (World)', 'бесплатно', 'world'],
  ['10c. грант (MMT)', 'грант', 'mmt'],
  ['10d. бесплатно (MMT)', 'бесплатно', 'mmt'],
];

for (const [label, q, target] of queries) {
  const r = target === 'mmt' ? testMmt(q) : testWorld(q);
  console.log(`\n=== ${label} === count=${r.count}` + (r.overBudget !== undefined ? ` (overBudget=${r.overBudget})` : ''));
  if (!r.top3.length) console.log('  (нет результатов)');
  r.top3.forEach((line, i) => console.log(`  ${i + 1}. ${line}`));
}
