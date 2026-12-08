/* MAISONAX TMA — общая бизнес-логика (сервер и локальный демо-режим используют один и тот же код).
   handle(db, user, method, path, body) -> { s: статус, j: ответ, fx: [события для бота] }
   Обращения — живые диалоги с оператором: waiting (ждёт оператора) → active (оператор подключён) → closed (+ оценка). */
(function (root) {
  'use strict';
  const DAY = 864e5, MIN = 6e4, HM = /^([01]?\d|2[0-3]):[0-5]\d$/;
  const now = () => Date.now();
  const TIERS = { base: { n: 'Базовый', rub: 490 }, pro: { n: 'PRO / Суд', rub: 1490 }, biz: { n: 'Бизнес / ИП', rub: 3990, sub: true } };
  const CATS = { audit: 'Анализ договора', docs: 'Документы', pay: 'Оплата и тарифы', tech: 'Техническая проблема', other: 'Другое', bot: 'Из чата с ботом' };
  const STAFF = ['admin', 'support'];
  const DEF = {
    maintenance: false,
    maintenanceText: 'Идут технические работы. Загляните через несколько минут.',
    stars: { base: 250, pro: 750, biz: 2000 },
    starsEnabled: true,
    ai: { free: 3, base: 15, pro: 40, biz: 120 }, // вопросов ИИ-юристу в сутки по тарифам; сотрудникам — без лимита
    supportGreeting: 'Опишите вопрос — оператор подключится и ответит прямо в этом чате. Ответ также придёт сообщением от бота.',
    autoReply: 'Здравствуйте! Мы получили ваше обращение. Оператор подключится в течение нескольких минут.',
    offHoursReply: 'Сейчас нерабочее время поддержки. Оператор ответит в ближайшие рабочие часы — сообщение никуда не потеряется.',
    hours: { on: false, from: '10:00', to: '20:00', days: [1, 2, 3, 4, 5], tz: 'Asia/Yerevan' },
    slaMinutes: 10,
    notify: { tickets: true, payments: true, newUsers: false, ratings: true },
    welcome: '',
    quickReplies: [
      'Здравствуйте! Меня зовут {op}, я помогу. Минуту, разбираюсь.',
      'Попробуйте, пожалуйста, закрыть приложение и открыть снова, затем повторите действие.',
      'Оплата прошла, доступ открыт. Нажмите «Сформировать пакет документов».',
      'Сервис даёт справочный анализ и не заменяет юриста. Для сложного дела есть кнопка «Передать дело партнёру».',
      'Рада была помочь! Если вопросов больше нет — завершаю диалог.'
    ]
  };

  function initDb(db) {
    db = db || {};
    db.users = db.users || {};
    db.tickets = db.tickets || [];
    db.payments = db.payments || [];
    db.events = db.events || [];
    db.broadcasts = db.broadcasts || [];
    db.notes = db.notes || {};
    db.bot = Object.assign({ cur: {}, tm: {}, pend: {} }, db.bot || {});
    db.seq = Object.assign({ t: 1000, p: 1, e: 1, b: 1, m: 1, n: 1 }, db.seq || {});
    const s = db.settings || {};
    db.settings = Object.assign({}, DEF, s, { hours: Object.assign({}, DEF.hours, s.hours || {}), notify: Object.assign({}, DEF.notify, s.notify || {}), ai: Object.assign({}, DEF.ai, s.ai || {}), stars: Object.assign({}, DEF.stars, s.stars || {}) });
    // миграция обращений старого формата
    db.tickets.forEach(t => {
      if (t.status === 'open') t.status = t.assignee ? 'active' : 'waiting';
      if (t.status === 'answered') t.status = 'active';
      t.channel = t.channel || 'app'; t.tg = t.tg || {}; t.sla = t.sla || {};
      t.msgs.forEach(m => { if (!m.id) m.id = db.seq.m++; });
    });
    return db;
  }

  // уведомления пользователя (колокольчик в приложении)
  function note(db, uid, n) {
    if (!uid || !db.users[String(uid)]) return;
    const L = db.notes[uid] = db.notes[uid] || [];
    L.unshift(Object.assign({ id: db.seq.n++, at: now(), read: false }, n));
    if (L.length > 60) L.length = 60;
  }
  function ev(db, type, uid, data) {
    db.events.push({ id: db.seq.e++, type, uid: uid ? String(uid) : '', data: data || {}, at: now() });
    if (db.events.length > 3000) db.events.splice(0, db.events.length - 3000);
  }

  function upsertUser(db, tg, adminIds, supportIds) {
    const id = String(tg.id);
    let u = db.users[id], fresh = false;
    if (!u) {
      u = db.users[id] = { id, role: 'user', createdAt: now(), blocked: false, tier: null, subUntil: 0, proUntil: 0, audits: 0, docs: 0, spentStars: 0, spentRub: 0, visits: 0, note: '', onShift: true, botNews: true };
      ev(db, 'user_new', id); fresh = true;
    }
    if (tg.first_name != null) Object.assign(u, {
      first_name: String(tg.first_name || '').slice(0, 64), last_name: String(tg.last_name || '').slice(0, 64),
      username: String(tg.username || '').slice(0, 64), photo: String(tg.photo_url || u.photo || '').slice(0, 300), premium: !!tg.is_premium
    });
    if (tg.language_code && !u.lang) u.lang = String(tg.language_code).slice(0, 8);
    u.lastSeen = now();
    if ((adminIds || []).map(String).includes(id)) u.role = 'admin';
    else if ((supportIds || []).map(String).includes(id) && u.role === 'user') u.role = 'support';
    u._fresh = fresh;
    return u;
  }

  // реферальная ссылка: t.me/<бот>?start=ref_<id>
  function applyRef(db, u, refId) {
    refId = String(refId || ''); const r = db.users[refId];
    if (!u._fresh || !r || refId === u.id || u.ref) return null;
    u.ref = refId; r.invited = (r.invited || 0) + 1; ev(db, 'ref', refId, { invited: u.id });
    note(db, refId, { k: 'ref', title: 'По вашей ссылке пришёл друг', text: short(u) + ' · всего приглашено: ' + r.invited });
    return r;
  }
  const name = u => u ? ([u.first_name, u.last_name].filter(Boolean).join(' ') || (u.username ? '@' + u.username : 'ID ' + u.id)) : '—';
  const short = u => u ? (u.first_name || name(u)) : '—';
  const pubUser = u => ({ id: u.id, name: name(u), first_name: u.first_name, username: u.username, photo: u.photo, role: u.role, blocked: u.blocked, tier: u.tier, subUntil: u.subUntil || 0, proUntil: u.proUntil || 0, audits: u.audits || 0, docs: u.docs || 0, createdAt: u.createdAt, lastSeen: u.lastSeen, lang: u.lang, premium: u.premium, note: u.note || '', spentStars: u.spentStars || 0, spentRub: u.spentRub || 0, visits: u.visits || 0, country: u.country || '', onShift: u.onShift !== false, botNews: u.botNews !== false, invited: u.invited || 0, ref: u.ref || '', credits: { base: (u.credits || {}).base || 0, pro: (u.credits || {}).pro || 0 } });
  const pubSettings = s => ({ maintenance: s.maintenance, maintenanceText: s.maintenanceText, stars: s.stars, starsEnabled: s.starsEnabled, supportGreeting: s.supportGreeting, slaMinutes: s.slaMinutes, hours: s.hours, open: isOpenNow(s) });
  const isStaff = u => !!u && STAFF.includes(u.role);
  const isAdmin = u => !!u && u.role === 'admin';
  const txt = (v, n) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n || 2000);
  const ok = (j, fx) => ({ s: 200, j, fx: fx || [] });
  const err = (s, m) => ({ s, j: { error: m }, fx: [] });
  const staffList = db => Object.values(db.users).filter(u => isStaff(u) && !u.blocked);
  const onShift = db => { const a = staffList(db).filter(u => u.onShift !== false); return a.length ? a : staffList(db); };

  // рабочие часы поддержки (в часовом поясе настроек)
  function isOpenNow(s, at) {
    const h = s.hours || {}; if (!h.on) return true;
    try {
      const p = new Intl.DateTimeFormat('en-GB', { timeZone: h.tz || 'Asia/Yerevan', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(at || now()));
      const g = k => (p.find(x => x.type === k) || {}).value;
      const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
      const m = (+g('hour') % 24) * 60 + +g('minute'), mm = t => { const [a, b] = String(t).split(':'); return +a * 60 + +(b || 0); };
      return (h.days || []).includes(wd) && m >= mm(h.from) && m < mm(h.to);
    } catch (e) { return true; }
  }

  function statusText(t, db) {
    if (t.status === 'waiting') return 'Ждёт оператора';
    if (t.status === 'active') return 'Ведёт: ' + (t.assignee && db.users[t.assignee] ? short(db.users[t.assignee]) : 'оператор');
    return t.rating ? 'Закрыто · ' + '★'.repeat(t.rating) : 'Закрыто';
  }
  function ticketView(db, t, forStaff) {
    const u = db.users[t.uid], op = t.assignee && db.users[t.assignee];
    const v = { id: t.id, uid: t.uid, user: u ? name(u) : 'ID ' + t.uid, username: u && u.username, channel: t.channel, category: t.category, catName: CATS[t.category] || t.category, subject: t.subject, status: t.status, statusText: statusText(t, db), createdAt: t.createdAt, updatedAt: t.updatedAt, rating: t.rating || 0, ratingSkipped: !!t.ratingSkipped, msgs: t.msgs.filter(m => forStaff || !m.internal), assignee: t.assignee || '', assigneeName: op ? short(op) : '', assigneeFull: op ? name(op) : '', assigneePhoto: op ? op.photo || '' : '', unread: forStaff ? t.unreadStaff : t.unreadUser, priority: t.priority || 'normal', firstResponseAt: t.firstResponseAt || 0, waitMin: t.status === 'waiting' ? Math.floor((now() - t.createdAt) / MIN) : 0 };
    if (forStaff && u) v.userInfo = pubUser(u);
    return v;
  }
  const addMsg = (db, t, m) => { m.id = db.seq.m++; m.at = m.at || now(); t.msgs.push(m); if (t.msgs.length > 500) t.msgs.splice(0, t.msgs.length - 500); t.updatedAt = m.at; return m; };

  function grantPayment(db, u, tier, p, credit) {
    if (tier === 'biz') u.subUntil = Math.max(now(), u.subUntil || 0) + 30 * DAY;
    else { u.tier = tier; if (credit) { u.credits = u.credits || {}; u.credits[tier] = (u.credits[tier] || 0) + 1; } }
    if (p.currency === 'XTR') u.spentStars = (u.spentStars || 0) + p.amount; else u.spentRub = (u.spentRub || 0) + p.amount;
  }
  // credit = true: оплачено вне текущего дела (в боте) — тариф применится к следующей проверке в приложении
  function addPayment(db, u, tier, method, amount, currency, chargeId, credit) {
    const p = { id: db.seq.p++, uid: u.id, tier, tierName: TIERS[tier].n, method, amount, currency, status: 'paid', chargeId: chargeId || '', at: now(), via: credit ? 'bot' : 'app' };
    db.payments.push(p); grantPayment(db, u, tier, p, credit);
    note(db, u.id, { k: 'pay', title: 'Оплата прошла · ' + TIERS[tier].n, text: (currency === 'XTR' ? amount + ' ⭐' : amount + ' ' + currency) + (credit ? ' · применится к следующей проверке' : ''), link: credit ? 'check' : '' }); ev(db, 'payment', u.id, { tier, amount, currency, method });
    return p;
  }

  // ── обращения ──
  const openTicketOf = (db, uid) => db.tickets.filter(t => t.uid === String(uid) && t.status !== 'closed').sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
  function newTicket(db, u, o) {
    const fx = [], ex = openTicketOf(db, u.id);
    if (ex) { if (o.text) fx.push(...userMsg(db, u, ex, o.text, o.channel)); return { t: ex, fx, existed: true }; }
    const t = { id: db.seq.t++, uid: u.id, channel: o.channel || 'app', category: CATS[o.category] ? o.category : (o.channel === 'bot' ? 'bot' : 'other'), subject: txt(o.subject, 120) || txt(o.text, 70) || 'Вызов оператора', status: 'waiting', createdAt: now(), updatedAt: now(), msgs: [], unreadStaff: 1, unreadUser: 0, priority: 'normal', tg: {}, sla: {}, lastUserAt: now() };
    if (o.text) addMsg(db, t, { from: 'user', uid: u.id, name: name(u), text: txt(o.text, 4000), via: t.channel });
    if (o.context) addMsg(db, t, { from: 'system', text: txt(o.context, 400), internal: true });
    const s = db.settings, open = isOpenNow(s);
    const auto = open ? s.autoReply : s.offHoursReply;
    if (auto) addMsg(db, t, { from: 'system', kind: 'auto', text: auto });
    db.tickets.push(t); ev(db, 'ticket_new', u.id, { id: t.id, category: t.category, channel: t.channel });
    onShift(db).filter(op => op.id !== u.id).forEach(op => note(db, op.id, { k: 'call', title: 'Новый вызов оператора #T' + t.id, text: name(u) + (o.text ? ': ' + txt(o.text, 100) : ''), link: 'admin-t=' + t.id }));
    fx.push({ t: 'ticket_new', tid: t.id, auto: o.channel === 'bot' ? auto : '' });
    return { t, fx };
  }
  function userMsg(db, u, t, text, via) {
    addMsg(db, t, { from: 'user', uid: u.id, name: name(u), text: txt(text, 4000), via: via || 'app' });
    t.unreadStaff = (t.unreadStaff || 0) + 1; t.lastUserAt = now(); t.sla.r = false;
    return [{ t: 'user_msg', tid: t.id, text: txt(text, 600), via: via || 'app' }];
  }
  function assign(db, t, op, by) {
    const prev = t.assignee; if (prev === op.id && t.status === 'active') return [];
    t.assignee = op.id; t.status = 'active'; t.updatedAt = now();
    if (!t.firstResponseAt) t.firstResponseAt = now();
    const prevU = prev && db.users[prev];
    addMsg(db, t, { from: 'system', kind: prev ? 'switched' : 'connected', text: prev ? `Оператор переключён: ${short(op)}` : `Подключён оператор: ${short(op)}` });
    if (prev && prev !== op.id) t.handoff = { from: short(prevU), to: short(op), by: by ? short(by) : '', at: now() };
    note(db, t.uid, { k: 'op', title: (prev ? 'Диалог передан оператору ' : 'Подключился оператор ') + short(op), text: t.subject, link: 'support=' + t.id });
    if (by && by.id !== op.id) note(db, op.id, { k: 'call', title: 'Вам передан диалог #T' + t.id, text: name(db.users[t.uid]) + ' · ' + t.subject, link: 'admin-t=' + t.id });
    ev(db, prev ? 'ticket_handoff' : 'ticket_take', by ? by.id : op.id, { id: t.id, op: op.id });
    return [{ t: 'assigned', tid: t.id, op: op.id, prev: prev || '', by: by ? by.id : op.id }];
  }
  function staffMsg(db, op, t, text, o) {
    o = o || {}; const fx = [];
    if (!o.internal) {
      if (t.status === 'closed') return { err: 'Диалог уже закрыт' };
      if (t.status === 'waiting' || !t.assignee) fx.push(...assign(db, t, op, op));
      else if (t.assignee !== op.id) {
        if (!o.force && !isAdmin(op)) return { err: 'Диалог ведёт ' + short(db.users[t.assignee]) + '. Попросите передать его вам.' };
        fx.push(...assign(db, t, op, op));
      }
    }
    const m = addMsg(db, t, { from: 'staff', uid: op.id, name: short(op), text: txt(text, 4000), internal: !!o.internal, via: o.via || 'app' });
    if (!o.internal) { note(db, t.uid, { k: 'msg', title: 'Ответ поддержки · ' + short(op), text: txt(text, 140), link: 'support=' + t.id }); t.unreadUser = (t.unreadUser || 0) + 1; t.lastStaffAt = now(); t.sla.r = true; ev(db, 'ticket_reply', op.id, { id: t.id }); fx.push({ t: 'staff_msg', tid: t.id, mid: m.id, op: op.id, via: o.via || 'app' }); }
    t.unreadStaff = 0;
    return { m, fx };
  }
  // оператор потерял доступ (снят с роли или заблокирован) — его открытые диалоги возвращаются в очередь
  function releaseTickets(db, op) {
    const fx = [];
    db.tickets.filter(t => t.status === 'active' && t.assignee === op.id).forEach(t => {
      t.status = 'waiting'; t.assignee = ''; t.updatedAt = now(); t.sla = {}; t.unreadStaff = Math.max(1, t.unreadStaff || 0);
      addMsg(db, t, { from: 'system', kind: 'switched', text: 'Оператор отключён — диалог вернулся в очередь' });
      fx.push({ t: 'ticket_new', tid: t.id, auto: '', requeue: true });
    });
    return fx;
  }
  function closeTicket(db, t, by, byUser) {
    if (t.status === 'closed') return [];
    t.status = 'closed'; t.closedAt = now(); t.updatedAt = now();
    addMsg(db, t, { from: 'system', kind: 'closed', text: byUser ? 'Клиент завершил диалог' : 'Диалог завершён оператором' });
    if (!byUser) note(db, t.uid, { k: 'done', title: 'Диалог #T' + t.id + ' завершён', text: 'Оцените, пожалуйста, работу поддержки', link: 'support=' + t.id });
    ev(db, 'ticket_close', by ? by.id : '', { id: t.id });
    return [{ t: 'closed', tid: t.id, byUser: !!byUser }];
  }
  function rate(db, t, stars) {
    if (t.rating || t.status !== 'closed') return [];
    if (stars) { t.rating = Math.max(1, Math.min(5, +stars)); addMsg(db, t, { from: 'system', kind: 'rated', text: 'Оценка клиента: ' + '★'.repeat(t.rating) }); ev(db, 'ticket_rate', t.uid, { id: t.id, stars: t.rating }); }
    else t.ratingSkipped = true;
    return [{ t: 'rated', tid: t.id }];
  }

  // напоминания SLA — вызывается раз в минуту сервером
  function slaTick(db) {
    const fx = [], lim = (db.settings.slaMinutes || 10) * MIN, nowT = now();
    db.tickets.forEach(t => {
      if (t.status === 'waiting' && !t.sla.w && nowT - t.createdAt > lim) { t.sla.w = true; fx.push({ t: 'sla', tid: t.id, kind: 'w', min: Math.round((nowT - t.createdAt) / MIN) }); }
      if (t.status === 'active' && !t.sla.r && t.lastUserAt && (!t.lastStaffAt || t.lastStaffAt < t.lastUserAt) && nowT - t.lastUserAt > lim) { t.sla.r = true; fx.push({ t: 'sla', tid: t.id, kind: 'r', min: Math.round((nowT - t.lastUserAt) / MIN) }); }
    });
    return fx;
  }

  function stats(db, me) {
    const us = Object.values(db.users), t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const series = [];
    for (let i = 13; i >= 0; i--) {
      const a = t0.getTime() - i * DAY, b = a + DAY;
      series.push({ d: a, users: us.filter(u => u.createdAt >= a && u.createdAt < b).length, audits: db.events.filter(e => e.type === 'audit' && e.at >= a && e.at < b).length, tickets: db.tickets.filter(x => x.createdAt >= a && x.createdAt < b).length });
    }
    const paid = db.payments.filter(p => p.status === 'paid');
    const resp = db.tickets.filter(t => t.firstResponseAt).map(t => t.firstResponseAt - t.createdAt);
    const ctypes = {};
    db.events.filter(e => e.type === 'audit').forEach(e => { const k = e.data.ctypeName || e.data.ctype || '—'; ctypes[k] = (ctypes[k] || 0) + 1; });
    const rated = db.tickets.filter(t => t.rating);
    return {
      users: us.length, active7: us.filter(u => u.lastSeen > now() - 7 * DAY).length, newToday: us.filter(u => u.createdAt >= t0.getTime()).length,
      blocked: us.filter(u => u.blocked).length, subs: us.filter(u => u.subUntil > now()).length,
      audits: db.events.filter(e => e.type === 'audit').length, docs: db.events.filter(e => e.type === 'docs').length,
      waiting: db.tickets.filter(t => t.status === 'waiting').length, active: db.tickets.filter(t => t.status === 'active').length,
      mine: me ? db.tickets.filter(t => t.status === 'active' && t.assignee === me.id).length : 0, ticketsTotal: db.tickets.length,
      avgResponseMin: resp.length ? Math.round(resp.reduce((a, b) => a + b, 0) / resp.length / MIN) : 0,
      rating: rated.length ? +(rated.reduce((a, t) => a + t.rating, 0) / rated.length).toFixed(1) : 0, ratedCount: rated.length,
      revenueStars: paid.filter(p => p.currency === 'XTR').reduce((a, p) => a + p.amount, 0),
      revenueRub: paid.filter(p => p.currency !== 'XTR').reduce((a, p) => a + p.amount, 0),
      payments: paid.length, refs: us.filter(u => u.ref).length, series, ctypes, open: isOpenNow(db.settings), onShift: staffList(db).filter(u => u.onShift !== false).length, staff: staffList(db).length
    };
  }

  // ── ИИ-юрист: суточный лимит по тарифу (сутки — по Еревану/Москве, UTC+3…+4 не важно: считаем по UTC+4) ──
  const aiDay = t => new Date((t || now()) + 4 * 3600e3).toISOString().slice(0, 10);
  function aiPlan(u) {
    if (isStaff(u)) return 'staff';
    if ((u.subUntil || 0) > now()) return 'biz';
    if ((u.proUntil || 0) > now() || u.tier === 'pro') return 'pro';
    if (u.tier === 'base') return 'base';
    return 'free';
  }
  function aiQuota(db, u) {
    const plan = aiPlan(u), lim = plan === 'staff' ? 9999 : Math.max(0, +(db.settings.ai || DEF.ai)[plan] || 0);
    const a = u.ai && u.ai.d === aiDay() ? u.ai : { d: aiDay(), n: 0 };
    return { plan, limit: lim, used: a.n, left: Math.max(0, lim - a.n), unlimited: plan === 'staff' };
  }
  function aiSpend(db, u, w) {
    const q = aiQuota(db, u); w = Math.max(1, +w || 1);
    if (!q.unlimited && q.left < w) return null;
    if (!u.ai || u.ai.d !== aiDay()) u.ai = { d: aiDay(), n: 0 };
    u.ai.n += w; u.aiTotal = (u.aiTotal || 0) + w; ev(db, 'ai', u.id, { w });
    return aiQuota(db, u);
  }
  function aiRefund(db, u, w) { if (u.ai && u.ai.d === aiDay()) u.ai.n = Math.max(0, u.ai.n - Math.max(1, +w || 1)); u.aiTotal = Math.max(0, (u.aiTotal || 0) - Math.max(1, +w || 1)); }

  function handle(db, u, method, path, body) {
    body = body || {};
    const seg = path.replace(/^\/+|\/+$/g, '').split('/');
    const P = seg.join('/');
    const R = (m, p) => method === m && new RegExp('^' + p + '$').test(P);
    const s = db.settings;

    if (R('GET', 'me')) { if (body.visit) u.visits = (u.visits || 0) + 1; const rf = body.ref ? applyRef(db, u, body.ref) : null; return ok({ user: pubUser(u), settings: pubSettings(s), staff: isStaff(u) }, rf ? [{ t: 'ref', uid: rf.id, newId: u.id }] : []); }
    if (u.blocked && !isStaff(u)) return err(403, 'blocked');
    if (R('POST', 'me')) {
      if ('botNews' in body) u.botNews = !!body.botNews;
      if ('lang' in body && /^(ru|en|hy)$/.test(body.lang)) u.lang = body.lang;
      if ('onShift' in body && isStaff(u)) { u.onShift = !!body.onShift; ev(db, u.onShift ? 'shift_on' : 'shift_off', u.id); }
      return ok({ user: pubUser(u) });
    }

    if (R('POST', 'event')) {
      const type = txt(body.type, 24), data = body.data && typeof body.data === 'object' ? body.data : {};
      const clean = {}; Object.keys(data).slice(0, 12).forEach(k => { const v = data[k]; clean[k.slice(0, 24)] = typeof v === 'number' ? v : txt(v, 140); });
      if (!/^(audit|docs|case|country|lang|open|partner|tool)$/.test(type)) return err(400, 'bad type');
      let fx = [];
      if (type === 'audit') {
        u.audits = (u.audits || 0) + 1;
        // короткий итог проверки в чат с ботом — не чаще раза в 6 часов и только тем, кто не отключил сообщения
        if (u.botNews !== false && !u.tgGone && (!u.lastAuditMsg || now() - u.lastAuditMsg > 6 * 3600e3) && +clean.n > 0) { u.lastAuditMsg = now(); fx = [{ t: 'audit_done', uid: u.id, n: +clean.n || 0, crit: +clean.crit || 0, refund: +clean.refund || 0, cc: clean.cc === 'am' ? 'am' : 'ru' }]; }
      }
      if (type === 'docs') u.docs = (u.docs || 0) + 1;
      if (type === 'country') u.country = clean.cc || '';
      if (type === 'lang' && /^(ru|en|hy)$/.test(clean.l)) u.lang = clean.l;
      ev(db, type, u.id, clean); return ok({ ok: 1 }, fx);
    }

    if (R('GET', 'ai/quota')) return ok({ quota: aiQuota(db, u) });

    // ── уведомления ──
    if (R('GET', 'notes')) { const L = db.notes[u.id] || []; return ok({ notes: L.slice(0, 50), unread: L.filter(n => !n.read).length }); }
    if (R('POST', 'notes/read')) { (db.notes[u.id] || []).forEach(n => { if (!body.id || n.id === +body.id) n.read = true; }); return ok({ unread: (db.notes[u.id] || []).filter(n => !n.read).length }); }

    // ── обращения клиента ──
    if (R('GET', 'tickets')) return ok({ tickets: db.tickets.filter(t => t.uid === u.id).sort((a, b) => b.updatedAt - a.updatedAt).map(t => ticketView(db, t, false)), open: isOpenNow(s) });
    if (R('POST', 'tickets')) {
      const text = txt(body.text, 4000);
      if (db.tickets.filter(t => t.uid === u.id && t.createdAt > now() - 3600e3).length >= 6) return err(429, 'Слишком много обращений за час. Допишите в открытый диалог.');
      const r = newTicket(db, u, { category: body.category, subject: body.subject, text, channel: 'app', context: body.context });
      return ok({ ticket: ticketView(db, r.t, false), existed: !!r.existed }, r.fx);
    }
    const tk = seg[0] === 'tickets' && /^\d+$/.test(seg[1] || '') ? db.tickets.find(t => t.id === +seg[1]) : null;
    if (seg[0] === 'tickets' && seg[1]) {
      if (!tk || (tk.uid !== u.id && !isStaff(u))) return err(404, 'Обращение не найдено');
      const mine = tk.uid === u.id;
      if (R('GET', 'tickets/\\d+')) { if (mine) tk.unreadUser = 0; else tk.unreadStaff = 0; return ok({ ticket: ticketView(db, tk, !mine), quickReplies: mine ? undefined : s.quickReplies }); }
      if (R('POST', 'tickets/\\d+/msg')) {
        const text = txt(body.text, 4000); if (!text) return err(400, 'Пустое сообщение');
        if (mine) {
          if (tk.status === 'closed') { const r = newTicket(db, u, { text, channel: 'app', subject: tk.subject }); return ok({ ticket: ticketView(db, r.t, false), reopened: r.t.id }, r.fx); }
          { const fx = userMsg(db, u, tk, text, 'app'); return ok({ ticket: ticketView(db, tk, false) }, fx); }
        }
        const r = staffMsg(db, u, tk, text, { internal: !!body.internal, force: !!body.force });
        if (r.err) return err(400, r.err);
        return ok({ ticket: ticketView(db, tk, true) }, r.fx);
      }
      if (R('POST', 'tickets/\\d+/close')) { const fx = closeTicket(db, tk, u, mine); return ok({ ticket: ticketView(db, tk, !mine) }, fx); }
      if (R('POST', 'tickets/\\d+/rate') && mine) { const fx = rate(db, tk, +body.stars || 0); return ok({ ticket: ticketView(db, tk, false) }, fx); }
    }

    // ── применить оплаченный в боте тариф к текущему делу ──
    if (R('POST', 'credits/use')) {
      const tier = body.tier === 'base' ? 'base' : 'pro', c = u.credits || {};
      if (!(c[tier] > 0)) return err(409, 'Нет оплаченного тарифа');
      c[tier]--; u.credits = c; ev(db, 'credit_use', u.id, { tier });
      return ok({ user: pubUser(u), tier });
    }
    // ── демо-оплата (когда Telegram Stars недоступны) ──
    if (R('POST', 'pay/demo')) {
      const tier = body.tier; if (!TIERS[tier]) return err(400, 'bad tier');
      const amt = Math.round(+body.amount); const p = addPayment(db, u, tier, 'demo', amt > 0 && amt < 1e7 ? amt : TIERS[tier].rub, body.cc === 'am' ? 'AMD' : 'RUB'); // сумма — в валюте выбранной страны
      return ok({ user: pubUser(u), payment: p }, [{ t: 'payment', pid: p.id }]);
    }

    // ── панель администратора и поддержки ──
    if (seg[0] === 'admin') {
      if (!isStaff(u)) return err(403, 'Нет доступа');
      const A = isAdmin(u);
      if (R('GET', 'admin/stats')) return ok(stats(db, u));
      if (R('GET', 'admin/team')) return ok({ team: staffList(db).map(x => Object.assign(pubUser(x), { activeTickets: db.tickets.filter(t => t.status === 'active' && t.assignee === x.id).length, closed: db.tickets.filter(t => t.status === 'closed' && t.assignee === x.id).length, rating: (r => r.length ? +(r.reduce((a, t) => a + t.rating, 0) / r.length).toFixed(1) : 0)(db.tickets.filter(t => t.assignee === x.id && t.rating)) })) });
      if (R('GET', 'admin/users')) {
        const q = txt(body.q, 60).toLowerCase(), f = body.f || 'all';
        let list = Object.values(db.users);
        if (q) list = list.filter(x => (x.id + ' ' + name(x) + ' ' + (x.username || '')).toLowerCase().includes(q.replace(/^@/, '')));
        if (f === 'paid') list = list.filter(x => x.subUntil > now() || x.tier || x.proUntil > now());
        if (f === 'blocked') list = list.filter(x => x.blocked);
        if (f === 'staff') list = list.filter(isStaff);
        return ok({ users: list.sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 300).map(pubUser), total: list.length });
      }
      const target = seg[1] === 'users' && seg[2] ? db.users[seg[2]] : null;
      if (R('GET', 'admin/users/[^/]+')) {
        if (!target) return err(404, 'Нет пользователя');
        return ok({ user: pubUser(target), tickets: db.tickets.filter(t => t.uid === target.id).sort((a, b) => b.updatedAt - a.updatedAt).map(t => ticketView(db, t, true)), payments: db.payments.filter(p => p.uid === target.id), events: db.events.filter(e => e.uid === target.id).slice(-40).reverse() });
      }
      if (R('POST', 'admin/users/[^/]+')) {
        if (!target) return err(404, 'Нет пользователя');
        const fx = [];
        if ('note' in body) target.note = txt(body.note, 500);
        if ('blocked' in body) { if (target.id === u.id) return err(400, 'Нельзя заблокировать себя'); if (isStaff(target) && !A) return err(403, 'Сотрудников блокирует только администратор'); target.blocked = !!body.blocked; ev(db, body.blocked ? 'user_block' : 'user_unblock', u.id, { target: target.id }); if (target.blocked && isStaff(target)) fx.push(...releaseTickets(db, target)); }
        if ('role' in body) { if (!A) return err(403, 'Роли меняет только администратор'); if (target.id === u.id) return err(400, 'Нельзя менять свою роль'); if (!['user', 'support', 'admin'].includes(body.role)) return err(400, 'bad role'); const was = target.role; target.role = body.role; ev(db, 'user_role', u.id, { target: target.id, role: body.role }); if (was !== body.role) fx.push({ t: 'role', uid: target.id, role: body.role, was }); if (body.role === 'user' && STAFF.includes(was)) fx.push(...releaseTickets(db, target)); }
        if (body.grant) {
          if (!A) return err(403, 'Доступ выдаёт только администратор');
          const days = Math.max(1, Math.min(365, +body.days || 30)), d = days * DAY;
          if (body.grant === 'biz') target.subUntil = Math.max(now(), target.subUntil || 0) + d;
          else if (body.grant === 'pro') target.proUntil = Math.max(now(), target.proUntil || 0) + d;
          else if (body.grant === 'revoke') { target.subUntil = 0; target.proUntil = 0; target.tier = null; }
          ev(db, 'user_grant', u.id, { target: target.id, grant: body.grant, days });
          if (body.grant !== 'revoke') { fx.push({ t: 'grant', uid: target.id, kind: body.grant, days }); note(db, target.id, { k: 'gift', title: 'Вам открыт доступ «' + (body.grant === 'biz' ? 'Бизнес / ИП' : 'PRO / Суд') + '»', text: 'На ' + days + ' дн. — всё уже работает', link: 'check' }); }
        }
        if (body.message) { const r = newTicket(db, target, { channel: 'app', subject: 'Сообщение от поддержки', category: 'other' }); const m = staffMsg(db, u, r.t, body.message, { force: true }); fx.push(...m.fx); }
        return ok({ user: pubUser(target) }, fx);
      }
      if (R('GET', 'admin/tickets')) {
        const st = body.status || 'live'; let list = db.tickets.slice();
        if (!['live', 'mine', 'all', 'waiting', 'active', 'closed', 'none'].includes(st)) return err(400, 'bad status');
        if (st === 'none') list = []; // только счётчики — для значка очереди
        if (st === 'live') list = list.filter(t => t.status !== 'closed');
        else if (st === 'mine') list = list.filter(t => t.assignee === u.id && t.status !== 'closed');
        else if (st !== 'all') list = list.filter(t => t.status === st);
        const ord = { waiting: 0, active: 1, closed: 2 };
        list.sort((a, b) => ord[a.status] - ord[b.status] || (b.priority === 'high') - (a.priority === 'high') || b.updatedAt - a.updatedAt);
        return ok({ tickets: list.slice(0, 300).map(t => ticketView(db, t, true)), quickReplies: s.quickReplies, counts: { waiting: db.tickets.filter(t => t.status === 'waiting').length, active: db.tickets.filter(t => t.status === 'active').length, mine: db.tickets.filter(t => t.status === 'active' && t.assignee === u.id).length, closed: db.tickets.filter(t => t.status === 'closed').length } });
      }
      const at = seg[1] === 'tickets' && seg[2] ? db.tickets.find(t => t.id === +seg[2]) : null;
      if (R('POST', 'admin/tickets/\\d+')) {
        if (!at) return err(404, 'Нет обращения');
        const fx = [];
        if (body.take) { if (at.status === 'closed') return err(400, 'Диалог закрыт'); if (at.assignee && at.assignee !== u.id && at.status === 'active' && !A && !body.force) return err(409, 'Диалог уже ведёт ' + short(db.users[at.assignee])); fx.push(...assign(db, at, u, u)); }
        if (body.transfer) { const to = db.users[String(body.transfer)]; if (!isStaff(to) || to.blocked) return err(400, 'Нет такого оператора'); if (at.status === 'closed') return err(400, 'Диалог закрыт'); fx.push(...assign(db, at, to, u)); if (body.note) addMsg(db, at, { from: 'system', text: 'Заметка при передаче: ' + txt(body.note, 300), internal: true }); }
        if (body.priority) at.priority = body.priority === 'high' ? 'high' : 'normal';
        if (body.close) fx.push(...closeTicket(db, at, u, false));
        if (body.reopen && at.status === 'closed') { const ex = openTicketOf(db, at.uid); if (ex) return err(409, 'У клиента уже есть открытый диалог #T' + ex.id); }
        if (body.reopen && at.status === 'closed') { at.status = at.assignee ? 'active' : 'waiting'; addMsg(db, at, { from: 'system', text: 'Диалог открыт снова' }); fx.push({ t: 'refresh', tid: at.id }); }
        at.updatedAt = now();
        if (body.priority) fx.push({ t: 'refresh', tid: at.id });
        return ok({ ticket: ticketView(db, at, true) }, fx);
      }
      if (!A) return err(403, 'Раздел доступен только администратору');
      if (R('GET', 'admin/payments')) return ok({ payments: db.payments.slice().reverse().slice(0, 500).map(p => Object.assign({ user: db.users[p.uid] ? name(db.users[p.uid]) : p.uid }, p)) });
      if (R('POST', 'admin/payments/\\d+/refund')) {
        const p = db.payments.find(x => x.id === +seg[2]); if (!p || p.status !== 'paid') return err(400, 'Платёж нельзя вернуть');
        p.status = 'refunded'; p.refundedAt = now(); const pu = db.users[p.uid];
        if (pu) { if (p.tier === 'biz') pu.subUntil = Math.max(0, (pu.subUntil || 0) - 30 * DAY); else { if (pu.tier === p.tier) pu.tier = null; if (p.via === 'bot' && pu.credits && pu.credits[p.tier] > 0) pu.credits[p.tier]--; } }
        ev(db, 'refund', u.id, { payment: p.id }); note(db, p.uid, { k: 'pay', title: 'Возврат платежа #' + p.id, text: p.amount + (p.currency === 'XTR' ? ' ⭐' : ' ' + p.currency) });
        return ok({ payment: p }, [{ t: 'refund', pid: p.id }]);
      }
      if (R('GET', 'admin/events')) return ok({ events: db.events.slice(-300).reverse().map(e => Object.assign({ user: db.users[e.uid] ? name(db.users[e.uid]) : e.uid, target: e.data && e.data.target && db.users[e.data.target] ? name(db.users[e.data.target]) : '' }, e)) });
      if (R('POST', 'admin/broadcast')) {
        const text = txt(body.text, 3500); if (text.length < 2) return err(400, 'Пустой текст');
        let list = Object.values(db.users).filter(x => !x.blocked && x.botNews !== false && !x.tgGone);
        if (body.segment === 'paid') list = list.filter(x => x.subUntil > now() || x.tier);
        if (body.segment === 'free') list = list.filter(x => !(x.subUntil > now() || x.tier));
        if (body.segment === 'am') list = list.filter(x => x.country === 'am' || x.lang === 'hy');
        if (body.segment === 'staff') list = list.filter(isStaff);
        const b = { id: db.seq.b++, text, title: txt(body.title, 80), button: body.button !== false, segment: body.segment || 'all', count: list.length, at: now(), by: u.id };
        db.broadcasts.push(b); ev(db, 'broadcast', u.id, { id: b.id, count: list.length });
        list.forEach(x => note(db, x.id, { k: 'news', title: b.title || 'Новости MAISONAX', text: text.slice(0, 160) }));
        return ok({ broadcast: b }, [{ t: 'broadcast', bid: b.id, ids: list.map(x => x.id) }]);
      }
      if (R('GET', 'admin/broadcasts')) return ok({ broadcasts: db.broadcasts.slice().reverse() });
      if (R('GET', 'admin/settings')) return ok({ settings: s });
      if (R('POST', 'admin/settings')) {
        const n = body.settings || {};
        ['maintenance', 'starsEnabled'].forEach(k => { if (k in n) s[k] = !!n[k]; });
        ['maintenanceText', 'supportGreeting', 'autoReply', 'offHoursReply', 'welcome'].forEach(k => { if (k in n) s[k] = txt(n[k], 600); });
        if ('slaMinutes' in n) s.slaMinutes = Math.max(1, Math.min(1440, +n.slaMinutes || 10));
        if (n.stars) ['base', 'pro', 'biz'].forEach(k => { const v = Math.round(+n.stars[k]); if (v >= 1 && v <= 100000) s.stars[k] = v; });
        if (n.notify) ['tickets', 'payments', 'newUsers', 'ratings'].forEach(k => { if (k in n.notify) s.notify[k] = !!n.notify[k]; });
        if (n.hours) { const h = n.hours; s.hours = { on: !!h.on, from: HM.test(h.from) ? h.from : s.hours.from, to: HM.test(h.to) ? h.to : s.hours.to, days: Array.isArray(h.days) ? h.days.map(Number).filter(x => x >= 0 && x <= 6) : s.hours.days, tz: txt(h.tz, 40) || s.hours.tz }; }
        if (Array.isArray(n.quickReplies)) s.quickReplies = n.quickReplies.map(x => txt(x, 500)).filter(Boolean).slice(0, 20);
        ev(db, 'settings', u.id, {});
        return ok({ settings: s }, [{ t: 'settings' }]);
      }
      if (R('GET', 'admin/export')) return ok({ db });
    }
    return err(404, 'Не найдено');
  }

  // демо-данные для локального предпросмотра и npm run demo
  function seed(db, me) {
    if (db.seeded) return db; db.seeded = 1;
    const H = 3600e3, t = now();
    const people = [['777001', 'Анна', 'Смирнова', 'anna_sm', 'ru', 'ru'], ['777002', 'Арам', 'Петросян', 'aram_p', 'hy', 'am'], ['777003', 'Игорь', 'Волков', '', 'ru', 'ru'], ['777004', 'Лусине', 'Акопян', 'lusine_a', 'hy', 'am'], ['777005', 'ООО «Ромашка»', '', 'romashka_b2b', 'ru', 'ru'], ['777006', 'Дмитрий', 'Ким', 'dkim', 'ru', 'ru'], ['777007', 'Елена', 'Орлова', 'e_orlova', 'en', 'ru']];
    people.forEach((p, i) => { db.users[p[0]] = { id: p[0], first_name: p[1], last_name: p[2], username: p[3], lang: p[4], country: p[5], role: 'user', createdAt: t - (i * 1.7 + 0.3) * DAY, lastSeen: t - i * 5 * H, blocked: i === 6, tier: null, subUntil: 0, proUntil: 0, audits: 3 + (i * 5) % 7, docs: i % 3, spentStars: 0, spentRub: 0, visits: 4 + i, note: i === 6 ? 'Спам в поддержку' : '', demo: 1 }; });
    db.users['777008'] = { id: '777008', first_name: 'Мариам', last_name: 'Саргсян', username: 'mariam_support', lang: 'ru', role: 'support', createdAt: t - 20 * DAY, lastSeen: t - H, blocked: false, audits: 0, docs: 0, visits: 30, onShift: true, demo: 1 };
    [['777001', 'pro', 'stars', 750, 'XTR', 2], ['777005', 'biz', 'stars', 2000, 'XTR', 5], ['777002', 'base', 'demo', 4500, 'AMD', 1], ['777006', 'pro', 'stars', 750, 'XTR', 8]].forEach(x => {
      const u = db.users[x[0]], p = { id: db.seq.p++, uid: x[0], tier: x[1], tierName: TIERS[x[1]].n, method: x[2], amount: x[3], currency: x[4], status: 'paid', chargeId: 'demo_' + x[0], at: t - x[5] * DAY }; db.payments.push(p); grantPayment(db, u, x[1], p);
    });
    const CT = ['Кредиты, займы и МФО', 'Аренда / наём', 'Оказание услуг', 'Договор поставки', 'Купля-продажа', 'Подряд'];
    for (let i = 0; i < 46; i++) db.events.push({ id: db.seq.e++, type: 'audit', uid: people[i % 7][0], data: { ctypeName: CT[(i * 7) % CT.length], risk: (i * 13) % 10 }, at: t - ((i * 7.3) % 13) * DAY - (i % 9) * H });
    const mk = (uid, cat, subj, msgs, status, ago, extra, ch) => {
      const tk = Object.assign({ id: db.seq.t++, uid, channel: ch || 'app', category: cat, subject: subj, status, createdAt: t - ago, updatedAt: t - ago, msgs: [], unreadStaff: status === 'waiting' ? 1 : 0, unreadUser: 0, priority: 'normal', tg: {}, sla: {} }, extra || {});
      msgs.forEach((m, i) => {
        const at = t - ago + i * 7 * MIN;
        if (m[0] === 'con') addMsg(db, tk, { from: 'system', kind: 'connected', text: 'Подключён оператор: Мариам', at });
        else addMsg(db, tk, { from: m[0], uid: m[0] === 'user' ? uid : '777008', name: m[0] === 'user' ? name(db.users[uid]) : 'Мариам', text: m[1], at, via: ch || 'app' });
      });
      if (msgs.some(m => m[0] === 'staff')) { tk.firstResponseAt = t - ago + 7 * MIN; tk.assignee = '777008'; tk.lastStaffAt = tk.updatedAt; }
      tk.lastUserAt = t - ago;
      if (status === 'closed') tk.closedAt = tk.updatedAt;
      db.tickets.push(tk); return tk;
    };
    mk('777001', 'pay', 'Оплатила PRO, документы не открылись', [['user', 'Оплатила PRO через Stars, но кнопка всё ещё с замком. Что делать?']], 'waiting', 14 * MIN, { priority: 'high' });
    mk('777003', 'docs', 'Как отправить претензию МФО?', [['user', 'Сформировал пакет. Претензию отправлять почтой или можно по e-mail?']], 'waiting', 4 * MIN, null, 'bot');
    mk('777002', 'audit', 'Договор аренды в Ереване', [['user', 'Проверяет ли сервис договор аренды по праву Армении? Сумма в драмах.'], ['con'], ['staff', 'Да: переключите страну на «Армения» вверху — расчёты пойдут по праву РА и в драмах.'], ['user', 'Спасибо, а документы будут на армянском?']], 'active', 2 * H);
    mk('777006', 'tech', 'Не грузится фото договора', [['user', 'Фото с телефона не распознаётся.'], ['con'], ['staff', 'Попробуйте снимок при хорошем свете или вставьте текст вручную.'], ['user', 'Вставил текстом — всё работает, спасибо!']], 'closed', 3 * DAY, { rating: 5 });
    mk('777004', 'other', 'Документы на армянском', [['user', 'Можно ли получить документы на армянском?'], ['con'], ['staff', 'Да, переключите язык на Հայերեն — документы переведутся.']], 'closed', 5 * DAY, { rating: 4 });
    if (me) mk(me.id, 'audit', 'Проценты МФО выше лимита', [['user', 'Подскажите, что делать, если МФО начисляет проценты выше лимита?'], ['con'], ['staff', 'Запустите аудит договора займа — сервис посчитает переплату и подготовит жалобу в Банк России. Если останутся вопросы, пишите сюда.']], 'closed', 26 * H, { rating: 5 });
    if (me) { note(db, me.id, { k: 'news', title: 'Новое в MAISONAX', text: 'Добавили проверку договоров по праву Армении: расчёты в драмах и документы по ГК РА.' }); db.notes[me.id][0].at = t - 6 * DAY; db.notes[me.id][0].read = true; }
    db.broadcasts.push({ id: db.seq.b++, title: 'Новое в MAISONAX', text: 'Добавили проверку договоров по праву Армении: расчёты в драмах и документы по ГК РА.', segment: 'all', count: 8, at: t - 6 * DAY, by: me ? me.id : '', button: true });
    return db;
  }

  const api = { aiPlan, aiQuota, aiSpend, aiRefund, initDb, upsertUser, applyRef, handle, releaseTickets, seed, addPayment, newTicket, userMsg, staffMsg, assign, closeTicket, rate, slaTick, openTicketOf, ticketView, statusText, isOpenNow, isStaff, isAdmin, staffList, onShift, pubUser, name, short, TIERS, CATS };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.MXCore = api;
})(typeof self !== 'undefined' ? self : this);
