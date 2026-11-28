'use strict';

const MAX_SLOTS = 12;
const PAGE_SIZE = 24;
const STORAGE_KEY = 'mmt_12mest_sheet_v1';
const ABROAD_STORAGE_KEY = 'mmt_12mest_abroad_v1';

// Официальные 5 кластеров ММТ НТЦ (предметы для Компонента А и Б).
const CLUSTERS = {
  1: {
    code: '01',
    short: 'IT и техника',
    name: 'Естественный и технический',
    desc: 'IT, программирование, инженерия, энергетика, строительство, математика и физика.',
    compA: 'Математика (проф.), физика, химия + таджикский язык (баз.) — после 11 кл.',
    compB: 'Математика, физика, основы информатики — после 9 кл.',
  },
  2: {
    code: '02',
    short: 'Экономика и бизнес',
    name: 'Экономика и география',
    desc: 'Финансы, банковское дело, бухгалтерия, менеджмент, туризм, налоги и таможня.',
    compA: 'Математика (проф.), география, иностранный язык + таджикский язык (баз.) — после 11 кл.',
    compB: 'Математика, география, обществоведение — после 9 кл.',
  },
  3: {
    code: '03',
    short: 'Языки и педагогика',
    name: 'Филология, педагогика и искусство',
    desc: 'Языки, преподавание, журналистика, дизайн, культура, музыка и хореография.',
    compA: 'Таджикский язык и литература (проф.), история / иностранный язык — после 11 кл.',
    compB: 'Таджикский язык, литература, история — после 9 кл.',
  },
  4: {
    code: '04',
    short: 'Право и общество',
    name: 'Обществоведение и право',
    desc: 'Юриспруденция, международные отношения, госуправление, история и психология.',
    compA: 'История (проф.), основы государства и права, иностранный язык — после 11 кл.',
    compB: 'История, основы государства и права, таджикский язык — после 9 кл.',
  },
  5: {
    code: '05',
    short: 'Медицина и биология',
    name: 'Медицина, биология и спорт',
    desc: 'Лечебное дело, стоматология, фармация, биология, ветеринария, агрономия и спорт.',
    compA: 'Химия (проф.), биология (проф.), физика + таджикский язык (баз.) — после 11 кл.',
    compB: 'Химия, биология, естествознание — после 9 кл.',
  },
};

const ABROAD_DIRECTIONS = {
  1: 'IT, инженерия и техника',
  2: 'Экономика, бизнес и финансы',
  3: 'Филология, языки и искусство',
  4: 'Право, политика и общество',
  5: 'Медицина и биология',
};

const STUDY_FORM_LABELS = {
  'рӯзона': 'Очная (рӯзона)',
  'ғоибона': 'Заочная (ғоибона)',
  'фосилавӣ': 'Дистанционная (фосилавӣ)',
  'шабона': 'Вечерняя (шабона)',
};

const LANG_LABELS = {
  'тоҷикӣ': 'тадж.',
  'русӣ': 'рус.',
  'англисӣ': 'англ.',
  'ӯзбекӣ': 'узб.',
};

// Словарь коротких меток вузов Таджикистана (+ алиасы для поиска).
const TJ_UNI_SHORT_RULES = [
  { match: 'Донишгоҳи миллии Тоҷикистон', short: 'ТНУ', aliases: 'дмт национальный' },
  { match: 'Донишгоҳи техникии Тоҷикистон', short: 'ТТУ', aliases: 'дтт политех осими' },
  { match: 'Донишгоҳи аграрии Тоҷикистон', short: 'ДАТ', aliases: 'тау аграрный сельхоз' },
  { match: 'Донишгоҳи давлатии тиббии Тоҷикистон', short: 'ТГМУ', aliases: 'ддтт мед медунивер сино' },
  { match: 'Донишгоҳи давлатии тиббии Хатлон', short: 'ХГМУ', aliases: 'мед хатлон дангара' },
  { match: 'Донишгоҳи (славянии) Россия ва Тоҷикистон', short: 'РТСУ', aliases: 'славянский' },
  { match: 'Донишгоҳи технологии Тоҷикистон', short: 'ТУТ', aliases: 'дтт технологический' },
  { match: 'Донишгоҳи давлатии омӯзгории Тоҷикистон', short: 'ТГПУ', aliases: 'ддот пед педагогический айни' },
  { match: 'Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон', short: 'ТГФЭУ', aliases: 'ддмит финэк финансы' },
  { match: 'Донишгоҳи давлатии тиҷорати Тоҷикистон', short: 'ТГУК', aliases: 'ддтт коммерции торговый' },
  { match: 'Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон', short: 'МУТПТ', aliases: 'дбсст туризм предпринимательства' },
  { match: 'Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон', short: 'ТГИЯ', aliases: 'дбзхт инъяз языковой улугзода' },
  { match: 'Академияи идоракунии давлатии', short: 'АГУ', aliases: 'аид госуправления президента' },
  { match: 'Донишгоҳи Осиёи Марказӣ', short: 'УЦА', aliases: 'дом uca центральной азии' },
  { match: 'Донишгоҳи давлатии Хуҷанд', short: 'ХГУ', aliases: 'ддх худжандский гафуров' },
  { match: 'Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон', short: 'ТГУПБП', aliases: 'ддхбст право бизнес политика' },
  { match: 'Донишгоҳи давлатии Бохтар', short: 'БГУ', aliases: 'ддб бохтарский хусрав' },
  { match: 'Донишгоҳи давлатии Кӯлоб', short: 'КГУ', aliases: 'ддк кулябский рудаки' },
  { match: 'Донишгоҳи давлатии Данғара', short: 'ДГУ', aliases: 'ддд дангаринский' },
  { match: 'Донишгоҳи давлатии Хоруғ', short: 'ХорГУ', aliases: 'ддхо хорогский назаршоев' },
  { match: 'Донишгоҳи инноватсия ва технологияҳои рақамии Тоҷикистон', short: 'УИЦТ', aliases: 'инноваций цифровых технологий' },
  { match: 'Донишкадаи политехникии Донишгоҳи техникии Тоҷикистон', short: 'ХПИ ТТУ', aliases: 'политех худжанд' },
  { match: 'Донишкадаи иқтисод ва савдои Донишгоҳи давлатии тиҷорати', short: 'ИЭТ ТГУК', aliases: 'экономики торговли худжанд' },
  { match: 'Донишкадаи кӯҳӣ-металлургии Тоҷикистон', short: 'ГМИТ', aliases: 'горно металлургический бустон' },
  { match: 'Донишкадаи энергетикии Тоҷикистон', short: 'ТЭИ', aliases: 'энергетический кушониён' },
  { match: 'Донишкадаи давлатии фарҳанг ва санъати Тоҷикистон', short: 'ТГИКИ', aliases: 'культуры искусств турсунзода' },
  { match: 'Донишкадаи давлатии санъати тасвирӣ ва дизайни Тоҷикистон', short: 'ГИИДТ', aliases: 'дизайна изобразительного искусства' },
  { match: 'Донишкадаи тарбияи ҷисмонии Тоҷикистон', short: 'ИФК', aliases: 'физкультуры спорт' },
  { match: 'Донишкадаи исломии Тоҷикистон', short: 'ИИТ', aliases: 'исламский институт' },
  { match: 'Донишкадаи омӯзгории Тоҷикистон дар ноҳияи Рашт', short: 'ТИП Рашт', aliases: 'пединститут рашт' },
  { match: 'Донишкадаи омӯзгории Тоҷикистон дар шаҳри Панҷакент', short: 'ТИП Пенджикент', aliases: 'пединститут пенджикент' },
  { match: 'Донишкадаи технологияҳои рақамӣ ва зеҳни сунъии', short: 'ИЦТиИИ', aliases: 'искусственного интеллекта' },
  { match: 'Донишкадаи иқтисоди ҷаҳон ва дипломатияи', short: 'ИМЭиД', aliases: 'мировой экономики дипломатии' },
  { match: 'Ломоносов', short: 'МГУ', aliases: 'мгу филиал ломоносова москва' },
  { match: 'МИСиС', short: 'МИСиС', aliases: 'мисис филиал' },
  { match: 'энергетикии Москва', short: 'МЭИ', aliases: 'мэи филиал энергетический москва' },
];

const ABROAD_SHORT_RULES = [
  { match: 'Massachusetts Institute of Technology', short: 'MIT' },
  { match: 'Harvard University', short: 'Harvard' },
  { match: 'Stanford University', short: 'Stanford' },
  { match: 'University of Oxford', short: 'Oxford' },
  { match: 'University of Cambridge', short: 'Cambridge' },
  { match: 'California Institute of Technology', short: 'Caltech' },
  { match: 'ETH Zurich', short: 'ETH Zurich' },
  { match: 'Lomonosov Moscow State', short: 'МГУ' },
  { match: 'Higher School of Economics', short: 'ВШЭ' },
  { match: 'Nazarbayev University', short: 'NU' },
  { match: 'Tsinghua University', short: 'Tsinghua' },
  { match: 'Peking University', short: 'Peking' },
  { match: 'University of Toronto', short: 'U of T' },
  { match: 'Technical University of Munich', short: 'TUM' },
  { match: 'National University of Singapore', short: 'NUS' },
  { match: 'KAIST', short: 'KAIST' },
  { match: 'Seoul National University', short: 'SNU' },
];

