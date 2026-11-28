'use strict';

const MAX_SLOTS = 12;
const PAGE_SIZE = 24;
const STORAGE_KEY = 'mmt_12mest_sheet_v1';
const ABROAD_STORAGE_KEY = 'mmt_12mest_abroad_v1';

// Официальные 5 кластеров ММТ НТЦ (предметы для Компонента А и Б).
const CLUSTERS = {
  1: {
    code: '01',
    name: 'Естественный и технический',
    desc: 'IT, программирование, инженерия, энергетика, строительство, математика и физика.',
    compA: 'Математика (проф.), физика, химия + таджикский язык (баз.) — после 11 кл.',
    compB: 'Математика, физика, основы информатики — после 9 кл.',
  },
  2: {
    code: '02',
    name: 'Экономика и география',
    desc: 'Финансы, банковское дело, бухгалтерия, менеджмент, туризм, налоги и таможня.',
    compA: 'Математика (проф.), география, иностранный язык + таджикский язык (баз.) — после 11 кл.',
    compB: 'Математика, география, обществоведение — после 9 кл.',
  },
  3: {
    code: '03',
    name: 'Филология, педагогика и искусство',
    desc: 'Языки, преподавание, журналистика, дизайн, культура, музыка и хореография.',
    compA: 'Таджикский язык и литература (проф.), история / иностранный язык — после 11 кл.',
    compB: 'Таджикский язык, литература, история — после 9 кл.',
  },
  4: {
    code: '04',
    name: 'Обществоведение и право',
    desc: 'Юриспруденция, международные отношения, госуправление, история и психология.',
    compA: 'История (проф.), основы государства и права, иностранный язык — после 11 кл.',
    compB: 'История, основы государства и права, таджикский язык — после 9 кл.',
  },
  5: {
    code: '05',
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

// Словарь коротких меток вузов и колледжей Таджикистана (+ алиасы для быстрого поиска).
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
  { match: 'Ломоносов', short: 'Филиал МГУ', aliases: 'мгу ломоносова москва' },
  { match: 'МИСиС', short: 'Филиал МИСиС', aliases: 'мисис' },
  { match: 'энергетикии Москва', short: 'Филиал МЭИ', aliases: 'мэи энергетический москва' },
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
  if (low.startsWith('коллеҷи политехник')) return { short: 'Политех колледж', aliases: 'политехнический колледж' };
  if (low.startsWith('коллеҷи информатика')) return { short: 'IT-колледж', aliases: 'информатики компьютерной' };
  if (low.startsWith('коллеҷи кишоварз') || low.startsWith('коллеҷи агро')) return { short: 'Агроколледж', aliases: 'сельхоз колледж' };
  if (low.startsWith('коллеҷи молия') || low.startsWith('коллеҷи иқтисод')) return { short: 'Экономколледж', aliases: 'финансовый экономический колледж' };
  if (low.startsWith('коллеҷи санъат') || low.startsWith('коллеҷи фарҳанг')) return { short: 'Колледж искусств', aliases: 'культуры художественный' };
  if (low.startsWith('коллеҷи ')) return { short: 'Колледж', aliases: 'колледж' };
  const words = uniName.split(/\s+/);
  return { short: words.slice(0, 2).join(' '), aliases: '' };
}

const state = {
  screen: 'pick',          // 'pick' | 'abroad' | 'sheet' | 'clusters'
  prevScreen: 'pick',
  cluster: 1,
  abroadDirection: 1,
  abroadDirSyncedCluster: 1,
  level: 'ВУЗ',
  chanceFilter: 'all',     // 'all' | 'pass' | 'risk'
  sheetTab: 'mmt',         // 'mmt' | 'abroad'
  messenger: 'Telegram',
  pickData: null,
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
  } catch {
    return [];
  }
}

function saveSheet() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sheet)); } catch { /* ignore */ }
}

function loadAbroadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(ABROAD_STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveAbroadSaved() {
  try { localStorage.setItem(ABROAD_STORAGE_KEY, JSON.stringify(state.abroadSaved)); } catch { /* ignore */ }
}

function inSheet(comboId) {
  return state.sheet.some((x) => x.combo_id === comboId);
}

function inAbroadSaved(openalexId) {
  return state.abroadSaved.some((x) => x.openalex_id === openalexId);
}

// ---------- Fallback light-dismiss для <dialog closedby="any"> ----------
function installLightDismissFallback(dialog) {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside = (
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width
    );
    if (!inside) dialog.close();
  });
}

