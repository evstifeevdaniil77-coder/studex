'use strict';

const MAX_SLOTS = 12;
const PAGE_SIZE = 20;
const STORAGE_KEY = 'mmt_12mest_sheet_v1';
const ABROAD_STORAGE_KEY = 'mmt_12mest_abroad_v1';

// Официальные 5 кластеров ММТ НТЦ
const CLUSTERS = {
  1: { name: 'Естественный и технический',
       compA: 'Математика (проф.), физика, химия + таджикский язык (баз.) — после 11 кл.',
       compB: 'Математика, физика, основы информатики — после 9 кл.' },
  2: { name: 'Экономика и география',
       compA: 'Математика (проф.), география, иностранный язык + таджикский язык (баз.) — после 11 кл.',
       compB: 'Математика, география, обществоведение — после 9 кл.' },
  3: { name: 'Филология, педагогика и искусство',
       compA: 'Таджикский язык и литература (проф.), история / иностранный язык — после 11 кл.',
       compB: 'Таджикский язык, литература, история — после 9 кл.' },
  4: { name: 'Обществоведение и право',
       compA: 'История (проф.), основы государства и права, иностранный язык — после 11 кл.',
       compB: 'История, основы государства и права, таджикский язык — после 9 кл.' },
  5: { name: 'Медицина, биология и спорт',
       compA: 'Химия (проф.), биология (проф.), физика + таджикский язык (баз.) — после 11 кл.',
       compB: 'Химия, биология, естествознание — после 9 кл.' },
};

const ABROAD_DIRECTIONS = {
  1: 'IT, инженерия и техника',
  2: 'Экономика и бизнес',
  3: 'Медицина и биотех',
  4: 'Гуманитарные науки и право',
  5: 'Естественные науки',
};

// Таджикские названия городов в базе → русские подписи
const CITY_RU = {
  'Хуҷанд': 'Худжанд', 'Кӯлоб': 'Куляб', 'Хоруғ': 'Хорог', 'Данғара': 'Дангара',
  'Мастчоҳ': 'Матча', 'Бӯстон': 'Бустон', 'Панҷакент': 'Пенджикент', 'Ёвон': 'Яван',
  'Ҷаббор Расулов': 'Дж. Расулов', 'Ҳисор': 'Гиссар', 'Ваҳдат': 'Вахдат',
  'Ҷалолиддини Балхӣ': 'Дж. Балхи', 'Мир Сайид Алии Ҳамадонӣ': 'Хамадони',
  'Ҷайҳун': 'Джайхун', 'Шаҳритус': 'Шаартуз', 'Рӯдакӣ': 'Рудаки', 'Роғун': 'Рогун',
  'Дӯстӣ': 'Дусти', 'Қубодиён': 'Кабодиён', 'Кӯшониён': 'Кушониён',
};
const cityRu = (c) => (c ? (CITY_RU[c] || c) : '');

const STUDY_FORM_LABELS = {
  'рӯзона': 'Очная', 'ғоибона': 'Заочная', 'фосилавӣ': 'Дистанционная', 'шабона': 'Вечерняя',
};
const LANG_LABELS = { 'тоҷикӣ': 'таджикский', 'русӣ': 'русский', 'англисӣ': 'английский', 'ӯзбекӣ': 'узбекский' };

const TJ_UNI_SHORT_RULES = [
  { match: 'Донишгоҳи миллии Тоҷикистон', short: 'ТНУ', aliases: 'дмт национальный' },
  { match: 'Донишгоҳи техникии Тоҷикистон', short: 'ТТУ', aliases: 'дтт политех осими' },
  { match: 'Донишгоҳи аграрии Тоҷикистон', short: 'ДАТ', aliases: 'тау аграрный' },
  { match: 'Донишгоҳи давлатии тиббии Тоҷикистон', short: 'ТГМУ', aliases: 'мед медунивер сино' },
  { match: 'Донишгоҳи давлатии тиббии Хатлон', short: 'ХГМУ', aliases: 'мед хатлон' },
  { match: 'Донишгоҳи (славянии) Россия ва Тоҷикистон', short: 'РТСУ', aliases: 'славянский' },
  { match: 'Донишгоҳи технологии Тоҷикистон', short: 'ТУТ', aliases: 'технологический' },
  { match: 'Донишгоҳи давлатии омӯзгории Тоҷикистон', short: 'ТГПУ', aliases: 'пед педагогический айни' },
  { match: 'Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон', short: 'ТГФЭУ', aliases: 'финэк финансы' },
  { match: 'Донишгоҳи давлатии тиҷорати Тоҷикистон', short: 'ТГУК', aliases: 'коммерции торговый' },
  { match: 'Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон', short: 'МУТПТ', aliases: 'туризм' },
  { match: 'Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон', short: 'ТГИЯ', aliases: 'инъяз языковой' },
  { match: 'Академияи идоракунии давлатии', short: 'АГУ', aliases: 'госуправления' },
  { match: 'Донишгоҳи Осиёи Марказӣ', short: 'УЦА', aliases: 'uca центральной азии' },
  { match: 'Донишгоҳи давлатии Хуҷанд', short: 'ХГУ', aliases: 'худжандский гафуров' },
  { match: 'Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон', short: 'ТГУПБП', aliases: 'право бизнес' },
  { match: 'Донишгоҳи давлатии Бохтар', short: 'БГУ', aliases: 'бохтарский' },
  { match: 'Донишгоҳи давлатии Кӯлоб', short: 'КГУ', aliases: 'кулябский' },
  { match: 'Донишгоҳи давлатии Данғара', short: 'ДГУ', aliases: 'дангаринский' },
  { match: 'Донишгоҳи давлатии Хоруғ', short: 'ХорГУ', aliases: 'хорогский' },
  { match: 'Донишгоҳи инноватсия ва технологияҳои рақамии Тоҷикистон', short: 'УИЦТ', aliases: 'цифровых технологий' },
  { match: 'Донишкадаи политехникии Донишгоҳи техникии Тоҷикистон', short: 'ХПИ ТТУ', aliases: 'политех худжанд' },
  { match: 'Донишкадаи кӯҳӣ-металлургии Тоҷикистон', short: 'ГМИТ', aliases: 'горно металлургический' },
  { match: 'Донишкадаи энергетикии Тоҷикистон', short: 'ТЭИ', aliases: 'энергетический' },
  { match: 'Донишкадаи давлатии фарҳанг ва санъати Тоҷикистон', short: 'ТГИКИ', aliases: 'культуры искусств' },
  { match: 'Донишкадаи тарбияи ҷисмонии Тоҷикистон', short: 'ИФК', aliases: 'физкультуры спорт' },
  { match: 'Ломоносов', short: 'МГУ (филиал)', aliases: 'мгу ломоносова' },
  { match: 'МИСиС', short: 'МИСиС (филиал)', aliases: 'мисис' },
  { match: 'энергетикии Москва', short: 'МЭИ (филиал)', aliases: 'мэи' },
];

const ABROAD_SHORT_RULES = [
  ['Massachusetts Institute of Technology', 'MIT'], ['Harvard University', 'Harvard'],
  ['Stanford University', 'Stanford'], ['University of Oxford', 'Oxford'],
  ['University of Cambridge', 'Cambridge'], ['California Institute of Technology', 'Caltech'],
  ['ETH Zurich', 'ETH Zurich'], ['Lomonosov Moscow State', 'МГУ'],
  ['Higher School of Economics', 'ВШЭ'], ['Nazarbayev University', 'Nazarbayev Univ.'],
  ['Technical University of Munich', 'TUM'], ['National University of Singapore', 'NUS'],
];

function getShortTjUni(uniName) {
  if (!uniName) return { short: 'ВУЗ', aliases: '' };
  const low = uniName.toLowerCase();
  for (const rule of TJ_UNI_SHORT_RULES) {
    if (low.includes(rule.match.toLowerCase())) return rule;
  }
  if (low.startsWith('коллеҷи тибб')) return { short: 'Медколледж', aliases: 'медицинский колледж' };
  if (low.startsWith('коллеҷи омӯзгор')) return { short: 'Педколледж', aliases: 'педагогический колледж' };
  if (low.startsWith('коллеҷи ')) return { short: 'Колледж', aliases: 'колледж' };
  return { short: uniName.split(/\s+/).slice(0, 2).join(' '), aliases: '' };
}

function getShortAbroadUni(name) {
  if (!name) return 'Вуз';
  const low = name.toLowerCase();
  for (const [m, s] of ABROAD_SHORT_RULES) if (low.includes(m.toLowerCase())) return s;
  return name.length > 28 ? name.slice(0, 26) + '…' : name;
}

// ---------- Состояние ----------
const WORLD_PAGE_SIZE = 30;
const WORLD_REGION_CODES = {
  us_ca: new Set(['US', 'CA']),
  eu: new Set([
    'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'SE', 'NO', 'DK', 'FI', 'CH', 'AT',
    'IE', 'PL', 'CZ', 'PT', 'GR', 'HU', 'RO', 'BG', 'HR', 'SK', 'SI', 'LT', 'LV',
    'EE', 'LU', 'MT', 'CY', 'IS', 'RS', 'UA', 'TR',
  ]),
  cis: new Set(['RU', 'KZ', 'UZ', 'BY', 'AZ', 'AM', 'GE', 'KG', 'TJ', 'MD', 'TM']),
  asia: new Set([
    'CN', 'JP', 'KR', 'SG', 'HK', 'TW', 'IN', 'MY', 'TH', 'ID', 'VN', 'PH', 'PK',
    'BD', 'AE', 'SA', 'QA', 'IL', 'IR', 'AU', 'NZ',
  ]),
};