function getShortTjUni(uniName) {
  if (!uniName) return { short: 'ВУЗ', aliases: '' };
  const low = uniName.toLowerCase();
  for (const rule of TJ_UNI_SHORT_RULES) {
    if (low.includes(rule.match.toLowerCase())) return rule;
  }
  if (low.startsWith('коллеҷи тибб')) return { short: 'Медколледж', aliases: 'медицинский колледж' };
  if (low.startsWith('коллеҷи омӯзгор')) return { short: 'Педколледж', aliases: 'педагогический колледж' };
  if (low.startsWith('коллеҷи техник')) return { short: 'Техколледж', aliases: 'технический колледж' };
  if (low.startsWith('коллеҷи технолог')) return { short: 'Техноколледж', aliases: 'технологический колледж' };
  if (low.startsWith('коллеҷи информатика')) return { short: 'IT-колледж', aliases: 'информатики' };
  if (low.startsWith('коллеҷи ')) return { short: 'Колледж', aliases: 'колледж' };
  const words = uniName.split(/\s+/);
  return { short: words.slice(0, 2).join(' '), aliases: '' };
}

function getShortAbroadUni(name) {
  if (!name) return 'Uni';
  const low = name.toLowerCase();
  for (const rule of ABROAD_SHORT_RULES) {
    if (low.includes(rule.match.toLowerCase())) return rule.short;
  }
  const clean = name.replace(/^University of\s+/i, '').replace(/\s+University$/i, '');
  const parts = clean.split(/\s+/);
  return parts.slice(0, 2).join(' ').slice(0, 14);
}

// 8 аккуратных координат на десктопной орбите вокруг центральной линзы (x, y от центра)
const DESKTOP_ORBIT_SLOTS = [
  { x: -248, y: -158, dur: '5.1s', delay: '0s' },
  { x:    0, y: -214, dur: '4.7s', delay: '-1.2s' },
  { x:  248, y: -158, dur: '5.4s', delay: '-0.6s' },
  { x: -292, y:    8, dur: '4.9s', delay: '-2.1s' },
  { x:  292, y:    8, dur: '5.2s', delay: '-1.6s' },
  { x: -242, y:  168, dur: '4.8s', delay: '-0.9s' },
  { x:    0, y:  212, dur: '5.5s', delay: '-2.4s' },
  { x:  242, y:  168, dur: '5.0s', delay: '-1.4s' },
];

const REGION_LABELS = {
  all:   'Все страны',
  us_eu: 'США и Европа',
  cis:   'Россия и СНГ',
  asia:  'Китай и Азия',
};

const state = {
  screen: 'pick',
  prevScreen: 'pick',
  cluster: 1,
  score: 215,
  abroadDirection: 1,
  abroadDirSyncedCluster: 1,
  abroadRegion: 'all',
  abroadBudget: 15000,
  abroadOrbitPool: [],
  abroadOrbitTotal: 0,
  abroadOrbitFetchId: 0,
  level: 'ВУЗ',
  chanceFilter: 'all',
  sheetTab: 'mmt',
  messenger: 'Telegram',
  pickData: null,
  orbitAbroad: [],
  pickShown: PAGE_SIZE,
  sheet: loadSheet(),
  abroadSaved: loadAbroadSaved(),
  worldLoaded: false,
  worldPage: 1,
  worldTotalPages: 1,
  worldFetchId: 0,
  pickFetchId: 0,
  clusterCounts: {},
  tgUser: null,
  botUsername: '',
  motionPaused: false,
};

const $ = (s) => document.querySelector(s);
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function el(tag, attrs = {}, text) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}

function formatStudyForm(raw) {
  if (!raw) return 'Очная';
  return STUDY_FORM_LABELS[raw.trim()] || raw;
}

function formatLang(raw) {
  if (!raw) return 'уточняется';
  return raw.split(',').map((s) => LANG_LABELS[s.trim()] || s.trim()).join(', ');
}

function loadSheet() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, MAX_SLOTS) : [];
  } catch { return []; }
}
function saveSheet() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sheet)); } catch { /* ignore */ }
}
function loadAbroadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(ABROAD_STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveAbroadSaved() {
  try { localStorage.setItem(ABROAD_STORAGE_KEY, JSON.stringify(state.abroadSaved)); } catch { /* ignore */ }
}

function inSheet(comboId) { return state.sheet.some((x) => x.combo_id === comboId); }
function inAbroadSaved(openalexId) { return state.abroadSaved.some((x) => x.openalex_id === openalexId); }

// ---------- Top-layer dialog animations + fallback для Safari/Firefox ----------
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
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
  if (!dialog || !dialog.open) return;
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

function setupGlassDialog(dialog) {
  if (!dialog) return;
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayer(dialog);
  });
  // Light-dismiss fallback для браузеров без closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside = (
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      );
      if (!inside) closeTopLayer(dialog);
    });
  }
}

const searchOverlayDialog = $('#search-overlay-dialog');
const abroadSearchDialog = $('#abroad-search-dialog');
const uniDetailDialog = $('#uni-detail-dialog');
const agencyDialog = $('#agency-dialog');
setupGlassDialog(searchOverlayDialog);
setupGlassDialog(abroadSearchDialog);
setupGlassDialog(uniDetailDialog);
setupGlassDialog(agencyDialog);

// ---------- Пауза / возобновление парения сфер (WCAG 2.2.2) ----------
const toggleMotionBtn = $('#toggle-motion-btn');
const motionIcon = $('#motion-icon');
if (toggleMotionBtn) {
  toggleMotionBtn.addEventListener('click', () => {
    state.motionPaused = !state.motionPaused;
    document.body.classList.toggle('motion-paused', state.motionPaused);
    motionIcon.textContent = state.motionPaused ? '▶' : '⏸';
    toggleMotionBtn.setAttribute('aria-label', state.motionPaused ? 'Возобновить парение сфер' : 'Приостановить парение сфер');
  });
}

// ---------- Центральная линза: баллы 0–300 + круговой индикатор + ползунок ----------
const scoreInput = $('#pick-score');
const scoreSlider = $('#lens-score-slider');
const ringProgress = $('#lens-ring-progress');
const pickSearchInput = $('#pick-search');

const RING_CIRCUMFERENCE = 2 * Math.PI * 110; // ~691.15

function updateLensVisual(val) {
  const clamped = Math.max(0, Math.min(300, Number(val) || 0));
  state.score = clamped;
  const pct = clamped / 300;
  if (ringProgress) {
    ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct));
    ringProgress.style.stroke = clamped >= 190 ? '#10B981' : (clamped >= 120 ? '#3B82F6' : '#94A3B8');
  }
}

function handleScoreChange(rawVal, source) {
  const num = Math.max(0, Math.min(300, Math.round(Number(rawVal) || 0)));
  if (source !== 'input') scoreInput.value = String(num);
  if (source !== 'slider') scoreSlider.value = String(num);
  updateLensVisual(num);
  clearTimeout(window._st);
  window._st = setTimeout(fetchPrograms, 180);
}

scoreSlider.addEventListener('input', () => handleScoreChange(scoreSlider.value, 'slider'));
scoreInput.addEventListener('input', () => {
  if (scoreInput.value === '') return;
  handleScoreChange(scoreInput.value, 'input');
});
scoreInput.addEventListener('focus', () => scoreInput.select());
scoreInput.addEventListener('blur', () => {
  if (scoreInput.value.trim() === '') {
    scoreInput.value = String(state.score);
  }
});

if (pickSearchInput) {
  pickSearchInput.addEventListener('input', () => {
    state.pickShown = PAGE_SIZE;
    if (state.pickData) renderPickList();
  });
}

// ---------- Статусы шансов ----------
function statusInfo(chance) {
  if (chance === 'high')    return { text: 'Проходите',         cls: 'st-pass', seg: 'is-pass', color: '#047857' };
  if (chance === 'working') return { text: 'Рискованно',        cls: 'st-risk', seg: 'is-risk', color: '#B45309' };
  if (chance === 'risk')    return { text: 'На риск',           cls: 'st-low',  seg: 'is-low',  color: '#B91C1C' };
  return { text: 'Балл ожидается', cls: 'st-wait', seg: 'is-pending', color: '#475569' };
}

function abroadBadgeClass(status) {
  if (status === 'high') return 'st-pass';
  if (status === 'medium') return 'st-risk';
  if (status === 'low') return 'st-low';
  return 'st-wait';
}

// ---------- Единый счётчик шпаргалки: Шпаргалка (N) ----------
function updateCounters() {
  const mmtN = state.sheet.length;
  const abN = state.abroadSaved.length;
  const totalSaved = mmtN + abN;

  const dockLabel = $('#dock-sheet-label');
  if (dockLabel) dockLabel.textContent = `Шпаргалка (${totalSaved})`;
  $('#sheet-mmt-count').textContent = String(mmtN);
  $('#sheet-abroad-count').textContent = String(abN);

  const bar = $('#strip-12');
  const segs = document.querySelectorAll('#strip-12 .seg');
  bar.setAttribute('aria-valuenow', String(mmtN));
  $('#strip-title').textContent = `Бланк ММТ · ${mmtN} из ${MAX_SLOTS}`;
  $('#strip-hint').textContent = mmtN === 0 ? 'Пусто' : (mmtN === MAX_SLOTS ? 'Заполнен' : `Свободно: ${MAX_SLOTS - mmtN}`);

  segs.forEach((s, i) => {
    const item = state.sheet[i];
    s.className = item ? 'seg ' + statusInfo(item.chance).seg : 'seg';
  });
}

