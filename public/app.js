'use strict';

const MAX_SLOTS = 12;
const PAGE_SIZE = 20;
const STORAGE_KEY = 'mmt_12mest_sheet_v1';
const ABROAD_STORAGE_KEY = 'mmt_12mest_abroad_v1';
const SPEC_LANG_KEY = 'studex_spec_lang_v1';

const WORLD_COUNTRY_NAMES = {
  US: { ru: 'США', tj: 'ИМА' },
  GB: { ru: 'Великобритания', tj: 'Британияи Кабир' },
  CA: { ru: 'Канада', tj: 'Канада' },
  CN: { ru: 'Китай', tj: 'Чин' },
  RU: { ru: 'Россия', tj: 'Россия' },
  DE: { ru: 'Германия', tj: 'Олмон' },
  FR: { ru: 'Франция', tj: 'Фаронса' },
  CH: { ru: 'Швейцария', tj: 'Швейтсария' },
  JP: { ru: 'Япония', tj: 'Ҷопон' },
  KR: { ru: 'Южная Корея', tj: 'Кореяи Ҷанубӣ' },
  TR: { ru: 'Турция', tj: 'Туркия' },
  SG: { ru: 'Сингапур', tj: 'Сингапур' },
  HK: { ru: 'Гонконг', tj: 'Ҳонгконг' },
  AU: { ru: 'Австралия', tj: 'Австралия' },
  NL: { ru: 'Нидерланды', tj: 'Нидерландия' },
  IT: { ru: 'Италия', tj: 'Италия' },
  ES: { ru: 'Испания', tj: 'Испания' },
  PL: { ru: 'Польша', tj: 'Полша' },
  CZ: { ru: 'Чехия', tj: 'Чехия' },
  AT: { ru: 'Австрия', tj: 'Австрия' },
  SE: { ru: 'Швеция', tj: 'Шветсия' },
  NO: { ru: 'Норвегия', tj: 'Норвегия' },
  FI: { ru: 'Финляндия', tj: 'Финляндия' },
  DK: { ru: 'Дания', tj: 'Дания' },
  BE: { ru: 'Бельгия', tj: 'Белгия' },
  IE: { ru: 'Ирландия', tj: 'Ирландия' },
  PT: { ru: 'Португалия', tj: 'Португалия' },
  HU: { ru: 'Венгрия', tj: 'Маҷористон' },
  GR: { ru: 'Греция', tj: 'Юнон' },
  RO: { ru: 'Румыния', tj: 'Руминия' },
  UA: { ru: 'Украина', tj: 'Украина' },
  BY: { ru: 'Беларусь', tj: 'Беларус' },
  KZ: { ru: 'Казахстан', tj: 'Қазоқистон' },
  UZ: { ru: 'Узбекистан', tj: 'Ӯзбекистон' },
  KG: { ru: 'Кыргызстан', tj: 'Қирғизистон' },
  TJ: { ru: 'Таджикистан', tj: 'Тоҷикистон' },
  AZ: { ru: 'Азербайджан', tj: 'Озарбойҷон' },
  AM: { ru: 'Армения', tj: 'Арманистон' },
  GE: { ru: 'Грузия', tj: 'Гурҷистон' },
  IN: { ru: 'Индия', tj: 'Ҳиндустон' },
  ID: { ru: 'Индонезия', tj: 'Индонезия' },
  MY: { ru: 'Малайзия', tj: 'Малайзия' },
  TH: { ru: 'Таиланд', tj: 'Таиланд' },
  VN: { ru: 'Вьетнам', tj: 'Ветнам' },
  TW: { ru: 'Тайвань', tj: 'Тайван' },
  PH: { ru: 'Филиппины', tj: 'Филиппин' },
  PK: { ru: 'Пакистан', tj: 'Покистон' },
  IR: { ru: 'Иран', tj: 'Эрон' },
  SA: { ru: 'Саудовская Аравия', tj: 'Арабистони Саудӣ' },
  AE: { ru: 'ОАЭ', tj: 'АМА' },
  QA: { ru: 'Катар', tj: 'Қатар' },
  EG: { ru: 'Египет', tj: 'Миср' },
  IL: { ru: 'Израиль', tj: 'Исроил' },
  BR: { ru: 'Бразилия', tj: 'Бразилия' },
  MX: { ru: 'Мексика', tj: 'Мексика' },
  AR: { ru: 'Аргентина', tj: 'Аргентина' },
  CL: { ru: 'Чили', tj: 'Чили' },
  CO: { ru: 'Колумбия', tj: 'Колумбия' },
  NZ: { ru: 'Новая Зеландия', tj: 'Зеландияи Нав' },
  ZA: { ru: 'ЮАР', tj: 'Африқои Ҷанубӣ' },
  LU: { ru: 'Люксембург', tj: 'Люксембург' },
  MO: { ru: 'Макао', tj: 'Макао' },
};

const WORLD_CITY_NAMES = {
  cambridge: { ru: 'Кембридж', tj: 'Кембриҷ' },
  oxford: { ru: 'Оксфорд', tj: 'Оксфорд' },
  london: { ru: 'Лондон', tj: 'Лондон' },
  beijing: { ru: 'Пекин', tj: 'Пекин' },
  shanghai: { ru: 'Шанхай', tj: 'Шанхай' },
  shenzhen: { ru: 'Шэньчжэнь', tj: 'Шэнҷэн' },
  tokyo: { ru: 'Токио', tj: 'Токио' },
  kyoto: { ru: 'Киото', tj: 'Киото' },
  seoul: { ru: 'Сеул', tj: 'Сеул' },
  daejeon: { ru: 'Тэджон', tj: 'Тэҷон' },
  munich: { ru: 'Мюнхен', tj: 'Мюнхен' },
  berlin: { ru: 'Берлин', tj: 'Берлин' },
  zurich: { ru: 'Цюрих', tj: 'Сюрих' },
  'zürich': { ru: 'Цюрих', tj: 'Сюрих' },
  lausanne: { ru: 'Лозанна', tj: 'Лозанна' },
  paris: { ru: 'Париж', tj: 'Порис' },
  'new york': { ru: 'Нью-Йорк', tj: 'Ню-Йорк' },
  'new york city': { ru: 'Нью-Йорк', tj: 'Ню-Йорк' },
  boston: { ru: 'Бостон', tj: 'Бостон' },
  stanford: { ru: 'Стэнфорд', tj: 'Стэнфорд' },
  berkeley: { ru: 'Беркли', tj: 'Беркли' },
  chicago: { ru: 'Чикаго', tj: 'Чикаго' },
  pasadena: { ru: 'Пасадина', tj: 'Пасадина' },
  princeton: { ru: 'Принстон', tj: 'Принстон' },
  'new haven': { ru: 'Нью-Хейвен', tj: 'Ню-Ҳейвен' },
  philadelphia: { ru: 'Филадельфия', tj: 'Филаделфия' },
  'los angeles': { ru: 'Лос-Анджелес', tj: 'Лос-Анҷелес' },
  seattle: { ru: 'Сиэтл', tj: 'Сиэтл' },
  moscow: { ru: 'Москва', tj: 'Москва' },
  'saint petersburg': { ru: 'Санкт-Петербург', tj: 'Санкт-Петербург' },
  'st. petersburg': { ru: 'Санкт-Петербург', tj: 'Санкт-Петербург' },
  istanbul: { ru: 'Стамбул', tj: 'Истанбул' },
  ankara: { ru: 'Анкара', tj: 'Анқара' },
  singapore: { ru: 'Сингапур', tj: 'Сингапур' },
  'hong kong': { ru: 'Гонконг', tj: 'Ҳонгконг' },
  macao: { ru: 'Макао', tj: 'Макао' },
  luxembourg: { ru: 'Люксембург', tj: 'Люксембург' },
  toronto: { ru: 'Торонто', tj: 'Торонто' },
  vancouver: { ru: 'Ванкувер', tj: 'Ванкувер' },
  montreal: { ru: 'Монреаль', tj: 'Монреал' },
  melbourne: { ru: 'Мельбурн', tj: 'Мелбурн' },
  sydney: { ru: 'Сидней', tj: 'Сидней' },
  amsterdam: { ru: 'Амстердам', tj: 'Амстердам' },
  vienna: { ru: 'Вена', tj: 'Вена' },
  prague: { ru: 'Прага', tj: 'Прага' },
  warsaw: { ru: 'Варшава', tj: 'Варшава' },
  budapest: { ru: 'Будапешт', tj: 'Будапешт' },
  dushanbe: { ru: 'Душанбе', tj: 'Душанбе' },
  tashkent: { ru: 'Ташкент', tj: 'Тошканд' },
  almaty: { ru: 'Алматы', tj: 'Алмаато' },
  astana: { ru: 'Астана', tj: 'Остона' },
  edinburgh: { ru: 'Эдинбург', tj: 'Эдинбург' },
  manchester: { ru: 'Манчестер', tj: 'Манчестер' },
};

function formatUniCountry(uni, lang = (typeof state !== 'undefined' ? state.specLang : 'ru')) {
  const isTj = lang === 'tj';
  const cc = String(uni?.country_code || '').trim().toUpperCase();
  const rawCountry = String(uni?.country || '').trim();
  if (cc && WORLD_COUNTRY_NAMES[cc]) {
    return isTj ? WORLD_COUNTRY_NAMES[cc].tj : WORLD_COUNTRY_NAMES[cc].ru;
  }
  return rawCountry;
}

function formatUniLocation(uni, lang = (typeof state !== 'undefined' ? state.specLang : 'ru')) {
  const isTj = lang === 'tj';
  const cc = String(uni?.country_code || '').trim().toUpperCase();
  const rawCity = String(uni?.city || '').trim();
  const rawCountry = String(uni?.country || '').trim();
  const cityKey = rawCity.toLowerCase();
  const countryTxt = formatUniCountry(uni, lang);
  let cityTxt = rawCity;
  if (cityKey && WORLD_CITY_NAMES[cityKey]) {
    cityTxt = isTj ? WORLD_CITY_NAMES[cityKey].tj : WORLD_CITY_NAMES[cityKey].ru;
  }

  // Явное уточнение штата/провинции для подтверждённых городов-двойников (без выдуманных штатов)
  if (cityKey === 'cambridge' && cc === 'US') {
    cityTxt = isTj ? 'Кембриҷ (Массачусетс)' : 'Кембридж (Массачусетс)';
  } else if (cityKey === 'oxford' && cc === 'US') {
    const nameAndUrl = `${uni?.name || ''} ${uni?.official_url || ''}`.toLowerCase();
    if (/mississippi|olemiss/.test(nameAndUrl)) {
      cityTxt = isTj ? 'Оксфорд (Миссисипи)' : 'Оксфорд (Миссисипи)';
    } else if (/miami university|miamioh/.test(nameAndUrl)) {
      cityTxt = isTj ? 'Оксфорд (Огайо)' : 'Оксфорд (Огайо)';
    }
  } else if (cityKey === 'london' && cc === 'CA') {
    cityTxt = isTj ? 'Лондон (Онтарио)' : 'Лондон (Онтарио)';
  }

  // Не дублируем «Сингапур, Сингапур», «Гонконг, Гонконг», «Люксембург, Люксембург» и т.п.
  if (cityTxt && countryTxt) {
    if (
      (rawCity && rawCountry && rawCity.toLowerCase() === rawCountry.toLowerCase())
      || cityTxt.toLowerCase() === countryTxt.toLowerCase()
    ) {
      return countryTxt;
    }
    return `${cityTxt}, ${countryTxt}`;
  }
  return cityTxt || countryTxt || '';
}

window.formatUniLocation = formatUniLocation;

// Официальные 5 кластеров ММТ НТЦ
const CLUSTERS = {
  1: { name: 'Естественный и технический',
       compA: 'Математика (проф.), физика, химия + таджикский язык (баз.), после 11 кл.',
       compB: 'Математика, физика, основы информатики, после 9 кл.' },
  2: { name: 'Экономика и география',
       compA: 'Математика (проф.), география, иностранный язык + таджикский язык (баз.), после 11 кл.',
       compB: 'Математика, география, обществоведение, после 9 кл.' },
  3: { name: 'Филология, педагогика и искусство',
       compA: 'Таджикский язык и литература (проф.), история / иностранный язык, после 11 кл.',
       compB: 'Таджикский язык, литература, история, после 9 кл.' },
  4: { name: 'Обществоведение и право',
       compA: 'История (проф.), основы государства и права, иностранный язык, после 11 кл.',
       compB: 'История, основы государства и права, таджикский язык, после 9 кл.' },
  5: { name: 'Медицина, биология и спорт',
       compA: 'Химия (проф.), биология (проф.), физика + таджикский язык (баз.), после 11 кл.',
       compB: 'Химия, биология, естествознание, после 9 кл.' },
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
  { match: 'Донишгоҳи миллии Тоҷикистон', short: 'ТНУ', fullRu: 'Таджикский национальный университет', aliases: 'дмт национальный' },
  { match: 'Донишгоҳи техникии Тоҷикистон', short: 'ТТУ', fullRu: 'Таджикский технический университет им. М. Осими', aliases: 'дтт политех осими' },
  { match: 'Донишгоҳи аграрии Тоҷикистон', short: 'ДАТ', fullRu: 'Таджикский аграрный университет им. Ш. Шотемура', aliases: 'тау аграрный' },
  { match: 'Донишгоҳи давлатии тиббии Тоҷикистон', short: 'ТГМУ', fullRu: 'Таджикский государственный медуниверситет', aliases: 'мед медунивер сино' },
  { match: 'Донишгоҳи давлатии тиббии Хатлон', short: 'ХГМУ', fullRu: 'Хатлонский государственный медуниверситет', aliases: 'мед хатлон' },
  { match: 'Донишгоҳи (славянии) Россия ва Тоҷикистон', short: 'РТСУ', fullRu: 'Российско-Таджикский (Славянский) университет', aliases: 'славянский' },
  { match: 'Донишгоҳи технологии Тоҷикистон', short: 'ТУТ', fullRu: 'Технологический университет Таджикистана', aliases: 'технологический' },
  { match: 'Донишгоҳи давлатии омӯзгории Тоҷикистон', short: 'ТГПУ', fullRu: 'Таджикский государственный педуниверситет', aliases: 'пед педагогический айни' },
  { match: 'Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон', short: 'ТГФЭУ', fullRu: 'Государственный финансово-экономический университет', aliases: 'финэк финансы' },
  { match: 'Донишгоҳи давлатии тиҷорати Тоҷикистон', short: 'ТГУК', fullRu: 'Таджикский государственный университет коммерции', aliases: 'коммерции торговый' },
  { match: 'Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон', short: 'МУТПТ', fullRu: 'Международный университет туризма и предпринимательства', aliases: 'туризм' },
  { match: 'Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон', short: 'ТГИЯ', fullRu: 'Международный университет иностранных языков', aliases: 'инъяз языковой' },
  { match: 'Академияи идоракунии давлатии', short: 'АГУ', fullRu: 'Академия государственного управления при Президенте РТ', aliases: 'госуправления' },
  { match: 'Донишгоҳи Осиёи Марказӣ', short: 'УЦА', fullRu: 'Университет Центральной Азии', aliases: 'uca центральной азии' },
  { match: 'Донишгоҳи давлатии Хуҷанд', short: 'ХГУ', fullRu: 'Худжандский государственный университет', aliases: 'худжандский гафуров' },
  { match: 'Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон', short: 'ТГУПБП', fullRu: 'Университет права, бизнеса и политики (Худжанд)', aliases: 'право бизнес' },
  { match: 'Донишгоҳи давлатии Бохтар', short: 'БГУ', fullRu: 'Бохтарский государственный университет', aliases: 'бохтарский' },
  { match: 'Донишгоҳи давлатии Кӯлоб', short: 'КГУ', fullRu: 'Кулябский государственный университет', aliases: 'кулябский' },
  { match: 'Донишгоҳи давлатии Данғара', short: 'ДГУ', fullRu: 'Дангаринский государственный университет', aliases: 'дангаринский' },
  { match: 'Донишгоҳи давлатии Хоруғ', short: 'ХорГУ', fullRu: 'Хорогский государственный университет', aliases: 'хорогский' },
  { match: 'Донишгоҳи инноватсия ва технологияҳои рақамии Тоҷикистон', short: 'УИЦТ', fullRu: 'Университет инноваций и цифровых технологий', aliases: 'цифровых технологий' },
  { match: 'Донишкадаи политехникии Донишгоҳи техникии Тоҷикистон', short: 'ХПИ ТТУ', fullRu: 'Политехнический институт ТТУ (Худжанд)', aliases: 'политех худжанд' },
  { match: 'Донишкадаи кӯҳӣ-металлургии Тоҷикистон', short: 'ГМИТ', fullRu: 'Горно-металлургический институт Таджикистана', aliases: 'горно металлургический' },
  { match: 'Донишкадаи энергетикии Тоҷикистон', short: 'ТЭИ', fullRu: 'Энергетический институт Таджикистана', aliases: 'энергетический' },
  { match: 'Донишкадаи давлатии фарҳанг ва санъати Тоҷикистон', short: 'ТГИКИ', fullRu: 'Институт культуры и искусств Таджикистана', aliases: 'культуры искусств' },
  { match: 'Донишкадаи тарбияи ҷисмонии Тоҷикистон', short: 'ИФК', fullRu: 'Институт физической культуры Таджикистана', aliases: 'физкультуры спорт' },
  { match: 'Донишкадаи иқтисод ва савдои', short: 'ИЭТ ТГУК', fullRu: 'Институт экономики и торговли (Худжанд)', aliases: 'экономики торговли худжанд' },
  { match: 'Донишкадаи давлатии санъати тасвирӣ ва дизайни', short: 'ГИИДТ', fullRu: 'Институт изобразительного искусства и дизайна', aliases: 'дизайн искусство' },
  { match: 'Донишкадаи илмҳои дақиқ ва технологияи', short: 'ИТНТ', fullRu: 'Институт точных наук и технологий (Худжанд)', aliases: 'точных наук технологий' },
  { match: 'Донишкадаи омӯзгории Тоҷикистон', short: 'ПИТ', fullRu: 'Педагогический институт Таджикистана', aliases: 'педагогический институт' },
  { match: 'Донишкадаи саноат ва хизматрасонӣ', short: 'ИПС', fullRu: 'Институт промышленности и сервиса', aliases: 'промышленности сервиса' },
  { match: 'Ломоносов', short: 'МГУ (филиал)', fullRu: 'Филиал МГУ им. М. В. Ломоносова в Душанбе', aliases: 'мгу ломоносова' },
  { match: 'МИСиС', short: 'МИСиС (филиал)', fullRu: 'Филиал НИТУ МИСиС в Душанбе', aliases: 'мисис' },
  { match: 'энергетикии Москва', short: 'МЭИ (филиал)', fullRu: 'Филиал НИУ МЭИ в Душанбе', aliases: 'мэи' },
];

const ABROAD_SHORT_RULES = [
  ['Massachusetts Institute of Technology', 'MIT'], ['Harvard University', 'Harvard'],
  ['Stanford University', 'Stanford'], ['University of Oxford', 'Oxford'],
  ['University of Cambridge', 'Cambridge'], ['California Institute of Technology', 'Caltech'],
  ['ETH Zurich', 'ETH Zurich'], ['Lomonosov Moscow State', 'МГУ'],
  ['Higher School of Economics', 'ВШЭ'], ['Nazarbayev University', 'Nazarbayev Univ.'],
  ['Technical University of Munich', 'TUM'], ['National University of Singapore', 'NUS'],
];

function getReadableTjUni(uniName) {
  const isTj = typeof state !== 'undefined' && state.specLang === 'tj';
  const raw = String(uniName || '').trim();
  if (!raw) return isTj ? 'Донишгоҳ' : 'Университет';
  if (isTj) return raw;
  const low = raw.toLowerCase();
  for (const rule of TJ_UNI_SHORT_RULES) {
    if (low.includes(rule.match.toLowerCase()) && rule.fullRu) return rule.fullRu;
  }
  if (low.startsWith('коллеҷи тибб')) return 'Медицинский колледж';
  if (low.startsWith('коллеҷи омӯзгор')) return 'Педагогический колледж';
  if (low.startsWith('коллеҷи техник')) return 'Технический колледж';
  if (low.startsWith('коллеҷи политех')) return 'Политехнический колледж';
  if (low.startsWith('коллеҷи информат')) return 'Колледж информатики и компьютерной техники';
  if (low.startsWith('коллеҷи муҳандис')) return 'Инженерно-педагогический колледж';
  if (low.startsWith('коллеҷи кишоварз') || low.startsWith('коллеҷи аграр')) return 'Аграрный колледж';
  if (low.startsWith('коллеҷи санъат') || low.startsWith('коллеҷи фарҳанг')) return 'Колледж искусств и культуры';
  if (low.startsWith('коллеҷи ')) return 'Профессиональный колледж';
  if (low.startsWith('филиали коллеҷ')) return 'Филиал колледжа';
  return raw;
}