const state = {
  screen: 'pick',
  cluster: 1,
  score: 200,
  level: 'ВУЗ',
  pickSort: 'ml', // 'ml' | 'default'
  pickData: null,
  pickShown: PAGE_SIZE,
  pickFetchId: 0,
  mmtMlMap: new Map(),
  abroadBudget: 20000,
  abroadDirection: 1,
  abroadCertType: 'IELTS', // 'IELTS' | 'TOEFL' | 'NONE'
  abroadIelts: '6.5',
  abroadToefl: '90',
  abroadRegion: '',
  abroadTier: '', // '' | 'Tier 1' | 'Tier 2' | 'Tier 3'
  abroadLoaded: false,
  worldMlData: null,
  worldMlFiltered: [],
  worldMlShown: WORLD_PAGE_SIZE,
  worldPage: 1,
  worldTotalPages: 1,
  worldFetchId: 0,
  sheetTab: 'mmt',
  sheet: loadSheet(),
  abroadSaved: loadAbroadSaved(),
  messenger: 'Telegram',
  tgUser: null,
};

const $ = (s) => document.querySelector(s);
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat('en-US');

function el(tag, attrs = {}, text) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}

function loadSheet() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, MAX_SLOTS) : [];
  } catch { return []; }
}
function saveSheet() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sheet)); } catch { /* ignore */ } }
function loadAbroadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(ABROAD_STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveAbroadSaved() { try { localStorage.setItem(ABROAD_STORAGE_KEY, JSON.stringify(state.abroadSaved)); } catch { /* ignore */ } }

const inSheet = (id) => state.sheet.some((x) => x.combo_id === id);
const inAbroadSaved = (id) => state.abroadSaved.some((x) => x.openalex_id === id);

// ---------- Модальные окна: анимация Top Layer + fallback ----------
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) return false;
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}
function supportsTopLayerExit() {
  return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}
async function closeTopLayer(dialog) {
  if (!dialog?.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}
function setupDialog(dialog) {
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeTopLayer(dialog); });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right;
      if (!inside) closeTopLayer(dialog);
    });
  }
}
const uniDetailDialog = $('#uni-detail-dialog');
const agencyDialog = $('#agency-dialog');
setupDialog(uniDetailDialog);
setupDialog(agencyDialog);

// ---------- Статусы (Apple Liquid Glass: графитовый + изумрудный) ----------
function chanceInfo(chance) {
  if (chance === 'high')    return { text: 'Проходишь по баллам', seg: 'is-pass', color: '#0F766E' };
  if (chance === 'working') return { text: 'Шанс на грани',       seg: 'is-risk', color: '#D97706' };
  if (chance === 'risk')    return { text: 'Нужно больше баллов', seg: 'is-low',  color: '#DC2626' };
  return { text: 'Проходной уточняется', seg: 'is-pending', color: '#64748B' };
}