// ---------- Навигация (Подбор | За рубежом | Шпаргалка) ----------
function showScreen(name) {
  if (state.screen !== 'clusters') state.prevScreen = state.screen;
  state.screen = name;

  for (const id of ['pick', 'abroad', 'sheet', 'clusters']) {
    $('#screen-' + id).hidden = id !== name;
  }

  for (const btn of document.querySelectorAll('.spatial-dock .dock-tab')) {
    const active = btn.dataset.nav === name || (name === 'clusters' && btn.dataset.nav === 'pick');
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }

  if (name === 'sheet') renderSheet();
  if (name === 'abroad') {
    let dirChanged = false;
    if (state.abroadDirSyncedCluster !== state.cluster) {
      state.abroadDirection = state.cluster;
      state.abroadDirSyncedCluster = state.cluster;
      dirChanged = true;
    }
    updateAbroadDirectionUI();
    updateAbroadLensVisual(state.abroadBudget);
    if (!state.worldLoaded || dirChanged) {
      state.worldLoaded = true;
      fetchAbroadOrbit();
      fetchWorld(1);
    }
  }
  updateCounters();
  window.scrollTo({ top: 0 });
}

$('#brand-home').addEventListener('click', () => showScreen('pick'));
$('#dock-pick').addEventListener('click', () => showScreen('pick'));
$('#dock-abroad').addEventListener('click', () => showScreen('abroad'));
$('#dock-sheet').addEventListener('click', () => showScreen('sheet'));
$('#open-clusters-btn').addEventListener('click', () => showScreen('clusters'));
$('#clusters-back-btn').addEventListener('click', () => showScreen(state.prevScreen || 'pick'));

$('#open-search-btn').addEventListener('click', () => {
  if (state.screen === 'abroad') {
    if (!state.worldLoaded) {
      state.worldLoaded = true;
      fetchWorld(1);
    }
    abroadSearchDialog.showModal();
    setTimeout(() => $('#ab-search')?.focus(), 60);
  } else {
    searchOverlayDialog.showModal();
    setTimeout(() => pickSearchInput?.focus(), 60);
  }
});

$('#open-city-quick-btn').addEventListener('click', () => {
  searchOverlayDialog.showModal();
  setTimeout(() => $('#pick-city')?.focus(), 60);
});

// ---------- 5 стеклянных пилюль-кластеров ----------
function updateClusterUI() {
  const c = CLUSTERS[state.cluster] || CLUSTERS[1];
  $('#lens-cluster-tag').textContent = `Кластер ${state.cluster} · ${c.short}`;
  for (const b of document.querySelectorAll('#cluster-pills .cluster-pill')) {
    const active = Number(b.dataset.cluster) === state.cluster;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-checked', String(active));
  }
}

for (const btn of document.querySelectorAll('#cluster-pills .cluster-pill')) {
  btn.addEventListener('click', () => {
    state.cluster = Number(btn.dataset.cluster);
    updateClusterUI();
    fetchPrograms();
    fetchOrbitAbroad();
  });
}

for (const btn of document.querySelectorAll('#pick-level-toggle .seg-btn')) {
  btn.addEventListener('click', () => {
    state.level = btn.dataset.level;
    for (const b of document.querySelectorAll('#pick-level-toggle .seg-btn')) {
      b.setAttribute('aria-checked', String(b === btn));
    }
    fetchPrograms();
  });
}

$('#pick-city').addEventListener('change', () => {
  const city = $('#pick-city').value;
  $('#orbit-city-label').textContent = city || 'Все города';
  fetchPrograms();
});

$('#pick-budget').addEventListener('input', () => {
  clearTimeout(window._bt);
  window._bt = setTimeout(fetchPrograms, 240);
});

$('#pick-chance-filter').addEventListener('change', () => {
  state.chanceFilter = $('#pick-chance-filter').value;
  state.pickShown = PAGE_SIZE;
  if (state.pickData) renderPickList();
});

$('#reset-filters-btn').addEventListener('click', () => {
  state.level = 'ВУЗ';
  state.chanceFilter = 'all';
  $('#pick-city').value = '';
  $('#orbit-city-label').textContent = 'Все города';
  $('#pick-budget').value = '';
  $('#pick-chance-filter').value = 'all';
  if (pickSearchInput) pickSearchInput.value = '';
  for (const b of document.querySelectorAll('#pick-level-toggle .seg-btn')) {
    b.setAttribute('aria-checked', String(b.dataset.level === 'ВУЗ'));
  }
  fetchPrograms();
});

// ---------- Загрузка программ ММТ + зарубежных грантов для Орбиты шансов ----------
async function fetchOrbitAbroad() {
  try {
    const r = await fetch(`/api/abroad/search?direction=${state.cluster}&limit=6&show_all=1`);
    const data = await r.json();
    if (r.ok && Array.isArray(data.results)) {
      state.orbitAbroad = data.results;
      renderOrbit();
    }
  } catch { /* ignore */ }
}

async function fetchPrograms() {
  const myId = ++state.pickFetchId;
  const params = new URLSearchParams({
    cluster: String(state.cluster),
    level: state.level,
    score: String(state.score),
  });
  const city = $('#pick-city').value;
  const budgetRaw = $('#pick-budget').value.trim();

  if (city) params.set('city', city);
  if (budgetRaw !== '') {
    const bNum = Number(budgetRaw);
    if (bNum === 0) params.set('budget_only', '1');
    else if (Number.isFinite(bNum) && bNum > 0) params.set('max_price', String(bNum));
  }

  $('#orbit-status-line').textContent = 'Обновляем орбиту…';

  try {
    const r = await fetch('/api/specialties?' + params);
    const data = await r.json();
    if (myId !== state.pickFetchId) return;
    if (!r.ok) {
      $('#orbit-status-line').textContent = data.error || 'Ошибка загрузки';
      return;
    }
    state.pickData = data;
    state.pickShown = PAGE_SIZE;
    renderOrbit();
    renderPickList();
  } catch {
    if (myId !== state.pickFetchId) return;
    $('#orbit-status-line').textContent = 'Нет связи с сервером';
  }
}

// Формируем 8 сбалансированных сфер вокруг центральной линзы:
// - Изумрудные (orb-budget): бюджет с высоким шансом
// - Сапфировые (orb-contract): договор/контракт
// - Серебристые (orb-silver): зарубежные гранты или варианты «на риск»
function buildOrbitItems() {
  const rows = state.pickData?.results || [];
  const usedUnis = new Set();
  const picked = [];

  const takeUnique = (pool, maxCount, kind) => {
    let added = 0;
    for (const r of pool) {
      if (added >= maxCount) break;
      const short = getShortTjUni(r.university).short;
      if (usedUnis.has(short) && pool.length > maxCount + 2) continue;
      usedUnis.add(short);
      picked.push({ type: 'mmt', kind, short, data: r });
      added++;
    }
  };

  // 1) Изумрудные: Бюджет (проходите или проходной ожидается при балле >= 150)
  const budgetPool = rows.filter((r) =>
    r.tuition_type === 'budget' && (r.chance === 'high' || (r.chance === 'pending' && state.score >= 150))
  );
  // 2) Сапфировые: Договор (контракт)
  const contractPool = rows.filter((r) =>
    r.tuition_type !== 'budget' && r.chance !== 'risk'
  );
  // 3) На риск (если балл невысокий или нужно добрать)
  const riskPool = rows.filter((r) => r.chance === 'risk' || r.chance === 'working');

  takeUnique(budgetPool, 3, 'budget');
  takeUnique(contractPool, 3, 'contract');

  // Добавляем 2 топовых зарубежных вуза с грантами (серебристые сферы)
  const abroadPool = state.orbitAbroad.slice(0, 2);
  for (const u of abroadPool) {
    picked.push({
      type: 'abroad',
      kind: 'silver',
      short: getShortAbroadUni(u.name),
      data: u,
    });
  }

  // Если сфер меньше 8 — добираем оставшимися программами
  if (picked.length < 8) {
    takeUnique(riskPool, 8 - picked.length, 'silver');
  }
  if (picked.length < 8) {
    takeUnique(rows, 8 - picked.length, 'contract');
  }

  return picked.slice(0, 8);
}