function getShortTjUni(uniName) {
  const isTj = typeof state !== 'undefined' && state.specLang === 'tj';
  if (!uniName) return { short: isTj ? 'Донишгоҳ' : 'ВУЗ', aliases: '' };
  const low = uniName.toLowerCase();
  for (const rule of TJ_UNI_SHORT_RULES) {
    if (low.includes(rule.match.toLowerCase())) return rule;
  }
  if (low.startsWith('коллеҷи тибб')) return { short: isTj ? 'Коллеҷи тиббӣ' : 'Медколледж', aliases: 'медицинский колледж коллеҷи тиббӣ' };
  if (low.startsWith('коллеҷи омӯзгор')) return { short: isTj ? 'Коллеҷи омӯзгорӣ' : 'Педколледж', aliases: 'педагогический колледж коллеҷи омӯзгорӣ' };
  if (low.startsWith('коллеҷи ')) return { short: isTj ? 'Коллеҷ' : 'Колледж', aliases: 'колледж коллеҷ' };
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
const USD_TO_TJS = 10.9;
const WORLD_REGION_CODES = {
  us_ca: new Set(['US', 'CA']),
  eu: new Set([
    'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'SE', 'NO', 'DK', 'FI', 'CH', 'AT',
    'IE', 'PL', 'CZ', 'PT', 'GR', 'HU', 'RO', 'BG', 'HR', 'SK', 'SI', 'LT', 'LV',
    'EE', 'LU', 'MT', 'CY', 'IS', 'RS', 'UA',
  ]),
  cis: new Set(['RU', 'KZ', 'UZ', 'BY', 'AZ', 'AM', 'GE', 'KG', 'TJ', 'MD', 'TM']),
  asia: new Set([
    'CN', 'JP', 'KR', 'SG', 'HK', 'TW', 'IN', 'MY', 'TH', 'ID', 'VN', 'PH', 'PK',
    'BD', 'AU', 'NZ',
  ]),
  tr_mena: new Set(['TR', 'AE', 'SA', 'QA', 'KW', 'OM', 'BH', 'JO', 'EG', 'IL', 'IR']),
};

const IELTS_TOEFL_MAP = {
  NONE: 'Без сертификата: доступны программы Foundation и вузы с внутренним экзаменом',
  '5.5': 'Эквивалент TOEFL iBT: 46–59',
  '6.0': 'Эквивалент TOEFL iBT: 60–78',
  '6.5': 'Эквивалент TOEFL iBT: 79–93',
  '7.0': 'Эквивалент TOEFL iBT: 94–101',
  '7.5': 'Эквивалент TOEFL iBT: 102–109',
  '8.0': 'Эквивалент TOEFL iBT: 110–120',
};
const IELTS_TOEFL_MAP_TJ = {
  NONE: 'Бе сертификат: барномаҳои Foundation ва донишгоҳҳо бо имтиҳони дохилӣ дастрасанд',
  '5.5': 'Муодили TOEFL iBT: 46–59',
  '6.0': 'Муодили TOEFL iBT: 60–78',
  '6.5': 'Муодили TOEFL iBT: 79–93',
  '7.0': 'Муодили TOEFL iBT: 94–101',
  '7.5': 'Муодили TOEFL iBT: 102–109',
  '8.0': 'Муодили TOEFL iBT: 110–120',
};

// Узкие специальности (не размываются до широкой отрасли при поиске)
const NARROW_SYNONYMS = {
  dentistry: ['стоматология', 'стоматолог', 'дандонпизишкӣ', 'дандонпизишк', 'дандон', 'dental', 'dentistry', 'stomatology'],
  pharmacy: ['фармация', 'фармацевт', 'дорусозӣ', 'дорусоз', 'фарматсевт', 'pharmacy', 'pharmacology'],
  cybersecurity: ['кибербезопасность', 'кибер', 'амнияти иттилоотӣ', 'амният', 'cybersecurity', 'information security'],
  architecture: ['архитектура', 'архитектор', 'меъморӣ', 'меъмор', 'architecture', 'architectural'],
  finance: ['финансы', 'финансовый', 'финанс', 'банк', 'банковское', 'кредит', 'молия', 'молиявӣ', 'қарз', 'бонк', 'бонкӣ', 'finance', 'financial', 'banking'],
  economics: ['экономика', 'экономический', 'экономик', 'иқтисод', 'иқтисодиёт', 'economics', 'economic', 'econometrics'],
  accounting: ['бухгалтерия', 'бухгалтер', 'аудит', 'муҳосибот', 'баҳисобгирӣ', 'accounting', 'audit'],
};

// Двуязычный / трёхъязычный словарь синонимов (RU ↔ TJ ↔ EN) для умного поиска
const SYNONYMS_MAP = {
  finance: [
    'финансы', 'финансист', 'финансовый', 'финанс', 'банк', 'банковское', 'экономика', 'экономист', 'экономический', 'экономик',
    'бухгалтерия', 'бухгалтер', 'учет', 'учёт', 'аудит', 'кредит', 'налог', 'бизнес', 'менеджмент', 'маркетинг',
    'молия', 'молиявӣ', 'қарз', 'бонк', 'бонкӣ', 'иқтисод', 'иқтисодиёт', 'иқтисодчӣ', 'муҳосибот', 'баҳисобгирӣ', 'тиҷорат', 'менеҷмент',
    'finance', 'financial', 'economics', 'economic', 'econometrics', 'banking', 'accounting', 'business', 'management', 'commerce',
  ],
  it: [
    'программирование', 'программист', 'программ', 'айти', 'it', 'информатика', 'информационные',
    'кибербезопасность', 'компьютер', 'компьютерные', 'сети', 'разработка', 'софт', 'веб', 'web', 'автоматизация', 'данных',
    'барномасозӣ', 'барномасоз', 'барномавӣ', 'иттилоот', 'иттилоотӣ', 'компютер', 'компютерӣ', 'шабака', 'амнияти иттилоотӣ', 'рақамӣ', 'автоматикунонӣ',
    'computer', 'software', 'informatics', 'cybersecurity', 'information systems', 'artificial intelligence', 'data science',
  ],
  medicine: [
    'медицина', 'медицинский', 'медицинская', 'медико-профилактическое', 'врач', 'лечебное', 'стоматология', 'стоматолог',
    'фармация', 'фармацевт', 'педиатрия', 'клиническая', 'сестринское', 'биотехнология', 'биология', 'биоэкология', 'химия', 'ветеринарная медицина',
    'тиб', 'тиббӣ', 'тибби байторӣ', 'тибби ветеринарӣ', 'муолиҷавӣ', 'муолиҷа', 'дандонпизишкӣ', 'дандон', 'дорусозӣ', 'фарматсевт', 'педиатрия', 'биология', 'химия', 'кимиё', 'зистшиносӣ',
    'medicine', 'medical', 'health', 'pharmacy', 'pharmacology', 'dental', 'dentistry', 'clinical', 'nursing', 'biomedical', 'biology', 'chemistry',
  ],
  law: [
    'право', 'правоведение', 'правовое', 'юрист', 'юриспруденция', 'юридический', 'юридическая', 'международные', 'дипломатия', 'политология', 'политика', 'таможня', 'государственное управление',
    'ҳуқуқ', 'ҳуқуқӣ', 'ҳуқуқшиносӣ', 'муносибатҳои байналмилалӣ', 'байналмилалӣ', 'дипломатия', 'сиёсат', 'гумрук', 'идоракунии давлатӣ',
    'law', 'legal', 'jurisprudence', 'international relations', 'diplomacy', 'political science', 'public policy', 'governance',
  ],
  design: [
    'дизайн', 'архитектура', 'строительство', 'искусство', 'графика', 'интерьер',
    'дизайн', 'меъморӣ', 'меъмор', 'сохтмон', 'санъат', 'тасвирӣ', 'графикаи',
    'architecture', 'design', 'civil engineering', 'urban', 'visual arts', 'fine arts',
  ],
  languages: [
    'языки', 'язык', 'перевод', 'переводчик', 'английский', 'педагогика', 'учитель', 'филология', 'лингвистика', 'журналистика',
    'забон', 'забонҳо', 'тарҷума', 'англисӣ', 'омӯзгорӣ', 'омӯзгор', 'филология', 'адабиёт', 'рӯзноманигорӣ',
    'languages', 'language', 'linguistics', 'translation', 'education', 'pedagogy', 'philology', 'literature',
  ],
  engineering: [
    'инженерия', 'инженер', 'энергетика', 'нефть', 'газ', 'транспорт', 'машиностроение', 'горное', 'металлургия',
    'муҳандис', 'муҳандисӣ', 'энергетика', 'нафт', 'нақлиёт', 'кӯҳӣ', 'металлургӣ', 'барқ',
    'engineering', 'energy', 'mechanical', 'electrical', 'mining', 'aerospace',
  ],
  sciences: [
    'математика', 'физика', 'химия', 'биология', 'экология', 'география',
    'риёзиёт', 'математика', 'физика', 'кимиё', 'химия', 'зистшиносӣ', 'биология', 'экология',
    'mathematics', 'physics', 'chemistry', 'biology', 'ecology', 'natural sciences',
  ],
  agriculture: [
    'сельское хозяйство', 'агрономия', 'ветеринария', 'агро',
    'кишоварзӣ', 'агрономӣ', 'байторӣ', 'боғдорӣ',
    'agriculture', 'agronomy', 'veterinary', 'forestry',
  ],
  social: [
    'психология', 'социология', 'история', 'туризм', 'гостиничное',
    'равоншиносӣ', 'психология', 'ҷомеашиносӣ', 'таърих', 'сайёҳӣ',
    'psychology', 'sociology', 'history', 'tourism', 'hospitality',
  ],
};

// Точечные прямые переводы для повышенного веса точного совпадения специальности
const DIRECT_STEM_BOOSTS = [
  [/финанс|молия|finance/, ['молия ва қарз', 'молия', 'қарз', 'finance', 'financial']],
  [/банк|бонк|bank/, ['бонк', 'banking']],
  [/эконом|иқтисод|econom/, ['иқтисод', 'economics', 'economic']],
  [/бухгалт|учет|учёт|муҳосиб|баҳисоб|account/, ['баҳисобгир', 'муҳосиб', 'accounting']],
  [/программ|айти|\bit\b|барнома|software|computer/, ['барномасоз', 'компютер', 'иттилоот', 'computer', 'software', 'informatics']],
  [/кибер|безопасн|амният|cyber/, ['амнияти иттилоот', 'cyber']],
  [/медиц|врач|лечеб|тиб|муолиҷ|medic/, ['муолиҷа', 'тибб', 'medicine', 'medical', 'clinical']],
  [/стомат|дандон|dent/, ['дандон', 'dental', 'dentistry']],
  [/фармац|дору|pharma/, ['дорусоз', 'фарматс', 'pharmac']],
  [/прав|юрист|юриспр|ҳуқуқ|\blaw\b|legal/, ['ҳуқуқшинос', 'ҳуқуқ', 'law', 'legal']],
  [/междунар|дипломат|байналмилал|international/, ['муносибатҳои байналмилалӣ', 'дипломат', 'international relations']],
  [/архитект|меъмор|architect/, ['меъмор', 'architecture']],
  [/строит|сохтмон|civil/, ['сохтмон', 'civil engineering']],
  [/дизайн|design/, ['дизайн', 'design']],
  [/перевод|тарҷум|translat/, ['тарҷум', 'translation']],
  [/язык|забон|англис|английск|languag|linguis/, ['забон', 'англис', 'linguistics', 'language']],
  [/педагог|учител|омӯзгор|educat/, ['омӯзгор', 'education', 'pedagog']],
  [/инженер|муҳандис|engineer/, ['муҳандис', 'engineering', 'энергет']],
  [/математ|риёз|math/, ['математ', 'риёз', 'mathematics']],
  [/физик|physic/, ['физик', 'physics']],
  [/хим|кимиё|chemist/, ['кимиё', 'хим', 'chemistry']],
  [/биолог|зист|biolog/, ['биолог', 'зист', 'biology']],
  [/психолог|равоншин|psycholog/, ['психолог', 'равоншин', 'psychology']],
  [/туризм|сайёҳ|tourism|hospitalit/, ['сайёҳ', 'туризм', 'tourism']],
  [/сельск|агро|кишоварз|agricult/, ['кишоварз', 'агроном', 'agriculture']],
];

// Полный словарь стран (RU / TJ / EN → английское название в world_ml.json)
const COUNTRY_GROUPS = [
  { en: 'germany', aliases: ['герман', 'олмон', 'germany'] },
  { en: 'china', aliases: ['кита', 'хито', 'чин', 'china'] },
  { en: 'united states', aliases: ['сша', 'америк', 'има', 'амрико', 'штат', 'usa', 'united states'] },
  { en: 'russia', aliases: ['росси', 'руси', 'russia'] },
  { en: 'united kingdom', aliases: ['великобрит', 'англи', 'британ', 'uk', 'united kingdom'] },
  { en: 'france', aliases: ['франци', 'фаронс', 'france'] },
  { en: 'japan', aliases: ['япони', 'ҷопон', 'чопон', 'japan'] },
  { en: 'south korea', aliases: ['коре', 'south korea', 'korea'] },
  { en: 'turkey', aliases: ['турци', 'турки', 'turkey'] },
  { en: 'kazakhstan', aliases: ['казахст', 'қазоқист', 'казокист', 'kazakhstan'] },
  { en: 'uzbekistan', aliases: ['узбекист', 'ӯзбекист', 'uzbekistan'] },
  { en: 'canada', aliases: ['канад', 'canada'] },
  { en: 'italy', aliases: ['итали', 'italy'] },
  { en: 'spain', aliases: ['испани', 'spain'] },
  { en: 'malaysia', aliases: ['малайз', 'malaysia'] },
  { en: 'india', aliases: ['инди', 'ҳиндуст', 'хиндуст', 'india'] },
  { en: 'switzerland', aliases: ['швейцар', 'switzerland'] },
  { en: 'austria', aliases: ['австри', 'austria'] },
  { en: 'poland', aliases: ['польш', 'лаҳист', 'poland'] },
  { en: 'czechia', aliases: ['чехи', 'czech'] },
  { en: 'netherlands', aliases: ['нидерланд', 'голланд', 'netherlands'] },
  { en: 'sweden', aliases: ['швеци', 'sweden'] },
  { en: 'norway', aliases: ['норвег', 'norway'] },
  { en: 'finland', aliases: ['финлянд', 'finland'] },
  { en: 'australia', aliases: ['австрал', 'australia'] },
  { en: 'singapore', aliases: ['сингапур', 'singapore'] },
  { en: 'hungary', aliases: ['венгр', 'маҷорист', 'hungary'] },
];

// Латинские аббревиатуры и кириллические алиасы мировых топ-вузов → полное название в world_ml.json
const WORLD_UNI_ALIASES = [
  ['mit', 'massachusetts institute of technology'],
  ['ucla', 'university of california, los angeles'],
  ['ucb', 'university of california, berkeley'],
  ['nyu', 'new york university'],
  ['eth', 'eth zurich'],
  ['epfl', 'ecole polytechnique federale de lausanne'],
  ['tum', 'technical university of munich'],
  ['lmu', 'ludwig-maximilians-universitat munchen'],
  ['nus', 'national university of singapore'],
  ['ntu', 'nanyang technological university'],
  ['hku', 'university of hong kong'],
  ['hkust', 'hong kong university of science and technology'],
  ['ucl', 'university college london'],
  ['lse', 'london school of economics'],
  ['kcl', 'king\'s college london'],
  ['cmu', 'carnegie mellon university'],
  ['upenn', 'university of pennsylvania'],
  ['caltech', 'california institute of technology'],
  ['kaist', 'korea advanced institute of science and technology'],
  ['snu', 'seoul national university'],
  ['metu', 'middle east technical university'],
  ['odtu', 'middle east technical university'],
  ['msu', 'lomonosov moscow state university'],
  ['hse', 'higher school of economics'],
  ['spbu', 'st petersburg university'],
  ['mipt', 'moscow institute of physics'],
  ['auca', 'american university of central asia'],
  ['гарвард', 'harvard'], ['оксфорд', 'oxford'], ['кембридж', 'cambridge'],
  ['стэнфорд', 'stanford'], ['стенфорд', 'stanford'], ['мти', 'massachusetts institute of technology'],
  ['мит', 'massachusetts institute of technology'], ['калтех', 'california institute of technology'],
  ['йел', 'yale'], ['принстон', 'princeton'], ['колумбийск', 'columbia university'],
  ['беркли', 'berkeley'], ['чикагск', 'university of chicago'], ['корнелл', 'cornell'],
  ['пенсильван', 'university of pennsylvania'], ['мичиган', 'university of michigan'],
  ['торонто', 'university of toronto'], ['мгу', 'lomonosov moscow state'],
  ['ломоносов', 'lomonosov moscow state'], ['спбгу', 'st petersburg university'],
  ['вшэ', 'higher school of economics'], ['мфти', 'moscow institute of physics'],
  ['бауман', 'bauman'], ['казну', 'al-farabi kazakh national'],
  ['назарбаев', 'nazarbayev university'], ['цюрих', 'eth zurich'], ['етх', 'eth zurich'],
  ['тум', 'technical university of munich'], ['сорбонн', 'sorbonne'],
  ['пекинск', 'peking university'], ['цинхуа', 'tsinghua university'],
  ['токийск', 'university of tokyo'], ['сеульск', 'seoul national university'],
  ['империал', 'imperial college london'], ['эдинбург', 'university of edinburgh'],
  ['манчестер', 'university of manchester'], ['гейдельберг', 'heidelberg university'],
  ['болонск', 'university of bologna'], ['сингапурск', 'national university of singapore'],
];

// Города Таджикистана для точного интента города в ММТ
const TJ_CITY_INTENTS = [
  { city: 'Душанбе', stems: ['душанбе'] },
  { city: 'Хуҷанд', stems: ['худжанд', 'хуҷанд', 'хучанд'] },
  { city: 'Бохтар', stems: ['бохтар', 'кургантюб', 'қӯрғонтеппа'] },
  { city: 'Кӯлоб', stems: ['куляб', 'кӯлоб', 'кулоб'] },
  { city: 'Хоруғ', stems: ['хорог', 'хоруғ', 'хоруг'] },
  { city: 'Данғара', stems: ['дангара', 'данғара'] },
  { city: 'Панҷакент', stems: ['пенджикент', 'панҷакент', 'панчакент'] },
  { city: 'Ёвон', stems: ['яван', 'ёвон'] },
  { city: 'Ҳисор', stems: ['гиссар', 'ҳисор', 'хисор'] },
  { city: 'Ваҳдат', stems: ['вахдат', 'ваҳдат'] },
  { city: 'Турсунзода', stems: ['турсунзода', 'турсунзаде'] },
  { city: 'Левакант', stems: ['левакант'] },
  { city: 'Мастчоҳ', stems: ['матча', 'мастчоҳ', 'мастчох'] },
];

const BUDGET_INTENT_RX = /(?:^|\s)(бесплатн\S*|бюджет\S*|ройгон\S*|грант\S*|free|budget|grant\S*)(?=$|\s)/i;
const VET_EXCLUDE_RX = /байтор|ветерин|veterinar/i;
const HUMAN_MED_QUERY_RX = /медиц|врач|лечеб|стомат|фармац|педиатр|тиб|муолиҷ|дандон|дорусоз|medic|dental|dentistry|pharma/i;

function normalizeTjStems(str) {
  return (str || '')
    .toLowerCase()
    .replace(/ии(?=$|[^a-zа-яёҷқғӯҳӣ0-9])/gi, 'ӣ')
    .replace(/ияи(?=$|[^a-zа-яёҷқғӯҳӣ0-9])/gi, 'ия')
    .replace(/ё/g, 'е');
}

const WORD_CHAR_CLASS = '[a-zа-яёҷқғӯҳӣ0-9]';
const shortTermRxCache = new Map();

function matchTermInText(hay, term) {
  if (!term || term.length < 2) return false;
  if (term.length <= 3) {
    let rx = shortTermRxCache.get(term);
    if (!rx) {
      const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      rx = new RegExp(`(?:^|[^a-zа-яёҷқғӯҳӣ0-9])${esc}(?=$|[^a-zа-яёҷқғӯҳӣ0-9])`, 'i');
      shortTermRxCache.set(term, rx);
    }
    return rx.test(hay);
  }
  return hay.includes(term);
}

function matchTermInGroup(word, groupTerms) {
  if (!word) return false;
  if (word.length <= 3) return groupTerms.includes(word);
  const stem = word.length >= 5 ? word.slice(0, Math.max(4, word.length - 2)) : word;
  return groupTerms.some((gt) => gt === word || (gt.length >= 4 && (gt.startsWith(stem) || word.startsWith(gt.slice(0, Math.max(4, gt.length - 2))))));
}

function expandSearchQuery(rawQuery) {
  const clean = (rawQuery || '').trim().toLowerCase();
  if (!clean) {
    return { raw: '', tokenGroups: [], directBoostTerms: [], countryMatch: null, uniAliasMatch: null, isHumanMed: false, isVetQuery: false };
  }

  const words = clean.split(/\s+/).filter(Boolean);
  let countryMatch = null;
  let uniAliasMatch = null;

  const tokenGroups = words.map((w) => {
    const alts = new Set([w]);
    const wNorm = normalizeTjStems(w);
    if (wNorm !== w) alts.add(wNorm);

    // 1. Страны (RU / TJ / EN)
    for (const cg of COUNTRY_GROUPS) {
      if (cg.aliases.some((a) => (a.length <= 3 ? w === a : (w.startsWith(a) || cg.en === w)))) {
        alts.add(cg.en);
        countryMatch = cg.en;
      }
    }

    // 2. Латинские аббревиатуры и кириллические алиасы мировых топ-вузов
    for (const [alias, enUni] of WORLD_UNI_ALIASES) {
      if (alias.length <= 4 ? w === alias : w.startsWith(alias)) {
        alts.add(enUni);
        uniAliasMatch = enUni;
      }
    }

    // 3. Сначала проверяем узкие специальности (не размываем стоматологию до всей медицины)
    let matchedNarrow = false;
    for (const terms of Object.values(NARROW_SYNONYMS)) {
      if (matchTermInGroup(w, terms)) {
        for (const t of terms) alts.add(t);
        matchedNarrow = true;
      }
    }

    // 4. Широкие группы — только если не сработала узкая специальность
    if (!matchedNarrow) {
      for (const terms of Object.values(SYNONYMS_MAP)) {
        if (matchTermInGroup(w, terms)) {
          for (const t of terms) alts.add(t);
        }
      }
    }

    return Array.from(alts);
  });

  const directBoostTerms = [];
  for (const [rx, boosts] of DIRECT_STEM_BOOSTS) {
    if (rx.test(clean)) directBoostTerms.push(...boosts);
  }
  if (uniAliasMatch) directBoostTerms.push(uniAliasMatch);

  const isVetQuery = VET_EXCLUDE_RX.test(clean);
  const isHumanMed = !isVetQuery && HUMAN_MED_QUERY_RX.test(clean);

  return { raw: clean, tokenGroups, directBoostTerms, countryMatch, uniAliasMatch, isHumanMed, isVetQuery };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getTrigrams(str) {
  const s = ` ${str.toLowerCase().replace(/[^a-zа-яёҷқҳғӯӣ0-9]+/g, ' ').trim()} `;
  const set = new Set();
  for (let i = 0; i <= s.length - 3; i++) set.add(s.slice(i, i + 3));
  return set;
}

function trigramScore(query, text) {
  if (!query || query.length < 3 || !text) return 0;
  const qSet = getTrigrams(query);
  if (!qSet.size) return 0;
  const tSet = getTrigrams(text);
  let hits = 0;
  for (const g of qSet) if (tSet.has(g)) hits++;
  return hits / qSet.size;
}

const state = {
  screen: 'home',
  homeScenario: 'tj', // 'tj' | 'grants' | 'prof'
  specLang: (() => { try { return localStorage.getItem(SPEC_LANG_KEY) === 'tj' ? 'tj' : 'ru'; } catch { return 'ru'; } })(),
  cluster: 1,
  score: 340,
  mmtMode: 'main', // 'main' | 'second_chance'
  mmtSecondChanceRows: [],
  mmtBudget: 5000,
  mmtShowOverBudget: false,
  level: '', // '' | 'ВУЗ' | 'Колледж'
  tuitionFilter: '', // '' | 'budget' | 'contract'
  pickData: null,
  pickShown: PAGE_SIZE,
  pickFetchId: 0,
  mmtAllRows: [],
  mmtMlMap: new Map(),
  mmtBuilder12: null,
  abroadBudget: 60000,
  abroadFunding: '', // '' | 'gov' | 'uni' | 'contract'
  abroadLangFilter: '', // '' | 'no_ielts' | 'ielts'
  abroadRegion: '',
  abroadMajor: '', // '' | 'it' | 'business' | 'medicine' | 'law' | 'humanities' | '__custom__'
  abroadCustomMajor: '',
  abroadView: 'all', // 'all' | 'saved'
  abroadSort: 'rank', // 'rank' | 'grants' | 'price'
  abroadDirectGrantsOnly: false,
  grantsVerifiedAt: '',
  abroadLoaded: false,
  worldMlData: null,
  worldMlFiltered: [],
  worldMlShown: WORLD_PAGE_SIZE,
  worldPage: 1,
  worldTotalPages: 1,
  worldFetchId: 0,
  sheetTab: 'all',
  sheet: loadSheet(),
  abroadSaved: loadAbroadSaved(),
  messenger: 'Telegram',
  tgUser: null,
  botUsername: 'Stud3x_bot',
};

const STUDEX_UTM_KEY = 'studex_utm_v2';
const STUDEX_UTM_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const STUDEX_UTM_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

function readUtmStorageRaw() {
  try {
    const v = localStorage.getItem(STUDEX_UTM_KEY);
    if (v) return v;
  } catch { /* ignore */ }
  try {
    return sessionStorage.getItem(STUDEX_UTM_KEY);
  } catch {
    return null;
  }
}

function writeUtmStorageRaw(raw) {
  try { localStorage.setItem(STUDEX_UTM_KEY, raw); } catch { /* ignore */ }
  try { sessionStorage.setItem(STUDEX_UTM_KEY, raw); } catch { /* ignore */ }
}

function clearUtmStorage() {
  try { localStorage.removeItem(STUDEX_UTM_KEY); } catch { /* ignore */ }
  try { sessionStorage.removeItem(STUDEX_UTM_KEY); } catch { /* ignore */ }
}

function captureUtmParams() {
  try {
    const sp = new URLSearchParams(window.location.search || '');
    const found = {};
    let hasAny = false;
    for (const k of STUDEX_UTM_PARAMS) {
      const v = (sp.get(k) || '').trim();
      if (v) {
        found[k] = v.slice(0, 120);
        hasAny = true;
      }
    }
    if (hasAny) {
      found.ts = Date.now();
      writeUtmStorageRaw(JSON.stringify(found));
    }
  } catch { /* ignore */ }
}

function getStoredUtmParams() {
  try {
    const raw = readUtmStorageRaw();
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const ts = Number(parsed.ts || 0);
    if (ts > 0 && (Date.now() - ts) > STUDEX_UTM_TTL_MS) {
      clearUtmStorage();
      return {};
    }
    const out = {};
    for (const k of STUDEX_UTM_PARAMS) {
      const v = String(parsed[k] || '').trim();
      if (v) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

captureUtmParams();

function buildBotUtmStartParam() {
  const utm = getStoredUtmParams();
  const cleanSeg = (v, maxLen) => String(v || '')
    .trim()
    .replace(/_+/g, '-')
    .replace(/[^A-Za-z0-9-]+/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
  const src = cleanSeg(utm.utm_source, 24);
  if (!src) return '';
  const cnt = cleanSeg(utm.utm_content || utm.utm_campaign, 36);
  const raw = cnt ? `u_${src}_${cnt}` : `u_${src}`;
  return raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
}

function botUrl(startParam = '') {
  const base = `https://t.me/${state.botUsername || 'Stud3x_bot'}`;
  const effectiveStart = startParam || buildBotUtmStartParam();
  const safeStart = String(effectiveStart || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  return safeStart ? `${base}?start=${safeStart}` : base;
}

function syncBotLinks() {
  for (const a of document.querySelectorAll('[data-tg-bot-link]')) {
    const startParam = a.getAttribute('data-tg-bot-link') || '';
    a.setAttribute('href', botUrl(startParam));
  }
}

const $ = (s) => document.querySelector(s);
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat('en-US');

function el(tag, attrs = {}, text) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}

function createMetaIcon(kind) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'meta-ico');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attrs) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  };
  if (kind === 'city') {
    add('path', { d: 'M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z' });
    add('circle', { cx: '12', cy: '11', r: '2.2' });
  } else if (kind === 'price') {
    add('rect', { x: '2.5', y: '6', width: '19', height: '12', rx: '2.5' });
    add('circle', { cx: '12', cy: '12', r: '2.5' });
  } else if (kind === 'seats') {
    add('circle', { cx: '9', cy: '8.5', r: '3' });
    add('path', { d: 'M3.5 19a5.5 5.5 0 0 1 11 0' });
    add('circle', { cx: '16.5', cy: '9.5', r: '2.2' });
    add('path', { d: 'M16 14.5a4.2 4.2 0 0 1 4.5 4.5' });
  } else if (kind === 'lang') {
    add('circle', { cx: '12', cy: '12', r: '9' });
    add('path', { d: 'M3 12h18' });
    add('path', { d: 'M12 3a13.5 13.5 0 0 1 0 18' });
    add('path', { d: 'M12 3a13.5 13.5 0 0 0 0 18' });
  }
  return svg;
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
  if (!dialog) return;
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

// ---------- Статусы (Apple × Harvard) ----------
function chanceInfo(chance) {
  if (chance === 'high')    return { text: 'Проходишь по баллам', seg: 'is-pass', color: '#166534' };
  if (chance === 'working') return { text: 'Шанс на грани',       seg: 'is-risk', color: '#C2273E' };
  if (chance === 'risk')    return { text: 'Нужно больше баллов', seg: 'is-low',  color: '#991B1B' };
  return { text: 'Проходной уточняется', seg: 'is-pending', color: '#575A63' };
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
  if (state.specLang === 'tj') return `${fmt.format(n)} ихтисос мувофиқ аст`;
  const noun = pluralizeRu(n, 'специальность', 'специальности', 'специальностей');
  return `Подходит ${fmt.format(n)} ${noun}`;
}

function formatUnisCount(n) {
  if (state.specLang === 'tj') return `${fmt.format(n)} донишгоҳ мувофиқ аст`;
  const noun = pluralizeRu(n, 'вуз', 'вуза', 'вузов');
  return `Подходит ${fmt.format(n)} ${noun}`;
}

function mmtPrice(r) {
  if (r.tuition_type === 'budget') return uiT('priceBudget');
  if (r.price_display && state.specLang === 'ru') return r.price_display;
  if (r.price_tjs) return `${fmt.format(r.price_tjs)} ${state.specLang === 'tj' ? 'сомонӣ/сол' : 'сомони/год'}`;
  return r.uni_contract_range
    ? `${r.uni_contract_range} ${state.specLang === 'tj' ? 'сомонӣ/сол' : 'сомони/год'}`
    : (state.specLang === 'tj' ? 'Нарх аниқ карда мешавад' : 'Цена уточняется');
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

function pulseMobileCta() {
  if (prefersReducedMotion()) return;
  for (const sel of ['#mobile-header-sheet-btn']) {
    const node = $(sel);
    if (node && !node.hidden && typeof node.animate === 'function') {
      node.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.04)' },
          { transform: 'scale(1)' },
        ],
        { duration: 220, easing: ANIM_EASE },
      );
    }
  }
}

function updateCounters() {
  const abN = state.abroadSaved.length;
  const mmtN = state.sheet.length;

  const abTabCount = $('#ab-saved-tab-count');
  if (abTabCount) abTabCount.textContent = String(abN);

  const mySheetBtn = $('#mmt-my-sheet-btn');
  const mySheetCount = $('#mmt-my-sheet-count');
  if (mySheetCount) mySheetCount.textContent = String(mmtN);
  if (mySheetBtn) mySheetBtn.hidden = mmtN === 0;

  const mobHeaderCount = $('#mobile-header-sheet-count');
  const mobHeaderBtn = $('#mobile-header-sheet-btn');
  const totalAll = mmtN + abN;
  for (const elCount of document.querySelectorAll('[data-shpar-total-count]')) {
    elCount.textContent = String(totalAll);
  }
  if (mobHeaderCount) mobHeaderCount.textContent = String(totalAll);
  if (mobHeaderBtn) {
    mobHeaderBtn.hidden = false;
    mobHeaderBtn.classList.toggle('has-items', totalAll > 0);
  }
  const mobFloatBtn = $('#mob-floating-shpar');
  const mobFloatCount = $('#mob-floating-shpar-count');
  if (mobFloatBtn) {
    mobFloatBtn.hidden = totalAll === 0;
  }
  if (mobFloatCount) {
    mobFloatCount.textContent = mmtN > 0 ? `${mmtN}/${MAX_SLOTS}` : String(totalAll);
  }
  document.body.classList.toggle('has-floating-shpar', totalAll > 0);
  const tabNtcCount = $('#shpar-tab-ntc-count');
  if (tabNtcCount) tabNtcCount.textContent = `${mmtN}/${MAX_SLOTS}`;
  const tabWorldCount = $('#shpar-tab-world-count');
  if (tabWorldCount) tabWorldCount.textContent = String(abN);

  lastSavedTotal = abN;
  renderShparDrawer();

  const sTitle = $('#sheet-title');
  if (sTitle) sTitle.textContent = uiT('savedTitle');
  const sSub = $('#sheet-sub');
  if (sSub) sSub.textContent = uiT('savedSub');
  const sClear = $('#sheet-clear-btn');
  if (sClear) sClear.textContent = uiT('clearBtn');
}

// ---------- Лёгкий JS-контроллер анимаций и переходов (Apple / Linear) ----------
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ANIM_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function staggerReveal(elements, maxAnimated = 18) {
  if (prefersReducedMotion()) return;
  const nodes = Array.from(elements).slice(0, maxAnimated);
  nodes.forEach((node, idx) => {
    if (typeof node.animate !== 'function') return;
    node.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      {
        duration: 280,
        delay: idx * 25,
        easing: ANIM_EASE,
        fill: 'both',
      },
    );
  });
}

function runAnimatedCounters(root = document) {
  const nodes = Array.from(root.querySelectorAll('[data-count-to]'));
  if (!nodes.length) return;
  if (prefersReducedMotion()) {
    for (const n of nodes) {
      const suffix = n.dataset.countSuffix || '';
      n.textContent = fmt.format(Number(n.dataset.countTo) || 0) + suffix;
    }
    return;
  }
  const duration = 600;
  const start = performance.now();
  function tick(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    for (const n of nodes) {
      const target = Number(n.dataset.countTo) || 0;
      const suffix = n.dataset.countSuffix || '';
      n.textContent = fmt.format(Math.round(target * eased)) + suffix;
    }
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ---------- Единая навигация (левый сайдбар на ПК + нижнее меню на смартфоне) ----------
const ALL_SCREENS = ['home', 'pick', 'abroad', 'sheet'];

function showScreen(name) {
  const target = ALL_SCREENS.includes(name) ? name : 'home';
  state.screen = target;

  for (const id of ALL_SCREENS) {
    const sec = $('#screen-' + id);
    if (sec) sec.hidden = id !== target;
  }

  for (const btn of document.querySelectorAll('.sidebar-nav [data-nav], #mobile-nav-strip [data-nav]')) {
    const active = btn.dataset.nav === target;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }

  const mobHeader = $('#mobile-top-header');
  if (mobHeader) mobHeader.classList.remove('is-header-hidden');

  if (target === 'home') renderHomeLivePreview();
  if (target === 'abroad') {
    ensureQuickGrantsLoaded().then(() => renderGrants5Grid());
    if (!state.abroadLoaded) {
      state.abroadLoaded = true;
      fetchWorld(1);
    }
  }
  if (target === 'sheet') renderSheet();
  updateCounters();
  window.scrollTo({ top: 0 });

  const activeSec = $('#screen-' + target);
  if (activeSec && !prefersReducedMotion() && typeof activeSec.animate === 'function') {
    const anim = activeSec.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 220, easing: ANIM_EASE, fill: 'both' },
    );
    anim.finished.then(() => anim.cancel()).catch(() => {});
  }
}

for (const btn of document.querySelectorAll('[data-nav]')) {
  btn.addEventListener('click', () => showScreen(btn.dataset.nav));
}

for (const cell of document.querySelectorAll('#landing-clusters [data-landing-cluster]')) {
  cell.addEventListener('click', () => {
    const cl = Number(cell.dataset.landingCluster) || 1;
    state.cluster = cl;
    updateClusterUI();
    fetchPrograms();
    showScreen('pick');
  });
}

$('#landing-cta-mmt')?.addEventListener('click', () => showScreen('pick'));
$('#landing-cta-abroad')?.addEventListener('click', () => showScreen('abroad'));

// Плавное скрытие верхней мобильной шапки при скролле вниз и возврат при скролле вверх
(() => {
  const mobHeader = $('#mobile-top-header');
  if (!mobHeader) return;
  let lastY = window.scrollY || 0;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || 0;
      const dy = y - lastY;
      if (y <= 32) {
        mobHeader.classList.remove('is-header-hidden');
      } else if (dy > 8 && y > 80) {
        mobHeader.classList.add('is-header-hidden');
      } else if (dy < -6) {
        mobHeader.classList.remove('is-header-hidden');
      }
      lastY = y;
      ticking = false;
    });
  }, { passive: true });
})();

function setupMobileProfileAccordion(barSel, toggleSel, panelSel) {
  const bar = $(barSel);
  const btn = $(toggleSel);
  const panel = $(panelSel);
  if (!bar || !btn || !panel) return;
  bar.addEventListener('click', (e) => {
    if (e.target !== btn && e.target.closest('a, button')) return;
    const open = panel.classList.toggle('is-mobile-open');
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? window.t('mobile_done_btn') : window.t('mobile_edit_btn');
  });
}
setupMobileProfileAccordion('#mmt-mobile-bar', '#mmt-mobile-toggle', '#mmt-profile-panel');
setupMobileProfileAccordion('#abroad-mobile-bar', '#abroad-mobile-toggle', '#abroad-profile-panel');

function updateMobileSummaries() {
  const mmtSum = $('#mmt-mobile-summary');
  if (mmtSum) {
    const cityVal = $('#pick-city')?.value || '';
    const isTj = state.specLang === 'tj';
    const scoreTxt = state.score === null || state.score === undefined
      ? (isTj ? 'Бе хол' : 'Балл не указан')
      : `${state.score} ${isTj ? 'хол' : 'баллов'}`;
    const budgetTxt = state.mmtBudget === 0
      ? (isTj ? 'Танҳо буҷет' : 'Только бюджет')
      : `${isTj ? 'то' : 'до'} ${fmt.format(state.mmtBudget)} TJS`;
    mmtSum.textContent = cityVal
      ? `${scoreTxt} · ${budgetTxt} · ${mmtCityLabel(cityVal)}`
      : `${scoreTxt} · ${budgetTxt}`;
  }
  const abSum = $('#abroad-mobile-summary');
  if (abSum) {
    const bTxt = state.abroadBudget >= 60000
      ? window.t('ab_bud_any')
      : (state.abroadBudget === 0
        ? '$0'
        : `${isTj ? 'то' : 'до'} $${usd.format(state.abroadBudget)} (≈ ${fmt.format(Math.round(state.abroadBudget * USD_TO_TJS))} TJS)`);
    const fundKey = state.abroadFunding === 'gov' ? 'ab_fund_gov_short'
      : state.abroadFunding === 'uni' ? 'ab_fund_uni_short'
      : state.abroadFunding === 'contract' ? 'ab_fund_contract'
      : 'ab_fund_all';
    abSum.textContent = `${bTxt} · ${window.t(fundKey)}`;
  }
}

// ---------- Поиск в шапке (опционально) ----------
const searchToggle = $('#search-toggle');
const searchRow = $('#search-row');
const globalSearch = $('#global-search');

if (searchToggle && searchRow && globalSearch) {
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
}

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
globalSearch?.addEventListener('input', onSearchInput);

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

// ---------- Компонент точного ввода (Stepper Input + Press-and-Hold + Presets + 60fps Debounce) ----------
function formatStepperVal(val, decimals) {
  if (decimals === 0) return String(Math.round(val));
  const fixed2 = Number(val.toFixed(2));
  const str = Number.isInteger(fixed2 * 10) ? fixed2.toFixed(1) : String(fixed2);
  return str.replace('.', ',');
}

function createStepperController({ containerSel, presetSel, min, max, step, decimals = 0, allowEmpty = false, getValue, onChange }) {
  const wrap = $(containerSel);
  if (!wrap) return { sync: () => {} };
  const input = wrap.querySelector('.stepper-input');
  const decBtn = wrap.querySelector('.stepper-dec');
  const incBtn = wrap.querySelector('.stepper-inc');
  const presets = presetSel ? Array.from(document.querySelectorAll(`${presetSel} .preset-chip`)) : [];

  function syncPresets(val) {
    for (const btn of presets) {
      const rawP = btn.dataset.preset;
      if (rawP === '') {
        btn.setAttribute('aria-pressed', String(val === null || val === undefined || val === ''));
      } else {
        const pv = Number(rawP);
        btn.setAttribute('aria-pressed', String(val !== null && val !== undefined && Math.abs(pv - Number(val)) < 1e-6));
      }
    }
  }

  function sync(val, updateInput = true) {
    if (updateInput && input) {
      input.value = (val === null || val === undefined || val === '') ? '' : formatStepperVal(val, decimals);
    }
    syncPresets(val);
  }

  function stepBy(delta) {
    const curVal = getValue();
    const cur = (curVal === null || curVal === undefined) ? Math.round((min + max) / 2) : curVal;
    const raw = cur + delta;
    const rounded = decimals > 0 ? Math.round(raw * 100) / 100 : Math.round(raw);
    const next = clamp(rounded, min, max);
    if (next === curVal) return;
    sync(next, true);
    onChange(next);
  }

  function bindHold(btn, delta) {
    if (!btn) return;
    let holdTimer = null;
    let repeatTimer = null;
    const stop = () => {
      clearTimeout(holdTimer);
      clearInterval(repeatTimer);
      holdTimer = null;
      repeatTimer = null;
    };
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      stepBy(delta);
      holdTimer = setTimeout(() => {
        repeatTimer = setInterval(() => stepBy(delta), 70);
      }, 350);
    });
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('blur', stop);
  }

  bindHold(decBtn, -step);
  bindHold(incBtn, step);

  if (input) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepBy(step);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepBy(-step);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        input.blur();
      }
    });

    input.addEventListener('input', () => {
      const raw = input.value.replace(',', '.').replace(/\s+/g, '').trim();
      if (raw === '') {
        if (allowEmpty) {
          syncPresets(null);
          onChange(null);
        }
        return;
      }
      if (raw === '.' || raw.endsWith('.')) return;
      const num = Number(raw);
      if (!Number.isFinite(num)) return;
      if (num >= min && num <= max) {
        const clean = decimals > 0 ? Math.round(num * 100) / 100 : Math.round(num);
        syncPresets(clean);
        onChange(clean);
      }
    });

    input.addEventListener('blur', () => {
      const raw = input.value.replace(',', '.').replace(/\s+/g, '').trim();
      if (raw === '' && allowEmpty) {
        sync(null, true);
        onChange(null);
        return;
      }
      const num = Number(raw);
      const next = raw !== '' && Number.isFinite(num)
        ? clamp(decimals > 0 ? Math.round(num * 100) / 100 : Math.round(num), min, max)
        : getValue();
      sync(next, true);
      onChange(next);
    });
  }

  for (const btn of presets) {
    btn.addEventListener('click', () => {
      const rawP = btn.dataset.preset;
      if (rawP === '' && allowEmpty) {
        sync(null, true);
        onChange(null);
        return;
      }
      const val = clamp(Number(rawP), min, max);
      sync(val, true);
      onChange(val);
    });
  }

  sync(getValue(), true);
  return { sync };
}

function makeSmoothScheduler(wrapSel, fn, delay = 120) {
  let timer = null;
  let rafId = null;
  return () => {
    const wrap = $(wrapSel);
    if (wrap) wrap.classList.add('is-updating');
    clearTimeout(timer);
    if (rafId) cancelAnimationFrame(rafId);
    timer = setTimeout(() => {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        fn();
        if (wrap) wrap.classList.remove('is-updating');
      });
    }, delay);
  };
}

