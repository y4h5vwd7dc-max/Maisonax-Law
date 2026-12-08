/* MAISONAX · обезличивание документов на устройстве (без сервера и без ИИ).
   Находит и заменяет метками: ФИО (в любом падеже, с инициалами, армянские имена), паспорта и ID-карты,
   адреса, телефоны, e-mail, ИНН/СНИЛС/ОГРНИП/ՀՎՀՀ/соцкарты, банковские счета и карты, даты рождения,
   госномера и VIN. Одно и то же лицо получает одну и ту же метку. Таблица соответствия остаётся у пользователя. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.MXAnon = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const L = 'А-Яа-яЁёA-Za-zԱ-Ֆա-և', NB = `(?<![${L}0-9])`, NA = `(?![${L}0-9])`;
  const UP = 'А-ЯЁ', LO = 'а-яё', AUP = 'Ա-Ֆ', ALO = 'ա-և';
  const LABELS = {
    ru: { name: 'ФИО', passport: 'ПАСПОРТ', address: 'АДРЕС', phone: 'ТЕЛЕФОН', email: 'EMAIL', inn: 'ИНН', snils: 'СНИЛС', account: 'СЧЁТ', card: 'КАРТА', birth: 'ДАТА РОЖДЕНИЯ', plate: 'ГОСНОМЕР', vin: 'VIN', social: 'СОЦКАРТА', org: 'ОРГАНИЗАЦИЯ' },
    en: { name: 'NAME', passport: 'PASSPORT', address: 'ADDRESS', phone: 'PHONE', email: 'EMAIL', inn: 'TAX ID', snils: 'SNILS', account: 'ACCOUNT', card: 'CARD', birth: 'BIRTH DATE', plate: 'PLATE', vin: 'VIN', social: 'SOCIAL CARD', org: 'COMPANY' },
    hy: { name: 'ԱԱՀ', passport: 'ԱՆՁՆԱԳԻՐ', address: 'ՀԱՍՑԵ', phone: 'ՀԵՌԱԽՈՍ', email: 'EMAIL', inn: 'ՀՎՀՀ', snils: 'SNILS', account: 'ՀԱՇԻՎ', card: 'ՔԱՐՏ', birth: 'ԾՆՆԴՅԱՆ ԱՄՍԱԹԻՎ', plate: 'ՊԵՏՀԱՄԱՐԱՆԻՇ', vin: 'VIN', social: 'ՀԾՀ', org: 'ԿԱԶՄԱԿԵՐՊՈՒԹՅՈՒՆ' },
  };
  const PRI = { email: 1, card: 2, account: 2, snils: 3, inn: 3, social: 3, passport: 4, phone: 5, birth: 6, vin: 6, plate: 7, address: 8, org: 9, name: 10 };

  // ── проверки ──
  function innOk(v) { const d = String(v).split('').map(Number), k = w => w.reduce((s, x, i) => s + x * d[i], 0) % 11 % 10; if (d.length === 10) return k([2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[9]; if (d.length === 12) return k([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] && k([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11]; return false; }
  function snilsOk(v) { const d = String(v).replace(/\D/g, ''); if (d.length !== 11) return false; const n = d.slice(0, 9).split('').reduce((s, x, i) => s + +x * (9 - i), 0); let c = n < 100 ? n : n % 101; if (c === 100) c = 0; return c === +d.slice(9); }
  function luhn(v) { const d = String(v).replace(/\D/g, ''); if (d.length < 13 || d.length > 19) return false; let s = 0; for (let i = 0; i < d.length; i++) { let x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; } return s % 10 === 0; }

  // частые имена — чтобы находить «Иван Петров» без отчества
  const NAMES = 'Александр Алексей Анатолий Андрей Антон Аркадий Арсений Артём Артем Артур Богдан Борис Вадим Валентин Валерий Василий Виктор Виталий Владимир Владислав Вячеслав Геннадий Георгий Глеб Григорий Даниил Денис Дмитрий Евгений Егор Иван Игорь Илья Кирилл Константин Леонид Максим Марк Матвей Михаил Никита Николай Олег Павел Пётр Петр Роман Руслан Сергей Станислав Степан Тимофей Тимур Фёдор Федор Юрий Ярослав Арам Армен Ашот Гор Давид Карен Левон Нарек Рубен Самвел Сурен Тигран Ваган Ваграм Гагик Айк Акоп Грант Арман Эдгар Эрик Алла Алина Алиса Алёна Алена Анастасия Ангелина Анна Антонина Валентина Валерия Вера Вероника Виктория Галина Дарья Диана Ева Евгения Екатерина Елена Елизавета Жанна Зоя Инна Ирина Карина Кира Кристина Ксения Лариса Лидия Любовь Людмила Маргарита Марина Мария Милана Надежда Наталья Наталия Нина Оксана Ольга Полина Раиса Светлана София Софья Тамара Татьяна Ульяна Юлия Яна Ани Анаит Арпи Асмик Гаянэ Карине Лилит Лусине Мариам Нуне Сусанна Сирануш Армине'.split(' ');
  const NAME_RE_SRC = NAMES.join('|');

  // ── шаблоны ──
  const SUR = `[${UP}][${LO}]+(?:-[${UP}][${LO}]+)?`, NM = `[${UP}][${LO}]+`;
  const PATR = `[${UP}][${LO}]+(?:вич|вна|ична|инична|чна|ьич|ич)(?:а|у|ем|е|ом|ой|ы|ою)?`;
  const RX = {
    email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    phone: /(?<![\d+])(?:\+7|8|\+374|00374)[\s\-(]*\d{2,3}[\s\-)]*\d{2,3}[\s-]*\d{2}[\s-]*\d{2,3}(?!\d)|(?<![\d+])0\d{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g,
    card: /(?<!\d)(?:\d{4}[ -]?){3}\d{4}(?:[ -]?\d{1,3})?(?!\d)/g,
    account: /(?<!\d)[0-9]{5}[ .]?[0-9]{3}[ .]?[0-9][ .]?[0-9]{4}[ .]?[0-9]{7}(?!\d)/g,
    snils: /(?<!\d)\d{3}[- ]?\d{3}[- ]?\d{3}[- ]\d{2}(?!\d)/g,
    inn: /(?<!\d)(\d{12}|\d{10})(?!\d)/g,
    innAm: /(?:ИНН\s*(?:РА)?|ՀՎՀՀ|УНН)\s*:?\s*(\d{8})(?!\d)/g,
    ogrnip: /ОГРНИП\s*:?\s*(\d{15})(?!\d)/g,
    social: /(?:соц(?:иальн[а-я]+)?\.?\s*карт[а-я]*|ОСН|ՀԾՀ|номер\s+соцкарты)\s*(?:№|:)?\s*(\d{10})(?!\d)/gi,
    passRu: /паспорт[а-я]*(?:\s+гражданина\s+(?:РФ|Российской\s+Федерации))?\s*:?\s*(?:серии|серия|сер\.)?\s*\d{2}\s?\d{2}\s*(?:№|номер|N)?\s*\d{6}(?!\d)(?:\s*,?\s*(?:выдан[а-я]*|кем\s+выдан)\s*:?\s*[^;\n]{3,160}?(?=\s*(?:,\s*)?(?:зарегистр|прожива|адрес|тел|именуем|ИНН|СНИЛС|;|\n|$)))?/gi,
    passNum: /(?<!\d)\d{2}\s\d{2}\s(?:№\s*)?\d{6}(?!\d)/g,
    passAm: /(?<![A-Z])[A-Z]{2}\s?\d{7}(?!\d)/g,
    idAm: /(?:ID[\s-]?карт[а-я]*|идентификационн[а-я]+\s+карт[а-я]*|նույնականացման\s+քարտ)\s*:?\s*(?:№\s*)?\d{9}(?!\d)/gi,
    deptCode: /код\s+подразделения\s*:?\s*\d{3}-\d{3}/gi,
    birth: new RegExp(`(?:дата\\s+рождения\\s*:?\\s*|родил[а-я]*\\s+)?\\d{1,2}[./]\\d{1,2}[./]\\d{4}(?:\\s*г(?:ода|\\.)?)?\\s*(?:года\\s+рождения|г\\.\\s?р\\.|г\\.р\\.)|(?:дата\\s+рождения|д\\.р\\.|ծննդյան\\s+ամսաթիվ)\\s*:?\\s*\\d{1,2}[./]\\d{1,2}[./]\\d{4}`, 'gi'),
    plate: /(?<![А-ЯA-Z0-9])[АВЕКМНОРСТУХ]\s?\d{3}\s?[АВЕКМНОРСТУХ]{2}\s?\d{2,3}(?:\s?RUS)?(?![А-ЯA-Z0-9])/g,
    vin: /(?<![A-Z0-9])[A-HJ-NPR-Z0-9]{17}(?![A-Z0-9])/g,
    // адрес после подписи «адрес», «проживающий по адресу», «зарегистрирован по адресу»
    addrLbl: new RegExp(`(?:зарегистрирован[${LO}]*\\s+по\\s+(?:адресу|месту\\s+жительства)|проживающ[${LO}]*\\s+по\\s+адресу|адрес(?:\\s+(?:регистрации|места\\s+жительства|проживания|места\\s+нахождения|для\\s+корреспонденции))?|место\\s+жительства|почтовый\\s+адрес|հասցե)\\s*:?\\s*`, 'gi'),
    // адрес без подписи: [индекс,] [область/край,] г. Город, ул. Улица, д. N[, корп.][, кв. N]
    addrFree: new RegExp(`(?:\\d{6},\\s*)?(?:[${UP}][${LO}]+(?:ая|ий|ой)\\s+(?:обл\\.|область|край)[,\\s]+)?(?:г\\.|город|пос\\.|с\\.|дер\\.)\\s*[${UP}][${LO}-]+(?:[\\s-][${UP}][${LO}]+)?,\\s*(?:ул\\.|улица|пр-?т|проспект|пер\\.|переулок|ш\\.|шоссе|б-р|бульвар|наб\\.|набережная|пл\\.|площадь|мкр\\.?|микрорайон|проезд)\\s*[^,\\n]{2,40},\\s*(?:д\\.|дом)\\s*\\d+[А-Яа-я]?(?:\\/\\d+)?(?:,\\s*(?:корп\\.|корпус|к\\.|стр\\.|строение)\\s*\\d+[А-Яа-я]?)?(?:,\\s*(?:кв\\.|квартира|оф\\.|офис|пом\\.)\\s*\\d+[А-Яа-я]?)?`, 'g'),
    addrAm: new RegExp(`(?:ք\\.|քաղաք)\\s*[${AUP}][${ALO}]+,\\s*[^,\\n]{2,40}\\s(?:փ\\.|փողոց|պող\\.|պողոտա)[^,\\n]{0,10},?\\s*(?:շ\\.|շենք|տ\\.|տուն)\\s*\\d+[^,\\n]{0,4}(?:,\\s*(?:բն\\.|բնակարան)\\s*\\d+)?`, 'g'),
    person: new RegExp(`${NB}(${SUR})\\s+(${NM})\\s+(${PATR})${NA}`, 'g'),
    personNP: new RegExp(`${NB}(${NM})\\s+(${PATR})\\s+(${SUR})${NA}`, 'g'),
    initA: new RegExp(`${NB}(${SUR})\\s+([${UP}])\\.\\s?([${UP}])\\.`, 'g'),
    initB: new RegExp(`${NB}([${UP}])\\.\\s?([${UP}])\\.\\s?(${SUR})${NA}`, 'g'),
    firstLast: new RegExp(`${NB}(${NAME_RE_SRC})(?:а|у|ой|ы|е|ем|ом|ю|я|ей)?\\s+(${SUR})${NA}`, 'g'),
    lastFirst: new RegExp(`${NB}(${SUR})\\s+(${NAME_RE_SRC})(?:а|у|ой|ы|е|ем|ом|ю|я|ей)?${NA}`, 'g'),
    am: new RegExp(`(?<![${L}])([${AUP}][${ALO}]+)\\s+([${AUP}][${ALO}]+(?:յան|յանց|ունի|ունց|յանի|յանը|յանին))(?![${L}])|(?<![${L}])([${AUP}][${ALO}]+(?:յան|ունի|ունց))\\s+([${AUP}][${ALO}]+)(?:\\s+([${AUP}][${ALO}]+(?:ի|այի)))?(?![${L}])`, 'g'),
    org: /(?<![А-Яа-яЁё])(?:ООО|ОАО|ЗАО|ПАО|НАО|АО|МФК|МКК|КПК|ИП|ՍՊԸ|ФАБ|Общество с ограниченной ответственностью|Акционерное общество|Публичное акционерное общество)\s*(?:МФК\s*|МКК\s*)?(?:«[^»\n]{2,80}»|"[^"\n]{2,80}")/g,
  };
  // окончание-падеж у фамилии отрезаем, чтобы «Иванов», «Иванова», «Ивановым» стали одним лицом
  const surKey = s => { s = s.toLowerCase().replace(/ё/g, 'е'); const m = /(ов|ев|ёв|ин|ын|ский|цкий|ской|цкой|ян|енко|ук|юк|ич|дзе|швили|ко)(?:а|у|ым|ой|ом|е|ых|ого|ому|ая|ую|им|их)?$/.exec(s); return m ? s.slice(0, m.index + m[1].length) : s.replace(/(а|у|ым|ой|ом|е|ы|ой|ою)$/, ''); };
  const SKIP_WORDS = /^(Российской|Российская|Федерации|Федерация|Республики|Республика|Армения|Москва|Гражданского|Гражданский|Кодекса|Кодекс|Банк|Банка|Закона|Закон|Суд|Суда|Договор|Договора|Сторона|Стороны|Заказчик|Исполнитель|Продавец|Покупатель|Арендатор|Арендодатель|Заемщик|Заёмщик|Займодавец|Кредитор|Генеральный|Директор|Центральный|Общество|Индивидуальный)$/;

  function anonymize(text, opt) {
    opt = opt || {}; const lang = LABELS[opt.lang] ? opt.lang : 'ru', LB = LABELS[lang];
    const T = String(text || '');
    const spans = [];
    const add = (type, start, end, key) => { if (end <= start) return; const v = T.slice(start, end); if (/^\[[^\]]*\]$/.test(v)) return; spans.push({ type, start, end, value: v, key: key || (type + ':' + v.replace(/[\s\-().]/g, '').toLowerCase()) }); };
    const each = (re, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(T))) { fn(m); if (m[0] === '') re.lastIndex++; } };
    const near = (i, re, back) => re.test(T.slice(Math.max(0, i - (back || 40)), i));

    each(RX.email, m => add('email', m.index, m.index + m[0].length));
    each(RX.card, m => { if (luhn(m[0]) || near(m.index, /(карт|card|քարտ)[^\n]{0,20}$/i, 30)) add('card', m.index, m.index + m[0].length); });
    each(RX.account, m => { if (near(m.index, /(р\/с|р\.\s?с\.|сч[её]т|account|հաշիվ|к\/с)[^\n]{0,30}$/i, 60) && !near(m.index, /к\/с\s*:?\s*$/i, 8)) add('account', m.index, m.index + m[0].length); });
    each(RX.snils, m => { if (snilsOk(m[0])) add('snils', m.index, m.index + m[0].length); });
    each(RX.inn, m => { if (!innOk(m[1])) return; const org = m[1].length === 10; if (org && opt.keepOrgs !== false) return; add('inn', m.index, m.index + m[0].length); });
    each(RX.innAm, m => { if (near(m.index + m[0].length, /(ООО|ՍՊԸ|ЗАО|АО|банк)[^\n]{0,60}$/i, 120) && opt.keepOrgs !== false) return; const s = m.index + m[0].length - m[1].length; add('inn', s, s + m[1].length); });
    each(RX.ogrnip, m => { const s = m.index + m[0].length - m[1].length; add('inn', s, s + 15); });
    each(RX.social, m => { const s = m.index + m[0].length - m[1].length; add('social', s, s + 10); });
    each(RX.passRu, m => add('passport', m.index + (/^паспорт[а-я]*\s*:?\s*/i.exec(m[0]) || [''])[0].length, m.index + m[0].length));
    each(RX.passNum, m => { if (near(m.index, /(паспорт|серия|серии)[^\n]{0,30}$/i, 50)) add('passport', m.index, m.index + m[0].length); });
    each(RX.passAm, m => { if (near(m.index, /(паспорт|passport|անձնագ)[^\n]{0,25}$/i, 40) || /^(AN|AR|AM|AT|AK|AP|AA|AB|AC|AD|AE|AF|AG|AH|AL|AS|AU|AV|AW|AY|AZ|BA|BB|BC)$/.test(m[0].slice(0, 2))) add('passport', m.index, m.index + m[0].length); });
    each(RX.idAm, m => add('passport', m.index, m.index + m[0].length));
    each(RX.deptCode, m => add('passport', m.index, m.index + m[0].length, 'dept:' + m[0].replace(/\D/g, '')));
    each(RX.phone, m => { const d = m[0].replace(/\D/g, ''); if (d.length < 9 || d.length > 12) return; if (/^0/.test(d) && !near(m.index, /(тел|моб|phone|հեռ|контакт)[^\n]{0,20}$/i, 30)) return; if (/^\s*(?:руб|₽|р\.|коп|долл|\$|€|евро|драм|֏|AMD|RUB|USD|EUR|%|тыс|млн)/i.test(T.slice(m.index + m[0].length, m.index + m[0].length + 8))) return; add('phone', m.index, m.index + m[0].length, 'phone:' + d.slice(-9)); });
    each(RX.birth, m => add('birth', m.index, m.index + m[0].length));
    each(RX.plate, m => { if (near(m.index, /(госномер|гос\.?\s*номер|г\/н|регистрационн[а-я]+\s+знак|номер(?:ной)?\s+знак|автомобил|ТС)[^\n]{0,40}$/i, 70)) add('plate', m.index, m.index + m[0].length); });
    each(RX.vin, m => { if (/\d/.test(m[0]) && /[A-Z]/.test(m[0]) && near(m.index, /VIN[^\n]{0,15}$/i, 25)) add('vin', m.index, m.index + m[0].length); });
    // адреса
    each(RX.addrLbl, m => {
      const s = m.index + m[0].length; const rest = T.slice(s, s + 240);
      const end = /(?=\s*(?:,\s*(?:именуем|паспорт|тел|e-?mail|эл\.|ИНН|ОГРН|СНИЛС|в\s+лице|далее|с\s+одной|с\s+другой|р\/с|банк|дата\s+рождения)|;|\n|(?<!(?:^|[\s,.(])(?:г|ул|д|кв|обл|корп|к|стр|пер|пр|пр-т|наб|пос|с|мкр|оф|пом|р-н|респ|ш|б-р|пл))\.\s+[А-ЯЁA-Z]|\(|$))/.exec(rest);
      const a = rest.slice(0, end ? end.index : rest.length).replace(/[\s,.]+$/, '');
      if (a.length >= 8 && /(г\.|город|ул|пр|пер|д\.|дом|кв|обл|край|р-н|\d{6}|Ереван|ք\.|փ\.|շ\.)/i.test(a)) add('address', s, s + a.length, 'addr:' + a.toLowerCase().replace(/[^а-яёa-zա-և0-9]/g, ''));
    });
    each(RX.addrFree, m => add('address', m.index, m.index + m[0].length, 'addr:' + m[0].toLowerCase().replace(/[^а-яёa-z0-9]/g, '')));
    each(RX.addrAm, m => add('address', m.index, m.index + m[0].length, 'addr:' + m[0].toLowerCase().replace(/[^ա-և0-9]/g, '')));
    if (opt.orgs) each(RX.org, m => add('org', m.index, m.index + m[0].length, 'org:' + m[0].replace(/^[^«"]*/, '').toLowerCase()));
    // люди: ключ — фамилия без падежного окончания и первая буква имени
    const people = new Map();
    const person = (start, end, sur, nm) => { if (SKIP_WORDS.test(sur) || SKIP_WORDS.test(nm)) return; const key = 'name:' + surKey(sur) + ':' + nm[0].toLowerCase(); people.set(surKey(sur), key); add('name', start, end, key); };
    each(RX.person, m => person(m.index, m.index + m[0].length, m[1], m[2]));
    each(RX.personNP, m => person(m.index, m.index + m[0].length, m[3], m[1]));
    each(RX.initA, m => person(m.index, m.index + m[0].length, m[1], m[2]));
    each(RX.initB, m => person(m.index, m.index + m[0].length, m[3], m[1]));
    each(RX.firstLast, m => person(m.index, m.index + m[0].length, m[2], m[1]));
    each(RX.lastFirst, m => person(m.index, m.index + m[0].length, m[1], m[2]));
    each(RX.am, m => { if (m[1]) add('name', m.index, m.index + m[0].length, 'name:am:' + m[2].replace(/(ը|ին|ի)$/, '').toLowerCase() + ':' + m[1][0]); else add('name', m.index, m.index + m[0].length, 'name:am:' + m[3].toLowerCase() + ':' + m[4][0]); });
    // отдельные упоминания найденных фамилий («Иванов обязуется…», «у Ивановой»)
    if (people.size) {
      const re = new RegExp(`${NB}([${UP}][${LO}]+(?:-[${UP}][${LO}]+)?)${NA}`, 'g');
      each(re, m => { const k = surKey(m[1]); if (people.has(k) && m[1].length >= 4 && !SKIP_WORDS.test(m[1])) add('name', m.index, m.index + m[0].length, people.get(k)); });
    }
    // пересечения: выигрывает более приоритетный тип, затем более длинный фрагмент
    spans.sort((a, b) => a.start - b.start || (PRI[a.type] - PRI[b.type]) || (b.end - b.start) - (a.end - a.start));
    const keep = [];
    for (const s of spans) {
      const clash = keep.filter(k => s.start < k.end && k.start < s.end);
      if (!clash.length) { keep.push(s); continue; }
      // адрес или паспорт, внутри которого найден другой тип, остаётся целым
      const wins = clash.every(k => (k.end - k.start) < (s.end - s.start) && (s.type === 'address' || s.type === 'passport' || PRI[s.type] < PRI[k.type]) && s.start <= k.start && s.end >= k.end);
      if (wins) { clash.forEach(k => keep.splice(keep.indexOf(k), 1)); keep.push(s); }
    }
    keep.sort((a, b) => a.start - b.start);
    // метки по порядку появления: одно лицо — одна метка
    const num = {}, tok = new Map(), items = [];
    for (const s of keep) {
      let t = tok.get(s.key);
      if (!t) { num[s.type] = (num[s.type] || 0) + 1; t = `[${LB[s.type]}-${num[s.type]}]`; tok.set(s.key, t); items.push({ type: s.type, token: t, value: s.value.trim() }); }
      else { const it = items.find(x => x.token === t); if (it && s.value.trim().length > it.value.length && s.type === 'name') it.value = s.value.trim(); }
      s.token = t;
    }
    let out = '', pos = 0; for (const s of keep) { out += T.slice(pos, s.start) + s.token; pos = s.end; } out += T.slice(pos);
    const counts = {}; items.forEach(i => { counts[i.type] = (counts[i.type] || 0) + 1; });
    return { text: out, items, counts, total: keep.length };
  }
  // обратная подстановка по таблице соответствия (для своих документов)
  function restore(text, items) { let s = String(text || ''); (items || []).slice().sort((a, b) => b.token.length - a.token.length).forEach(i => { s = s.split(i.token).join(i.value); }); return s; }
  return { anonymize, restore, LABELS, innOk, snilsOk, luhn };
});