function renderOrbit() {
  const topCloud = $('#orb-cloud-top');
  const bottomCloud = $('#orb-cloud-bottom');
  if (!topCloud || !bottomCloud) return;
  topCloud.replaceChildren();
  bottomCloud.replaceChildren();

  const items = buildOrbitItems();
  const totalMmt = state.pickData?.results?.length || 0;
  $('#orbit-status-line').textContent = totalMmt
    ? `${fmt.format(totalMmt)} программ в кластере`
    : 'Нет программ по фильтру';

  items.forEach((item, idx) => {
    const slot = DESKTOP_ORBIT_SLOTS[idx % DESKTOP_ORBIT_SLOTS.length];
    const wrap = el('div', { class: 'uni-orb-wrap' });
    wrap.style.setProperty('--ox', slot.x + 'px');
    wrap.style.setProperty('--oy', slot.y + 'px');
    wrap.style.setProperty('--float-dur', slot.dur);
    wrap.style.setProperty('--float-delay', slot.delay);

    let orbCls = 'orb-contract';
    let badgeTxt = 'Договор';
    let subTxt = '';
    let isSaved = false;
    let ariaLabel = '';

    if (item.type === 'abroad') {
      orbCls = 'orb-silver';
      badgeTxt = `${item.data.country} · Грант`;
      subTxt = item.data.tuition_info?.tuition_display || 'За рубежом';
      isSaved = inAbroadSaved(item.data.openalex_id);
      ariaLabel = `${item.data.name}, ${item.data.country}. Открыть детали`;
    } else {
      const r = item.data;
      isSaved = inSheet(r.combo_id);
      subTxt = r.specialty;
      if (item.kind === 'budget') {
        orbCls = 'orb-budget';
        badgeTxt = 'Бюджет';
      } else if (item.kind === 'silver') {
        orbCls = 'orb-silver';
        badgeTxt = r.chance === 'risk' ? 'На риск' : 'Резерв';
      } else {
        orbCls = 'orb-contract';
        badgeTxt = 'Договор';
      }
      ariaLabel = `${item.short}, ${r.specialty}, ${badgeTxt}. Открыть детали`;
    }

    const btn = el('button', {
      type: 'button',
      class: `uni-orb ${orbCls}`,
      'aria-label': ariaLabel,
    });

    if (isSaved) {
      btn.append(el('span', { class: 'orb-saved-dot', title: 'В шпаргалке' }));
    }
    btn.append(
      el('span', { class: 'orb-uni' }, item.short),
      el('span', { class: 'orb-badge' }, badgeTxt),
      el('span', { class: 'orb-spec' }, subTxt),
    );

    btn.addEventListener('click', () => {
      if (item.type === 'abroad') openAbroadDetail(item.data);
      else openMmtDetail(item.data);
    });

    wrap.append(btn);
    if (idx < 4) topCloud.append(wrap);
    else bottomCloud.append(wrap);
  });
}

// ---------- Полный список 808 программ (в оверлее «Список / Поиск») ----------
function getFilteredPickResults() {
  if (!state.pickData) return [];
  const q = (pickSearchInput ? pickSearchInput.value : '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  return state.pickData.results.filter((r) => {
    if (state.chanceFilter === 'pass' && r.chance !== 'high' && r.chance !== 'pending') return false;
    if (state.chanceFilter === 'risk' && r.chance === 'risk') return false;
    if (!tokens.length) return true;
    const badge = getShortTjUni(r.university);
    const hay = `${r.specialty} ${r.university} ${badge.short} ${badge.aliases} ${r.city || ''} ${r.code || ''}`.toLowerCase();
    return tokens.every((tk) => hay.includes(tk));
  });
}

function renderPickButtons() {
  for (const btn of document.querySelectorAll('.btn-slot[data-id]')) {
    const added = inSheet(Number(btn.dataset.id));
    btn.classList.toggle('is-in', added);
    btn.textContent = added ? '✓ В шпаргалке' : '+ В шпаргалку';
  }
}

function renderPickList() {
  const list = $('#pick-list');
  const moreBtn = $('#pick-more-btn');
  if (!list) return;
  list.replaceChildren();

  const items = getFilteredPickResults();
  const total = items.length;
  $('#pick-count').textContent = `Кластер ${state.cluster} · найдено: ${fmt.format(total)}`;

  if (total === 0) {
    list.append(el('li', { class: 'glass-row-item' }, 'Программ не найдено. Попробуй изменить поисковый запрос или город.'));
    moreBtn.hidden = true;
    return;
  }

  for (const r of items.slice(0, state.pickShown)) {
    const li = el('li', {
      class: 'glass-row-item',
      tabindex: '0',
      role: 'button',
      'aria-label': `${r.specialty}, ${r.university}`,
    });

    const shortUni = getShortTjUni(r.university).short;
    const isBudget = r.tuition_type === 'budget';
    const priceDisplay = r.price_display || (isBudget
      ? 'Бюджет · 0 сомони/год'
      : (r.price_tjs ? `${fmt.format(r.price_tjs)} сомони/год` : `${r.uni_contract_range || '2 800–5 500 сомони/год'}`));

    const st = statusInfo(r.chance);
    const badgeText = r.min_score_prev !== null
      ? `${st.text} · ${fmt.format(r.min_score_prev)} б.`
      : 'Баллы уточняются';

    const main = el('div', { class: 'row-main' });
    const meta = el('div', { class: 'row-meta' });
    meta.append(
      el('span', { class: 'st-badge ' + st.cls }, badgeText),
      el('span', { class: 'row-price' + (isBudget ? ' is-free' : '') }, priceDisplay),
    );
    main.append(
      el('span', { class: 'row-kicker' }, r.city ? `${shortUni} · ${r.city}` : shortUni),
      el('h3', { class: 'row-title' }, r.specialty),
      meta,
    );

    const added = inSheet(r.combo_id);
    const slotBtn = el('button', {
      type: 'button',
      class: 'btn-slot' + (added ? ' is-in' : ''),
      'data-id': String(r.combo_id),
    }, added ? '✓ В шпаргалке' : '+ В шпаргалку');

    slotBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      toggleSlot(r, slotBtn);
    });

    li.append(main, slotBtn);
    li.addEventListener('click', () => {
      if (searchOverlayDialog.open) searchOverlayDialog.close();
      openMmtDetail(r);
    });
    li.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        if (ev.target === slotBtn) return;
        ev.preventDefault();
        if (searchOverlayDialog.open) searchOverlayDialog.close();
        openMmtDetail(r);
      }
    });

    list.append(li);
  }

  const rest = total - state.pickShown;
  moreBtn.hidden = rest <= 0;
  if (rest > 0) moreBtn.textContent = `Показать ещё (${rest})`;
}

$('#pick-more-btn').addEventListener('click', () => {
  state.pickShown += PAGE_SIZE;
  renderPickList();
});

// ---------- Добавление / удаление в шпаргалку (ММТ + Зарубеж) ----------
function syncAddSaved(item) {
  if (!state.tgUser?.id) return;
  fetch('/api/saved', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      telegram_id: state.tgUser.id,
      username: state.tgUser.username || '',
      ...item,
    }),
  }).catch(() => {});
}

function syncRemoveSaved(itemType, itemId) {
  if (!state.tgUser?.id) return;
  const qs = new URLSearchParams({
    telegram_id: String(state.tgUser.id),
    item_type: itemType,
    item_id: itemId,
  });
  fetch('/api/saved?' + qs, { method: 'DELETE' }).catch(() => {});
}

function toggleSlot(row, btn) {
  const idx = state.sheet.findIndex((x) => x.combo_id === row.combo_id);
  const priceText = row.price_display || (row.tuition_type === 'budget'
    ? 'Бюджет · 0 сомони/год'
    : (row.price_tjs ? `${fmt.format(row.price_tjs)} сомони/год` : ''));

  if (idx >= 0) {
    state.sheet.splice(idx, 1);
    syncRemoveSaved('mmt', String(row.combo_id));
  } else {
    if (state.sheet.length >= MAX_SLOTS) {
      if (btn) btn.textContent = 'Лимит 12/12';
      setTimeout(() => renderPickButtons(), 1100);
      return;
    }
    state.sheet.push({
      combo_id: row.combo_id,
      level: row.level,
      cluster: row.cluster,
      code: row.code,
      specialty: row.specialty,
      university: row.university,
      city: row.city,
      study_form: row.study_form,
      language: row.language,
      tuition_type: row.tuition_type,
      price_tjs: row.price_tjs,
      price_display: priceText,
      uni_contract_range: row.uni_contract_range,
      vacant_seats: row.vacant_seats,
      inst_region: row.inst_region,
      inst_address: row.inst_address,
      inst_phone: row.inst_phone,
      official_url: row.official_url,
      dormitory: row.dormitory,
      chance: row.chance,
      min_score_prev: row.min_score_prev,
    });
    syncAddSaved({
      item_type: 'mmt',
      item_id: String(row.combo_id),
      title: row.specialty,
      institution: row.university,
      price_info: priceText,
    });
  }
  saveSheet();
  updateCounters();
  renderPickButtons();
  renderOrbit();
  if (state.screen === 'sheet') renderSheet();
}

function toggleAbroadSaved(u) {
  const idx = state.abroadSaved.findIndex((x) => x.openalex_id === u.openalex_id);
  const tDisp = u.tuition_info?.tuition_display || u.tuition_info?.display || (u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : '');
  const priceInfo = [tDisp, u.min_ielts ? `IELTS ${u.min_ielts}` : ''].filter(Boolean).join(' · ');

  if (idx >= 0) {
    state.abroadSaved.splice(idx, 1);
    syncRemoveSaved('abroad', u.openalex_id);
  } else {
    state.abroadSaved.push({
      openalex_id: u.openalex_id,
      name: u.name,
      country: u.country,
      country_code: u.country_code || '',
      city: u.city || '',
      institution_type: u.institution_type,
      official_url: u.official_url || null,
      instruction_language: u.instruction_language || null,
      min_ielts: u.min_ielts || null,
      min_toefl_ibt: u.min_toefl_ibt || null,
      base_tuition_usd: u.base_tuition_usd || null,
      tuition_info: u.tuition_info || null,
      scholarships_grants: u.scholarships_grants || null,
    });
    syncAddSaved({
      item_type: 'abroad',
      item_id: u.openalex_id,
      title: u.name,
      institution: [u.country, u.city].filter(Boolean).join(', '),
      price_info: priceInfo,
    });
  }
  saveAbroadSaved();
  updateCounters();
  renderAbroadSaveButtons();
  renderOrbit();
  renderAbroadOrbit();
  if (state.screen === 'sheet') renderSheet();
}

function renderAbroadSaveButtons() {
  for (const btn of document.querySelectorAll('.btn-save-abroad[data-abroad-id]')) {
    const added = inAbroadSaved(btn.dataset.abroadId);
    btn.classList.toggle('is-in', added);
    btn.textContent = added ? '✓ В шпаргалке' : '+ В шпаргалку';
  }
}