const schedulePickRender = makeSmoothScheduler('#screen-pick .results-wrap', () => renderPickList({ animate: false }), 120);
const scheduleWorldRender = makeSmoothScheduler('#screen-abroad .results-wrap', () => {
  if (state.abroadLoaded) fetchWorld(1, false, { animate: false });
}, 120);

// ---------- Профиль абитуриента (ММТ) ----------
const pickSearchInput = $('#pick-search');

const mmtScoreStepper = createStepperController({
  containerSel: '#stepper-mmt-score',
  presetSel: '#pick-score-presets',
  min: 0,
  max: 500,
  step: 5,
  decimals: 0,
  allowEmpty: true,
  getValue: () => state.score,
  onChange: (v) => {
    state.score = v;
    sessionMetrics.changedProfile = true;
    schedulePickRender();
    scheduleScoreTrack(v);
  },
});

const mmtBudgetStepper = createStepperController({
  containerSel: '#stepper-mmt-budget',
  presetSel: '#pick-budget-presets',
  min: 0,
  max: 10000,
  step: 500,
  decimals: 0,
  getValue: () => state.mmtBudget,
  onChange: (v) => {
    state.mmtBudget = v;
    state.mmtShowOverBudget = false;
    sessionMetrics.changedProfile = true;
    schedulePickRender();
  },
});

if (pickSearchInput) {
  pickSearchInput.addEventListener('input', () => {
    state.pickShown = PAGE_SIZE;
    schedulePickRender();
    scheduleSearchTrack('mmt', pickSearchInput.value.trim());
  });
}

function updateClusterUI() {
  for (const b of document.querySelectorAll('#cluster-row .cluster-btn, #mmt-mobile-cluster-strip .mq-pill')) {
    b.setAttribute('aria-checked', String(Number(b.dataset.cluster) === state.cluster));
  }
  const key = `cl_${state.cluster}_${state.level === 'Колледж' ? 'b' : 'a'}`;
  $('#cluster-subjects').textContent = `${window.t('exams_prefix')}: ${window.t(key)}`;
}
for (const b of document.querySelectorAll('#cluster-row .cluster-btn, #mmt-mobile-cluster-strip .mq-pill')) {
  b.addEventListener('click', () => {
    state.cluster = Number(b.dataset.cluster);
    state.pickShown = PAGE_SIZE;
    updateClusterUI();
    fetchPrograms();
  });
}

for (const b of document.querySelectorAll('#pick-level-switch .seg-opt')) {
  b.addEventListener('click', () => {
    state.level = b.dataset.level || '';
    for (const x of document.querySelectorAll('#pick-level-switch .seg-opt')) x.setAttribute('aria-checked', String(x === b));
    state.pickShown = PAGE_SIZE;
    updateClusterUI();
    renderPickList();
  });
}

for (const b of document.querySelectorAll('#pick-tuition-switch .seg-opt')) {
  b.addEventListener('click', () => {
    state.tuitionFilter = b.dataset.tuition || '';
    for (const x of document.querySelectorAll('#pick-tuition-switch .seg-opt')) x.setAttribute('aria-checked', String(x === b));
    state.pickShown = PAGE_SIZE;
    renderPickList();
  });
}

$('#pick-over-budget-btn')?.addEventListener('click', () => {
  state.mmtShowOverBudget = !state.mmtShowOverBudget;
  state.pickShown = PAGE_SIZE;
  renderPickList();
});

function resetMmtFilters() {
  state.score = 185;
  state.mmtBudget = 5000;
  state.mmtShowOverBudget = false;
  state.level = '';
  state.tuitionFilter = '';
  mmtScoreStepper.sync(state.score, true);
  mmtBudgetStepper.sync(state.mmtBudget, true);
  if (pickSearchInput) pickSearchInput.value = '';
  if (globalSearch) globalSearch.value = '';
  const cityHidden = $('#pick-city');
  if (cityHidden) cityHidden.value = '';
  const cityVal = $('#cselect-city .cselect-val');
  if (cityVal) cityVal.textContent = window.t('opt_all_cities');
  for (const li of document.querySelectorAll('#cselect-city .cselect-opt')) {
    const isAll = (li.dataset.value || '') === '';
    li.classList.toggle('is-selected', isAll);
    li.setAttribute('aria-selected', String(isAll));
  }
  for (const x of document.querySelectorAll('#pick-level-switch .seg-opt')) {
    x.setAttribute('aria-checked', String((x.dataset.level || '') === ''));
  }
  for (const x of document.querySelectorAll('#pick-tuition-switch .seg-opt')) {
    x.setAttribute('aria-checked', String((x.dataset.tuition || '') === ''));
  }
  state.pickShown = PAGE_SIZE;
  updateClusterUI();
  renderPickList();
}

$('#mmt-reset-profile')?.addEventListener('click', resetMmtFilters);

initCustomSelect($('#cselect-city'), () => {
  state.pickShown = PAGE_SIZE;
  renderPickList();
});
initCustomSelect($('#cselect-ag-region'));

async function fetchPrograms() {
  const myId = ++state.pickFetchId;
  // Подгружаем расширенные метаданные (адрес, сайт, телефон) из API для выбранного кластера
  const params = new URLSearchParams({
    cluster: String(state.cluster),
    level: state.level || 'ВУЗ',
    score: String(state.score),
  });
  try {
    const r = await fetch('/api/specialties?' + params);
    const data = await r.json();
    if (myId !== state.pickFetchId) return;
    if (r.ok && Array.isArray(data.results)) {
      const apiMap = new Map();
      for (const item of data.results) apiMap.set(Number(item.combo_id), item);
      state.pickData = { results: data.results, apiMap };
    }
  } catch { /* работаем напрямую с mmt_ml.json */ }
  state.pickShown = PAGE_SIZE;
  renderPickList();
}

async function loadMmtMl() {
  try {
    const r = await fetch('/data/mmt_ml.json?v=72');
    if (!r.ok) return;
    const rows = await r.json();
    if (!Array.isArray(rows)) return;
    state.mmtAllRows = rows;
    const map = new Map();
    for (const item of rows) map.set(Number(item.combo_id), item);
    state.mmtMlMap = map;
    renderPickList();
  } catch { /* fallback */ }
}

const UI_STRINGS = {
  ru: {
    seats: 'Мест',
    budget: 'Бюджет',
    contract: 'Договор',
    detail: 'Подробнее',
    addSheet: '+ В избранное',
    inSheet: 'В избранном',
    removeSheet: 'Убрать из избранного',
    addMmt12: '+ В шпаргалку',
    inMmt12: 'В шпаргалке ✓',
    removeMmt12: 'Убрать из шпаргалки',
    highChance: 'Высокий шанс',
    midChance: 'Средний шанс',
    highComp: 'Высокий конкурс',
    comp: 'Конкурс',
    pts: 'б.',
    cluster: 'Кластер',
    cutoffLabel: 'Ориентировочный балл',
    levelVuz: 'ВУЗ',
    levelCol: 'Колледж',
    priceBudget: 'Бюджет · 0 сомони/год',
    basisLabel: 'Основа',
    planLabel: 'План приёма',
    compMlLabel: 'Индекс конкурса (ML)',
    personalLabel: 'Персональный расчёт',
    savedNav: 'Избранные вузы мира',
    savedMobile: 'Избранное',
    savedTitle: 'Избранные вузы мира',
    savedSub: 'Твой личный шорт-лист мировых университетов для сравнения и отправки родителям.',
    filterAll: 'Все',
    filterTj: 'Таджикистан',
    filterAbroad: 'Мировые вузы',
    badgeTj: 'Таджикистан · НТЦ',
    badgeAbroad: 'Мировые вузы',
    clearBtn: 'Очистить',
    removeBtn: 'Убрать',
    emptySavedAll: 'Пока нет избранных вузов мира: добавь интересные университеты из каталога.',
    emptySavedTj: 'В разделе Таджикистан (НТЦ) используй «Конструктор 12 комбинаций НТЦ».',
    emptySavedAbroad: 'Пока нет избранных вузов мира: добавь интересные университеты из каталога.',
    addTjCta: '+ Подобрать в Таджикистане (НТЦ)',
    addAbroadCta: '+ Подобрать мировые вузы',
  },
  tj: {
    seats: 'Ҷойҳо',
    budget: 'Буҷет',
    contract: 'Шартнома',
    detail: 'Муфассал',
    addSheet: '+ Ба интихобшуда',
    inSheet: 'Дар интихобшуда',
    removeSheet: 'Аз интихобшуда гирифтан',
    addMmt12: '+ Ба ёддошт',
    inMmt12: 'Дар ёддошт ✓',
    removeMmt12: 'Аз ёддошт гирифтан',
    highChance: 'Имкони баланд',
    midChance: 'Имкони миёна',
    highComp: 'Озмуни баланд',
    comp: 'Озмун',
    pts: 'хол',
    cluster: 'Кластер',
    cutoffLabel: 'Холи гузариши тахминӣ (ML)',
    levelVuz: 'Донишгоҳ',
    levelCol: 'Коллеҷ',
    priceBudget: 'Буҷет · 0 сомонӣ/сол',
    basisLabel: 'Асоси таҳсил',
    planLabel: 'Нақшаи қабул',
    compMlLabel: 'Индекси озмун (ML)',
    personalLabel: 'Ҳисоби шахсӣ',
    savedNav: 'Донишгоҳҳои интихобшудаи ҷаҳон',
    savedMobile: 'Интихоб',
    savedTitle: 'Донишгоҳҳои интихобшудаи ҷаҳон',
    savedSub: 'Рӯйхати шахсии донишгоҳҳои ҷаҳон барои муқоиса ва фиристодан ба волидайн.',
    filterAll: 'Ҳама',
    filterTj: 'Тоҷикистон',
    filterAbroad: 'Донишгоҳҳои ҷаҳон',
    badgeTj: 'Тоҷикистон · ММТ',
    badgeAbroad: 'Донишгоҳҳои ҷаҳон',
    clearBtn: 'Тоза кардан',
    removeBtn: 'Нест кардан',
    emptySavedAll: 'Ҳоло донишгоҳҳои интихобшуда нестанд: донишгоҳҳои ҷолибро аз феҳрист илова кун.',
    emptySavedTj: 'Барои Тоҷикистон (ММТ) «Созандаи 12 ихтисоси ММТ»-ро истифода бар.',
    emptySavedAbroad: 'Ҳоло донишгоҳҳои интихобшуда нестанд: донишгоҳҳои ҷолибро аз феҳрист илова кун.',
    addTjCta: '+ Интихоб дар Тоҷикистон (ММТ)',
    addAbroadCta: '+ Интихоби донишгоҳҳои ҷаҳон',
  },
};

function uiT(key) {
  return (UI_STRINGS[state.specLang] || UI_STRINGS.ru)[key] || UI_STRINGS.ru[key] || '';
}

function mmtCityLabel(city) {
  if (!city) return '';
  return state.specLang === 'tj' ? city : cityRu(city);
}

function mmtLevelLabel(level) {
  if (level === 'Колледж') return uiT('levelCol');
  return uiT('levelVuz');
}

function mmtSpecName(r) {
  if (!r) return '';
  return state.specLang === 'tj'
    ? (r.name_tj || r.specialty || r.name_ru || '')
    : (r.name_ru || r.specialty || r.name_tj || '');
}

function updateSpecLangUI() {
  for (const btn of document.querySelectorAll('[data-spec-lang]')) {
    btn.setAttribute('aria-checked', String(btn.dataset.specLang === state.specLang));
  }
}

function setSpecLang(lang) {
  state.specLang = lang === 'tj' ? 'tj' : 'ru';
  try { localStorage.setItem(SPEC_LANG_KEY, state.specLang); } catch { /* ignore */ }
  window.applyI18n?.(state.specLang);
  updateSpecLangUI();
  updateClusterUI();
  updateAbroadProfileUI();
  updateGrantsVerifiedLine();
  updateCounters();
  renderPickList({ animate: false });
  renderHomeLivePreview();
  if (state.mmtBuilder12) renderMmt12Builder();
  renderGrants5Grid();
  if (state.abroadLoaded) fetchWorld(1, false, { animate: false });
  if (state.screen === 'sheet') renderSheet();
  if (typeof renderShparDrawer === 'function') renderShparDrawer();
  const moreBtn = $('#mmt-more-filters-btn');
  const moreLbl = moreBtn?.querySelector('.mmt-more-filters-label');
  if (moreBtn && moreLbl) {
    const isOpen = moreBtn.getAttribute('aria-expanded') === 'true';
    moreLbl.textContent = window.t(isOpen ? 'mmt_less_filters' : 'mmt_more_filters');
  }
}

$('#mmt-more-filters-btn')?.addEventListener('click', () => {
  const panel = $('#mmt-profile-panel');
  const btn = $('#mmt-more-filters-btn');
  if (!panel || !btn) return;
  const nextOpen = !panel.classList.contains('is-extra-open');
  panel.classList.toggle('is-extra-open', nextOpen);
  btn.setAttribute('aria-expanded', String(nextOpen));
  const lbl = btn.querySelector('.mmt-more-filters-label');
  if (lbl) lbl.textContent = window.t(nextOpen ? 'mmt_less_filters' : 'mmt_more_filters');
});

for (const btn of document.querySelectorAll('[data-spec-lang]')) {
  btn.addEventListener('click', () => setSpecLang(btn.dataset.specLang));
}

function getMmtMl(r) {
  if (!r || !state.mmtMlMap.size) return null;
  return state.mmtMlMap.get(Number(r.combo_id)) || null;
}

function getMmtCompIndex(r) {
  const ml = getMmtMl(r);
  const raw = ml?.competition_index ?? r.competition_index ?? 0.45;
  const base = Number.isFinite(Number(raw)) ? Number(raw) : 0.45;
  if (state.mmtMode === 'second_chance') {
    return clamp(base * 0.75, 0.08, 0.85);
  }
  return base;
}

function getMmtCutoff(r) {
  const ml = getMmtMl(r);
  const c = ml?.estimated_cutoff_score ?? r.estimated_cutoff_score;
  let base;
  if (c !== null && c !== undefined && Number.isFinite(Number(c))) {
    base = Math.round(Number(c));
  } else {
    const compIdx = ml?.competition_index ?? r.competition_index ?? 0.45;
    base = Math.round(150 + compIdx * 310);
  }
  if (state.mmtMode === 'second_chance') {
    return Math.max(110, Math.round(base * 0.88));
  }
  return base;
}

function hasEnteredMmtScore() {
  return state.score !== null && state.score !== undefined && state.score !== '' && Number.isFinite(Number(state.score)) && Number(state.score) >= 0;
}

function calcPersonalMmtChance(r) {
  const compIdx = getMmtCompIndex(r);
  if (!hasEnteredMmtScore()) {
    return Math.round(clamp((1 - compIdx) * 100, 5, 94));
  }
  const cutoff = getMmtCutoff(r);
  const diff = Number(state.score) - cutoff;
  // Логистическая функция вероятности поступления от (user_score - estimated_cutoff_score)
  const scale = r.tuition_type === 'budget' ? 34 : 40;
  const prob = 1 / (1 + Math.exp(-diff / scale));
  return Math.round(clamp(prob * 100, 3, 97));
}

function mmtStatusBadge(pct, r = null) {
  const isTj = state.specLang === 'tj';
  const ptsUnit = isTj ? 'х.' : 'б.';
  const realPrev = r?.passing_score_2025;
  const hasRealPrev = realPrev !== null && realPrev !== undefined && Number.isFinite(Number(realPrev));
  const cutoff = hasRealPrev
    ? (state.mmtMode === 'second_chance' ? Math.max(110, Math.round(Number(realPrev) * 0.88)) : Math.round(Number(realPrev)))
    : getMmtCutoff(r);
  const scorePrefix = hasRealPrev ? '' : '~';

  if (hasEnteredMmtScore()) {
    const scorePct = Number.isFinite(Number(pct)) ? Number(pct) : calcPersonalMmtChance(r);
    if (scorePct >= 68) {
      return {
        text: isTj ? `Имкони баланд · ${scorePrefix}${cutoff} ${ptsUnit}` : `Высокий шанс · ${scorePrefix}${cutoff} ${ptsUnit}`,
        type: 'high_chance',
      };
    }
    if (scorePct >= 40) {
      return {
        text: isTj ? `Имкони миёна · ${scorePrefix}${cutoff} ${ptsUnit}` : `Средний шанс · ${scorePrefix}${cutoff} ${ptsUnit}`,
        type: 'medium_comp',
      };
    }
    return {
      text: isTj ? `Озмун баланд · ${scorePrefix}${cutoff} ${ptsUnit}` : `Конкурс высокий · ${scorePrefix}${cutoff} ${ptsUnit}`,
      type: 'high_risk',
    };
  }

  const compIdx = getMmtCompIndex(r);
  const compWord = compIdx >= 0.62 ? window.t('comp_high') : compIdx >= 0.37 ? window.t('comp_mid') : window.t('comp_low');
  return {
    text: isTj
      ? `Тахминан ${scorePrefix}${cutoff} ${ptsUnit} · ${compWord}`
      : `Ориентир ${scorePrefix}${cutoff} ${ptsUnit} · ${compWord}`,
    type: 'neutral',
  };
}

async function ensureSecondChanceLoaded() {
  if (state.mmtSecondChanceRows.length) return state.mmtSecondChanceRows;
  try {
    const res = await fetch('/data/mmt_second_chance.json?v=20261212_v8pt');
    if (res.ok) {
      const data = await res.json();
      const rows = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      state.mmtSecondChanceRows = rows.map((row) => {
        const ml = state.mmtMlMap.get(Number(row.combo_id));
        return ml ? { ...ml, ...row } : row;
      });
    }
  } catch { /* fallback to mmtAllRows */ }
  return state.mmtSecondChanceRows;
}

for (const btn of document.querySelectorAll('#mmt-mode-switch [data-mmt-mode]')) {
  btn.addEventListener('click', async () => {
    const mode = btn.dataset.mmtMode === 'second_chance' ? 'second_chance' : 'main';
    state.mmtMode = mode;
    for (const b of document.querySelectorAll('#mmt-mode-switch [data-mmt-mode]')) {
      b.setAttribute('aria-checked', String(b.dataset.mmtMode === mode));
    }
    const modeHint = $('#mmt-mode-hint');
    if (modeHint) modeHint.hidden = mode !== 'second_chance';
    if (mode === 'second_chance') {
      await ensureSecondChanceLoaded();
    }
    state.pickShown = PAGE_SIZE;
    renderPickList({ animate: true });
  });
}

function mmtStudyFormRu(r) {
  const raw = (r?.study_form || '').trim();
  if (state.specLang === 'tj') {
    return raw ? (raw.charAt(0).toUpperCase() + raw.slice(1)) : 'Рӯзона';
  }
  return STUDY_FORM_LABELS[raw] || raw || 'Очная';
}

function mmtPlacesCount(r) {
  const val = r?.total_places ?? r?.vacant_seats;
  return (val !== null && val !== undefined) ? Number(val) : null;
}

function getMergedMmtRows({ ignoreCluster = false } = {}) {
  const apiMap = state.pickData?.apiMap || new Map();
  const base = (state.mmtMode === 'second_chance' && state.mmtSecondChanceRows.length)
    ? state.mmtSecondChanceRows
    : (state.mmtAllRows.length ? state.mmtAllRows : (state.pickData?.results || []));
  const cityVal = $('#pick-city')?.value || '';

  return base
    .filter((r) => {
      if (!ignoreCluster && Number(r.cluster) !== Number(state.cluster)) return false;
      if (state.level && (r.level || '') !== state.level) return false;
      if (cityVal && (r.city || '') !== cityVal) return false;
      if (state.tuitionFilter && (r.tuition_type || '') !== state.tuitionFilter) return false;
      return true;
    })
    .map((r) => {
      const extra = apiMap.get(Number(r.combo_id));
      return extra
        ? {
            ...r,
            ...extra,
            name_tj: r.name_tj || r.specialty,
            name_ru: r.name_ru || r.specialty,
            estimated_cutoff_score: r.estimated_cutoff_score,
            search_tags: r.search_tags,
            competition_index: r.competition_index,
            chance_score: r.chance_score,
            total_places: r.total_places ?? r.vacant_seats,
            similar_programs: r.similar_programs,
          }
        : r;
    });
}

function filteredPick() {
  const qRaw = [pickSearchInput?.value.trim() || '', globalSearch?.value.trim() || ''].filter(Boolean).join(' ').trim();
  const q = qRaw.toLowerCase();
  // Поиск строго уважает активный кластер (не подмешиваем чужие кластеры)
  const rows = getMergedMmtRows({ ignoreCluster: false });

  let candidates = rows;
  const relevanceMap = new Map();

  if (q) {
    // 1. Интент «бюджет / бесплатно / грант / ройгон»
    const wantsBudget = BUDGET_INTENT_RX.test(q);
    let qClean = wantsBudget ? q.replace(BUDGET_INTENT_RX, ' ').replace(/\s+/g, ' ').trim() : q;

    // 2. Интент города Таджикистана (проверяем строго поле r.city)
    let targetCity = null;
    if (qClean) {
      const qWords = qClean.split(/\s+/).filter(Boolean);
      const remainWords = [];
      for (const w of qWords) {
        const hit = TJ_CITY_INTENTS.find((c) => c.stems.some((st) => w.startsWith(st)));
        if (hit && !targetCity) {
          targetCity = hit.city;
        } else {
          remainWords.push(w);
        }
      }
      qClean = remainWords.join(' ').trim();
    }

    const { tokenGroups, directBoostTerms, isHumanMed } = expandSearchQuery(qClean);
    const wantsIt = /программ|айти|\bit\b|барнома|компютер|информат/i.test(qClean);
    const wantsEcon = /эконом|иқтисод|econom/i.test(qClean);
    const qNorm = normalizeTjStems(qClean);

    const directMatches = [];
    const poolRows = rows.filter((r) => {
      if (wantsBudget && r.tuition_type !== 'budget') return false;
      if (targetCity && (r.city || '') !== targetCity) return false;
      // В Кластере 05 не вырезаем ветеринарную медицину и фармацию, если пользователь ищет «медицина / тиб»
      if (isHumanMed && Number(state.cluster) !== 5 && VET_EXCLUDE_RX.test(`${r.specialty || ''} ${r.university || ''}`)) return false;
      return true;
    });

    if (!tokenGroups.length) {
      // Чистый запрос по городу и/или бюджету (например «Душанбе», «бесплатно», «грант»)
      for (const r of poolRows) {
        const rel = 90 + (r.level === 'ВУЗ' ? 8 : 0) + (r.tuition_type === 'budget' ? 6 : 0);
        relevanceMap.set(Number(r.combo_id), rel);
        directMatches.push(r);
      }
    } else {
      for (const r of poolRows) {
        const b = getShortTjUni(r.university);
        const specLow = `${r.name_tj || r.specialty || ''} ${r.name_ru || ''}`.toLowerCase();
        const uniLow = (r.university || '').toLowerCase();
        const hayRaw = `${specLow} ${r.search_tags || ''} ${uniLow} ${b.short} ${b.aliases} ${r.city || ''} ${cityRu(r.city)} ${r.code || ''}`.toLowerCase();
        const hayNorm = normalizeTjStems(hayRaw);

        const allGroupsMatch = tokenGroups.every((alts) =>
          alts.some((term) => matchTermInText(hayRaw, term) || matchTermInText(hayNorm, term)),
        );

        if (allGroupsMatch) {
          let rel = 80;
          if (qClean && (matchTermInText(hayRaw, qClean) || matchTermInText(hayNorm, qNorm))) rel += 35;
          if (qClean && (matchTermInText(uniLow, qClean) || matchTermInText(normalizeTjStems(uniLow), qNorm))) rel += 28;

          let specHits = 0;
          for (const bt of directBoostTerms) {
            if (matchTermInText(specLow, bt)) specHits++;
          }
          if (specHits > 0) rel += 26 + Math.min(24, specHits * 10);

          // Если искали экономику без IT — не поднимаем IT-обработку данных выше чистой экономики
          if (wantsEcon && !wantsIt && /таъмини барномав/i.test(specLow)) rel -= 28;
          // Если искали медицину — поднимаем лечебное дело/фармацию/биотехнологию выше медтехники и ветеринарии
          if (isHumanMed && /техника ва таҷҳизот/i.test(specLow)) rel -= 22;
          if (isHumanMed && /лечеб|стомат|педиатр|фармац|дорусоз|биотехнолог/i.test(specLow)) rel += 18;
          if (r.level === 'ВУЗ') rel += 5;

          relevanceMap.set(Number(r.combo_id), rel);
          directMatches.push(r);
        }
      }

      // Триграммный fallback включаем ТОЛЬКО если не найдено ни одного точного совпадения по словам
      if (directMatches.length === 0 && qClean.length >= 4) {
        for (const r of poolRows) {
          const tri = trigramScore(qClean, `${r.name_ru || ''} ${r.specialty} ${r.university}`);
          if (tri >= 0.36) {
            relevanceMap.set(Number(r.combo_id), Math.round(tri * 60));
            directMatches.push(r);
          }
        }
      }
    }

    // Расширяем выдачу ближайшими программами из ML-графа только внутри того же кластера
    if (directMatches.length > 0 && directMatches.length < 5 && !wantsBudget && !targetCity && !isHumanMed) {
      for (const m of directMatches.slice(0, 3)) {
        const ml = getMmtMl(m);
        for (const s of (ml?.similar_programs || [])) {
          const sid = Number(s.combo_id);
          if (!relevanceMap.has(sid)) {
            relevanceMap.set(sid, Math.max(18, Math.round((s.similarity_pct || 50) * 0.4)));
          }
        }
      }
    }

    candidates = rows.filter((r) => relevanceMap.has(Number(r.combo_id)));
  }

  let overBudgetCount = 0;
  const withinBudget = [];
  const overBudget = [];

  for (const r of candidates) {
    const isBudget = r.tuition_type === 'budget';
    const price = Number(r.price_tjs || 0);
    const isOver = state.mmtBudget === 0 ? !isBudget : (!isBudget && price > state.mmtBudget);
    if (isOver) {
      overBudgetCount++;
      overBudget.push(r);
    } else {
      withinBudget.push(r);
    }
  }

  const finalRows = state.mmtShowOverBudget ? [...withinBudget, ...overBudget] : withinBudget;
  finalRows.sort((a, b) => {
    const ra = relevanceMap.get(Number(a.combo_id)) || 0;
    const rb = relevanceMap.get(Number(b.combo_id)) || 0;
    if (Math.abs(rb - ra) >= 12) return rb - ra;
    const pa = calcPersonalMmtChance(a);
    const pb = calcPersonalMmtChance(b);
    if (state.mmtMode === 'second_chance') {
      const sa = Number(mmtPlacesCount(a) || 0);
      const sb = Number(mmtPlacesCount(b) || 0);
      return (rb * 1.5 + pb + Math.min(35, sb * 0.4)) - (ra * 1.5 + pa + Math.min(35, sa * 0.4));
    }
    return (rb * 1.5 + pb) - (ra * 1.5 + pa);
  });

  return { items: finalRows, overBudgetCount, isCrossClusterSearch: false, queryText: qRaw };
}

function mmtLangLabel(rawLang) {
  const s = String(rawLang || '').trim().toLowerCase();
  const isTj = state.specLang === 'tj';
  if (!s) return isTj ? 'Тоҷикӣ / русӣ' : 'Таджикский / русский';
  const parts = s.split(/[,/]+/).map((p) => p.trim()).filter(Boolean);
  const mapRu = { 'русӣ': 'Русский', 'тоҷикӣ': 'Таджикский', 'англисӣ': 'Английский', 'ӯзбекӣ': 'Узбекский' };
  const mapTj = { 'русӣ': 'Русӣ', 'тоҷикӣ': 'Тоҷикӣ', 'англисӣ': 'Англисӣ', 'ӯзбекӣ': 'Ӯзбекӣ' };
  const dict = isTj ? mapTj : mapRu;
  return parts.map((p) => dict[p] || (p.charAt(0).toUpperCase() + p.slice(1))).join(', ');
}

function mmtClusterSubjectsShort(cluster) {
  const k = `mmt_cl_subj_${Number(cluster) || 1}`;
  return window.t(k) || '';
}

// Карточка НТЦ: 1) Название + полный вуз и город, 2) Акцентный 2-колоночный блок (Твой шанс | Стоимость и места), 3) Мини-теги и 2 кнопки
function buildCard({ tag, uniReadable, cityName, statusBadge, title, placesLine, price, priceFree, mmtReq, added, onOpen, onToggle, ariaTitle }) {
  const li = el('li', { class: 'ed-card-li' });
  const art = el('article', { class: 'ed-card ed-card-mmt mmt-clean-card' });

  // 1. Верх карточки: крупное название специальности + читаемое название вуза и город
  const head = el('div', { class: 'mmt-card-head' });
  const titleWrap = el('div', { class: 'mmt-card-title-wrap' });
  const titleBtn = el('button', {
    type: 'button',
    class: 'ed-card-title mmt-card-title',
    'aria-label': ariaTitle || title,
  }, title);
  titleBtn.addEventListener('click', onOpen);
  const uniLineText = [uniReadable || tag, cityName].filter(Boolean).join(' · ');
  titleWrap.append(titleBtn, el('div', { class: 'mmt-card-uni' }, uniLineText));
  head.append(titleWrap);

  // 2. Центральный акцентный блок: слева «Твой шанс», справа «Стоимость / Места»
  const highlight = el('div', { class: 'mmt-card-highlight' });

  const chanceCol = el('div', { class: 'mmt-hl-col' });
  chanceCol.append(el('span', { class: 'mmt-hl-label' }, window.t('card_lbl_chance')));
  if (statusBadge && statusBadge.text) {
    const tone = statusBadge.type === 'high_chance'
      ? 'is-ok'
      : (statusBadge.type === 'medium_comp'
        ? 'is-warn'
        : (statusBadge.type === 'high_risk' ? 'is-risk' : 'is-neutral'));
    chanceCol.append(el('span', { class: `mmt-status-pill ${tone}` }, statusBadge.text));
  }

  const priceCol = el('div', { class: 'mmt-hl-col is-price-col' });
  priceCol.append(el('span', { class: 'mmt-hl-label' }, window.t('card_lbl_price')));
  const seatsOnly = String(placesLine || '').split('·')[0].trim();
  const hasSeatsNum = Boolean(seatsOnly && /^\d/.test(seatsOnly));
  const seatsWord = state.specLang === 'tj' ? 'ҷой' : 'мест';
  if (priceFree) {
    const budgetMain = hasSeatsNum ? `${uiT('budget')}: ${seatsOnly} ${seatsWord}` : uiT('budget');
    priceCol.append(
      el('strong', { class: 'mmt-hl-val is-budget tabular-num' }, budgetMain),
      el('span', { class: 'mmt-hl-sub' }, state.specLang === 'tj' ? '0 сомонӣ/сол' : '0 сомони/год'),
    );
  } else {
    priceCol.append(
      el('strong', { class: 'mmt-hl-val tabular-num' }, price),
      el('span', { class: 'mmt-hl-sub tabular-num' }, hasSeatsNum ? `${seatsOnly} ${seatsWord}` : window.t('hero_quota')),
    );
  }

  highlight.append(chanceCol, priceCol);

  // 3. Низ карточки: 2-3 спокойных мини-тега (форма обучения, язык) и 2 кнопки в ряд
  const metaRow = el('div', { class: 'mmt-meta-row' });
  if (mmtReq?.form) {
    const formItem = el('span', { class: 'mmt-meta-item is-form' });
    formItem.append(el('span', {}, mmtReq.form));
    metaRow.append(formItem);
  }
  if (mmtReq?.lang) {
    const langItem = el('span', { class: 'mmt-meta-item is-lang' });
    langItem.append(createMetaIcon('lang'), el('span', {}, mmtReq.lang));
    metaRow.append(langItem);
  }

  const foot = el('footer', { class: 'ed-card-foot mmt-card-foot' });
  const detBtn = el('button', { type: 'button', class: 'ed-link-btn' }, uiT('detail'));
  detBtn.addEventListener('click', onOpen);

  const btn = el('button', {
    type: 'button',
    class: 'ed-link-btn mmt-add-btn' + (added ? ' is-added' : ''),
    'aria-pressed': String(added),
  }, added ? uiT('inMmt12') : uiT('addMmt12'));
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nowIn = onToggle();
    btn.classList.toggle('is-added', nowIn);
    btn.setAttribute('aria-pressed', String(nowIn));
    btn.textContent = nowIn ? uiT('inMmt12') : uiT('addMmt12');
  });

  foot.append(detBtn, btn);
  art.append(head, highlight);
  if (metaRow.childNodes.length) art.append(metaRow);
  art.append(foot);
  li.append(art);
  return li;
}