function pluralizeRu(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

function formatSpecialtiesCount(n) {
  const noun = pluralizeRu(n, 'специальность', 'специальности', 'специальностей');
  return `Подходит ${fmt.format(n)} ${noun}`;
}

function formatUnisCount(n) {
  const noun = pluralizeRu(n, 'вуз', 'вуза', 'вузов');
  return `Подходит ${fmt.format(n)} ${noun}`;
}

function mmtPrice(r) {
  if (r.price_display) return r.price_display;
  if (r.tuition_type === 'budget') return 'Бюджет · 0 сомони/год';
  if (r.price_tjs) return `${fmt.format(r.price_tjs)} сомони/год`;
  return r.uni_contract_range ? `${r.uni_contract_range} сомони/год` : 'Цена уточняется';
}

function abroadCostUsd(u) {
  const t = u.tuition_info || {};
  if (typeof t.exact_usd === 'number') return t.exact_usd;
  if (typeof u.base_tuition_usd === 'number') return u.base_tuition_usd;
  return null;
}

function abroadPrice(u) {
  const t = u.tuition_info || {};
  if (t.tuition_display || t.display) return t.tuition_display || t.display;
  const c = abroadCostUsd(u);
  return c !== null ? `$${usd.format(c)}/год` : 'Цена уточняется';
}

function hasGrant(u) {
  if (abroadCostUsd(u) === 0) return true;
  const txt = `${u.scholarships_grants || ''} ${u.tuition_info?.tuition_note || ''}`.toLowerCase();
  return /100%|полн|full|need-blind|госгрант|стипенд|бесплатн|csc|mext|daad|квот/.test(txt);
}

// ---------- Счётчики: Шпаргалка (N/12) + пружинистый импульс ----------
let lastSavedTotal = null;

function updateCounters() {
  const mmtN = state.sheet.length;
  const abN = state.abroadSaved.length;
  const total = mmtN + abN;

  const dockLabel = $('#dock-sheet-label');
  dockLabel.textContent = `Шпаргалка (${total}/12)`;
  if (lastSavedTotal !== null && lastSavedTotal !== total) {
    dockLabel.classList.remove('is-bouncing');
    void dockLabel.offsetWidth;
    dockLabel.classList.add('is-bouncing');
  }
  lastSavedTotal = total;

  $('#dock-meter-fill').style.width = `${Math.min(100, (total / MAX_SLOTS) * 100)}%`;
  $('#sheet-mmt-count').textContent = String(mmtN);
  $('#sheet-abroad-count').textContent = String(abN);

  $('#strip-12').setAttribute('aria-valuenow', String(mmtN));
  $('#strip-title').textContent = `ММТ · ${mmtN} из ${MAX_SLOTS}`;
  $('#strip-hint').textContent = mmtN === 0 ? 'Пусто' : (mmtN === MAX_SLOTS ? 'Заполнен' : `Свободно: ${MAX_SLOTS - mmtN}`);
  document.querySelectorAll('#strip-12 .seg').forEach((s, i) => {
    const it = state.sheet[i];
    s.className = it ? 'seg ' + chanceInfo(it.chance).seg : 'seg';
  });
}

// ---------- Стартовый экран: 5 3D стеклянных шаров (Snow Globe + частицы + параллакс + гид) ----------
const INTRO_CLUSTER_GUIDES = {
  1: {
    kicker: 'Кластер 1 · IT и техника',
    world: 'MIT (США)',
    tj: 'ТТУ им. Осими и филиал МГУ',
    path: 'сдаёшь математику, физику и алгоритмы → становишься ML-инженером или разработчиком.',
  },
  2: {
    kicker: 'Кластер 2 · Экономика и география',
    world: 'Wharton / LSE',
    tj: 'ТНУ и ТГУК',
    path: 'качаешь математику, английский и аналитику → становишься финансистом или продакт-менеджером.',
  },
  3: {
    kicker: 'Кластер 3 · Филология и педагогика',
    world: 'Oxford / Harvard',
    tj: 'ТГПУ и РТСУ',
    path: 'углубляешь языки, историю и литературу → работаешь в дипломатии, медиа или образовании.',
  },
  4: {
    kicker: 'Кластер 4 · Право и обществознание',
    world: 'Yale / Stanford',
    tj: 'Юрфак ТНУ',
    path: 'изучаешь историю, право и логику → становишься юристом-международником или адвокатом.',
  },
  5: {
    kicker: 'Кластер 5 · Медицина и биология',
    world: 'Johns Hopkins',
    tj: 'ТГМУ им. Абуали ибни Сино',
    path: 'налегаешь на химию и биологию → становишься врачом или биотехнологом.',
  },
};

const introOverlay = $('#intro-overlay');
const introGuideCard = $('#intro-guide-card');
const guideChooseBtn = $('#guide-choose-btn');
const introGlobeButtons = Array.from(document.querySelectorAll('.snow-globe[data-intro-cluster]'));
let introPreviewCluster = null;
let globeRafId = null;

// Лёгкий Canvas-движок световых частиц («снежинок») внутри 5 стеклянных шаров
const globeEngines = introGlobeButtons.map((btn) => {
  const canvas = btn.querySelector('.globe-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const W = canvas ? canvas.width : 160;
  const H = canvas ? canvas.height : 160;
  const particles = Array.from({ length: 18 }, () => {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * (W * 0.38);
    return {
      x: W / 2 + Math.cos(angle) * rad,
      y: H / 2 + Math.sin(angle) * rad,
      r: 1.1 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.28,
      vy: 0.14 + Math.random() * 0.26,
      alpha: 0.35 + Math.random() * 0.55,
    };
  });
  return { btn, ctx, W, H, particles, swirl: 0 };
});

function animateGlobes() {
  if (!introOverlay || introOverlay.hidden) {
    globeRafId = null;
    return;
  }
  for (const g of globeEngines) {
    if (!g.ctx) continue;
    const { ctx, W, H, particles } = g;
    const cx = W / 2;
    const cy = H / 2;
    const maxR = W * 0.44;
    ctx.clearRect(0, 0, W, H);

    if (g.swirl > 0.01) g.swirl *= 0.96;
    else g.swirl = 0;

    for (const p of particles) {
      if (g.swirl > 0) {
        const dx = p.x - cx;
        const dy = p.y - cy;
        p.x += (-dy * 0.032 + (Math.random() - 0.5) * 0.4) * g.swirl;
        p.y += (dx * 0.032 - 0.35) * g.swirl;
      } else {
        p.x += p.vx;
        p.y += p.vy;
      }

      const dx = p.x - cx;
      const dy = p.y - cy;
      if (p.y > cy + maxR || dx * dx + dy * dy > maxR * maxR) {
        const a = -Math.PI * 0.8 + Math.random() * Math.PI * 0.6;
        const r = Math.random() * maxR * 0.85;
        p.x = cx + Math.cos(a) * r;
        p.y = cy - Math.abs(Math.sin(a) * r) - 8;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
      ctx.fill();
    }
  }
  globeRafId = requestAnimationFrame(animateGlobes);
}

if (introOverlay && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  globeRafId = requestAnimationFrame(animateGlobes);
}

// 3D-наклон и параллакс бликов внутри шаров при движении мыши
if (introOverlay && window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  introOverlay.addEventListener('mousemove', (ev) => {
    for (const btn of introGlobeButtons) {
      const rect = btn.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - (rect.left + rect.width / 2)) / (window.innerWidth * 0.35))));
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - (rect.top + rect.height / 2)) / (window.innerHeight * 0.35))));
      const rotY = (nx * 13).toFixed(2);
      const rotX = (-ny * 13).toFixed(2);
      const gx = (32 + nx * 16).toFixed(1);
      const gy = (28 + ny * 16).toFixed(1);
      btn.style.setProperty('--gx', `${gx}%`);
      btn.style.setProperty('--gy', `${gy}%`);
      btn.style.transform = `perspective(600px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    }
  });
  introOverlay.addEventListener('mouseleave', () => {
    for (const btn of introGlobeButtons) {
      btn.style.removeProperty('--gx');
      btn.style.removeProperty('--gy');
      btn.style.transform = '';
    }
  });
}

function showIntroGuide(clusterId) {
  const info = INTRO_CLUSTER_GUIDES[clusterId];
  if (!info || !introGuideCard) return;
  introPreviewCluster = clusterId;
  $('#guide-kicker').textContent = info.kicker;
  $('#guide-world').textContent = info.world;
  $('#guide-tj').textContent = info.tj;
  $('#guide-path').textContent = info.path;
  if (guideChooseBtn) guideChooseBtn.textContent = `Выбрать кластер ${clusterId} →`;

  for (const b of introGlobeButtons) {
    b.classList.toggle('is-preview', Number(b.dataset.introCluster) === clusterId);
  }
  introGuideCard.hidden = false;
  introGuideCard.classList.remove('is-animating');
  void introGuideCard.offsetWidth;
  introGuideCard.classList.add('is-animating');
}

function dismissIntro(selectedCluster = null) {
  if (!introOverlay || introOverlay.hidden) return;
  if (globeRafId) {
    cancelAnimationFrame(globeRafId);
    globeRafId = null;
  }
  if (selectedCluster) {
    state.cluster = selectedCluster;
    updateClusterUI();
    fetchPrograms();
  }
  introOverlay.classList.add('is-leaving');
  document.body.classList.remove('has-intro');
  setTimeout(() => {
    introOverlay.hidden = true;
  }, 360);
}

const isCoarsePointer = () => window.matchMedia('(pointer: coarse)').matches;

introGlobeButtons.forEach((btn, idx) => {
  const clusterId = Number(btn.dataset.introCluster);
  const shakeGlobe = () => {
    if (globeEngines[idx]) globeEngines[idx].swirl = 1.6;
  };

  btn.addEventListener('mouseenter', () => {
    shakeGlobe();
    showIntroGuide(clusterId);
  });
  btn.addEventListener('focus', () => {
    shakeGlobe();
    showIntroGuide(clusterId);
  });
  btn.addEventListener('click', () => {
    shakeGlobe();
    // На мобильном первый тап показывает карточку-гид, второй тап (или кнопка в карточке) открывает main
    if (isCoarsePointer() && introPreviewCluster !== clusterId) {
      showIntroGuide(clusterId);
      return;
    }
    dismissIntro(clusterId);
  });
});

if (guideChooseBtn) {
  guideChooseBtn.addEventListener('click', () => {
    dismissIntro(introPreviewCluster || 1);
  });
}

const introSkipBtn = $('#intro-skip-btn');
if (introSkipBtn) {
  introSkipBtn.addEventListener('click', () => dismissIntro(null));
}

// ---------- Навигация (вкладки в верхней стеклянной шапке) ----------
function showScreen(name) {
  state.screen = name;
  for (const id of ['pick', 'abroad', 'sheet']) $('#screen-' + id).hidden = id !== name;

  for (const btn of document.querySelectorAll('#mode-switch [data-nav]')) {
    const active = btn.dataset.nav === name;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }

  if (name === 'abroad' && !state.abroadLoaded) {
    state.abroadLoaded = true;
    fetchWorld(1);
  }
  if (name === 'sheet') renderSheet();
  updateCounters();
  window.scrollTo({ top: 0 });
}

$('#brand-home').addEventListener('click', () => showScreen('pick'));
for (const btn of document.querySelectorAll('#mode-switch [data-nav]')) {
  btn.addEventListener('click', () => showScreen(btn.dataset.nav));
}

// ---------- Поиск в шапке ----------
const searchToggle = $('#search-toggle');
const searchRow = $('#search-row');
const globalSearch = $('#global-search');

searchToggle.addEventListener('click', () => {
  const open = searchRow.hidden;
  searchRow.hidden = !open;
  searchToggle.setAttribute('aria-expanded', String(open));
  if (open) {
    globalSearch.focus();
  } else if (globalSearch.value) {
    globalSearch.value = '';
    onSearchInput();
  }
});

let searchTimer;
function onSearchInput() {
  if (state.screen === 'abroad') {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => fetchWorld(1), 250);
  } else {
    if (state.screen !== 'pick') showScreen('pick');
    state.pickShown = PAGE_SIZE;
    renderPickList();
  }
}
globalSearch.addEventListener('input', onSearchInput);

// ---------- Кастомные стеклянные выпадающие списки (.cselect) ----------
function closeAllCustomSelects(except = null) {
  for (const cs of document.querySelectorAll('.cselect.is-open')) {
    if (cs === except) continue;
    cs.classList.remove('is-open');
    const trig = cs.querySelector('.cselect-trigger');
    const menu = cs.querySelector('.cselect-menu');
    if (trig) trig.setAttribute('aria-expanded', 'false');
    if (menu) menu.hidden = true;
  }
}

function initCustomSelect(cs, onChange) {
  if (!cs) return;
  const hiddenInput = cs.querySelector('input[type="hidden"]');
  const trigger = cs.querySelector('.cselect-trigger');
  const valSpan = cs.querySelector('.cselect-val');
  const menu = cs.querySelector('.cselect-menu');

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = !cs.classList.contains('is-open');
    closeAllCustomSelects(cs);
    cs.classList.toggle('is-open', willOpen);
    trigger.setAttribute('aria-expanded', String(willOpen));
    menu.hidden = !willOpen;
  });

  menu.addEventListener('click', (e) => {
    const opt = e.target.closest('.cselect-opt');
    if (!opt) return;
    const val = opt.dataset.value ?? '';
    hiddenInput.value = val;
    valSpan.textContent = opt.textContent;
    for (const li of menu.querySelectorAll('.cselect-opt')) {
      const sel = li === opt;
      li.classList.toggle('is-selected', sel);
      li.setAttribute('aria-selected', String(sel));
    }
    closeAllCustomSelects();
    if (onChange) onChange(val);
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.cselect')) closeAllCustomSelects();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAllCustomSelects();
});

// ---------- Пульт ММТ (тонкий слайдер с квадратным бегунком охры, без пузырька) ----------
const scoreInput = $('#pick-score');
const scoreSlider = $('#pick-score-slider');

function updateScoreSliderVisual(v) {
  const pct = Math.max(0, Math.min(100, (v / 300) * 100));
  scoreSlider.style.setProperty('--pct', `${pct}%`);
}

function setScore(raw, source) {
  const v = Math.max(0, Math.min(300, Math.round(Number(raw) || 0)));
  state.score = v;
  if (source !== 'input') scoreInput.value = String(v);
  if (source !== 'slider') scoreSlider.value = String(v);
  updateScoreSliderVisual(v);
  clearTimeout(window._st);
  window._st = setTimeout(fetchPrograms, 200);
}
scoreSlider.addEventListener('input', () => setScore(scoreSlider.value, 'slider'));
scoreInput.addEventListener('input', () => { if (scoreInput.value !== '') setScore(scoreInput.value, 'input'); });
scoreInput.addEventListener('blur', () => { scoreInput.value = String(state.score); });
updateScoreSliderVisual(state.score);

function updateClusterUI() {
  for (const b of document.querySelectorAll('#cluster-row .cluster-btn')) {
    b.setAttribute('aria-checked', String(Number(b.dataset.cluster) === state.cluster));
  }
  const c = CLUSTERS[state.cluster];
  $('#cluster-subjects').textContent = `Экзамены: ${state.level === 'Колледж' ? c.compB : c.compA}`;
}
for (const b of document.querySelectorAll('#cluster-row .cluster-btn')) {
  b.addEventListener('click', () => {
    state.cluster = Number(b.dataset.cluster);
    updateClusterUI();
    fetchPrograms();
  });
}

initCustomSelect($('#cselect-city'), () => fetchPrograms());
initCustomSelect($('#cselect-level'), (val) => {
  state.level = val || 'ВУЗ';
  updateClusterUI();
  fetchPrograms();
});
initCustomSelect($('#cselect-ag-region'));

async function fetchPrograms() {
  const myId = ++state.pickFetchId;
  const params = new URLSearchParams({
    cluster: String(state.cluster),
    level: state.level,
    score: String(state.score),
  });
  const city = $('#pick-city').value;
  if (city) params.set('city', city);

  $('#pick-count').textContent = 'Загрузка…';
  try {
    const r = await fetch('/api/specialties?' + params);
    const data = await r.json();
    if (myId !== state.pickFetchId) return;
    if (!r.ok) { $('#pick-count').textContent = data.error || 'Ошибка загрузки'; return; }
    state.pickData = data;
    state.pickShown = PAGE_SIZE;
    renderPickList();
  } catch {
    if (myId === state.pickFetchId) $('#pick-count').textContent = 'Нет связи с сервером';
  }
}

async function loadMmtMl() {
  try {
    const r = await fetch('/data/mmt_ml.json');
    if (!r.ok) return;
    const rows = await r.json();
    if (!Array.isArray(rows)) return;
    const map = new Map();
    for (const item of rows) map.set(Number(item.combo_id), item);
    state.mmtMlMap = map;
    if (state.pickData) renderPickList();
  } catch { /* fallback без ML */ }
}

function getMmtMl(r) {
  if (!r || !state.mmtMlMap.size) return null;
  return state.mmtMlMap.get(Number(r.combo_id)) || null;
}

for (const btn of document.querySelectorAll('#pick-sort-switch .sort-btn')) {
  btn.addEventListener('click', () => {
    state.pickSort = btn.dataset.sort || 'ml';
    for (const b of document.querySelectorAll('#pick-sort-switch .sort-btn')) {
      b.setAttribute('aria-pressed', String(b === btn));
    }
    state.pickShown = PAGE_SIZE;
    renderPickList();
  });
}

function filteredPick() {
  const rows = state.pickData?.results || [];
  const q = globalSearch.value.trim().toLowerCase();
  let out = rows;
  if (q) {
    const tokens = q.split(/\s+/).filter(Boolean);
    out = rows.filter((r) => {
      const b = getShortTjUni(r.university);
      const hay = `${r.specialty} ${r.university} ${b.short} ${b.aliases} ${r.city || ''} ${cityRu(r.city)} ${r.code || ''}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }
  if (state.pickSort === 'ml' && state.mmtMlMap.size > 0) {
    return [...out].sort((a, b) => {
      const ma = getMmtMl(a)?.chance_score ?? -1;
      const mb = getMmtMl(b)?.chance_score ?? -1;
      return mb - ma;
    });
  }
  return out;
}