// ---------- Экран 2: Орбита шансов — За рубежом (3D-линза бюджета + сферы вузов) ----------
const abroadBudgetSlider = $('#abroad-budget-slider');
const abroadBudgetDisplay = $('#abroad-budget-display');
const abroadBudgetUnit = $('#abroad-budget-unit');
const abroadRingProgress = $('#abroad-ring-progress');

function updateAbroadLensVisual(val) {
  const num = Math.max(0, Math.min(70000, Number(val) || 0));
  state.abroadBudget = num;
  if (abroadBudgetDisplay) {
    abroadBudgetDisplay.textContent = num === 0 ? '$0' : '$' + fmt.format(num);
  }
  if (abroadBudgetUnit) {
    abroadBudgetUnit.textContent = num === 0 ? 'только гранты / год' : 'бюджет / год (USD)';
  }
  if (abroadRingProgress) {
    const pct = num / 70000;
    abroadRingProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    abroadRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - Math.max(0.06, pct)));
    abroadRingProgress.style.stroke = num === 0 ? '#10B981' : (num <= 20000 ? '#3B82F6' : '#0EA5E9');
  }
  const tag = $('#abroad-lens-tag');
  if (tag) tag.textContent = `${REGION_LABELS[state.abroadRegion] || 'Все страны'} · 2026–2027`;
}

if (abroadBudgetSlider) {
  abroadBudgetSlider.addEventListener('input', () => {
    updateAbroadLensVisual(abroadBudgetSlider.value);
    renderAbroadOrbit();
  });
}

for (const btn of document.querySelectorAll('#abroad-region-pills .cluster-pill')) {
  btn.addEventListener('click', () => {
    state.abroadRegion = btn.dataset.region || 'all';
    for (const b of document.querySelectorAll('#abroad-region-pills .cluster-pill')) {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
    }
    updateAbroadLensVisual(state.abroadBudget);
    fetchAbroadOrbit();
  });
}

function estimateUniCostUsd(u) {
  const tInfo = u.tuition_info || {};
  if (typeof tInfo.exact_usd === 'number') return tInfo.exact_usd;
  if (typeof u.base_tuition_usd === 'number') return u.base_tuition_usd;
  const disp = String(tInfo.tuition_display || tInfo.display || '');
  const m = disp.match(/\$(\d[\d,]*)/);
  if (m) return Number(m[1].replace(/,/g, '')) || 12000;
  return 12000;
}

function hasFullGrantOffer(u) {
  const txt = `${u.scholarships_grants || ''} ${u.tuition_info?.tuition_note || ''}`.toLowerCase();
  return /100%|полн|full|need-blind|госгрант|стипенд|бесплатн|stipendium|csc|mext|daad|бюджет/.test(txt);
}

async function fetchAbroadOrbit() {
  const myId = ++state.abroadOrbitFetchId;
  const statusEl = $('#abroad-orbit-status');
  if (statusEl) statusEl.textContent = 'Обновляем орбиту…';

  const params = new URLSearchParams({
    limit: '30',
    show_all: '1',
  });
  if (state.abroadRegion !== 'all') params.set('region_group', state.abroadRegion);

  try {
    const r = await fetch('/api/abroad/search?' + params);
    const data = await r.json();
    if (myId !== state.abroadOrbitFetchId) return;
    state.abroadOrbitPool = Array.isArray(data.results) ? data.results : [];
    state.abroadOrbitTotal = Number(data.total) || state.abroadOrbitPool.length;
    renderAbroadOrbit();
  } catch {
    if (myId !== state.abroadOrbitFetchId) return;
    if (statusEl) statusEl.textContent = 'Нет связи с сервером';
  }
}

function renderAbroadOrbit() {
  const topCloud = $('#abroad-orb-top');
  const bottomCloud = $('#abroad-orb-bottom');
  if (!topCloud || !bottomCloud) return;
  topCloud.replaceChildren();
  bottomCloud.replaceChildren();

  const pool = state.abroadOrbitPool;
  const budget = state.abroadBudget;
  const statusEl = $('#abroad-orbit-status');

  if (!pool.length) {
    if (statusEl) statusEl.textContent = 'Нет вузов в регионе';
    return;
  }

  // Классифицируем каждый вуз относительно выбранного бюджета
  const scored = pool.map((u) => {
    const cost = estimateUniCostUsd(u);
    const grant = hasFullGrantOffer(u);
    let tier = 'silver';
    if (cost === 0 || (budget === 0 && grant) || (budget > 0 && cost <= budget)) {
      tier = 'budget'; // изумрудная: в бюджете или полный грант
    } else if ((budget === 0 && cost <= 12000) || (budget > 0 && cost <= Math.max(budget + 10000, budget * 1.35))) {
      tier = 'contract'; // сапфировая: близко по цене
    } else {
      tier = 'silver'; // серебристая: выше бюджета
    }
    return { u, cost, grant, tier };
  });

  // Собираем 8 разнообразных сфер: сначала в бюджете/гранты, затем близкие, затем выше бюджета
  const inBudget = scored.filter((x) => x.tier === 'budget');
  const nearBudget = scored.filter((x) => x.tier === 'contract');
  const overBudget = scored.filter((x) => x.tier === 'silver');

  const picked = [];
  const used = new Set();
  const pushFrom = (arr, limit) => {
    let n = 0;
    for (const item of arr) {
      if (n >= limit || picked.length >= 8) break;
      if (used.has(item.u.openalex_id)) continue;
      used.add(item.u.openalex_id);
      picked.push(item);
      n++;
    }
  };

  pushFrom(inBudget, 4);
  pushFrom(nearBudget, 2);
  pushFrom(overBudget, 2);
  if (picked.length < 8) pushFrom(scored, 8 - picked.length);

  if (statusEl) {
    statusEl.textContent = `${fmt.format(state.abroadOrbitTotal)} вузов · доступно ${inBudget.length}+`;
  }

  picked.forEach((entry, idx) => {
    const { u, cost, grant, tier } = entry;
    const slot = DESKTOP_ORBIT_SLOTS[idx % DESKTOP_ORBIT_SLOTS.length];
    const wrap = el('div', { class: 'uni-orb-wrap' });
    wrap.style.setProperty('--ox', slot.x + 'px');
    wrap.style.setProperty('--oy', slot.y + 'px');
    wrap.style.setProperty('--float-dur', slot.dur);
    wrap.style.setProperty('--float-delay', slot.delay);

    const orbCls = tier === 'budget' ? 'orb-budget' : (tier === 'contract' ? 'orb-contract' : 'orb-silver');
    const shortName = getShortAbroadUni(u.name);
    const priceShort = cost === 0
      ? 'Грант $0'
      : (u.tuition_info?.tuition_display
        ? u.tuition_info.tuition_display.replace(/\/год/i, '').trim()
        : `$${fmt.format(cost)}`);
    const badgeTxt = (budget === 0 && grant) ? 'Грант 100%' : priceShort;

    const btn = el('button', {
      type: 'button',
      class: `uni-orb ${orbCls}`,
      'aria-label': `${u.name}, ${u.country}, ${priceShort}. Открыть детали`,
    });

    if (inAbroadSaved(u.openalex_id)) {
      btn.append(el('span', { class: 'orb-saved-dot', title: 'В шпаргалке' }));
    }
    btn.append(
      el('span', { class: 'orb-uni' }, shortName),
      el('span', { class: 'orb-badge' }, badgeTxt),
      el('span', { class: 'orb-spec' }, u.country || ''),
    );

    btn.addEventListener('click', () => openAbroadDetail(u));
    wrap.append(btn);
    if (idx < 4) topCloud.append(wrap);
    else bottomCloud.append(wrap);
  });
}

// ---------- Оверлей поиска: За рубежом (все 1815+ вузов) ----------
function updateAbroadDirectionUI() {
  const dir = state.abroadDirection;
  for (const b of document.querySelectorAll('#ab-direction-squares .cluster-pill')) {
    const active = Number(b.dataset.direction) === dir;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-checked', String(active));
  }
}

for (const btn of document.querySelectorAll('#ab-direction-squares .cluster-pill')) {
  btn.addEventListener('click', () => {
    state.abroadDirection = Number(btn.dataset.direction);
    updateAbroadDirectionUI();
    scheduleWorld(0);
  });
}

let worldTimer = null;
function scheduleWorld(delay = 0) {
  clearTimeout(worldTimer);
  if (delay === 0) fetchWorld(1);
  else worldTimer = setTimeout(() => fetchWorld(1), delay);
}

$('#ab-cert-type').addEventListener('change', () => {
  const v = $('#ab-cert-type').value;
  const inp = $('#ab-cert-score');
  inp.hidden = v === 'NONE';
  if (v === 'IELTS') {
    inp.max = '9'; inp.step = '0.5'; inp.placeholder = 'Балл IELTS (6.5)';
  } else if (v === 'TOEFL') {
    inp.max = '120'; inp.step = '1'; inp.placeholder = 'TOEFL iBT (90)';
  }
  scheduleWorld(0);
});
$('#ab-cert-score').addEventListener('input', () => scheduleWorld(200));
$('#ab-gpa').addEventListener('input', () => scheduleWorld(200));
$('#ab-budget').addEventListener('input', () => scheduleWorld(200));
$('#ab-country').addEventListener('change', () => scheduleWorld(0));
$('#ab-search').addEventListener('input', () => scheduleWorld(220));
$('#ab-show-all').addEventListener('change', () => scheduleWorld(0));
$('#ab-prev').addEventListener('click', () => { if (state.worldPage > 1) fetchWorld(state.worldPage - 1); });
$('#ab-next').addEventListener('click', () => { if (state.worldPage < state.worldTotalPages) fetchWorld(state.worldPage + 1); });

