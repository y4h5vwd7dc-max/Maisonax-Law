/* MAISONAX · автозаполнение документов данными из договора.
   Принципы: ничего не придумываем; извлекаем только то, что прошло проверку формата;
   в документы подставляется лишь то, что пользователь подтвердил в карточке.
   Модуль без зависимостей: работает в браузере (window.MXF) и в Node (тесты). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.MXF = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ── общие шаблоны ──
  const L = 'А-Яа-яЁёA-Za-z';
  const NB = `(?<![${L}])`, NA = `(?![${L}])`;
  const UP = 'А-ЯЁ', LO = 'а-яё';
  const MON = { 'январ': 1, 'феврал': 2, 'март': 3, 'апрел': 4, 'ма': 5, 'июн': 6, 'июл': 7, 'август': 8, 'сентябр': 9, 'октябр': 10, 'ноябр': 11, 'декабр': 12 };
  const MON_RE = 'января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря';

  const norm = s => String(s || '')
    .replace(/\r/g, '')
    .replace(/[    ]/g, ' ')
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‘’‛′]/g, "'")
    .replace(/[‐‑‒–—―]/g, '—')
    .replace(/[ \t]{2,}/g, ' ');
  const clean = s => String(s || '').replace(/\s+/g, ' ').replace(/^[\s,;:—-]+|[\s,;:—-]+$/g, '').trim();
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const pad = n => String(n).padStart(2, '0');

  // ── проверки ──
  function validDate(d, m, y) {
    d = +d; m = +m; y = +y; if (y < 100) y += 2000;
    if (!(y >= 1950 && y <= 2100 && m >= 1 && m <= 12 && d >= 1)) return null;
    const dim = new Date(y, m, 0).getDate(); if (d > dim) return null;
    return `${pad(d)}.${pad(m)}.${y}`;
  }
  function parseDate(s) {
    s = norm(s).toLowerCase();
    let m = /(\d{1,2})[./](\d{1,2})[./](\d{2,4})/.exec(s); if (m) return validDate(m[1], m[2], m[3]);
    m = /«?\s*(\d{1,2})\s*»?\s*([а-яё]+)\s+(\d{4})/.exec(s);
    if (m) { const k = Object.keys(MON).find(p => m[2].startsWith(p) && (p !== 'ма' || /^ма[йя]$/.test(m[2]))); if (k) return validDate(m[1], MON[k], m[3]); }
    return null;
  }
  const DATE_SRC = `(?:«\\s*\\d{1,2}\\s*»\\s*(?:${MON_RE})\\s+\\d{4}|\\d{1,2}\\s+(?:${MON_RE})\\s+\\d{4}|\\d{1,2}[./]\\d{1,2}[./](?:\\d{4}|\\d{2}(?!\\d)))(?:\\s*г(?:ода|\\.)?)?`;
  function innOk(v) {
    const d = String(v).split('').map(Number), k = (w) => w.reduce((s, x, i) => s + x * d[i], 0) % 11 % 10;
    if (d.length === 10) return k([2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[9];
    if (d.length === 12) return k([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] && k([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11];
    return false;
  }
  function ogrnOk(v) {
    v = String(v); if (!/^\d{13}$|^\d{15}$/.test(v)) return false;
    const n = BigInt(v.slice(0, -1)), mod = v.length === 13 ? 11n : 13n;
    return Number(n % mod % 10n) === +v.slice(-1);
  }
  function phoneNorm(raw) {
    const d = String(raw).replace(/\D/g, '');
    if (/^[78]\d{10}$/.test(d)) return `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9)}`;
    if (/^374\d{8}$/.test(d)) return `+374 ${d.slice(3, 5)} ${d.slice(5, 8)}-${d.slice(8)}`;
    if (/^0\d{8}$/.test(d)) return `+374 ${d.slice(1, 3)} ${d.slice(3, 6)}-${d.slice(6)}`;
    return null;
  }

  // ── стороны договора: пары ролей (основы слов) ──
  const PAIRS = {
    loan: [['заёмщик', 'заемщик'], ['займодав', 'кредитор', 'микрофинанс']],
    rent: [['арендатор', 'наниматель'], ['арендодател', 'наймодател']],
    sale: [['покупател'], ['продав']],
    gift: [['дарител'], ['одаряем']],
    serv: [['заказчик'], ['исполнител']],
    work: [['заказчик'], ['подрядчик']],
    agent: [['принципал', 'доверител', 'комитент'], ['агент', 'поверенн', 'комиссионер']],
    cargo: [['грузоотправител', 'отправител', 'заказчик'], ['перевозчик', 'экспедитор']],
    store: [['поклажедател'], ['хранител']],
    supply: [['покупател'], ['поставщик']],
    ins: [['страховател', 'застрахованн'], ['страховщик']],
  };
  PAIRS.bizrent = PAIRS.rent; PAIRS.bizserv = PAIRS.serv; PAIRS.bizwork = PAIRS.work;
  // как назвать роль в карточке (именительный падеж)
  const ROLE_NAME = { 'заёмщик': 'Заёмщик', 'заемщик': 'Заёмщик', 'займодав': 'Займодавец', 'кредитор': 'Кредитор', 'микрофинанс': 'Займодавец', 'арендатор': 'Арендатор', 'наниматель': 'Наниматель', 'арендодател': 'Арендодатель', 'наймодател': 'Наймодатель', 'покупател': 'Покупатель', 'продав': 'Продавец', 'одаряем': 'Одаряемый', 'дарител': 'Даритель', 'заказчик': 'Заказчик', 'исполнител': 'Исполнитель', 'подрядчик': 'Подрядчик', 'принципал': 'Принципал', 'доверител': 'Доверитель', 'комитент': 'Комитент', 'агент': 'Агент', 'поверенн': 'Поверенный', 'комиссионер': 'Комиссионер', 'грузоотправител': 'Грузоотправитель', 'отправител': 'Отправитель', 'перевозчик': 'Перевозчик', 'экспедитор': 'Экспедитор', 'поклажедател': 'Поклажедатель', 'хранител': 'Хранитель', 'поставщик': 'Поставщик', 'страховател': 'Страхователь', 'застрахованн': 'Застрахованное лицо', 'страховщик': 'Страховщик' };
  const ALL_STEMS = Object.keys(ROLE_NAME).sort((a, b) => b.length - a.length);
  const ROLE_RE = new RegExp(`${NB}(${ALL_STEMS.join('|')})[${LO}]{0,5}${NA}`, 'gi');
  const stemOf = w => { w = String(w).toLowerCase(); return ALL_STEMS.find(s => w.startsWith(s)) || null; };

  // ── поиск лиц и организаций ──
  const SUR = `[${UP}][${LO}]+(?:-[${UP}][${LO}]+)?`, NM = `[${UP}][${LO}]+`;
  const PATR = `[${UP}][${LO}]+(?:вич|вна|ична|инична|чна|ьич|ич)(?:а|у|ем|е|ой|ы)?|[${UP}][${LO}]+\\s(?:оглы|кызы)`;
  const PERSON_RE = new RegExp(`${NB}(${SUR})\\s+(${NM})\\s+(${PATR})${NA}`, 'g');
  const INIT_RE = new RegExp(`${NB}(${SUR})\\s+([${UP}])\\.\\s?([${UP}])\\.`, 'g');
  const ORG_FORMS = 'Общество с ограниченной ответственностью|Публичное акционерное общество|Непубличное акционерное общество|Акционерное общество|Закрытое акционерное общество|Открытое акционерное общество|Микрофинансовая компания|Микрокредитная компания|Кредитный потребительский кооператив|Индивидуальный предприниматель|ООО\\s+МФК|ООО\\s+МКК|ООО|ОАО|ЗАО|ПАО|НАО|АО|МФК|МКК|КПК|ПК|НКО|ФГУП|ГУП|МУП|ТСЖ|СПК|ՍՊԸ|ФАБ|УКО';
  const ORG_RE = new RegExp(`${NB}(${ORG_FORMS})\\s*(?:(?:МФК|МКК)\\s*)?(?:«([^»\\n]{2,80})»|"([^"\\n]{2,80})")`, 'g');
  const BANK_RE = /(?<![А-Яа-яЁё])(ПАО|АО)\s+(Сбербанк|ВТБ|Совкомбанк|Почта Банк|Банк\s+[«"]?[А-ЯЁ][А-Яа-яЁё-]+[»"]?)/g;
  const IP_RE = new RegExp(`${NB}(?:ИП|Индивидуальн[${LO}]+\\s+предпринимател[${LO}]+)\\s+(${SUR}\\s+(?:${NM}\\s+(?:${PATR})|[${UP}]\\.\\s?[${UP}]\\.))`, 'g');

  // падеж: приводим ФИО к именительному только в простых и надёжных случаях
  function nominative(sur, nm, patr) {
    let s = sur, n = nm, p = patr;
    const fem = /(вна|ична|инична|чна|кызы)$/.test(p.replace(/(ой|е|у|ы)$/, '')) || /(вной|вне|вну|вны|чной|чне|чну)$/.test(p);
    if (!fem && /(вича|вичу|вичем|виче)$/.test(p)) { p = p.replace(/(вича|вичу|вичем|виче)$/, 'вич'); n = n.replace(/(а|у|ем|е|я|ю)$/, m => ({ 'а': '', 'у': '', 'ем': '', 'е': '' })[m] ?? m); s = s.replace(/(ова|ева|ина|ына|ого|ому|ым|ом)$/, m => ({ 'ова': 'ов', 'ева': 'ев', 'ина': 'ин', 'ына': 'ын' })[m] ?? m); return null; }
    if (fem && /(вной|вне|вну|вны|чной|чне|чну)$/.test(p)) return null;
    return `${s} ${n} ${p}`;
  }

  function findEntities(T) {
    const out = [];
    const push = (e) => { if (!out.some(x => e.start < x.end && x.start < e.end)) out.push(e); };
    let m;
    IP_RE.lastIndex = 0; while ((m = IP_RE.exec(T))) push({ kind: 'org', name: 'ИП ' + clean(m[1]), start: m.index, end: m.index + m[0].length });
    ORG_RE.lastIndex = 0; while ((m = ORG_RE.exec(T))) { const nm = clean(m[2] || m[3]); if (nm.length < 2) continue; push({ kind: 'org', name: `${m[1].replace(/\s+/g, ' ')} «${nm}»`, start: m.index, end: m.index + m[0].length }); }
    BANK_RE.lastIndex = 0; while ((m = BANK_RE.exec(T))) push({ kind: 'org', name: `${m[1]} ${clean(m[2]).replace(/^Банк\s+[«"]?/, 'Банк «').replace(/[»"]?$/, m[2].includes('Банк ') ? '»' : '')}`, start: m.index, end: m.index + m[0].length });
    PERSON_RE.lastIndex = 0;
    while ((m = PERSON_RE.exec(T))) {
      const before = T.slice(Math.max(0, m.index - 60), m.index);
      if (/в\s+лице\s+([а-яё-]+\s+){0,4}$/i.test(before) || /(директор[а-я]*|представител[а-я]*|доверенност[а-я]*)\s*$/i.test(before)) continue; // подписант организации, не сторона
      const nom = nominative(m[1], m[2], m[3]); if (!nom) continue; // косвенный падеж — не рискуем
      push({ kind: 'person', name: nom, start: m.index, end: m.index + m[0].length });
    }
    INIT_RE.lastIndex = 0;
    while ((m = INIT_RE.exec(T))) {
      const before = T.slice(Math.max(0, m.index - 60), m.index);
      if (/в\s+лице\s+([а-яё-]+\s+){0,4}$/i.test(before)) continue;
      push({ kind: 'person', name: `${m[1]} ${m[2]}. ${m[3]}.`, initials: true, start: m.index, end: m.index + m[0].length });
    }
    return out.sort((a, b) => a.start - b.start);
  }

  // ── реквизиты рядом со стороной ──
  // конец предложения — точка, но не после сокращений в адресе (г. ул. д. кв. …)
  const SENT_END = `(?<!(?:^|[\\s,.(])(?:г|ул|д|кв|пр|пр-т|просп|обл|корп|к|стр|пер|наб|ш|б-р|бул|пос|п|с|мкр|респ|р-н|оф|пом|эт|лит|вл|пл|тер|снт|дер|х))\\.\\s+[${UP}]`;
  const ADDR_HINT = /(г\.|город|ул\.|улица|пр-?т|проспект|пер\.|переулок|ш\.|шоссе|б-р|бульвар|наб\.|д\.\s*\d|дом\s*\d|кв\.|корп|стр\.|обл\.|область|край|р-н|район|респ|\b\d{6}\b|Ереван|марз|пос\.|с\.\s|мкр)/i;
  function details(seg) {
    const r = {};
    let m = new RegExp(`паспорт[${LO}]*(?:\\s+гражданина\\s+(?:РФ|Российской Федерации|РА|Республики Армения))?\\s*:?\\s*(?:серии|серия|сер\\.)?\\s*(\\d{2}\\s?\\d{2})\\s*(?:№|номер|N|н\\.)?\\s*(\\d{6})(?!\\d)`, 'i').exec(seg);
    if (m) {
      let p = `${m[1].replace(/\s/g, '')} ${m[2]}`;
      const rest = seg.slice(m.index + m[0].length, m.index + m[0].length + 260);
      const iss = /^\s*,?\s*(?:выдан[а-я]*|кем выдан)\s*:?\s*(.+?)(?=\s*(?:,\s*)?(?:дата выдачи|код подразделения|к\.\s?п\.|,\s*зарегистр|,\s*прожива|,\s*адрес|,\s*тел|;|\(|именуем|\n|$))/i.exec(rest);
      if (iss) {
        let who = clean(iss[1]); const dm = new RegExp(`[,\\s]*(${DATE_SRC})$`, 'i').exec(who);
        let when = null; if (dm) { when = parseDate(dm[1]); who = clean(who.slice(0, dm.index)); }
        if (!when) { const d2 = new RegExp(`(?:дата выдачи\\s*:?\\s*)?(${DATE_SRC})`, 'i').exec(rest.slice(iss.index + iss[0].length, iss.index + iss[0].length + 60)); if (d2) when = parseDate(d2[1]); }
        if (who.length >= 3 && who.length <= 160 && !/\d{6,}/.test(who)) p += `, выдан ${who}`;
        if (when) p += `, ${when}`;
      }
      const code = /(?:код подразделения|к\.\s?п\.)\s*:?\s*(\d{3}-\d{3})/i.exec(rest); if (code) p += `, код подразделения ${code[1]}`;
      r.passport = p;
    } else if ((m = /паспорт[а-я]*\s*:?\s*(?:№\s*)?([A-Z]{2}\s?\d{7})(?!\d)/i.exec(seg))) r.passport = m[1].replace(/\s/g, '').toUpperCase();
    else if ((m = /(?:ID[\s-]?карт[а-я]*|идентификационн[а-я]+\s+карт[а-я]*)\s*:?\s*(?:№\s*)?(\d{9})(?!\d)/i.exec(seg))) r.passport = 'ID-карта ' + m[1];
    const am = new RegExp(`(?:зарегистрирован[${LO}]*\\s+(?:по\\s+адресу|по\\s+месту\\s+жительства)|проживающ[${LO}]*\\s+по\\s+адресу|адрес(?:\\s+(?:регистрации|места\\s+жительства|проживания|места\\s+нахождения))?|место\\s+(?:жительства|нахождения)|юридический\\s+адрес|местонахождение)\\s*:?\\s*(.{6,220}?)(?=\\s*(?:,\\s*(?:именуем|паспорт|тел|e-?mail|эл\\.|инн|огрн|кпп|в\\s+лице|далее|с\\s+одной|с\\s+другой|почтов|р/с|банк)|;|\\n|${SENT_END}|\\.$|\\(|$))`, 'i').exec(seg);
    if (am) { const a = clean(am[1]).replace(/\.$/, ''); if (ADDR_HINT.test(a) && a.length >= 8) r.address = a; }
    if ((m = /(?:^|[^А-Яа-яЁё])ИНН\s*:?\s*(\d{12}|\d{10})(?!\d)/.exec(seg)) && innOk(m[1])) r.inn = m[1];
    if ((m = /(?:ИНН\s+РА|ՀՎՀՀ|УНН|ИНН\s*\(РА\))\s*:?\s*(\d{8})(?!\d)/.exec(seg))) r.inn = m[1];
    if ((m = /ОГРН(?:ИП)?\s*:?\s*(\d{15}|\d{13})(?!\d)/.exec(seg)) && ogrnOk(m[1])) r.ogrn = m[1];
    if ((m = /(?:тел(?:ефон)?[а-я]*\.?|моб\.?|т\.)\s*:?\s*(\+?\d[\d\s\-()]{8,18}\d)/i.exec(seg))) { const ph = phoneNorm(m[1]); if (ph) r.phone = ph; }
    if ((m = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(seg))) r.email = m[0];
    return r;
  }

  // ── главное: извлечение ──
  function extract(text, ctype) {
    const T = norm(text), head = T.slice(0, 900);
    const res = { contract: {}, parties: [], pair: PAIRS[ctype] || null };
    // номер договора
    let m = /догов[а-яё]*[^№\n]{0,80}?(?:№|N|No\.?)\s*([A-Za-zА-Яа-яЁё0-9][A-Za-zА-Яа-яЁё0-9\-\/.]{0,30})/i.exec(head);
    if (m) { const no = m[1].replace(/[.\-\/]+$/, ''); if (!/^от$/i.test(no) && /\d/.test(no)) res.contract.no = no; }
    // дата договора: «№ … от ДАТА», затем первая дата шапки (не дата выдачи паспорта и не дата рождения)
    m = new RegExp(`(?:№|N)\\s*\\S+\\s+от\\s+(${DATE_SRC})`, 'i').exec(head) || new RegExp(`догов[${LO}]*[^\\n.]{0,60}?\\sот\\s+(${DATE_SRC})`, 'i').exec(head);
    if (m) res.contract.date = parseDate(m[1]);
    if (!res.contract.date) {
      const re = new RegExp(DATE_SRC, 'gi'); let d;
      while ((d = re.exec(T.slice(0, 600)))) { const b = T.slice(Math.max(0, d.index - 70), d.index); if (/(выдан|рождени|г\.\s?р\.|дата выдачи)[^.\n]*$/i.test(b) || /^\s*(?:г\.?|года)?\s*(?:рожд|г\.\s?р)/i.test(T.slice(d.index + d[0].length, d.index + d[0].length + 25))) continue; res.contract.date = parseDate(d[0]); if (res.contract.date) break; }
    }
    // город: в шапке до первой стороны
    const ents = findEntities(T), firstEnt = ents.length ? ents[0].start : 400;
    m = new RegExp(`(?:^|[\\s,(])(?:г\\.|город)\\s*([${UP}][${LO}]+(?:-[${UP}][${LO}]+)?)`).exec(T.slice(0, Math.min(firstEnt, 500)));
    if (m && !/^(Ул|Улица)/.test(m[1])) res.contract.city = m[1].replace(/\s+(Российская|Республика).*$/, '');
    else if (/(?:^|[\s,(])Ереван(?![а-яё])/.test(T.slice(0, Math.min(firstEnt, 500)))) res.contract.city = 'Ереван';

    // привязка ролей к лицам
    const roleHits = []; ROLE_RE.lastIndex = 0; let r;
    while ((r = ROLE_RE.exec(T))) roleHits.push({ stem: stemOf(r[1]), pos: r.index, end: r.index + r[0].length });
    const assign = new Map(); // entity index → stem
    ents.forEach((e, i) => {
      const next = ents[i + 1] ? ents[i + 1].start : T.length;
      const tail = T.slice(e.end, Math.min(next, e.end + 420));
      // «…, именуемый в дальнейшем „Заёмщик“» / «(далее — Заёмщик)» / «(Арендатор)»
      const nm = new RegExp(`(?:именуем[${LO}]*|далее(?:\\s+по\\s+тексту)?)\\s*[—-]?\\s*(?:в\\s+дальнейшем\\s*)?[—-]?\\s*[«"(]?\\s*(${ALL_STEMS.join('|')})[${LO}]{0,5}`, 'i').exec(tail)
        || new RegExp(`^\\s*[,]?\\s*\\(\\s*(?:далее\\s*[—-]?\\s*)?[«"]?\\s*(${ALL_STEMS.join('|')})[${LO}]{0,5}[»"]?\\s*\\)`, 'i').exec(tail);
      if (nm) { assign.set(i, stemOf(nm[1])); return; }
      // «Заёмщик: Иванов Иван Иванович» — роль непосредственно перед лицом
      const before = T.slice(Math.max(0, e.start - 40), e.start);
      const lb = new RegExp(`(${ALL_STEMS.join('|')})[${LO}]{0,5}\\s*(?:\\([^)]{0,30}\\))?\\s*[:—-]\\s*(?:гражданин[${LO}]*\\s+(?:РФ|РА)?\\s*)?$`, 'i').exec(before);
      if (lb) assign.set(i, stemOf(lb[1]));
    });
    const pair = res.pair;
    // запасной вариант для займа: одна организация и одно лицо в шапке
    if (ctype === 'loan' && ![...assign.values()].length) {
      const top = ents.filter(e => e.start < 1500), orgs = top.filter(e => e.kind === 'org'), ppl = top.filter(e => e.kind === 'person');
      if (orgs.length === 1 && ppl.length === 1) { assign.set(ents.indexOf(orgs[0]), 'займодав'); assign.set(ents.indexOf(ppl[0]), 'заёмщик'); res.guessed = true; }
    }
    // собираем стороны: одна роль — одно лицо (первое упоминание), реквизиты — из шапки и из блока «Реквизиты сторон»
    const byStem = new Map();
    assign.forEach((stem, i) => {
      if (!stem) return; const e = ents[i];
      const key = (pair && (pair[0].includes(stem) ? 'me' : pair[1].includes(stem) ? 'cp' : null)) || stem;
      const next = ents.find((x, j) => j > i && assign.has(j) && assign.get(j) !== stem);
      const seg = T.slice(e.start, next ? next.start : Math.min(T.length, e.end + 700));
      const d = details(seg);
      const prev = byStem.get(key);
      if (!prev) byStem.set(key, { key, stem, role: ROLE_NAME[stem] || cap(stem), kind: e.kind, name: e.name, initials: !!e.initials, ...d });
      else {
        if (prev.initials && !e.initials && e.name.split(' ')[0] === prev.name.split(' ')[0]) { prev.name = e.name; prev.initials = false; }
        for (const k of ['passport', 'address', 'inn', 'ogrn', 'phone', 'email']) if (!prev[k] && d[k]) prev[k] = d[k];
      }
    });
    res.parties = [...byStem.values()];
    return res;
  }

  // ── поля для документов ──
  const EMPTY = () => ({ name: '', passport: '', address: '', phone: '', email: '', inn: '', ogrn: '', bank: '', city: '' });
  function fieldsFrom(ex, swap) {
    const pick = k => ex.parties.find(p => p.key === k);
    let me = pick('me'), cp = pick('cp'); if (swap) [me, cp] = [cp, me];
    const F = { me: Object.assign(EMPTY(), me || {}), cp: Object.assign(EMPTY(), cp || {}), c: { no: ex.contract.no || '', date: ex.contract.date || '', city: ex.contract.city || '' }, doc: { date: '' } };
    for (const s of ['me', 'cp']) { delete F[s].key; delete F[s].stem; delete F[s].kind; delete F[s].initials; F[s].role = (s === 'me' ? me : cp) ? (s === 'me' ? me : cp).role : ''; }
    const cityOf = a => { const m = /(?:г\.|город)\s*([А-ЯЁ][а-яё]+(?:[\s-][А-ЯЁ][а-яё]+)?)/.exec(a || '') || /(Ереван)/.exec(a || ''); return m ? m[1] : ''; };
    F.me.city = cityOf(F.me.address);
    return F;
  }
  // роли для выбора стороны в карточке
  function roleNames(ctype, ex) {
    const p = PAIRS[ctype]; const found = k => (ex && ex.parties.find(x => x.key === k) || {}).role;
    if (!p) return [found('me') || 'Сторона 1', found('cp') || 'Сторона 2'];
    return [found('me') || ROLE_NAME[p[0][0]], found('cp') || ROLE_NAME[p[1][0]]];
  }

  // ── подстановка в текст документа ──
  const PH_RE = /\[[^\]\[\n]{1,90}\]/g;
  // что означает одна часть заглушки (по русскому тексту)
  function partKey(p) {
    p = p.trim().toLowerCase().replace(/ё/g, 'е');
    if (/^(фио|ваше фио|фио заемщика|фио заявителя|фио \/ наименование|фио \/ наименование заявителя|фио\/организация)$/.test(p)) return 'P.name';
    if (/^(наименование \/ фио контрагента|наименование мфо|наименование банка \/ кредитной организации)$/.test(p)) return 'cp.name';
    if (/^(адрес контрагента|юридический адрес мфо|адрес кредитора)$/.test(p)) return 'cp.address';
    if (/^(ваш адрес|адрес заявителя)$/.test(p)) return 'me.address';
    if (/^адрес$/.test(p)) return 'P.address';
    if (/^(серия, номер, выдан|номер, кем и когда выдан|паспорт)$/.test(p)) return 'P.passport';
    if (/^(ваш телефон|телефон)$/.test(p)) return 'P.phone';
    if (/^e-mail$/.test(p)) return 'P.email';
    if (/^(инн|инн ра)$/.test(p)) return 'P.inn';
    if (/^огрн$/.test(p)) return 'P.ogrn';
    if (/^номер договора$/.test(p)) return 'c.no';
    if (/^ваш город$/.test(p)) return 'me.city';
    if (/^(сч[её]т, банк, бик|банк, номер сч[её]та)$/.test(p)) return 'me.bank';
    return null;
  }
  // чья это строка: ближайшая подсказка перед заглушкой («Даритель:», «Ответчик:», «От:», «Подпись»)
  function sideByContext(before, inner, F) {
    const lo = x => x.toLowerCase().replace(/ё/g, 'е');
    const il = lo(inner);
    if (/контрагент/.test(il)) return 'cp';
    if (/заявител|заемщик/.test(il)) return 'me';
    const line = lo(before.slice(before.lastIndexOf('\n') + 1));
    const cues = [];
    const stemsOf = side => { const r = F && F[side] && F[side].role; const st = r ? stemOf(lo(r)) : null; return st ? [lo(st)] : []; };
    for (const side of ['me', 'cp']) for (const st of stemsOf(side)) cues.push([st, side]);
    [['ответчик', 'cp'], ['контрагент', 'cp'], ['истец', 'me'], ['заявител', 'me'], ['от:', 'me'], ['подпись', 'me']].forEach(c => cues.push(c));
    let best = null, at = -1;
    for (const [w, side] of cues) { const i = line.lastIndexOf(w); if (i > at) { at = i; best = side; } }
    return best || 'me';
  }
  // план подстановки по русскому тексту: для каждой строки — список заглушек с ключами частей
  function plan(ru, F) {
    return String(ru).split('\n').map((line, li, all) => {
      const out = []; let m; const re = new RegExp(PH_RE.source, 'g');
      const prevTail = li ? all[li - 1].slice(-60) + '\n' : '';
      while ((m = re.exec(line))) {
        const inner = m[0].slice(1, -1), before = prevTail + line.slice(0, m.index), after = line.slice(m.index + m[0].length, m.index + m[0].length + 30);
        let parts;
        if (inner === '__' && /организация\s*:/i.test(before) && /(ИНН(?:\s+РА)?|,\s*адрес)\s*$/.test(before)) parts = [/адрес\s*$/.test(before) ? 'cp.address' : 'cp.inn'];
        else if (/^(дата|__)$/i.test(inner)) {
          if (/полис[^\n]{0,40}$/i.test(before)) parts = [null];
          else if (/(№|N)\s*(\[[^\]]*\]|\S+)\s+от\s*$/i.test(before) || /догов[а-яё]*[^\n]{0,60}\sот\s*$/i.test(before)) parts = ['c.date'];
          else if (/^\s*между\s/i.test(after) && /(^|\n)\s*$/.test(before)) parts = ['c.date'];
          else if (/(^|\n)\s*дата\s*:\s*$/i.test(before)) parts = ['doc.date'];
          else parts = [null];
        } else if (/^номер$/i.test(inner)) parts = [/догов[^\n]{0,80}(№|N)\s*$/i.test(before) ? 'c.no' : null];
        else if (/наименование страховой|^юридический адрес$|номер полиса|^реквизиты$|^дата претензии$/i.test(inner)) parts = [null];
        else {
          const who = sideByContext(before, inner, F), fix = k => k ? k.replace(/^P\./, who + '.') : null;
          const whole = partKey(inner);
          parts = whole ? [fix(whole)] : inner.split(/,\s+/).map(p => fix(partKey(p)));
        }
        out.push({ ph: m[0], parts });
      }
      return out;
    });
  }
  const get = (F, k) => { if (!k) return ''; const [a, b] = k.split('.'); return (F[a] && F[a][b]) ? String(F[a][b]).replace(/\s+/g, ' ').trim() : ''; };
  // одна заглушка → значение; в составной недостающие части остаются в скобках на языке текста, порядок сохраняется
  function one(ph, p, F) {
    if (!p || p.parts.every(k => !k)) return ph;
    if (p.parts.length === 1) return get(F, p.parts[0]) || ph;
    const labels = ph.slice(1, -1).split(/,\s+/);
    if (labels.length !== p.parts.length) { const all = p.parts.map(k => get(F, k)); return all.every(Boolean) ? all.join(', ') : ph; }
    const seq = []; let miss = [];
    p.parts.forEach((k, j) => { const v = get(F, k); if (v) { if (miss.length) { seq.push(`[${miss.join(', ')}]`); miss = []; } seq.push(v); } else miss.push(labels[j]); });
    if (miss.length) seq.push(`[${miss.join(', ')}]`);
    return seq.some(x => !x.startsWith('[')) ? seq.join(', ') : ph;
  }
  // применить план к тексту (русскому или переведённому): строки переводятся по одной, поэтому сверяем построчно,
  // строку с другим числом заглушек не трогаем
  function applyPlan(txt, pl, F) {
    const lines = String(txt).split('\n'); if (lines.length !== pl.length) return txt;
    return lines.map((line, i) => {
      const lp = pl[i], n = (line.match(PH_RE) || []).length; if (!lp.length || n !== lp.length) return line;
      let j = 0; return line.replace(PH_RE, ph => one(ph, lp[j++], F));
    }).join('\n');
  }
  // текст документа с подстановкой: ru — исходный русский текст генератора, cur — показываемый (русский или перевод)
  function fillText(ru, cur, F) { if (typeof ru !== 'string' || typeof cur !== 'string') return cur; return applyPlan(cur, plan(ru, F), F); }
  const countPH = s => (String(s).match(PH_RE) || []).length;
  function hash(s) { s = norm(s); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + s.length; }
  const today = () => { const d = new Date(); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; };
  // проверка значений из карточки: '' — порядок, иначе код ошибки
  function check(k, v) {
    v = String(v || '').trim(); if (!v) return '';
    if (/\.date$/.test(k)) return parseDate(v) ? '' : 'date';
    if (/passport$/.test(k)) return /\d{2}\s?\d{2}\s?\d{6}|[A-Z]{2}\s?\d{7}|\d{9}/i.test(v) ? '' : 'pass';
    if (/\.inn$/.test(k)) return /^\d{8}$/.test(v) || innOk(v) ? '' : 'inn';
    if (/\.ogrn$/.test(k)) return ogrnOk(v) ? '' : 'ogrn';
    if (/\.phone$/.test(k)) return phoneNorm(v) ? '' : 'phone';
    if (/\.email$/.test(k)) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'email';
    return '';
  }
  // приведение к единому виду при сохранении
  function tidy(k, v) {
    v = String(v || '').replace(/\s+/g, ' ').trim(); if (!v) return '';
    if (/\.date$/.test(k)) return parseDate(v) || v;
    if (/\.phone$/.test(k)) return phoneNorm(v) || v;
    if (/\.(inn|ogrn)$/.test(k)) return v.replace(/\s/g, '');
    return v;
  }
  return { extract, fieldsFrom, roleNames, plan, applyPlan, fillText, countPH, stemOf, hash, today, check, tidy, ROLE_NAME, parseDate, innOk, ogrnOk, phoneNorm, PAIRS, norm };
});