const filtersDialog = $('#filters-dialog');
const uniDetailDialog = $('#uni-detail-dialog');
const agencyDialog = $('#agency-dialog');
installLightDismissFallback(filtersDialog);
installLightDismissFallback(uniDetailDialog);
installLightDismissFallback(agencyDialog);

// ---------- Ввод балла ММТ и живого поиска ----------
const scoreInput = $('#pick-score');
const clusterSelect = $('#pick-cluster-select');
const pickSearchInput = $('#pick-search');

scoreInput.addEventListener('input', () => {
  clearTimeout(window._st);
  window._st = setTimeout(fetchPrograms, 220);
});

if (pickSearchInput) {
  pickSearchInput.addEventListener('input', () => {
    state.pickShown = PAGE_SIZE;
    if (state.pickData) renderPickList();
  });
}

// ---------- Статусы шансов ----------
function statusInfo(chance) {
  if (chance === 'high')    return { text: 'Проходите',           cls: 'st-pass', seg: 'is-pass', color: '#166534' };
  if (chance === 'working') return { text: 'Рискованно',          cls: 'st-risk', seg: 'is-risk', color: '#854D0E' };
  if (chance === 'risk')    return { text: 'Не хватает баллов',   cls: 'st-low',  seg: 'is-low',  color: '#9F1239' };
  return { text: 'Проходной ожидается', cls: 'st-wait', seg: 'is-pending', color: '#334155' };
}

function abroadBadgeClass(status) {
  if (status === 'high') return 'st-pass';
  if (status === 'medium') return 'st-risk';
  if (status === 'low') return 'st-low';
  return 'st-wait';
}

// ---------- Обновление счётчиков парящей капсулы и полоски 12 мест ----------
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