async function fetchWorld(page) {
  const myId = ++state.worldFetchId;
  const params = new URLSearchParams({ page: String(page), limit: '12' });
  const certType = $('#ab-cert-type').value;
  const certScore = $('#ab-cert-score').value.trim().replace(',', '.');
  const gpa = $('#ab-gpa').value.trim().replace(',', '.');
  const budget = $('#ab-budget').value.trim();
  const country = $('#ab-country').value;
  const q = $('#ab-search').value.trim();

  if (certType === 'IELTS' && certScore) params.set('ielts', certScore);
  if (certType === 'TOEFL' && certScore) params.set('toefl', certScore);
  if (gpa) params.set('gpa', gpa);
  if (budget !== '') params.set('budget', budget);
  if (country) params.set('country', country);
  if (q) params.set('query', q);
  if (state.abroadDirection) params.set('direction', String(state.abroadDirection));
  if ($('#ab-show-all').checked) params.set('show_all', '1');

  $('#ab-count').textContent = 'Загрузка…';
  try {
    const r = await fetch('/api/abroad/search?' + params);
    const data = await r.json();
    if (myId !== state.worldFetchId) return;
    state.worldPage = data.page;
    state.worldTotalPages = data.totalPages;

    const list = $('#abroad-list');
    list.replaceChildren();
    $('#ab-count').textContent = `Вузов: ${fmt.format(data.total)}`;
    $('#ab-pager').hidden = data.total <= 12;
    $('#ab-page-num').textContent = `${data.page}/${data.totalPages}`;
    $('#ab-prev').disabled = data.page <= 1;
    $('#ab-next').disabled = data.page >= data.totalPages;

    if (data.total === 0) {
      list.append(el('li', { class: 'glass-row-item' }, 'По этим параметрам вузов не найдено. Попробуй включить «Показать все вузы».'));
      return;
    }

    const hasAbInput = certScore !== '' || gpa !== '' || budget !== '';

    for (const u of data.results) {
      const li = el('li', {
        class: 'glass-row-item',
        tabindex: '0',
        role: 'button',
        'aria-label': `${u.name}, ${u.country}`,
      });

      const adm = u.admission_chance || { status: 'unknown', badge: 'Баллы уточняются' };
      const tInfo = u.tuition_info || {
        exact_usd: null,
        tuition_display: u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : '~$3,000–$9,500/год',
      };

      const reqScore = u.min_ielts
        ? `IELTS ${u.min_ielts}+`
        : (u.min_toefl_ibt ? `TOEFL ${u.min_toefl_ibt}+` : null);
      const badgeText = hasAbInput && adm.status !== 'unknown'
        ? (reqScore ? `${adm.badge} · ${reqScore}` : adm.badge)
        : (reqScore ? `Порог: ${reqScore}` : 'Гранты / Контракт');

      const main = el('div', { class: 'row-main' });
      const meta = el('div', { class: 'row-meta' });
      meta.append(
        el('span', { class: 'st-badge ' + abroadBadgeClass(adm.status) }, badgeText),
        el('span', { class: 'row-price' + (tInfo.exact_usd === 0 ? ' is-free' : '') }, tInfo.tuition_display || tInfo.display),
      );
      main.append(
        el('span', { class: 'row-kicker' }, [u.country, u.city].filter(Boolean).join(' · ')),
        el('h3', { class: 'row-title' }, u.name),
        meta,
      );

      const saved = inAbroadSaved(u.openalex_id);
      const saveBtn = el('button', {
        type: 'button',
        class: 'btn-save-abroad' + (saved ? ' is-in' : ''),
        'data-abroad-id': u.openalex_id,
      }, saved ? '✓ В шпаргалке' : '+ В шпаргалку');

      saveBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        toggleAbroadSaved(u);
      });

      li.append(main, saveBtn);
      li.addEventListener('click', () => {
        if (abroadSearchDialog.open) abroadSearchDialog.close();
        openAbroadDetail(u);
      });
      li.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          if (ev.target === saveBtn) return;
          ev.preventDefault();
          if (abroadSearchDialog.open) abroadSearchDialog.close();
          openAbroadDetail(u);
        }
      });

      list.append(li);
    }
  } catch {
    if (myId !== state.worldFetchId) return;
    $('#ab-count').textContent = 'Нет связи с сервером';
  }
}

// ---------- Экран 3: Шпаргалка ----------
function selectSheetTab(tab) {
  state.sheetTab = tab;
  $('#sheet-tab-mmt').setAttribute('aria-selected', String(tab === 'mmt'));
  $('#sheet-tab-abroad').setAttribute('aria-selected', String(tab === 'abroad'));
  $('#sheet-panel-mmt').hidden = tab !== 'mmt';
  $('#sheet-panel-abroad').hidden = tab !== 'abroad';
  $('#download-png-btn').hidden = tab !== 'mmt';
  $('#copy-sheet-btn').hidden = tab !== 'mmt';
  $('#sheet-agency-btn').hidden = tab !== 'abroad';
}

$('#sheet-tab-mmt').addEventListener('click', () => selectSheetTab('mmt'));
$('#sheet-tab-abroad').addEventListener('click', () => selectSheetTab('abroad'));

function renderSheet() {
  updateCounters();
  $('#sheet-status').hidden = true;
  selectSheetTab(state.sheetTab);

  const olMmt = $('#sheet-rows');
  olMmt.replaceChildren();
  for (let i = 0; i < MAX_SLOTS; i++) {
    const num = String(i + 1).padStart(2, '0');
    const item = state.sheet[i];

    if (!item) {
      const li = el('li', { class: 'sheet-row is-empty' });
      li.append(el('span', { class: 'sheet-num' }, num));
      const addBtn = el('button', { type: 'button', class: 'sheet-add-btn' }, '+ Выбрать программу на Орбите');
      addBtn.addEventListener('click', () => showScreen('pick'));
      li.append(addBtn);
      olMmt.append(li);
      continue;
    }

    const li = el('li', { class: 'sheet-row' });
    li.append(el('span', { class: 'sheet-num' }, num));

    const body = el('div', { class: 'sheet-body' });
    const price = item.price_display || (item.tuition_type === 'budget'
      ? 'Бюджет · 0 сомони/год'
      : (item.price_tjs ? `${fmt.format(item.price_tjs)} сомони/год` : ''));
    body.append(
      el('span', { class: 'sheet-prog' }, item.specialty),
      el('span', { class: 'sheet-sub' }, `${item.university} · Код ${item.code} (ID ${item.combo_id})` + (price ? ` · ${price}` : '')),
    );
    body.addEventListener('click', () => openMmtDetail(item));

    const del = el('button', { type: 'button', class: 'sheet-del-btn', 'aria-label': 'Убрать место ' + num }, '✕');
    del.addEventListener('click', () => {
      const [removed] = state.sheet.splice(i, 1);
      if (removed) syncRemoveSaved('mmt', String(removed.combo_id));
      saveSheet();
      renderPickButtons();
      renderOrbit();
      renderSheet();
    });

    li.append(body, del);
    olMmt.append(li);
  }

  const olAb = $('#sheet-abroad-rows');
  olAb.replaceChildren();
  if (!state.abroadSaved.length) {
    const empty = el('li', { class: 'sheet-row is-empty' });
    const btn = el('button', { type: 'button', class: 'sheet-add-btn' }, '+ Добавить вузы во вкладке «За рубежом»');
    btn.addEventListener('click', () => showScreen('abroad'));
    empty.append(btn);
    olAb.append(empty);
  } else {
    state.abroadSaved.forEach((u, i) => {
      const num = String(i + 1).padStart(2, '0');
      const li = el('li', { class: 'sheet-row' });
      li.append(el('span', { class: 'sheet-num' }, num));

      const body = el('div', { class: 'sheet-body' });
      const loc = [u.country, u.city].filter(Boolean).join(', ');
      const tDisp = u.tuition_info?.tuition_display || u.tuition_info?.display || (u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : 'Ориентир по стране');
      body.append(
        el('span', { class: 'sheet-prog' }, u.name),
        el('span', { class: 'sheet-sub' }, `${loc} · ${tDisp}`),
      );
      body.addEventListener('click', () => openAbroadDetail(u));

      const del = el('button', { type: 'button', class: 'sheet-del-btn', 'aria-label': 'Удалить ' + u.name }, '✕');
      del.addEventListener('click', () => {
        const [rem] = state.abroadSaved.splice(i, 1);
        if (rem) syncRemoveSaved('abroad', rem.openalex_id);
        saveAbroadSaved();
        renderAbroadSaveButtons();
        renderOrbit();
        renderSheet();
      });

      li.append(body, del);
      olAb.append(li);
    });
  }
}