// Карточка лидера выдачи (честные показатели плана приёма и индекса конкурса без заглушек)
function buildHeroMatchCard({ tag, mlBadge, title, advice, placesLine, compFact, cityFact, clusterFact, siteUrl, price, priceFree, added, onOpen, onToggle }) {
  const card = el('article', { class: 'hero-match-card' });

  const head = el('div', { class: 'hero-head-row' });
  head.append(
    el('span', { class: 'hero-kicker-badge' }, window.t('hero_kicker')),
    el('span', { class: 'hero-uni-name' }, tag),
  );
  if (mlBadge) {
    head.append(el('span', { class: `ml-pill ml-pill-${mlBadge.type}` }, mlBadge.text));
  }

  const h2 = el('h2', { class: 'hero-title' }, title);
  const pAdvice = el('p', { class: 'hero-advice' }, advice);

  const facts = el('div', { class: 'card-facts-grid' });
  const f1 = el('span', { class: 'card-fact' });
  f1.append(el('strong', {}, window.t('hero_seats')), document.createTextNode(placesLine));
  const f2 = el('span', { class: 'card-fact' });
  f2.append(el('strong', {}, window.t('hero_comp')), document.createTextNode(compFact));
  const f3 = el('span', { class: 'card-fact' });
  f3.append(el('strong', {}, window.t('hero_city')), document.createTextNode(cityFact || window.t('tj_country')));
  const f4 = el('span', { class: 'card-fact' });
  if (siteUrl) {
    f4.append(el('a', { class: 'uni-site-link', href: siteUrl, target: '_blank', rel: 'noopener noreferrer' }, window.t('hero_site')));
  } else {
    f4.append(el('strong', {}, window.t('hero_cluster')), document.createTextNode(clusterFact));
  }
  facts.append(f1, f2, f3, f4);

  const foot = el('div', { class: 'hero-foot-row' });
  const priceEl = el('span', { class: 'price' + (priceFree ? ' is-free' : '') }, price);

  const actions = el('div', { class: 'hero-actions' });
  const openBtn = el('button', { type: 'button', class: 'btn-solid btn-small' }, uiT('detail'));
  openBtn.addEventListener('click', onOpen);

  const addBtn = el('button', {
    type: 'button',
    class: 'btn-add' + (added ? ' is-in' : ''),
    'aria-pressed': String(added),
  }, added ? uiT('inMmt12') : uiT('addMmt12'));
  addBtn.addEventListener('click', () => {
    const nowIn = onToggle();
    addBtn.classList.toggle('is-in', nowIn);
    addBtn.setAttribute('aria-pressed', String(nowIn));
    addBtn.textContent = nowIn ? uiT('inMmt12') : uiT('addMmt12');
  });

  actions.append(openBtn, addBtn);
  foot.append(priceEl, actions);

  card.append(head, h2, pAdvice, facts, foot);
  return card;
}

function mmtFacts(r) {
  const ml = getMmtMl(r);
  const nPlaces = mmtPlacesCount(r);
  const formRu = mmtStudyFormRu(r);
  const placesLine = nPlaces !== null
    ? `${fmt.format(nPlaces)} · ${formRu}`
    : `${window.t('hero_quota')} · ${formRu}`;
  const compIdx = getMmtCompIndex(r);
  const compWord = compIdx >= 0.62 ? window.t('comp_high') : compIdx >= 0.37 ? window.t('comp_mid') : window.t('comp_low');
  const compFact = `${Math.round(compIdx * 100)}% (${compWord})`;
  const cityFact = mmtCityLabel(r.city) || r.inst_region || window.t('tj_country');
  const clusterFact = `№${r.cluster} · ${mmtLevelLabel(r.level || 'ВУЗ')}`;
  const siteUrl = r.official_url || null;
  return { placesLine, compFact, cityFact, clusterFact, siteUrl };
}

function abroadFacts(u) {
  const scoreFact = u.min_ielts
    ? `IELTS ${u.min_ielts}+`
    : (u.min_toefl_ibt ? `TOEFL ${u.min_toefl_ibt}+` : window.t('ab_tbd'));
  const seatsFact = hasGrant(u) ? window.t('ab_seats_grant') : window.t('ab_seats_comp');
  const cityFact = formatUniLocation(u, state.specLang) || window.t('ab_tbd');
  const siteUrl = u.official_url || null;
  return { scoreFact, seatsFact, cityFact, siteUrl };
}

function renderPickList({ animate = true } = {}) {
  const list = $('#pick-list');
  const heroSlot = $('#pick-hero-slot');
  const more = $('#pick-more-btn');
  const overBtn = $('#pick-over-budget-btn');
  list.replaceChildren();
  if (heroSlot) heroSlot.replaceChildren();
  if (!state.mmtAllRows.length && !state.pickData) return;

  const { items, overBudgetCount } = filteredPick();
  const userScored = hasEnteredMmtScore();
  const reachableCount = userScored ? items.filter((r) => calcPersonalMmtChance(r) >= 40).length : items.length;

  $('#pick-count').textContent = items.length
    ? formatSpecialtiesCount(items.length)
    : (state.specLang === 'tj' ? '0 ихтисос мувофиқ аст' : 'Подходит 0 специальностей');

  const mmtSummary = $('#mmt-profile-summary');
  if (mmtSummary) {
    if (userScored) {
      if (state.specLang === 'tj') {
        mmtSummary.textContent = `Ба холҳои ту мувофиқ: ${fmt.format(reachableCount)} аз ${fmt.format(items.length)} ихтисос`;
      } else {
        const noun = pluralizeRu(items.length, 'программы', 'программ', 'программ');
        mmtSummary.textContent = `Подходит под твои баллы: ${fmt.format(reachableCount)} из ${fmt.format(items.length)} ${noun}`;
      }
    } else if (state.specLang === 'tj') {
      mmtSummary.textContent = `Дар кластер мавҷуд аст: ${fmt.format(items.length)} ихтисос`;
    } else {
      const noun = pluralizeRu(items.length, 'программа', 'программы', 'программ');
      mmtSummary.textContent = `В кластере найдено: ${fmt.format(items.length)} ${noun}`;
    }
  }
  updateMobileSummaries();

  if (overBtn) {
    if (overBudgetCount > 0) {
      overBtn.hidden = false;
      overBtn.classList.toggle('is-active', state.mmtShowOverBudget);
      if (state.specLang === 'tj') {
        overBtn.textContent = state.mmtShowOverBudget
          ? `Пинҳон кардани вариантҳои гаронтар (${overBudgetCount})`
          : `Нишон додани вариантҳои гаронтар аз буҷа (${overBudgetCount})`;
      } else {
        overBtn.textContent = state.mmtShowOverBudget
          ? `Скрыть варианты дороже бюджета (${overBudgetCount})`
          : `Показать варианты дороже бюджета (${overBudgetCount})`;
      }
    } else {
      overBtn.hidden = true;
    }
  }

  if (!items.length) {
    const li = el('li', { class: 'empty-card-li' });
    const box = el('div', { class: 'uni-card empty-card' });
    box.append(el('p', { class: 'empty-card-text' }, window.t('empty_pick')));
    const resetBtn = el('button', { type: 'button', class: 'btn-solid empty-reset-btn' }, window.t('btn_reset_filters'));
    resetBtn.addEventListener('click', resetMmtFilters);
    box.append(resetBtn);
    li.append(box);
    list.append(li);
    more.hidden = true;
    return;
  }

  items.slice(0, state.pickShown).forEach((r, idx) => {
    const short = getShortTjUni(r.university).short;
    const isBudget = r.tuition_type === 'budget';
    const personalChance = calcPersonalMmtChance(r);
    const cutoff = getMmtCutoff(r);
    const facts = mmtFacts(r);
    const isSpotlight = idx === 0;
    list.append(buildCard({
      tag: r.city ? `${short} · ${mmtCityLabel(r.city)}` : short,
      uniReadable: getReadableTjUni(r.university),
      cityName: facts.cityFact,
      statusBadge: mmtStatusBadge(personalChance, r),
      title: mmtSpecName(r),
      ariaTitle: `${mmtSpecName(r)}, ${getReadableTjUni(r.university)}. ${uiT('detail')}`,
      placesLine: facts.placesLine,
      cluster: r.cluster,
      price: mmtPrice(r),
      priceFree: isBudget,
      mmtReq: {
        subjects: mmtClusterSubjectsShort(r.cluster),
        form: mmtStudyFormRu(r),
        lang: mmtLangLabel(r.language),
        cutoff: r.passing_score_2025 != null ? `${Math.round(Number(r.passing_score_2025))} ${uiT('pts')}` : '',
        price: isBudget ? window.t('mmt_req_budget_zero') : mmtPrice(r),
        isBudget,
      },
      showCutoff: r.passing_score_2025 != null,
      added: inSheet(r.combo_id),
      onOpen: () => openMmtDetail(r),
      onToggle: () => toggleSlot(r),
    }));
  });

  const rest = items.length - state.pickShown;
  more.hidden = rest <= 0;
  if (rest > 0) more.textContent = `${window.t('btn_show_more')} (${rest})`;
  if (animate) staggerReveal(list.children, 16);
}

// ---------- Живой калькулятор ММТ на Главной ----------
function syncHomeToolUI() {
  const inp = $('#home-score-input');
  if (inp && document.activeElement !== inp) {
    inp.value = (state.score !== null && state.score !== undefined && state.score !== '') ? String(state.score) : '';
  }
  for (const b of document.querySelectorAll('#home-score-chips [data-home-score]')) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.homeScore) === Number(state.score)));
  }
  for (const b of document.querySelectorAll('#home-cluster-row [data-home-cluster]')) {
    b.setAttribute('aria-checked', String(Number(b.dataset.homeCluster) === Number(state.cluster)));
  }
}

// ---------- Главная страница: асимметричная Bento-витрина ровно из 3 реальных кампусов ----------
const HOME_BENTO_3 = [
  {
    id: 'tnu',
    featured: true,
    target: 'pick',
    nameRu: 'ТНУ',
    nameTj: 'ДМТ',
    city: 'Dushanbe',
    country: 'Tajikistan',
    country_code: 'TJ',
    locSuffixRu: 'Бюджет и договор',
    locSuffixTj: 'Буҷет ва шартнома',
    badgeRu: 'Бюджет',
    badgeTj: 'Буҷет',
    monogram: 'ТНУ',
    domain: 'tnu.tj',
    photo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tajik%20National%20University%20(Main%20Building).jpg?width=800',
    altRu: 'Главный корпус Таджикского национального университета в Душанбе',
    altTj: 'Бинои асосии Донишгоҳи миллии Тоҷикистон дар Душанбе',
    searchQuery: 'ТНУ',
  },
  {
    id: 'mit',
    featured: false,
    target: 'abroad',
    name: 'Massachusetts Institute of Technology',
    nameRu: 'MIT',
    nameTj: 'MIT',
    city: 'Cambridge',
    country: 'United States',
    country_code: 'US',
    badgeRu: 'Грант 100%',
    badgeTj: 'Грант 100%',
    monogram: 'MIT',
    domain: 'web.mit.edu',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/MIT%202023%20red%20logo.svg?width=160',
    photo: 'https://commons.wikimedia.org/wiki/Special:FilePath/MIT%20Dome%20night1%20Edit.jpg?width=800',
    altRu: 'Главный купол кампуса MIT в Кембридже (Массачусетс), США',
    altTj: 'Гунбази асосии кампуси MIT дар Кембриҷ (Массачусетс), ИМА',
    searchQuery: 'Massachusetts Institute of Technology',
  },
  {
    id: 'tsinghua',
    featured: false,
    target: 'abroad',
    name: 'Tsinghua University',
    nameRu: 'Tsinghua',
    nameTj: 'Tsinghua',
    city: 'Beijing',
    country: 'China',
    country_code: 'CN',
    badgeRu: 'Грант',
    badgeTj: 'Грант',
    monogram: 'TH',
    domain: 'tsinghua.edu.cn',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tsinghua_University_Logo.svg?width=120',
    photo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Thu%20gate.JPG?width=800',
    altRu: 'Исторические ворота кампуса Tsinghua University в Пекине, Китай',
    altTj: 'Дарвозаи таърихии кампуси Tsinghua University дар Пекин, Чин',
    searchQuery: 'Tsinghua University',
  },
];

let worldLoadPromise = null;
async function ensureWorldMlDataLoaded() {
  if (state.worldMlData) return state.worldMlData;
  if (!worldLoadPromise) {
    worldLoadPromise = (async () => {
      const [r, metaResp] = await Promise.all([
        fetch('/data/world_ml.json?v=20261213_visual6'),
        fetch('/data/grants_meta.json?v=20261209_monitor').catch(() => null),
      ]);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rawWorld = await r.json();
      state.worldMlData = Array.isArray(rawWorld) ? rawWorld.filter((u) => !isNonEducationalJunk(u)) : [];
      if (metaResp && metaResp.ok) {
        const meta = await metaResp.json().catch(() => null);
        if (meta?.last_verified_at) state.grantsVerifiedAt = String(meta.last_verified_at);
      }
      if (!state.grantsVerifiedAt) {
        const sample = state.worldMlData.find((x) => x.grants_verified_at);
        if (sample?.grants_verified_at) state.grantsVerifiedAt = String(sample.grants_verified_at);
      }
      return state.worldMlData;
    })().finally(() => {
      worldLoadPromise = null;
    });
  }
  return worldLoadPromise;
}

function buildHomeBentoCard(item) {
  const isTj = state.specLang === 'tj';
  const title = isTj ? item.nameTj : item.nameRu;
  const baseLoc = formatUniLocation(item, state.specLang);
  const suffix = isTj ? item.locSuffixTj : item.locSuffixRu;
  const loc = suffix ? `${baseLoc} · ${suffix}` : baseLoc;
  const badgeText = isTj ? item.badgeTj : item.badgeRu;
  const altText = isTj ? item.altTj : item.altRu;

  const li = el('li', { class: 'hb-card-li' + (item.featured ? ' is-featured' : '') });
  const btn = el('button', {
    type: 'button',
    class: 'hb-card' + (item.featured ? ' is-featured' : ''),
    'aria-label': `${title}, ${loc}, ${badgeText}`,
  });

  const media = el('div', { class: 'hb-media' });
  const img = el('img', {
    class: 'hb-photo',
    src: item.photo,
    alt: altText || title,
    loading: 'eager',
    decoding: 'async',
    referrerpolicy: 'no-referrer',
  });
  img.addEventListener('error', () => {
    img.remove();
    media.classList.add('is-fallback');
  });
  media.append(img);

  const crest = el('div', { class: 'hb-crest', 'aria-hidden': 'true' });
  const mono = el('span', { class: 'hb-crest-mono' }, item.monogram || getUniInitials(title));
  crest.append(mono);

  const candidates = [
    item.logo || null,
    item.domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(item.domain)}&sz=128` : null,
  ].filter(Boolean);

  if (candidates.length) {
    let idx = 0;
    const logoImg = el('img', {
      class: 'hb-crest-img is-loading',
      src: candidates[0],
      alt: '',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
    });
    const tryNext = () => {
      idx++;
      if (idx < candidates.length) logoImg.src = candidates[idx];
      else logoImg.remove();
    };
    logoImg.addEventListener('load', () => {
      if (logoImg.naturalWidth >= 16) {
        mono.hidden = true;
        logoImg.classList.remove('is-loading');
      } else {
        tryNext();
      }
    });
    logoImg.addEventListener('error', tryNext);
    crest.append(logoImg);
  }
  media.append(crest);

  const body = el('div', { class: 'hb-body' });
  const topRow = el('div', { class: 'hb-row' });
  topRow.append(
    el('h2', { class: 'hb-title' }, title),
    el('span', { class: 'hb-badge' + (item.target === 'abroad' ? ' is-grant' : '') }, badgeText),
  );
  body.append(topRow, el('p', { class: 'hb-loc' }, loc));

  btn.append(media, body);
  btn.addEventListener('click', () => {
    if (item.target === 'abroad') {
      openWorldDetail(item.searchQuery || item.nameRu);
    } else {
      const cityEl = $('#pick-city');
      if (cityEl) {
        cityEl.value = '';
        const csel = $('#cselect-city');
        const valSpan = csel?.querySelector('.cselect-val');
        if (valSpan) valSpan.textContent = window.t('opt_all_cities');
      }
      if (pickSearchInput) pickSearchInput.value = item.searchQuery || '';
      showScreen('pick');
      fetchPrograms();
    }
  });

  li.append(btn);
  return li;
}

function renderHomeLivePreview() {
  const list = $('#home-bento-grid');
  if (!list) return;

  const renderKey = `bento3:${state.specLang}`;
  if (list.dataset.renderedKey === renderKey && list.children.length === 3) return;
  list.dataset.renderedKey = renderKey;

  list.replaceChildren();
  const frag = document.createDocumentFragment();
  for (const item of HOME_BENTO_3) {
    frag.append(buildHomeBentoCard(item));
  }
  list.append(frag);
}

$('#home-cta-tj')?.addEventListener('click', () => {
  if (pickSearchInput) pickSearchInput.value = '';
  showScreen('pick');
  fetchPrograms();
});

$('#home-cta-grants')?.addEventListener('click', () => {
  state.abroadView = 'all';
  state.abroadRegion = '';
  state.abroadLangFilter = '';
  state.abroadMajor = '';
  for (const p of document.querySelectorAll('#region-row [data-region]')) p.setAttribute('aria-checked', String(p.dataset.region === ''));
  for (const p of document.querySelectorAll('#ab-lang-row [data-lang]')) p.setAttribute('aria-checked', String(p.dataset.lang === ''));
  for (const p of document.querySelectorAll('#ab-major-row [data-major]')) p.setAttribute('aria-checked', String(p.dataset.major === ''));
  if (abSearchInput) abSearchInput.value = '';
  state.abroadLoaded = true;
  showScreen('abroad');
  fetchWorld(1);
});

$('#home-open-all-btn')?.addEventListener('click', () => {
  showScreen('pick');
  fetchPrograms();
});
$('#pick-more-btn').addEventListener('click', () => { state.pickShown += PAGE_SIZE; renderPickList({ animate: false }); });

// ---------- Конструктор 12 комбинаций ММТ в 1 клик (3 Мечта · 6 Оптимум · 3 Страховка) ----------
function buildMmt12Plan() {
  const clusterNum = Number(state.cluster || 1);
  const userScore = (state.score !== null && state.score !== undefined && Number.isFinite(Number(state.score)))
    ? Number(state.score)
    : 240;
  const maxBudget = Number.isFinite(Number(state.mmtBudget)) ? Number(state.mmtBudget) : 5000;
  const cityFilter = $('#pick-city')?.value || '';
  const levelFilter = state.level || '';

  const withinBudget = (r) => {
    if (r.tuition_type === 'budget') return true;
    const p = Number(r.price_tjs);
    if (!Number.isFinite(p)) return maxBudget > 0;
    return p <= maxBudget;
  };

  let pool = state.mmtAllRows.filter((r) => Number(r.cluster) === clusterNum && withinBudget(r));
  if (cityFilter) {
    const cityPool = pool.filter((r) => r.city === cityFilter);
    if (cityPool.length >= 12) pool = cityPool;
  }
  if (levelFilter) {
    const lvlPool = pool.filter((r) => r.level === levelFilter);
    if (lvlPool.length >= 12) pool = lvlPool;
  }
  if (pool.length < 12) {
    pool = state.mmtAllRows.filter((r) => Number(r.cluster) === clusterNum);
  }

  const usedIds = new Set();
  const usedUniSpec = new Set();

  const pickFrom = (candidates, limit) => {
    const chosen = [];
    // Сначала берём уникальные пары (вуз + специальность) для разнообразия
    for (const r of candidates) {
      if (chosen.length >= limit) break;
      const cid = Number(r.combo_id);
      const usKey = `${r.university}::${r.code}`;
      if (usedIds.has(cid) || usedUniSpec.has(usKey)) continue;
      usedIds.add(cid);
      usedUniSpec.add(usKey);
      chosen.push(r);
    }
    // Если уникальных пар не хватило, добираем по combo_id
    if (chosen.length < limit) {
      for (const r of candidates) {
        if (chosen.length >= limit) break;
        const cid = Number(r.combo_id);
        if (usedIds.has(cid)) continue;
        usedIds.add(cid);
        chosen.push(r);
      }
    }
    return chosen;
  };

  // 1) 3 варианта «Мечта» (Риск): проходной на 10–35 баллов выше балла пользователя
  const dreamStrict = pool
    .filter((r) => {
      const c = getMmtCutoff(r);
      return c >= userScore + 10 && c <= userScore + 35;
    })
    .sort((a, b) => {
      const pa = (a.level === 'ВУЗ' ? 12 : 0) + (a.tuition_type === 'budget' ? 8 : 0) + getMmtCutoff(a) * 0.2;
      const pb = (b.level === 'ВУЗ' ? 12 : 0) + (b.tuition_type === 'budget' ? 8 : 0) + getMmtCutoff(b) * 0.2;
      return pb - pa;
    });
  const dreamFallback = pool
    .filter((r) => !usedIds.has(Number(r.combo_id)))
    .sort((a, b) => {
      const da = Math.abs(getMmtCutoff(a) - (userScore + 22));
      const db = Math.abs(getMmtCutoff(b) - (userScore + 22));
      return da - db;
    });
  const dreams = pickFrom([...dreamStrict, ...dreamFallback], 3).map((r) => ({ tier: 'dream', row: r }));

  // 2) 6 вариантов «Рабочий выбор» (Оптимум): проходит по баллам прошлого года с запасом
  const optStrict = pool
    .filter((r) => {
      const c = getMmtCutoff(r);
      return c <= userScore && c >= userScore - 45;
    })
    .sort((a, b) => {
      const sa = (a.level === 'ВУЗ' ? 15 : 0) + (a.tuition_type === 'budget' ? 10 : 0) + Math.min(20, (mmtPlacesCount(a) || 0) * 0.3) - Math.abs(getMmtCutoff(a) - (userScore - 15)) * 0.25;
      const sb = (b.level === 'ВУЗ' ? 15 : 0) + (b.tuition_type === 'budget' ? 10 : 0) + Math.min(20, (mmtPlacesCount(b) || 0) * 0.3) - Math.abs(getMmtCutoff(b) - (userScore - 15)) * 0.25;
      return sb - sa;
    });
  const optFallback = pool
    .filter((r) => !usedIds.has(Number(r.combo_id)))
    .sort((a, b) => {
      const da = Math.abs(getMmtCutoff(a) - (userScore - 15));
      const db = Math.abs(getMmtCutoff(b) - (userScore - 15));
      return da - db;
    });
  const optimums = pickFrom([...optStrict, ...optFallback], 6).map((r) => ({ tier: 'optimum', row: r }));

  // 3) 3 варианта «Железная страховка» (100% проход): минимальный проходной порог и максимум мест
  const safetyPool = pool
    .filter((r) => !usedIds.has(Number(r.combo_id)))
    .sort((a, b) => {
      const ca = getMmtCutoff(a);
      const cb = getMmtCutoff(b);
      if (ca !== cb) return ca - cb;
      return (mmtPlacesCount(b) || 0) - (mmtPlacesCount(a) || 0);
    });
  const safeties = pickFrom(safetyPool, 3).map((r) => ({ tier: 'safety', row: r }));

  return {
    cluster: clusterNum,
    score: userScore,
    budget: maxBudget,
    items: [...dreams, ...optimums, ...safeties],
  };
}

function formatMmt12ParentText(plan) {
  const isTj = state.specLang === 'tj';
  const tierLabels = {
    dream: window.t('mmt_b12_tier_dream'),
    optimum: window.t('mmt_b12_tier_optimum'),
    safety: window.t('mmt_b12_tier_safety'),
  };
  const header = isTj
    ? `STUDEX: Варақаи 12 ихтисоси ММТ (Кластер ${plan.cluster} · Хол: ${plan.score} · Буҷа: то ${fmt.format(plan.budget)} сомонӣ/сол)`
    : `STUDEX: Шпаргалка 12 комбинаций для бланка НТЦ (Кластер ${plan.cluster} · Балл: ${plan.score} · Бюджет: до ${fmt.format(plan.budget)} сомони/год)`;
  const lines = plan.items.map(({ tier, row }, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const cutoff = getMmtCutoff(row);
    const priceTxt = row.tuition_type === 'budget' ? window.t('mmt_req_budget_zero') : mmtPrice(row);
    const phonePart = row.inst_phone ? ` | ${window.t('modal_phone')}: ${row.inst_phone}` : '';
    return `${num}. [${tierLabels[tier]}] ${window.t('code_word')} ${row.code}: ${mmtSpecName(row)}\n    ${row.university} (${mmtCityLabel(row.city) || window.t('tj_country')}) · ~${cutoff} ${uiT('pts')} · ${priceTxt}${phonePart}`;
  });
  return `${header}\n\n${lines.join('\n\n')}\n\nhttps://mystudex.top`;
}

let toastTimer = null;
function showToast(msg, isErr = false) {
  const toast = $('#studex-toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.className = 'studex-toast' + (isErr ? ' is-err' : '');
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => { toast.hidden = true; }, 220);
  }, 2600);
}

const b12Dialog = $('#mmt-builder-dialog');
let b12ActiveTab = 'all';

function closeB12Dialog() {
  if (!b12Dialog || !b12Dialog.open) return;
  b12Dialog.classList.add('is-closing');
  setTimeout(() => {
    b12Dialog.classList.remove('is-closing');
    if (b12Dialog.open) b12Dialog.close();
  }, 180);
}

if (b12Dialog) {
  b12Dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeB12Dialog();
  });
  b12Dialog.addEventListener('click', (e) => {
    if (e.target === b12Dialog) closeB12Dialog();
  });
}
$('#b12-close-btn')?.addEventListener('click', closeB12Dialog);

for (const tabBtn of document.querySelectorAll('#b12-tabs [data-b12-tab]')) {
  tabBtn.addEventListener('click', () => {
    b12ActiveTab = tabBtn.dataset.b12Tab || 'all';
    renderMmt12Builder();
  });
}

function renderMmt12Builder() {
  const body = $('#b12-dialog-body');
  const paramsRow = $('#b12-params-row');
  if (!body || !paramsRow) return;
  const plan = state.mmtBuilder12;
  if (!plan || !plan.items.length) return;

  paramsRow.replaceChildren(
    el('span', { class: 'b12-param-chip' }, `${uiT('cluster')} 0${plan.cluster}`),
    el('span', { class: 'b12-param-chip' }, `${window.t('mmt_b12_score_word')}: ${plan.score}`),
    el('span', { class: 'b12-param-chip' }, `${window.t('mmt_b12_budget_word')}: ${fmt.format(plan.budget)} TJS`),
  );

  for (const tabBtn of document.querySelectorAll('#b12-tabs [data-b12-tab]')) {
    tabBtn.setAttribute('aria-selected', String((tabBtn.dataset.b12Tab || 'all') === b12ActiveTab));
  }

  const tiers = [
    { key: 'dream', titleKey: 'mmt_b12_tier_dream_full' },
    { key: 'optimum', titleKey: 'mmt_b12_tier_optimum_full' },
    { key: 'safety', titleKey: 'mmt_b12_tier_safety_full' },
  ];

  const frag = document.createDocumentFragment();
  for (const tDef of tiers) {
    if (b12ActiveTab !== 'all' && b12ActiveTab !== tDef.key) continue;
    const groupItems = plan.items
      .map((entry, idx) => ({ ...entry, idx }))
      .filter((entry) => entry.tier === tDef.key);
    if (!groupItems.length) continue;

    const sec = el('section', { class: `b12-section b12-sec-${tDef.key}` });
    const secHead = el('div', { class: 'b12-sec-head' });
    secHead.append(el('span', { class: `b12-tier-badge b12-tier-${tDef.key}` }, window.t(tDef.titleKey)));
    sec.append(secHead);

    const ol = el('ol', { class: 'b12-list' });
    for (const { row, idx } of groupItems) {
      const li = el('li', { class: 'b12-row' });
      const numEl = el('span', { class: `b12-row-num b12-num-${tDef.key}` }, String(idx + 1).padStart(2, '0'));

      const content = el('div', { class: 'b12-row-content' });
      const titleBtn = el('button', { type: 'button', class: 'b12-row-title' }, mmtSpecName(row));
      titleBtn.addEventListener('click', () => {
        closeB12Dialog();
        setTimeout(() => openMmtDetail(row), 190);
      });

      const uniLine = el('div', { class: 'b12-row-uni' },
        `${getShortTjUni(row.university).short} · ${mmtCityLabel(row.city) || window.t('tj_country')}`,
      );

      const cutoff = getMmtCutoff(row);
      const priceStr = row.tuition_type === 'budget'
        ? window.t('mmt_b12_meta_budget')
        : `${window.t('mmt_b12_meta_contract')}: ${fmt.format(Number(row.price_tjs) || 0)} TJS${window.t('per_year_short')}`;
      const langStr = `${window.t('mmt_b12_meta_lang')}: ${mmtLangLabel(row.language)}`;
      const metaLine = el('div', { class: 'b12-row-meta' },
        `${window.t('mmt_b12_meta_cutoff')}: ${cutoff} • ${priceStr} • ${langStr}`,
      );

      content.append(titleBtn, uniLine, metaLine);
      li.append(numEl, content);
      ol.append(li);
    }
    sec.append(ol);
    frag.append(sec);
  }

  body.replaceChildren(frag);
}

$('#b12-save-all-btn')?.addEventListener('click', async () => {
  const plan = state.mmtBuilder12;
  if (!plan || !plan.items.length) return;
  state.sheet = plan.items.slice(0, MAX_SLOTS).map(({ row }) => ({
    combo_id: row.combo_id,
    level: row.level,
    cluster: row.cluster,
    code: row.code,
    specialty: row.specialty,
    name_tj: row.name_tj || row.specialty,
    name_ru: row.name_ru || row.specialty,
    university: row.university,
    city: row.city,
    study_form: row.study_form,
    language: row.language,
    tuition_type: row.tuition_type,
    price_tjs: row.price_tjs,
    price_display: mmtPrice(row),
    chance: calcPersonalMmtChance(row) >= 65 ? 'pass' : calcPersonalMmtChance(row) >= 35 ? 'risk' : 'low',
  }));
  saveSheet();
  updateCounters();
  if (state.screen === 'pick') renderPickList({ animate: false });
  if (state.screen === 'home') renderHomeLivePreview();
  if (b12Dialog?.open) b12Dialog.close();
  openShparDrawer('ntc');
  showToast(window.t('mmt_b12_saved_ok'));
  trackEvent({ type: 'action', kind: 'shortlist', title: `12 комбинаций НТЦ (Кластер ${plan.cluster})` });
  trackEvent('shpar_item_added', { scope: 'ntc_12_plan', cluster: Number(plan.cluster) || 0, count: plan.items.length });
  await syncOrOpenTelegramShpar();
});

$('#b12-copy-btn')?.addEventListener('click', async () => {
  const plan = state.mmtBuilder12;
  if (!plan || !plan.items.length) return;
  try {
    await navigator.clipboard.writeText(formatMmt12ParentText(plan));
    showToast(window.t('mmt_b12_copied_ok'));
  } catch {
    showToast(window.t('copy_err'), true);
  }
});

async function openMmtBuilderAuto() {
  if (!state.mmtAllRows.length) await loadMmtData();
  b12ActiveTab = 'all';
  state.mmtBuilder12 = buildMmt12Plan();
  renderMmt12Builder();
  if (b12Dialog && !b12Dialog.open) {
    b12Dialog.showModal();
    const body = $('#b12-dialog-body');
    if (body) body.scrollTop = 0;
  }
}

async function openMmtSavedSheet() {
  if (!state.sheet.length) {
    await openMmtBuilderAuto();
    return;
  }
  if (!state.mmtAllRows.length) await loadMmtData();
  const userScore = (state.score !== null && state.score !== undefined && Number.isFinite(Number(state.score)))
    ? Number(state.score)
    : 240;
  const items = state.sheet.slice(0, MAX_SLOTS).map((saved) => {
    const fullRow = state.mmtMlMap.get(Number(saved.combo_id)) || saved;
    const cutoff = getMmtCutoff(fullRow);
    const tier = cutoff > userScore + 8 ? 'dream' : (cutoff >= userScore - 40 ? 'optimum' : 'safety');
    return { tier, row: fullRow };
  });
  b12ActiveTab = 'all';
  state.mmtBuilder12 = {
    cluster: Number(state.cluster || items[0]?.row?.cluster || 1),
    score: userScore,
    budget: Number(state.mmtBudget ?? 5000),
    items,
  };
  renderMmt12Builder();
  if (b12Dialog && !b12Dialog.open) {
    b12Dialog.showModal();
    const body = $('#b12-dialog-body');
    if (body) body.scrollTop = 0;
  }
}

$('#mmt-build-12-btn')?.addEventListener('click', openMmtBuilderAuto);
$('#mmt-my-sheet-btn')?.addEventListener('click', () => openShparDrawer('ntc'));
$('#mobile-header-sheet-btn')?.addEventListener('click', () => openShparDrawer('ntc'));