// ---------- Навигация (3 вкладки капсулы + справочник кластеров) ----------
function showScreen(name) {
  if (state.screen !== 'clusters') state.prevScreen = state.screen;
  state.screen = name;

  for (const id of ['pick', 'abroad', 'sheet', 'clusters']) {
    $('#screen-' + id).hidden = id !== name;
  }

  for (const btn of document.querySelectorAll('.glass-dock .dock-tab')) {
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
    if (!state.worldLoaded || dirChanged) {
      state.worldLoaded = true;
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
$('#ci-more-btn').addEventListener('click', () => showScreen('clusters'));
$('#clusters-back-btn').addEventListener('click', () => showScreen(state.prevScreen || 'pick'));

const backToTopBtn = $('#back-to-top');
if (backToTopBtn) {
  backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
if (!CSS.supports('container-type', 'scroll-state')) {
  const sentinel = $('#scroll-sentinel');
  if (sentinel && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        document.documentElement.classList.toggle('scrolled', !entry.isIntersecting);
      }
    });
    obs.observe(sentinel);
  }
}

// ---------- Компактная панель фильтров Кластера + Ещё фильтры ----------
function updateClusterSummary() {
  const c = CLUSTERS[state.cluster];
  if (clusterSelect) clusterSelect.value = String(state.cluster);
  const subjEl = $('#ci-subjects');
  if (subjEl) subjEl.textContent = 'Предметы: ' + (state.level === 'Колледж' ? c.compB : c.compA);
}

function updateMoreFiltersBadge() {
  const parts = [state.level];
  const b = $('#pick-budget').value.trim();
  if (b === '0') parts.push('Только бюджет');
  else if (b !== '') parts.push(`до ${fmt.format(Number(b))} с.`);
  if (state.chanceFilter === 'pass') parts.push('Проходите');
  else if (state.chanceFilter === 'risk') parts.push('Без низких');
  else parts.push('Все');
  $('#more-filters-badge').textContent = parts.join(' · ');
}

if (clusterSelect) {
  clusterSelect.addEventListener('change', () => {
    state.cluster = Number(clusterSelect.value);
    updateClusterSummary();
    fetchPrograms();
  });
}

$('#open-filters-btn').addEventListener('click', () => filtersDialog.showModal());

for (const btn of document.querySelectorAll('#pick-level-toggle .toggle-btn')) {
  btn.addEventListener('click', () => {
    state.level = btn.dataset.level;
    for (const b of document.querySelectorAll('#pick-level-toggle .toggle-btn')) {
      b.setAttribute('aria-checked', String(b === btn));
    }
    updateClusterSummary();
    updateMoreFiltersBadge();
    fetchPrograms();
  });
}

$('#pick-city').addEventListener('change', () => fetchPrograms());
$('#pick-budget').addEventListener('input', () => {
  updateMoreFiltersBadge();
  clearTimeout(window._bt);
  window._bt = setTimeout(fetchPrograms, 240);
});
$('#pick-chance-filter').addEventListener('change', () => {
  state.chanceFilter = $('#pick-chance-filter').value;
  updateMoreFiltersBadge();
  state.pickShown = PAGE_SIZE;
  if (state.pickData) renderPickList();
});

$('#reset-filters-btn').addEventListener('click', () => {
  state.level = 'ВУЗ';
  state.chanceFilter = 'all';
  $('#pick-budget').value = '';
  $('#pick-chance-filter').value = 'all';
  for (const b of document.querySelectorAll('#pick-level-toggle .toggle-btn')) {
    b.setAttribute('aria-checked', String(b.dataset.level === 'ВУЗ'));
  }
  updateClusterSummary();
  updateMoreFiltersBadge();
  fetchPrograms();
});

// ---------- Загрузка и рендер карточек ММТ (ровно 4 элемента на карточке) ----------
async function fetchPrograms() {
  const myId = ++state.pickFetchId;
  const params = new URLSearchParams({
    cluster: String(state.cluster),
    level: state.level,
  });
  const city = $('#pick-city').value;
  const budgetRaw = $('#pick-budget').value.trim();
  const scoreRaw = scoreInput.value.trim().replace(',', '.');

  if (city) params.set('city', city);
  if (budgetRaw !== '') {
    const bNum = Number(budgetRaw);
    if (bNum === 0) params.set('budget_only', '1');
    else if (Number.isFinite(bNum) && bNum > 0) params.set('max_price', String(bNum));
  }
  if (scoreRaw) params.set('score', scoreRaw);

  $('#pick-count').textContent = 'Загрузка…';

  try {
    const r = await fetch('/api/specialties?' + params);
    const data = await r.json();
    if (myId !== state.pickFetchId) return;
    if (!r.ok) {
      $('#pick-count').textContent = data.error || 'Ошибка загрузки';
      $('#pick-list').replaceChildren();
      return;
    }
    state.pickData = data;
    state.pickShown = PAGE_SIZE;
    renderPickList();
  } catch {
    if (myId !== state.pickFetchId) return;
    $('#pick-count').textContent = 'Нет связи с сервером';
  }
}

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
  list.replaceChildren();

  const items = getFilteredPickResults();
  const total = items.length;
  $('#pick-count').textContent = `Найдено программ: ${fmt.format(total)}`;

  if (total === 0) {
    list.append(el('li', { class: 'uni-card' }, 'По выбранным фильтрам программ не найдено. Попробуй изменить поисковый запрос, город или балл.'));
    moreBtn.hidden = true;
    return;
  }

  const hasUserScore = scoreInput.value.trim() !== '';

  for (const r of items.slice(0, state.pickShown)) {
    const li = el('li', {
      class: 'uni-card',
      tabindex: '0',
      role: 'button',
      'aria-label': `${r.specialty}, ${r.university}. Нажмите, чтобы открыть карточку вуза`,
    });

    // 1) Короткая метка вуза и города вверху карточки (например: ДАТ · Душанбе, ТНУ · Душанбе)
    const shortUni = getShortTjUni(r.university).short;
    const shortLabel = r.city ? `${shortUni} · ${r.city}` : shortUni;
    const uniEl = el('div', { class: 'prog-uni-short', title: r.university }, shortLabel);

    // 2) Название специальности (17px, 700, #0F172A, строго 2 строки)
    const specEl = el('h2', { class: 'prog-name' }, r.specialty);

    // 3) Один лаконичный бейдж статуса/балла без повторов
    const st = statusInfo(r.chance);
    const badgeText = r.min_score_prev !== null
      ? (hasUserScore ? `${st.text} · Проходной: ${fmt.format(r.min_score_prev)}` : `Проходной: ${fmt.format(r.min_score_prev)}`)
      : 'Баллы уточняются';
    const badgeEl = el('span', { class: 'st-badge ' + st.cls }, badgeText);

    // 4) Нижняя панель карточки (flex, space-between): слева крупная цена, справа синяя кнопка
    const isBudget = r.tuition_type === 'budget';
    const priceDisplay = r.price_display || (isBudget
      ? 'Бюджет · 0 сомони/год'
      : (r.price_tjs ? `${fmt.format(r.price_tjs)} сомони/год` : `${r.uni_contract_range || '2 800–5 500 сомони/год'}`));

    const bottom = el('div', { class: 'card-el-bottom' });
    const priceEl = el('span', { class: 'card-tuition-val' + (isBudget ? ' is-free' : '') }, priceDisplay);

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

    bottom.append(priceEl, slotBtn);
    li.append(uniEl, specEl, badgeEl, bottom);

    li.addEventListener('click', () => openMmtDetail(r));
    li.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        if (ev.target === slotBtn) return;
        ev.preventDefault();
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
  if (state.screen === 'sheet') renderSheet();
}

function toggleAbroadSaved(u) {
  const idx = state.abroadSaved.findIndex((x) => x.openalex_id === u.openalex_id);
  const tDisp = u.tuition_info?.display || (u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : '');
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
  if (state.screen === 'sheet') renderSheet();
}

function renderAbroadSaveButtons() {
  for (const btn of document.querySelectorAll('.btn-save-abroad[data-abroad-id]')) {
    const added = inAbroadSaved(btn.dataset.abroadId);
    btn.classList.toggle('is-in', added);
    btn.textContent = added ? '✓ В шпаргалке' : '+ В шпаргалку';
  }
}

// ---------- Экран 2: За рубежом (Bento + 4 элемента на карточке) ----------
function updateAbroadDirectionUI() {
  const dir = state.abroadDirection;
  for (const b of document.querySelectorAll('#ab-direction-squares .sq-btn')) {
    b.setAttribute('aria-checked', String(Number(b.dataset.direction) === dir));
  }
  const desc = $('#ab-direction-desc');
  if (desc) desc.textContent = `0${dir} · ${ABROAD_DIRECTIONS[dir] || ''}`;
}

for (const btn of document.querySelectorAll('#ab-direction-squares .sq-btn')) {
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
  $('#ab-score-wrap').hidden = v === 'NONE';
  const inp = $('#ab-cert-score');
  if (v === 'IELTS') {
    $('#ab-score-label').textContent = 'Балл IELTS';
    inp.max = '9'; inp.step = '0.5'; inp.placeholder = '6.5';
  } else if (v === 'TOEFL') {
    $('#ab-score-label').textContent = 'TOEFL iBT';
    inp.max = '120'; inp.step = '1'; inp.placeholder = '90';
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
    const hiddenNote = data.hiddenCount ? ` (скрыто по баллам/бюджету: ${fmt.format(data.hiddenCount)})` : '';
    $('#ab-count').textContent = `Вузов: ${fmt.format(data.total)}${hiddenNote}`;
    $('#ab-pager').hidden = data.total <= 12;
    $('#ab-page-num').textContent = `${data.page}/${data.totalPages}`;
    $('#ab-prev').disabled = data.page <= 1;
    $('#ab-next').disabled = data.page >= data.totalPages;

    if (data.total === 0) {
      list.append(el('li', { class: 'uni-card glass-surface' }, 'По этим параметрам вузов не найдено. Попробуй изменить фильтр или включить «Показать все вузы».'));
      return;
    }

    const hasAbInput = certScore !== '' || gpa !== '' || budget !== '';

    for (const u of data.results) {
      const li = el('li', {
        class: 'uni-card',
        tabindex: '0',
        role: 'button',
        'aria-label': `${u.name}, ${u.country}. Нажмите, чтобы открыть карточку вуза`,
      });

      const adm = u.admission_chance || { status: 'unknown', badge: 'Баллы уточняются' };
      const tInfo = u.tuition_info || {
        exact_usd: null,
        tuition_display: u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : '~$3,000–$9,500/год',
      };

      // 1) Короткая метка страны и города вверху карточки + 2) Название вуза (строго 2 строки)
      const locEl = el('div', { class: 'prog-uni-short' }, [u.country, u.city].filter(Boolean).join(' · '));
      const nameEl = el('h2', { class: 'prog-name' }, u.name);

      // 3) Один лаконичный бейдж статуса/порога без повторов
      const reqScore = u.min_ielts
        ? `IELTS ${u.min_ielts}+`
        : (u.min_toefl_ibt ? `TOEFL ${u.min_toefl_ibt}+` : null);
      const badgeText = hasAbInput && adm.status !== 'unknown'
        ? (reqScore ? `${adm.badge} · ${reqScore}` : adm.badge)
        : (reqScore ? `Проходной: ${reqScore}` : 'Баллы уточняются');
      const badgeEl = el('span', { class: 'st-badge ' + abroadBadgeClass(adm.status) }, badgeText);

      // 4) Нижняя панель карточки (flex, space-between): слева крупная цена, справа синяя кнопка
      const isFree = tInfo.exact_usd === 0;
      const bottom = el('div', { class: 'card-el-bottom' });
      const priceEl = el('span', { class: 'card-tuition-val' + (isFree ? ' is-free' : '') }, tInfo.tuition_display || tInfo.display);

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

      bottom.append(priceEl, saveBtn);
      li.append(locEl, nameEl, badgeEl, bottom);

      li.addEventListener('click', () => openAbroadDetail(u));
      li.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          if (ev.target === saveBtn) return;
          ev.preventDefault();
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

// ---------- Экран 3: Шпаргалка (оба отсека: ММТ 12 мест + Зарубеж) ----------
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

  // Отсек ММТ (01–12)
  const olMmt = $('#sheet-rows');
  olMmt.replaceChildren();
  for (let i = 0; i < MAX_SLOTS; i++) {
    const num = String(i + 1).padStart(2, '0');
    const item = state.sheet[i];

    if (!item) {
      const li = el('li', { class: 'sheet-row is-empty' });
      li.append(el('span', { class: 'sheet-num' }, num));
      const addBtn = el('button', { type: 'button', class: 'sheet-add-btn' }, '+ Выбрать программу в подборе');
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
      renderSheet();
    });

    li.append(body, del);
    olMmt.append(li);
  }

  // Отсек Зарубежные вузы (без лимита 12)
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
      const tDisp = u.tuition_info?.display || (u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : 'Ориентир по стране');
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
      price_info: [u.tuition_info?.display || (u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : ''), u.min_ielts ? `IELTS ${u.min_ielts}` : ''].filter(Boolean).join(' · '),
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
        class: 'btn-primary',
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

// Экспорт бланка 01–12 в PNG (светлый чистый стиль)
$('#download-png-btn').addEventListener('click', () => {
  const W = 780, H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(50, 62, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.moveTo(57, 55); ctx.lineTo(52, 65); ctx.lineTo(43, 69); ctx.lineTo(48, 59);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Studex · Шпаргалка ММТ (12 мест)', 78, 62);

  let y = 118;
  for (let i = 0; i < MAX_SLOTS; i++) {
    const num = String(i + 1).padStart(2, '0');
    const item = state.sheet[i];
    ctx.fillStyle = item ? '#FFFFFF' : '#F8FAFC';
    ctx.fillRect(32, y, W - 64, 82);
    ctx.strokeStyle = item ? '#CBD5E1' : '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(32, y, W - 64, 82);

    ctx.fillStyle = item ? '#2563EB' : '#64748B';
    ctx.font = 'bold 21px sans-serif';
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
  ctx.fillText('Studex · Навигатор поступления · ntc.tj', 32, H - 24);

  const link = document.createElement('a');
  link.download = 'studex-mmt.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showSheetMsg('Картинка studex-mmt.png сохранена');
});

// ---------- Шторка «О вузе и программе» (по клику на карточку, без ухода в Google) ----------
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

  // 1. Стоимость обучения и проходной балл
  const sPrice = el('div', { class: 'ud-section' });
  const scoreTxt = r.min_score_prev !== null ? `${fmt.format(r.min_score_prev)} баллов` : 'ожидается публикация НТЦ';
  sPrice.append(
    el('div', { class: 'ud-sec-title' }, 'Стоимость обучения и баллы'),
    makeDetailRow(isBudget ? 'Основа обучения' : 'Стоимость контракта', priceDisplay),
  );
  if (r.uni_contract_range) {
    sPrice.append(makeDetailRow('Средняя вилка по вузу', `${r.uni_contract_range} (ориентир за год)`));
  }
  sPrice.append(makeDetailRow('Проходной балл', scoreTxt + (r.vacant_seats !== null ? ` · План: ${r.vacant_seats} мест` : '')));
  body.append(sPrice);

  // 2. Общежитие и форма обучения
  const sForm = el('div', { class: 'ud-section' });
  sForm.append(
    el('div', { class: 'ud-sec-title' }, 'Общежитие и форма обучения'),
    makeDetailRow('Форма и договор', `${formatStudyForm(r.study_form)} · ${isBudget ? 'Бюджет (бесплатно)' : 'Договор (контракт)'}`),
    makeDetailRow('Язык обучения', formatLang(r.language)),
    makeDetailRow('Общежитие', r.dormitory || ((r.level || 'ВУЗ') === 'ВУЗ' ? 'Есть студенческое общежитие (для иногородних)' : 'Уточняется в приёмной комиссии')),
  );
  body.append(sForm);

  // 3. Экзаменационные предметы ММТ
  const sExams = el('div', { class: 'ud-section' });
  sExams.append(
    el('div', { class: 'ud-sec-title' }, `Экзаменационные предметы ММТ · Кластер ${r.cluster}`),
    makeDetailRow('Профильные и базовые (11 кл.)', cl.compA),
    makeDetailRow('После 9 класса (Компонент Б)', cl.compB),
  );
  body.append(sExams);

  // 4. Город, адрес корпуса, карта и официальный сайт
  const sLoc = el('div', { class: 'ud-section' });
  const cityTxt = r.city || r.inst_region || 'Таджикистан';
  const addrTxt = r.inst_address || `${cityTxt}, ${r.university}`;
  sLoc.append(
    el('div', { class: 'ud-sec-title' }, 'Город, адрес корпуса и контакты'),
    makeDetailRow('Город', cityTxt),
    makeDetailRow('Адрес корпуса', addrTxt),
  );
  if (r.inst_phone) {
    sLoc.append(makeDetailRow('Приёмная комиссия', r.inst_phone));
  }

  const links = el('div', { class: 'ud-links-row' });
  if (r.official_url) {
    links.append(el('a', {
      class: 'ud-link-btn is-official',
      href: r.official_url,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Официальный сайт вуза ↗'));
  }
  const mapQuery = encodeURIComponent(r.inst_address || `${cityTxt} ${r.university}`);
  links.append(
    el('a', {
      class: 'ud-link-btn',
      href: 'https://2gis.tj/search/' + mapQuery,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Открыть на карте (2GIS) ↗'),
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
  const slotBtn = el('button', { type: 'button', class: 'btn-primary' },
    inSheet(r.combo_id) ? '✓ В шпаргалке (убрать)' : '+ В шпаргалку');
  slotBtn.addEventListener('click', () => {
    toggleSlot(r, slotBtn);
    slotBtn.textContent = inSheet(r.combo_id) ? '✓ В шпаргалке (убрать)' : '+ В шпаргалку';
  });
  foot.append(slotBtn);

  uniDetailDialog.showModal();
}

function openAbroadDetail(u) {
  const dir = state.abroadDirection || 1;
  const dirName = ABROAD_DIRECTIONS[dir] || ABROAD_DIRECTIONS[1];
  const tInfo = u.tuition_info || {
    tuition_display: u.base_tuition_usd ? `$${u.base_tuition_usd}/год` : '~$3,000–$9,500/год',
    tuition_note: u.base_tuition_usd ? '' : 'Средняя цена по стране (без учета грантов)',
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
    el('div', { class: 'ud-sec-title' }, 'Финансовая картина (2026–2027)'),
    makeDetailRow('Обучение (Tuition)', tuitionText),
    makeDetailRow('Проживание и расходы (ориентир)', tInfo.living_display || '~$5,000–$9,000/год'),
    makeDetailRow('Гранты и стипендии', u.scholarships_grants || tInfo.tuition_note || grant.label),
  );
  body.append(sPrice);

  const sForm = el('div', { class: 'ud-section' });
  sForm.append(
    el('div', { class: 'ud-sec-title' }, 'Общежитие и форма обучения'),
    makeDetailRow('Форма обучения', 'Очная (Full-time) · Контракт / Грант'),
    makeDetailRow('Язык программ', u.instruction_language || 'English / Национальный язык страны'),
    makeDetailRow('Общежитие', 'Доступна студенческая резиденция (кампус) для иностранных студентов'),
  );
  body.append(sForm);

  const sReqs = el('div', { class: 'ud-section' });
  const langReq = u.min_ielts
    ? `IELTS от ${u.min_ielts}` + (u.min_toefl_ibt ? ` / TOEFL iBT от ${u.min_toefl_ibt}` : '')
    : (u.min_toefl_ibt ? `TOEFL iBT от ${u.min_toefl_ibt}` : 'IELTS 5.5–6.5 / внутренний экзамен или Foundation');
  sReqs.append(
    el('div', { class: 'ud-sec-title' }, 'Требования и направление'),
    makeDetailRow('Направление', `0${dir} · ${dirName}`),
    makeDetailRow('Языковой порог', langReq),
    makeDetailRow('Документы', 'Аттестат 11 кл. / диплом (GPA), мотивационное письмо, загранпаспорт'),
  );
  body.append(sReqs);

  const sLoc = el('div', { class: 'ud-section' });
  const locText = [u.city, u.country].filter(Boolean).join(', ');
  sLoc.append(
    el('div', { class: 'ud-sec-title' }, 'Город, кампус и официальный сайт'),
    makeDetailRow('Город и страна', locText),
  );

  const links = el('div', { class: 'ud-links-row' });
  if (u.official_url) {
    links.append(el('a', {
      class: 'ud-link-btn is-official',
      href: u.official_url,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Официальный сайт вуза ↗'));
  }
  const mapQuery = encodeURIComponent(`${u.name} ${locText}`);
  links.append(
    el('a', {
      class: 'ud-link-btn',
      href: 'https://www.google.com/maps/search/?api=1&query=' + mapQuery,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Открыть на карте (Google Maps) ↗'),
  );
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

  const leadBtn = el('button', { type: 'button', class: 'btn-primary' }, 'Подобрать грант');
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

    const mBox = $('#agency-matches');
    mBox.replaceChildren();
    if (Array.isArray(data.matches) && data.matches.length) {
      mBox.append(el('p', { class: 'tile-label', style: 'margin: 12px 0 8px' }, 'Подходящие вузы региона (OpenAlex):'));
      const ul = el('ul', { class: 'sheet-rows' });
      for (const u of data.matches) {
        const li = el('li', { class: 'sheet-row' });
        const b = el('div', { class: 'sheet-body' });
        b.append(
          el('span', { class: 'sheet-prog' }, u.name),
          el('span', { class: 'sheet-sub' }, `${u.country}${u.city ? ' · ' + u.city : ''} · ${u.institution_type}`),
        );
        li.append(b);
        ul.append(li);
      }
      mBox.append(ul);
      mBox.hidden = false;
    }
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
    const card = el('article', { class: 'bento-tile glass-surface' });
    const cnt = state.clusterCounts[id];
    card.append(
      el('div', { class: 'card-kicker' }, `Кластер ${c.code}` + (cnt ? ` · ${cnt} программ` : '')),
      el('h2', { class: 'card-title' }, c.name),
      el('p', { class: 'card-desc' }, c.desc),
    );
    const bA = el('div', { class: 'comp-block' });
    bA.append(el('strong', {}, 'Компонент А (11 класс)'), el('span', {}, c.compA));
    const bB = el('div', { class: 'comp-block' });
    bB.append(el('strong', {}, 'Компонент Б (9 класс)'), el('span', {}, c.compB));
    const choose = el('button', { type: 'button', class: 'btn-glass-secondary' }, `Выбрать кластер ${id}`);
    choose.addEventListener('click', () => {
      state.cluster = id;
      for (const b of document.querySelectorAll('#cluster-squares .sq-btn')) {
        b.setAttribute('aria-checked', String(Number(b.dataset.cluster) === id));
      }
      updateClusterSummary();
      fetchPrograms();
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
    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#F1F5F9');
    if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#F1F5F9');
    if (tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) {
      state.tgUser = {
        id: tg.initDataUnsafe.user.id,
        username: tg.initDataUnsafe.user.username || '',
      };
    }
  } catch { /* вне Telegram */ }
}

// ---------- Инициализация справочников ----------
async function init() {
  initTelegramWebApp();
  updateClusterSummary();
  updateMoreFiltersBadge();
  renderClustersDetail();
  updateCounters();

  try {
    const statsUrl = state.tgUser?.id ? `/api/stats?telegram_id=${state.tgUser.id}` : '/api/stats';
    const r = await fetch(statsUrl);
    const s = await r.json();
    state.botUsername = s.botUsername || '';
    $('#db-counter').textContent = `${fmt.format(s.specialties)} ММТ`;
    for (const c of (s.clusters || [])) state.clusterCounts[c.id] = c.n;
    updateClusterSummary();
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
  } catch {
    $('#db-counter').textContent = 'Офлайн';
  }
  fetchPrograms();
}

init();