$('#sheet-clear-btn').addEventListener('click', () => {
  if (state.sheetTab === 'mmt') {
    state.sheet = [];
    saveSheet();
    renderPickButtons();
  } else {
    state.abroadSaved = [];
    saveAbroadSaved();
    renderAbroadSaveButtons();
  }
  renderOrbit();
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
      item_type: 'mmt',
      item_id: String(it.combo_id),
      title: it.specialty,
      institution: it.university,
      price_info: it.price_display || (it.tuition_type === 'budget'
        ? 'Бюджет · 0 сомони/год'
        : (it.price_tjs ? `${fmt.format(it.price_tjs)} сомони/год` : '')),
    })),
    ...state.abroadSaved.map((u) => ({
      item_type: 'abroad',
      item_id: u.openalex_id,
      title: u.name,
      institution: [u.country, u.city].filter(Boolean).join(', '),
      price_info: [u.tuition_info?.tuition_display || u.tuition_info?.display || (u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : ''), u.min_ielts ? `IELTS ${u.min_ielts}` : ''].filter(Boolean).join(' · '),
    })),
  ];
}

async function syncAllToTelegramBot(btn, statusEl) {
  const items = collectAllSavedItems();
  if (!items.length) {
    statusEl.className = 'status-msg is-err';
    statusEl.textContent = 'Шпаргалка пуста. Добавь хотя бы одну программу или вуз.';
    statusEl.hidden = false;
    return;
  }

  saveSheet();
  saveAbroadSaved();
  const origText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Сохраняем в бот…';

  try {
    if (state.tgUser?.id) {
      const r = await fetch('/api/saved/sync-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_id: state.tgUser.id,
          username: state.tgUser.username || '',
          items,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      statusEl.className = 'status-msg';
      statusEl.textContent = data.telegramSent
        ? 'Сохранено! Сводка и карточки вузов отправлены тебе в чат бота.'
        : 'Сохранено в боте · доступно по команде /saved';
      statusEl.hidden = false;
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
      el('p', {}, `Шпаргалка готова (${data.count} поз.). Нажми «Start» в боте, чтобы получить сводку и подробные карточки каждого вуза:`),
      el('a', {
        class: 'btn-glass-primary',
        href: data.deep_link,
        target: '_blank',
        rel: 'noopener noreferrer',
      }, 'Открыть в Telegram-боте'),
    );
    statusEl.hidden = false;

    const popup = window.open(data.deep_link, '_blank', 'noopener,noreferrer');
    if (!popup) window.location.href = data.deep_link;
  } catch (err) {
    statusEl.className = 'status-msg is-err';
    statusEl.textContent = err.message || 'Ошибка сохранения. Попробуйте ещё раз.';
    statusEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
}

$('#sync-tg-btn').addEventListener('click', () => syncAllToTelegramBot($('#sync-tg-btn'), $('#sheet-status')));

$('#copy-sheet-btn').addEventListener('click', async () => {
  if (!state.sheet.length) return showSheetMsg('Шпаргалка ММТ пуста', true);
  const lines = state.sheet.map((it, i) =>
    `${String(i + 1).padStart(2, '0')}. Код ${it.code} (ID ${it.combo_id}) | ${it.university} · ${it.specialty}`,
  );
  try {
    await navigator.clipboard.writeText('Studex — Шпаргалка ММТ:\n' + lines.join('\n'));
    showSheetMsg('Список кодов скопирован в буфер обмена');
  } catch {
    showSheetMsg('Не удалось скопировать в буфер', true);
  }
});

$('#sheet-agency-btn').addEventListener('click', () => {
  if (!state.abroadSaved.length) return showSheetMsg('Добавь хотя бы один зарубежный вуз', true);
  const names = state.abroadSaved.map((u) => `${u.name} (${u.country})`).join('; ');
  openAgencyDialog(names.slice(0, 200));
});

$('#download-png-btn').addEventListener('click', () => {
  const W = 780, H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.fillText('Studex · Шпаргалка ММТ (12 мест)', 36, 62);

  let y = 118;
  for (let i = 0; i < MAX_SLOTS; i++) {
    const num = String(i + 1).padStart(2, '0');
    const item = state.sheet[i];
    ctx.fillStyle = item ? '#FFFFFF' : '#E2E8F0';
    ctx.fillRect(32, y, W - 64, 82);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(32, y, W - 64, 82);

    ctx.fillStyle = item ? '#047857' : '#64748B';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(num, 50, y + 44);

    if (item) {
      const st = statusInfo(item.chance);
      const label = (item.university + ' · ' + item.specialty).slice(0, 52);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(label, 96, y + 32);
      ctx.fillStyle = '#334155';
      ctx.font = '15px sans-serif';
      ctx.fillText(`Код ${item.code} · ID ${item.combo_id} · Кластер ${item.cluster}`, 96, y + 60);
      ctx.fillStyle = st.color;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(st.text, W - 48, y + 60);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '16px sans-serif';
      ctx.fillText('+ свободное место', 96, y + 44);
    }
    y += 94;
  }

  ctx.fillStyle = '#334155';
  ctx.font = '15px sans-serif';
  ctx.fillText('Studex · Орбита шансов · ntc.tj', 32, H - 24);

  const link = document.createElement('a');
  link.download = 'studex-mmt.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showSheetMsg('Картинка studex-mmt.png сохранена');
});

// ---------- Детальная стеклянная шторка «О вузе и программе» ----------
function makeDetailRow(label, value) {
  const p = el('p', { class: 'ud-row' });
  p.append(el('strong', {}, label + ': '), document.createTextNode(value));
  return p;
}

function openMmtDetail(r) {
  const cl = CLUSTERS[r.cluster] || CLUSTERS[1];
  const isBudget = r.tuition_type === 'budget';
  const priceDisplay = r.price_display || (isBudget
    ? 'Бюджет · 0 сомони/год'
    : (r.price_tjs ? `${fmt.format(r.price_tjs)} сомони/год` : `${r.uni_contract_range || '2 800–5 500 сомони/год'} (ориентир за год)`));

  $('#ud-kicker').textContent = `${r.level || 'ВУЗ'} · КЛАСТЕР 0${r.cluster} · КОД ${r.code} (ID ${r.combo_id})`;
  $('#ud-title').textContent = r.specialty;
  $('#ud-subtitle').textContent = r.university;

  const body = $('#ud-body');
  body.replaceChildren();

  const sPrice = el('div', { class: 'ud-section' });
  const scoreTxt = r.min_score_prev !== null ? `${fmt.format(r.min_score_prev)} баллов` : 'ожидается публикация НТЦ';
  sPrice.append(
    el('div', { class: 'ud-sec-title' }, 'Стоимость обучения и проходной балл'),
    makeDetailRow(isBudget ? 'Основа обучения' : 'Стоимость контракта', priceDisplay),
  );
  if (r.uni_contract_range) {
    sPrice.append(makeDetailRow('Вилка по вузу', `${r.uni_contract_range} (за год)`));
  }
  sPrice.append(makeDetailRow('Проходной балл', scoreTxt + (r.vacant_seats !== null ? ` · План: ${r.vacant_seats} мест` : '')));
  body.append(sPrice);

  const sForm = el('div', { class: 'ud-section' });
  sForm.append(
    el('div', { class: 'ud-sec-title' }, 'Общежитие и формат обучения'),
    makeDetailRow('Форма и договор', `${formatStudyForm(r.study_form)} · ${isBudget ? 'Бюджет (бесплатно)' : 'Договор (контракт)'}`),
    makeDetailRow('Язык обучения', formatLang(r.language)),
    makeDetailRow('Общежитие', r.dormitory || ((r.level || 'ВУЗ') === 'ВУЗ' ? 'Есть студенческое общежитие (для иногородних)' : 'Уточняется в приёмной комиссии')),
  );
  body.append(sForm);

  const sExams = el('div', { class: 'ud-section' });
  sExams.append(
    el('div', { class: 'ud-sec-title' }, `Предметы ММТ · Кластер ${r.cluster}`),
    makeDetailRow('11 класс (Компонент А)', cl.compA),
    makeDetailRow('9 класс (Компонент Б)', cl.compB),
  );
  body.append(sExams);

  const sLoc = el('div', { class: 'ud-section' });
  const cityTxt = r.city || r.inst_region || 'Таджикистан';
  const addrTxt = r.inst_address || `${cityTxt}, ${r.university}`;
  sLoc.append(
    el('div', { class: 'ud-sec-title' }, 'Город, адрес и контакты'),
    makeDetailRow('Город', cityTxt),
    makeDetailRow('Адрес корпуса', addrTxt),
  );
  if (r.inst_phone) sLoc.append(makeDetailRow('Приёмная комиссия', r.inst_phone));

  const links = el('div', { class: 'ud-links-row' });
  if (r.official_url) {
    links.append(el('a', {
      class: 'ud-link-btn is-official',
      href: r.official_url,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Официальный сайт ↗'));
  }
  const mapQuery = encodeURIComponent(r.inst_address || `${cityTxt} ${r.university}`);
  links.append(
    el('a', {
      class: 'ud-link-btn',
      href: 'https://2gis.tj/search/' + mapQuery,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, '2GIS ↗'),
    el('a', {
      class: 'ud-link-btn',
      href: 'https://www.google.com/maps/search/?api=1&query=' + mapQuery,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Google Maps ↗'),
  );
  sLoc.append(links);
  body.append(sLoc);

  const foot = $('#ud-foot');
  foot.replaceChildren();
  const slotBtn = el('button', { type: 'button', class: 'btn-glass-primary' },
    inSheet(r.combo_id) ? '✓ В шпаргалке (убрать)' : '+ В шпаргалку');
  slotBtn.addEventListener('click', () => {
    toggleSlot(r, slotBtn);
    slotBtn.textContent = inSheet(r.combo_id) ? '✓ В шпаргалке (убрать)' : '+ В шпаргалку';
  });
  foot.append(slotBtn);

  uniDetailDialog.showModal();
}

function openAbroadDetail(u) {
  const dir = state.abroadDirection || state.cluster || 1;
  const dirName = ABROAD_DIRECTIONS[dir] || ABROAD_DIRECTIONS[1];
  const tInfo = u.tuition_info || {
    tuition_display: u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : '~$3,000–$9,500/год',
    tuition_note: u.base_tuition_usd ? '' : 'Средняя цена по стране (без учёта грантов)',
    living_display: '~$5,000–$9,000/год',
  };
  const grant = u.grant_chance || { label: 'Гранты и скидки проверяются по анкете' };

  $('#ud-kicker').textContent = `${(u.institution_type || 'University').toUpperCase()} · ${(u.country || '').toUpperCase()}`;
  $('#ud-title').textContent = u.name;
  $('#ud-subtitle').textContent = [u.country, u.city].filter(Boolean).join(', ');

  const body = $('#ud-body');
  body.replaceChildren();

  const sPrice = el('div', { class: 'ud-section' });
  const tuitionText = (tInfo.tuition_display || tInfo.display) +
    (tInfo.is_estimate && tInfo.tuition_note ? ` — ${tInfo.tuition_note}` : '');
  sPrice.append(
    el('div', { class: 'ud-sec-title' }, 'Стоимость обучения и гранты (2026–2027)'),
    makeDetailRow('Обучение (Tuition)', tuitionText),
    makeDetailRow('Проживание (ориентир)', tInfo.living_display || '~$5,000–$9,000/год'),
    makeDetailRow('Гранты и стипендии', u.scholarships_grants || tInfo.tuition_note || grant.label),
  );
  body.append(sPrice);

  const sForm = el('div', { class: 'ud-section' });
  sForm.append(
    el('div', { class: 'ud-sec-title' }, 'Общежитие и обучение'),
    makeDetailRow('Форма обучения', 'Очная (Full-time) · Контракт / Грант'),
    makeDetailRow('Язык программ', u.instruction_language || 'English / Национальный язык'),
    makeDetailRow('Общежитие', 'Студенческая резиденция (кампус) для иностранных студентов'),
  );
  body.append(sForm);

  const sReqs = el('div', { class: 'ud-section' });
  const langReq = u.min_ielts
    ? `IELTS от ${u.min_ielts}` + (u.min_toefl_ibt ? ` / TOEFL iBT от ${u.min_toefl_ibt}` : '')
    : (u.min_toefl_ibt ? `TOEFL iBT от ${u.min_toefl_ibt}` : 'IELTS 5.5–6.5 / Foundation');
  sReqs.append(
    el('div', { class: 'ud-sec-title' }, 'Требования и направление'),
    makeDetailRow('Направление', `0${dir} · ${dirName}`),
    makeDetailRow('Языковой порог', langReq),
    makeDetailRow('Документы', 'Аттестат 11 кл. (GPA), мотивационное письмо, загранпаспорт'),
  );
  body.append(sReqs);

  const sLoc = el('div', { class: 'ud-section' });
  const locText = [u.city, u.country].filter(Boolean).join(', ');
  sLoc.append(
    el('div', { class: 'ud-sec-title' }, 'Кампус и официальный сайт'),
    makeDetailRow('Локация', locText),
  );
  const links = el('div', { class: 'ud-links-row' });
  if (u.official_url) {
    links.append(el('a', {
      class: 'ud-link-btn is-official',
      href: u.official_url,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Официальный сайт ↗'));
  }
  links.append(el('a', {
    class: 'ud-link-btn',
    href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${u.name} ${locText}`),
    target: '_blank',
    rel: 'noopener noreferrer',
  }, 'Google Maps ↗'));
  sLoc.append(links);
  body.append(sLoc);

  const foot = $('#ud-foot');
  foot.replaceChildren();
  const saveBtn = el('button', { type: 'button', class: 'btn-glass-secondary' },
    inAbroadSaved(u.openalex_id) ? '✓ В шпаргалке' : '+ В шпаргалку');
  saveBtn.addEventListener('click', () => {
    toggleAbroadSaved(u);
    saveBtn.textContent = inAbroadSaved(u.openalex_id) ? '✓ В шпаргалке' : '+ В шпаргалку';
  });

  const leadBtn = el('button', { type: 'button', class: 'btn-glass-primary' }, 'Подобрать грант');
  leadBtn.addEventListener('click', () => {
    uniDetailDialog.close();
    openAgencyDialog(`${u.name} (${u.country})`);
  });
  foot.append(saveBtn, leadBtn);

  uniDetailDialog.showModal();
}

// ---------- Модальное окно заявки агентству ----------
function openAgencyDialog(uniLabel) {
  $('#ag-target-uni').value = uniLabel;
  $('#agency-target').textContent = uniLabel;
  $('#agency-msg').hidden = true;
  $('#agency-matches').hidden = true;
  $('#agency-matches').replaceChildren();
  for (const e of agencyDialog.querySelectorAll('.field-err')) { e.textContent = ''; e.hidden = true; }
  agencyDialog.showModal();
}

for (const btn of document.querySelectorAll('#agency-form [data-messenger]')) {
  btn.addEventListener('click', () => {
    state.messenger = btn.dataset.messenger;
    for (const b of document.querySelectorAll('#agency-form [data-messenger]')) {
      b.setAttribute('aria-checked', String(b === btn));
    }
  });
}

$('#agency-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#agency-msg');
  msg.hidden = true;
  for (const er of agencyDialog.querySelectorAll('.field-err')) { er.textContent = ''; er.hidden = true; }

  const payload = {
    certificate: $('#ab-cert-type').value,
    certificate_score: $('#ab-cert-score').value.trim().replace(',', '.'),
    gpa: $('#ab-gpa').value.trim().replace(',', '.') || '4.0',
    region: $('#ag-region').value,
    budget_usd: $('#ab-budget').value.trim() || '0',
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
      if (data.fields) {
        for (const [k, v] of Object.entries(data.fields)) {
          const box = document.getElementById('err-' + k);
          if (box) { box.textContent = v; box.hidden = false; }
        }
      }
      throw new Error(data.error);
    }
    msg.textContent = `Заявка принята! Консультант свяжется с тобой в ${state.messenger}.`;
    msg.classList.remove('is-err');
    msg.hidden = false;
  } catch (err) {
    msg.textContent = err.message || 'Ошибка отправки заявки';
    msg.classList.add('is-err');
    msg.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Отправить заявку';
  }
});

// ---------- Экран 4: Справочник 5 кластеров ----------
function renderClustersDetail() {
  const wrap = $('#clusters-detail-list');
  wrap.replaceChildren();
  for (const [idStr, c] of Object.entries(CLUSTERS)) {
    const id = Number(idStr);
    const card = el('article', { class: 'glass-panel' });
    const cnt = state.clusterCounts[id];
    card.append(
      el('div', { class: 'ud-kicker' }, `КЛАСТЕР ${c.code}` + (cnt ? ` · ${cnt} ПРОГРАММ` : '')),
      el('h2', { class: 'ud-title' }, c.name),
      el('p', { class: 'ud-subtitle' }, c.desc),
    );
    const bA = el('div', { class: 'comp-block' });
    bA.append(el('strong', {}, 'Компонент А (11 класс)'), el('span', {}, c.compA));
    const bB = el('div', { class: 'comp-block' });
    bB.append(el('strong', {}, 'Компонент Б (9 класс)'), el('span', {}, c.compB));
    const choose = el('button', { type: 'button', class: 'btn-glass-secondary', style: 'margin-top: 8px;' }, `Выбрать кластер ${id}`);
    choose.addEventListener('click', () => {
      state.cluster = id;
      updateClusterUI();
      fetchPrograms();
      fetchOrbitAbroad();
      showScreen('pick');
    });
    card.append(bA, bB, choose);
    wrap.append(card);
  }
}

// ---------- Инициализация Telegram Mini App ----------
function initTelegramWebApp() {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#E2E8F0');
    if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#E2E8F0');
    if (tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) {
      state.tgUser = {
        id: tg.initDataUnsafe.user.id,
        username: tg.initDataUnsafe.user.username || '',
      };
    }
  } catch { /* вне Telegram */ }
}

// ---------- Инициализация ----------
async function init() {
  initTelegramWebApp();
  updateLensVisual(state.score);
  updateAbroadLensVisual(state.abroadBudget);
  updateClusterUI();
  renderClustersDetail();
  updateCounters();

  try {
    const statsUrl = state.tgUser?.id ? `/api/stats?telegram_id=${state.tgUser.id}` : '/api/stats';
    const r = await fetch(statsUrl);
    const s = await r.json();
    state.botUsername = s.botUsername || '';
    for (const c of (s.clusters || [])) state.clusterCounts[c.id] = c.n;
    renderClustersDetail();

    for (const city of (s.cities || [])) $('#pick-city').append(el('option', { value: city }, city));
    for (const reg of (s.regions || [])) $('#ag-region').append(el('option', { value: reg }, reg));
    for (const wc of (s.worldCountries || [])) {
      $('#ab-country').append(el('option', { value: wc.country }, `${wc.country} (${fmt.format(wc.n)})`));
    }
    if (s.ads?.courses) {
      $('#sheet-ad-text').textContent = 'Информация · ' + s.ads.courses;
      $('#sheet-ad-box').hidden = false;
    }
  } catch { /* offline */ }

  fetchPrograms();
  fetchOrbitAbroad();
}

init();