// ---------- Фильтры и каталог раздела «Мировые вузы» (4 элемента) ----------
const abSearchInput = $('#ab-search');

function tierHumanLabel(tier) {
  if (tier === 'Tier 1') return window.t('tier_1');
  if (tier === 'Tier 2') return window.t('tier_2');
  if (tier === 'Tier 3') return window.t('tier_3');
  return window.t('tier_default');
}

const GOV_SCHOLARSHIP_RX = /\b(mext|csc|chinese government|daad|stipendium hungaricum|türkiye burslar|turkiye burslar|gks|kgsp|global korea|fulbright|chevening|erasmus|australia awards|bolashak|болашак|eiffel|campus france|swiss government|swedish institute|квота правительства|россотрудничеств|гос\.?\s*субсид|государственн\w*\s*(грант|стипенд))/i;
const CONTRACT_ONLY_RX = /(ограничены|out-of-state|международный контракт|нет стипенд|только контракт)/i;

function classifyAbroadFunding(u) {
  const s = (u.scholarships || '').trim();
  if (!s || CONTRACT_ONLY_RX.test(s)) return 'contract';
  if (GOV_SCHOLARSHIP_RX.test(s)) return 'gov';
  return 'uni';
}

const ENG_REQUIRED_COUNTRIES = new Set(['US', 'GB', 'CA', 'AU', 'NZ', 'IE', 'SG', 'HK']);

function matchesAbroadLangFilter(u, filter) {
  if (!filter) return true;
  const cc = (u.country_code || '').toUpperCase();
  const langStr = (u.instruction_language || '').trim().toLowerCase();
  const descAndReq = `${u.description || ''} ${u.scholarships || ''}`;
  const minIelts = (u.min_ielts !== null && u.min_ielts !== undefined && Number.isFinite(Number(u.min_ielts)))
    ? Number(u.min_ielts)
    : 0;
  const rawToefl = u.min_toefl ?? u.min_toefl_ibt;
  const minToefl = (rawToefl !== null && rawToefl !== undefined && Number.isFinite(Number(rawToefl)))
    ? Number(rawToefl)
    : 0;
  const requiresHighCert = minIelts >= 6.5
    || minToefl >= 80
    || /\b(ielts\s*(6\.[5-9]|[7-9])|toefl\s*(8\d|9\d|1\d\d))\b/i.test(descAndReq);
  const nonEngRx = /(turkish|chinese|german|japanese|korean|french|spanish|italian|dutch|polish|czech|russian|arabic|hebrew|portuguese|swedish|norwegian|finnish|danish|local)/i;

  // Жёсткое правило «Без IELTS»: исключаем англоязычные страны и все вузы с требованием IELTS 6.5+/7+ или TOEFL 80+
  const hasNoIeltsTrack = !ENG_REQUIRED_COUNTRIES.has(cc)
    && !requiresHighCert
    && !/^english$/i.test(langStr)
    && (
      WORLD_REGION_CODES.cis.has(cc)
      || cc === 'TR'
      || cc === 'CN'
      || Boolean(langStr && nonEngRx.test(langStr))
    );

  if (filter === 'no_ielts') return hasNoIeltsTrack;
  if (filter === 'ielts') return ENG_REQUIRED_COUNTRIES.has(cc) || requiresHighCert || /english/i.test(langStr);
  if (filter === 'other') return nonEngRx.test(langStr);
  return true;
}

function updateGrantsVerifiedLine() {
  const line = $('#ab-verified-line');
  if (!line) return;
  if (!state.grantsVerifiedAt) {
    line.hidden = true;
    return;
  }
  line.textContent = `${window.t('ab_verified_prefix')} ${state.grantsVerifiedAt}`;
  line.hidden = false;
}

function getScholarshipUrl(uni) {
  if (uni?.grants_status === 'unavailable') return null;
  const raw = String(uni?.grants_url || '').trim();
  if (!raw) return null;
  if (!raw.startsWith('https://') && !raw.startsWith('http://')) return null;
  if (/google\.com/i.test(raw)) return null;
  return raw;
}

function getOfficialSiteUrl(uni) {
  const s = String(uni?.official_url || uni?.website || uni?.url || '').trim();
  if (!s) return null;
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`;
  try {
    const parsed = new URL(withProto);
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.pathname === '/' && !parsed.search && !parsed.hash
      ? `${parsed.protocol}//${parsed.host}`
      : parsed.href;
  } catch {
    return null;
  }
}

function getAbroadLinks(u) {
  return {
    grantsUrl: getScholarshipUrl(u),
    homepageUrl: getOfficialSiteUrl(u),
  };
}

function getAbroadFiveAspects(u) {
  const t = u.tuition_usd;
  const hasPrice = t !== null && t !== undefined && Number.isFinite(Number(t));
  let costText = window.t('tuition_tbd');
  let isFree = false;
  if (hasPrice) {
    const num = Number(t);
    if (num === 0) {
      isFree = true;
      costText = window.t('ab_cost_free');
    } else {
      const tjs = Math.round(num * USD_TO_TJS);
      costText = `$${usd.format(num)}${window.t('per_year_short')} (≈ ${fmt.format(tjs)} ${window.t('tjs_per_year')})`;
    }
  }

  const fundingTier = classifyAbroadFunding(u);
  const rawSchol = (u.scholarships || '').trim();
  let fundingBadge = window.t('ab_fund_contract');
  let fundingDetail = window.t('ab_fund_contract_desc');
  if (fundingTier === 'gov') {
    fundingBadge = window.t('ab_fund_gov_badge');
    fundingDetail = rawSchol ? `${rawSchol} · ${window.t('ab_fund_gov_desc')}` : window.t('ab_fund_gov_desc');
  } else if (fundingTier === 'uni') {
    fundingBadge = window.t('ab_fund_uni_badge');
    fundingDetail = rawSchol ? `${rawSchol} · ${window.t('ab_fund_uni_desc')}` : window.t('ab_fund_uni_desc');
  }

  const langParts = [];
  if (u.min_ielts) langParts.push(`IELTS ${String(u.min_ielts).replace('.', ',')}+`);
  if (u.min_toefl) langParts.push(`TOEFL iBT ${u.min_toefl}+`);
  if (!langParts.length) {
    const cc = (u.country_code || '').toUpperCase();
    if (['RU', 'KZ', 'BY', 'KG', 'UZ'].includes(cc)) {
      langParts.push(window.t('ab_lang_req_cis'));
    } else if (cc === 'CN') {
      langParts.push(window.t('ab_lang_req_cn'));
    } else if (cc === 'DE' || cc === 'AT') {
      langParts.push(window.t('ab_lang_req_de'));
    } else if (cc === 'TR') {
      langParts.push(window.t('ab_lang_req_tr'));
    } else {
      langParts.push(window.t('ab_lang_req_no_ielts'));
    }
  }
  const instLang = (u.instruction_language || '').trim();
  const languageText = instLang ? `${langParts.join(' / ')} · ${instLang}` : langParts.join(' / ');

  const gpaText = u.ml_tier === 'Tier 1'
    ? window.t('ab_gpa_ref_t1')
    : (u.ml_tier === 'Tier 2' ? window.t('ab_gpa_ref_t2') : window.t('ab_gpa_ref_t3'));

  const cc = (u.country_code || '').toUpperCase();
  let deadlineText = window.t('ab_dl_default');
  if (cc === 'US' || cc === 'CA') deadlineText = window.t('ab_dl_us_ca');
  else if (cc === 'GB') deadlineText = window.t('ab_dl_uk');
  else if (cc === 'TR') deadlineText = window.t('ab_dl_tr');
  else if (cc === 'CN' || cc === 'JP' || cc === 'KR') deadlineText = window.t('ab_dl_asia');
  else if (WORLD_REGION_CODES.cis.has(cc)) deadlineText = window.t('ab_dl_cis');
  else if (WORLD_REGION_CODES.eu.has(cc)) deadlineText = window.t('ab_dl_eu');

  return {
    isFree,
    costText,
    fundingTier,
    fundingBadge,
    fundingDetail,
    languageText,
    gpaText,
    deadlineText,
  };
}

function updateAbroadProfileUI() {
  for (const b of document.querySelectorAll('#ab-lang-row [data-lang]')) {
    b.setAttribute('aria-checked', String((b.dataset.lang || '') === state.abroadLangFilter));
  }
  for (const b of document.querySelectorAll('#ab-major-row .pill')) {
    b.setAttribute('aria-checked', String((b.dataset.major || '') === state.abroadMajor));
  }
  for (const b of document.querySelectorAll('#region-row .pill')) {
    b.setAttribute('aria-checked', String((b.dataset.region || '') === state.abroadRegion));
  }
  const extraCount = state.abroadMajor ? 1 : 0;
  const moreLbl = $('#ab-more-filters-label');
  if (moreLbl) {
    const base = window.t('ab_more_filters_btn');
    moreLbl.textContent = extraCount > 0 ? `${base} (${extraCount})` : base;
  }
  updateMobileSummaries();
}

function resetAbroadFilters() {
  state.abroadLangFilter = '';
  state.abroadMajor = '';
  state.abroadRegion = '';
  if (abSearchInput) abSearchInput.value = '';
  if (globalSearch) globalSearch.value = '';
  updateAbroadProfileUI();
  fetchWorld(1);
}

for (const b of document.querySelectorAll('#ab-lang-row [data-lang]')) {
  b.addEventListener('click', () => {
    const nextLang = b.dataset.lang || '';
    state.abroadLangFilter = nextLang;
    if (nextLang === 'no_ielts') {
      trackEvent('world_no_ielts_filter', { region: state.abroadRegion || 'all' });
    }
    updateAbroadProfileUI();
    fetchWorld(1);
  });
}

$('#ab-more-filters-toggle')?.addEventListener('click', () => {
  const panel = $('#abroad-profile-panel');
  const btn = $('#ab-more-filters-toggle');
  if (!panel || !btn) return;
  const open = panel.classList.toggle('is-extra-open');
  btn.setAttribute('aria-expanded', String(open));
});

for (const b of document.querySelectorAll('#ab-major-row .pill')) {
  b.addEventListener('click', () => {
    state.abroadMajor = b.dataset.major || '';
    updateAbroadProfileUI();
    fetchWorld(1);
  });
}

for (const b of document.querySelectorAll('#region-row .pill')) {
  b.addEventListener('click', () => {
    state.abroadRegion = b.dataset.region || '';
    updateAbroadProfileUI();
    fetchWorld(1);
  });
}

$('#abroad-reset-profile')?.addEventListener('click', resetAbroadFilters);

if (abSearchInput) {
  abSearchInput.addEventListener('input', () => {
    scheduleWorldRender();
    scheduleSearchTrack('abroad', abSearchInput.value.trim());
  });
}

$('#ab-more-btn').addEventListener('click', () => {
  fetchWorld(state.worldPage + 1, true, { animate: false });
});

function setAbroadView(view) {
  state.abroadView = view === 'saved' ? 'saved' : 'all';
  for (const b of document.querySelectorAll('#ab-view-switch [data-ab-view]')) {
    b.setAttribute('aria-selected', String(b.dataset.abView === state.abroadView));
  }
  fetchWorld(1, false, { animate: false });
}

for (const b of document.querySelectorAll('#ab-view-switch [data-ab-view]')) {
  b.addEventListener('click', () => setAbroadView(b.dataset.abView));
}

$('#ab-copy-saved-btn')?.addEventListener('click', async () => {
  if (!state.abroadSaved.length) return showToast(window.t('ab_empty_req'), true);
  try {
    await navigator.clipboard.writeText(formatWorldSavedParentText());
    showToast(window.t('world_saved_copied'));
  } catch {
    showToast(window.t('copy_err'), true);
  }
});

$('#ab-clear-saved-btn')?.addEventListener('click', () => {
  state.abroadSaved = [];
  saveAbroadSaved();
  updateCounters();
  fetchWorld(1, false, { animate: false });
});

const IELTS_STRENGTH_MAP = {
  NONE: 0.0,
  '5.5': 0.25,
  '6.0': 0.45,
  '6.5': 0.65,
  '7.0': 0.80,
  '7.5': 0.92,
  '8.0': 1.0,
};

function evaluateAbroadFit(u) {
  const tier = u.ml_tier || 'Tier 3';
  const gpa = state.abroadGpa;
  const noCert = state.abroadIelts === 'NONE';
  const ieltsNum = noCert ? 0 : parseFloat(state.abroadIelts);
  const budget = state.abroadBudget;

  const reqIelts = (u.min_ielts !== null && u.min_ielts !== undefined && Number.isFinite(Number(u.min_ielts)))
    ? Number(u.min_ielts)
    : (tier === 'Tier 1' ? 7.0 : tier === 'Tier 2' ? 6.5 : 6.0);
  const tuition = (u.tuition_usd !== null && u.tuition_usd !== undefined && Number.isFinite(Number(u.tuition_usd)))
    ? Number(u.tuition_usd)
    : null;
  const hasScholarships = Boolean((u.scholarships || '').trim());

  // 1. Академический фактор (GPA против селективности ml_tier)
  const reqGpa = tier === 'Tier 1' ? 3.7 : tier === 'Tier 2' ? 3.2 : 2.7;
  const gpaDiff = gpa - reqGpa;
  const gpaFactor = 1 / (1 + Math.exp(-gpaDiff / 0.35));

  // 2. Языковой фактор (IELTS пользователя против min_ielts вуза)
  let langFactor = 0.5;
  let langNote = '';
  if (noCert) {
    const isRusOk = /russian/i.test(u.instruction_language || '');
    langFactor = isRusOk ? 0.72 : 0.18;
    if (!isRusOk) langNote = `${window.t('lang_need_ielts')}${reqIelts}+`;
  } else {
    const ieltsDiff = ieltsNum - reqIelts;
    langFactor = 1 / (1 + Math.exp(-ieltsDiff / 0.55));
    if (ieltsNum < reqIelts) langNote = `${window.t('lang_below_ielts')}${reqIelts}`;
  }

  // 3. Финансовый фактор (бюджет пользователя против tuition_usd)
  let budgetFactor = 0.6;
  let budgetNote = '';
  if (tuition === 0) {
    budgetFactor = 1.0;
  } else if (tuition !== null) {
    if (budget >= tuition) {
      budgetFactor = 0.96;
    } else if (budget === 0) {
      budgetFactor = hasScholarships ? 0.36 : 0.12;
      budgetNote = hasScholarships ? window.t('budget_need_grant') : window.t('budget_exceeds_zero');
    } else {
      const ratio = budget / Math.max(tuition, 1);
      budgetFactor = clamp(ratio * 0.85 + (hasScholarships ? 0.15 : 0), 0.12, 0.9);
      if (ratio < 0.7) {
        budgetNote = hasScholarships ? window.t('budget_over_grant') : `${window.t('budget_over')} ($${usd.format(tuition)}${window.t('per_year_short')})`;
      }
    }
  }

  // 4. Совпадение направления
  let majorFactor = 0.75;
  if (state.abroadMajor) {
    if (u._isProfileMatch) majorFactor = 1.0;
    else if (Array.isArray(u.field_slugs) && u.field_slugs.includes(state.abroadMajor)) majorFactor = 0.85;
    else majorFactor = 0.45;
  }

  // Убираем искусственное завышение Tier 3: честный Match % без перекоса в пользу хвоста рейтинга
  const rankNum = parseInt(String(u.global_ranking || '').replace('#', ''), 10) || 9999;
  const qualityAdj = rankNum <= 500 ? 1.0 : (rankNum <= 2000 ? 0.96 : 0.88);
  const rawMatch = (0.35 * gpaFactor + 0.28 * langFactor + 0.25 * budgetFactor + 0.12 * majorFactor) * 100 * qualityAdj;
  const matchPct = Math.round(clamp(rawMatch, 4, 96));

  let text = `Match ${matchPct}% · ${uiT('highComp')}`;
  let type = 'high_comp';
  if (matchPct >= 65) {
    text = `Match ${matchPct}% · ${uiT('highChance')}`;
    type = 'high_chance';
  } else if (matchPct >= 38) {
    text = `Match ${matchPct}% · ${uiT('midChance')}`;
    type = 'medium_comp';
  }

  const note = [langNote, budgetNote].filter(Boolean).join(' · ');
  return { fit: matchPct, text, type, grantNote: note };
}

const MAJOR_PATTERNS = {
  it: /\b(technology|polytechnic|engineering|technical|informatics|computer|science|mining|aviation)\b|eidgenössische technische|eth zürich|\bmit\b/i,
  business: /\b(business|economics|finance|management|commerce|trade|accounting)\b/i,
  medicine: /\b(medic|health|pharma|dental|nursing|clinical|biomed|veterinary)/i,
  law: /\b(law|legal|diploma|international relations|public policy|governance|political)\b/i,
  humanities: /\b(art|design|music|conservatory|humanities|languages|philology|architecture|film|media|pedagog|education)/i,
};

const NARROW_NON_GENERAL_RX = /\b(theolog|seminary|divinity|conservatory|veterinary|agricultural|forestry|pedagogical|medical|pharmacy|dental|nursing|academy of music|fine arts|school of art)\b/i;

function classifyWorldMajor(u, major) {
  if (!major) return { keep: true, isProfile: false };
  const name = u.name || '';
  const targetRx = MAJOR_PATTERNS[major];
  const slugs = Array.isArray(u.field_slugs) ? u.field_slugs : null;

  // Если вуз обогащён реальными данными факультетов из OpenAlex
  if (slugs && slugs.length > 0) {
    if (slugs.includes(major)) {
      const isPrimary = slugs[0] === major || Boolean(targetRx && targetRx.test(name));
      return { keep: true, isProfile: isPrimary };
    }
    if (targetRx && targetRx.test(name)) {
      return { keep: true, isProfile: true };
    }
    return { keep: false, isProfile: false };
  }

  // Fallback для остальных вузов по названию и типу учреждения
  if (targetRx && targetRx.test(name)) {
    return { keep: true, isProfile: true };
  }
  for (const [key, rx] of Object.entries(MAJOR_PATTERNS)) {
    if (key !== major && rx.test(name)) {
      return { keep: false, isProfile: false };
    }
  }
  if (NARROW_NON_GENERAL_RX.test(name)) {
    return { keep: false, isProfile: false };
  }
  return { keep: true, isProfile: false };
}

function formatWorldTuition(u) {
  const t = u.tuition_usd;
  if (t === null || t === undefined || !Number.isFinite(Number(t))) return window.t('tuition_tbd');
  if (Number(t) === 0) return window.t('free_tuition');
  return `$${usd.format(Number(t))}/${state.specLang === 'tj' ? 'сол' : 'год'}`;
}

function createStarIcon(filled) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', filled ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const poly = document.createElementNS(ns, 'polygon');
  poly.setAttribute('points', '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2');
  svg.appendChild(poly);
  return svg;
}

// Только проверенные уникальные фото из Wikidata / Wikipedia (u.image_url) — никаких стоков и дублей!
const STOCK_IMAGE_RX = /(unsplash\.com|pexels\.com|pixabay\.com|shutterstock\.com|istockphoto\.com)/i;

function getVerifiedCampusPhoto(u) {
  const raw = String(u?.image_url || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  if (STOCK_IMAGE_RX.test(raw)) return null;
  return raw;
}

function getVerifiedLogoUrl(u) {
  const raw = String(u?.logo_url || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  if (STOCK_IMAGE_RX.test(raw)) return null;
  return raw;
}

const UNI_LIVING_BIOS = {
  'harvard university': {
    ru: 'Лидер Лиги плюща. Программа финансовой помощи покрывает до 100% подтверждённых нужд: обучение и проживание.',
    tj: 'Пешсафи Лигаи плюш. Барномаи кӯмаки молиявӣ то 100% хароҷоти таҳсил ва зистро мепӯшонад.',
  },
  'stanford university': {
    ru: 'Главный вуз Кремниевой долины. Щедрые стипендии для иностранных студентов. Направления: Computer Science, AI, Инженерия.',
    tj: 'Донишгоҳи асосии Водии Силикон. Стипендияҳои васеъ барои донишҷӯёни хориҷӣ дар Computer Science, AI ва Муҳандисӣ.',
  },
  'massachusetts institute of technology': {
    ru: 'Мировой лидер в науке и технологиях. Финансовая помощь иностранным студентам без учёта дохода. IT, Инженерия, AI.',
    tj: 'Пешсафи ҷаҳонӣ дар илм ва технология. Кӯмаки молиявии Need-blind барои донишҷӯёни хориҷӣ. IT, Муҳандисӣ, AI.',
  },
  'university of washington': {
    ru: 'Крупный исследовательский центр в Сиэтле рядом с Amazon и Microsoft. Сильные программы в медицине, CS и биотехнологиях.',
    tj: 'Донишгоҳи бузурги таҳқиқотӣ дар Сиэтл. Барномаҳои қавӣ дар тиб, барномасозӣ ва биотехнология.',
  },
  'university of california, san diego': {
    ru: 'Ведущий исследовательский кампус на Тихоокеанском побережье. Доступны Merit Scholarships и гранты штата. Биоинженерия, IT.',
    tj: 'Кампуси пешсафи таҳқиқотӣ дар Калифорния. Стипендияҳои Merit ва грантҳо барои биоинженерия ва IT.',
  },
  'university of minnesota': {
    ru: 'Престижный университет Big Ten. Автоматическое рассмотрение на гранты Global Excellence при подаче. Медицина, гуманитарные науки.',
    tj: 'Донишгоҳи бонуфузи Big Ten бо баррасии худкор барои стипендияи Global Excellence. Тиб ва илмҳои гуманитарӣ.',
  },
  'university of oxford': {
    ru: 'Один из старейших вузов мира. Гранты Reach Oxford и Clarendon на полное покрытие для талантливых студентов.',
    tj: 'Яке аз қадимтарин донишгоҳҳои ҷаҳон. Бурсияҳои пурраи Reach Oxford ва Clarendon барои донишҷӯёни боистеъдод.',
  },
  'university of cambridge': {
    ru: 'Один из сильнейших научных центров Европы с колледжным укладом и грантами Cambridge Trust для иностранных бакалавров.',
    tj: 'Яке аз марказҳои қавитарини илмии Аврупо бо бурсияҳои Cambridge Trust барои донишҷӯёни хориҷӣ.',
  },
  'eth zurich': {
    ru: 'Главный технический университет Швейцарии с символической платой за обучение за счёт государственной субсидии.',
    tj: 'Донишгоҳи асосии техникии Швейтсария бо пардохти хеле паст ба шарофати субсидияи давлатӣ.',
  },
  'university of tokyo': {
    ru: 'Главный университет Японии. Стипендия MEXT покрывает обучение, авиабилеты и проживание. Направления: Робототехника, IT, Физика.',
    tj: 'Донишгоҳи асосии Ҷопон. Стипендияи MEXT таҳсил, чиптаи ҳавопаймо ва зистро мепӯшонад. Робототехника, IT, Физика.',
  },
  'the university of tokyo': {
    ru: 'Главный университет Японии. Стипендия MEXT покрывает обучение, авиабилеты и проживание. Направления: Робототехника, IT, Физика.',
    tj: 'Донишгоҳи асосии Ҷопон. Стипендияи MEXT таҳсил, чиптаи ҳавопаймо ва зистро мепӯшонад. Робототехника, IT, Физика.',
  },
  'kaist': {
    ru: 'Ведущий технологический вуз Южной Кореи. Большинство иностранных студентов учатся бесплатно с ежемесячной стипендией.',
    tj: 'Донишгоҳи пешсафи технологии Кореяи Ҷанубӣ. Аксари донишҷӯёни хориҷӣ ройгон ва бо стипендияи моҳона таҳсил мекунанд.',
  },
};

function getUniDomain(url) {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function getUniInitials(name) {
  const words = String(name || 'U').replace(/[^A-Za-zА-Яа-яЁёҒғӢӣҚқӮӯҲҳҶҷ\s]/g, ' ').trim().split(/\s+/).filter((w) => w.length > 2 && !/^(of|the|and|for|in|at|de|la|du)$/i.test(w));
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name || 'U').trim().slice(0, 2).toUpperCase();
}

const WORLD_FIELDS_TJ = {
  'IT и инженерия': 'IT ва муҳандисӣ',
  'Гуманитарные и дизайн': 'Гуманитарӣ ва дизайн',
  'Бизнес и финансы': 'Тиҷорат ва молия',
  'Бизнес, финансы и экономика': 'Тиҷорат, молия ва иқтисод',
  'Медицина': 'Тиб',
  'Право и политика': 'Ҳуқуқ ва сиёсат',
};

function worldFieldLabel(f) {
  const s = String(f || '').trim();
  if (state.specLang !== 'tj') return s;
  return WORLD_FIELDS_TJ[s] || s;
}

function worldScholarshipLabel(raw) {
  const s = String(raw || '').trim();
  if (!s || state.specLang !== 'tj') return s;
  return s
    .replace(/Стипендии для иностранных студентов ограничены/gi, 'Стипендияҳо барои хориҷиён маҳдуданд')
    .replace(/Квота Правительства РФ/gi, 'Квотаи Ҳукумати ФР')
    .replace(/100% бюджет для РТ/gi, '100% буҷет барои ҶТ')
    .replace(/На чешском языке/gi, 'Бо забони чехӣ')
    .replace(/гос\.\s*бюджет/gi, 'буҷети давлатӣ')
    .replace(/Гос\.\s*субсидия Швейцарии/gi, 'Субсидияи давлатии Швейтсария')
    .replace(/Международные merit-стипендии/gi, 'Стипендияҳои байналмилалии merit')
    .replace(/Международный контракт/gi, 'Шартномаи байналмилалӣ')
    .replace(/освобождение от сбора по стипендии/gi, 'озодшавӣ аз пардохт бо стипендия')
    .replace(/по доходу семьи/gi, 'аз рӯйи даромади оила')
    .replace(/финансовая помощь/gi, 'кӯмаки молиявӣ')
    .replace(/полный грант/gi, 'гранти пурра')
    .replace(/Гранты до/g, 'Грантҳо то')
    .replace(/гранты/g, 'грантҳо')
    .replace(/Гранты/g, 'Грантҳо')
    .replace(/Стипендии/g, 'Стипендияҳо')
    .replace(/стипендия/g, 'стипендия')
    .replace(/по CSS Profile/gi, 'бо CSS Profile')
    .replace(/Диапазон/g, 'Ҳудуд')
    .replace(/Проживание/g, 'Зист')
    .replace(/Общежитие/g, 'Хобгоҳ')
    .replace(/Бесплатно/gi, 'Ройгон')
    .replace(/(^|[^a-zа-яёҷқғӯҳӣ])до (\d)/gi, '$1то $2')
    .replace(/\/год(?=$|[^a-zа-яёҷқғӯҳӣ])/gi, '/сол')
    .replace(/\s+—\s+/g, ': ');
}

function buildWorldLivingBio(u, hasActiveGrant) {
  const key = String(u.name || '').trim().toLowerCase();
  const lang = state.specLang === 'tj' ? 'tj' : 'ru';
  const langTxt = (u.instruction_language || 'English').trim();
  const supportsNoIelts = matchesAbroadLangFilter(u, 'no_ielts');
  const ieltsPart = (!supportsNoIelts && u.min_ielts) ? `IELTS ${u.min_ielts}+` : '';
  const langSentenceRu = supportsNoIelts
    ? `Язык обучения: ${langTxt} (доступно поступление без IELTS).`
    : (ieltsPart ? `Язык обучения: ${langTxt} (${ieltsPart}).` : `Язык обучения: ${langTxt}.`);
  const langSentenceTj = supportsNoIelts
    ? `Забони таҳсил: ${langTxt} (бе IELTS дохил шудан мумкин аст).`
    : (ieltsPart ? `Забони таҳсил: ${langTxt} (${ieltsPart}).` : `Забони таҳсил: ${langTxt}.`);

  if (UNI_LIVING_BIOS[key]) {
    const base = UNI_LIVING_BIOS[key][lang];
    return `${base} ${lang === 'tj' ? langSentenceTj : langSentenceRu}`;
  }
  if (u.description && String(u.description).trim()) {
    return `${String(u.description).trim()} ${lang === 'tj' ? langSentenceTj : langSentenceRu}`;
  }
  const place = formatUniLocation(u, state.specLang);
  const fieldsList = Array.isArray(u.fields) && u.fields.length
    ? u.fields.slice(0, 3).map(worldFieldLabel).join(', ')
    : '';
  const schRaw = worldScholarshipLabel(u.scholarships || '');
  if (lang === 'tj') {
    const fPart = fieldsList ? `Факултетҳои қавӣ: ${fieldsList}.` : '';
    const gPart = schRaw
      ? `Грант ва стипендия: ${schRaw}.`
      : (hasActiveGrant ? 'Саҳифаи расмии стипендия ва кӯмаки молиявӣ барои донишҷӯёни хориҷӣ фаъол аст.' : 'Қабул аз рӯйи озмуни байналмилалии аттестат.');
    return [`Донишгоҳ дар ${place || 'ҷаҳон'}.`, fPart, gPart, langSentenceTj].filter(Boolean).join(' ');
  }
  const fPart = fieldsList ? `Сильные направления: ${fieldsList}.` : '';
  const gPart = schRaw
    ? `Стипендии и гранты: ${schRaw}.`
    : (hasActiveGrant ? 'Открыты официальные программы стипендий и финансовой помощи для иностранных студентов.' : 'Приём иностранных абитуриентов по международному конкурсу аттестатов.');
  return [`Университет в ${place || 'мире'}.`, fPart, gPart, langSentenceRu].filter(Boolean).join(' ');
}

function getWorldGrantPills(u, hasActiveGrant) {
  const pills = [];
  const tier = classifyAbroadFunding(u);
  const rawSch = worldScholarshipLabel(u.scholarships || '');
  if (u.grants_status === 'closed_for_season') {
    pills.push({ text: window.t('ab_grants_closed'), tone: 'is-amber' });
    return pills;
  }
  if (hasActiveGrant) {
    if (rawSch && rawSch.length <= 44) {
      pills.push({ text: rawSch, tone: tier === 'gov' ? 'is-green' : 'is-amber' });
    } else if (tier === 'gov') {
      pills.push({ text: window.t('ed_pill_full_grant'), tone: 'is-green' });
    } else {
      pills.push({ text: window.t('ed_pill_uni_aid'), tone: 'is-amber' });
    }
    if (tier === 'gov' && rawSch && rawSch.length > 44) {
      pills.push({ text: window.t('ed_status_has_grants'), tone: 'is-green' });
    }
  } else if (tier === 'gov') {
    pills.push({ text: window.t('ab_fund_gov_short'), tone: 'is-green' });
  } else if (tier === 'uni') {
    pills.push({ text: window.t('ed_pill_uni_aid'), tone: 'is-amber' });
  }
  return pills.slice(0, 2);
}

function buildWorldVisualParts(u, homepageUrl, { eager = false } = {}) {
  // 1) Круглый официальный герб 46x46: только проверенный Wikimedia-герб (logo_url) -> чистая CSS-монограмма (0 запросов к clearbit / faviconV2)
  const crestBox = el('div', { class: 'ab2-crest' });
  const monogram = el('span', { class: 'ed-crest-mono' }, getUniInitials(u.name));
  crestBox.append(monogram);

  const logoSrc = getVerifiedLogoUrl(u);
  if (logoSrc) {
    const icon = el('img', {
      class: 'ed-crest-img is-loading',
      src: logoSrc,
      alt: `${u.name || 'University'} logo`,
      decoding: 'async',
      referrerpolicy: 'no-referrer',
    });
    icon.addEventListener('load', () => {
      if (icon.naturalWidth >= 16) {
        monogram.hidden = true;
        icon.classList.remove('is-loading');
      } else {
        icon.remove();
      }
    });
    icon.addEventListener('error', () => icon.remove());
    crestBox.append(icon);
  }

  // 2) Верхний баннер кампуса 152px: проверенное уникальное фото ИЛИ спокойный архитектурный градиент без битых иконок
  const campusUrl = getVerifiedCampusPhoto(u);
  const thumbWrap = el('div', { class: 'ab2-cover' + (campusUrl ? '' : ' is-arch-fallback') });
  if (campusUrl) {
    const thumb = el('img', {
      class: 'ed-campus-thumb',
      src: campusUrl,
      alt: u.name || 'University campus',
      loading: eager ? 'eager' : 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
    });
    thumb.addEventListener('error', () => {
      thumb.remove();
      thumbWrap.classList.add('is-arch-fallback');
    });
    thumbWrap.append(thumb);
  }
  return { crestBox, thumbWrap };
}

function buildWorldMlCard(u, { eager = false } = {}) {
  const aspects = getAbroadFiveAspects(u);
  const links = getAbroadLinks(u);
  const hasActiveGrant = Boolean(links.grantsUrl && u.grants_status !== 'closed_for_season');
  const supportsNoIelts = matchesAbroadLangFilter(u, 'no_ielts');
  const rankRaw = String(u.global_ranking || '').replace(/^#*/, '').trim();

  const li = el('li', { class: 'ed-card-li ab2-card-li' });
  const art = el('article', { class: 'ab2-card is-clickable' });
  art.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    openWorldDetail(u);
  });

  // 1) Верхняя обложка 152px (фото кампуса или чистый архитектурный градиент) с перетеканием в #FFFFFF + бейдж рейтинга
  const { crestBox, thumbWrap } = buildWorldVisualParts(u, links.homepageUrl, { eager });
  if (rankRaw) {
    thumbWrap.append(el('span', { class: 'ab2-cover-rank tabular-num' }, `#${rankRaw}`));
  }

  // 2) Тело карточки: круглый логотип/герб 46x46 на стыке обложки и текста + заголовок, локация, цена/язык, статус, описание и кнопки
  const body = el('div', { class: 'ab2-body' });

  const headRow = el('div', { class: 'ab2-head-row' });
  const titleCol = el('div', { class: 'ab2-title-col' });
  const locStr = formatUniLocation(u, state.specLang);
  const titleBtn = el('button', {
    type: 'button',
    class: 'ab2-title',
    'aria-label': `${u.name}, ${locStr || formatUniCountry(u, state.specLang)}. ${uiT('detail')}`,
  }, u.name);
  titleBtn.addEventListener('click', () => openWorldDetail(u));
  const locLine = el('div', { class: 'ab2-loc' });
  locLine.append(createMetaIcon('city'), el('span', {}, locStr || 'World'));
  titleCol.append(titleBtn, locLine);
  headRow.append(crestBox, titleCol);

  // Стоимость и язык с 16px SVG + максимум 1 спокойный индикатор статуса
  const priceRow = el('div', { class: 'ab2-price-row' });
  const priceWrap = el('span', { class: 'ab2-price tabular-num' + (aspects.isFree ? ' is-free' : '') });
  priceWrap.append(createMetaIcon('price'), el('span', {}, formatWorldTuition(u)));
  priceRow.append(priceWrap);

  const langText = supportsNoIelts
    ? window.t('ed_pill_no_ielts')
    : (u.instruction_language || 'English');
  const langWrap = el('span', { class: 'mmt-meta-item' });
  langWrap.append(createMetaIcon('lang'), el('span', {}, langText));
  priceRow.append(langWrap);

  const grantPills = getWorldGrantPills(u, hasActiveGrant);
  if (grantPills.length) {
    priceRow.append(el('span', { class: 'mmt-status-pill is-ok' }, grantPills[0].text));
  }

  // Информативное описание (2-3 строки)
  const desc = el('p', { class: 'ab2-desc' }, buildWorldLivingBio(u, hasActiveGrant));

  // Нижние кнопки без изменений: «Официальный сайт ↗», «Гранты вуза ↗» + звёздочка избранного
  const foot = el('footer', { class: 'ab2-foot' });
  const linkGroup = el('div', { class: 'ed-card-links' });
  if (links.homepageUrl) {
    const siteA = el('a', {
      class: 'ed-link-btn',
      href: links.homepageUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, window.t('ab_btn_official'));
    siteA.addEventListener('click', (e) => e.stopPropagation());
    linkGroup.append(siteA);
  }
  if (links.grantsUrl) {
    const grantsA = el('a', {
      class: 'ed-link-btn is-grants',
      href: links.grantsUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
      title: u.grants_status === 'closed_for_season' ? window.t('ab_grants_closed') : window.t('ab_btn_grants'),
    }, window.t('ab_btn_grants'));
    grantsA.addEventListener('click', (e) => e.stopPropagation());
    linkGroup.append(grantsA);
  }

  const added = inAbroadSaved(u.openalex_id);
  const starBtn = el('button', {
    type: 'button',
    class: 'btn-world-shpar' + (added ? ' is-in' : ''),
    'aria-pressed': String(added),
    'aria-label': added ? window.t('drawer_in_world') : window.t('drawer_add_world'),
    title: added ? window.t('drawer_in_world') : window.t('drawer_add_world'),
  });
  starBtn.append(createStarIcon(added), el('span', {}, added ? window.t('drawer_in_world') : window.t('drawer_add_world')));
  starBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nowIn = toggleAbroadSaved(u);
    starBtn.classList.toggle('is-in', nowIn);
    starBtn.setAttribute('aria-pressed', String(nowIn));
    starBtn.setAttribute('aria-label', nowIn ? window.t('drawer_in_world') : window.t('drawer_add_world'));
    starBtn.title = nowIn ? window.t('drawer_in_world') : window.t('drawer_add_world');
    starBtn.replaceChildren(createStarIcon(nowIn), el('span', {}, nowIn ? window.t('drawer_in_world') : window.t('drawer_add_world')));
  });

  foot.append(linkGroup, starBtn);
  body.append(headRow, priceRow, desc, foot);
  art.append(thumbWrap, body);
  li.append(art);
  return li;
}

