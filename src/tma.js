/* ===== MAISONAX · Telegram Mini App слой =====
   Подключается последним. Логику анализа не трогает: связывает сайт с Telegram, добавляет меню-шторку,
   живой чат с оператором, панель администратора и вход через Telegram вместо регистрации. */
(function () {
  'use strict';
  const TGW = window.Telegram && window.Telegram.WebApp;
  const W = TGW && TGW.initData ? TGW : null;
  const Q = s => document.querySelector(s);
  const E = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = s => (window.mxI18n && mxI18n.lang !== 'ru') ? mxI18n.tr(s) : s;
  const say = m => { try { toast(tr(m)); } catch (e) {} };
  const ver = v => W && W.isVersionAtLeast && W.isVersionAtLeast(v);
  const H = {
    tap() { try { W && W.HapticFeedback.impactOccurred('light'); } catch (e) {} },
    ok() { try { W && W.HapticFeedback.notificationOccurred('success'); } catch (e) {} },
    bad() { try { W && W.HapticFeedback.notificationOccurred('error'); } catch (e) {} },
    sel() { try { W && W.HapticFeedback.selectionChanged(); } catch (e) {} }
  };
  // даты и «сколько прошло» — на языке интерфейса
  const LNG = () => (window.mxI18n && mxI18n.lang) || 'ru';
  const LOC = () => ({ ru: 'ru-RU', en: 'en-GB', hy: 'hy-AM' })[LNG()] || 'ru-RU';
  const AGO = { ru: ['только что', ' мин назад', ' ч назад', 'Сегодня', 'Вчера'], en: ['just now', ' min ago', ' h ago', 'Today', 'Yesterday'], hy: ['հենց նոր', ' րոպե առաջ', ' ժ առաջ', 'Այսօր', 'Երեկ'] };
  const A_ = i => (AGO[LNG()] || AGO.ru)[i];
  const HYM = ['հունվարի', 'փետրվարի', 'մարտի', 'ապրիլի', 'մայիսի', 'հունիսի', 'հուլիսի', 'օգոստոսի', 'սեպտեմբերի', 'հոկտեմբերի', 'նոյեմբերի', 'դեկտեմբերի'];
  const dLong = (t, short) => { const d = new Date(t); if (LNG() === 'hy') return d.getDate() + ' ' + (short ? HYM[d.getMonth()].slice(0, 3) : HYM[d.getMonth()]); return d.toLocaleDateString(LOC(), { day: 'numeric', month: short ? 'short' : 'long' }); };
  const dNum = t => { const d = new Date(t); return LNG() === 'hy' ? [d.getDate(), d.getMonth() + 1, d.getFullYear()].map(x => String(x).padStart(2, '0')).join('.') : d.toLocaleDateString(LOC()); };
  const ago = t => { const d = (Date.now() - t) / 6e4; if (d < 1) return A_(0); if (d < 60) return Math.round(d) + A_(1); if (d < 1440) return Math.round(d / 60) + A_(2); return dLong(t, true); };
  const hm = t => new Date(t).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' });
  const dt = t => new Date(t).toLocaleString(LOC(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const dayLbl = t => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return A_(3); n.setDate(n.getDate() - 1); if (d.toDateString() === n.toDateString()) return A_(4); return dLong(t); };
  const IC = {
    ai: '<path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18.4 5.6l-2.1 2.1M21 12h-3"/><path d="M7 21h10M12 17v4"/><path d="M8.5 13.5a3.5 3.5 0 1 1 7 0c0 1.5-1 2.5-1.5 3.5h-4c-.5-1-1.5-2-1.5-3.5z"/>',
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    check: '<path d="M9 3h6l1 2h3v16H5V5h3z"/><path d="M9 13l2 2 4-4"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    help: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 16.5h.01"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    inbox: '<path d="M3 13h5l1 3h6l1-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>', bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01"/>',
    burger: '<path d="M4 7h16M4 12h16M4 17h10"/>', headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M19 20a3 3 0 0 1-3 2h-3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>', card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
    journal: '<path d="M6 3h11a2 2 0 0 1 2 2v16H8a2 2 0 0 1-2-2z"/><path d="M6 19a2 2 0 0 1 2-2h11M10 7h5M10 11h5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    case: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/>', gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 6 3-6M12 9v12"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21a2 2 0 0 0 4 0"/>', text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    end: '<path d="M18 6L6 18M6 6l12 12"/>', swap: '<path d="M7 4l-4 4 4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>', hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7 6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.5-1.6L8 14"/>',
    fire: '<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-9-1 3-3 4-4 4 0-3-1-5-3-7 0 5-3 7-3 12a7 7 0 0 0 7 7z"/>', note: '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4M8 9h8M8 13h5"/>'
  };
  const svg = (k, w) => `<svg viewBox="0 0 24 24" width="${w || 22}" height="${w || 22}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
  const ava = (nm, photo, cls) => `<span class="tav ${cls || ''}" data-noi18n>${photo ? `<img src="${E(photo)}" alt="">` : E(([...String(nm || '?')][0] || '?').toUpperCase())}</span>`;

  // ───────────────── это приложение: никаких самопрокруток страницы ─────────────────
  // Исходный сайт прокручивал страницу к блокам при нажатиях. Здесь экраны переключаются, а не прокручиваются.
  const _siv = Element.prototype.scrollIntoView, _st = window.scrollTo.bind(window);
  let ALLOW = 0;
  Element.prototype.scrollIntoView = function (o) { if (ALLOW || (this.closest && this.closest('dialog,.tsheet,#chatWin,.mcard,#tmaOnb'))) return _siv.call(this, o); };
  window.scrollTo = function () { if (ALLOW) return _st.apply(window, arguments); };
  window.scrollBy = function () {};
  const topNow = () => { ALLOW = 1; try { _st(0, 0); } finally { ALLOW = 0; } const se = document.scrollingElement; if (se) se.scrollTop = 0; };
  try { const dt = document.getElementById('docText'), _f = HTMLElement.prototype.focus; if (dt) dt.focus = function () { return _f.call(this, { preventScroll: true }); }; } catch (e) {}

  // ───────────────── скачивание файлов внутри Telegram ─────────────────
  // WebView Telegram не сохраняет blob-файлы. В боевом режиме файл кладётся на сервер на 15 минут
  // и скачивается штатным окном Telegram (WebApp.downloadFile, Bot API 8.0).
  (function () {
    const _click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      const a = this, name = a.getAttribute('download');
      if (!(name != null && /^blob:|^data:/.test(a.href) && W && W.downloadFile && ver('8.0') && S.mode === 'server')) return _click.call(a);
      (async () => {
        try {
          const blob = await (await fetch(a.href)).blob();
          if (blob.size > 6e6) throw new Error('big');
          const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
          const j = await api('POST', 'file', { name: name || 'maisonax.txt', mime: blob.type || 'application/octet-stream', data: b64 });
          W.downloadFile({ url: location.origin + j.url, file_name: j.name }, ok => { if (ok) H.ok(); });
        } catch (e) { _click.call(a); }
      })();
    };
  })();

  // ───────────────── пользователь Telegram ─────────────────
  let TGU = W && W.initDataUnsafe && W.initDataUnsafe.user;
  if (!TGU) { let id; try { id = localStorage.getItem('mx_tma_demo_id'); } catch (e) {} if (!id) { id = String(100000000 + Math.floor(Math.random() * 9e8)); try { localStorage.setItem('mx_tma_demo_id', id); } catch (e) {} } TGU = { id, first_name: 'Гость', username: 'demo', language_code: 'ru' }; }
  const S = { mode: 'local', user: null, settings: null, staff: false, health: null, unread: 0, waiting: 0 };

  // ───────────────── API: сервер или локальный демо-режим ─────────────────
  let LDB = null;
  function ldb() {
    if (LDB) return LDB;
    try { LDB = JSON.parse(localStorage.getItem('mx_tma_db2') || 'null'); } catch (e) {}
    LDB = MXCore.initDb(LDB);
    const u = MXCore.upsertUser(LDB, TGU, [String(TGU.id)], []); // в демо вы — администратор, чтобы увидеть панель
    MXCore.seed(LDB, u); lsave(); return LDB;
  }
  function lsave() { try { localStorage.setItem('mx_tma_db2', JSON.stringify(LDB)); } catch (e) {} }
  async function detect() {
    if (!/^https?:/.test(location.protocol)) return;
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); // на Netlify первый запуск функции может занять пару секунд
      const r = await fetch('/api/health', { signal: c.signal, cache: 'no-store' }); clearTimeout(t);
      if (r.ok) { const j = await r.json(); if (j && j.ok) { S.mode = 'server'; S.health = j; } }
    } catch (e) {}
  }
  async function api(method, path, body) {
    if (S.mode === 'server') {
      const o = { method, headers: { Authorization: 'tma ' + (W ? W.initData : '') } }; let url = '/api/' + path;
      if (method === 'GET' && body) url += '?' + new URLSearchParams(body); else if (body) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
      let r; try { r = await fetch(url, o); } catch (e) { throw new Error('Нет связи с сервером'); }
      const j = await r.json().catch(() => ({ error: 'Ошибка сервера' }));
      if (!r.ok) { const er = new Error(j.error || 'Ошибка'); er.status = r.status; throw er; } return j;
    }
    const db = ldb(), u = db.users[String(TGU.id)];
    const r = MXCore.handle(db, u, method, path, body || {}); lsave();
    demoOperator(db, r.fx);
    if (r.s >= 400) { const er = new Error(r.j.error); er.status = r.s; throw er; }
    return JSON.parse(JSON.stringify(r.j));
  }
  // демо вне Telegram: «оператор Мариам» подключается и отвечает, чтобы был виден живой чат
  function demoOperator(db, fx) {
    fx.filter(f => f.t === 'ticket_new' || f.t === 'user_msg').forEach(f => {
      const t = db.tickets.find(x => x.id === f.tid); if (!t || t.uid !== String(TGU.id) || t._demo === 2) return;
      const op = db.users['777008']; if (!op) return;
      if (f.t === 'ticket_new' && !t._demo) {
        t._demo = 1;
        setTimeout(() => { MXCore.assign(db, t, op, op); lsave(); live(); }, 2500);
        setTimeout(() => { MXCore.staffMsg(db, op, t, 'Здравствуйте! Меня зовут Мариам, я оператор поддержки MAISONAX. Уже смотрю ваш вопрос — пара минут.', {}); lsave(); live(); }, 5200);
      } else if (f.t === 'user_msg' && t._demo === 1 && t.status === 'active') {
        t._demo = 2;
        setTimeout(() => { MXCore.staffMsg(db, op, t, 'Поняла. Это демо-просмотр: в Telegram здесь отвечает живой оператор, а вы получаете ответ ещё и сообщением от бота.', {}); lsave(); live(); }, 2600);
      }
    });
  }
  const notify = n => { H.ok(); const host = Q('#mxPush'); if (!host) return; const el = document.createElement('button'); el.type = 'button'; el.className = 'mx-push tnote-push'; el.setAttribute('data-noi18n', ''); el.innerHTML = `<small>MAISONAX</small><b>${E(n.title)}</b>${n.text ? `<p>${E(n.text)}</p>` : ''}`; el.onclick = () => { el.remove(); route(n.link); }; host.appendChild(el); setTimeout(() => el.remove(), 6000); };
  const live = () => { if (window.MXTMA && MXTMA.onLive) MXTMA.onLive(); pollUnread(); };
  const track = (type, data) => { try { if (S.user && (type === 'audit' || type === 'docs')) S.user[type === 'audit' ? 'audits' : 'docs'] = (S.user[type === 'audit' ? 'audits' : 'docs'] || 0) + 1; } catch (e) {} return api('POST', 'event', { type, data }).catch(() => {}); };

  // ───────────────── связь с исходным приложением ─────────────────
  function bindAccount(u) {
    try {
      const key = 'tg' + (u ? u.id : TGU.id) + '@telegram';
      me = { email: key, name: String((u && u.first_name) || TGU.first_name || 'Telegram').slice(0, 14), balance: 0 };
      if (users[key] === undefined) { users[key] = 0; store.set('users', users); }
      store.set('sess', key);
    } catch (e) { console.warn('tma bind', e); }
  }
  bindAccount(null);
  window.openAuth = () => say('Вход выполнен через Telegram');
  try { const d = Q('#authDlg'); if (d && d.open) d.close(); } catch (e) {}
  try {
    const _mySub = window.mySub, _unl = window.unlocked;
    const staffAcc = () => { const u = S.user; return S.mode === 'server' && !!(u && (u.role === 'admin' || u.role === 'support')); }; // в демо-режиме замки остаются, чтобы был виден путь клиента
    window.mySub = function () { const s = _mySub.apply(this, arguments); if (s) return s; const u = S.user; if (u && u.subUntil > Date.now()) return { until: u.subUntil }; return staffAcc() ? { until: Date.now() + 365 * 864e5, staff: true } : null; };
    window.unlocked = function () { const r = _unl.apply(this, arguments); if (r) return r; const u = S.user; if (u && u.proUntil > Date.now()) return 'pro'; return staffAcc() ? 'pro' : null; };
  } catch (e) {}
  const consentTxt = () => { try { const p = Q('#consent p'); if (p) p.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-cookie"/></svg> ' + E(tr('Для работы сервиса используются имя и ID вашего Telegram-профиля. Продолжая, вы соглашаетесь на обработку данных.')) + ' <a href="#" data-t="privacy" class="underline">' + E(tr('Политика')) + '</a>'; } catch (e) {} };
  consentTxt(); document.addEventListener('mx:lang', () => setTimeout(consentTxt, 60)); document.addEventListener('click', e => { if (e.target.closest('button[data-cc],a[data-cc],[data-ccset]')) setTimeout(consentTxt, 120); });

  // ───────────────── каркас ─────────────────
  const hdr = Q('#accBtn') && Q('#accBtn').parentElement;
  if (hdr) hdr.insertAdjacentHTML('beforeend', `<button id="tmaBell" type="button" aria-label="Уведомления">${svg('bell', 20)}<i class="bn" data-noi18n hidden></i></button>`);
  if (hdr) hdr.insertAdjacentHTML('beforeend', `<button id="tmaMe" type="button" aria-label="Меню" aria-haspopup="dialog">${svg('burger', 18)}<i class="dot"></i></button>`);
  document.body.insertAdjacentHTML('beforeend',
    `<nav id="tmaTabs" aria-label="Разделы приложения">
      <button type="button" data-tab="home">${svg('home')}<span>Главная</span></button>
      <button type="button" data-tab="check">${svg('check')}<span>Проверка</span></button>
      <button type="button" data-tab="ai" class="tab-ai">${svg('ai')}<span>ИИ-юрист</span></button>
      <button type="button" data-tab="tools">${svg('tools')}<span>Сервисы</span></button>
      <button type="button" data-tab="support">${svg('help')}<span data-noi18n data-tl="support">Поддержка</span><i class="bd" data-noi18n></i></button>
      <button type="button" data-tab="profile">${svg('user')}<span>Профиль</span></button>
    </nav>
    <section class="tsheet" id="shSupport" aria-label="Поддержка"></section>
    <section class="tsheet" id="shProfile" aria-label="Профиль"></section>
    <section class="tsheet" id="shTools" aria-label="Инструменты"></section>
    <section class="tsheet" id="shAI" aria-label="ИИ-юрист" data-noi18n></section>
    <section class="tsheet full" id="shAdmin" aria-label="Панель администратора" data-noi18n></section>
    <div id="tmaScrim" hidden></div>
    <div id="tmaMenu" class="msheet" hidden><div class="mcard" role="dialog" aria-label="Меню"></div></div>
    <div id="tmaWall"><div><svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="var(--acc)" stroke-width="1.6" stroke-dasharray="52 12 22 12"/><path d="M14 33V17l10 10 10-10v16" fill="none" stroke="var(--acc)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg><h2 id="wallH"></h2><p class="tmute" id="wallP"></p></div></div>
    <dialog id="tmaDlg" aria-labelledby="tdH"><div class="tdbox"><span class="tdi" aria-hidden="true"></span><h3 id="tdH"></h3><p id="tdP"></p><div class="tdbtns"><button type="button" class="tdno" id="tdNo">Отмена</button><button type="button" class="tdok" id="tdOk">OK</button></div></div></dialog>`);

  function confirmBox(title, text, okLabel, danger, long) {
    return new Promise(res => {
      // длинный текст — в своём окне: системное окно Telegram обрезает сообщение до 256 символов
      if (W && ver('6.2') && !long && String(tr(text)).length <= 256) try { return W.showPopup({ title: tr(title).slice(0, 64), message: tr(text).slice(0, 256), buttons: [{ id: 'ok', type: danger ? 'destructive' : 'default', text: tr(okLabel || 'OK') }, { type: 'cancel' }] }, id => res(id === 'ok')); } catch (e) { /* окно Telegram уже открыто — покажем своё */ }
      const d = Q('#tmaDlg'); if (d.open) d.close(); Q('#tdH').textContent = title; Q('#tdP').textContent = text; Q('#tdOk').textContent = okLabel || 'OK'; Q('#tdOk').classList.toggle('danger', !!danger); d.classList.toggle('danger', !!danger); 
      const done = v => { d.close(); res(v); }; d.oncancel = e => { e.preventDefault(); done(false); }; d.onclick = e => { if (e.target === d) done(false); }; Q('#tdOk').onclick = () => done(true); Q('#tdNo').onclick = () => done(false); d.showModal();
    });
  }

  // ── меню-шторка (как в референсе): профиль, язык, страна, переключатели, плитки команды ──
  const M = Q('#tmaMenu');
  function closeMenu() { if (M.hidden) return; M.classList.add('out'); setTimeout(() => { M.hidden = true; M.classList.remove('out'); syncTG(); }, 180); }
  function openMenu() {
    H.tap(); const u = S.user || {}, st = S.staff, adm = u.role === 'admin';
    const photo = (W && W.initDataUnsafe.user && W.initDataUnsafe.user.photo_url) || u.photo;
    const lang = (window.mxI18n && mxI18n.lang) || 'ru', cc = window.MX_CC === 'am' ? 'am' : 'ru';
    const big = document.documentElement.classList.contains('mx-big');
    const mt = (g, i, x, n) => `<button class="mt" type="button" data-g="${g}">${svg(i, 18)}<span>${x}</span>${n ? `<em data-noi18n>${n}</em>` : ''}</button>`;
    const mr = (g, i, x, sub) => `<button class="mrow" type="button" data-g="${g}">${svg(i, 18)}<span><b>${x}</b>${sub ? `<small>${sub}</small>` : ''}</span>${svg('chev', 16)}</button>`;
    const flag = { ru: '🇷🇺', en: '🇬🇧', hy: '🇦🇲' };
    M.querySelector('.mcard').innerHTML = `<button class="mx" type="button" aria-label="Закрыть">${svg('x', 16)}</button>
      <div class="mprof">${ava(u.first_name || TGU.first_name, photo, 'l')}<div><b data-noi18n>${E(u.name || TGU.first_name)}</b><small>${adm ? 'Администратор' : u.role === 'support' ? 'Оператор поддержки' : 'Клиент MAISONAX'}${u.username ? ' · <span data-noi18n>@' + E(u.username) + '</span>' : ''}</small></div></div>
      <div class="msec">Язык</div><div class="mseg" id="mLang" data-noi18n>${[['ru', 'Русский'], ['en', 'English'], ['hy', 'Հայերեն']].map(([k, n]) => `<button type="button" data-l="${k}" class="${lang === k ? 'on' : ''}"><i>${flag[k]}</i>${n}</button>`).join('')}</div>
      <div class="msec">Право и валюта</div><div class="mseg" id="mCc"><button type="button" data-c="ru" class="${cc === 'ru' ? 'on' : ''}"><i>🇷🇺</i>Россия · ₽</button><button type="button" data-c="am" class="${cc === 'am' ? 'on' : ''}"><i>🇦🇲</i>Армения · ֏</button></div>
      <label class="msw"><span>${svg('bell', 18)}Новости и уведомления от бота</span><input type="checkbox" id="mNews" ${u.botNews !== false ? 'checked' : ''}></label>
      <label class="msw"><span>${svg('text', 18)}Крупный шрифт</span><input type="checkbox" id="mBig" ${big ? 'checked' : ''}></label>
      ${st ? `<label class="msw"><span>${svg('headset', 18)}Я на смене — получаю новые обращения</span><input type="checkbox" id="mShift" ${u.onShift !== false ? 'checked' : ''}></label>
      <div class="msec">Команда</div><div class="mgrid">${mt('a:tickets', 'headset', 'Обращения', S.waiting ? String(S.waiting) : '')}${mt('a:dash', 'chart', 'Статистика')}${mt('a:users', 'users', 'Клиенты')}${mt('a:team', 'shield', 'Команда')}${adm ? mt('a:cast', 'mega', 'Рассылка') + mt('a:pay', 'card', 'Платежи') + mt('a:log', 'journal', 'Журнал') + mt('a:set', 'gear', 'Настройки') : ''}</div>` : ''}
      <div class="msec">Разделы</div>
      ${mr('support', 'help', 'Поддержка', S.unread ? 'Новых ответов: ' + S.unread : 'ИИ-юрист и живой оператор')}
      ${mr('cases', 'case', 'Мои дела', 'Сроки ответа на претензию')}
      ${mr('plans', 'gem', 'Тарифы и оплата', 'Базовый, PRO / Суд, Бизнес')}
      ${S.health && S.health.botName ? mr('invite', 'users', 'Пригласить друга', u.invited ? 'Приглашено: ' + u.invited : 'Поделитесь бесплатной проверкой') : ''}
      ${mr('privacy', 'shield', 'Конфиденциальность', 'Как обрабатываются данные')}
      ${S.mode === 'local' ? '<p class="mdemo">Демо-просмотр вне Telegram: данные хранятся на этом устройстве, вы видите приложение как администратор.</p>' : ''}`;
    M.hidden = false; syncTG();
    const c = M.querySelector('.mcard');
    c.querySelector('.mx').onclick = closeMenu;
    c.querySelectorAll('#mLang [data-l]').forEach(b => b.onclick = () => { H.sel(); closeMenu(); if (window.mxI18n && b.dataset.l !== mxI18n.lang) { mxI18n.setLang(b.dataset.l); track('lang', { l: b.dataset.l }); api('POST', 'me', { lang: b.dataset.l }).catch(() => {}); } });
    c.querySelectorAll('#mCc [data-c]').forEach(b => b.onclick = () => { H.sel(); const x = Q(`#ccSw [data-cc="${b.dataset.c}"]`); if (x) x.click(); c.querySelectorAll('#mCc button').forEach(y => y.classList.toggle('on', y === b)); });
    c.querySelector('#mNews').onchange = e => api('POST', 'me', { botNews: e.target.checked }).then(r => { S.user = r.user; H.sel(); }).catch(er => { e.target.checked = !e.target.checked; say(er.message); });
    c.querySelector('#mBig').onchange = e => { H.sel(); const on = document.documentElement.classList.toggle('mx-big', e.target.checked); try { on ? localStorage.setItem('mx_big', '1') : localStorage.removeItem('mx_big'); } catch (er) {} };
    const sh = c.querySelector('#mShift'); if (sh) sh.onchange = e => api('POST', 'me', { onShift: e.target.checked }).then(r => { S.user = r.user; H.ok(); say(e.target.checked ? 'Вы на смене' : 'Вы не на смене'); }).catch(er => say(er.message));
    c.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      H.tap(); const g = b.dataset.g; closeMenu();
      if (g.startsWith('a:')) { aTab = g.slice(2); ST.admin = []; return showSheet('admin'); }
      if (g === 'support') return showSheet('support');
      if (g === 'plans') { hideSheets(); return go('#secPricing'); }
      if (g === 'cases') { hideSheets(); let cs = []; try { cs = store.get('cases') || []; } catch (e) {} if (cs.length) go('#mxCabinet'); else { go('#secTypes'); say('Выполните аудит и нажмите «Сохранить дело в личный кабинет»'); } return; }
      if (g === 'invite') return invite();
      if (g === 'privacy') { const x = document.createElement('button'); x.dataset.t = 'privacy'; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }
    });
  }
  M.addEventListener('click', e => { if (e.target === M) closeMenu(); });
  Q('#tmaScrim').addEventListener('click', () => { H.tap(); hideSheets(); });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!M.hidden) closeMenu(); else if (openSheet) pop(openSheet); });
  Q('#tmaMe') && (Q('#tmaMe').onclick = openMenu);

  // ── стек экранов внутри листов ──
  const ST = { support: [], profile: [], admin: [], tools: [], ai: [] };
  const SH = { support: Q('#shSupport'), profile: Q('#shProfile'), admin: Q('#shAdmin'), tools: Q('#shTools'), ai: Q('#shAI') };
  let openSheet = null, cur = null;
  function showSheet(k, view) {
    Object.keys(SH).forEach(x => SH[x].classList.toggle('on', x === k));
    openSheet = k; if (view) ST[k] = [view]; else if (!ST[k].length) ST[k] = [ROOT[k]];
    Q('#tmaScrim').hidden = false; document.documentElement.classList.add('sheet-open');
    paint(k); setTab(k === 'admin' ? 'profile' : k); syncTG();
  }
  function hideSheets() { Object.values(SH).forEach(s => s.classList.remove('on')); openSheet = null; cur = null; Q('#tmaScrim').hidden = true; document.documentElement.classList.remove('sheet-open'); syncTG(); spy(); }
  function push(k, view) { ST[k].push(view); paint(k); syncTG(); }
  function pop(k) { if (ST[k].length > 1) { ST[k].pop(); paint(k); } else if (k === 'admin') { ST.admin = []; hideSheets(); } else hideSheets(); syncTG(); }
  function paint(k) {
    const v = ST[k][ST[k].length - 1], el = SH[k], deep = ST[k].length > 1 || k === 'admin';
    cur = v;
    // шапка раздела: корневой экран — значок раздела слева и крестик справа; вложенный — стрелка «назад» слева
    const ico = { tools: 'tools', support: 'headset', profile: 'user', admin: 'shield', ai: 'ai' }[k] || 'note';
    const xb = `<button class="tsx" type="button" data-sx aria-label="${deep ? 'Назад' : 'Закрыть'}">${svg(deep ? 'back' : 'x', 18)}</button>`;
    el.innerHTML = `<div class="tsh ${deep ? 'deep' : 'root'}">${deep ? xb : `<span class="tshi" aria-hidden="true">${svg(ico, 20)}</span>`}<div class="tsht">${v.head ? '' : `<h2>${E(v.title)}${v.sub ? `<small>${E(v.sub)}</small>` : ''}</h2>`}</div>${v.act || ''}${deep ? '' : xb}</div><div class="tsb"></div>${v.foot ? '<div class="tfoot"></div>' : ''}`;
    el.querySelector('[data-sx]').onclick = () => { H.tap(); pop(k); };
    const body = el.querySelector('.tsb'), foot = el.querySelector('.tfoot');
    body.innerHTML = '<div class="tskel"><i></i><i></i><i></i></div>';
    Promise.resolve(v.render(body, foot, el)).catch(e => { body.innerHTML = `<div class="tempty">${E(e.message || 'Ошибка')}</div>`; });
  }
  const refresh = k => { if (openSheet === k) paint(k); };

  // ── вкладки ──
  // ── экраны приложения: показывается только один, без «простыни» сайта ──
  const VIEWS = {
    home: { show: ['#tmaHome'] },
    check: { show: ['#secTypes', '#workspace', '#secViolations', '#secRoute', '#mxGov', '#mxPartner', '#gateBox', '#secDocs', '#secRegistry'], t: 'Проверка договора', s: 'Бесплатно · около минуты' },
    pricing: { show: ['#secPricing'], t: 'Тарифы', s: 'Диагноз бесплатный — платите только за документы' },
    faq: { show: ['#secFaq'], t: 'Вопросы и ответы', s: 'Нажмите на вопрос, чтобы открыть ответ' },
    cases: { show: ['#mxCabinet'], t: 'Мои дела', s: 'Сроки ответа и статусы претензий' },
    about: { show: ['#secServices'], t: 'Что входит в сервис', s: 'Возможности MAISONAX' },
    bank: { show: ['#secTools'], t: 'Банкротство', s: 'МФЦ или суд — ориентир по 127-ФЗ' }
  };
  const ALLSEC = ['#tmaHome', '#secTypes', '#workspace', '#secViolations', '#secRoute', '#mxGov', '#mxPartner', '#gateBox', '#secDocs', '#secServices', '#mxCabinet', '#secPricing', '#secTools', '#secRegistry', '#secFaq'];
  document.head.insertAdjacentHTML('beforeend', '<style id="tma-views">' + Object.entries(VIEWS).map(([v, o]) => `html.tma[data-view="${v}"] :is(${ALLSEC.filter(x => !o.show.includes(x)).join(',')}){display:none!important}`).join('\n') + '\nhtml.tma[data-view="cases"] #mxCabinet{display:block!important}</style>');
  const VIEW_OF = { '#secPricing': 'pricing', '#secFaq': 'faq', '#mxCabinet': 'cases', '#secServices': 'about', '#secTools': 'bank', '#tmaHome': 'home' };
  const vHist = [];
  S.view = 'home'; document.documentElement.dataset.view = 'home';
  function setView(v, noHist) {
    if (!VIEWS[v]) v = 'home';
    if (v !== S.view && !noHist) { vHist.push(S.view); if (vHist.length > 20) vHist.shift(); }
    if (v === 'home') vHist.length = 0;
    S.view = v; document.documentElement.dataset.view = v;
    const o = VIEWS[v], bar = Q('#tmaVbar');
    if (bar) { bar.hidden = v === 'home'; Q('#vbT').textContent = tr(o.t || ''); Q('#vbS').textContent = tr(v === 'check' && S.step ? ({ type: 'Шаг 1 из 4 · выберите тип договора', text: 'Шаг 2 из 4 · текст или файл договора', report: 'Шаг 3 из 4 · что нарушено и сколько вернуть', docs: 'Шаг 4 из 4 · готовые документы' })[S.step] : (o.s || '')); const lw = bar.querySelector('.vb-law'); lw.hidden = v !== 'check'; lw.innerHTML = (window.MX_CC === 'am' ? '🇦🇲 AM' : '🇷🇺 RU') + svg('chev', 12); lw.title = tr(window.MX_CC === 'am' ? 'Право РА' : 'Право РФ'); }
    if (v === 'check' && !stepOk(S.step)) setStep(bestStep(), true);
    topNow();
    if (!openSheet) setTab(v === 'check' ? 'check' : v === 'home' ? 'home' : '');
    if (v === 'home') try { home(); } catch (e) {}
    try { steps(); } catch (e) {}
    syncTG();
  }
  function viewBack() { const v = vHist.pop() || 'home'; setView(v, true); }
  // проверка — пошаговые экраны: Тип → Текст → Отчёт → Документы (без прокрутки страницы)
  const STEP_OF = { '#secTypes': 'type', '#workspace': 'text', '#docText': 'text', '#secViolations': 'report', '#genDocBtn': 'report', '#gateBox': 'report', '#secRoute': 'report', '#mxGov': 'report', '#secDocs': 'docs', '#mxPartner': 'docs' };
  function go(sel) {
    const v = VIEW_OF[sel] || 'check';
    if (openSheet) hideSheets();
    if (v !== S.view) setView(v);
    if (v === 'check') { const st = STEP_OF[sel]; if (st && st !== S.step && stepOk(st)) setStep(st); }
  }
  // ссылки исходной страницы (#secPricing и т. п.) открывают нужный экран
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#sec"],a[href="#mxCabinet"]'); if (!a) return; e.preventDefault(); e.stopPropagation(); go(a.getAttribute('href')); }, true);
  // короткая подпись вкладки поддержки по-армянски: полная не помещается в шесть вкладок
  const tabLabels = () => { const l = (window.mxI18n && mxI18n.lang) || 'ru', sp = Q('#tmaTabs [data-tl="support"]'); if (sp) sp.textContent = { ru: 'Поддержка', en: 'Support', hy: 'Օգնություն' }[l] || 'Поддержка'; };
  tabLabels(); document.addEventListener('mx:lang', () => setTimeout(tabLabels, 30));
  function setTab(k) { document.querySelectorAll('#tmaTabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === k)); }
  Q('#tmaTabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return; H.sel(); const k = b.dataset.tab;
    closeMenu();
    if (k === 'support' || k === 'profile' || k === 'tools' || k === 'ai') { if (openSheet === k) hideSheets(); else { ST[k] = []; showSheet(k); } return; }
    hideSheets(); Q('#chatWin') && Q('#chatWin').classList.remove('open');
    if (k === 'home') { if (S.view === 'home') topNow(); else setView('home'); } else { if (S.view === 'check') topNow(); else setView('check'); }
  });
  function spy() { if (openSheet) return; setTab(S.view === 'check' ? 'check' : S.view === 'home' ? 'home' : ''); }
  addEventListener('scroll', () => { clearTimeout(spy.t); spy.t = setTimeout(spy, 80); }, { passive: true });

  // ───────────────── ПОДДЕРЖКА: живой чат с оператором ─────────────────
  const CATS = [['audit', 'Анализ договора'], ['docs', 'Документы'], ['pay', 'Оплата и тарифы'], ['tech', 'Техническая проблема'], ['other', 'Другое']];
  const ST_N = { waiting: 'Ждёт оператора', active: 'Оператор в чате', closed: 'Закрыто' };
  const ROOT = {};
  ROOT.support = {
    title: 'Поддержка', sub: 'ИИ-юрист отвечает сразу, оператор — в живом чате',
    async render(b) {
      const j = await api('GET', 'tickets'); S.unread = j.tickets.filter(t => t.unread).length; badges();
      const open = j.tickets.find(t => t.status !== 'closed'), rest = j.tickets.filter(t => t !== open);
      b.innerHTML = `${open ? `<button class="tlive" data-tk="${open.id}"><span class="tlive-h"><i class="pulse ${open.status}"></i>${open.status === 'waiting' ? 'Ждём оператора' : 'Оператор в чате'}<em>#T${open.id}</em></span><span class="trow">${open.status === 'active' ? ava(open.assigneeName, open.assigneePhoto) : `<span class="tav">${svg('headset', 18)}</span>`}<span class="grow"><b data-noi18n>${E(open.status === 'active' ? open.assigneeName : open.subject)}</b><span class="tmute" data-noi18n>${E(((open.msgs.filter(m => m.from !== 'system').pop() || {}).text || '').slice(0, 80))}</span></span>${open.unread ? `<i class="tcnt">${open.unread}</i>` : svg('chev', 18)}</span></button>` : ''}
        <div class="tcard tcta"><div class="trow"><span class="tav l">${svg('headset', 24)}</span><div class="grow"><h3>Живой оператор</h3><div class="tmute">${j.open ? 'Подключится в течение нескольких минут' : 'Сейчас нерабочее время — ответим в рабочие часы'}</div></div></div>
          <button class="btn w-full mt-3" data-s="call">${svg('headset', 18)} ${open ? 'Открыть диалог' : 'Позвать оператора'}</button></div>
        <button class="titem" data-s="ai"><span class="tav">${svg('ai', 18)}</span><span class="grow"><b>ИИ-юрист — ответит сразу</b><span class="tmute">Консультации, документы, разбор договора · 24/7</span></span>${svg('chev', 18)}</button>
        ${rest.length ? `<div class="msec" style="margin-top:1.1rem">История обращений</div><div class="tlist">${rest.map(t => `<button class="titem" data-tk="${t.id}"><span class="grow"><b data-noi18n>${E(t.subject)}</b><span class="tmute">#T${t.id} · ${E(t.catName)} · ${ago(t.updatedAt)}</span></span>${t.rating ? `<span class="tpill gold" data-noi18n>${'★'.repeat(t.rating)}</span>` : `<span class="tpill closed">${ST_N.closed}</span>`}</button>`).join('')}</div>` : ''}
        <div class="msec" style="margin-top:1.1rem">Частые вопросы</div><div class="tchips faq">${['Это заменяет юриста?', 'Сколько это стоит?', 'Где хранятся мои данные?', 'Как отправить претензию?'].map(q => `<button type="button" data-s="faq"><span>${q}</span></button>`).join('')}</div>
        <p class="tmute" style="margin-top:1rem">Можно писать и прямо боту в Telegram — команда /operator. Ответы оператора приходят и сюда, и сообщением от бота.</p>`;
      b.onclick = e => {
        const s = e.target.closest('[data-s]'), t = e.target.closest('[data-tk]'); if (!s && !t) return; H.tap();
        if (s && s.dataset.s === 'ai') { if (window.MXAI) MXAI.mode('consult'); ST.ai = []; showSheet('ai'); }
        if (s && s.dataset.s === 'faq') { hideSheets(); go('#secFaq'); }
        if (s && s.dataset.s === 'call') push('support', open ? chatView(open.id, false) : newTicketView());
        if (t) push('support', chatView(+t.dataset.tk, false));
      };
    }
  };
  function newTicketView(pre) {
    return {
      title: 'Позвать оператора', sub: 'Ответ придёт в этот чат и сообщением от бота',
      render(b) {
        const ctx = (() => { try { return auditResult ? `Тип договора: ${(CT[ctype] || {}).n || ctype || '—'}; оценка: ${auditResult.legalScore ?? '—'}/10` : ''; } catch (e) { return ''; } })();
        b.innerHTML = `<p class="tmute" data-g></p><form class="tf" id="ntF"><div class="msec" style="margin:0">Тема вопроса</div><div class="tchips">${CATS.map((c, i) => `<label><input type="radio" name="category" value="${c[0]}" ${i === 0 ? 'checked' : ''}><span>${c[1]}</span></label>`).join('')}</div>
          <label>Сообщение<textarea name="text" maxlength="2000" required data-noi18n placeholder="Опишите, что случилось и на каком шаге"></textarea><small class="tcount" data-noi18n>0 / 2000</small></label>
          ${ctx ? `<label class="msw" style="margin:0"><span>Приложить сведения о текущей проверке</span><input type="checkbox" name="ctx" checked></label>` : ''}
          <button class="btn" type="submit">${svg('send', 16)} Отправить оператору</button></form>`;
        b.querySelector('[data-g]').textContent = (S.settings && S.settings.supportGreeting) || '';
        const f = b.querySelector('#ntF'), cnt = b.querySelector('.tcount'); if (pre) f.text.value = pre;
        f.text.oninput = () => { cnt.textContent = f.text.value.length + ' / 2000'; cnt.classList.toggle('warn', f.text.value.length > 1800); };
        setTimeout(() => f.text.focus(), 250);
        f.onsubmit = async e => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'); if (f.text.value.trim().length < 3) return say('Опишите вопрос подробнее');
          btn.disabled = true;
          try { const j = await api('POST', 'tickets', { category: f.category.value, text: f.text.value.trim(), context: f.ctx && f.ctx.checked ? ctx : '' }); await success(tr('Оператор вызван'), '#T' + j.ticket.id + ' · ' + tr(S.settings && S.settings.open === false ? 'Ответим в рабочие часы' : 'Обычно подключаемся за несколько минут'), tr('Открыть чат')); ST.support = [ROOT.support]; push('support', chatView(j.ticket.id, false)); }
          catch (er) { H.bad(); say(er.message); btn.disabled = false; }
        };
      }
    };
  }
  // экран переписки — для клиента и для оператора; обновляется сам каждые 4 секунды
  function chatView(id, staff) {
    let note = false, last = 0, poll = null, qr = [];
    const view = {
      head: true, foot: true, tid: id, staff,
      async render(b, foot, el) {
        const draw = async (force) => {
          if (cur !== view) { clearInterval(poll); return; }
          const j = await api('GET', 'tickets/' + id), t = j.ticket; if (j.quickReplies) qr = j.quickReplies;
          if (!force && t.updatedAt === last) return; last = t.updatedAt;
          const near = b.scrollHeight - b.scrollTop - b.clientHeight < 80 || force;
          // шапка чата: оператор, статус
          el.querySelector('.tsht').innerHTML = staff
            ? `<div class="chead">${ava(t.user, t.userInfo && t.userInfo.photo)}<div><b data-noi18n>${E(t.user)}</b><small><i class="pulse ${t.status}"></i>${E(t.statusText)} · #T${t.id}${t.channel === 'bot' ? ' · бот' : ''}</small></div></div>`
            : `<div class="chead">${t.status === 'active' ? ava(t.assigneeName, t.assigneePhoto) : `<span class="tav">${svg('headset', 18)}</span>`}<div><b data-noi18n>${E(t.status === 'active' ? t.assigneeName : 'Поддержка MAISONAX')}</b><small><i class="pulse ${t.status}"></i>${t.status === 'waiting' ? 'Ищем свободного оператора…' : t.status === 'active' ? 'Оператор в чате' : 'Диалог завершён'} · #T${t.id}</small></div></div>`;
          let h = '';
          if (staff) {
            const u = t.userInfo || {}, now = Date.now(), mine = t.assignee === S.user.id;
            h += `<div class="tcard tcmp"><div class="tmute" data-noi18n>${u.username ? '@' + E(u.username) + ' · ' : ''}ID ${E(t.uid)} · ${E(t.catName)} · аудитов ${u.audits || 0}${u.subUntil > now ? ' · 💎 Бизнес' : u.proUntil > now || u.tier ? ' · 💎 PRO' : ''}</div>
              <div class="tacts">${t.status === 'closed' ? `<button class="tact" data-a="reopen">${svg('swap', 16)}Открыть снова</button>` : `${!mine ? `<button class="tact pri" data-a="take">${svg('hand', 16)}${t.status === 'active' ? 'Перехватить' : 'Взять в работу'}</button>` : ''}<button class="tact" data-a="transfer">${svg('swap', 16)}Передать</button><button class="tact ${t.priority === 'high' ? 'hot' : ''}" data-a="prio">${svg('fire', 16)}Срочно</button><button class="tact dan" data-a="close">${svg('end', 16)}Закрыть</button>`}<button class="tact" data-a="user">${svg('user', 16)}Профиль</button></div></div>`;
          }
          let day = '';
          h += `<div class="tthread" data-noi18n>` + t.msgs.map(m => {
            let s = ''; const dl = dayLbl(m.at); if (dl !== day) { day = dl; s += `<div class="tday">${E(tr(dl))}</div>`; }
            if (m.from === 'system') return s + `<div class="tmsg sys ${m.internal ? 'int' : ''} ${m.kind || ''}">${m.internal ? '🔒 ' : ''}${E(m.text)} · ${hm(m.at)}</div>`;
            const mine = staff ? m.from === 'staff' : m.from === 'user';
            return s + `<div class="tmsg ${m.internal ? 'int' : mine ? 'me' : 'them'}">${!mine || (staff && m.from === 'staff') ? `<span class="who">${m.internal ? '🔒 Заметка · ' : ''}${E(m.from === 'staff' ? m.name : m.name)}${m.via === 'bot' ? ' · через бота' : ''}</span>` : ''}${E(m.text)}<small>${hm(m.at)}${mine && !m.internal ? ' ✓' : ''}</small></div>`;
          }).join('') + (t.status === 'waiting' && !staff ? `<div class="tmsg them typing"><i></i><i></i><i></i></div>` : '') + '</div>';
          if (!staff && t.status === 'closed') h += t.rating || t.ratingSkipped ? `<div class="tcard" style="text-align:center"><h3>${t.rating ? 'Спасибо за оценку!' : 'Диалог завершён'}</h3>${t.rating ? `<div class="tstars static" data-noi18n>${'★'.repeat(t.rating)}</div>` : ''}<p class="tmute">Новое сообщение откроет новый диалог.</p></div>` : `<div class="tcard" style="text-align:center"><h3>Оцените работу поддержки</h3><div class="tstars" data-noi18n>${[1, 2, 3, 4, 5].map(n => `<button type="button" data-rate="${n}" aria-label="${n}">★</button>`).join('')}</div><button class="btn2 mt-2" data-rate="0">Пропустить</button></div>`;
          b.innerHTML = h; if (near) b.scrollTop = b.scrollHeight;
          // поле ввода
          if (!foot.dataset.ready) {
            foot.dataset.ready = 1;
            foot.innerHTML = (staff ? `<div class="tqr" data-noi18n>${qr.map((r, i) => `<button type="button" data-qr="${i}" title="${E(r)}">${E(r.replace('{op}', S.user.first_name || ''))}</button>`).join('')}</div>` : '') +
              `<form class="tcompose" data-noi18n>${staff ? `<button type="button" class="tsx tnote" data-a="note" title="Внутренняя заметка — клиент не увидит">${svg('note', 18)}</button>` : ''}<textarea rows="1" maxlength="4000"></textarea><button class="tsend" aria-label="Отправить">${svg('send', 18)}</button></form>` +
              (!staff ? `<div class="tend" data-noi18n></div>` : '');
            const ta = foot.querySelector('textarea'), form = foot.querySelector('form');
            const ph = () => { ta.placeholder = staff ? (note ? 'Заметка для коллег — клиент не увидит' : 'Ответ клиенту…') : tr('Сообщение…'); foot.querySelector('.tnote') && foot.querySelector('.tnote').classList.toggle('on', note); };
            ph();
            ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
            ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !W) { e.preventDefault(); form.requestSubmit(); } });
            foot.onclick = async e => {
              const q = e.target.closest('[data-qr]'); if (q) { ta.value = qr[+q.dataset.qr].replace('{op}', S.user.first_name || ''); ta.dispatchEvent(new Event('input')); ta.focus(); }
              if (e.target.closest('[data-a="note"]')) { note = !note; ph(); H.sel(); }
              if (e.target.closest('[data-a="end"]')) { if (!(await confirmBox('Завершить диалог?', 'Оператор увидит, что вопрос решён. Потом можно оценить ответ.', 'Завершить'))) return; await api('POST', `tickets/${id}/close`); H.ok(); draw(true); }
            };
            form.onsubmit = async e => {
              e.preventDefault(); const text = ta.value.trim(); if (!text) return;
              const sb = form.querySelector('.tsend'); sb.disabled = true;
              try {
                const r = await api('POST', `tickets/${id}/msg`, { text, internal: staff && note });
                H.ok(); ta.value = ''; ta.style.height = '';
                if (r.reopened) { ST.support = [ROOT.support]; push('support', chatView(r.reopened, false)); return; }
                await draw(true);
              } catch (er) { H.bad(); say(er.message); } finally { sb.disabled = false; }
            };
          }
          const te = foot.querySelector('.tend'); if (te) te.innerHTML = t.status !== 'closed' ? `<button type="button" data-a="end">${svg('end', 14)} ${E(tr('Завершить диалог'))}</button>` : '';
          // действия
          b.onclick = async e => {
            const a = e.target.closest('[data-a]'), r = e.target.closest('[data-rate]'); if (!a && !r) return; H.tap();
            try {
              if (r) { await api('POST', `tickets/${id}/rate`, { stars: +r.dataset.rate }); H.ok(); return draw(true); }
              const k = a.dataset.a;
              if (k === 'take') await api('POST', `admin/tickets/${id}`, { take: true, force: t.status === 'active' });
              if (k === 'prio') await api('POST', `admin/tickets/${id}`, { priority: t.priority === 'high' ? 'normal' : 'high' });
              if (k === 'reopen') await api('POST', `admin/tickets/${id}`, { reopen: true });
              if (k === 'close') { if (!(await confirmBox('Закрыть диалог?', 'Клиент получит сообщение и сможет оценить ответ.', 'Закрыть', true))) return; await api('POST', `admin/tickets/${id}`, { close: true }); }
              if (k === 'user') return push('admin', userView(t.uid));
              if (k === 'transfer') return pickOperator(t, () => draw(true));
              H.ok(); draw(true);
            } catch (er) { H.bad(); say(er.message); }
          };
        };
        view.redraw = draw;
        await draw(true);
        clearInterval(poll); poll = setInterval(() => { if (!document.hidden) draw(false).catch(() => {}); }, S.mode === 'server' ? 4000 : 1500);
      }
    };
    return view;
  }
  async function pickOperator(t, done) {
    const j = await api('GET', 'admin/team'), ops = j.team.filter(x => x.id !== t.assignee);
    if (!ops.length) return say('Нет других операторов');
    M.querySelector('.mcard').innerHTML = `<button class="mx" type="button" aria-label="Закрыть">${svg('x', 16)}</button><h3 class="mh">Кому передать #T${t.id}?</h3><div data-noi18n>${ops.map(o => `<button class="mrow" type="button" data-op="${E(o.id)}">${ava(o.name, o.photo)}<span><b>${E(o.name)}</b><small>${o.role === 'admin' ? 'Администратор' : 'Оператор'} · ${o.onShift ? '🟢 на смене' : '⚪ не на смене'} · в работе ${o.activeTickets}</small></span>${svg('chev', 16)}</button>`).join('')}</div><label class="tf" style="margin-top:.8rem"><span class="tmute">Заметка для коллеги (необязательно)</span><input class="tin" id="trNote" maxlength="300" placeholder="Например: клиент ждёт ответ по оплате"></label>`;
    M.hidden = false; syncTG();
    M.querySelector('.mx').onclick = closeMenu;
    M.querySelectorAll('[data-op]').forEach(b => b.onclick = async () => { try { await api('POST', `admin/tickets/${t.id}`, { transfer: b.dataset.op, note: M.querySelector('#trNote').value }); H.ok(); say('Диалог передан'); closeMenu(); done(); } catch (er) { say(er.message); } });
  }
  // Мира: кнопка «Оператор»
  (function () {
    const h = Q('#chatWin .ch-h'); if (!h) return;
    h.querySelector('small') && (h.querySelector('small').textContent = 'Виртуальный помощник · оператор по запросу');
    Q('#chatClose').insertAdjacentHTML('beforebegin', '<button type="button" id="chatOp" class="btn2" style="min-height:32px;padding:.25rem .6rem;font-size:11.5px;margin-left:auto">Оператор</button>');
    const toOp = () => { Q('#chatWin').classList.remove('open'); ST.support = [ROOT.support]; showSheet('support'); api('GET', 'tickets').then(j => { const o = j.tickets.find(t => t.status !== 'closed'); push('support', o ? chatView(o.id, false) : newTicketView()); }); };
    Q('#chatOp').onclick = () => { H.tap(); toOp(); };
    Q('#chatForm').addEventListener('submit', e => { const v = Q('#chatIn').value; if (/человек|оператор|живой|менеджер|специалист|operator|human|օպերատոր/i.test(v)) { e.preventDefault(); e.stopImmediatePropagation(); Q('#chatIn').value = ''; toOp(); } }, true);
    const n = Q('#chatWin .ch-n'); if (n) n.textContent = 'Мира — бот, ответы справочные. Нужен человек — нажмите «Оператор».';
  })();


  // ───────────────── УВЕДОМЛЕНИЯ (колокольчик) ─────────────────
  const NK = { msg: ['help', 'Ответ'], op: ['headset', 'Оператор'], done: ['check', 'Готово'], pay: ['gem', 'Оплата'], gift: ['gem', 'Подарок'], news: ['mega', 'Новости'], ref: ['users', 'Друзья'], call: ['bell', 'Вызов'] };
  async function openNotes() {
    H.tap(); let j; try { j = await api('GET', 'notes'); } catch (e) { return say(e.message); }
    const day = t => { const d = dayLbl(t); return tr(d); };
    let last = '';
    M.querySelector('.mcard').innerHTML = `<button class="mx" type="button" aria-label="Закрыть">${svg('x', 16)}</button><h3 class="mh">Уведомления</h3>
      ${j.notes.length ? `<div class="nlist">${j.notes.map(n => { const g = day(n.at), sep = g !== last ? `<div class="nday">${E(g)}</div>` : ''; last = g; const k = NK[n.k] || NK.news; return sep + `<button type="button" class="nitem ${n.read ? '' : 'new'} k-${E(n.k)}" data-link="${E(n.link || '')}">${svg(k[0], 18)}<span><b data-noi18n>${E(n.title)}</b>${n.text ? `<small data-noi18n>${E(n.text)}</small>` : ''}<em>${hm(n.at)}</em></span></button>`; }).join('')}</div>` : `<div class="tempty">${svg('bell')}Пока тихо. Здесь появятся ответы поддержки, оплаты и новости.</div>`}`;
    M.hidden = false; syncTG();
    M.querySelector('.mx').onclick = closeMenu;
    M.querySelectorAll('[data-link]').forEach(b => b.onclick = () => { H.tap(); closeMenu(); route(b.dataset.link); });
    if (j.unread) api('POST', 'notes/read').then(() => { S.notes = 0; badges(); }).catch(() => {});
  }
  function route(r) {
    const m = /^(support|admin)(?:[=-](t=)?(\w+))?$/.exec(r || '');
    if (m && m[1] === 'support') { ST.support = [ROOT.support]; showSheet('support'); if (m[3] && /^\d+$/.test(m[3])) push('support', chatView(+m[3], false)); }
    else if (m && m[1] === 'admin' && S.staff) { if (m[3] && !m[2] && A[m[3]]) aTab = m[3]; ST.admin = [ROOT.admin]; showSheet('admin'); if (m[2] && /^\d+$/.test(m[3])) { aTab = 'tickets'; push('admin', chatView(+m[3], true)); } }
    else if (/^ai(?:[=-]\w+)?$/.test(r || '')) { const md = (r.split(/[=-]/)[1]) || ''; if (window.MXAI && md) MXAI.mode(md); ST.ai = []; showSheet('ai'); }
    else if (r === 'check') { hideSheets(); go('#secTypes'); } else if (r === 'pricing') { hideSheets(); go('#secPricing'); }
  }
  Q('#tmaBell') && (Q('#tmaBell').onclick = openNotes);

  // экран успеха с анимированной галочкой (как в референсе)
  function success(title, sub, btn) {
    return new Promise(res => {
      document.body.insertAdjacentHTML('beforeend', `<div id="tmaOk" role="status"><div class="okc"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg><h2>${E(title)}</h2><p>${E(sub)}</p><button type="button" class="btn">${E(btn)}</button></div></div>`);
      const o = Q('#tmaOk'), done = () => { if (!o.isConnected) return; o.classList.add('out'); setTimeout(() => o.remove(), 220); res(); };
      H.ok(); o.querySelector('button').onclick = done; setTimeout(done, 2600);
    });
  }

  // ───────────────── ИНСТРУМЕНТЫ ─────────────────
  // ИИ-юрист: экран рисует модуль tma-ai.js (свои тексты на трёх языках)
  ROOT.ai = {
    get title() { return window.MXAI ? MXAI.t('title') : 'ИИ-юрист'; }, get sub() { return window.MXAI ? MXAI.t('sub') : ''; },
    get act() { return '<span id="aiQ" class="ai-q" hidden></span>'; }, foot: true,
    render(b, f, el) { if (!window.MXAI) { b.innerHTML = '<div class="tempty">…</div>'; return; } return MXAI.render(b, f, el); },
  };
  ROOT.tools = {
    title: 'Инструменты', sub: 'Калькуляторы, шаблоны и памятки',
    render(b) {
      const it = (attr, i, t, d) => `<button class="mrow" type="button" ${attr}>${svg(i, 18)}<span><b>${t}</b><small>${d}</small></span>${svg('chev', 16)}</button>`;
      const sec = Q('#secTools'), bank = !!sec && window.MX_CC !== 'am';
      b.innerHTML = `<div class="msec" style="margin-top:0">Расчёты и документы</div>
        ${it('data-u="calc"', 'chart', 'Калькулятор займа и госпошлины', 'Проценты, переплата, пошлина по цене иска')}
        ${it('data-u="tpl"', 'journal', 'Шаблоны документов', 'Претензия, отказ от услуги, жалоба')}
        ${it('data-u="log"', 'note', 'Журнал коллекторов', 'Звонки и сообщения: нарушения по времени и частоте')}
        ${it('data-u="hl"', 'text', 'Подсветка в тексте', 'Проблемные условия прямо в договоре')}
        ${it('data-u="ics"', 'clock', 'Напоминание о сроке ответа', 'Файл для календаря')}
        ${bank ? it('data-tl="bank"', 'case', 'Банкротство: МФЦ или суд?', 'Ориентир по 127-ФЗ') : ''}
        <div class="msec">Памятки</div>
        ${it('data-t="how"', 'help', 'Как это работает', 'Шаги проверки и что вы получите')}
        ${it('data-t="send"', 'send', 'Как отправить претензию', 'Почта, курьер, электронно')}
        ${it('data-tl="faq"', 'journal', 'Вопросы и ответы', 'Коротко о главном')}
        ${it('data-tl="price"', 'gem', 'Тарифы', 'Что входит в каждый тариф')}
        ${it('data-tl="about"', 'journal', 'Что входит в сервис', 'Все возможности MAISONAX')}`;
      b.onclick = e => { const x = e.target.closest('[data-tl]'); if (!x) return; H.tap(); hideSheets(); setView({ bank: 'bank', faq: 'faq', price: 'pricing', about: 'about' }[x.dataset.tl]); };
    }
  };

  // ───────────────── ПРОФИЛЬ ─────────────────
  ROOT.profile = {
    title: 'Профиль',
    async render(b) {
      const u = S.user || {}, now = Date.now();
      const photo = (W && W.initDataUnsafe.user && W.initDataUnsafe.user.photo_url) || u.photo;
      const acc = [];
      if (u.subUntil > now) acc.push(`<span class="tpill gold">Бизнес / ИП до <span data-noi18n>${dNum(u.subUntil)}</span></span>`);
      if (u.proUntil > now) acc.push(`<span class="tpill gold">PRO / Суд до <span data-noi18n>${dNum(u.proUntil)}</span></span>`);
      const cr = u.credits || {}; if (cr.pro) acc.push(`<span class="tpill gold">PRO / Суд × ${cr.pro} · к следующей проверке</span>`); if (cr.base) acc.push(`<span class="tpill gold">Базовый × ${cr.base} · к следующей проверке</span>`);
      try { if (paidTier) acc.push(`<span class="tpill gold">${E(TIERS[paidTier].n)} · текущее дело</span>`); } catch (e) {}
      let cases = []; try { cases = store.get('cases') || []; } catch (e) {}
      b.innerHTML = `<div class="tcard tprof"><div class="trow">${ava(u.first_name || TGU.first_name, photo, 'l')}<div class="grow"><h3 data-noi18n style="font-size:17px">${E(u.name || TGU.first_name)}</h3><div class="tmute" data-noi18n>${u.username ? '@' + E(u.username) + ' · ' : ''}ID ${E(u.id || TGU.id)}</div>${u.role && u.role !== 'user' ? `<span class="tpill gold mt-1">${u.role === 'admin' ? 'Администратор' : 'Поддержка'}</span>` : ''}</div></div>
        <div class="tstat"><div><b data-noi18n>${u.audits || 0}</b><span>аудитов</span></div><div><b data-noi18n>${u.docs || 0}</b><span>пакетов документов</span></div><div><b data-noi18n>${cases.length}</b><span>дел</span></div></div>
        <div class="tmute mt-2">Вход через Telegram — регистрация и пароль не нужны.</div></div>
        <div class="tcard"><h3>Доступ</h3><div class="tbtns" style="justify-content:flex-start">${acc.join('') || (S.mode === 'server' && S.staff ? '<span class="tpill gold">Доступ сотрудника — всё открыто</span>' : '<span class="tmute">Бесплатный диагноз. Документы — по тарифу.</span>')}</div><button class="btn mt-3 w-full" data-pf="plans">Тарифы и оплата</button></div>
        ${S.staff ? `<button class="mrow" type="button" data-pf="admin">${svg('shield', 18)}<span><b>Панель администратора</b><small>${u.role === 'admin' ? 'Статистика, обращения, пользователи, настройки' : 'Обращения пользователей'}</small></span>${svg('chev', 16)}</button>` : ''}
        <button class="mrow" type="button" data-pf="cases">${svg('case', 18)}<span><b>Мои дела</b><small>${cases.length ? 'Дел: ' + cases.length + ' · сроки ответа на претензию' : 'Сохраните дело после аудита'}</small></span>${svg('chev', 16)}</button>
        <button class="mrow" type="button" data-pf="support">${svg('headset', 18)}<span><b>Поддержка</b><small>${S.unread ? 'Новых ответов: ' + S.unread : 'ИИ-юрист и живой оператор'}</small></span>${svg('chev', 16)}</button>
        ${S.health && S.health.botName ? `<button class="mrow" type="button" data-pf="invite">${svg('users', 18)}<span><b>Пригласить друга</b><small>${u.invited ? 'Приглашено: ' + u.invited : 'Поделитесь бесплатной проверкой'}</small></span>${svg('chev', 16)}</button>` : ''}
        <button class="mrow" type="button" data-pf="menu">${svg('gear', 18)}<span><b>Настройки</b><small>Язык, страна, уведомления</small></span>${svg('chev', 16)}</button>
        <button class="mrow" type="button" data-pf="wipe">${svg('trash', 18)}<span><b class="tdanger" style="border:0">Удалить мои данные на устройстве</b><small>Черновик, дела, настройки</small></span></button>
        <p class="tmute" style="text-align:center;margin-top:1rem">MAISONAX — справочный сервис, не заменяет юриста.</p>`;
      b.onclick = async e => {
        const p = e.target.closest('[data-pf]'); if (!p) return; H.tap();
        const k = p.dataset.pf;
        if (k === 'admin') { ST.admin = []; showSheet('admin'); }
        if (k === 'support') { ST.support = []; showSheet('support'); }
        if (k === 'menu') openMenu();
        if (k === 'invite') invite();
        if (k === 'plans') { hideSheets(); go('#secPricing'); }
        if (k === 'cases') { hideSheets(); if (cases.length) go('#mxCabinet'); else { go('#secTypes'); say('Выполните аудит и нажмите «Сохранить дело в личный кабинет»'); } }
        if (k === 'wipe') wipeData();
      };
    }
  };

  // ───────────────── ПАНЕЛЬ АДМИНИСТРАТОРА ─────────────────
  const fN = n => Math.round(n || 0).toLocaleString('ru-RU');
  const ATABS = () => S.user && S.user.role === 'admin' ? [['tickets', 'Обращения'], ['dash', 'Обзор'], ['users', 'Пользователи'], ['team', 'Команда'], ['pay', 'Платежи'], ['cast', 'Рассылка'], ['log', 'Журнал'], ['set', 'Настройки']] : [['tickets', 'Обращения'], ['users', 'Пользователи'], ['team', 'Команда'], ['dash', 'Обзор']];
  let aTab = null, tFilter = 'live', uFilter = 'all', uQuery = '';
  ROOT.admin = {
    title: 'Панель администратора',
    async render(b) {
      if (!ATABS().some(t => t[0] === aTab)) aTab = ATABS()[0][0];
      const h2 = SH.admin.querySelector('.tsh h2'); h2.insertAdjacentHTML('beforeend', `<small>${S.user.role === 'admin' ? 'Администратор' : 'Служба поддержки'} · ${S.mode === 'server' ? (S.health && S.health.mode === 'dev' ? 'сервер, режим разработки' : 'сервер') : 'демо-данные на устройстве'}</small>`);
      b.innerHTML = `<div class="tseg" role="tablist">${ATABS().map(t => `<button type="button" data-at="${t[0]}" class="${t[0] === aTab ? 'on' : ''}">${t[1]}${t[0] === 'tickets' && S.waiting ? `<i>${S.waiting}</i>` : ''}</button>`).join('')}</div><div id="aBody" class="tfade"></div>`;
      const seg = b.querySelector('.tseg'); const on = seg.querySelector('.on'); if (on) seg.scrollLeft = on.offsetLeft - 16;
      seg.onclick = e => { const x = e.target.closest('[data-at]'); if (!x) return; H.sel(); aTab = x.dataset.at; refresh('admin'); };
      const out = b.querySelector('#aBody'); out.innerHTML = '<div class="tskel"><i></i><i></i><i></i></div>';
      await A[aTab](out);
    }
  };
  const A = {
    async dash(o) {
      const s = await api('GET', 'admin/stats'), mx = Math.max(1, ...s.series.map(x => Math.max(x.audits, x.users)));
      const ct = Object.entries(s.ctypes).sort((a, b) => b[1] - a[1]).slice(0, 6), cmax = Math.max(1, ...ct.map(x => x[1]));
      o.innerHTML = `<div class="tkpi" style="margin-top:.8rem">
        <div><b data-cnt="${s.users}">${fN(s.users)}</b><span>пользователей</span>${s.newToday ? `<em>+${s.newToday} сегодня</em>` : ''}</div>
        <div><b data-cnt="${s.active7}">${fN(s.active7)}</b><span>активны за 7 дней</span></div>
        <div><b data-cnt="${s.audits}">${fN(s.audits)}</b><span>аудитов договоров</span></div>
        <div><b>${fN(s.revenueStars)} ⭐</b><span>выручка в Stars</span></div></div>
        <div class="tcard"><h3>Поддержка ${s.open ? '<span class="tpill answered">рабочее время</span>' : '<span class="tpill closed">нерабочее время</span>'}</h3><div class="tkpi in"><div><b>${s.waiting}</b><span>ждут оператора</span></div><div><b>${s.active}</b><span>в работе</span></div><div><b>${s.avgResponseMin ? (s.avgResponseMin < 60 ? s.avgResponseMin + ' мин' : (s.avgResponseMin / 60).toFixed(1) + ' ч') : '—'}</b><span>первый ответ в среднем</span></div><div><b>${s.rating || '—'}${s.rating ? ' ★' : ''}</b><span>оценка · ${s.ratedCount} отзывов</span></div></div><div class="tmute mt-2">На смене: ${s.onShift} из ${s.staff}</div></div>
        <div class="tcard"><h3>Активность за 14 дней</h3><div class="tchart">${s.series.map(x => `<div title="${new Date(x.d).toLocaleDateString('ru-RU')}: аудитов ${x.audits}, новых ${x.users}"><s style="height:${x.users / mx * 100}%"></s><i style="height:${x.audits / mx * 100}%"></i><u>${new Date(x.d).getDate()}</u></div>`).join('')}</div><div class="tlegend"><span><i></i>аудиты</span><span><i class="l"></i>новые пользователи</span></div></div>
        <div class="tcard"><h3>Типы договоров</h3><div class="tbars">${ct.length ? ct.map(([k, v]) => `<div><span>${E(k)}</span><span>${v}</span><i><b style="width:${v / cmax * 100}%"></b></i></div>`).join('') : '<span class="tmute">Аудитов пока нет</span>'}</div></div>
        <div class="tcard"><h3>Сводка</h3><div class="tmute">Подписок «Бизнес»: ${s.subs} · платежей: ${s.payments} · демо-оплаты: ${fN(s.revenueRub)} · пакетов документов: ${s.docs} · заблокировано: ${s.blocked} · обращений всего: ${s.ticketsTotal}</div></div>`;
      o.querySelectorAll('[data-cnt]').forEach(el => { const n = +el.dataset.cnt; if (n < 2 || matchMedia('(prefers-reduced-motion:reduce)').matches) return; let i = 0; const st = () => { i++; el.textContent = fN(n * Math.min(1, i / 18)); if (i < 18) requestAnimationFrame(st); }; st(); });
    },
    async tickets(o) {
      const j = await api('GET', 'admin/tickets', { status: tFilter }); S.waiting = j.counts.waiting; badges();
      const F = [['live', 'Активные'], ['waiting', 'Ждут', j.counts.waiting], ['mine', 'Мои', j.counts.mine], ['active', 'В работе', j.counts.active], ['closed', 'Закрытые'], ['all', 'Все']];
      o.innerHTML = `<div class="tseg sm" style="margin-top:.6rem">${F.map(f => `<button type="button" data-tf="${f[0]}" class="${f[0] === tFilter ? 'on' : ''}">${f[1]}${f[2] ? `<i>${f[2]}</i>` : ''}</button>`).join('')}</div>
        <div class="tlist" style="margin-top:.7rem">${j.tickets.length ? j.tickets.map(t => {
          const late = t.status === 'waiting' && t.waitMin >= ((S.settings && S.settings.slaMinutes) || 10);
          const lm = t.msgs.filter(m => !m.internal && m.from !== 'system').pop() || {};
          return `<button class="titem tk ${t.status} ${t.priority === 'high' ? 'hot' : ''}" data-tk="${t.id}">${ava(t.user, t.userInfo && t.userInfo.photo)}<span class="grow"><b>${E(t.user)} <em>#T${t.id}</em></b><span class="tmute">${lm.from === 'staff' ? '↩ ' : ''}${E((lm.text || t.subject).slice(0, 70))}</span><span class="tmeta"><i class="pulse ${t.status}"></i><span>${E(t.statusText)}${t.status === 'waiting' ? ' · ' + t.waitMin + ' мин' : ' · ' + ago(t.updatedAt)} · ${t.channel === 'bot' ? 'бот' : 'приложение'}</span></span></span><span class="tside">${t.unread ? `<i class="tcnt">${t.unread}</i>` : ''}${t.priority === 'high' ? '<span class="tpill high">🔥</span>' : ''}${late ? '<span class="tpill high">SLA</span>' : ''}</span></button>`;
        }).join('') : `<div class="tempty">${svg('inbox')}Здесь пусто</div>`}</div>`;
      o.onclick = e => { const f = e.target.closest('[data-tf]'), t = e.target.closest('[data-tk]'); if (f) { H.sel(); tFilter = f.dataset.tf; A.tickets(o); } if (t) { H.tap(); push('admin', chatView(+t.dataset.tk, true)); } };
      clearInterval(A.tp); A.tp = setInterval(() => { if (cur === ROOT.admin && aTab === 'tickets' && openSheet === 'admin' && !document.hidden) A.tickets(o).catch(() => {}); else clearInterval(A.tp); }, S.mode === 'server' ? 8000 : 3000);
    },
    async users(o) {
      o.innerHTML = `<div class="trow" style="margin-top:.6rem"><input class="tin grow" id="uQ" type="search" placeholder="Имя, @username или ID" value="${E(uQuery)}"></div><div class="tseg sm" style="margin-top:.5rem">${[['all', 'Все'], ['paid', 'С доступом'], ['staff', 'Команда'], ['blocked', 'Заблокированы']].map(f => `<button type="button" data-uf="${f[0]}" class="${f[0] === uFilter ? 'on' : ''}">${f[1]}</button>`).join('')}</div><div id="uL" class="tlist" style="margin-top:.7rem"></div>`;
      const draw = async () => {
        const j = await api('GET', 'admin/users', { q: uQuery, f: uFilter }), now = Date.now();
        o.querySelector('#uL').innerHTML = `<div class="tmute">Найдено: ${j.total}</div>` + (j.users.map(u => `<button class="titem" data-uid="${E(u.id)}">${ava(u.name, u.photo)}<span class="grow"><b>${E(u.name)}</b><span class="tmute">${u.username ? '@' + E(u.username) + ' · ' : ''}${E(u.id)} · ${ago(u.lastSeen)} · аудитов ${u.audits}</span></span>${u.blocked ? '<span class="tpill high">блок</span>' : ''}${u.role !== 'user' ? `<span class="tpill gold">${u.role === 'admin' ? 'админ' : 'оператор'}</span>` : ''}${u.subUntil > now || u.proUntil > now || u.tier ? '<span class="tpill answered">💎</span>' : ''}</button>`).join('') || '<div class="tempty">Никого не нашли</div>');
      };
      o.querySelector('#uQ').oninput = e => { uQuery = e.target.value; clearTimeout(A.qt); A.qt = setTimeout(draw, 250); };
      o.onclick = e => { const f = e.target.closest('[data-uf]'), u = e.target.closest('[data-uid]'); if (f) { H.sel(); uFilter = f.dataset.uf; o.querySelectorAll('[data-uf]').forEach(x => x.classList.toggle('on', x === f)); draw(); } if (u) { H.tap(); push('admin', userView(u.dataset.uid)); } };
      await draw();
    },
    async team(o) {
      const j = await api('GET', 'admin/team'), adm = S.user.role === 'admin';
      o.innerHTML = `<div class="tcard" style="margin-top:.6rem"><h3>Моя смена</h3><label class="msw" style="margin:0"><span>${svg('headset', 18)}Я на смене — получаю новые обращения</span><input type="checkbox" id="tShift" ${S.user.onShift !== false ? 'checked' : ''}></label></div>
        <div class="tlist" style="margin-top:.8rem">${j.team.map(x => `<button class="titem" data-uid="${E(x.id)}">${ava(x.name, x.photo)}<span class="grow"><b>${E(x.name)}</b><span class="tmute">${x.role === 'admin' ? '👑 Администратор' : '🎧 Оператор'} · в работе ${x.activeTickets} · закрыто ${x.closed}${x.rating ? ' · ' + x.rating + ' ★' : ''}</span></span><span class="tpill ${x.onShift ? 'answered' : 'closed'}">${x.onShift ? 'на смене' : 'не на смене'}</span></button>`).join('')}</div>
        <div class="tcard tf" style="margin-top:.8rem"><h3>Добавить в команду</h3><p class="tmute">${adm ? 'Найдите человека в «Пользователях» и назначьте роль «Оператор» в карточке. Он получит сообщение от бота с командами /queue, /stats, /shift.' : 'Добавлять операторов может администратор.'}</p>${adm ? '<button class="btn2" data-go="users">Открыть пользователей</button>' : ''}</div>`;
      o.querySelector('#tShift').onchange = e => api('POST', 'me', { onShift: e.target.checked }).then(r => { S.user = r.user; H.ok(); A.team(o); }).catch(er => say(er.message));
      o.onclick = e => { const u = e.target.closest('[data-uid]'); if (u) push('admin', userView(u.dataset.uid)); if (e.target.closest('[data-go]')) { aTab = 'users'; uFilter = 'all'; refresh('admin'); } };
    },
    async pay(o) {
      const j = await api('GET', 'admin/payments');
      o.innerHTML = `<div class="tlist" style="margin-top:.6rem">${j.payments.map(p => `<div class="titem"><span class="tav">${svg('card', 16)}</span><span class="grow"><b>${E(p.user)} · ${E(p.tierName)}</b><span class="tmute">#${p.id} · ${dt(p.at)} · ${p.method === 'stars' ? 'Telegram Stars' : 'демо-оплата'}</span></span><span class="tside"><b class="tsum">${fN(p.amount)} ${p.currency === 'XTR' ? '⭐' : p.currency === 'AMD' ? '֏' : '₽'}</b>${p.status === 'paid' ? `<button class="tact sm dan" data-rf="${p.id}">Возврат</button>` : '<span class="tpill closed">возвращён</span>'}</span></div>`).join('') || '<div class="tempty">Платежей нет</div>'}</div><p class="tmute">Возврат Stars выполняется через Telegram; доступ по платежу снимается, клиент получает сообщение.</p>`;
      o.onclick = async e => { const r = e.target.closest('[data-rf]'); if (!r) return; if (!(await confirmBox('Вернуть платёж #' + r.dataset.rf + '?', 'Деньги вернутся пользователю, доступ по этому платежу будет снят.', 'Вернуть', true))) return; try { await api('POST', `admin/payments/${r.dataset.rf}/refund`); H.ok(); A.pay(o); } catch (er) { say(er.message); } };
    },
    async cast(o) {
      const j = await api('GET', 'admin/broadcasts');
      o.innerHTML = `<form class="tf tcard" id="bF" style="margin-top:.6rem"><h3>Сообщение от бота</h3><label>Кому<select name="segment"><option value="all">Все подписанные</option><option value="paid">С платным доступом</option><option value="free">Без оплаты</option><option value="am">Армения (страна или язык)</option><option value="staff">Только команда (проверка)</option></select></label><label>Заголовок<input name="title" maxlength="80" placeholder="Новое в MAISONAX"></label><label>Текст<textarea name="text" maxlength="3500" placeholder="Например: добавили проверку договоров поставки"></textarea></label><label class="msw" style="margin:0"><span>Кнопка «🚀 Открыть MAISONAX» под сообщением</span><input type="checkbox" name="button" checked></label>
        <div class="tprev" id="bPrev"></div><button class="btn">Отправить рассылку</button><p class="tmute">${S.mode === 'server' && S.health && S.health.bot ? 'Отправка через бота, около 20 сообщений в секунду. Под сообщением — кнопка «Отписаться».' : 'Бот не подключён: рассылка сохранится в истории, но сообщения не уйдут.'}</p></form>
        <div class="tcard"><h3>История</h3>${j.broadcasts.map(x => `<div class="tcast"><div class="tmute">${dt(x.at)} · получателей: ${x.count} · ${E(x.segment)}</div><b>${E(x.title || 'Новости MAISONAX')}</b><div style="white-space:pre-wrap">${E(x.text)}</div></div>`).join('') || '<span class="tmute">Рассылок не было</span>'}</div>`;
      const f = o.querySelector('#bF'), pv = o.querySelector('#bPrev');
      const prev = () => { pv.innerHTML = `<div class="tgbub"><b>📣 ${E(f.title.value || 'Новости MAISONAX')}</b><br><br>${E(f.text.value || 'Текст сообщения…').replace(/\n/g, '<br>')}</div><div class="tgkb">${f.button.checked ? '<span>🚀 Открыть MAISONAX</span>' : ''}<span>🔕 Отписаться от новостей</span></div>`; };
      f.oninput = prev; f.onchange = prev; prev();
      f.onsubmit = async e => { e.preventDefault(); if (!f.text.value.trim()) return say('Введите текст'); if (!(await confirmBox('Отправить рассылку?', 'Сообщение получат пользователи выбранной группы. Отменить отправку нельзя.', 'Отправить'))) return; try { const r = await api('POST', 'admin/broadcast', { text: f.text.value, title: f.title.value, segment: f.segment.value, button: f.button.checked }); H.ok(); say('Рассылка: ' + r.broadcast.count + ' получателей'); A.cast(o); } catch (er) { say(er.message); } };
    },
    async log(o) {
      const j = await api('GET', 'admin/events');
      // журнал: события по дням, понятные подписи вместо «ключ: значение», фильтр по группам
      const G = { audit: ['client', '🔍', 'Проверка договора'], docs: ['client', '📄', 'Пакет документов'], case: ['client', '📁', 'Дело сохранено'], partner: ['client', '🤝', 'Заявка партнёру'], tool: ['client', '🧰', 'Инструмент'], country: ['client', '🌍', 'Смена страны'], lang: ['client', '🌐', 'Смена языка'], user_new: ['client', '👋', 'Новый пользователь'], ref: ['client', '🎁', 'Приглашение'], credit_use: ['pay', '💎', 'Применён оплаченный тариф'],
        payment: ['pay', '💳', 'Оплата'], refund: ['pay', '↩️', 'Возврат платежа'], user_grant: ['pay', '🎁', 'Выдан доступ'],
        ticket_new: ['sup', '🆘', 'Вызов оператора'], ticket_reply: ['sup', '💬', 'Ответ поддержки'], ticket_take: ['sup', '✋', 'Диалог взят в работу'], ticket_handoff: ['sup', '↪️', 'Диалог передан'], ticket_close: ['sup', '✅', 'Диалог завершён'], ticket_rate: ['sup', '⭐', 'Оценка поддержки'],
        user_block: ['team', '⛔', 'Пользователь заблокирован'], user_unblock: ['team', '🔓', 'Блокировка снята'], user_role: ['team', '🎧', 'Смена роли'], broadcast: ['team', '📣', 'Рассылка'], settings: ['team', '⚙️', 'Настройки изменены'], shift_on: ['team', '🟢', 'Вышел на смену'], shift_off: ['team', '⚪', 'Ушёл со смены'] };
      const TN = { base: 'Базовый', pro: 'PRO / Суд', biz: 'Бизнес / ИП' }, RL = { user: 'клиент', support: 'оператор', admin: 'администратор' };
      const ctn = d => { try { return (CT[d.ctype] || {}).n || d.ctypeName || (d.ctype === 'loan' ? 'Займ и МФО' : d.ctype) || ''; } catch (e) { return d.ctypeName || d.ctype || ''; } };
      const desc = e => { const d = e.data || {}; switch (e.type) {
        case 'audit': return [ctn(d), d.n ? 'нарушений: ' + d.n : '', +d.refund ? 'к возврату ' + fN(d.refund) + (d.cc === 'am' ? ' ֏' : ' ₽') : ''].filter(Boolean).join(' · ');
        case 'docs': return [ctn(d), d.n ? d.n + ' док.' : ''].filter(Boolean).join(' · ');
        case 'case': return ctn(d);
        case 'payment': return [TN[d.tier] || d.tier, d.currency === 'XTR' ? fN(d.amount) + ' ⭐' : fN(d.amount) + ' ' + (d.currency === 'AMD' ? '֏' : '₽'), d.method === 'demo' ? 'демо' : ''].filter(Boolean).join(' · ');
        case 'refund': return 'платёж #' + d.payment;
        case 'user_grant': return [e.target, d.grant === 'revoke' ? 'доступ отозван' : (TN[d.grant] || d.grant) + ' на ' + d.days + ' дн.'].filter(Boolean).join(' · ');
        case 'user_role': return [e.target, RL[d.role] || d.role].filter(Boolean).join(' → ');
        case 'user_block': case 'user_unblock': return e.target;
        case 'credit_use': return TN[d.tier] || d.tier;
        case 'country': return d.cc === 'am' ? 'Армения' : 'Россия';
        case 'lang': return ({ ru: 'Русский', en: 'English', hy: 'Հայերեն' })[d.l] || d.l;
        case 'broadcast': return 'получателей: ' + (d.count || 0);
        case 'ref': return 'пришёл новый пользователь';
        default: return d.id ? '#T' + d.id + (d.stars ? ' · ' + '★'.repeat(d.stars) : '') : '';
      } };
      const F = [['all', 'Все'], ['client', 'Клиенты'], ['pay', 'Оплаты'], ['sup', 'Поддержка'], ['team', 'Команда']];
      let flt = A.logF || 'all';
      const draw = () => {
        const list = j.events.filter(e => flt === 'all' || (G[e.type] || ['team'])[0] === flt);
        let last = '', h = '';
        list.forEach(e => { const g = G[e.type] || ['team', '•', e.type], day = dayLbl(e.at), ds = desc(e);
          if (day !== last) { h += `<div class="jday">${E(day)}</div>`; last = day; }
          h += `<div class="jrow j-${g[0]}"><span class="jic">${g[1]}</span><span class="jtx"><b>${E(g[2])}</b><small>${E(e.user || 'система')}${ds ? ' · ' + E(ds) : ''}</small></span><time>${hm(e.at)}</time></div>`; });
        o.querySelector('#jL').innerHTML = h || '<div class="tempty">Событий нет</div>';
      };
      o.innerHTML = `<div class="tseg sm" style="margin-top:.6rem">${F.map(f => `<button type="button" data-jf="${f[0]}" class="${f[0] === flt ? 'on' : ''}">${f[1]}</button>`).join('')}</div><div id="jL" class="jlist"></div>`;
      o.querySelectorAll('[data-jf]').forEach(b => b.onclick = () => { H.sel(); flt = A.logF = b.dataset.jf; o.querySelectorAll('[data-jf]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
      draw();
    },
    async set(o) {
      const s = (await api('GET', 'admin/settings')).settings, D7 = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
      const sw = (n, t, c) => `<label class="msw"><span>${t}</span><input type="checkbox" name="${n}" ${c ? 'checked' : ''}></label>`;
      o.innerHTML = `<form class="tf" id="sF" style="margin-top:.6rem">
        <div class="tcard"><h3>${svg('headset', 18)} Служба поддержки</h3>
          ${sw('h_on', 'Учитывать рабочие часы', s.hours.on)}
          <div class="grid grid-cols-2 gap-2"><label>С<input name="h_from" type="time" value="${E(s.hours.from)}"></label><label>До<input name="h_to" type="time" value="${E(s.hours.to)}"></label></div>
          <div class="tchips days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="h_d" value="${d}" ${s.hours.days.includes(d) ? 'checked' : ''}><span>${D7[d]}</span></label>`).join('')}</div>
          <label>Часовой пояс<select name="h_tz">${['Asia/Yerevan', 'Europe/Moscow', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Novosibirsk', 'Asia/Vladivostok', 'Europe/Kaliningrad'].map(z => `<option ${z === s.hours.tz ? 'selected' : ''}>${z}</option>`).join('')}</select></label>
          <label>Автоответ при вызове оператора<textarea name="autoReply" style="min-height:64px">${E(s.autoReply)}</textarea></label>
          <label>Автоответ в нерабочее время<textarea name="offHoursReply" style="min-height:64px">${E(s.offHoursReply)}</textarea></label>
          <label>Напомнить команде, если клиент ждёт дольше, мин<input name="slaMinutes" type="number" min="1" max="1440" value="${s.slaMinutes}"></label>
          <label>Подсказка в форме обращения<textarea name="supportGreeting" style="min-height:64px">${E(s.supportGreeting)}</textarea></label>
          <label>Быстрые ответы — по одному в строке, {op} — имя оператора<textarea name="quickReplies" style="min-height:130px">${E(s.quickReplies.join('\n'))}</textarea></label></div>
        <div class="tcard"><h3>${svg('bell', 18)} Уведомления администраторам в боте</h3>${sw('n_tickets', 'Новые вызовы оператора', s.notify.tickets)}${sw('n_payments', 'Оплаты', s.notify.payments)}${sw('n_ratings', 'Оценки клиентов (ведущему оператору)', s.notify.ratings)}${sw('n_newUsers', 'Новые пользователи', s.notify.newUsers)}</div>
        <div class="tcard"><h3>${svg('bot', 18)} Бот</h3><label>Приветствие /start — пусто = стандартное оформленное<textarea name="welcome" style="min-height:70px" placeholder="Стандартное приветствие MAISONAX">${E(s.welcome)}</textarea></label></div>
        <div class="tcard"><h3>${svg('gem', 18)} Оплата в Telegram Stars</h3>${sw('starsEnabled', 'Принимать оплату в Stars (иначе — демо-оплата)', s.starsEnabled)}<div class="grid grid-cols-3 gap-2"><label>Базовый, ⭐<input name="st_base" type="number" min="1" value="${s.stars.base}"></label><label>PRO, ⭐<input name="st_pro" type="number" min="1" value="${s.stars.pro}"></label><label>Бизнес/мес, ⭐<input name="st_biz" type="number" min="1" value="${s.stars.biz}"></label></div></div>
        <div class="tcard"><h3>${svg('gear', 18)} Режим работы</h3>${sw('maintenance', 'Технические работы (клиенты видят заглушку, команда — нет)', s.maintenance)}<label>Текст заглушки<input name="maintenanceText" value="${E(s.maintenanceText)}"></label></div>
        <button class="btn">Сохранить настройки</button><button type="button" class="btn2" id="sExp">Экспорт базы (JSON)</button>
        <p class="tmute">Роли: администратор — всё; оператор — обращения, пользователи, команда. Постоянных администраторов задаёт ADMIN_IDS в .env сервера.</p></form>`;
      const f = o.querySelector('#sF');
      // текстовые поля растут по содержимому — текст не обрезается
      const fit = t => { t.style.setProperty('height', 'auto', 'important'); t.style.setProperty('height', Math.min(260, t.scrollHeight + 2) + 'px', 'important'); };
      f.querySelectorAll('textarea').forEach(t => { requestAnimationFrame(() => fit(t)); t.addEventListener('input', () => fit(t)); });
      f.onsubmit = async e => {
        e.preventDefault();
        const n = { maintenance: f.maintenance.checked, maintenanceText: f.maintenanceText.value, starsEnabled: f.starsEnabled.checked, stars: { base: f.st_base.value, pro: f.st_pro.value, biz: f.st_biz.value }, supportGreeting: f.supportGreeting.value, autoReply: f.autoReply.value, offHoursReply: f.offHoursReply.value, welcome: f.welcome.value, slaMinutes: f.slaMinutes.value, quickReplies: f.quickReplies.value.split('\n'), hours: { on: f.h_on.checked, from: f.h_from.value, to: f.h_to.value, tz: f.h_tz.value, days: [...f.querySelectorAll('[name=h_d]:checked')].map(x => +x.value) }, notify: { tickets: f.n_tickets.checked, payments: f.n_payments.checked, ratings: f.n_ratings.checked, newUsers: f.n_newUsers.checked } };
        try { await api('POST', 'admin/settings', { settings: n }); H.ok(); say('Настройки сохранены'); await loadMe(); } catch (er) { say(er.message); }
      };
      o.querySelector('#sExp').onclick = async () => { const j = await api('GET', 'admin/export'), t = JSON.stringify(j.db, null, 1); try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = 'maisonax-db-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); } catch (e) {} try { await navigator.clipboard.writeText(t); say('База скопирована в буфер обмена'); } catch (e) {} };
    }
  };
  function userView(uid) {
    return {
      title: 'Пользователь',
      async render(b) {
        const j = await api('GET', 'admin/users/' + encodeURIComponent(uid)), u = j.user, now = Date.now(), adm = S.user.role === 'admin';
        SH.admin.querySelector('.tsht').innerHTML = `<div class="chead">${ava(u.name, u.photo)}<div><b>${E(u.name)}</b><small>${u.username ? '@' + E(u.username) + ' · ' : ''}ID ${E(u.id)}</small></div></div>`;
        b.innerHTML = `<div class="tkpi"><div><b>${u.audits}</b><span>аудитов</span></div><div><b>${u.docs}</b><span>пакетов документов</span></div><div><b>${fN(u.spentStars)} ⭐</b><span>оплачено</span></div><div><b>${u.visits}</b><span>визитов</span></div></div>
          <div class="tcard"><div class="tmute">Регистрация ${dt(u.createdAt)} · был(а) ${ago(u.lastSeen)} · язык ${E(u.lang || '—')} · страна ${E(u.country || '—')}${u.premium ? ' · Telegram Premium' : ''}${u.botNews ? '' : ' · отписан от новостей'}</div>
            <div class="tbtns mt-2" style="justify-content:flex-start">${u.subUntil > now ? `<span class="tpill gold">Бизнес до ${new Date(u.subUntil).toLocaleDateString('ru-RU')}</span>` : ''}${u.proUntil > now ? `<span class="tpill gold">PRO до ${new Date(u.proUntil).toLocaleDateString('ru-RU')}</span>` : ''}${u.tier ? `<span class="tpill gold">куплен ${E(u.tier)}</span>` : ''}${u.blocked ? '<span class="tpill high">заблокирован</span>' : ''}${u.role !== 'user' ? `<span class="tpill gold">${u.role === 'admin' ? 'администратор' : 'оператор'}</span>` : ''}</div></div>
          <div class="tcard tf"><h3>Написать пользователю</h3><textarea id="uMsg" style="min-height:64px" placeholder="Сообщение откроет диалог поддержки и придёт от бота"></textarea><button class="btn2" data-u="msg">${svg('send', 16)} Отправить</button></div>
          ${adm ? `<div class="tcard"><h3>Доступ</h3><div class="tacts"><button class="tact" data-g="pro">${svg('gem', 16)}PRO на 30 дней</button><button class="tact" data-g="biz">${svg('gem', 16)}Бизнес на 30 дней</button><button class="tact dan" data-g="revoke">Снять доступ</button></div>
            <label class="tf mt-3"><span class="tmute">Роль</span><select class="tin" id="uRole"${u.id === S.user.id ? ' disabled' : ''}>${[['user', 'Пользователь'], ['support', 'Оператор поддержки'], ['admin', 'Администратор']].map(r => `<option value="${r[0]}" ${u.role === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select></label></div>` : ''}
          <div class="tcard tf"><h3>Заметка (видит только команда)</h3><textarea id="uNote" style="min-height:64px">${E(u.note)}</textarea><div class="tacts"><button class="tact" data-u="note">Сохранить заметку</button>${u.username ? '<button class="tact" data-u="tg">Открыть в Telegram</button>' : ''}${u.id !== S.user.id ? `<button class="tact ${u.blocked ? '' : 'dan'}" data-u="block">${u.blocked ? 'Разблокировать' : 'Заблокировать'}</button>` : ''}</div></div>
          <div class="tcard"><h3>Обращения (${j.tickets.length})</h3><div class="tlist">${j.tickets.map(t => `<button class="titem" data-tk="${t.id}"><span class="grow"><b>${E(t.subject)}</b><span class="tmute">#T${t.id} · ${E(t.statusText)} · ${ago(t.updatedAt)}</span></span>${svg('chev', 16)}</button>`).join('') || '<span class="tmute">Нет</span>'}</div></div>
          <div class="tcard"><h3>Платежи (${j.payments.length})</h3>${j.payments.map(p => `<div class="tmute">#${p.id} · ${dt(p.at)} · ${E(p.tierName)} · ${fN(p.amount)} ${p.currency === 'XTR' ? '⭐' : p.currency} · ${p.status === 'paid' ? 'оплачен' : 'возвращён'}</div>`).join('') || '<span class="tmute">Нет</span>'}</div>`;
        const upd = async (body, msg) => { try { await api('POST', 'admin/users/' + encodeURIComponent(uid), body); H.ok(); say(msg); this.render(b); } catch (er) { H.bad(); say(er.message); } };
        const role = b.querySelector('#uRole'); if (role) role.onchange = () => upd({ role: role.value }, 'Роль изменена — бот сообщит пользователю');
        b.onclick = async e => {
          const g = e.target.closest('[data-g]'), a = e.target.closest('[data-u]'), t = e.target.closest('[data-tk]');
          if (t) return push('admin', chatView(+t.dataset.tk, true));
          if (g) { if (g.dataset.g === 'revoke' && !(await confirmBox('Снять доступ?', 'Подписка и PRO-доступ пользователя будут отключены.', 'Снять', true))) return; upd({ grant: g.dataset.g, days: 30 }, g.dataset.g === 'revoke' ? 'Доступ снят' : 'Доступ выдан — бот сообщит пользователю'); }
          if (a && a.dataset.u === 'msg') { const v = b.querySelector('#uMsg').value.trim(); if (!v) return say('Введите сообщение'); upd({ message: v }, 'Сообщение отправлено'); }
          if (a && a.dataset.u === 'note') upd({ note: b.querySelector('#uNote').value }, 'Заметка сохранена');
          if (a && a.dataset.u === 'tg') { const l = 'https://t.me/' + u.username; if (W) W.openTelegramLink(l); else window.open(l, '_blank'); }
          if (a && a.dataset.u === 'block') { if (!u.blocked && !(await confirmBox('Заблокировать пользователя?', 'Он не сможет пользоваться приложением и писать в поддержку.', 'Заблокировать', true))) return; upd({ blocked: !u.blocked }, u.blocked ? 'Разблокирован' : 'Заблокирован'); }
        };
      }
    };
  }


  // ───────────────── ГЛАВНЫЙ ЭКРАН, ШАГИ ПРОВЕРКИ, ЗНАКОМСТВО ─────────────────
  const main = Q('#mxMain');
  const TILES = [['loan', 'card', 'Займ и МФО', 'Переплата, проценты, страховки'], ['rent', 'home', 'Аренда', 'Залог, расторжение, ремонт'], ['serv', 'tools', 'Услуги', 'Сроки, качество, возврат'], ['sale', 'gem', 'Купля-продажа', 'Авто, жильё, товары'], ['collect', 'bell', 'Коллекторы', 'Звонки, угрозы, 230-ФЗ'], ['all', 'check', 'Все 14 типов', 'Подряд, поставка, страхование…']];
  if (main) main.insertAdjacentHTML('afterbegin', `<div id="tmaVbar" hidden><button type="button" class="vb-back" aria-label="Назад">${svg('back', 20)}</button><div><h1 id="vbT"></h1><small id="vbS"></small></div><button type="button" class="vb-law" hidden></button></div>`);
  Q('#tmaVbar .vb-back') && (Q('#tmaVbar .vb-back').onclick = () => { H.tap(); viewBack(); });
  Q('#tmaVbar .vb-law') && (Q('#tmaVbar .vb-law').onclick = () => openMenu());
  if (main) main.insertAdjacentHTML('afterbegin', `<section id="tmaHome" aria-label="Главная">
    <div class="hhead"><div><small id="hHello"></small><h1 id="hName"></h1></div><button type="button" class="hlaw" data-h="law" id="hLaw"></button></div>
    <button type="button" class="hcta" data-h="check"><span class="hcta-i">${svg('check', 26)}</span><span class="hcta-t"><b>Проверить договор</b><small>Бесплатно · около минуты · ссылки на закон</small></span><span class="hcta-a">${svg('chev', 20)}</span></button>
    <div id="hAI" data-noi18n></div>
    <div class="hwhy">${[['shield', 'Найдёт незаконные условия', 'навязанные услуги, ставки выше лимита'], ['gem', 'Посчитает, сколько вернуть', 'переплата, неустойка, штраф 50%'], ['journal', 'Подготовит документы', 'претензия, жалобы, иск — за минуту']].map(x => `<div>${svg(x[0], 18)}<span><b>${x[1]}</b><small>${x[2]}</small></span></div>`).join('')}</div>
    <div id="hCards"></div>
    <div class="msec">Частые проверки</div>
    <div class="hgrid">${TILES.map(t => `<button type="button" class="htile" data-hct="${t[0]}">${svg(t[1], 20)}<b>${t[2]}</b><small>${t[3]}</small></button>`).join('')}</div>
    <div class="hshort">${[['pricing', 'gem', 'Тарифы'], ['faq', 'help', 'Вопросы'], ['cases', 'case', 'Мои дела'], ['about', 'journal', 'О сервисе']].map(x => `<button type="button" data-h="v:${x[0]}"><span>${svg(x[1], 22)}</span><small>${x[2]}</small></button>`).join('')}</div>
    <p class="hfoot">${svg('shield', 14)}<span>Текст договора не покидает устройство · выводы со ссылками на закон</span></p>
  </section>`);
  // выбор типа договора с главного экрана — через исходные карточки
  function pickType(k) {
    const card = c => document.querySelector(`.ct-card[data-ct="${c}"]`);
    if (k === 'all') { setView('check'); return setStep('type'); }
    const c = card(k === 'collect' ? 'loan' : k); if (!c) return go('#secTypes');
    c.click();
    if (k === 'collect') setTimeout(() => Q('#modeCollector') && Q('#modeCollector').click(), 60);
    setView('check'); setStep('text');
  }
  function home() {
    const u = S.user || {}, hello = Q('#hHello'); if (!hello) return;
    // без личного приветствия: коротко о том, что даёт сервис
    hello.textContent = tr('Юридический аудит договоров');
    Q('#hName').textContent = tr('Узнайте, что не так в договоре');
    Q('#hLaw').innerHTML = (window.MX_CC === 'am' ? '🇦🇲 ' + E(tr('Право РА · ֏')) : '🇷🇺 ' + E(tr('Право РФ · ₽'))) + svg('chev', 14);
    const cards = [];
    try {
      if (typeof auditResult !== 'undefined' && auditResult) cards.push(`<button type="button" class="hcard ok" data-h="report">${svg('chart', 20)}<span><b>${E(tr('Отчёт готов'))}</b><small>${E(tr('Оценка'))} ${auditResult.legalScore ?? '—'}/10${auditResult.totalRefund ? ' · ' + E(tr('к возврату')) + ' ' + E(fmt(auditResult.totalRefund)) : ''}</small></span>${svg('chev', 16)}</button>`);
      else { const d = localStorage.getItem('mx_draft') || ''; if (d.trim().length > 25) cards.push(`<button type="button" class="hcard" data-h="draft">${svg('note', 20)}<span><b>${E(tr('Продолжить проверку'))}</b><small>${E(tr('Черновик сохранён'))} · ${d.length.toLocaleString(LOC())} ${E(tr('симв.'))}</small></span>${svg('chev', 16)}</button>`); }
    } catch (e) {}
    const cr = u.credits || {}; if (cr.pro || cr.base) cards.push(`<button type="button" class="hcard gold" data-h="check">${svg('gem', 20)}<span><b>${E(tr('Тариф оплачен'))}: ${cr.pro ? 'PRO / Суд' : 'Базовый'}</b><small>${E(tr('Применится к следующей проверке автоматически'))}</small></span>${svg('chev', 16)}</button>`);
    if (S.ticket) { const t = S.ticket; cards.push(`<button type="button" class="hcard ${t.unread ? 'new' : ''}" data-h="ticket">${t.status === 'active' ? ava(t.assigneeName, t.assigneePhoto) : svg('headset', 20)}<span><b>${E(t.unread ? tr('Новый ответ поддержки') : t.status === 'active' ? tr('Оператор в чате') : tr('Ждём оператора'))}</b><small data-noi18n>#T${t.id} · ${E((t.msgs.filter(m => m.from !== 'system').pop() || {}).text || t.subject).slice(0, 60)}</small></span>${t.unread ? `<i class="tcnt">${t.unread}</i>` : svg('chev', 16)}</button>`); }
    let cs = []; try { cs = store.get('cases') || []; } catch (e) {}
    if (cs.length) { const near = cs.filter(c => c.sentAt).map(c => c.days - Math.floor((Date.now() - c.sentAt) / 864e5)).sort((a, b) => a - b)[0]; cards.push(`<button type="button" class="hcard" data-h="cases">${svg('case', 20)}<span><b>${E(tr('Мои дела'))}: ${cs.length}</b><small>${near != null ? (near > 0 ? E(tr('Ближайший срок ответа через')) + ' ' + near + ' ' + E(tr('дн.')) : E(tr('Срок ответа истёк — пора жаловаться'))) : E(tr('Отметьте отправку претензии, чтобы пошёл срок'))}</small></span>${svg('chev', 16)}</button>`); }
    Q('#hCards').innerHTML = cards.join('');
    try { window.MXAI && MXAI.home(); } catch (e) {}
  }
  if (main) main.addEventListener('click', e => {
    const h = e.target.closest('#tmaHome [data-h], #tmaHome [data-hct]'); if (!h) return; H.tap();
    if (h.dataset.hct) return pickType(h.dataset.hct);
    const k = h.dataset.h;
    if (k === 'check') go('#secTypes');
    if (k.startsWith('v:')) { const v = k.slice(2); if (v === 'cases') { let cs = []; try { cs = store.get('cases') || []; } catch (er) {} if (!cs.length) return say('Здесь появятся дела после аудита: нажмите «Сохранить дело в личный кабинет»'); } setView(v); }
    if (k === 'law') openMenu();
    if (k === 'report') go('#secViolations');
    if (k === 'draft') { go('#secTypes'); say('Выберите тип договора — черновик подставится сам'); }
    if (k === 'cases') setView('cases');
    if (k === 'ticket' && S.ticket) { ST.support = [ROOT.support]; showSheet('support'); push('support', chatView(S.ticket.id, false)); }
  });
  document.addEventListener('mx:lang', () => setTimeout(home, 80));
  document.addEventListener('click', e => { if (e.target.closest('button[data-cc],a[data-cc],[data-ccset]')) setTimeout(() => { home(); if (S.view !== 'home') setView(S.view, true); }, 150); });

  // шаги проверки — тонкая полоса под шапкой: где я и что дальше
  const tb = Q('#topbar');
  if (tb) tb.insertAdjacentHTML('beforeend', `<nav id="tmaSteps" hidden aria-label="Шаги проверки">${['Тип', 'Текст', 'Отчёт', 'Документы'].map((x, i) => `<button type="button" data-st="${i}"><i>${i + 1}</i><span>${x}</span></button>`).join('')}</nav>`);
  const STEPS = ['type', 'text', 'report', 'docs'];
  const STEP_HIDE = {
    type: ['#workspace', '#secViolations', '#secRoute', '#mxGov', '#mxPartner', '#gateBox', '#secDocs', '#secRegistry'],
    text: ['#secTypes', '#workspace>:last-child', '#secViolations', '#secRoute', '#mxGov', '#mxPartner', '#gateBox', '#secDocs'],
    report: ['#secTypes', '#workspace>:first-child', '#secDocs', '#secRegistry'],
    docs: ['#secTypes', '#workspace', '#secViolations', '#secRoute', '#mxGov', '#gateBox', '#secRegistry']
  };
  document.head.insertAdjacentHTML('beforeend', '<style id="tma-steps">' + STEPS.map(st => `html.tma[data-view="check"][data-step="${st}"] :is(${STEP_HIDE[st].join(',')}){display:none!important}`).join('\n') + '</style>');
  // шаг считается готовым, только если его экран действительно показан (смена страны или сброс прячут отчёт и документы)
  const shown = sel => { const e = Q(sel); return !!e && !e.classList.contains('hidden'); };
  const cur3 = () => { let ct = null, ar = null, gd = 0; try { ct = ctype; ar = auditResult; gd = generatedDocs.length; } catch (e) {} if (ar && !shown('#secViolations')) ar = null; if (gd && !shown('#secDocs')) gd = 0; return { ct, ar, gd }; };
  function stepOk(st) { const c = cur3(); return st === 'type' || (st === 'text' && !!c.ct) || (st === 'report' && !!c.ar) || (st === 'docs' && !!c.gd); }
  function bestStep() { const c = cur3(); return c.gd ? 'docs' : c.ar ? 'report' : c.ct ? 'text' : 'type'; }
  function setStep(st, quiet) {
    if (!STEPS.includes(st)) st = 'type';
    const changed = S.step !== st;
    S.step = st; document.documentElement.dataset.step = st;
    const SUB = { type: 'Шаг 1 из 4 · выберите тип договора', text: 'Шаг 2 из 4 · текст или файл договора', report: 'Шаг 3 из 4 · что нарушено и сколько вернуть', docs: 'Шаг 4 из 4 · готовые документы' };
    if (S.view === 'check' && Q('#vbS')) Q('#vbS').textContent = tr(SUB[st]);
    if (changed && !quiet) { topNow(); const mn = Q('#mxMain'); if (mn) { mn.classList.remove('tstep-in'); void mn.offsetWidth; mn.classList.add('tstep-in'); } H.sel(); }
    steps(); syncTG();
  }
  function steps() {
    const nav = Q('#tmaSteps'); if (!nav) return;
    nav.hidden = S.view !== 'check' || !!openSheet;
    if (nav.hidden) return;
    const c = cur3(), done = [!!c.ct, !!c.ar, !!c.ar, !!c.gd], ok = STEPS.map(stepOk);
    nav.querySelectorAll('[data-st]').forEach((b, i) => { const on = STEPS[i] === S.step; b.className = (on ? 'now' : done[i] ? 'done' : ok[i] ? '' : 'off'); b.querySelector('i').innerHTML = done[i] && !on ? '✓' : i + 1; b.setAttribute('aria-current', on ? 'step' : 'false'); });
  }
  Q('#tmaSteps') && Q('#tmaSteps').addEventListener('click', e => {
    const b = e.target.closest('[data-st]'); if (!b) return; const st = STEPS[+b.dataset.st];
    if (!stepOk(st)) { H.bad(); return say(st === 'text' ? 'Сначала выберите тип договора' : st === 'report' ? 'Сначала запустите аудит' : 'Сначала сформируйте пакет документов'); }
    setStep(st);
  });
  // главное действие шага — всегда под пальцем (в Telegram это нативная MainButton)
  document.body.insertAdjacentHTML('beforeend', '<div id="tmaCta" hidden><button type="button" class="btn"></button></div>');
  function ctaState() {
    if (S.view !== 'check' || openSheet || !M.hidden || document.querySelector('dialog[open]') || (Q('#chatWin') && Q('#chatWin').classList.contains('open'))) return null;
    const c = cur3();
    if (S.step === 'text' && c.ar && ((Q('#docText') || {}).value || '') === S.lastAudited) return { k: 'report', text: 'Открыть отчёт', on: true };
    if (S.step === 'text') { const t = (Q('#docText') || {}).value || ''; const busy = Q('#runAuditBtn') && Q('#runAuditBtn').disabled; return { k: 'audit', text: 'Запустить юридический аудит', on: t.trim().length >= 25 && !busy && t !== S.lastAudited, hint: t.trim().length < 25 ? 'Вставьте текст договора — от 25 символов' : '' }; }
    if (S.step === 'report' && c.ar) { let paid = false; try { paid = !!unlocked(); } catch (e) {} return { k: 'docs', text: c.gd ? 'Открыть документы' : paid ? 'Сформировать документы' : 'Получить пакет документов', on: true }; }
    if (S.step === 'docs') return { k: 'save', text: 'Сохранить дело в «Мои дела»', on: !!Q('#caseSave') };
    return null;
  }
  function ctaRun(k) {
    H.tap();
    if (k === 'audit') return Q('#runAuditBtn') && Q('#runAuditBtn').click();
    if (k === 'report') return setStep('report');
    if (k === 'docs') { const c = cur3(); if (c.gd) return setStep('docs'); const g = Q('#genDocBtn'); return g && !g.disabled ? g.click() : say('Сначала запустите аудит'); }
    if (k === 'save') { const b = Q('#caseSave'); if (b) b.click(); }
  }
  const ctaEl = Q('#tmaCta'), ctaBtn = ctaEl.querySelector('button');
  ctaBtn.onclick = () => { const st = ctaState(); if (!st) return; if (!st.on) { H.bad(); return say(st.hint || 'Пока недоступно'); } ctaRun(st.k); };
  function cta() {
    const st = ctaState();
    if (W) { ctaEl.hidden = true; return st; }
    ctaEl.hidden = !st; if (!st) return st;
    ctaBtn.textContent = tr(st.text); ctaBtn.classList.toggle('dim', !st.on);
    return st;
  }
  // автоматический переход: выбрали тип → «Текст», готов отчёт → «Отчёт», готовы документы → «Документы»
  const W0 = { ct: null, ar: null, gd: null };
  setInterval(() => {
    let ct = null, ar = null, gd = null; try { ct = ctype; ar = auditResult; gd = generatedDocs && generatedDocs.length ? generatedDocs : null; } catch (e) {}
    if (ct !== W0.ct) { W0.ct = ct; if (ct && S.view === 'check' && S.step === 'type') setStep('text'); }
    if (ar && ar !== W0.ar) { W0.ar = ar; if (S.view === 'check') setStep('report'); }
    if (!ar) W0.ar = null;
    if (gd && gd !== W0.gd) { W0.gd = gd; if (S.view === 'check') setStep('docs'); }
    if (S.view === 'check' && !stepOk(S.step)) setStep(bestStep());
    const st = cta(); if (W && (st ? st.k + st.on : '') !== S.lastCta) { S.lastCta = st ? st.k + st.on : ''; syncTG(); }
  }, 300);
  setInterval(() => { if (!document.hidden) steps(); }, 900);

  // ── шаг 2: аккуратная форма ввода (перестройка DOM без смены id и обработчиков)
  const S2T = {
    ru: { k: ['Договор займа', 'кредит, МФО, микрозайм'], c: ['Коллекторы', 'звонки, СМС, 230-ФЗ'], cA: ['Коллекторы', 'звонки, СМС, закон РА'], up: 'Загрузить файл', upS: 'PDF, DOCX, TXT, фото или скан', or: 'или вставьте текст', opt: 'по желанию', ph: 'ИНН или название', ex: 'Пример', cl: 'Очистить', pa: 'Вставить', date: 'Дата договора', dateS: 'для точных лимитов', coll: 'Как с вами связывались', collS: 'укажите, что помните' },
    en: { k: ['Loan contract', 'credit, MFO, payday loan'], c: ['Collectors', 'calls, SMS, Law 230-FZ'], cA: ['Collectors', 'calls, SMS, RA law'], up: 'Upload a file', upS: 'PDF, DOCX, TXT, photo or scan', or: 'or paste the text', opt: 'optional', ph: 'Tax ID or name', ex: 'Sample', cl: 'Clear', pa: 'Paste', date: 'Contract date', dateS: 'for exact limits', coll: 'How they contacted you', collS: 'fill in what you remember' },
    hy: { k: ['Վարկի պայմանագիր', 'վարկ, ՄՖԿ, միկրովարկ'], c: ['Հավաքագրողներ', 'զանգեր, SMS, օրենք'], cA: ['Հավաքագրողներ', 'զանգեր, SMS, ՀՀ օրենք'], up: 'Վերբեռնել ֆայլ', upS: 'PDF, DOCX, TXT, լուսանկար կամ սկան', or: 'կամ տեղադրեք տեքստը', opt: 'ըստ ցանկության', ph: 'ՀՎՀՀ կամ անվանում', ex: 'Օրինակ', cl: 'Մաքրել', pa: 'Տեղադրել', date: 'Պայմանագրի ամսաթիվ', dateS: 'ճշգրիտ սահմանների համար', coll: 'Ինչպես են կապվել ձեզ հետ', collS: 'լրացրեք՝ ինչ հիշում եք' },
  };
  const s2 = { lang: '' };
  function step2() {
    const ws = Q('#workspace'); if (!ws) return;
    const panel = ws.querySelector(':scope > div > .glass-panel'); if (!panel) return;
    panel.classList.add('s2p');
    const ta = Q('#docText'), dz = Q('#dropZone'), blk2 = dz && dz.closest('.blk');
    if (blk2 && ta && !Q('#s2Comp')) {
      blk2.classList.add('s2doc');
      const comp = document.createElement('div'); comp.id = 's2Comp';
      comp.innerHTML = '<div class="s2or"><span data-s2="or"></span></div><div class="s2box"></div>';
      blk2.appendChild(comp);
      const box = comp.querySelector('.s2box'); box.appendChild(ta);
      const bar = document.createElement('div'); bar.className = 's2bar'; box.appendChild(bar);
      const cnt = Q('#taCnt'); if (cnt) bar.appendChild(cnt);
      const sp = document.createElement('span'); sp.className = 's2sp'; bar.appendChild(sp);
      ['#pasteBtn', '#demoBtn', '#clearBtn'].forEach(q => { const b = Q(q); if (b) { b.classList.add('s2chip'); bar.appendChild(b); } });
      const row = panel.querySelector('.tarow'); if (row) row.classList.add('s2gone');
      const fh = Q('#fmtHint'); if (fh) fh.classList.add('s2gone');
      const ic = document.createElement('span'); ic.className = 's2upi'; ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>';
      dz.insertBefore(ic, dz.firstChild);
      const tx = document.createElement('span'); tx.className = 's2upt'; tx.innerHTML = '<b data-s2="up"></b><small data-s2="upS"></small>';
      dz.appendChild(tx);
      const ch = document.createElement('span'); ch.className = 's2upc'; ch.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>';
      dz.appendChild(ch);
    }
    const dw = Q('#mxDateW');
    if (dw && blk2 && !dw.classList.contains('s2date')) {
      dw.classList.add('s2date');
      for (const n of [...dw.childNodes]) if (n.nodeType === 3 && n.textContent.trim()) { const h = document.createElement('span'); h.className = 's2gone s2orig'; dw.insertBefore(h, n); h.appendChild(n); }
      const lb = document.createElement('span'); lb.className = 's2dl'; lb.innerHTML = '<b data-s2="date"></b><small data-s2="dateS"></small>';
      dw.insertBefore(lb, dw.firstChild);
      blk2.appendChild(dw);
    }
    const cf = Q('#collectorFields');
    if (cf && !Q('#s2Coll')) {
      const b3 = document.createElement('section'); b3.className = 'blk s2coll'; b3.id = 's2Coll';
      b3.innerHTML = '<div class="blk-h"><i>3</i><div><b data-s2="coll"></b><small data-s2="collS"></small></div></div>';
      panel.insertBefore(b3, cf); b3.appendChild(cf);
    }
    const b1 = panel.querySelector('.blk.srch');
    if (b1 && !b1.querySelector('.s2opt')) { const h = b1.querySelector('.blk-h'); if (h) { const o = document.createElement('em'); o.className = 's2opt'; o.dataset.s2 = 'opt'; h.appendChild(o); } }
    step2Lang();
  }
  function step2Lang() {
    const lang = (window.mxI18n && mxI18n.lang) || 'ru', am = window.MX_CC === 'am', key = lang + am + !!Q('#s2Comp');
    const D = S2T[lang] || S2T.ru;
    const c = Q('#s2Coll'), cf = Q('#collectorFields'); if (c && cf) c.hidden = cf.classList.contains('hidden');
    { let ct0 = ''; try { ct0 = ctype || ''; } catch (e) {} const dw = Q('#mxDateW'); if (dw) dw.hidden = !(ct0 === 'loan' && !am); }
    const dz = Q('#dropZone'), fn = Q('#fileNameText'); if (dz && fn) dz.classList.toggle('s2file', /:\s*\S/.test(fn.textContent));
    ['#modeContract', '#modeCollector', '#pasteBtn', '#demoBtn', '#clearBtn'].forEach(q => { const b = Q(q); if (!b) return;
      for (const n of [...b.childNodes]) if (n.nodeType === 3 && n.textContent.trim()) { const h = document.createElement('span'); h.className = 's2gone'; b.insertBefore(h, n); h.appendChild(n); } });
    { const D0 = S2T[(window.mxI18n && mxI18n.lang) || 'ru'] || S2T.ru, si = Q('#mfoSearchInput'), ph = D0.ph; if (si && si.placeholder !== ph) si.placeholder = ph; }
    if (key === s2.lang) return; s2.lang = key;
    document.querySelectorAll('[data-s2]').forEach(e => { e.textContent = D[e.dataset.s2] || ''; });
    const mk = Q('#modeContract'), mc = Q('#modeCollector');
    if (mk) { mk.dataset.t = D.k[0]; mk.dataset.d = D.k[1]; }
    if (mc) { const v = am ? D.cA : D.c; mc.dataset.t = v[0]; mc.dataset.d = v[1]; }
    const lab = { '#pasteBtn': D.pa, '#demoBtn': D.ex, '#clearBtn': D.cl };
    for (const q in lab) { const b = Q(q); if (b) b.dataset.t = lab[q]; }
  }
  step2(); setInterval(() => { if (S.view === 'check' && !document.hidden) step2(); }, 700);

  // право договора и выбранное право не совпадают (рубли и ГК РФ при праве РА, драмы при праве РФ) — подсказка с переключением в один тап
  const NB = '(?<![А-Яа-яЁёA-Za-z])', NA = '(?![А-Яа-яЁёA-Za-z])'; // границы слова и для кириллицы (\b в JS — только латиница)
  const LAWX = { ru: new RegExp(`(${NB}руб(\\.|л[ейяьюи]|${NA})|₽|${NB}ГК РФ${NA}|Российской Федерации|${NB}РФ${NA}|${NB}ИНН\\s*\\d{10,12}${NA}|${NB}г\\.\\s?(Москва|Санкт-Петербург))`, 'i'),
    am: new RegExp(`(${NB}драм|֏|${NB}AMD${NA}|${NB}ГК РА${NA}|Республики Армения|${NB}РА${NA}|Ереван|ՀՀ|դրամ)`, 'i') };
  function lawHint() {
    const ta = Q('#docText'), box = Q('#s2Comp'); if (!ta || !box) return;
    let h = Q('#s2Law'); const t = ta.value || '', cc = window.MX_CC === 'am' ? 'am' : 'ru', other = cc === 'am' ? 'ru' : 'am';
    const want = t.length > 40 && LAWX[other].test(t) && !LAWX[cc].test(t) ? other : '';
    if (!want) { if (h) h.hidden = true; return; }
    if (!h) { h = document.createElement('div'); h.id = 's2Law'; box.parentNode.insertBefore(h, box); h.addEventListener('click', e => { const b = e.target.closest('[data-law]'); if (!b) return; H.sel(); const x = Q(`#ccSw [data-cc="${b.dataset.law}"]`); if (x) x.click(); h.hidden = true; say(b.dataset.law === 'ru' ? 'Выбрано право России' : 'Выбрано право Армении'); }); }
    if (h.dataset.w !== want || h.hidden) {
      h.dataset.w = want; h.hidden = false;
      h.innerHTML = `<span>${svg('shield', 16)}</span><p>${E(tr(want === 'ru' ? 'Похоже, договор по праву России (рубли, ГК РФ), а выбрано право Армении.' : 'Похоже, договор по праву Армении (драмы, ГК РА), а выбрано право России.'))}</p><button type="button" data-law="${want}">${E(tr(want === 'ru' ? 'Право РФ' : 'Право РА'))}</button>`;
    }
  }
  setInterval(() => { if (S.view === 'check' && S.step === 'text' && !document.hidden) lawHint(); }, 900);

  // после оплаты документы формируются сами — клиенту не нужно искать кнопку ещё раз
  try {
    const pd = Q('#payDlg');
    if (pd) pd.addEventListener('close', () => setTimeout(() => {
      try {
        if (Q('#payOk') && !Q('#payOk').classList.contains('hidden') && auditResult && !(generatedDocs && generatedDocs.length) && unlocked()) {
          const g = Q('#genDocBtn'); if (g && !g.disabled) { g.click(); say('Готовим документы по вашему делу…'); }
        }
      } catch (e) {}
    }, 250));
  } catch (e) {}

  // шаг 1: все типы договоров сразу раскрыты — без кнопки «Все типы»
  try { const stp = Q('#secTypes'); if (stp) stp.classList.remove('pop-on'); } catch (e) {}
  // нажатие на уже выбранный тип договора — сразу дальше, к тексту (раньше ничего не происходило)
  Q('#secTypes') && Q('#secTypes').addEventListener('click', e => {
    const c = e.target.closest('.ct-card[data-ct]'); if (!c) return;
    let cur = null; try { cur = ctype; } catch (er) {}
    const same = c.dataset.ct === cur;
    setTimeout(() => { try { if (same && ctype === c.dataset.ct && S.step === 'type') setStep('text'); } catch (er) {} }, 350);
  });
  try { document.querySelectorAll('#secTypes .ct-gh').forEach(h => { if (/текущий модуль/i.test(h.textContent)) h.textContent = 'Финансы'; }); } catch (e) {}
  try { document.querySelectorAll('#secTypes div.uppercase').forEach(d => { if (/^\s*Выберите тип договора\s*$/i.test(d.textContent)) d.style.display = 'none'; }); } catch (e) {} // дублирует шапку «Шаг 1 из 4 · выберите тип»

  // удаление данных с устройства (из профиля и из политики конфиденциальности)
  async function wipeData() {
    if (!(await confirmBox('Удалить данные?', 'Черновик, дела и настройки на этом устройстве будут удалены. Обращения в поддержку сохранятся.', 'Удалить', true))) return;
    try { Object.keys(localStorage).filter(x => /^(mx_|dd_)/.test(x) && !/^mx_tma_(db2|demo_id)$/.test(x)).forEach(x => localStorage.removeItem(x)); } catch (er) {}
    location.reload();
  }
  window.addEventListener('mx:wipe', wipeData);

  // ── доступ изменился (оплата прошла, выдан PRO, роль сотрудника) — отчёт перерисовывается без замков
  { let was = null;
    setInterval(() => { let now = false; try { now = !!unlocked(); } catch (e) { return; }
      if (was !== null && now !== was) { try { if (auditResult) renderResults(); } catch (e) {} }
      was = now; }, 500); }

  // ── шаг 3 «Отчёт»: короткая сводка сверху — что нашли, сколько вернуть, сколько стоит решение ──
  const RS = { key: '' };
  function reportSum() {
    let ar = null; try { ar = auditResult; } catch (e) {}
    let el = Q('#tmaSum');
    if (!ar) { if (el) el.hidden = true; RS.key = ''; return; }
    const ws = Q('#workspace'); if (!ws) return;
    if (!el) { el = document.createElement('section'); el.id = 'tmaSum'; ws.parentNode.insertBefore(el, ws); }
    const list = [...document.querySelectorAll('#violationsList > div')].filter(x => /(^|\s)v-(hi|md|lo|low)(\s|$)/.test(x.className)), crit = list.filter(x => x.classList.contains('v-hi')).length;
    const risk = ar.riskIndex != null ? ar.riskIndex : parseInt((Q('#scoreVal') || {}).textContent) || 0;
    const sum = Math.round(ar.totalRefund || 0), cc = window.MX_CC === 'am' ? 'am' : 'ru';
    let pro = 1490; try { pro = TIERS.pro.price || pro; } catch (e) {}
    const key = [risk, sum, list.length, crit, cc, (window.mxI18n && mxI18n.lang) || 'ru', ar.riskIndex == null ? 0 : 1].join('|') + '|' + (() => { try { return (mySub() || {}).staff ? 's' : ''; } catch (e) { return ''; } })(); if (key === RS.key && !el.hidden) return; RS.key = key;
    const money = v => { try { return fmt(v); } catch (e) { return Math.round(v).toLocaleString('ru-RU') + (cc === 'am' ? ' ֏' : ' ₽'); } };
    const lvl = risk >= 60 ? 'hi' : risk >= 30 ? 'md' : 'ok'; let lvlT = { hi: 'Высокий риск', md: 'Умеренный риск', ok: 'Низкий риск' }[lvl]; try { lvlT = riskLevel(risk).t || lvlT; } catch (e) {}
    const k = sum > 0 ? Math.floor(sum / pro) : 0; let staffOn = false; try { staffOn = !!(mySub() || {}).staff; } catch (e) {}
    el.hidden = false; el.className = 'ts-' + lvl;
    el.innerHTML = `<div class="ts-top"><span class="ts-risk"><i></i>${E(tr(lvlT))}</span><span class="ts-score" data-noi18n>${risk}<small>/100</small></span></div>
      ${sum > 0 ? `<small class="ts-l">${E(tr('Можно вернуть по закону'))}</small><b class="ts-sum" data-noi18n>${E(money(sum))}</b>` : `<b class="ts-sum ts-none">${E(tr(list.length ? 'Условия, которые стоит оспорить' : 'Явных нарушений не найдено'))}</b>`}
      <div class="ts-stats"><div><b data-noi18n>${list.length}</b><span>${E(tr('нарушений'))}</span></div><div><b data-noi18n>${crit}</b><span>${E(tr('критичных'))}</span></div><div><b data-noi18n>8</b><span>${E(tr('документов в пакете'))}</span></div></div>
      ${staffOn ? `<div class="ts-roi ts-staff">${E(tr('Доступ сотрудника: отчёт и документы открыты без оплаты'))}</div>` : ''}${!staffOn && list.length ? `<div class="ts-roi">${k >= 2 ? `${E(tr('Пакет PRO окупается в'))} <b data-noi18n>${k}×</b> — <span data-noi18n>${E(money(pro))}</span> ${E(tr('против'))} <span data-noi18n>${E(money(sum))}</span>` : E(tr('Претензия и жалобы по вашему делу готовы за минуту'))}</div>` : ''}`;
  }
  setInterval(() => { if (S.view === 'check' && !document.hidden) reportSum(); }, 600);

  // второстепенные блоки отчёта — свёрнуты в аккуратные строки, раскрываются по нажатию
  function collapsible(sel, title, sub) {
    const s = Q(sel); if (!s || s.dataset.coll) return; s.dataset.coll = '1'; s.classList.add('tcoll');
    const h = document.createElement('button'); h.type = 'button'; h.className = 'tcoll-h';
    h.innerHTML = `<span><b>${E(title)}</b><small>${E(sub)}</small></span>${svg('chev', 18)}`;
    h.onclick = () => { H.tap(); s.classList.toggle('open'); };
    s.insertBefore(h, s.firstChild);
  }
  collapsible('#mxGov', 'Официальные сервисы', '');
  // подпись под заголовком — из того же списка, что и внутри блока (РФ или РА, займ, бизнес или потребитель)
  setInterval(() => {
    const sm = Q('#mxGov .tcoll-h small'); if (!sm || S.view !== 'check') return;
    const names = [...document.querySelectorAll('#govSteps a > b')].map(b => String(b.innerText || '').split(/[:«(]/)[0].trim()).filter(Boolean).join(' · '); sm.setAttribute('data-noi18n', ''); // названия уже переведены на экране
    if (sm.dataset.v !== names) { sm.dataset.v = names; sm.textContent = names; }
  }, 700);

  // знакомство при первом запуске
  function onboarding() {
    let seen = 1; try { seen = localStorage.getItem('mx_tma_onb'); } catch (e) {}
    if (seen || /admin/.test(location.hash)) return;
    const SL = [
      ['check', 'Проверка договора за минуту', 'Вставьте текст или фото договора — сервис найдёт рискованные условия по праву России или Армении.'],
      ['chart', 'Понятный отчёт бесплатно', 'Индекс риска, нарушения со ссылками на закон и сумма, которую можно вернуть.'],
      ['journal', 'Документы и живая поддержка', 'Претензия, жалобы и иск в один клик. Если нужен человек — оператор ответит прямо в чате.']
    ];
    document.body.insertAdjacentHTML('beforeend', `<div id="tmaOnb" role="dialog" aria-label="Знакомство"><button type="button" class="onb-skip">Пропустить</button><div class="onb-track">${SL.map((x, i) => `<section class="onb-sl"><div class="onb-art"><span class="onb-ring"></span><span class="onb-ic">${svg(x[0], 54)}</span><em>${i + 1}</em></div><h2>${x[1]}</h2><p>${x[2]}</p></section>`).join('')}</div><div class="onb-dots">${SL.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><button type="button" class="btn onb-go">Далее</button></div>`);
    const o = Q('#tmaOnb'), tr0 = o.querySelector('.onb-track'), go1 = o.querySelector('.onb-go');
    const idx = () => Math.round(tr0.scrollLeft / tr0.clientWidth);
    const upd = () => { const i = idx(); o.querySelectorAll('.onb-dots i').forEach((d, j) => d.classList.toggle('on', j === i)); go1.textContent = tr(i === SL.length - 1 ? 'Начать проверку' : 'Далее'); };
    tr0.addEventListener('scroll', () => { clearTimeout(upd.t); upd.t = setTimeout(upd, 60); }, { passive: true });
    const done = start => { try { localStorage.setItem('mx_tma_onb', '1'); } catch (e) {} o.classList.add('out'); setTimeout(() => o.remove(), 260); if (start) go('#secTypes'); };
    go1.onclick = () => { H.tap(); const i = idx(); if (i < SL.length - 1) tr0.scrollTo({ left: (i + 1) * tr0.clientWidth, behavior: 'smooth' }); else done(true); };
    o.querySelector('.onb-skip').onclick = () => { H.tap(); done(false); };
  }

  // приглашение друга
  function invite() {
    const bot = S.health && S.health.botName; if (!bot || !S.user) return say('Приглашения работают внутри Telegram');
    const link = `https://t.me/${bot}?start=ref_${S.user.id}`, share = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(tr('Проверь договор бесплатно: MAISONAX найдёт рискованные условия и посчитает переплату'));
    if (W) W.openTelegramLink(share); else { try { navigator.clipboard.writeText(link); say('Ссылка скопирована'); } catch (e) {} }
  }

  // оплаченный в боте тариф применяется к текущему делу сам
  async function useCredit() {
    try {
      const u = S.user, c = u && u.credits; if (!c || !(c.pro || c.base) || !auditResult || unlocked()) return;
      const tier = c.pro ? 'pro' : 'base', r = await api('POST', 'credits/use', { tier }); S.user = r.user;
      paidTier = tier; renderAccount(); try { renderResults(); } catch (e) {}
      H.ok(); say('Применён оплаченный тариф «' + TIERS[tier].n + '»'); home();
    } catch (e) {}
  }

  // «Что формирует индекс»: доля каждого нарушения в итоговом индексе (сумма долей = индексу).
  // Раньше считался вклад «без этого пункта», и при индексе 100 все пункты показывали +1.
  try {
    const _pg = window.paintGauge;
    if (typeof _pg === 'function' && typeof calcRisk === 'function') window.paintGauge = function (r) {
      _pg.apply(this, arguments);
      try {
        const rf = Q('#riskFactors'); if (!rf || !r || !r.findings || !r.findings.length) return;
        const base = r.riskIndex;
        const RW = typeof RISK_W === 'object' ? RISK_W : {}, w = r.findings.map(f => ({ f, w: -Math.log(1 - Math.min(0.95, RW[f.s] || 0.1)) })), S = w.reduce((a, x) => a + x.w, 0) || 1;
        const items = w.map(x => ({ f: x.f, d: Math.max(1, Math.round(base * x.w / S)) })).sort((a, b) => b.d - a.d).slice(0, 4);
        rf.innerHTML = '<div class="rf-h">Что формирует индекс</div>' + items.map(x => `<div class="rf"><i class="rf-d ${E(x.f.s)}"></i><span>${E(x.f.t)}</span><b>+${x.d}</b></div>`).join('') + (r.findings.length > 4 ? `<div class="rf-more">${E(tr('и ещё'))} ${r.findings.length - 4}</div>` : '');
      } catch (e) {}
    };
  } catch (e) {}

  // ───────────────── оплата: Telegram Stars или демо ─────────────────
  (function () {
    const go = Q('#pyGo'); if (!go) return; const orig = go.onclick;
    const stars = () => S.mode === 'server' && W && S.health && S.health.stars && S.settings && S.settings.starsEnabled && ver('6.1');
    const origShow = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      origShow.call(this);
      if (this.id === 'planDlg' && stars()) {
        this.querySelectorAll('[data-tier]').forEach(b => { const pr = b.parentElement && b.parentElement.querySelector('.pr'); const n = S.settings.stars[b.dataset.tier]; if (pr && n) { pr.setAttribute('data-noi18n', ''); pr.innerHTML = `${n} ⭐${b.dataset.tier === 'biz' ? ' <small>/ 30 дней</small>' : ''}`; } });
      }
      if (this.id === 'payDlg') {
        const on = stars(), card = ['#pyNum', '#pyExp', '#pyCvc'].map(s => Q(s) && Q(s).closest('label'));
        card.forEach(l => l && (l.style.display = on ? 'none' : ''));
        const g = Q('#pyExp') && Q('#pyExp').closest('.grid'); if (g) g.style.display = on ? 'none' : '';
        const note = Q('#payForm p.text-\\[10px\\]');
        if (on && payJob) { const sv = Q('#paySumV'); if (sv) sv.textContent = S.settings.stars[payJob.tier] + ' ⭐'; go.textContent = tr('Оплатить {0} ⭐ Telegram Stars').replace('{0}', S.settings.stars[payJob.tier]); if (note) note.textContent = tr('Оплата проходит в Telegram. Доступ откроется сразу после платежа.'); }
        else if (note) note.textContent = tr('Демо-оплата: данные карты не нужны и никуда не передаются, деньги не списываются.');
      }
    };
    go.onclick = async function (ev) {
      const j = payJob; if (!j) return;
      if (!stars() && S.mode === 'server' && S.health && S.health.mode === 'prod') { H.bad(); say('Оплата временно недоступна. Напишите в поддержку — поможем'); return; }
      if (!stars()) { orig.call(this, ev); api('POST', 'pay/demo', { tier: j.tier, cc: window.MX_CC, amount: (() => { try { return TIERS[j.tier].price; } catch (e) { return 0; } })() }).then(r => { S.user = r.user; }).catch(() => {}); return; }
      go.disabled = true;
      try {
        const r = await api('POST', 'pay/invoice', { tier: j.tier });
        W.openInvoice(r.link, async st => {
          go.disabled = false;
          if (st === 'paid') {
            H.ok(); const T = TIERS[j.tier];
            if (!T.sub) paidTier = j.tier;
            await loadMe();
            Q('#payForm').classList.add('hidden'); Q('#payOk').classList.remove('hidden');
            Q('#payOkH').textContent = 'Оплата прошла'; Q('#payOkTxt').textContent = `Тариф «${T.n}» активирован: ${r.amount} ⭐.`;
            renderAccount(); try { addLog('Оплата Telegram Stars: ' + T.n); } catch (e) {}
          } else if (st === 'failed') { H.bad(); say('Платёж не прошёл'); }
        });
      } catch (er) { go.disabled = false; say(er.message); }
    };
  })();

  // ───────────────── события для статистики ─────────────────
  (function () {
    const v = Q('#secViolations'), d = Q('#secDocs');
    let lastA = null, lastD = 0;
    const mo = new MutationObserver(() => {
      try {
        if (typeof auditResult !== 'undefined' && auditResult && auditResult !== lastA && v && !v.classList.contains('hidden')) {
          lastA = auditResult; S.lastAudited = (Q('#docText') || {}).value || '';
          track('audit', { ctype: ctype || '', ctypeName: (CT[ctype] || {}).n || (ctype === 'loan' ? 'Кредиты, займы и МФО' : ctype || ''), risk: auditResult.legalScore != null ? auditResult.legalScore : '', refund: Math.round(auditResult.totalRefund || 0), n: [...document.querySelectorAll('#violationsList > div')].filter(x => /(^|\s)v-(hi|md|lo|low)(\s|$)/.test(x.className)).length, crit: document.querySelectorAll('#violationsList > div.v-hi').length, cc: window.MX_CC || 'ru' });
          syncTG(); useCredit(); home();
        }
        if (d && !d.classList.contains('hidden') && generatedDocs.length && generatedDocs !== lastD) { lastD = generatedDocs; track('docs', { n: generatedDocs.length, ctype: ctype || '' }); }
      } catch (e) {}
    });
    [v, d].forEach(x => x && mo.observe(x, { attributes: true, attributeFilter: ['class'] }));
    document.addEventListener('click', e => {
      if (e.target.closest('#caseSave')) track('case', { ctype: typeof ctype !== 'undefined' ? ctype || '' : '' });
      const c = e.target.closest('button[data-cc],a[data-cc],[data-ccset]'); if (c) setTimeout(() => track('country', { cc: window.MX_CC || '' }), 50);
      if (e.target.closest('[data-u]') && !e.target.closest('#shAdmin')) track('tool', { t: e.target.closest('[data-u]').dataset.u });
      if (e.target.closest('.btn,.btn2,.navlink,#tmaTabs button,.titem,.mrow,.mt')) H.tap();
    }, true);
    document.addEventListener('mx:lang', e => track('lang', { l: e.detail }));
  })();

  // ───────────────── интеграция с Telegram ─────────────────
  const docText = Q('#docText');
  function mainBtnState() { const st = ctaState(); return st && st.on ? st : null; }
  function syncTG() {
    if (!W) return;
    try {
      const back = !!(openSheet || !M.hidden || S.view !== 'home' || (Q('#chatWin') && Q('#chatWin').classList.contains('open')) || document.querySelector('dialog[open]'));
      back ? W.BackButton.show() : W.BackButton.hide();
      // главная кнопка Telegram: видна на каждом шаге проверки; пока шаг не готов — приглушена и подсказывает, что сделать
      const m = ctaState();
      if (m) { W.MainButton.setParams({ text: tr(m.on ? m.text : (m.hint || m.text)), color: m.on ? '#D4AF37' : '#2A2F3A', text_color: m.on ? '#080C17' : '#9AA3B2', is_visible: true, is_active: !!m.on }); S.mainK = m.k; } else W.MainButton.hide();
      if (ver('6.2')) (docText && docText.value.trim().length > 50) ? W.enableClosingConfirmation() : W.disableClosingConfirmation();
    } catch (e) {}
  }
  if (W) {
    try {
      W.ready(); W.expand();
      if (ver('6.1')) { W.setHeaderColor('#070913'); W.setBackgroundColor('#070913'); }
      if (ver('7.10')) W.setBottomBarColor('#0E1322');
      if (ver('7.7')) W.disableVerticalSwipes();
      W.BackButton.onClick(() => {
        H.tap(); const d = [...document.querySelectorAll('dialog[open]')].pop();
        if (d) d.close(); else if (!M.hidden) closeMenu(); else if (Q('#chatWin').classList.contains('open')) Q('#chatWin').classList.remove('open'); else if (openSheet) pop(openSheet); else if (S.view !== 'home') viewBack();
        syncTG();
      });
      W.MainButton.onClick(() => { const st = ctaState(); if (st && st.on) ctaRun(st.k); });
    } catch (e) { console.warn('tg init', e); }
    docText && docText.addEventListener('input', () => { clearTimeout(syncTG.t); syncTG.t = setTimeout(syncTG, 250); });
    new MutationObserver(() => { clearTimeout(syncTG.t2); syncTG.t2 = setTimeout(syncTG, 60); }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['open', 'class', 'style', 'hidden'] });
    document.addEventListener('click', e => { const a = e.target.closest('a[href^="http"]'); if (a && !a.hasAttribute('download')) { e.preventDefault(); /t\.me\//.test(a.href) ? W.openTelegramLink(a.href) : W.openLink(a.href); } }, true);
  }
  // клавиатура открыта — прячем нижнюю панель (как в референсе)
  document.addEventListener('focusin', e => { if (e.target.matches('input:not([type=checkbox]):not([type=radio]),textarea')) document.documentElement.classList.add('kbd'); });
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input,textarea')) document.documentElement.classList.remove('kbd'); }, 80));

  // ───────────────── загрузка, заглушки, непрочитанное ─────────────────
  function badges() {
    const n = S.unread + (S.staff ? S.waiting : 0);
    const b = Q('#tmaTabs .bd'); if (b) { b.textContent = S.unread || ''; b.classList.toggle('on', !!S.unread); }
    Q('#tmaMe') && Q('#tmaMe').classList.toggle('has', !!(S.staff && S.waiting));
    const bn = Q('#tmaBell .bn'); if (bn) { bn.hidden = !S.notes; bn.textContent = S.notes > 9 ? '9+' : S.notes || ''; }
  }
  function wall() {
    const w = Q('#tmaWall'), u = S.user, s = S.settings || {};
    if (u && u.blocked && !S.staff) { Q('#wallH').textContent = 'Доступ ограничен'; Q('#wallP').textContent = 'Ваш аккаунт заблокирован администратором. Если это ошибка — напишите боту.'; w.classList.add('on'); return; }
    if (s.maintenance && !S.staff) { Q('#wallH').textContent = 'Технические работы'; Q('#wallP').textContent = s.maintenanceText; w.classList.add('on'); return; }
    w.classList.remove('on');
  }
  async function loadMe(first) {
    const sp = (W && W.initDataUnsafe.start_param) || '', ref = /^ref_\d+$/.test(sp) ? sp.slice(4) : '';
    const j = await api('GET', 'me', first ? Object.assign({ visit: 1 }, ref ? { ref } : {}) : null); S.user = j.user; S.settings = j.settings; S.staff = j.staff;
    bindAccount(j.user);
    const av = Q('#tmaMe .tav'), photo = (W && W.initDataUnsafe.user && W.initDataUnsafe.user.photo_url) || j.user.photo;
    if (av) av.innerHTML = photo ? `<img src="${E(photo)}" alt="">` : E(([...String(j.user.first_name || '?')][0] || '?').toUpperCase());
    try { renderAccount(); } catch (e) {}
    wall(); home();
  }
  async function pollUnread() {
    try {
      const j = await api('GET', 'tickets'); const n = j.tickets.filter(t => t.unread).length; S.ticket = j.tickets.find(t => t.status !== 'closed') || j.tickets.find(t => t.unread) || null; home();
      if (n > S.unread && !(cur && cur.tid)) { H.ok(); say('Поддержка ответила на ваше обращение'); }
      S.unread = n;
      if (S.staff) { const a = await api('GET', 'admin/tickets', { status: 'none' }); S.waiting = a.counts.waiting; }
      const nt = await api('GET', 'notes'); if (nt.unread > (S.notes || 0) && S.notesInit) { const top = nt.notes[0]; if (top && !(cur && cur.tid)) notify(top); } S.notes = nt.unread; S.notesInit = 1;
      badges();
    } catch (e) {}
  }

  (async function boot() {
    await detect();
    try { await loadMe(true); } catch (e) { if (e.status === 401) { Q('#wallH').textContent = 'Откройте приложение из Telegram'; Q('#wallP').textContent = 'Сессия не подтверждена. Закройте и снова откройте мини-приложение через бота.'; Q('#tmaWall').classList.add('on'); return; } console.warn(e); }
    pollUnread(); setInterval(() => { if (!document.hidden) { pollUnread(); if (S.mode === 'server') loadMe().catch(() => {}); } }, 20000);
    spy(); syncTG(); setTimeout(consentTxt, 300); home(); onboarding();
    // маршруты: #support, #support=ID, #admin, #admin-t=ID, #admin-pay, #admin-users, #check, #pricing; или startapp=...
    const r = decodeURIComponent((location.hash || '').slice(1) || (W && W.initDataUnsafe.start_param) || '');
    route(r);
    if (S.mode === 'local') document.documentElement.classList.add('tma-demo');
    window.MXTMA = { S, api, showSheet, hideSheets, setView, svg, H, say, E, confirmBox, openAI: md => { if (window.MXAI && md) MXAI.mode(md); ST.ai = []; showSheet('ai'); }, get openSheet() { return openSheet; }, openMenu, onLive: () => { if (cur && cur.redraw) cur.redraw(false).catch(() => {}); } };
  })();
})();
