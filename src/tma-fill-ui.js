/* MAISONAX · карточка «Данные из договора» на шаге документов.
   Найденное в договоре показывается для проверки; в документы попадает только то, что пользователь подтвердил.
   Всё хранится на устройстве (localStorage: mx_fill — по текущему договору, mx_fill_me — контакты для следующих документов). */
(function () {
  'use strict';
  const X = window.MXF; if (!X) return;
  const Q = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const lang = () => (window.mxI18n && mxI18n.lang) || 'ru';
  const G = { docs() { try { return generatedDocs; } catch (e) { return []; } }, ct() { try { return ctype || ''; } catch (e) { return ''; } }, idx() { try { return activeDocIdx || 0; } catch (e) { return 0; } } };
  const haptic = t => { try { const h = Telegram.WebApp.HapticFeedback; t === 'ok' ? h.notificationOccurred('success') : t === 'bad' ? h.notificationOccurred('error') : h.selectionChanged(); } catch (e) {} };
  const say = m => { try { toast(m); } catch (e) {} };

  // ── тексты ──
  const T = {
    ru: {
      kick: 'Данные для документов', foundH: 'Мы нашли данные в договоре', foundP: 'Проверьте их — и они появятся во всех документах вместо пустых полей.',
      noneH: 'Заполните данные один раз', noneP: 'Имя, адрес и реквизиты договора подставятся во все документы пакета.',
      okH: 'Данные подставлены', okP: n => `Заполнено полей: ${n}. Пустые места остались в квадратных скобках.`,
      check: 'Проверить и подставить', fill: 'Заполнить', edit: 'Изменить', off: 'Убрать',
      title: 'Данные для документов', sub: 'Проверьте каждое поле. В документы попадёт только то, что вы подтвердите.',
      side: 'Ваша роль в договоре', you: 'Вы', other: 'Другая сторона', contract: 'Договор', docs: 'Документы',
      f: { name: 'ФИО или наименование', passport: 'Паспорт: серия, номер, кем и когда выдан', address: 'Адрес', phone: 'Телефон', email: 'E-mail', inn: 'ИНН', ogrn: 'ОГРН', bank: 'Счёт для возврата: банк, номер счёта, БИК', city: 'Ваш город', no: 'Номер договора', date: 'Дата договора', ddate: 'Дата документов' },
      ph: { name: 'Иванов Иван Иванович', passport: '4510 123456, выдан …', address: 'г. Москва, ул. …, д. …, кв. …', phone: '+7 900 000-00-00', email: 'name@mail.ru', inn: '10 или 12 цифр', ogrn: '13 или 15 цифр', bank: 'ПАО Сбербанк, 4081…, БИК 0445…', city: 'Москва', no: '58-2428', date: 'ДД.ММ.ГГГГ', ddate: 'ДД.ММ.ГГГГ' },
      src: 'из договора', saved: 'сохранено ранее', notFound: 'не найдено — можно вписать',
      err: { date: 'Дата в формате ДД.ММ.ГГГГ', pass: 'Проверьте серию и номер паспорта', inn: 'ИНН не проходит проверку контрольной суммы', ogrn: 'ОГРН не проходит проверку контрольной суммы', phone: 'Номер в формате +7 … или +374 …', email: 'Проверьте e-mail' },
      fix: 'Исправьте отмеченные поля', save: 'Подставить в документы', cancel: 'Отмена', clear: 'Очистить',
      priv: 'Данные остаются на вашем устройстве и не отправляются на сервер.', done: n => `Готово: данные подставлены в документы (${n})`, removed: 'Подстановка убрана',
      guess: 'Стороны определены по формам «организация — гражданин». Проверьте роли.', empty: 'Заполните хотя бы одно поле', edited: 'Документы, которые вы правили вручную, оставлены как есть.',
    },
    en: {
      kick: 'Details for documents', foundH: 'We found details in your contract', foundP: 'Check them — they will replace the blanks in every document.',
      noneH: 'Fill in your details once', noneP: 'Your name, address and contract details will appear in every document of the pack.',
      okH: 'Details filled in', okP: n => `Fields filled: ${n}. Blanks remain in square brackets.`,
      check: 'Check and fill in', fill: 'Fill in', edit: 'Edit', off: 'Remove',
      title: 'Details for documents', sub: 'Check every field. Only what you confirm goes into the documents.',
      side: 'Your role in the contract', you: 'You', other: 'Other party', contract: 'Contract', docs: 'Documents',
      f: { name: 'Full name or company name', passport: 'Passport: series, number, issued by and on', address: 'Address', phone: 'Phone', email: 'E-mail', inn: 'Tax ID (INN)', ogrn: 'OGRN', bank: 'Refund account: bank, account number, BIC', city: 'Your city', no: 'Contract number', date: 'Contract date', ddate: 'Document date' },
      ph: { name: 'Ivanov Ivan Ivanovich', passport: '4510 123456, issued by …', address: 'City, street, building, flat', phone: '+7 900 000-00-00', email: 'name@mail.com', inn: '8, 10 or 12 digits', ogrn: '13 or 15 digits', bank: 'Bank, account, BIC', city: 'Moscow', no: '58-2428', date: 'DD.MM.YYYY', ddate: 'DD.MM.YYYY' },
      src: 'from contract', saved: 'saved earlier', notFound: 'not found — you can type it',
      err: { date: 'Use the DD.MM.YYYY format', pass: 'Check the passport series and number', inn: 'The tax ID fails the checksum', ogrn: 'The OGRN fails the checksum', phone: 'Use +7 … or +374 …', email: 'Check the e-mail' },
      fix: 'Fix the highlighted fields', save: 'Fill in the documents', cancel: 'Cancel', clear: 'Clear',
      priv: 'The data stays on your device and is not sent to the server.', done: n => `Done: details filled into the documents (${n})`, removed: 'Filled details removed',
      guess: 'Parties were matched by type (company vs. individual). Please check the roles.', empty: 'Fill in at least one field', edited: 'Documents you edited by hand were left as they are.',
    },
    hy: {
      kick: 'Տվյալներ փաստաթղթերի համար', foundH: 'Պայմանագրում գտանք տվյալներ', foundP: 'Ստուգեք դրանք՝ և դրանք կհայտնվեն բոլոր փաստաթղթերում դատարկ դաշտերի փոխարեն։',
      noneH: 'Լրացրեք տվյալները մեկ անգամ', noneP: 'Անունը, հասցեն և պայմանագրի տվյալները կտեղադրվեն փաթեթի բոլոր փաստաթղթերում։',
      okH: 'Տվյալները տեղադրված են', okP: n => `Լրացված դաշտեր՝ ${n}։ Դատարկ տեղերը մնացել են քառակուսի փակագծերում։`,
      check: 'Ստուգել և տեղադրել', fill: 'Լրացնել', edit: 'Փոխել', off: 'Հեռացնել',
      title: 'Տվյալներ փաստաթղթերի համար', sub: 'Ստուգեք յուրաքանչյուր դաշտ։ Փաստաթղթերում կհայտնվի միայն այն, ինչ հաստատեք։',
      side: 'Ձեր դերը պայմանագրում', you: 'Դուք', other: 'Մյուս կողմը', contract: 'Պայմանագիր', docs: 'Փաստաթղթեր',
      f: { name: 'ԱԱՀ կամ անվանում', passport: 'Անձնագիր՝ սերիա, համար, ում կողմից և երբ է տրված', address: 'Հասցե', phone: 'Հեռախոս', email: 'Էլ. փոստ', inn: 'ՀՎՀՀ / ИНН', ogrn: 'ОГРН', bank: 'Վերադարձի հաշիվ՝ բանկ, հաշվեհամար', city: 'Ձեր քաղաքը', no: 'Պայմանագրի համար', date: 'Պայմանագրի ամսաթիվ', ddate: 'Փաստաթղթերի ամսաթիվ' },
      ph: { name: 'Պետրոսյան Արամ Աշոտի', passport: 'AN1234567', address: 'ք. Երևան, փ. …, շ. …, բն. …', phone: '+374 77 123-456', email: 'name@mail.am', inn: '8 նիշ', ogrn: '13 կամ 15 նիշ', bank: 'Բանկ, հաշվեհամար', city: 'Երևան', no: '1-145/26', date: 'ՕՕ.ԱԱ.ՏՏՏՏ', ddate: 'ՕՕ.ԱԱ.ՏՏՏՏ' },
      src: 'պայմանագրից', saved: 'պահպանված', notFound: 'չի գտնվել — կարող եք լրացնել',
      err: { date: 'Ամսաթիվը՝ ՕՕ.ԱԱ.ՏՏՏՏ ձևաչափով', pass: 'Ստուգեք անձնագրի սերիան և համարը', inn: 'ՀՎՀՀ-ն չի անցնում ստուգումը', ogrn: 'ОГРН-ը չի անցնում ստուգումը', phone: 'Համարը՝ +374 … կամ +7 …', email: 'Ստուգեք էլ. փոստը' },
      fix: 'Ուղղեք նշված դաշտերը', save: 'Տեղադրել փաստաթղթերում', cancel: 'Չեղարկել', clear: 'Մաքրել',
      priv: 'Տվյալները մնում են ձեր սարքում և չեն ուղարկվում սերվեր։', done: n => `Պատրաստ է․ տվյալները տեղադրված են փաստաթղթերում (${n})`, removed: 'Տեղադրումը հեռացված է',
      guess: 'Կողմերը որոշվել են ըստ տեսակի (կազմակերպություն — քաղաքացի)։ Ստուգեք դերերը։', empty: 'Լրացրեք գոնե մեկ դաշտ', edited: 'Ձեռքով խմբագրված փաստաթղթերը թողնվել են անփոփոխ։',
    },
  };
  const ROLE_T = {
    en: { 'Заёмщик': 'Borrower', 'Займодавец': 'Lender', 'Кредитор': 'Creditor', 'Арендатор': 'Tenant', 'Наниматель': 'Tenant', 'Арендодатель': 'Landlord', 'Наймодатель': 'Landlord', 'Покупатель': 'Buyer', 'Продавец': 'Seller', 'Одаряемый': 'Donee', 'Даритель': 'Donor', 'Заказчик': 'Customer', 'Исполнитель': 'Contractor', 'Подрядчик': 'Contractor', 'Принципал': 'Principal', 'Доверитель': 'Principal', 'Комитент': 'Consignor', 'Агент': 'Agent', 'Поверенный': 'Attorney', 'Комиссионер': 'Commission agent', 'Грузоотправитель': 'Shipper', 'Отправитель': 'Sender', 'Перевозчик': 'Carrier', 'Экспедитор': 'Forwarder', 'Поклажедатель': 'Bailor', 'Хранитель': 'Custodian', 'Поставщик': 'Supplier', 'Страхователь': 'Policyholder', 'Застрахованное лицо': 'Insured person', 'Страховщик': 'Insurer', 'Сторона 1': 'Party 1', 'Сторона 2': 'Party 2' },
    hy: { 'Заёмщик': 'Վարկառու', 'Займодавец': 'Փոխատու', 'Кредитор': 'Վարկատու', 'Арендатор': 'Վարձակալ', 'Наниматель': 'Վարձակալ', 'Арендодатель': 'Վարձատու', 'Наймодатель': 'Վարձատու', 'Покупатель': 'Գնորդ', 'Продавец': 'Վաճառող', 'Одаряемый': 'Նվեր ստացող', 'Даритель': 'Նվիրատու', 'Заказчик': 'Պատվիրատու', 'Исполнитель': 'Կատարող', 'Подрядчик': 'Կապալառու', 'Принципал': 'Պրինցիպալ', 'Доверитель': 'Լիազորող', 'Комитент': 'Կոմիտենտ', 'Агент': 'Գործակալ', 'Поверенный': 'Հավատարմատար', 'Комиссионер': 'Կոմիսիոներ', 'Грузоотправитель': 'Բեռնառաքող', 'Отправитель': 'Ուղարկող', 'Перевозчик': 'Փոխադրող', 'Экспедитор': 'Առաքիչ', 'Поклажедатель': 'Ի պահ հանձնող', 'Хранитель': 'Պահառու', 'Поставщик': 'Մատակարար', 'Страхователь': 'Ապահովադիր', 'Застрахованное лицо': 'Ապահովագրված անձ', 'Страховщик': 'Ապահովագրող', 'Сторона 1': 'Կողմ 1', 'Сторона 2': 'Կողմ 2' },
  };
  const L = () => T[lang()] || T.ru;
  const roleT = r => (ROLE_T[lang()] || {})[r] || r;
  const ICO = {
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    bldg: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M8 7h4M8 11h4M8 15h4M3 21h18"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  };
  const svg = (k, s) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;

  // ── состояние ──
  const textNow = () => { const t = Q('#docText'); return t ? t.value : ''; };
  const keyNow = () => X.hash(textNow()) + '|' + G.ct();
  let ex = null, exKey = '';
  function extracted() { const k = keyNow(); if (k !== exKey) { exKey = k; try { ex = X.extract(textNow(), G.ct()); } catch (e) { ex = { contract: {}, parties: [] }; } } return ex; }
  // сохранённое подтверждение действует только для того же договора и того же типа
  function state() { const s = LS.get('mx_fill'); return s && s.key === keyNow() && s.F ? s : null; }
  const B2B = ['bizrent', 'bizserv', 'bizwork', 'cargo', 'supply'];
  function fieldList(ct, cc) {
    const me = ['name', 'passport', 'address', 'phone', 'email', 'inn'];
    if (B2B.includes(ct)) me.push('ogrn');
    if (ct === 'loan') { me.push('bank'); if (cc !== 'am') me.push('city'); }
    const cp = ['name', 'address', 'inn']; if (ct === 'gift') cp.splice(1, 0, 'passport');
    return { me, cp };
  }
  // поля карточки: подтверждённые ранее → найденные в договоре → сохранённые контакты
  function draft(swap) {
    const st = state(), e = extracted();
    const D = X.fieldsFrom(e, swap), src = {};
    for (const s of ['me', 'cp']) for (const k of Object.keys(D[s])) if (D[s][k] && k !== 'role' && k !== 'city') src[s + '.' + k] = 'src';
    if (D.c.no) src['c.no'] = 'src'; if (D.c.date) src['c.date'] = 'src';
    const roles = X.roleNames(G.ct(), e); D.me.role = swap ? roles[1] : roles[0]; D.cp.role = swap ? roles[0] : roles[1];
    const saved = LS.get('mx_fill_me') || {};
    for (const k of ['phone', 'email', 'bank']) if (!D.me[k] && saved[k]) { D.me[k] = saved[k]; src['me.' + k] = 'saved'; }
    D.doc.date = X.today();
    if (st && !!st.swap === !!swap) return { D: JSON.parse(JSON.stringify(st.F)), src: st.src || src };
    return { D, src };
  }
  const isOn = () => !!state();
  const countFilled = F => ['me', 'cp', 'c'].reduce((n, s) => n + Object.entries(F[s] || {}).filter(([k, v]) => k !== 'role' && String(v || '').trim()).length, 0);

  // ── применение к документам ──
  const nativeText = (() => { const d = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'); return n => (d && d.get ? d.get.call(n) : n.textContent); })();
  let skippedEdited = 0;
  function commitEditor() {
    const pre = Q('#docContent'), docs = G.docs();
    if (pre && pre._src === docs && docs[G.idx()]) { docs[G.idx()][1] = nativeText(pre); pre._src = null; }
  }
  // свежий текст генератора (или его перевод) — его можно заполнять; иначе пользователь правил документ вручную
  const fresh = (x, base) => { const ru = x.__ru ? x.__ru[1] : null; if (ru == null) return true; if (base === ru) return true; try { return window.mxI18n && mxI18n.lang !== 'ru' && base === mxI18n.trWith(ru, mxI18n.lang); } catch (e) { return false; } };
  function sync() {
    const docs = G.docs(); if (!Array.isArray(docs) || !docs.length) return;
    const st = state(); skippedEdited = 0;
    docs.forEach(x => {
      if (!Array.isArray(x) || typeof x[1] !== 'string') return;
      const ours = x.__mxOut != null && x[1] === x.__mxOut, base = ours ? x.__mxPre : x[1];
      if (x.__mxOut != null && !ours && !fresh(x, base)) { skippedEdited++; return; } // правки пользователя не трогаем
      if (!st) { x[1] = base; x.__mxOut = x.__mxPre = null; return; }
      const ru = x.__ru ? x.__ru[1] : base, out = X.fillText(ru, base, st.F);
      x.__mxPre = base; x.__mxOut = out; x[1] = out;
    });
  }
  function rerender() { try { commitEditor(); sync(); const pre = Q('#docContent'); if (pre) pre._src = null; if (G.docs().length) renderDocTab(G.idx()); } catch (e) {} }
  if (typeof window.renderDocTab === 'function') {
    const o = window.renderDocTab;
    window.renderDocTab = function (i) { try { commitEditor(); sync(); } catch (e) {} const r = o.apply(this, arguments); try { card(); } catch (e) {} return r; };
  }
  // текст документа показываем как есть: он уже переведён генератором, а имена и адреса нельзя «переводить»
  { const p = Q('#docContent'); if (p) p.setAttribute('data-noi18n', ''); }

  // ── карточка на шаге документов ──
  function card() {
    const sec = Q('#secDocs'), tabs = Q('#docTabs'); if (!sec || !tabs) return;
    let c = Q('#mxFill');
    if (!c) { c = document.createElement('div'); c.id = 'mxFill'; c.setAttribute('data-noi18n', ''); tabs.parentNode.insertBefore(c, tabs); c.addEventListener('click', onCard); }
    const l = L(), st = state(), e = extracted();
    const docs = G.docs(); if (!docs.length) { c.hidden = true; return; } c.hidden = false;
    let cls, ic, h, p, btns, chips = '';
    if (st) {
      cls = 'on'; ic = 'ok'; h = l.okH; p = l.okP(countFilled(st.F));
      btns = `<button type="button" class="mf-b2" data-mf="open">${svg('pen', 15)}<span>${esc(l.edit)}</span></button><button type="button" class="mf-b3" data-mf="off">${esc(l.off)}</button>`;
    } else {
      const D = X.fieldsFrom(e, false), found = [D.me.name, D.cp.name, D.c.no && '№ ' + D.c.no, D.c.date].filter(Boolean);
      if (found.length) { cls = 'found'; ic = 'spark'; h = l.foundH; p = l.foundP; chips = `<div class="mf-chips">${found.slice(0, 4).map(v => `<span>${esc(v)}</span>`).join('')}</div>`; btns = `<button type="button" class="mf-b1" data-mf="open">${esc(l.check)}</button>`; }
      else { cls = 'none'; ic = 'doc'; h = l.noneH; p = l.noneP; btns = `<button type="button" class="mf-b1" data-mf="open">${esc(l.fill)}</button>`; }
    }
    const html = `<div class="mf-card ${cls}"><span class="mf-i">${svg(ic, 20)}</span><div class="mf-t"><small>${esc(l.kick)}</small><b>${esc(h)}</b><p>${esc(p)}</p>${chips}</div><div class="mf-a">${btns}</div></div>`;
    if (c._h !== html) { c.innerHTML = html; c._h = html; }
  }
  function onCard(ev) {
    const b = ev.target.closest('[data-mf]'); if (!b) return;
    haptic();
    if (b.dataset.mf === 'open') openDlg();
    if (b.dataset.mf === 'off') { const st = LS.get('mx_fill'); if (st) { st.key = ''; LS.set('mx_fill', st); } rerender(); card(); say(L().removed); }
  }

  // ── окно проверки ──
  let swap = false, cur = null;
  function dlg() {
    let d = Q('#tmaFill');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'tmaFill'; d.setAttribute('data-noi18n', ''); d.setAttribute('aria-labelledby', 'tflH'); document.body.appendChild(d);
      d.addEventListener('click', onDlg); d.addEventListener('input', onInput); d.addEventListener('cancel', () => haptic());
    }
    return d;
  }
  function field(s, k, D, src) {
    const l = L(), id = `${s}.${k}`, v = (D[s] || {})[k] || '', badge = src[id] ? `<em class="${src[id]}">${esc(src[id] === 'src' ? l.src : l.saved)}</em>` : '';
    const lab = k === 'date' && s === 'doc' ? l.f.ddate : l.f[k], ph = k === 'date' && s === 'doc' ? l.ph.ddate : l.ph[k];
    const mode = /date|inn|ogrn/.test(k) ? ' inputmode="numeric"' : k === 'phone' ? ' inputmode="tel" autocomplete="tel"' : k === 'email' ? ' inputmode="email" autocomplete="email"' : '';
    const big = k === 'passport' || k === 'address' || k === 'bank' || k === 'name';
    const ctl = big ? `<textarea rows="1" data-k="${id}" placeholder="${esc(ph)}" spellcheck="false">${esc(v)}</textarea>` : `<input type="text" data-k="${id}" value="${esc(v)}" placeholder="${esc(ph)}"${mode} spellcheck="false" autocapitalize="off">`;
    return `<label class="mf-f${big ? ' w' : ''}"><span class="mf-l">${esc(lab)}${badge}</span>${ctl}<i class="mf-e" data-e="${id}"></i></label>`;
  }
  function openDlg() {
    const st = state(); swap = st ? !!st.swap : false;
    cur = draft(swap); render(); const d = dlg(); if (!d.open) d.showModal();
    const b = d.querySelector('.mf-b'); if (b) b.scrollTop = 0; fit();
  }
  function render() {
    const l = L(), d = dlg(), { D, src } = cur, e = extracted(), roles = X.roleNames(G.ct(), e), fl = fieldList(G.ct(), window.MX_CC);
    const grp = (s, title, ico, keys) => `<section class="mf-g"><h3>${svg(ico, 16)}<span>${esc(title)}</span></h3><div class="mf-grid">${keys.map(k => field(s, k, D, src)).join('')}</div></section>`;
    d.innerHTML = `<form class="mf" novalidate>
      <header class="mf-h"><span class="mf-hi">${svg('spark', 22)}</span><div><h2 id="tflH">${esc(l.title)}</h2><small>${esc(l.sub)}</small></div>
        <button type="button" class="mf-x" data-mf="close" aria-label="${esc(l.cancel)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="mf-b">
        <div class="mf-side"><span>${esc(l.side)}</span><div class="mf-seg" role="radiogroup">${roles.map((r, i) => `<button type="button" role="radio" aria-checked="${(i === 1) === swap}" data-mf="side" data-v="${i}">${esc(roleT(r))}</button>`).join('')}</div></div>
        ${e.guessed && !state() ? `<p class="mf-note">${esc(l.guess)}</p>` : ''}
        ${grp('me', `${l.you} · ${roleT(D.me.role)}`, 'user', fl.me)}
        ${grp('cp', `${l.other} · ${roleT(D.cp.role)}`, 'bldg', fl.cp)}
        ${grp('c', l.contract, 'doc', ['no', 'date'])}
        ${grp('doc', l.docs, 'cal', ['date'])}
        <p class="mf-priv">${svg('lock', 14)}<span>${esc(l.priv)}</span></p>
      </div>
      <footer class="mf-ft"><button type="button" class="mf-b3" data-mf="clear">${esc(l.clear)}</button><button type="submit" class="mf-ok" data-mf="save">${esc(l.save)}</button></footer>
    </form>`;
    d.querySelector('form').onsubmit = ev => { ev.preventDefault(); save(); };
  }
  // поле растёт по содержимому
  function fit(t) { (t ? [t] : dlg().querySelectorAll('textarea')).forEach(a => { a.style.setProperty('height', 'auto', 'important'); a.style.setProperty('height', Math.min(160, a.scrollHeight + 2) + 'px', 'important'); }); }
  function readForm() {
    const d = dlg(), D = JSON.parse(JSON.stringify(cur.D));
    d.querySelectorAll('[data-k]').forEach(n => { const [s, k] = n.dataset.k.split('.'); (D[s] = D[s] || {})[k] = n.value; });
    return D;
  }
  function onInput(ev) {
    const n = ev.target.closest('[data-k]'); if (!n) return;
    if (n.tagName === 'TEXTAREA') fit(n);
    const e = dlg().querySelector(`[data-e="${n.dataset.k}"]`); if (e && e.textContent) { e.textContent = ''; n.closest('.mf-f').classList.remove('bad'); }
    const id = n.dataset.k; if (cur.src[id]) { delete cur.src[id]; const em = n.closest('.mf-f').querySelector('.mf-l em'); if (em) em.remove(); }
  }
  function onDlg(ev) {
    const d = dlg();
    if (ev.target === d) { d.close(); return; }
    const b = ev.target.closest('[data-mf]'); if (!b) return;
    const a = b.dataset.mf;
    if (a === 'close') { haptic(); d.close(); }
    if (a === 'side') { const v = b.dataset.v === '1'; if (v === swap) return; haptic(); const D = readForm(); swap = v;
      // меняем стороны местами: имя, адрес, паспорт и ИНН переходят к другой роли, контакты остаются вашими
      const t = D.me; D.me = Object.assign({}, D.me, { name: D.cp.name || '', address: D.cp.address || '', passport: D.cp.passport || '', inn: D.cp.inn || '', ogrn: D.cp.ogrn || '' }); D.cp = Object.assign({}, D.cp, { name: t.name || '', address: t.address || '', passport: t.passport || '', inn: t.inn || '', ogrn: t.ogrn || '' });
      const r = D.me.role; D.me.role = D.cp.role; D.cp.role = r;
      // телефон и e-mail из договора принадлежат стороне договора — переходят вместе с ней; вписанные вами остаются
      const mv = {}; ['phone', 'email'].forEach(k => { mv[k] = cur.src['me.' + k] === 'src' || cur.src['cp.' + k] === 'src'; if (mv[k]) { const mine = t[k] || ''; D.me[k] = D.cp[k] || ''; D.cp[k] = mine; } });
      const src = {}; Object.keys(cur.src).forEach(k => { const m = /^(me|cp)\.(name|address|passport|inn|ogrn|phone|email)$/.exec(k); const moves = m && (!/phone|email/.test(m[2]) || mv[m[2]]); src[moves ? (m[1] === 'me' ? 'cp' : 'me') + '.' + m[2] : k] = cur.src[k]; });
      cur = { D, src }; const sc = d.querySelector('.mf-b').scrollTop; render(); d.querySelector('.mf-b').scrollTop = sc; fit(); }
    if (a === 'clear') { haptic(); d.querySelectorAll('[data-k]').forEach(n => { if (n.dataset.k !== 'doc.date') { n.value = ''; } }); cur.src = {}; d.querySelectorAll('.mf-l em').forEach(x => x.remove()); d.querySelectorAll('.mf-f.bad').forEach(x => x.classList.remove('bad')); d.querySelectorAll('.mf-e').forEach(x => x.textContent = ''); fit(); }
  }
  function save() {
    const l = L(), d = dlg(), D = readForm(); let first = null;
    d.querySelectorAll('[data-k]').forEach(n => {
      const code = X.check(n.dataset.k, n.value), e = d.querySelector(`[data-e="${n.dataset.k}"]`);
      e.textContent = code ? l.err[code] : ''; n.closest('.mf-f').classList.toggle('bad', !!code); if (code && !first) first = n;
    });
    if (first) { haptic('bad'); first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); say(l.fix); return; }
    for (const s of ['me', 'cp', 'c', 'doc']) for (const k of Object.keys(D[s] || {})) if (k !== 'role') D[s][k] = X.tidy(`${s}.${k}`, D[s][k]);
    if (!countFilled(D)) { haptic('bad'); say(l.empty); return; }
    // город для мирового судьи — из адреса, если не вписан
    if (!D.me.city) { const m = /(?:г\.|город)\s*([А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?)/.exec(D.me.address || ''); if (m) D.me.city = m[1]; }
    LS.set('mx_fill', { key: keyNow(), F: D, swap, src: cur.src, at: Date.now() });
    const keep = {}; ['phone', 'email', 'bank'].forEach(k => { if (D.me[k]) keep[k] = D.me[k]; }); LS.set('mx_fill_me', keep);
    d.close(); rerender(); card(); haptic('ok');
    say(l.done(G.docs().length) + (skippedEdited ? ' · ' + l.edited : ''));
  }

  // язык сменился — карточка и окно на новом языке; документы перевёл генератор, подстановка повторяется в renderDocTab
  document.addEventListener('mx:lang', () => { const c = Q('#mxFill'); if (c) c._h = ''; card(); const d = Q('#tmaFill'); if (d && d.open) { cur = { D: readForm(), src: cur.src }; render(); fit(); } });
  // документы скрыты/сброшены — карточку прячем
  { const sec = Q('#secDocs'); if (sec) new MutationObserver(() => { try { card(); } catch (e) {} }).observe(sec, { attributes: true, attributeFilter: ['class'] }); }
})();