const NON_EDU_JUNK_RX = /\b(hospital|medical center|medical centre|clinic|infirmary|sanatorium|laboratory|laboratories|national lab|research lab|research center|research centre|research institute|association|foundation|society|council|academy of sciences|ministry|department of|agency|authority|bank|museum|library|observatory|health system|healthcare|center for disease|health center|health centre|cancer center|cancer centre|blood center|children'?s hospital|general hospital|university hospital|teaching hospital|klinikum|krankenhaus|hopital|hôpital|ospedale|hospitalier|inserm|cnrs|csic|max planck|fraunhofer|helmholtz|leibniz|riken|csiro|inria|cern|nasa|nih\b|cdc\b)\b/i;
const REAL_UNI_KEEP_RX = /\b(university|universität|université|universidad|università|universidade|universiteit|universitet|college|polytechnic|school of|institute of technology|mit\b|eth\b|epfl|kaist|caltech|университет|институт|академия|conservatory|hochschule|école|ecole|politecnico)\b/i;
const HOSPITAL_OVERRIDE_RX = /\b(university hospital|teaching hospital|university medical center|university medical centre|children'?s hospital|general hospital|memorial hospital|regional hospital|city hospital|central hospital|klinikum|krankenhaus|hôpital|ospedale)\b/i;

function isNonEducationalJunk(u) {
  const name = String(u?.name || '').trim();
  if (!name) return true;
  if (HOSPITAL_OVERRIDE_RX.test(name)) return true;
  return NON_EDU_JUNK_RX.test(name) && !REAL_UNI_KEEP_RX.test(name);
}

// Компактная 3-колоночная сетка 5 госпрограмм + синхронная фильтрация с мировыми вузами
const GRANT_TO_COUNTRY_CODE = {
  rf_quota: 'RU',
  uzbekistan: 'UZ',
  china_csc: 'CN',
  turkey_burslari: 'TR',
  durakhshandagon: '',
};

async function ensureQuickGrantsLoaded() {
  if (state.quickGrantsData) return state.quickGrantsData;
  try {
    const r = await fetch('/data/grants_2027.json?v=20261211_grid3');
    if (r.ok) state.quickGrantsData = await r.json();
  } catch { /* ignore */ }
  return state.quickGrantsData;
}

function buildCompactGrantCard(ch, isLeader) {
  const lang = state.specLang === 'tj' ? 'tj' : 'ru';
  const copy = ch[lang] || ch.ru;
  const li = el('li', { class: 'ab3-card-li' });
  const art = el('article', { class: 'ab3-card ab3-grant-card' + (isLeader ? ' is-leader' : '') });

  const top = el('div', { class: 'ab3-top' });
  const left = el('div', { class: 'ab3-head-left' });
  const emblem = el('div', { class: 'ab3-crest ab3-crest-grant', 'aria-hidden': 'true' });
  emblem.append(el('span', { class: 'ed-crest-mono' }, ch.monogram || ch.country_code || '27'));
  const titleCol = el('div', { class: 'ab3-title-col' });
  titleCol.append(
    el('h3', { class: 'ab3-title ab3-title-static' }, copy.title),
    el('div', { class: 'ab3-loc' }, copy.subtitle),
  );
  left.append(emblem, titleCol);

  const right = el('div', { class: 'ab3-head-right' });
  right.append(el('span', { class: 'ab3-rank-badge tabular-num' }, `#${ch.rank}`));
  const thumbWrap = el('div', { class: 'ab3-thumb-wrap' });
  const img = el('img', {
    class: 'ed-campus-thumb',
    src: ch.cover_url,
    alt: copy.title,
    loading: 'eager',
    decoding: 'async',
    referrerpolicy: 'no-referrer',
  });
  img.addEventListener('error', () => {
    thumbWrap.remove();
  });
  thumbWrap.append(img);
  right.append(thumbWrap);
  top.append(left, right);

  const metaLine = el('div', { class: 'ab3-price-line' });
  metaLine.append(
    el('span', { class: 'ab3-price is-free' }, copy.cost_headline || copy.covers),
  );

  const descText = [copy.language, copy.condition].filter(Boolean).join('. ');
  const desc = el('p', { class: 'ab3-desc' }, descText);

  const foot = el('footer', { class: 'ab3-foot' });
  const linksRow = el('div', { class: 'ab3-links' });
  linksRow.append(
    el('a', {
      class: 'ab3-btn is-grant-solid',
      href: ch.official_url,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, window.t('ab_btn_official')),
    el('a', {
      class: 'ab3-btn',
      href: botUrl(ch.tg_start_param || 'grant_help'),
      target: '_blank',
      rel: 'noopener noreferrer',
    }, window.t('qg_btn_tg')),
  );
  foot.append(linksRow);

  art.append(top, metaLine, desc, foot);
  li.append(art);
  return li;
}

function renderGrants5Grid() {
  const wrap = $('#ab-grants5-wrap');
  const grid = $('#ab-grants5-grid');
  if (!wrap || !grid) return;

  const activeDir = state.quickGrantDir || 'all';
  for (const b of document.querySelectorAll('#ab-qg-pills [data-qg-id]')) {
    b.setAttribute('aria-selected', String((b.dataset.qgId || 'all') === activeDir));
  }

  if (state.abroadView === 'saved' || !state.quickGrantsData) {
    wrap.hidden = true;
    return;
  }

  const langFlt = state.abroadLangFilter || '';
  const q = (abSearchInput ? abSearchInput.value.trim() : '').toLowerCase();
  const lang = state.specLang === 'tj' ? 'tj' : 'ru';
  const channels = Array.isArray(state.quickGrantsData.channels) ? state.quickGrantsData.channels : [];

  const visible = channels.filter((ch) => {
    if (activeDir !== 'all' && ch.id !== activeDir) return false;
    if (langFlt === 'no_ielts' && !(ch.language_modes || []).includes('no_ielts')) return false;
    if (langFlt === 'ielts' && !(ch.language_modes || []).includes('needs_cert')) return false;
    if (q) {
      const c = ch[lang] || ch.ru;
      const hay = `${c.title} ${c.subtitle} ${c.covers} ${c.language} ${c.condition} ${ch.official_domain}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!visible.length) {
    wrap.hidden = true;
    grid.replaceChildren();
    return;
  }

  wrap.hidden = false;
  grid.replaceChildren();
  const frag = document.createDocumentFragment();
  visible.forEach((ch, idx) => {
    frag.append(buildCompactGrantCard(ch, idx === 0 && ch.featured));
  });
  grid.append(frag);
}

for (const b of document.querySelectorAll('#ab-qg-pills [data-qg-id]')) {
  b.addEventListener('click', async () => {
    state.quickGrantDir = b.dataset.qgId || 'all';
    await ensureQuickGrantsLoaded();
    renderGrants5Grid();
    fetchWorld(1, false, { animate: false });
  });
}

for (const b of document.querySelectorAll('#ab-quick-ielts-row [data-q-lang]')) {
  b.addEventListener('click', () => {
    state.abroadLangFilter = b.dataset.qLang || '';
    updateAbroadProfileUI();
    renderGrants5Grid();
    fetchWorld(1, false, { animate: false });
  });
}

$('#ab-filters-toggle')?.addEventListener('click', () => {
  const panel = $('#abroad-profile-panel');
  const btn = $('#ab-filters-toggle');
  if (!panel || !btn) return;
  const willShow = panel.hidden;
  panel.hidden = !willShow;
  btn.setAttribute('aria-expanded', String(willShow));
  btn.classList.toggle('is-active', willShow);
});

async function fetchWorld(page, append = false, { animate = true } = {}) {
  const myId = ++state.worldFetchId;
  const list = $('#abroad-list');
  const heroSlot = $('#abroad-hero-slot');
  const more = $('#ab-more-btn');
  const savedBar = $('#ab-saved-actions-bar');

  if (state.abroadView === 'saved') {
    renderGrants5Grid();
    const worldH = $('#ab-world-heading');
    if (worldH) worldH.hidden = true;
    if (heroSlot) heroSlot.replaceChildren();
    more.hidden = true;
    const saved = state.abroadSaved || [];
    if (savedBar) savedBar.hidden = saved.length === 0;
    $('#ab-count').textContent = saved.length
      ? `${window.t('ab_tab_saved')}: ${fmt.format(saved.length)}`
      : `${window.t('ab_tab_saved')}: 0`;
    list.replaceChildren();
    if (!saved.length) {
      const li = el('li');
      const box = el('div', { class: 'uni-card empty-card' });
      box.append(el('p', { class: 'sheet-empty-text' }, uiT('emptySavedAbroad')));
      const backBtn = el('button', { type: 'button', class: 'btn-solid btn-small' }, window.t('ab_tab_all'));
      backBtn.addEventListener('click', () => setAbroadView('all'));
      box.append(backBtn);
      li.append(box);
      list.append(li);
      return;
    }
    const frag = document.createDocumentFragment();
    for (const u of saved) frag.append(buildWorldMlCard(u));
    list.append(frag);
    return;
  }

  if (savedBar) savedBar.hidden = true;
  const worldH = $('#ab-world-heading');
  if (worldH) worldH.hidden = false;

  if (!state.worldMlData) {
    if (!append) $('#ab-count').textContent = window.t('ab_loading');
    try {
      await ensureWorldMlDataLoaded();
      updateGrantsVerifiedLine();
    } catch {
      if (myId === state.worldFetchId) $('#ab-count').textContent = window.t('ab_offline');
      return;
    }
  } else {
    updateGrantsVerifiedLine();
  }
  if (myId !== state.worldFetchId) return;

  if (!append) {
    const qRaw = [abSearchInput ? abSearchInput.value.trim() : '', globalSearch ? globalSearch.value.trim() : '']
      .filter(Boolean).join(' ').trim().toLowerCase();
    const WORLD_GRANT_INTENT_RX = /(?:^|\s)(grant\S*|грант\S*|стипенди\S*|scholarship\S*|бесплатн\S*|ройгон\S*|финансирован\S*)(?=$|\s)/gi;
    const wantsGrant = WORLD_GRANT_INTENT_RX.test(qRaw);
    const q = wantsGrant ? qRaw.replace(WORLD_GRANT_INTENT_RX, ' ').replace(/\s+/g, ' ').trim() : qRaw;
    const { tokenGroups, directBoostTerms, countryMatch, uniAliasMatch, isHumanMed } = expandSearchQuery(q);
    const regionSet = state.abroadRegion ? WORLD_REGION_CODES[state.abroadRegion] : null;
    const major = state.abroadMajor || '';
    const langFilter = state.abroadLangFilter;

    const filtered = [];
    const searchBonusMap = new Map();

    for (const u of state.worldMlData) {
      if (regionSet && !regionSet.has((u.country_code || '').toUpperCase())) continue;
      if (langFilter && !matchesAbroadLangFilter(u, langFilter)) continue;
      if (isHumanMed && VET_EXCLUDE_RX.test(u.name || '')) continue;
      if (wantsGrant) {
        const hasActivePortal = Boolean(getScholarshipUrl(u) && u.grants_status !== 'closed_for_season');
        const fundingTier = classifyAbroadFunding(u);
        if (!hasActivePortal && fundingTier === 'contract') continue;
      }

      if (tokenGroups.length) {
        const fieldsTxt = Array.isArray(u.fields) ? u.fields.join(' ') : '';
        const topicsTxt = Array.isArray(u.top_topics) ? u.top_topics.join(' ') : '';
        const nameLow = (u.name || '').toLowerCase();
        const countryLow = (u.country || '').toLowerCase();
        const hay = `${nameLow} ${countryLow} ${u.city || ''} ${u.country_code || ''} ${fieldsTxt} ${topicsTxt} ${u.instruction_language || ''} ${u.scholarships || ''} ${u.global_ranking || ''}`.toLowerCase();

        if (!tokenGroups.every((alts) => alts.some((term) => matchTermInText(hay, term)))) {
          continue;
        }

        let qBonus = 0;
        const primaryTarget = uniAliasMatch || q;
        if (primaryTarget && matchTermInText(nameLow, primaryTarget)) {
          qBonus += uniAliasMatch ? 64 : 42;
          if (nameLow === primaryTarget || nameLow.startsWith(primaryTarget)) qBonus += 16;
          if (/\b(division|branch|school of|faculty of|poliklinik)\b/i.test(nameLow)) qBonus -= 18;
        }
        if (countryMatch && countryLow === countryMatch) {
          qBonus += 25;
        }
        const specHay = `${nameLow} ${topicsTxt.toLowerCase()}`;
        for (const bt of directBoostTerms) {
          if (matchTermInText(nameLow, bt)) qBonus += 24;
          else if (matchTermInText(specHay, bt)) qBonus += 12;
        }
        if (wantsGrant && getScholarshipUrl(u) && u.grants_status !== 'closed_for_season') {
          qBonus += 12;
        }
        searchBonusMap.set(u.openalex_id, Math.min(85, qBonus));
      } else if (wantsGrant) {
        const hasActivePortal = Boolean(getScholarshipUrl(u) && u.grants_status !== 'closed_for_season');
        searchBonusMap.set(u.openalex_id, hasActivePortal ? 24 : 8);
      }

      u._isProfileMatch = false;
      filtered.push(u);
    }

    // Честное ранжирование: по умолчанию строго по мировому рейтингу QS (#1 MIT, #2 Imperial, #3 Oxford, #4 Harvard, #5 Cambridge, #6 Stanford)
    const rankScoreCache = new Map();
    for (const u of filtered) {
      const rankNum = parseInt(String(u.global_ranking || '').replace('#', ''), 10) || 99999;
      const prestige = Math.max(0, 45 - Math.log10(rankNum) * 11);
      const qBonus = searchBonusMap.get(u.openalex_id) || 0;
      rankScoreCache.set(u.openalex_id, qBonus + prestige + (u._isProfileMatch ? 12 : 0));
    }
    filtered.sort((a, b) => {
      if (state.abroadSort === 'price') {
        const pa = (a.tuition_usd !== null && a.tuition_usd !== undefined) ? Number(a.tuition_usd) : 999999;
        const pb = (b.tuition_usd !== null && b.tuition_usd !== undefined) ? Number(b.tuition_usd) : 999999;
        if (pa !== pb) return pa - pb;
      } else if (state.abroadSort === 'grants') {
        const ga = getScholarshipUrl(a) ? 1 : 0;
        const gb = getScholarshipUrl(b) ? 1 : 0;
        if (gb !== ga) return gb - ga;
      }
      if (!q && !major && !wantsGrant) {
        const ra = parseInt(String(a.global_ranking || '').replace('#', ''), 10) || 999999;
        const rb = parseInt(String(b.global_ranking || '').replace('#', ''), 10) || 999999;
        if (ra !== rb) return ra - rb;
      }
      const sa = rankScoreCache.get(a.openalex_id) || 0;
      const sb = rankScoreCache.get(b.openalex_id) || 0;
      if (Math.abs(sb - sa) > 1e-6) return sb - sa;
      return (b.cited_by_count || 0) - (a.cited_by_count || 0);
    });

    state.worldMlFiltered = filtered;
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

  $('#ab-count').textContent = `${fmt.format(total)} / ${fmt.format(state.worldMlData.length)}`;

  const abSummary = $('#abroad-profile-summary');
  if (abSummary) {
    let govCount = 0;
    let uniCount = 0;
    let contractCount = 0;
    for (const u of state.worldMlFiltered) {
      const ft = classifyAbroadFunding(u);
      if (ft === 'gov') govCount++;
      else if (ft === 'uni') uniCount++;
      else contractCount++;
    }
    const row1 = el('span');
    row1.append(
      document.createTextNode(`${window.t('ab_sum_gov')}: `),
      el('b', {}, fmt.format(govCount)),
      document.createTextNode(` · ${window.t('ab_sum_uni')}: `),
      el('b', {}, fmt.format(uniCount)),
      document.createTextNode(` · ${window.t('ab_sum_contract')}: `),
      el('b', {}, fmt.format(contractCount)),
    );
    abSummary.replaceChildren(row1);
  }
  updateMobileSummaries();

  if (!total) {
    const li = el('li', { class: 'empty-card-li' });
    const box = el('div', { class: 'uni-card empty-card' });
    box.append(el('p', { class: 'empty-card-text' }, window.t('empty_abroad')));
    const resetBtn = el('button', { type: 'button', class: 'btn-solid empty-reset-btn' }, window.t('btn_reset_filters'));
    resetBtn.addEventListener('click', resetAbroadFilters);
    box.append(resetBtn);
    li.append(box);
    list.append(li);
    more.hidden = true;
    return;
  }

  const startIdx = append ? state.worldMlShown - WORLD_PAGE_SIZE : 0;
  const slice = state.worldMlFiltered.slice(startIdx, state.worldMlShown);
  const newCards = [];
  const frag = document.createDocumentFragment();
  slice.forEach((u, offset) => {
    const globalIdx = startIdx + offset;
    const node = buildWorldMlCard(u, { eager: globalIdx < 6 });
    newCards.push(node);
    frag.append(node);
  });
  list.append(frag);
  if (animate) staggerReveal(newCards, 16);

  const rest = total - Math.min(state.worldMlShown, total);
  more.hidden = rest <= 0;
  if (rest > 0) more.textContent = `${window.t('btn_show_more')} (${fmt.format(rest)})`;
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
      showToast(window.t('mmt_limit_12'), true);
      return false;
    }
    state.sheet.push({
      combo_id: row.combo_id, level: row.level, cluster: row.cluster, code: row.code,
      specialty: row.specialty, name_tj: row.name_tj || row.specialty, name_ru: row.name_ru || row.specialty,
      university: row.university, city: row.city,
      study_form: row.study_form, language: row.language, tuition_type: row.tuition_type,
      price_tjs: row.price_tjs, price_display: priceText, uni_contract_range: row.uni_contract_range,
      vacant_seats: row.vacant_seats, inst_region: row.inst_region, inst_address: row.inst_address,
      inst_phone: row.inst_phone, official_url: row.official_url, dormitory: row.dormitory,
      chance: row.chance, min_score_prev: row.min_score_prev,
    });
    syncAddSaved({ item_type: 'mmt', item_id: String(row.combo_id), title: row.specialty, institution: row.university, price_info: priceText });
    sessionMetrics.shortlistAdded += 1;
    trackEvent({ type: 'action', kind: 'shortlist', title: `${row.specialty} (${getShortTjUni(row.university).short})` });
    trackEvent('shpar_item_added', { scope: 'ntc', cluster: Number(row.cluster) || 0, code: String(row.code || '') });
  }
  saveSheet();
  updateCounters();
  pulseMobileCta();
  if (state.screen === 'sheet') renderSheet();
  return inSheet(row.combo_id);
}

// ---------- Выезжающая панель «Шпаргалка» (Drawer: Таджикистан НТЦ 1-12 + Мировые вузы) ----------
let shparDrawerTab = 'ntc'; // 'ntc' | 'world'

function getCheatZoneMeta(slotNumber) {
  if (slotNumber <= 3) return { cls: 'is-dream', label: window.t('cheat_zone_dream') };
  if (slotNumber <= 9) return { cls: 'is-optimum', label: window.t('cheat_zone_optimum') };
  return { cls: 'is-reserve', label: window.t('cheat_zone_reserve') };
}

function moveSheetSlot(index, delta) {
  const target = index + delta;
  if (index < 0 || index >= state.sheet.length || target < 0 || target >= state.sheet.length) return;
  const item = state.sheet[index];
  state.sheet[index] = state.sheet[target];
  state.sheet[target] = item;
  saveSheet();
  updateCounters();
  if (state.screen === 'sheet') renderSheet();
}

function removeSheetSlot(index) {
  if (index < 0 || index >= state.sheet.length) return;
  const [removed] = state.sheet.splice(index, 1);
  if (removed?.combo_id) syncRemoveSaved('mmt', String(removed.combo_id));
  saveSheet();
  updateCounters();
  if (state.screen === 'home') renderHomeLivePreview();
  if (state.screen === 'pick') renderPickList({ animate: false });
  if (state.screen === 'sheet') renderSheet();
}

function removeWorldSavedSlot(openalexId) {
  const idx = state.abroadSaved.findIndex((u) => u.openalex_id === openalexId);
  if (idx < 0) return;
  state.abroadSaved.splice(idx, 1);
  syncRemoveSaved('abroad', openalexId);
  saveAbroadSaved();
  updateCounters();
  if (state.screen === 'abroad' && state.abroadLoaded) fetchWorld(1, false, { animate: false });
  if (state.screen === 'home' && state.homeScenario === 'grants') renderHomeLivePreview();
}

function formatCheatSlotPrice(item) {
  const isTj = state.specLang === 'tj';
  if (item.tuition_type === 'budget') return isTj ? 'Буҷет (0 TJS)' : 'Бюджет (0 TJS)';
  if (item.price_display) return item.price_display;
  if (Number(item.price_tjs) > 0) return `${Number(item.price_tjs).toLocaleString('ru-RU')} TJS`;
  return isTj ? 'Шартнома' : 'Договор';
}

function buildShparCombinedCopyText() {
  const isTj = state.specLang === 'tj';
  const lines = [];
  if (state.sheet.length) {
    lines.push(isTj ? `Тоҷикистон (ММТ · ${state.sheet.length}/12):` : `Таджикистан (НТЦ · ${state.sheet.length}/12):`);
    state.sheet.slice(0, MAX_SLOTS).forEach((item, idx) => {
      const num = idx + 1;
      const zone = getCheatZoneMeta(num).label;
      const spec = mmtSpecName(item);
      const uni = getShortTjUni(item.university).short;
      const city = item.city ? mmtCityLabel(item.city) : '';
      const price = formatCheatSlotPrice(item);
      const locPart = city ? `${uni}, ${city}` : uni;
      lines.push(`${num}. [${zone}] ${spec} (${locPart}) · ${price}`);
    });
    lines.push('');
  }
  if (state.abroadSaved.length) {
    lines.push(isTj ? `Донишгоҳҳои ҷаҳон (${state.abroadSaved.length}):` : `Мировые вузы (${state.abroadSaved.length}):`);
    state.abroadSaved.forEach((u, idx) => {
      const place = formatUniLocation(u, state.specLang);
      const price = u.tuition_info || formatWorldTuition(u);
      const grant = u.scholarships || u.scholarships_grants || '';
      lines.push(`${idx + 1}. ${u.name}${place ? ` (${place})` : ''} · ${price}${grant ? ` · ${grant}` : ''}`);
    });
    lines.push('');
  }
  lines.push('https://mystudex.top');
  return lines.join('\n');
}

async function copyCheatText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* fallback below */ }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function collectShparPayload() {
  const ntc_items = state.sheet.slice(0, MAX_SLOTS).map((it) => ({
    item_type: 'mmt',
    item_id: String(it.combo_id),
    title: mmtSpecName(it),
    institution: getShortTjUni(it.university).short || it.university,
    price_info: formatCheatSlotPrice(it),
  }));
  const world_items = state.abroadSaved.map((u) => ({
    item_type: 'abroad',
    item_id: String(u.openalex_id || u.name),
    title: u.name,
    institution: formatUniLocation(u, state.specLang) || 'World',
    price_info: [u.tuition_info || formatWorldTuition(u), u.scholarships || u.scholarships_grants || ''].filter(Boolean).join(' · ').slice(0, 120),
  }));
  return { ntc_items, world_items, items: [...ntc_items, ...world_items] };
}

function setShparDrawerStatus(nodeOrText, isErr = false) {
  const box = $('#shpar-drawer-status');
  if (!box) return;
  if (!nodeOrText) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  box.className = 'shpar-drawer-status' + (isErr ? ' is-err' : '');
  if (typeof nodeOrText === 'string') {
    box.textContent = nodeOrText;
  } else {
    box.replaceChildren(nodeOrText);
  }
  box.hidden = false;
}

async function syncOrOpenTelegramShpar() {
  const payload = collectShparPayload();
  if (!payload.items.length) {
    setShparDrawerStatus(window.t('sheet_empty_send'), true);
    return null;
  }
  const btn = $('#shpar-save-tg-btn');
  const orig = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = window.t('sending');
  }
  try {
    if (state.tgUser?.id) {
      const r = await fetch('/api/saved/sync-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_id: state.tgUser.id,
          username: state.tgUser.username || '',
          items: payload.items,
          ntc_items: payload.ntc_items,
          world_items: payload.world_items,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || window.t('save_err'));
      setShparDrawerStatus(data.telegramSent ? window.t('tg_sent_ok') : window.t('tg_saved_ok'));
      return data;
    }

    const storedUtm = getStoredUtmParams();
    const draftUtm = {};
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
      if (storedUtm[k]) draftUtm[k] = storedUtm[k];
    }
    const r = await fetch('/api/shpar/create-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ntc_items: payload.ntc_items,
        world_items: payload.world_items,
        utm: draftUtm,
      }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || window.t('save_err'));
    const linkUrl = data.url || data.deep_link;
    const frag = document.createDocumentFragment();
    frag.append(
      el('span', {}, window.t('drawer_tg_ready')),
      el('a', {
        class: 'shpar-tg-deep-link',
        id: 'shpar-tg-deep-link',
        href: linkUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
      }, window.t('drawer_tg_open_bot')),
    );
    setShparDrawerStatus(frag, false);
    trackEvent('telegram_bot_click', { source: 'shpar_drawer_btn' });
    window.open(linkUrl, '_blank', 'noopener,noreferrer');
    return data;
  } catch (err) {
    setShparDrawerStatus(err.message || window.t('save_err'), true);
    return null;
  } finally {
    if (btn) {
      btn.disabled = (state.sheet.length + state.abroadSaved.length) === 0;
      btn.textContent = orig || window.t('drawer_btn_save_tg');
    }
  }
}

function openShparDrawer(tab) {
  if (tab === 'ntc' || tab === 'world') shparDrawerTab = tab;
  const drawer = $('#shpar-drawer');
  const backdrop = $('#shpar-drawer-backdrop');
  if (!drawer || !backdrop) return;
  renderShparDrawer();
  backdrop.hidden = false;
  drawer.hidden = false;
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    drawer.classList.add('is-open');
  });
}

function closeShparDrawer() {
  const drawer = $('#shpar-drawer');
  const backdrop = $('#shpar-drawer-backdrop');
  if (!drawer || !backdrop) return;
  backdrop.classList.remove('is-open');
  drawer.classList.remove('is-open');
  setTimeout(() => {
    if (!drawer.classList.contains('is-open')) {
      drawer.hidden = true;
      backdrop.hidden = true;
    }
  }, 320);
}

function renderShparDrawer() {
  const body = $('#shpar-drawer-body');
  if (!body) return;

  for (const tBtn of document.querySelectorAll('[data-shpar-tab]')) {
    const active = tBtn.dataset.shparTab === shparDrawerTab;
    tBtn.classList.toggle('is-active', active);
    tBtn.setAttribute('aria-selected', String(active));
  }

  const totalAll = state.sheet.length + state.abroadSaved.length;
  const tgBtn = $('#shpar-save-tg-btn');
  const copyBtn = $('#shpar-copy-list-btn');
  if (tgBtn) tgBtn.disabled = totalAll === 0;
  if (copyBtn) copyBtn.disabled = totalAll === 0;

  const frag = document.createDocumentFragment();

  if (shparDrawerTab === 'world') {
    const worldItems = state.abroadSaved;
    if (!worldItems.length) {
      frag.append(el('p', { class: 'cheat-nb-hint' }, window.t('drawer_world_empty')));
    } else {
      const list = el('ul', { class: 'cheat-nb-list' });
      for (const u of worldItems) {
        const li = el('li', { class: 'shpar-world-card' });
        const info = el('div', { class: 'shpar-world-info' });
        const place = formatUniLocation(u, state.specLang);
        const price = u.tuition_info || formatWorldTuition(u);
        const grant = u.scholarships || u.scholarships_grants || '';
        info.append(
          el('span', { class: 'shpar-world-name' }, u.name),
          el('span', { class: 'shpar-world-meta' }, [place, price].filter(Boolean).join(' · ')),
        );
        if (grant) {
          info.append(el('span', { class: 'shpar-world-grant' }, grant));
        }
        const delBtn = el('button', {
          type: 'button',
          class: 'cheat-ctrl-btn is-remove',
          'aria-label': `${window.t('cheat_remove')}: ${u.name}`,
          title: window.t('cheat_remove'),
        }, '×');
        delBtn.addEventListener('click', () => removeWorldSavedSlot(u.openalex_id));
        li.append(info, delBtn);
        list.append(li);
      }
      frag.append(list);
    }
    body.replaceChildren(frag);
    return;
  }

  // Tab 1: Таджикистан (НТЦ · N/12)
  const items = state.sheet.slice(0, MAX_SLOTS);
  const count = items.length;

  const legend = el('div', { class: 'cheat-nb-legend' });
  legend.append(
    el('span', { class: 'cheat-zone-pill is-dream' }, `1-3 · ${window.t('cheat_zone_dream')}`),
    el('span', { class: 'cheat-zone-pill is-optimum' }, `4-9 · ${window.t('cheat_zone_optimum')}`),
    el('span', { class: 'cheat-zone-pill is-reserve' }, `10-12 · ${window.t('cheat_zone_reserve')}`),
  );
  frag.append(legend);

  if (count === 0) {
    frag.append(el('p', { class: 'cheat-nb-hint' }, window.t('cheat_empty_hint')));
  }

  const list = el('ol', { class: 'cheat-nb-list' });
  for (let i = 0; i < MAX_SLOTS; i++) {
    const slotNum = i + 1;
    const zone = getCheatZoneMeta(slotNum);
    const item = items[i] || null;
    const li = el('li', { class: 'cheat-slot' + (item ? '' : ' is-empty') });

    const prefix = el('div', { class: 'cheat-slot-prefix' });
    prefix.append(
      el('span', { class: 'cheat-slot-num tabular-num' }, String(slotNum)),
      el('span', { class: `cheat-zone-pill ${zone.cls}` }, zone.label),
    );
    li.append(prefix);

    if (item) {
      const info = el('div', { class: 'cheat-slot-info' });
      const specTitle = mmtSpecName(item);
      const uniShort = getShortTjUni(item.university).short;
      const cityStr = mmtCityLabel(item.city) || item.inst_region || '';
      const priceStr = formatCheatSlotPrice(item);
      const metaText = [uniShort, cityStr, priceStr].filter(Boolean).join(' · ');
      info.append(
        el('span', { class: 'cheat-slot-name', title: specTitle }, specTitle),
        el('span', { class: 'cheat-slot-meta', title: metaText }, metaText),
      );

      const controls = el('div', { class: 'cheat-slot-controls' });
      const upBtn = el('button', {
        type: 'button',
        class: 'cheat-ctrl-btn is-up',
        'aria-label': `${window.t('cheat_move_up')} (${slotNum})`,
        title: window.t('cheat_move_up'),
      }, '↑');
      upBtn.disabled = i === 0;
      upBtn.addEventListener('click', () => moveSheetSlot(i, -1));

      const downBtn = el('button', {
        type: 'button',
        class: 'cheat-ctrl-btn is-down',
        'aria-label': `${window.t('cheat_move_down')} (${slotNum})`,
        title: window.t('cheat_move_down'),
      }, '↓');
      downBtn.disabled = i === count - 1;
      downBtn.addEventListener('click', () => moveSheetSlot(i, 1));

      const delBtn = el('button', {
        type: 'button',
        class: 'cheat-ctrl-btn is-remove',
        'aria-label': `${window.t('cheat_remove')} (${slotNum})`,
        title: window.t('cheat_remove'),
      }, '×');
      delBtn.addEventListener('click', () => removeSheetSlot(i));

      controls.append(upBtn, downBtn, delBtn);
      li.append(info, controls);
    } else {
      li.append(el('span', { class: 'cheat-slot-placeholder' }, window.t('cheat_empty_slot')));
    }

    list.append(li);
  }
  frag.append(list);
  body.replaceChildren(frag);
}

for (const openBtn of document.querySelectorAll('[data-open-shpar-drawer]')) {
  openBtn.addEventListener('click', () => openShparDrawer());
}
$('#shpar-drawer-close')?.addEventListener('click', closeShparDrawer);
$('#shpar-drawer-backdrop')?.addEventListener('click', closeShparDrawer);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#shpar-drawer')?.hidden) closeShparDrawer();
});
for (const tabBtn of document.querySelectorAll('[data-shpar-tab]')) {
  tabBtn.addEventListener('click', () => {
    shparDrawerTab = tabBtn.dataset.shparTab === 'world' ? 'world' : 'ntc';
    renderShparDrawer();
  });
}
$('#shpar-save-tg-btn')?.addEventListener('click', () => { syncOrOpenTelegramShpar(); });
$('#shpar-copy-list-btn')?.addEventListener('click', async () => {
  const btn = $('#shpar-copy-list-btn');
  if (!btn || (state.sheet.length + state.abroadSaved.length) === 0) return;
  await copyCheatText(buildShparCombinedCopyText());
  btn.textContent = window.t('cheat_copied');
  btn.classList.add('is-copied');
  setTimeout(() => {
    btn.textContent = window.t('drawer_btn_copy');
    btn.classList.remove('is-copied');
  }, 2000);
});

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
      min_toefl: u.min_toefl ?? u.min_toefl_ibt ?? null, min_toefl_ibt: u.min_toefl_ibt ?? u.min_toefl ?? null,
      tuition_usd: u.tuition_usd ?? null, base_tuition_usd: u.base_tuition_usd ?? u.tuition_usd ?? null,
      tuition_details: u.tuition_details || null, tuition_info: u.tuition_info || null,
      scholarships: u.scholarships || u.scholarships_grants || null, scholarships_grants: u.scholarships_grants || u.scholarships || null,
      global_ranking: u.global_ranking || null,
      ml_tier: u.ml_tier || null, ml_tier_label: u.ml_tier_label || null,
      fields: Array.isArray(u.fields) ? u.fields : null,
      field_slugs: Array.isArray(u.field_slugs) ? u.field_slugs : null,
      top_topics: Array.isArray(u.top_topics) ? u.top_topics : null,
      research_works_count: u.research_works_count ?? null, cited_by_count: u.cited_by_count ?? null,
      citations_per_work: u.citations_per_work ?? null,
    });
    syncAddSaved({ item_type: 'abroad', item_id: u.openalex_id, title: u.name, institution: formatUniLocation(u, state.specLang), price_info: priceInfo });
    sessionMetrics.shortlistAdded += 1;
    trackEvent({ type: 'action', kind: 'shortlist', title: `${u.name} (${u.country || 'Мир'})` });
    trackEvent('shpar_item_added', { scope: 'world', country: String(u.country || '') });
  }
  saveAbroadSaved();
  updateCounters();
  if (state.screen === 'sheet') renderSheet();
  if (state.screen === 'abroad' && state.abroadView === 'saved') fetchWorld(1, false, { animate: false });
  return inAbroadSaved(u.openalex_id);
}

// ---------- Экран: Избранные вузы мира (только мировые университеты) ----------
function sheetRow(num, title, sub, badgeText, badgeType, onOpen, onDelete, delLabel) {
  const li = el('li', { class: 'sheet-row' });
  li.append(el('span', { class: 'sheet-num' }, num));
  const body = el('button', { type: 'button', class: 'sheet-body' });
  const head = el('span', { class: 'sheet-row-head' });
  head.append(el('span', { class: `saved-cat-badge saved-cat-${badgeType}` }, badgeText));
  body.append(head, el('span', { class: 'sheet-prog' }, title), el('span', { class: 'sheet-sub' }, sub));
  body.addEventListener('click', onOpen);
  const del = el('button', { type: 'button', class: 'sheet-del-btn', 'aria-label': delLabel }, uiT('removeBtn'));
  del.addEventListener('click', onDelete);
  li.append(body, del);
  return li;
}

function renderSheet() {
  updateCounters();
  $('#sheet-status').hidden = true;

  const ol = $('#sheet-rows');
  ol.replaceChildren();

  const items = state.abroadSaved;
  if (!items.length) {
    const li = el('li', { class: 'sheet-row is-empty sheet-empty-box' });
    const wrap = el('div', { class: 'sheet-empty-inner' });
    wrap.append(el('p', { class: 'sheet-empty-text' }, uiT('emptySavedAbroad')));
    const btns = el('div', { class: 'sheet-empty-btns' });
    const b2 = el('button', { type: 'button', class: 'sheet-add-btn' }, uiT('addAbroadCta'));
    b2.addEventListener('click', () => showScreen('abroad'));
    btns.append(b2);
    wrap.append(btns);
    li.append(wrap);
    ol.append(li);
    return;
  }

  items.forEach((u, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const aspects = getAbroadFiveAspects(u);
    const cLabel = formatUniCountry(u, state.specLang);
    const badgeTxt = cLabel ? `${aspects.fundingBadge} · ${cLabel}` : aspects.fundingBadge;
    ol.append(sheetRow(
      num,
      u.name,
      `${formatUniLocation(u, state.specLang)} · ${aspects.costText}`,
      badgeTxt,
      'abroad',
      () => openAbroadDetail(u),
      () => {
        const [rem] = state.abroadSaved.splice(idx, 1);
        if (rem) syncRemoveSaved('abroad', rem.openalex_id);
        saveAbroadSaved();
        renderSheet();
      },
      `${uiT('removeBtn')} ${u.name}`,
    ));
  });
}

$('#sheet-clear-btn')?.addEventListener('click', () => {
  state.abroadSaved = [];
  saveAbroadSaved();
  renderSheet();
});

function showSheetMsg(text, isErr = false) {
  const msg = $('#sheet-status');
  msg.className = 'status-msg' + (isErr ? ' is-err' : '');
  msg.textContent = text;
  msg.hidden = false;
}

function collectAllSavedItems() {
  return state.abroadSaved.map((u) => ({
    item_type: 'abroad',
    item_id: u.openalex_id,
    title: u.name,
    institution: formatUniLocation(u, state.specLang),
    price_info: getAbroadFiveAspects(u).costText,
  }));
}

function formatWorldSavedParentText() {
  const isTj = state.specLang === 'tj';
  const header = isTj
    ? `STUDEX: Донишгоҳҳои интихобшудаи ҷаҳон (${state.abroadSaved.length})`
    : `STUDEX: Избранные вузы мира (${state.abroadSaved.length})`;
  const lines = state.abroadSaved.map((u, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const aspects = getAbroadFiveAspects(u);
    const links = getAbroadLinks(u);
    const sitePart = links.homepageUrl ? `\n    ${window.t('official_site')}: ${links.homepageUrl}` : '';
    const grantsPart = links.grantsUrl ? `\n    ${window.t('ab_btn_grants')}: ${links.grantsUrl}` : '';
    return `${num}. ${u.name} (${formatUniLocation(u, state.specLang)})\n    ${aspects.costText} · ${aspects.fundingBadge}\n    ${aspects.languageText} · ${aspects.deadlineText}${sitePart}${grantsPart}`;
  });
  return `${header}\n\n${lines.join('\n\n')}\n\nhttps://mystudex.top`;
}

$('#copy-world-saved-btn')?.addEventListener('click', async () => {
  if (!state.abroadSaved.length) return showToast(window.t('ab_empty_req'), true);
  try {
    await navigator.clipboard.writeText(formatWorldSavedParentText());
    showToast(window.t('world_saved_copied'));
  } catch {
    showToast(window.t('copy_err'), true);
  }
});

$('#sync-tg-btn').addEventListener('click', async () => {
  const btn = $('#sync-tg-btn');
  const statusEl = $('#sheet-status');
  const items = collectAllSavedItems();
  if (!items.length) return showSheetMsg(window.t('sheet_empty_send'), true);

  const orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = window.t('sending');
  try {
    if (state.tgUser?.id) {
      const r = await fetch('/api/saved/sync-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegram_id: state.tgUser.id, username: state.tgUser.username || '', items }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      showSheetMsg(data.telegramSent ? window.t('tg_sent_ok') : window.t('tg_saved_ok'));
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
      el('p', {}, `${window.t('tg_ready_pre')}${data.count}${window.t('tg_ready_post')}`),
      el('a', { class: 'btn-primary', href: data.deep_link, target: '_blank', rel: 'noopener noreferrer' }, window.t('tg_open_bot')),
    );
    statusEl.hidden = false;
    const popup = window.open(data.deep_link, '_blank', 'noopener,noreferrer');
    if (!popup) window.location.href = data.deep_link;
  } catch (err) {
    showSheetMsg(err.message || window.t('save_err'), true);
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
});

$('#copy-sheet-btn')?.addEventListener('click', async () => {
  if (!state.sheet.length) return showSheetMsg(window.t('mmt_sheet_empty'), true);
  const lines = state.sheet.map((it, i) => `${String(i + 1).padStart(2, '0')}. ${window.t('code_word')} ${it.code} (ID ${it.combo_id}) | ${it.university} · ${mmtSpecName(it)}`);
  try {
    await navigator.clipboard.writeText(`${window.t('png_title')}:\n` + lines.join('\n'));
    showSheetMsg(window.t('copied_ok'));
  } catch {
    showSheetMsg(window.t('copy_err'), true);
  }
});

$('#sheet-agency-btn')?.addEventListener('click', () => {
  if (!state.abroadSaved.length) return showSheetMsg(window.t('ab_empty_req'), true);
  openAgencyDialog(state.abroadSaved.map((u) => `${u.name} (${u.country})`).join('; ').slice(0, 200));
});

$('#download-png-btn')?.addEventListener('click', () => {
  const W = 780, H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(window.t('png_title'), 36, 62);

  let y = 118;
  for (let i = 0; i < MAX_SLOTS; i++) {
    const it = state.sheet[i];
    ctx.fillStyle = it ? '#FFFFFF' : '#F5F5F7';
    ctx.fillRect(32, y, W - 64, 82);
    ctx.strokeStyle = '#E4E4E7';
    ctx.strokeRect(32, y, W - 64, 82);
    ctx.fillStyle = it ? '#A51C30' : '#52525B';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(String(i + 1).padStart(2, '0'), 50, y + 41);
    if (it) {
      const st = chanceInfo(it.chance);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText((getShortTjUni(it.university).short + ' · ' + mmtSpecName(it)).slice(0, 56), 96, y + 30);
      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.fillText(`${window.t('code_word')} ${it.code} · ID ${it.combo_id} · ${uiT('cluster')} ${it.cluster}`, 96, y + 58);
      ctx.fillStyle = st.color;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(st.text, W - 48, y + 58);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '16px sans-serif';
      ctx.fillText(window.t('png_free_slot'), 96, y + 41);
    }
    y += 94;
  }
  ctx.fillStyle = '#475569';
  ctx.font = '15px sans-serif';
  ctx.fillText(window.t('png_footer'), 32, H - 24);

  const link = document.createElement('a');
  link.download = 'studex-mmt.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showSheetMsg(window.t('png_saved'));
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
  sessionMetrics.cardsOpened += 1;
  const cl = CLUSTERS[r.cluster] || CLUSTERS[1];
  const isBudget = r.tuition_type === 'budget';
  const cityTxt = cityRu(r.city) || r.inst_region || 'Таджикистан';
  const ml = getMmtMl(r);

  const personalChance = calcPersonalMmtChance(r);
  const statusInfo = mmtStatusBadge(personalChance, r);
  const cutoff = getMmtCutoff(r);
  const hasScore = hasEnteredMmtScore();

  const udHero = $('#ud-hero');
  if (udHero) {
    udHero.hidden = true;
    udHero.replaceChildren();
  }
  uniDetailDialog.classList.remove('is-world-modal');

  $('#ud-kicker').textContent = `${mmtLevelLabel(r.level).toUpperCase()} · ${uiT('cluster').toUpperCase()} ${r.cluster} · КОД ${r.code}`;
  $('#ud-title').textContent = mmtSpecName(r);
  $('#ud-subtitle').textContent = r.university;

  const currComp = getMmtCompIndex(r);
  const nPlaces = mmtPlacesCount(r);
  const studyFormTxt = mmtStudyFormRu(r);

  const body = $('#ud-body');
  body.replaceChildren(
    section(state.specLang === 'tj' ? 'Арзиш ва арзёбии қабул' : 'Стоимость и оценка поступления',
      row(isBudget ? uiT('basisLabel') : uiT('contract'), mmtPrice(r)),
      row(uiT('planLabel'), nPlaces !== null ? `${uiT('seats')}: ${fmt.format(nPlaces)} · ${studyFormTxt}` : studyFormTxt),
      row(uiT('cutoffLabel'), `~${cutoff} ${uiT('pts')}`),
      row(uiT('compMlLabel'), `${Math.round(currComp * 100)}% (${ml?.ml_verdict || statusInfo.text.split(' · ')[0]})`),
      row(uiT('personalLabel'), hasScore ? `${statusInfo.text} (${state.score} ${uiT('pts')})` : (state.specLang === 'tj' ? 'Холи ММТ-ро ворид кунед' : 'Введи свой балл НТЦ для расчёта шанса')),
    ),
    section(`${window.t('modal_mmt_subjects')} ${r.cluster}`,
      row(window.t('modal_after_11'), window.t(`cl_${r.cluster}_a`)),
      row(window.t('modal_after_9'), window.t(`cl_${r.cluster}_b`)),
    ),
    section(window.t('modal_study_dorm'),
      row(window.t('modal_form'), `${studyFormTxt} · ${isBudget ? uiT('budget').toLowerCase() : uiT('contract').toLowerCase()}`),
      row(window.t('modal_lang'), (r.language || '').split(',').map((s) => (state.specLang === 'tj' ? s.trim() : (LANG_LABELS[s.trim()] || s.trim()))).filter(Boolean).join(', ') || window.t('tuition_tbd')),
      row(window.t('modal_dorm'), r.dormitory || ((r.level || 'ВУЗ') === 'ВУЗ' ? window.t('modal_dorm_vuz') : window.t('modal_dorm_col'))),
    ),
  );

  const tgCallout = el('div', { class: 'modal-tg-callout' });
  tgCallout.append(
    el('p', {}, window.t('modal_tg_mmt')),
    el('a', {
      class: 'tg-header-btn',
      href: botUrl(`mmt_${r.combo_id}`),
      target: '_blank',
      rel: 'noopener noreferrer',
    }, window.t('modal_tg_open')),
  );
  body.append(tgCallout);

  if (ml && Array.isArray(ml.similar_programs) && ml.similar_programs.length) {
    const simList = el('div', { class: 'ml-similar-list' });
    for (const s of ml.similar_programs.slice(0, 4)) {
      const fullSim = state.mmtMlMap.get(Number(s.combo_id)) || s;
      const item = el('div', { class: 'ml-similar-item' });
      const info = el('div', { class: 'ml-sim-info' });
      const simShort = getShortTjUni(s.university).short;
      const simCity = mmtCityLabel(s.city) || s.city || window.t('tj_country');
      const simPersonal = calcPersonalMmtChance(fullSim);
      const simComp = s.competition_index ?? fullSim.competition_index ?? 0.45;
      const isLessComp = Boolean(s.less_competitive || (currComp >= 0.37 && simComp < currComp - 0.03));
      const simPlaces = mmtPlacesCount(fullSim);
      const simForm = mmtStudyFormRu(fullSim);
      const simPriceTxt = s.tuition_type === 'budget' ? uiT('budget') : (s.price_tjs ? `${fmt.format(s.price_tjs)} ${state.specLang === 'tj' ? 'сом.' : 'сом.'}` : uiT('contract'));

      const headLine = el('div', { class: 'ml-sim-head' });
      headLine.append(el('span', { class: 'ml-sim-pct' }, `${window.t('sim_similarity')} ${s.similarity_pct}% · ${window.t('sim_chance')} ${simPersonal}%`));
      if (isLessComp) {
        headLine.append(el('span', { class: 'ml-less-comp-badge' }, window.t('sim_less_comp')));
      }

      const titleBtn = el('button', { type: 'button', class: 'ml-sim-title' }, mmtSpecName(fullSim));
      titleBtn.addEventListener('click', () => openMmtDetail(fullSim));

      const metaParts = [simShort, simCity];
      if (simPlaces !== null) metaParts.push(`${uiT('seats')}: ${fmt.format(simPlaces)} · ${simForm}`);
      metaParts.push(simPriceTxt);

      info.append(
        headLine,
        titleBtn,
        el('div', { class: 'ml-sim-meta' }, metaParts.join(' · ')),
      );
      const simAdded = inSheet(fullSim.combo_id);
      const simBtn = el('button', {
        type: 'button',
        class: 'btn-add' + (simAdded ? ' is-in' : ''),
        'aria-pressed': String(simAdded),
      }, simAdded ? uiT('inSheet') : uiT('addSheet'));
      simBtn.addEventListener('click', () => {
        const nowIn = toggleSlot(fullSim);
        simBtn.classList.toggle('is-in', nowIn);
        simBtn.setAttribute('aria-pressed', String(nowIn));
        simBtn.textContent = nowIn ? uiT('inSheet') : uiT('addSheet');
        renderPickList();
      });
      item.append(info, simBtn);
      simList.append(item);
    }
    body.append(section(window.t('modal_similar'), simList));
  }

  const loc = section(window.t('modal_addr_site'),
    row(window.t('label_city'), mmtCityLabel(r.city) || cityTxt),
    row(window.t('modal_address'), r.inst_address || `${mmtCityLabel(r.city) || cityTxt}, ${r.university}`),
    ...(r.inst_phone ? [row(window.t('modal_phone'), r.inst_phone)] : []),
  );
  const links = el('div', { class: 'ud-links-row' });
  if (r.official_url) links.append(linkBtn(window.t('official_site'), r.official_url, true));
  const mq = encodeURIComponent(r.inst_address || `${cityTxt} ${r.university}`);
  links.append(linkBtn('2GIS ↗', 'https://2gis.tj/search/' + mq), linkBtn('Google Maps ↗', 'https://www.google.com/maps/search/?api=1&query=' + mq));
  loc.append(links);
  body.append(loc);

  const foot = $('#ud-foot');
  foot.className = 'dialog-foot';
  const btn = el('button', { type: 'button', class: 'btn-primary' }, inSheet(r.combo_id) ? uiT('removeMmt12') : uiT('addMmt12'));
  btn.addEventListener('click', () => {
    const nowIn = toggleSlot(r);
    btn.textContent = nowIn ? uiT('removeMmt12') : uiT('addMmt12');
    renderPickList();
  });
  foot.replaceChildren(btn);
  uniDetailDialog.showModal();
}

const WORLD_CHECKLIST_STORAGE_KEY = 'studex_doc_checklist_v1';
const WORLD_CHECKLIST_LEGACY_KEY = 'studex_world_docs_v1';

const WORLD_CAMPUS_PHOTOS = {
  'massachusetts institute of technology': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/MIT%20Dome%20night1%20Edit.jpg?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
  'university of oxford': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/1%20oxford%20aerial%20panorama%202016.jpg?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 4.0',
  },
  'university of cambridge': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/St%20John%27s%20College%20Second%20Court%2C%20Cambridge%2C%20UK%20-%20Diliff.jpg?width=960',
    credit: 'Diliff / Wikimedia Commons · CC BY-SA 3.0',
  },
  'harvard university': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Sanders%20theater%202009y.JPG?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
  'stanford university': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Stanford%20Oval%20May%202011%20panorama.jpg?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
  'tsinghua university': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Thu%20gate.JPG?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
  'peking university': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/PekingUniversityPic6.jpg?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
  'eth zurich': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/ETH%20Zurich%20from%20Polyterrace.jpg?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 4.0',
  },
  'technical university of munich': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Technische%20Universitaet%20Muenchen-1.jpg?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
  'national university of singapore': {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/NUS%2C%20University%20Cultural%20Centre%203%2C%20Nov%2006.JPG?width=960',
    credit: 'Wikimedia Commons · CC BY-SA 3.0',
  },
};

function resolveWorldHeroPhoto(u) {
  const key = String(u?.name || '').trim().toLowerCase();
  if (WORLD_CAMPUS_PHOTOS[key]) return WORLD_CAMPUS_PHOTOS[key];
  const raw = String(u?.image_url || '').trim();
  if (raw && /^https?:\/\//i.test(raw) && !/unsplash\.com|pexels\.com|pixabay\.com/i.test(raw)) {
    const credit = /wikimedia\.org/i.test(raw) ? 'Wikimedia Commons' : '';
    return { url: raw, credit };
  }
  return null;
}

function buildWorldHeroFallback(u, locTxt) {
  const wrap = el('div', { class: 'ud-hero-fallback' });
  const topMeta = el('div', { class: 'ud-hero-fb-meta' });
  if (u.global_ranking) {
    topMeta.append(el('span', { class: 'ud-hero-fb-rank tabular-num' }, u.global_ranking));
  }
  const cTxt = formatUniCountry(u, state.specLang);
  if (cTxt) topMeta.append(el('span', { class: 'ud-hero-fb-country' }, cTxt.toUpperCase()));
  const mono = el('span', { class: 'ud-hero-fb-mono', 'aria-hidden': 'true' }, getUniInitials(u.name || 'U'));
  const caption = el('div', { class: 'ud-hero-fb-copy' });
  caption.append(
    el('span', { class: 'ud-hero-fb-name' }, u.name),
    el('span', { class: 'ud-hero-fb-loc' }, locTxt || cTxt || ''),
  );
  wrap.append(topMeta, mono, caption);
  return wrap;
}

function loadWorldChecklistMap() {
  try {
    const cur = localStorage.getItem(WORLD_CHECKLIST_STORAGE_KEY);
    if (cur) {
      const parsed = JSON.parse(cur);
      return parsed && typeof parsed === 'object' ? parsed : {};
    }
    const legacy = localStorage.getItem(WORLD_CHECKLIST_LEGACY_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (parsed && typeof parsed === 'object') {
        localStorage.setItem(WORLD_CHECKLIST_STORAGE_KEY, JSON.stringify(parsed));
        return parsed;
      }
    }
    return {};
  } catch {
    return {};
  }
}

function saveWorldChecklistMap(map) {
  try {
    localStorage.setItem(WORLD_CHECKLIST_STORAGE_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}

const WORLD_TOP_DEADLINES = [
  { match: 'university of oxford', ru: 'До 15 октября (через UCAS)', tj: 'То 15 октябр (тавассути UCAS)' },
  { match: 'university of cambridge', ru: 'До 15 октября (через UCAS)', tj: 'То 15 октябр (тавассути UCAS)' },
  { match: 'massachusetts institute of technology', ru: 'Early Action: 1 ноября · Regular: начало января', tj: 'Early Action: 1 ноябр · Regular: аввали январ' },
  { match: 'harvard university', ru: 'Early: 1 ноября · Regular: 1 января', tj: 'Early: 1 ноябр · Regular: 1 январ' },
  { match: 'stanford university', ru: 'Early: 1 ноября · Regular: 5 января', tj: 'Early: 1 ноябр · Regular: 5 январ' },
  { match: 'imperial college london', ru: 'UCAS: 15 октября (медицина) · конец января (основной)', tj: 'UCAS: 15 октябр (тиб) · охири январ (асосӣ)' },
  { match: 'eth zurich', ru: 'Декабрь – апрель (осенний семестр)', tj: 'Декабр – апрел (семестри тирамоҳӣ)' },
  { match: 'technical university of munich', ru: '15 мая – 15 июля (осенний семестр)', tj: '15 май – 15 июл (семестри тирамоҳӣ)' },
  { match: 'tsinghua university', ru: 'Октябрь – февраль (CSC грант до марта)', tj: 'Октябр – феврал (гранти CSC то март)' },
  { match: 'peking university', ru: 'Октябрь – март (CSC грант до марта)', tj: 'Октябр – март (гранти CSC то март)' },
  { match: 'kaist', ru: 'Осень: сентябрь–октябрь · Весна: март–май', tj: 'Тирамоҳ: сентябр–октябр · Баҳор: март–май' },
  { match: 'seoul national university', ru: 'Март (осенний набор) · сентябрь (весенний)', tj: 'Март (қабули тирамоҳӣ) · сентябр (баҳорӣ)' },
  { match: 'middle east technical university', ru: 'Май – июнь (осенний набор)', tj: 'Май – июн (қабули тирамоҳӣ)' },
  { match: 'lomonosov moscow state', ru: 'Квота РФ: октябрь–январь · Основной: июнь–июль', tj: 'Квотаи ФР: октябр–январ · Асосӣ: июн–июл' },
  { match: 'higher school of economics', ru: 'Квота РФ: осень–зима · Основной: до августа', tj: 'Квотаи ФР: тирамоҳ–зимистон · Асосӣ: то август' },
];

function getWorldDeadlineWindow(u) {
  const isTj = state.specLang === 'tj';
  const nameLow = String(u?.name || '').toLowerCase();
  for (const item of WORLD_TOP_DEADLINES) {
    if (nameLow.includes(item.match)) return isTj ? item.tj : item.ru;
  }
  const cc = String(u?.country_code || '').toUpperCase();
  if (cc === 'GB') return isTj ? 'UCAS: то охири январ (тиб / Оксбриҷ то 15 октябр)' : 'UCAS: до конца января (медицина до 15 октября)';
  if (cc === 'US' || cc === 'CA') return isTj ? 'Тирамоҳ: ноябр – январ · Баҳор: сентябр – октябр' : 'Осенний набор: ноябрь – январь · Весенний: сентябрь – октябрь';
  if (cc === 'CN') return isTj ? 'Қабули асосӣ ва CSC: январ – апрел' : 'Основной набор и гранты CSC: январь – апрель';
  if (cc === 'DE' || cc === 'AT' || cc === 'CH') return isTj ? 'Тирамоҳ: май – 15 июл · Баҳор: ноябр – 15 январ' : 'Осенний набор: май – 15 июля · Весенний: ноябрь – 15 января';
  if (cc === 'KR' || cc === 'JP') return isTj ? 'Тирамоҳ: март – май · Баҳор: сентябр – ноябр' : 'Осенний набор: март – май · Весенний: сентябрь – ноябрь';
  if (cc === 'TR') return isTj ? 'Қабули асосӣ: май – июл (Türkiye Bursları: январ – феврал)' : 'Основной набор: май – июль (Türkiye Bursları: январь – февраль)';
  if (WORLD_REGION_CODES.cis.has(cc)) return isTj ? 'Квотаҳо: тирамоҳ – зимистон · Қабули асосӣ: июн – июл' : 'Квоты: осень – зима · Основной приём: июнь – июль';
  if (WORLD_REGION_CODES.eu.has(cc)) return isTj ? 'Тирамоҳ: январ – май · Баҳор: сентябр – ноябр' : 'Осенний набор: январь – май · Весенний: сентябрь – ноябрь';
  return isTj ? 'Қабули тирамоҳӣ: январ – май · Баҳорӣ: сентябр – ноябр' : 'Осенний набор: январь – май · Весенний: сентябрь – ноябрь';
}

function getWorldAcademicReqs(u) {
  const isTj = state.specLang === 'tj';
  const rankNum = parseInt(String(u?.global_ranking || '').replace('#', ''), 10) || 99999;
  const cc = String(u?.country_code || '').toUpperCase();
  let gpa = 'GPA 3.8–4.5 / 5.0';
  let examsRu = 'Аттестат с высокими оценками по профильным предметам';
  let examsTj = 'Аттестат бо баҳоҳои баланд аз фанҳои тахассусӣ';

  if (rankNum <= 30 || u?.ml_tier === 'Tier 1') {
    gpa = 'GPA 4.7–5.0 / 5.0';
    if (cc === 'US') {
      examsRu = 'SAT / ACT, эссе, рекомендации и интервью';
      examsTj = 'SAT / ACT, эссе, тавсияномаҳо ва мусоҳиба';
    } else if (cc === 'GB') {
      examsRu = 'Профильные вступительные тесты (MAT/PAT/UCAT) и интервью';
      examsTj = 'Санҷишҳои тахассусӣ ва мусоҳибаи академӣ';
    } else if (cc === 'CN' || cc === 'KR' || cc === 'JP') {
      examsRu = 'Аттестат, онлайн-интервью (для дизайна: портфолио)';
      examsTj = 'Аттестат, мусоҳибаи онлайн (барои дизайн: портфолио)';
    } else {
      examsRu = 'Аттестат отличника, профильный экзамен или интервью';
      examsTj = 'Аттестати аъло, имтиҳони тахассусӣ ё мусоҳиба';
    }
  } else if (rankNum <= 250 || u?.ml_tier === 'Tier 2') {
    gpa = 'GPA 4.2–4.8 / 5.0';
    examsRu = cc === 'US'
      ? 'Аттестат, мотивационное письмо (SAT по желанию)'
      : 'Аттестат, мотивационное письмо и профильные оценки';
    examsTj = cc === 'US'
      ? 'Аттестат, номаи ҳавасмандӣ (SAT ихтиёрӣ)'
      : 'Аттестат, номаи ҳавасмандӣ ва баҳоҳои тахассусӣ';
  }
  return { gpa, exams: isTj ? examsTj : examsRu };
}

function mapCountryToAgencyRegion(u) {
  const cc = String(u?.country_code || '').toUpperCase();
  if (cc === 'GB') return 'Великобритания';
  if (cc === 'US' || cc === 'CA') return 'США и Канада';
  if (WORLD_REGION_CODES.cis.has(cc)) return 'Россия и страны СНГ';
  if (cc === 'TR') return 'Турция';
  if (['CN', 'KR', 'JP', 'HK', 'TW'].includes(cc)) return 'Китай, Корея, Япония';
  if (['MY', 'SG', 'TH', 'ID', 'VN', 'PH', 'IN'].includes(cc)) return 'Малайзия и Юго-Восточная Азия';
  if (['AE', 'SA', 'QA', 'KW', 'OM', 'BH', 'JO', 'EG', 'IL', 'IR'].includes(cc)) return 'ОАЭ и Ближний Восток';
  if (WORLD_REGION_CODES.eu.has(cc)) return 'Европа';
  return 'Пока не решили';
}

async function openWorldDetail(uniOrId) {
  let u = (uniOrId && typeof uniOrId === 'object') ? uniOrId : null;
  if (!u) {
    try {
      const all = await ensureWorldMlDataLoaded();
      const needle = String(uniOrId || '').trim().toLowerCase();
      u = all.find((x) => String(x.openalex_id || '').toLowerCase() === needle)
        || all.find((x) => String(x.name || '').toLowerCase() === needle)
        || all.find((x) => String(x.name || '').toLowerCase().includes(needle))
        || null;
    } catch {
      u = null;
    }
  }
  if (!u) return;
  openAbroadDetail(u);
}
window.openWorldDetail = openWorldDetail;

function openAbroadDetail(u) {
  sessionMetrics.cardsOpened += 1;
  const links = getAbroadLinks(u);
  const supportsNoIelts = matchesAbroadLangFilter(u, 'no_ielts');
  const hasActiveGrant = Boolean(links.grantsUrl && u.grants_status !== 'closed_for_season');
  const isTj = state.specLang === 'tj';
  const rankTag = u.global_ranking ? `${u.global_ranking} · ` : '';

  const modalCountry = (formatUniCountry(u, state.specLang) || 'WORLD').toUpperCase();
  const modalLoc = formatUniLocation(u, state.specLang);
  $('#ud-kicker').textContent = `${rankTag}${modalCountry}`;
  $('#ud-title').textContent = u.name;
  $('#ud-subtitle').textContent = modalLoc;

  // Верхний визуальный блок (фото кампуса сверху или аккуратная графическая заглушка)
  uniDetailDialog.classList.add('is-world-modal');
  const udHero = $('#ud-hero');
  if (udHero) {
    udHero.hidden = false;
    udHero.replaceChildren();
    const photoInfo = resolveWorldHeroPhoto(u);
    if (photoInfo && photoInfo.url) {
      const img = el('img', {
        class: 'ud-hero-img',
        src: photoInfo.url,
        alt: `${u.name}, ${modalLoc}`,
        loading: 'eager',
        decoding: 'async',
        referrerpolicy: 'no-referrer',
      });
      img.addEventListener('error', () => {
        udHero.replaceChildren(buildWorldHeroFallback(u, modalLoc));
      });
      udHero.append(img);
      if (photoInfo.credit) {
        udHero.append(el('span', { class: 'ud-hero-credit' }, photoInfo.credit));
      }
    } else {
      udHero.append(buildWorldHeroFallback(u, modalLoc));
    }
  }

  const body = $('#ud-body');
  body.replaceChildren();

  // Блок 1: Ключевые требования (4 мини-карточки)
  const reqSec = el('section', { class: 'ud-section wd-section' });
  reqSec.append(el('h3', { class: 'ud-section-title' }, window.t('wd_req_heading')));

  const reqGrid = el('div', { class: 'wd-req-grid' });

  // 1) Язык
  const langCard = el('div', { class: 'wd-req-card' + (supportsNoIelts ? ' is-ok' : '') });
  langCard.append(el('span', { class: 'wd-req-label' }, window.t('wd_req_lang')));
  if (supportsNoIelts) {
    langCard.append(
      el('strong', { class: 'wd-req-val is-ok-text' }, window.t('wd_no_ielts_status')),
      el('span', { class: 'wd-req-note' }, u.instruction_language || 'Local / English'),
    );
  } else {
    const scoreParts = [];
    if (u.min_ielts) scoreParts.push(`IELTS ${u.min_ielts}+`);
    if (u.min_toefl) scoreParts.push(`TOEFL ${u.min_toefl}+`);
    langCard.append(
      el('strong', { class: 'wd-req-val tabular-num' }, scoreParts.length ? scoreParts.join(' · ') : (u.instruction_language || 'English')),
      el('span', { class: 'wd-req-note' }, u.instruction_language || 'English'),
    );
  }

  // 2) Когда подаваться
  const deadCard = el('div', { class: 'wd-req-card' });
  deadCard.append(
    el('span', { class: 'wd-req-label' }, window.t('wd_req_deadline')),
    el('strong', { class: 'wd-req-val' }, getWorldDeadlineWindow(u)),
    el('span', { class: 'wd-req-note' }, window.t('wd_deadline_note')),
  );

  // 3) Академические требования
  const acad = getWorldAcademicReqs(u);
  const acadCard = el('div', { class: 'wd-req-card' });
  acadCard.append(
    el('span', { class: 'wd-req-label' }, window.t('wd_req_acad')),
    el('strong', { class: 'wd-req-val tabular-num' }, acad.gpa),
    el('span', { class: 'wd-req-note' }, acad.exams),
  );

  // 4) Финансы и гранты
  const finCard = el('div', { class: 'wd-req-card' });
  const schTxt = worldScholarshipLabel(u.scholarships || '') || (hasActiveGrant ? (isTj ? 'Грантҳо то 100%' : 'Гранты до 100%') : (isTj ? 'Шартнома / стипендияи донишгоҳ' : 'Контракт / стипендии вуза'));
  finCard.append(
    el('span', { class: 'wd-req-label' }, window.t('wd_req_finance')),
    el('strong', { class: 'wd-req-val tabular-num' }, formatWorldTuition(u)),
    el('span', { class: 'wd-req-note is-grant-line' }, schTxt),
    el('span', { class: 'wd-req-note' }, window.t('wd_grant_early_note')),
  );

  reqGrid.append(langCard, deadCard, acadCard, finCard);
  reqSec.append(reqGrid);
  body.append(reqSec);

  // Прямая кнопка «Гранты и приёмная комиссия ↗» на первом экране карточки (под 4 плашками, до чек-листа)
  const grantDirectUrl = links.grantsUrl || links.homepageUrl;
  const normUrlCmp = (raw) => String(raw || '').trim().replace(/\/+$/, '').toLowerCase();
  const isSeparateGrantsUrl = Boolean(
    links.grantsUrl && (!links.homepageUrl || normUrlCmp(links.grantsUrl) !== normUrlCmp(links.homepageUrl)),
  );
  if (grantDirectUrl) {
    const grantCtaWrap = el('div', { class: 'wd-grant-cta-wrap' });
    const grantCtaLink = el('a', {
      class: 'wd-grant-direct-link wd-grant-cta-top',
      id: 'wd-grant-cta-top',
      href: grantDirectUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
    }, window.t(isSeparateGrantsUrl ? 'wd_grant_link_btn' : 'wd_grant_link_site_btn'));
    grantCtaLink.addEventListener('click', () => {
      window.trackEvent?.('world_grants_click', {
        uni_id: u.openalex_id || u.id || u.name,
        country: u.country || '',
      });
    });
    grantCtaWrap.append(grantCtaLink);
    body.append(grantCtaWrap);
  }

  // Блок 2: Переработанный интерактивный чек-лист документов с прогресс-баром и подсказками
  const checkSec = el('section', { class: 'ud-section wd-section wd-check-section' });
  const docItems = [
    { key: 'passport', label: window.t('wd_doc_passport'), hint: window.t('wd_doc_passport_hint'), optional: false },
    { key: 'transcript', label: window.t('wd_doc_transcript'), hint: window.t('wd_doc_transcript_hint'), optional: false },
    { key: 'lang', label: window.t('wd_doc_lang'), hint: supportsNoIelts ? window.t('wd_doc_lang_hint_opt') : window.t('wd_doc_lang_hint'), optional: supportsNoIelts },
    { key: 'motivation', label: window.t('wd_doc_motivation'), hint: window.t('wd_doc_motivation_hint'), optional: false },
    { key: 'recs', label: window.t('wd_doc_recs'), hint: window.t('wd_doc_recs_hint'), optional: false },
    { key: 'cv', label: window.t('wd_doc_cv'), hint: window.t('wd_doc_cv_hint'), optional: false },
  ];
  const storeKey = String(u.openalex_id || u.name || 'uni');
  const savedMap = loadWorldChecklistMap();
  const checkedSet = new Set(Array.isArray(savedMap[storeKey]) ? savedMap[storeKey] : []);

  const requiredDocs = docItems.filter((d) => !d.optional);
  const progressCounter = el('span', { class: 'wd-check-counter tabular-num' });
  const resetChecksBtn = el('button', { type: 'button', class: 'wd-check-reset', hidden: true }, window.t('wd_check_reset'));
  const progressTrack = el('div', { class: 'wd-progress-track', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(requiredDocs.length), 'aria-valuenow': '0' });
  const progressFill = el('div', { class: 'wd-progress-fill' });
  progressTrack.append(progressFill);

  const rowRefs = [];
  const syncProgress = () => {
    const done = requiredDocs.filter((d) => checkedSet.has(d.key)).length;
    const totalReq = requiredDocs.length || 1;
    const pct = Math.min(100, Math.round((done / totalReq) * 100));
    progressCounter.textContent = `${window.t('wd_check_collected')}: ${done} ${window.t('wd_check_of')} ${requiredDocs.length}`;
    progressTrack.setAttribute('aria-valuenow', String(done));
    progressFill.style.width = `${pct}%`;
    progressFill.classList.toggle('is-complete', done >= requiredDocs.length);
    resetChecksBtn.hidden = checkedSet.size === 0;
  };

  resetChecksBtn.addEventListener('click', () => {
    checkedSet.clear();
    const nextMap = loadWorldChecklistMap();
    delete nextMap[storeKey];
    saveWorldChecklistMap(nextMap);
    for (const { cb, li } of rowRefs) {
      cb.checked = false;
      li.classList.remove('is-checked');
    }
    syncProgress();
  });

  const checkHead = el('div', { class: 'wd-check-head' });
  const checkHeadMeta = el('div', { class: 'wd-check-head-meta' });
  checkHeadMeta.append(progressCounter, resetChecksBtn);
  checkHead.append(el('h3', { class: 'ud-section-title' }, window.t('wd_checklist_heading')), checkHeadMeta);
  checkSec.append(checkHead, progressTrack);

  const checkList = el('ul', { class: 'wd-checklist wd-checklist-clean' });
  for (const doc of docItems) {
    const li = el('li', { class: 'wd-check-row' + (doc.optional ? ' is-optional' : '') });
    const lbl = el('label', { class: 'wd-check-row-label' });
    const cb = el('input', { type: 'checkbox', class: 'wd-check-input' });
    cb.checked = checkedSet.has(doc.key);

    const box = el('span', { class: 'wd-check-custom', 'aria-hidden': 'true' });
    const tickSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    tickSvg.setAttribute('width', '13');
    tickSvg.setAttribute('height', '13');
    tickSvg.setAttribute('viewBox', '0 0 24 24');
    tickSvg.setAttribute('fill', 'none');
    tickSvg.setAttribute('stroke', 'currentColor');
    tickSvg.setAttribute('stroke-width', '2.5');
    tickSvg.setAttribute('stroke-linecap', 'round');
    tickSvg.setAttribute('stroke-linejoin', 'round');
    const tickPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tickPath.setAttribute('d', 'M5 13l4 4L19 7');
    tickSvg.append(tickPath);
    box.append(tickSvg);

    const copyCol = el('span', { class: 'wd-check-copy' });
    const titleRow = el('span', { class: 'wd-check-title-row' });
    titleRow.append(el('span', { class: 'wd-check-title' }, doc.label));
    if (doc.optional) {
      titleRow.append(el('span', { class: 'wd-opt-pill' }, window.t('wd_doc_lang_optional')));
    }
    copyCol.append(titleRow, el('span', { class: 'wd-check-hint' }, doc.hint));

    cb.addEventListener('change', () => {
      if (cb.checked) checkedSet.add(doc.key);
      else checkedSet.delete(doc.key);
      const nextMap = loadWorldChecklistMap();
      nextMap[storeKey] = Array.from(checkedSet);
      saveWorldChecklistMap(nextMap);
      li.classList.toggle('is-checked', cb.checked);
      syncProgress();
    });

    li.classList.toggle('is-checked', cb.checked);
    lbl.append(cb, box, copyCol);
    li.append(lbl);
    checkList.append(li);
    rowRefs.push({ cb, li });
  }
  syncProgress();
  checkSec.append(checkList);
  body.append(checkSec);

  // Блок 3: Раскрывающийся аккордеон «Узнать больше информации»
  const moreWrap = el('section', { class: 'ud-section wd-more-wrap' });
  const moreBtn = el('button', {
    type: 'button',
    class: 'wd-more-btn',
    id: 'wd-more-btn',
    'aria-expanded': 'false',
    'aria-controls': 'wd-more-panel',
  });
  const moreBtnLabel = el('span', {}, window.t('wd_more_open'));
  const moreArrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  moreArrow.setAttribute('class', 'wd-more-ico');
  moreArrow.setAttribute('width', '16');
  moreArrow.setAttribute('height', '16');
  moreArrow.setAttribute('viewBox', '0 0 24 24');
  moreArrow.setAttribute('fill', 'none');
  moreArrow.setAttribute('stroke', 'currentColor');
  moreArrow.setAttribute('stroke-width', '1.75');
  moreArrow.setAttribute('stroke-linecap', 'round');
  moreArrow.setAttribute('stroke-linejoin', 'round');
  moreArrow.setAttribute('aria-hidden', 'true');
  const morePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  morePath.setAttribute('d', 'm6 9 6 6 6-6');
  moreArrow.append(morePath);
  moreBtn.append(moreBtnLabel, moreArrow);

  const morePanel = el('div', { class: 'wd-more-panel', id: 'wd-more-panel', hidden: true });
  morePanel.append(el('h4', { class: 'wd-more-subhead' }, window.t('wd_steps_heading')));

  const stepsOl = el('ol', { class: 'wd-steps-list' });
  const stepPairs = [
    [window.t('wd_step_1_t'), window.t('wd_step_1_d')],
    [window.t('wd_step_2_t'), supportsNoIelts ? window.t('wd_step_2_no_ielts') : window.t('wd_step_2_d')],
    [window.t('wd_step_3_t'), window.t('wd_step_3_d')],
    [window.t('wd_step_4_t'), window.t('wd_step_4_d')],
  ];
  for (const [stTitle, stDesc] of stepPairs) {
    const sLi = el('li', { class: 'wd-step-item' });
    sLi.append(el('strong', { class: 'wd-step-t' }, stTitle), el('span', { class: 'wd-step-d' }, stDesc));
    stepsOl.append(sLi);
  }
  morePanel.append(stepsOl);

  // Особенности грантового отбора (текстовые детали без дубля ссылки)
  const grantBox = el('div', { class: 'wd-grant-box' });
  grantBox.append(el('h4', { class: 'wd-more-subhead' }, window.t('wd_grant_details_h')));
  const grantDetailParts = [
    schTxt,
    u.tuition_details ? worldScholarshipLabel(u.tuition_details) : '',
    window.t('wd_grant_early_note'),
  ].filter(Boolean);
  grantBox.append(el('p', { class: 'wd-grant-p' }, grantDetailParts.join('. ')));
  morePanel.append(grantBox);

  moreBtn.addEventListener('click', () => {
    const nextOpen = morePanel.hidden;
    morePanel.hidden = !nextOpen;
    moreWrap.classList.toggle('is-open', nextOpen);
    moreBtn.setAttribute('aria-expanded', String(nextOpen));
    moreBtnLabel.textContent = window.t(nextOpen ? 'wd_more_close' : 'wd_more_open');
  });

  moreWrap.append(moreBtn, morePanel);
  body.append(moreWrap);

  // Блок 4: Нижние кнопки действий (ТОЛЬКО «+ В шпаргалку» и «Официальный сайт вуза ↗», без агентств)
  const foot = $('#ud-foot');
  foot.className = 'dialog-foot wd-dialog-foot';

  const saveBtn = el('button', {
    type: 'button',
    class: 'btn-primary wd-foot-btn' + (inAbroadSaved(u.openalex_id) ? ' is-saved' : ''),
  }, inAbroadSaved(u.openalex_id) ? window.t('drawer_in_world') : window.t('drawer_add_world'));
  saveBtn.addEventListener('click', () => {
    const nowIn = toggleAbroadSaved(u);
    saveBtn.classList.toggle('is-saved', nowIn);
    saveBtn.textContent = nowIn ? window.t('drawer_in_world') : window.t('drawer_add_world');
    if (state.abroadLoaded) fetchWorld(1, false, { animate: false });
  });

  const siteBtn = links.homepageUrl
    ? el('a', {
        class: 'btn-solid wd-foot-btn',
        href: links.homepageUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
      }, window.t('wd_btn_official_uni'))
    : null;

  foot.replaceChildren(...[saveBtn, siteBtn].filter(Boolean));
  uniDetailDialog.showModal();
}

// ---------- Заявка агентству ----------
function openAgencyDialog(label, presetRegion = '') {
  $('#ag-target-uni').value = label;
  $('#agency-target').textContent = label;
  $('#agency-msg').hidden = true;
  if (presetRegion) {
    const regInput = $('#ag-region');
    if (regInput) regInput.value = presetRegion;
    const valSpan = $('#cselect-ag-region .cselect-val');
    if (valSpan) valSpan.textContent = presetRegion;
    for (const opt of document.querySelectorAll('#ag-region-menu .cselect-opt')) {
      const hit = (opt.dataset.value || '') === presetRegion;
      opt.classList.toggle('is-selected', hit);
      opt.setAttribute('aria-selected', String(hit));
    }
  }
  for (const e of agencyDialog.querySelectorAll('.field-err')) { e.textContent = ''; e.hidden = true; }
  agencyDialog.showModal();
}

for (const btn of document.querySelectorAll('#agency-form [data-messenger]')) {
  btn.addEventListener('click', () => {
    state.messenger = btn.dataset.messenger;
    for (const b of document.querySelectorAll('#agency-form [data-messenger]')) b.setAttribute('aria-checked', String(b === btn));
  });
}

$('#agency-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#agency-msg');
  msg.hidden = true;
  for (const er of agencyDialog.querySelectorAll('.field-err')) { er.textContent = ''; er.hidden = true; }

  const payload = {
    certificate: state.abroadLangFilter === 'no_ielts' ? 'NONE' : 'IELTS',
    certificate_score: '',
    gpa: '',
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
  btn.textContent = window.t('sending');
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
    msg.textContent = `${window.t('agency_sent_ok')}${state.messenger}.`;
    msg.hidden = false;
  } catch (err) {
    msg.className = 'status-msg is-err';
    msg.textContent = err.message || window.t('agency_err');
    msg.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = window.t('agency_submit');
  }
});

// ---------- Telegram Mini App ----------
function initTelegramWebApp() {
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#F4F3EE');
    tg.setBackgroundColor?.('#F4F3EE');
    const user = tg.initDataUnsafe?.user;
    if (user?.id) state.tgUser = { id: user.id, username: user.username || '' };
  } catch { /* вне Telegram */ }
}

// ---------- Интерактивные подсказки (?) с защитой от выхода за край экрана ----------
function initInfoTooltips() {
  const wraps = Array.from(document.querySelectorAll('.info-tip-wrap'));
  if (!wraps.length) return;

  function clampPopover(wrap) {
    const pop = wrap.querySelector('.info-tip-popover');
    const btn = wrap.querySelector('.info-tip-btn');
    if (!pop || !btn) return;
    pop.style.left = '';
    pop.style.right = '';
    pop.style.transform = '';

    const btnRect = btn.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    // По умолчанию открываем вниз; если до верхнего края < 120px — строго вниз; если до нижнего < 120px — вверх
    if (btnRect.top < 120) {
      wrap.classList.remove('is-above');
    } else if (vh - btnRect.bottom < 120) {
      wrap.classList.add('is-above');
    } else {
      wrap.classList.remove('is-above');
    }

    const rect = pop.getBoundingClientRect();
    const pad = 12;
    const vw = document.documentElement.clientWidth || window.innerWidth || 360;
    if (rect.left < pad) {
      const shift = pad - rect.left;
      pop.style.transform = `translateX(calc(-50% + ${Math.round(shift)}px))`;
    } else if (rect.right > vw - pad) {
      const shift = rect.right - (vw - pad);
      pop.style.transform = `translateX(calc(-50% - ${Math.round(shift)}px))`;
    }
  }

  function closeAll(except = null) {
    for (const w of wraps) {
      if (w === except) continue;
      w.classList.remove('is-open');
      const b = w.querySelector('.info-tip-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    }
  }

  for (const w of wraps) {
    const btn = w.querySelector('.info-tip-btn');
    if (!btn) continue;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !w.classList.contains('is-open');
      closeAll(w);
      w.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) requestAnimationFrame(() => clampPopover(w));
    });
    w.addEventListener('mouseenter', () => {
      if (window.matchMedia('(hover: hover)').matches) {
        requestAnimationFrame(() => clampPopover(w));
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.info-tip-wrap')) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
  window.addEventListener('resize', () => {
    for (const w of wraps) {
      if (w.classList.contains('is-open')) clampPopover(w);
    }
  });
}

// ---------- Приватный трекер событий (/api/track): 5с визит, активное время и вердикт ----------
const ANALYTICS_IGNORE_KEY = 'studex_ignore_analytics';
const ANALYTICS_VISIT_KEY = 'studex_visit_sent';
const ANALYTICS_END_KEY = 'studex_session_end_sent';
let searchTrackTimer = null;
let lastTrackedSearch = '';
let scoreTrackTimer = null;
let lastTrackedScore = null;

const sessionMetrics = {
  activeMs: 0,
  visibleSince: document.visibilityState === 'visible' ? Date.now() : null,
  changedProfile: false,
  searches: [],
  cardsOpened: 0,
  shortlistAdded: 0,
  endSent: false,
};

function getActiveDurationSec() {
  let total = sessionMetrics.activeMs;
  if (sessionMetrics.visibleSince !== null && document.visibilityState === 'visible') {
    total += Date.now() - sessionMetrics.visibleSince;
  }
  return Math.round(total / 1000);
}

function isAdminAnalyticsOptOut() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      localStorage.setItem(ANALYTICS_IGNORE_KEY, '1');
      return true;
    }
    if (params.get('admin') === '0') {
      localStorage.removeItem(ANALYTICS_IGNORE_KEY);
    }
    return localStorage.getItem(ANALYTICS_IGNORE_KEY) === '1';
  } catch {
    return false;
  }
}

function isAnalyticsIgnored() {
  try {
    const h = (window.location.hostname || '').toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]') return true;
    if (navigator.webdriver) return true;
    return isAdminAnalyticsOptOut();
  } catch {
    return false;
  }
}

function trackEvent(nameOrPayload, params) {
  // Внешние счётчики аналитики: trackEvent(name, params)
  if (typeof nameOrPayload === 'string') {
    if (isAdminAnalyticsOptOut()) return;
    const eventName = nameOrPayload.trim();
    if (!eventName) return;
    const explicitParams = (params && typeof params === 'object') ? params : {};
    const safeParams = { ...getStoredUtmParams(), ...explicitParams };
    try {
      const ymRaw = String(window.STUDEX_ANALYTICS && window.STUDEX_ANALYTICS.ymId != null ? window.STUDEX_ANALYTICS.ymId : '').trim();
      const ymId = /^\d+$/.test(ymRaw) ? Number(ymRaw) : null;
      if (typeof window.ym === 'function' && Number.isInteger(ymId) && ymId > 0) {
        window.ym(ymId, 'reachGoal', eventName, safeParams);
      }
    } catch { /* ignore */ }
    try {
      if (typeof window.fbq === 'function') {
        window.fbq('trackCustom', eventName, safeParams);
      }
    } catch { /* ignore */ }
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, safeParams);
      }
    } catch { /* ignore */ }
    return;
  }

  // Внутренняя телеметрия (/api/track) с подмешиванием UTM (без перезаписи явных ключей)
  if (isAnalyticsIgnored()) return;
  if (!nameOrPayload || typeof nameOrPayload !== 'object') return;
  try {
    const mergedPayload = { ...getStoredUtmParams(), ...nameOrPayload };
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mergedPayload),
      keepalive: true,
    }).catch(() => {});
  } catch { /* ignore */ }
}