// Единая плотная карточка программы (#FFFDF9) с 4 обязательными полями фактов
function buildCard({ tag, chipText, chipCls, mlBadge, title, scoreFact, seatsFact, cityFact, siteUrl, price, priceFree, added, onOpen, onToggle, ariaTitle }) {
  const li = el('li');
  const art = el('article', { class: 'uni-card' });

  const head = el('header');
  head.append(
    el('span', { class: 'uni-tag' }, tag),
    el('span', { class: `status-chip ${chipCls}` }, chipText),
  );
  if (mlBadge) {
    head.append(el('span', { class: `ml-pill ml-pill-${mlBadge.type}` }, mlBadge.text));
  }

  const h3 = el('h3');
  const link = el('button', { type: 'button', class: 'card-link', 'aria-label': ariaTitle || title }, title);
  link.addEventListener('click', onOpen);
  h3.append(link);

  // 4 обязательных поля: 1) Проходной балл, 2) Места, 3) Город, 4) Сайт вуза →
  const facts = el('div', { class: 'card-facts-grid' });
  const f1 = el('span', { class: 'card-fact' });
  f1.append(el('strong', {}, 'Балл: '), document.createTextNode(scoreFact));

  const f2 = el('span', { class: 'card-fact' });
  f2.append(el('strong', {}, 'Места: '), document.createTextNode(seatsFact));

  const f3 = el('span', { class: 'card-fact' });
  f3.append(el('strong', {}, 'Город: '), document.createTextNode(cityFact));

  const f4 = el('span', { class: 'card-fact' });
  if (siteUrl) {
    f4.append(el('a', {
      class: 'uni-site-link',
      href: siteUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Сайт вуза →'));
  } else {
    f4.append(el('span', { class: 'uni-site-stub' }, 'Сайт: в каталоге НТЦ'));
  }
  facts.append(f1, f2, f3, f4);

  const foot = el('footer');
  const btn = el('button', { type: 'button', class: 'btn-add' + (added ? ' is-in' : ''), 'aria-pressed': String(added) },
    added ? '✓ В списке' : '+ В шпаргалку');
  btn.addEventListener('click', () => {
    const nowIn = onToggle();
    btn.classList.toggle('is-in', nowIn);
    btn.setAttribute('aria-pressed', String(nowIn));
    btn.textContent = nowIn ? '✓ В списке' : '+ В шпаргалку';
  });
  foot.append(el('span', { class: 'price' + (priceFree ? ' is-free' : '') }, price), btn);

  art.append(head, h3, facts, foot);
  li.append(art);
  return li;
}

// Компактная стеклянная карточка лидера выдачи (без пустой заглушки фото)
function buildHeroMatchCard({ tag, mlBadge, title, advice, scoreFact, seatsFact, cityFact, siteUrl, price, priceFree, added, onOpen, onToggle }) {
  const card = el('article', { class: 'hero-match-card liquid-glass' });

  const head = el('div', { class: 'hero-head-row' });
  head.append(
    el('span', { class: 'hero-kicker-badge' }, 'Оптимальный выбор под твои баллы'),
    el('span', { class: 'hero-uni-name' }, tag),
  );
  if (mlBadge) {
    head.append(el('span', { class: `ml-pill ml-pill-${mlBadge.type}` }, mlBadge.text));
  }

  const h2 = el('h2', { class: 'hero-title' }, title);
  const pAdvice = el('p', { class: 'hero-advice' }, advice);

  const facts = el('div', { class: 'card-facts-grid' });
  const f1 = el('span', { class: 'card-fact' });
  f1.append(el('strong', {}, 'Балл: '), document.createTextNode(scoreFact || 'уточняется'));
  const f2 = el('span', { class: 'card-fact' });
  f2.append(el('strong', {}, 'Места: '), document.createTextNode(seatsFact || 'по квоте ММТ'));
  const f3 = el('span', { class: 'card-fact' });
  f3.append(el('strong', {}, 'Город: '), document.createTextNode(cityFact || 'Таджикистан'));
  const f4 = el('span', { class: 'card-fact' });
  if (siteUrl) {
    f4.append(el('a', { class: 'uni-site-link', href: siteUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Сайт вуза →'));
  } else {
    f4.append(el('span', { class: 'uni-site-stub' }, 'Сайт: в каталоге НТЦ'));
  }
  facts.append(f1, f2, f3, f4);

  const foot = el('div', { class: 'hero-foot-row' });
  const priceEl = el('span', { class: 'price' + (priceFree ? ' is-free' : '') }, price);

  const actions = el('div', { class: 'hero-actions' });
  const openBtn = el('button', { type: 'button', class: 'btn-solid btn-small' }, 'Подробнее');
  openBtn.addEventListener('click', onOpen);

  const addBtn = el('button', {
    type: 'button',
    class: 'btn-add' + (added ? ' is-in' : ''),
    'aria-pressed': String(added),
  }, added ? '✓ В списке' : '+ В шпаргалку');
  addBtn.addEventListener('click', () => {
    const nowIn = onToggle();
    addBtn.classList.toggle('is-in', nowIn);
    addBtn.setAttribute('aria-pressed', String(nowIn));
    addBtn.textContent = nowIn ? '✓ В списке' : '+ В шпаргалку';
  });

  actions.append(openBtn, addBtn);
  foot.append(priceEl, actions);

  card.append(head, h2, pAdvice, facts, foot);
  return card;
}

function makeMmtHeroAdvice(r) {
  if (r.min_score_prev !== null && r.min_score_prev !== undefined) {
    const diff = Math.round(state.score - r.min_score_prev);
    const sign = diff >= 0 ? `+${diff}` : `${diff}`;
    const word = pluralizeRu(Math.abs(diff), 'балл', 'балла', 'баллов');
    return `Проходной балл: ${fmt.format(r.min_score_prev)} · Твой запас: ${sign} ${word}`;
  }
  return `Проходной балл: уточняется · Твой балл: ${state.score}`;
}

function mmtFacts(r) {
  const scoreFact = (r.min_score_prev !== null && r.min_score_prev !== undefined)
    ? `${fmt.format(r.min_score_prev)} б.`
    : 'уточняется';
  const seatsFact = (r.vacant_seats !== null && r.vacant_seats !== undefined)
    ? `${fmt.format(r.vacant_seats)}`
    : 'по квоте ММТ';
  const cityFact = cityRu(r.city) || r.inst_region || 'Таджикистан';
  const siteUrl = r.official_url || null;
  return { scoreFact, seatsFact, cityFact, siteUrl };
}

function abroadFacts(u) {
  const scoreFact = u.min_ielts
    ? `IELTS ${u.min_ielts}+`
    : (u.min_toefl_ibt ? `TOEFL ${u.min_toefl_ibt}+` : 'уточняется');
  const seatsFact = hasGrant(u) ? 'квота / гранты' : 'по конкурсу';
  const cityFact = [u.city, u.country].filter(Boolean).join(', ') || 'уточняется';
  const siteUrl = u.official_url || null;
  return { scoreFact, seatsFact, cityFact, siteUrl };
}

function renderPickList() {
  const list = $('#pick-list');
  const heroSlot = $('#pick-hero-slot');
  const more = $('#pick-more-btn');
  list.replaceChildren();
  if (heroSlot) heroSlot.replaceChildren();
  if (!state.pickData) return;

  const items = filteredPick();
  $('#pick-count').textContent = items.length
    ? formatSpecialtiesCount(items.length)
    : 'Подходит 0 специальностей';

  if (!items.length) {
    const li = el('li');
    li.append(el('p', { class: 'uni-card empty-card' }, 'По этим параметрам вариантов нет — попробуй чуть сдвинуть баллы или выбрать другой город.'));
    list.append(li);
    more.hidden = true;
    return;
  }

  const [best, ...restItems] = items;
  if (best && heroSlot) {
    const shortBest = getShortTjUni(best.university).short;
    const isBudgetBest = best.tuition_type === 'budget';
    const bestMl = getMmtMl(best);
    heroSlot.append(buildHeroMatchCard({
      tag: best.city ? `${shortBest} · ${cityRu(best.city)}` : shortBest,
      mlBadge: bestMl ? { text: `ML: ${bestMl.ml_verdict} (${bestMl.chance_score}%)`, type: bestMl.ml_badge_type } : null,
      title: best.specialty,
      advice: makeMmtHeroAdvice(best),
      ...mmtFacts(best),
      price: mmtPrice(best),
      priceFree: isBudgetBest,
      added: inSheet(best.combo_id),
      onOpen: () => openMmtDetail(best),
      onToggle: () => {
        const res = toggleSlot(best);
        renderPickList();
        return res;
      },
      campusLabel: `${shortBest} · Кампус`,
    }));
  }

  for (const r of restItems.slice(0, state.pickShown)) {
    const short = getShortTjUni(r.university).short;
    const isBudget = r.tuition_type === 'budget';
    const ml = getMmtMl(r);
    list.append(buildCard({
      tag: r.city ? `${short} · ${cityRu(r.city)}` : short,
      chipText: isBudget ? 'Бюджет' : 'Договор',
      chipCls: isBudget ? 'chip-budget' : 'chip-contract',
      mlBadge: ml ? { text: `ML: ${ml.ml_verdict} (${ml.chance_score}%)`, type: ml.ml_badge_type } : null,
      title: r.specialty,
      ariaTitle: `${r.specialty}, ${short}. Подробнее`,
      ...mmtFacts(r),
      price: mmtPrice(r),
      priceFree: isBudget,
      added: inSheet(r.combo_id),
      onOpen: () => openMmtDetail(r),
      onToggle: () => toggleSlot(r),
    }));
  }

  const rest = restItems.length - state.pickShown;
  more.hidden = rest <= 0;
  if (rest > 0) more.textContent = `Показать ещё (${rest})`;
}
$('#pick-more-btn').addEventListener('click', () => { state.pickShown += PAGE_SIZE; renderPickList(); });

// ---------- Пульт «За рубежом» (тонкий слайдер с квадратным бегунком охры, без пузырька) ----------
const budgetSlider = $('#ab-budget-slider');
const abSearchInput = $('#ab-search');

function updateBudgetUI() {
  const v = state.abroadBudget;
  const formatted = v === 0 ? '$0' : `$${usd.format(v)}`;
  $('#ab-budget-value').textContent = formatted;
  const note = $('#ab-budget-note');
  if (note) note.textContent = v === 0 ? '$0 (только гранты)' : '$0 (Гранты)';
  const pct = Math.max(0, Math.min(100, (v / 70000) * 100));
  budgetSlider.style.setProperty('--pct', `${pct}%`);
}
budgetSlider.addEventListener('input', () => {
  state.abroadBudget = Number(budgetSlider.value) || 0;
  updateBudgetUI();
  clearTimeout(window._bt);
  window._bt = setTimeout(() => fetchWorld(1), 220);
});

// Направление обучения (кнопки 1–5 с расшифровкой)
function updateAbroadDirectionUI() {
  const d = state.abroadDirection;
  for (const b of document.querySelectorAll('#ab-dir-row .cluster-btn')) {
    b.setAttribute('aria-checked', String(Number(b.dataset.dir) === d));
  }
  const code = String(d).padStart(2, '0');
  $('#ab-dir-caption').textContent = `${code} · ${ABROAD_DIRECTIONS[d]}`;
}
for (const b of document.querySelectorAll('#ab-dir-row .cluster-btn')) {
  b.addEventListener('click', () => {
    state.abroadDirection = Number(b.dataset.dir);
    updateAbroadDirectionUI();
    fetchWorld(1);
  });
}

// Языковой сертификат: переключатель IELTS | TOEFL | Без сертификата + квадратные кнопки оценок
function updateAbroadCertUI() {
  const t = state.abroadCertType;
  for (const b of document.querySelectorAll('#ab-cert-tabs [data-cert]')) {
    b.setAttribute('aria-checked', String(b.dataset.cert === t));
  }
  $('#ab-ielts-pills').hidden = t !== 'IELTS';
  $('#ab-toefl-pills').hidden = t !== 'TOEFL';
  $('#ab-nocert-banner').hidden = t !== 'NONE';

  for (const b of document.querySelectorAll('#ab-ielts-pills .score-pill')) {
    b.setAttribute('aria-checked', String(b.dataset.ielts === state.abroadIelts));
  }
  for (const b of document.querySelectorAll('#ab-toefl-pills .score-pill')) {
    b.setAttribute('aria-checked', String(b.dataset.toefl === state.abroadToefl));
  }
}

for (const b of document.querySelectorAll('#ab-cert-tabs [data-cert]')) {
  b.addEventListener('click', () => {
    state.abroadCertType = b.dataset.cert;
    updateAbroadCertUI();
    fetchWorld(1);
  });
}
for (const b of document.querySelectorAll('#ab-ielts-pills .score-pill')) {
  b.addEventListener('click', () => {
    state.abroadIelts = b.dataset.ielts;
    updateAbroadCertUI();
    fetchWorld(1);
  });
}
for (const b of document.querySelectorAll('#ab-toefl-pills .score-pill')) {
  b.addEventListener('click', () => {
    state.abroadToefl = b.dataset.toefl;
    updateAbroadCertUI();
    fetchWorld(1);
  });
}

// ML-кластеры (K-Means)
for (const b of document.querySelectorAll('#ab-tier-row .pill')) {
  b.addEventListener('click', () => {
    state.abroadTier = b.dataset.tier || '';
    for (const x of document.querySelectorAll('#ab-tier-row .pill')) x.setAttribute('aria-checked', String(x === b));
    fetchWorld(1);
  });
}

// Страна / Регион + быстрый поиск
for (const b of document.querySelectorAll('#region-row .pill')) {
  b.addEventListener('click', () => {
    state.abroadRegion = b.dataset.region;
    for (const x of document.querySelectorAll('#region-row .pill')) x.setAttribute('aria-checked', String(x === b));
    fetchWorld(1);
  });
}
if (abSearchInput) {
  abSearchInput.addEventListener('input', () => {
    clearTimeout(window._abst);
    window._abst = setTimeout(() => fetchWorld(1), 220);
  });
}
$('#ab-show-all').addEventListener('change', () => fetchWorld(1));
$('#ab-more-btn').addEventListener('click', () => {
  fetchWorld(state.worldPage + 1, true);
});

function buildWorldMlCard(u) {
  const li = el('li');
  const art = el('article', { class: 'uni-card' });

  const tierSlug = (u.ml_tier || 'Tier 3').toLowerCase().replace(/\s+/g, '-');
  const locTag = [u.country, u.city].filter(Boolean).join(' · ') || 'Мир';

  const head = el('header');
  head.append(
    el('span', { class: 'uni-tag' }, locTag),
    el('span', { class: `ml-tier-badge ${tierSlug}` }, `${u.ml_tier} · ${u.ml_tier_label}`),
  );

  const h3 = el('h3');
  const link = el('button', { type: 'button', class: 'card-link', 'aria-label': `${u.name}, ${u.country || ''}. Подробнее` }, u.name);
  link.addEventListener('click', () => openAbroadDetail(u));
  h3.append(link);

  const metrics = el('div', { class: 'world-metrics-row' });
  const m1 = el('span');
  m1.append(document.createTextNode('Публикаций: '), el('strong', {}, fmt.format(u.research_works_count || 0)));
  const m2 = el('span');
  m2.append(document.createTextNode('Цитирований: '), el('strong', {}, fmt.format(u.cited_by_count || 0)));
  metrics.append(m1, m2);

  const foot = el('footer', { class: 'world-card-actions' });
  if (u.official_url) {
    foot.append(el('a', {
      class: 'btn-site-ext',
      href: u.official_url,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Официальный сайт ↗'));
  } else {
    foot.append(el('span', { class: 'uni-site-stub' }, u.institution_type || 'Университет'));
  }

  const added = inAbroadSaved(u.openalex_id);
  const btn = el('button', {
    type: 'button',
    class: 'btn-add' + (added ? ' is-in' : ''),
    'aria-pressed': String(added),
  }, added ? '✓ В списке' : '+ В шпаргалку');
  btn.addEventListener('click', () => {
    const nowIn = toggleAbroadSaved(u);
    btn.classList.toggle('is-in', nowIn);
    btn.setAttribute('aria-pressed', String(nowIn));
    btn.textContent = nowIn ? '✓ В списке' : '+ В шпаргалку';
  });
  foot.append(btn);

  art.append(head, h3, metrics, foot);
  li.append(art);
  return li;
}

async function fetchWorld(page, append = false) {
  const myId = ++state.worldFetchId;
  const list = $('#abroad-list');
  const heroSlot = $('#abroad-hero-slot');
  const more = $('#ab-more-btn');

  if (!state.worldMlData) {
    if (!append) $('#ab-count').textContent = 'Загрузка 10 000 вузов…';
    try {
      const r = await fetch('/data/world_ml.json');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      state.worldMlData = await r.json();
    } catch {
      if (myId === state.worldFetchId) $('#ab-count').textContent = 'Нет связи с сервером';
      return;
    }
  }
  if (myId !== state.worldFetchId) return;

  if (!append) {
    const q = [abSearchInput ? abSearchInput.value.trim() : '', globalSearch.value.trim()]
      .filter(Boolean).join(' ').trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const regionSet = state.abroadRegion ? WORLD_REGION_CODES[state.abroadRegion] : null;
    const tier = state.abroadTier;

    state.worldMlFiltered = state.worldMlData.filter((u) => {
      if (tier && u.ml_tier !== tier) return false;
      if (regionSet && !regionSet.has((u.country_code || '').toUpperCase())) return false;
      if (tokens.length) {
        const hay = `${u.name || ''} ${u.country || ''} ${u.city || ''} ${u.country_code || ''} ${u.ml_tier || ''} ${u.ml_tier_label || ''}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    state.worldMlShown = WORLD_PAGE_SIZE;
    state.worldPage = 1;
    list.replaceChildren();
    if (heroSlot) heroSlot.replaceChildren();
  } else {
    state.worldPage = page;
    state.worldMlShown += WORLD_PAGE_SIZE;
  }

  const total = state.worldMlFiltered.length;
  state.worldTotalPages = Math.max(1, Math.ceil(total / WORLD_PAGE_SIZE));

  $('#ab-count').textContent = total
    ? `${formatUnisCount(total)} из ${fmt.format(state.worldMlData.length)} · ML K-Means`
    : 'Подходит 0 вузов';

  if (!total) {
    const li = el('li');
    li.append(el('p', { class: 'uni-card empty-card' }, 'По этим параметрам вариантов нет — попробуй выбрать другой ML-уровень, регион или изменить запрос.'));
    list.append(li);
    more.hidden = true;
    return;
  }

  const startIdx = append ? state.worldMlShown - WORLD_PAGE_SIZE : 0;
  const slice = state.worldMlFiltered.slice(startIdx, state.worldMlShown);
  const frag = document.createDocumentFragment();
  for (const u of slice) frag.append(buildWorldMlCard(u));
  list.append(frag);

  const rest = total - Math.min(state.worldMlShown, total);
  more.hidden = rest <= 0;
  if (rest > 0) more.textContent = `Показать ещё (${fmt.format(rest)})`;
}

// ---------- Шпаргалка: добавление / удаление ----------
function syncAddSaved(item) {
  if (!state.tgUser?.id) return;
  fetch('/api/saved', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ telegram_id: state.tgUser.id, username: state.tgUser.username || '', ...item }),
  }).catch(() => {});
}
function syncRemoveSaved(itemType, itemId) {
  if (!state.tgUser?.id) return;
  const qs = new URLSearchParams({ telegram_id: String(state.tgUser.id), item_type: itemType, item_id: itemId });
  fetch('/api/saved?' + qs, { method: 'DELETE' }).catch(() => {});
}

// Возвращает true, если программа теперь в шпаргалке
function toggleSlot(row) {
  const idx = state.sheet.findIndex((x) => x.combo_id === row.combo_id);
  const priceText = mmtPrice(row);
  if (idx >= 0) {
    state.sheet.splice(idx, 1);
    syncRemoveSaved('mmt', String(row.combo_id));
  } else {
    if (state.sheet.length >= MAX_SLOTS) {
      alert('В бланке ММТ уже 12 программ — это максимум. Удали одну, чтобы добавить новую.');
      return false;
    }
    state.sheet.push({
      combo_id: row.combo_id, level: row.level, cluster: row.cluster, code: row.code,
      specialty: row.specialty, university: row.university, city: row.city,
      study_form: row.study_form, language: row.language, tuition_type: row.tuition_type,
      price_tjs: row.price_tjs, price_display: priceText, uni_contract_range: row.uni_contract_range,
      vacant_seats: row.vacant_seats, inst_region: row.inst_region, inst_address: row.inst_address,
      inst_phone: row.inst_phone, official_url: row.official_url, dormitory: row.dormitory,
      chance: row.chance, min_score_prev: row.min_score_prev,
    });
    syncAddSaved({ item_type: 'mmt', item_id: String(row.combo_id), title: row.specialty, institution: row.university, price_info: priceText });
  }
  saveSheet();
  updateCounters();
  if (state.screen === 'sheet') renderSheet();
  return inSheet(row.combo_id);
}

function toggleAbroadSaved(u) {
  const idx = state.abroadSaved.findIndex((x) => x.openalex_id === u.openalex_id);
  const priceInfo = [abroadPrice(u), u.min_ielts ? `IELTS ${u.min_ielts}` : ''].filter(Boolean).join(' · ');
  if (idx >= 0) {
    state.abroadSaved.splice(idx, 1);
    syncRemoveSaved('abroad', u.openalex_id);
  } else {
    state.abroadSaved.push({
      openalex_id: u.openalex_id, name: u.name, country: u.country, country_code: u.country_code || '',
      city: u.city || '', institution_type: u.institution_type, official_url: u.official_url || null,
      instruction_language: u.instruction_language || null, min_ielts: u.min_ielts || null,
      min_toefl_ibt: u.min_toefl_ibt || null, base_tuition_usd: u.base_tuition_usd ?? null,
      tuition_info: u.tuition_info || null, scholarships_grants: u.scholarships_grants || null,
      ml_tier: u.ml_tier || null, ml_tier_label: u.ml_tier_label || null,
      research_works_count: u.research_works_count ?? null, cited_by_count: u.cited_by_count ?? null,
      citations_per_work: u.citations_per_work ?? null,
    });
    syncAddSaved({ item_type: 'abroad', item_id: u.openalex_id, title: u.name, institution: [u.country, u.city].filter(Boolean).join(', '), price_info: priceInfo });
  }
  saveAbroadSaved();
  updateCounters();
  if (state.screen === 'sheet') renderSheet();
  return inAbroadSaved(u.openalex_id);
}

// ---------- Экран: Бланк поступления ----------
function selectSheetTab(tab) {
  state.sheetTab = tab;
  $('#sheet-tab-mmt').setAttribute('aria-selected', String(tab === 'mmt'));
  $('#sheet-tab-abroad').setAttribute('aria-selected', String(tab === 'abroad'));
  $('#sheet-rows').hidden = tab !== 'mmt';
  $('#sheet-abroad-rows').hidden = tab !== 'abroad';
  $('#download-png-btn').hidden = tab !== 'mmt';
  $('#copy-sheet-btn').hidden = tab !== 'mmt';
  $('#sheet-agency-btn').hidden = tab !== 'abroad';
}
$('#sheet-tab-mmt').addEventListener('click', () => selectSheetTab('mmt'));
$('#sheet-tab-abroad').addEventListener('click', () => selectSheetTab('abroad'));

function sheetRow(num, title, sub, onOpen, onDelete, delLabel) {
  const li = el('li', { class: 'sheet-row' });
  li.append(el('span', { class: 'sheet-num' }, num));
  const body = el('button', { type: 'button', class: 'sheet-body' });
  body.append(el('span', { class: 'sheet-prog' }, title), el('span', { class: 'sheet-sub' }, sub));
  body.addEventListener('click', onOpen);
  const del = el('button', { type: 'button', class: 'sheet-del-btn', 'aria-label': delLabel }, '✕');
  del.addEventListener('click', onDelete);
  li.append(body, del);
  return li;
}

function renderSheet() {
  updateCounters();
  $('#sheet-status').hidden = true;
  selectSheetTab(state.sheetTab);

  const olMmt = $('#sheet-rows');
  olMmt.replaceChildren();
  for (let i = 0; i < MAX_SLOTS; i++) {
    const num = String(i + 1).padStart(2, '0');
    const it = state.sheet[i];
    if (!it) {
      const li = el('li', { class: 'sheet-row is-empty' });
      li.append(el('span', { class: 'sheet-num' }, num));
      const add = el('button', { type: 'button', class: 'sheet-add-btn' }, '+ Выбрать программу в подборе');
      add.addEventListener('click', () => showScreen('pick'));
      li.append(add);
      olMmt.append(li);
      continue;
    }
    olMmt.append(sheetRow(
      num, it.specialty,
      `${getShortTjUni(it.university).short} · Код ${it.code} · ${it.price_display || mmtPrice(it)}`,
      () => openMmtDetail(it),
      () => {
        const [rem] = state.sheet.splice(i, 1);
        if (rem) syncRemoveSaved('mmt', String(rem.combo_id));
        saveSheet();
        renderSheet();
        renderPickList();
      },
      'Убрать место ' + num,
    ));
  }

  const olAb = $('#sheet-abroad-rows');
  olAb.replaceChildren();
  if (!state.abroadSaved.length) {
    const li = el('li', { class: 'sheet-row is-empty' });
    const add = el('button', { type: 'button', class: 'sheet-add-btn' }, '+ Добавить вузы во вкладке «За рубежом»');
    add.addEventListener('click', () => showScreen('abroad'));
    li.append(add);
    olAb.append(li);
  } else {
    state.abroadSaved.forEach((u, i) => {
      olAb.append(sheetRow(
        String(i + 1).padStart(2, '0'), u.name,
        `${[u.country, u.city].filter(Boolean).join(', ')} · ${abroadPrice(u)}`,
        () => openAbroadDetail(u),
        () => {
          const [rem] = state.abroadSaved.splice(i, 1);
          if (rem) syncRemoveSaved('abroad', rem.openalex_id);
          saveAbroadSaved();
          renderSheet();
        },
        'Удалить ' + u.name,
      ));
    });
  }
}

$('#sheet-clear-btn').addEventListener('click', () => {
  if (state.sheetTab === 'mmt') { state.sheet = []; saveSheet(); renderPickList(); }
  else { state.abroadSaved = []; saveAbroadSaved(); }
  renderSheet();
});

function showSheetMsg(text, isErr = false) {
  const msg = $('#sheet-status');
  msg.className = 'status-msg' + (isErr ? ' is-err' : '');
  msg.textContent = text;
  msg.hidden = false;
}

function collectAllSavedItems() {
  return [
    ...state.sheet.map((it) => ({
      item_type: 'mmt', item_id: String(it.combo_id), title: it.specialty,
      institution: it.university, price_info: it.price_display || mmtPrice(it),
    })),
    ...state.abroadSaved.map((u) => ({
      item_type: 'abroad', item_id: u.openalex_id, title: u.name,
      institution: [u.country, u.city].filter(Boolean).join(', '),
      price_info: [abroadPrice(u), u.min_ielts ? `IELTS ${u.min_ielts}` : ''].filter(Boolean).join(' · '),
    })),
  ];
}

$('#sync-tg-btn').addEventListener('click', async () => {
  const btn = $('#sync-tg-btn');
  const statusEl = $('#sheet-status');
  const items = collectAllSavedItems();
  if (!items.length) return showSheetMsg('Шпаргалка пуста. Добавь хотя бы одну программу или вуз.', true);

  const orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Отправляем…';
  try {
    if (state.tgUser?.id) {
      const r = await fetch('/api/saved/sync-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegram_id: state.tgUser.id, username: state.tgUser.username || '', items }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      showSheetMsg(data.telegramSent ? 'Готово! Сводка и карточки вузов отправлены тебе в чат бота.' : 'Сохранено в боте · команда /saved');
      return;
    }
    const r = await fetch('/api/shpar/create-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    statusEl.className = 'bot-handoff';
    statusEl.replaceChildren(
      el('p', {}, `Шпаргалка готова (${data.count} поз.). Нажми «Start» в боте, чтобы получить сводку и карточки вузов:`),
      el('a', { class: 'btn-primary', href: data.deep_link, target: '_blank', rel: 'noopener noreferrer' }, 'Открыть Telegram-бот'),
    );
    statusEl.hidden = false;
    const popup = window.open(data.deep_link, '_blank', 'noopener,noreferrer');
    if (!popup) window.location.href = data.deep_link;
  } catch (err) {
    showSheetMsg(err.message || 'Ошибка сохранения. Попробуй ещё раз.', true);
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
});

$('#copy-sheet-btn').addEventListener('click', async () => {
  if (!state.sheet.length) return showSheetMsg('Бланк ММТ пуст', true);
  const lines = state.sheet.map((it, i) => `${String(i + 1).padStart(2, '0')}. Код ${it.code} (ID ${it.combo_id}) | ${it.university} · ${it.specialty}`);
  try {
    await navigator.clipboard.writeText('Studex — Шпаргалка ММТ:\n' + lines.join('\n'));
    showSheetMsg('Коды скопированы в буфер обмена');
  } catch {
    showSheetMsg('Не удалось скопировать', true);
  }
});

$('#sheet-agency-btn').addEventListener('click', () => {
  if (!state.abroadSaved.length) return showSheetMsg('Добавь хотя бы один зарубежный вуз', true);
  openAgencyDialog(state.abroadSaved.map((u) => `${u.name} (${u.country})`).join('; ').slice(0, 200));
});

$('#download-png-btn').addEventListener('click', () => {
  const W = 780, H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F4F7FA';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Studex · Бланк ММТ (12 мест)', 36, 62);

  let y = 118;
  for (let i = 0; i < MAX_SLOTS; i++) {
    const it = state.sheet[i];
    ctx.fillStyle = it ? '#FFFFFF' : '#EEF2F6';
    ctx.fillRect(32, y, W - 64, 82);
    ctx.strokeStyle = '#E2E8F0';
    ctx.strokeRect(32, y, W - 64, 82);
    ctx.fillStyle = it ? '#0F766E' : '#64748B';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(String(i + 1).padStart(2, '0'), 50, y + 41);
    if (it) {
      const st = chanceInfo(it.chance);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText((getShortTjUni(it.university).short + ' · ' + it.specialty).slice(0, 56), 96, y + 30);
      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.fillText(`Код ${it.code} · ID ${it.combo_id} · Кластер ${it.cluster}`, 96, y + 58);
      ctx.fillStyle = st.color;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(st.text, W - 48, y + 58);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '16px sans-serif';
      ctx.fillText('+ свободное место', 96, y + 41);
    }
    y += 94;
  }
  ctx.fillStyle = '#475569';
  ctx.font = '15px sans-serif';
  ctx.fillText('Studex · Навигатор поступления · ntc.tj', 32, H - 24);

  const link = document.createElement('a');
  link.download = 'studex-mmt.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showSheetMsg('Картинка studex-mmt.png сохранена');
});

// ---------- Модальное окно с деталями ----------
function row(label, value) {
  const p = el('p', { class: 'ud-row' });
  p.append(el('strong', {}, label + ': '), document.createTextNode(value));
  return p;
}
function section(title, ...rows) {
  const s = el('div', { class: 'ud-section' });
  s.append(el('div', { class: 'ud-sec-title' }, title), ...rows);
  return s;
}
function linkBtn(text, href, official = false) {
  return el('a', { class: 'ud-link-btn' + (official ? ' is-official' : ''), href, target: '_blank', rel: 'noopener noreferrer' }, text);
}

function openMmtDetail(r) {
  const cl = CLUSTERS[r.cluster] || CLUSTERS[1];
  const isBudget = r.tuition_type === 'budget';
  const cityTxt = cityRu(r.city) || r.inst_region || 'Таджикистан';
  const ml = getMmtMl(r);

  $('#ud-kicker').textContent = `${r.level || 'ВУЗ'} · КЛАСТЕР ${r.cluster} · КОД ${r.code}`;
  $('#ud-title').textContent = r.specialty;
  $('#ud-subtitle').textContent = r.university;

  const body = $('#ud-body');
  body.replaceChildren(
    section('Стоимость и доступность (ML)',
      row(isBudget ? 'Основа' : 'Контракт', mmtPrice(r)),
      row('Проходной балл', r.min_score_prev !== null && r.min_score_prev !== undefined
        ? `${fmt.format(r.min_score_prev)} (у тебя ${state.score})` : 'ожидается публикация НТЦ'),
      ...(r.vacant_seats !== null && r.vacant_seats !== undefined ? [row('План приёма', `${r.vacant_seats} мест`)] : []),
      ...(ml ? [row('ML-оценка конкурса', `${ml.ml_verdict} (${ml.chance_score}%)`)] : []),
    ),
    section(`Предметы ММТ · Кластер ${r.cluster}`,
      row('После 11 класса', cl.compA),
      row('После 9 класса', cl.compB),
    ),
    section('Обучение и общежитие',
      row('Форма', `${STUDY_FORM_LABELS[(r.study_form || '').trim()] || r.study_form || 'Очная'} · ${isBudget ? 'бюджет' : 'договор'}`),
      row('Язык', (r.language || '').split(',').map((s) => LANG_LABELS[s.trim()] || s.trim()).filter(Boolean).join(', ') || 'уточняется'),
      row('Общежитие', r.dormitory || ((r.level || 'ВУЗ') === 'ВУЗ' ? 'Есть общежитие для иногородних' : 'Уточняется в приёмной комиссии')),
    ),
  );

  if (ml && Array.isArray(ml.similar_programs) && ml.similar_programs.length) {
    const simList = el('div', { class: 'ml-similar-list' });
    for (const s of ml.similar_programs) {
      const fullSim = state.mmtMlMap.get(Number(s.combo_id)) || s;
      const item = el('div', { class: 'ml-similar-item' });
      const info = el('div', { class: 'ml-sim-info' });
      const simShort = getShortTjUni(s.university).short;
      const simCity = cityRu(s.city) || s.city || 'Таджикистан';
      info.append(
        el('span', { class: 'ml-sim-pct' }, `Сходство ${s.similarity_pct}% · ML ${s.chance_score}%`),
        el('div', { class: 'ml-sim-title' }, s.specialty),
        el('div', { class: 'ml-sim-meta' }, `${simShort} · ${simCity} · ${s.tuition_type === 'budget' ? 'Бюджет' : (s.price_tjs ? `${fmt.format(s.price_tjs)} сом.` : 'Договор')}`),
      );
      const simAdded = inSheet(fullSim.combo_id);
      const simBtn = el('button', {
        type: 'button',
        class: 'btn-add' + (simAdded ? ' is-in' : ''),
        'aria-pressed': String(simAdded),
      }, simAdded ? '✓ В списке' : '+ В шпаргалку');
      simBtn.addEventListener('click', () => {
        const nowIn = toggleSlot(fullSim);
        simBtn.classList.toggle('is-in', nowIn);
        simBtn.setAttribute('aria-pressed', String(nowIn));
        simBtn.textContent = nowIn ? '✓ В списке' : '+ В шпаргалку';
        renderPickList();
      });
      item.append(info, simBtn);
      simList.append(item);
    }
    body.append(section('Похожие специальности (ML-подбор)', simList));
  }

  const loc = section('Адрес и сайт',
    row('Город', cityTxt),
    row('Адрес', r.inst_address || `${cityTxt}, ${r.university}`),
    ...(r.inst_phone ? [row('Приёмная комиссия', r.inst_phone)] : []),
  );
  const links = el('div', { class: 'ud-links-row' });
  if (r.official_url) links.append(linkBtn('Официальный сайт ↗', r.official_url, true));
  const mq = encodeURIComponent(r.inst_address || `${cityTxt} ${r.university}`);
  links.append(linkBtn('2GIS ↗', 'https://2gis.tj/search/' + mq), linkBtn('Google Maps ↗', 'https://www.google.com/maps/search/?api=1&query=' + mq));
  loc.append(links);
  body.append(loc);

  const foot = $('#ud-foot');
  const btn = el('button', { type: 'button', class: 'btn-primary' }, inSheet(r.combo_id) ? '✓ В списке (убрать)' : '+ В шпаргалку');
  btn.addEventListener('click', () => {
    const nowIn = toggleSlot(r);
    btn.textContent = nowIn ? '✓ В списке (убрать)' : '+ В шпаргалку';
    renderPickList();
  });
  foot.replaceChildren(btn);
  uniDetailDialog.showModal();
}

function openAbroadDetail(u) {
  const dir = state.abroadDirection || 1;
  const tierLine = u.ml_tier ? `${u.ml_tier} · ${u.ml_tier_label || ''}`.trim() : 'Международный университет';

  $('#ud-kicker').textContent = `${(u.institution_type || 'University').toUpperCase()} · ${(u.country || '').toUpperCase()}`;
  $('#ud-title').textContent = u.name;
  $('#ud-subtitle').textContent = [u.city, u.country].filter(Boolean).join(', ');

  const body = $('#ud-body');
  body.replaceChildren(
    section('Наукометрия и ML-кластер (K-Means)',
      row('Уровень вуза (ML)', tierLine),
      row('Научных публикаций', fmt.format(u.research_works_count || 0)),
      row('Всего цитирований', fmt.format(u.cited_by_count || 0)),
      row('Цитирований на работу', String(u.citations_per_work ?? 0)),
    ),
    section('Общие сведения',
      row('Страна и город', [u.country, u.city].filter(Boolean).join(', ') || 'уточняется'),
      row('Тип учреждения', u.institution_type || 'education'),
      row('Выбранное направление', ABROAD_DIRECTIONS[dir]),
      row('Условия поступления', 'Проверяются на официальном сайте университета'),
    ),
  );
  const links = el('div', { class: 'ud-links-row' });
  if (u.official_url) links.append(linkBtn('Официальный сайт ↗', u.official_url, true));
  links.append(linkBtn('Google Maps ↗', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${u.name} ${u.city || ''} ${u.country || ''}`)));
  const loc = section('Сайт и карта');
  loc.append(links);
  body.append(loc);

  const foot = $('#ud-foot');
  const saveBtn = el('button', { type: 'button', class: 'btn-primary' }, inAbroadSaved(u.openalex_id) ? '✓ В списке (убрать)' : '+ В шпаргалку');
  saveBtn.addEventListener('click', () => {
    const nowIn = toggleAbroadSaved(u);
    saveBtn.textContent = nowIn ? '✓ В списке (убрать)' : '+ В шпаргалку';
    if (state.abroadLoaded) fetchWorld(1);
  });
  const leadBtn = el('button', { type: 'button', class: 'btn-solid' }, 'Подобрать грант');
  leadBtn.addEventListener('click', () => {
    uniDetailDialog.close();
    openAgencyDialog(`${u.name} (${u.country})`);
  });
  foot.replaceChildren(saveBtn, leadBtn);
  uniDetailDialog.showModal();
}

// ---------- Заявка агентству ----------
function openAgencyDialog(label) {
  $('#ag-target-uni').value = label;
  $('#agency-target').textContent = label;
  $('#agency-msg').hidden = true;
  for (const e of agencyDialog.querySelectorAll('.field-err')) { e.textContent = ''; e.hidden = true; }
  agencyDialog.showModal();
}

for (const btn of document.querySelectorAll('#agency-form [data-messenger]')) {
  btn.addEventListener('click', () => {
    state.messenger = btn.dataset.messenger;
    for (const b of document.querySelectorAll('#agency-form [data-messenger]')) b.setAttribute('aria-checked', String(b === btn));
  });
}

$('#agency-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#agency-msg');
  msg.hidden = true;
  for (const er of agencyDialog.querySelectorAll('.field-err')) { er.textContent = ''; er.hidden = true; }

  const certType = state.abroadCertType || 'NONE';
  const certScore = certType === 'IELTS' ? state.abroadIelts : (certType === 'TOEFL' ? state.abroadToefl : '');
  const payload = {
    certificate: certType,
    certificate_score: certScore,
    gpa: '4.0',
    region: $('#ag-region').value,
    budget_usd: String(state.abroadBudget),
    name: $('#ag-name').value.trim(),
    phone: $('#ag-phone').value.trim(),
    messenger: state.messenger,
    target_university: $('#ag-target-uni').value,
    website: $('#ag-website').value,
  };

  const btn = agencyDialog.querySelector('.dialog-submit');
  btn.disabled = true;
  btn.textContent = 'Отправляем…';
  try {
    const r = await fetch('/api/abroad-leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) {
      for (const [k, v] of Object.entries(data.fields || {})) {
        const box = document.getElementById('err-' + k);
        if (box) { box.textContent = v; box.hidden = false; }
      }
      throw new Error(data.error);
    }
    msg.className = 'status-msg';
    msg.textContent = `Заявка принята! Консультант напишет тебе в ${state.messenger}.`;
    msg.hidden = false;
  } catch (err) {
    msg.className = 'status-msg is-err';
    msg.textContent = err.message || 'Ошибка отправки заявки';
    msg.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Отправить заявку';
  }
});

// ---------- Telegram Mini App ----------
function initTelegramWebApp() {
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#F4F7FA');
    tg.setBackgroundColor?.('#F4F7FA');
    const user = tg.initDataUnsafe?.user;
    if (user?.id) state.tgUser = { id: user.id, username: user.username || '' };
  } catch { /* вне Telegram */ }
}

// ---------- Инициализация ----------
async function init() {
  initTelegramWebApp();
  updateClusterUI();
  updateBudgetUI();
  updateAbroadDirectionUI();
  updateAbroadCertUI();
  updateCounters();

  try {
    const r = await fetch(state.tgUser?.id ? `/api/stats?telegram_id=${state.tgUser.id}` : '/api/stats');
    const s = await r.json();

    // Остальные города (кроме основных) — в кастомный стеклянный список
    const main = new Set(['Душанбе', 'Хуҷанд', 'Бохтар', 'Кӯлоб', 'Хоруғ']);
    const others = (s.cities || []).filter((c) => !main.has(c));
    const cityMenu = $('#cselect-city .cselect-menu');
    if (others.length && cityMenu) {
      cityMenu.append(el('li', { class: 'cselect-group-title', role: 'presentation' }, 'Другие города'));
      for (const c of others) {
        cityMenu.append(el('li', { class: 'cselect-opt', role: 'option', 'aria-selected': 'false', 'data-value': c }, cityRu(c)));
      }
    }
    const agMenu = $('#ag-region-menu');
    if (agMenu) {
      for (const reg of s.regions || []) {
        agMenu.append(el('li', { class: 'cselect-opt', role: 'option', 'aria-selected': 'false', 'data-value': reg }, reg));
      }
    }
    if (s.ads?.courses) {
      $('#sheet-ad-text').textContent = 'Информация · ' + s.ads.courses;
      $('#sheet-ad-box').hidden = false;
    }
  } catch { /* офлайн */ }

  loadMmtMl();
  fetchPrograms();
}

init();