window.trackEvent = trackEvent;

document.addEventListener('click', (e) => {
  const link = e.target && typeof e.target.closest === 'function' ? e.target.closest('a[href]') : null;
  if (!link) return;
  const href = String(link.getAttribute('href') || '');
  const botName = (state.botUsername || 'Stud3x_bot').toLowerCase();
  if (/^https?:\/\/t\.me\//i.test(href) && (href.toLowerCase().includes('t.me/stud3x_bot') || href.toLowerCase().includes(`t.me/${botName}`))) {
    trackEvent('telegram_bot_click', { source: link.id || link.getAttribute('data-tg-bot-link') || 'link' });
  }
});

function scheduleSearchTrack(scope, rawQuery) {
  clearTimeout(searchTrackTimer);
  const q = (rawQuery || '').trim();
  if (q.length < 2) return;
  searchTrackTimer = setTimeout(() => {
    const key = `${scope}:${q.toLowerCase()}`;
    if (key === lastTrackedSearch) return;
    lastTrackedSearch = key;
    if (sessionMetrics.searches.length < 5 && !sessionMetrics.searches.includes(q)) {
      sessionMetrics.searches.push(q);
    }
    trackEvent({
      type: 'action',
      kind: 'search',
      scope,
      query: q,
      score: scope === 'abroad' ? (state.abroadFunding || 'all') : state.score,
      budget: scope === 'abroad' ? `$${state.abroadBudget}` : `${state.mmtBudget} TJS`,
    });
  }, 2500);
}

function scheduleScoreTrack(val) {
  clearTimeout(scoreTrackTimer);
  if (val === null || val === undefined || val === '') return;
  scoreTrackTimer = setTimeout(() => {
    if (val === lastTrackedScore) return;
    lastTrackedScore = val;
    trackEvent({
      type: 'action',
      kind: 'score',
      score: val,
      budget: `${state.mmtBudget} TJS`,
    });
    trackEvent('ntc_score_entered', {
      score: Number(val),
      cluster: Number(state.cluster) || 0,
    });
  }, 1500);
}

function sendSessionEnd() {
  if (isAnalyticsIgnored() || sessionMetrics.endSent) return;
  try {
    if (sessionStorage.getItem(ANALYTICS_END_KEY) === '1') return;
  } catch { /* ignore */ }

  if (sessionMetrics.visibleSince !== null) {
    sessionMetrics.activeMs += Date.now() - sessionMetrics.visibleSince;
    sessionMetrics.visibleSince = null;
  }

  const durationSec = Math.round(sessionMetrics.activeMs / 1000);
  if (durationSec < 5) return;

  sessionMetrics.endSent = true;
  try { sessionStorage.setItem(ANALYTICS_END_KEY, '1'); } catch { /* ignore */ }

  const payload = {
    type: 'session_end',
    duration_sec: durationSec,
    changed_profile: sessionMetrics.changedProfile,
    score: state.score,
    searches: sessionMetrics.searches,
    cards_opened: sessionMetrics.cardsOpened,
    shortlist_added: sessionMetrics.shortlistAdded,
  };

  try {
    const json = JSON.stringify(payload);
    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([json], { type: 'application/json' });
      navigator.sendBeacon('/api/track', blob);
    } else {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: json,
        keepalive: true,
      }).catch(() => {});
    }
  } catch { /* ignore */ }
}

function getVisitorId() {
  const key = 'studex_visitor_id';
  try {
    let vid = sessionStorage.getItem(key);
    if (!vid) {
      vid = 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      sessionStorage.setItem(key, vid);
    }
    return vid;
  } catch {
    return 'v_' + Math.random().toString(36).slice(2, 10);
  }
}

function initAnalytics() {
  if (isAnalyticsIgnored()) return;
  const visitorId = getVisitorId();
  const VISIT_24H_KEY = 'studex_visit_ts_24h';
  const DAY_MS = 24 * 60 * 60 * 1000;

  // Строго 1 уведомление на уникального посетителя за 24 часа и только после > 5 секунд на сайте
  const sendRealVisitOnce24h = () => {
    try {
      const lastTs = Number(localStorage.getItem(VISIT_24H_KEY) || '0');
      if (lastTs && Date.now() - lastTs < DAY_MS) return;
      localStorage.setItem(VISIT_24H_KEY, String(Date.now()));
    } catch { /* ignore */ }

    const isMobile = (window.innerWidth || 1024) <= 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    const scr = (window.innerWidth && window.innerHeight) ? `${window.innerWidth}×${window.innerHeight}` : '';
    let tz = '';
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch { /* ignore */ }
    const sysLang = (navigator.language || (Array.isArray(navigator.languages) ? navigator.languages[0] : '') || '').trim();
    const payload = {
      visitor_id: visitorId,
      timezone: tz,
      language: sysLang,
      device: isMobile ? 'Mobile' : 'Desktop',
      site_lang: (state.specLang || 'ru').toUpperCase(),
      screen: scr,
      referrer: document.referrer || '',
      path: window.location.pathname || '/',
      dwell_sec: 5,
    };
    try {
      fetch('/api/track-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch { /* ignore */ }
  };

  setTimeout(() => {
    if (document.visibilityState === 'visible') sendRealVisitOnce24h();
  }, 5200);

  // Heartbeat раз в 30 секунд для точного онлайна в /stats (в чат не шлёт)
  setInterval(() => {
    if (document.visibilityState === 'visible' && !isAnalyticsIgnored()) {
      trackEvent({ type: 'heartbeat', visitor_id: visitorId });
    }
  }, 30_000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      sessionMetrics.visibleSince = Date.now();
      trackEvent({ type: 'heartbeat', visitor_id: visitorId });
    }
  });
}

// ---------- Инициализация ----------
async function init() {
  initTelegramWebApp();
  initInfoTooltips();
  initAnalytics();
  window.applyI18n?.(state.specLang);
  updateSpecLangUI();
  updateClusterUI();
  updateAbroadProfileUI();
  updateGrantsVerifiedLine();
  updateCounters();
  renderHomeLivePreview();

  try {
    const r = await fetch(state.tgUser?.id ? `/api/stats?telegram_id=${state.tgUser.id}` : '/api/stats');
    const s = await r.json();

    // Остальные города (кроме основных) — в кастомный стеклянный список
    const main = new Set(['Душанбе', 'Хуҷанд', 'Бохтар', 'Кӯлоб', 'Хоруғ']);
    const others = (s.cities || []).filter((c) => !main.has(c));
    const cityMenu = $('#cselect-city .cselect-menu');
    if (others.length && cityMenu) {
      cityMenu.append(el('li', { class: 'cselect-group-title', role: 'presentation', 'data-i18n': 'other_cities' }, window.t('other_cities')));
      for (const c of others) {
        cityMenu.append(el('li', { class: 'cselect-opt', role: 'option', 'aria-selected': 'false', 'data-value': c }, mmtCityLabel(c)));
      }
    }
    const agMenu = $('#ag-region-menu');
    if (agMenu) {
      for (const reg of s.regions || []) {
        agMenu.append(el('li', { class: 'cselect-opt', role: 'option', 'aria-selected': 'false', 'data-value': reg }, reg));
      }
    }
    if (s.botUsername) {
      state.botUsername = String(s.botUsername).replace(/^@/, '').trim() || 'Stud3x_bot';
      syncBotLinks();
    }
    if (s.ads?.courses) {
      $('#sheet-ad-text').textContent = window.t('info_prefix') + s.ads.courses;
      $('#sheet-ad-box').hidden = false;
    }
  } catch { /* офлайн */ }

  runAnimatedCounters($('#screen-home') || document);
  staggerReveal(document.querySelectorAll('.home-benefits-grid .benefit-card'), 3);
  staggerReveal(document.querySelectorAll('#landing-clusters [data-landing-cluster]'), 5);

  loadMmtMl();
  fetchPrograms();
}

init();
