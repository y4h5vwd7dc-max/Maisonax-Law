#!/usr/bin/env node
// Самопроверка: ядро (обращения, роли, оплаты, рефералы, SLA) и бот на поддельном Telegram API. Запуск: npm test
'use strict';
const assert = require('assert'), core = require('../src/core.js'), createBot = require('../bot.js');
let ok = 0; const t = (name, fn) => Promise.resolve().then(fn).then(() => { ok++; console.log('  ✓', name); }).catch(e => { console.error('  ✗', name, '\n   ', e.message); process.exitCode = 1; });
(async () => {
  console.log('MAISONAX · самопроверка');
  const db = core.initDb({});
  const admin = core.upsertUser(db, { id: 1, first_name: 'Админ' }, ['1'], []);
  const op = core.upsertUser(db, { id: 2, first_name: 'Мариам' }, [], ['2']);
  const cl = core.upsertUser(db, { id: 3, first_name: 'Клиент', language_code: 'hy' }, [], []);
  const H = (u, m, p, b) => core.handle(db, u, m, p, b);
  let tid;
  await t('клиент вызывает оператора', () => { const r = H(cl, 'POST', 'tickets', { text: 'Помогите' }); assert.equal(r.s, 200); assert.equal(r.j.ticket.status, 'waiting'); tid = r.j.ticket.id; assert.equal(r.fx[0].t, 'ticket_new'); });
  await t('повторный вызов не плодит обращения', () => { const r = H(cl, 'POST', 'tickets', { text: 'Ещё' }); assert.equal(r.j.ticket.id, tid); assert.ok(r.j.existed); });
  await t('оператор берёт и отвечает', () => { const r = H(op, 'POST', 'tickets/' + tid + '/msg', { text: 'Здравствуйте' }); assert.equal(r.j.ticket.status, 'active'); assert.equal(r.j.ticket.assignee, '2'); assert.deepEqual(r.fx.map(f => f.t), ['assigned', 'staff_msg']); });
  await t('чужой оператор не пишет в чужой диалог', () => { const op2 = core.upsertUser(db, { id: 4, first_name: 'Ани' }, [], ['4']); assert.equal(H(op2, 'POST', 'tickets/' + tid + '/msg', { text: 'x' }).s, 400); });
  await t('внутренняя заметка не видна клиенту', () => { H(op, 'POST', 'tickets/' + tid + '/msg', { text: 'секрет', internal: true }); assert.ok(!H(cl, 'GET', 'tickets/' + tid).j.ticket.msgs.some(m => m.text === 'секрет')); });
  await t('передача диалога', () => { const r = H(admin, 'POST', 'admin/tickets/' + tid, { transfer: '1', note: 'по оплате' }); assert.equal(r.j.ticket.assignee, '1'); });
  await t('закрытие и оценка', () => { H(cl, 'POST', 'tickets/' + tid + '/close'); const r = H(cl, 'POST', 'tickets/' + tid + '/rate', { stars: 5 }); assert.equal(r.j.ticket.rating, 5); assert.equal(r.j.ticket.status, 'closed'); });
  await t('сообщение в закрытый диалог открывает новый', () => { const r = H(cl, 'POST', 'tickets/' + tid + '/msg', { text: 'новый вопрос' }); assert.ok(r.j.reopened && r.j.reopened !== tid); });
  await t('права: оператор не видит платежи и настройки', () => { assert.equal(H(op, 'GET', 'admin/payments').s, 403); assert.equal(H(op, 'POST', 'admin/settings', { settings: {} }).s, 403); assert.equal(H(cl, 'GET', 'admin/stats').s, 403); });
  await t('оплата в боте даёт кредит, приложение его применяет', () => { core.addPayment(db, cl, 'pro', 'stars', 750, 'XTR', 'c1', true); assert.equal(cl.credits.pro, 1); assert.equal(H(cl, 'POST', 'credits/use', { tier: 'pro' }).s, 200); assert.equal(H(cl, 'POST', 'credits/use', { tier: 'pro' }).s, 409); });
  await t('реферальная ссылка засчитывается один раз', () => { const n = core.upsertUser(db, { id: 5, first_name: 'Новый' }, [], []); assert.ok(core.applyRef(db, n, '3')); n._fresh = false; assert.equal(core.applyRef(db, n, '3'), null); assert.equal(cl.invited, 1); });
  await t('напоминание SLA срабатывает один раз', () => { const r = H(core.upsertUser(db, { id: 6, first_name: 'Ждун' }, [], []), 'POST', 'tickets', { text: 'жду' }); const tk = db.tickets.find(x => x.id === r.j.ticket.id); tk.createdAt -= 3600e3; assert.equal(core.slaTick(db).filter(f => f.tid === tk.id).length, 1); assert.equal(core.slaTick(db).filter(f => f.tid === tk.id).length, 0); });
  await t('блокировка закрывает доступ клиенту', () => { H(admin, 'POST', 'admin/users/6', { blocked: true }); assert.equal(H(db.users['6'], 'POST', 'tickets', { text: 'x' }).s, 403); });
  await t('уведомления: ответ оператора и оплата попадают в колокольчик', () => { const n = H(cl, 'GET', 'notes').j; assert.ok(n.unread >= 2); assert.ok(n.notes.some(x => x.k === 'msg') && n.notes.some(x => x.k === 'pay')); assert.equal(H(cl, 'POST', 'notes/read').j.unread, 0); });
  // бот
  const calls = []; let mid = 1;
  let richOk = true;
  const tg = async (m, b) => { calls.push({ m, b }); if (m === 'sendRichMessage' && !richOk) return { ok: false, description: 'Bad Request: method not found' }; return { ok: true, result: /^send(Rich)?Message$/.test(m) ? { message_id: mid++ } : true }; };
  const body = c => c.m === 'sendRichMessage' ? JSON.stringify(c.b.rich_message) : c.b.text + JSON.stringify(c.b.reply_markup || '');
  const bot = createBot({ db: () => db, core, tg, save: () => {}, WEBAPP_URL: 'https://x.example', ADMIN_IDS: ['1'], SUPPORT_IDS: ['2'] });
  await bot.setup('maisonax_bot');
  const msg = (u, text) => bot.onUpdate({ update_id: mid++, message: { message_id: mid++, from: { id: +u.id, first_name: u.first_name }, chat: { id: +u.id, type: 'private' }, text } });
  const sent = to => calls.filter(c => /^send(Rich)?Message$/.test(c.m) && String(c.b.chat_id) === String(to));
  await t('бот: /start на языке клиента, кнопки приложения', async () => { await msg(cl, '/start'); const m = sent(3)[0]; assert.equal(m.m, 'sendRichMessage'); const j = body(m); assert.match(j, /MAISONAX/); assert.match(j, /"heading"/); assert.ok(j.includes('web_app') && j.includes('"buttons"')); assert.match(j, /պայմանագր/); });
  await t('бот: тарифы и счёт Stars в чате', async () => { await msg(cl, '/pricing'); const pj = body(sent(3).pop()); assert.ok(pj.includes('750') && pj.includes('"table"')); await bot.onUpdate({ update_id: 900, callback_query: { id: 'q', from: { id: 3 }, data: 'pay:pro' } }); assert.ok(calls.some(c => c.m === 'sendInvoice' && c.b.currency === 'XTR' && c.b.prices[0].amount === 750)); });
  await t('бот: частые вопросы', async () => { await msg(cl, '/faq'); assert.ok(sent(3).pop().b.rich_message.blocks.filter(x => x.type === 'buttons').length >= 6); });
  await t('бот: вызов оператора → карточки команде', async () => { const before = calls.length; await bot.handleFx(core.newTicket(db, core.upsertUser(db, { id: 7, first_name: 'Лусине' }, [], []), { channel: 'bot', text: 'вопрос' }).fx); const cards = calls.slice(before).filter(c => c.m === 'sendRichMessage' && /Вызов оператора/.test(body(c))); assert.ok(cards.length >= 2); assert.ok(body(cards[0]).includes('sp:tk:') && body(cards[0]).includes('"table"')); });
  await t('бот: откат на HTML, если rich не принят; текст экранируется', async () => { const before = calls.length; await bot.handleFx(core.newTicket(db, core.upsertUser(db, { id: 8, first_name: '<b>x</b>' }, [], []), { channel: 'app', text: '<script>' }).fx); richOk = false; const before2 = calls.length; await bot.handleFx(core.newTicket(db, core.upsertUser(db, { id: 9, first_name: 'Y' }, [], []), { channel: 'app', text: '<script>' }).fx); richOk = true; const c = calls.slice(before2).find(x => x.m === 'sendMessage'); assert.ok(c, 'нет отката на HTML'); assert.ok(!c.b.text.includes('<script>') && c.b.text.includes('&lt;script&gt;')); });
  // ── v8: логика ролей, оценок и очереди ──
  await t('оценка ставится только закрытому диалогу', () => { const a = core.upsertUser(db, { id: 21, first_name: 'А' }, [], []); const r = H(a, 'POST', 'tickets', { text: 'x' }); const id = r.j.ticket.id; assert.equal(H(a, 'POST', 'tickets/' + id + '/rate', { stars: 5 }).j.ticket.rating, 0); H(a, 'POST', 'tickets/' + id + '/close'); assert.equal(H(a, 'POST', 'tickets/' + id + '/rate', { stars: 4 }).j.ticket.rating, 4); });
  await t('оператор не блокирует коллегу; снятая роль возвращает диалоги в очередь', () => {
    const op2 = core.upsertUser(db, { id: 22, first_name: 'Оп2' }, [], ['22']); assert.equal(H(op, 'POST', 'admin/users/22', { blocked: true }).s, 403);
    const c = core.upsertUser(db, { id: 23, first_name: 'К' }, [], []); const id = H(c, 'POST', 'tickets', { text: 'y' }).j.ticket.id; H(op2, 'POST', 'admin/tickets/' + id, { take: true });
    const r = H(admin, 'POST', 'admin/users/22', { role: 'user' }); assert.ok(r.fx.some(f => f.t === 'ticket_new' && f.requeue)); const tk = db.tickets.find(x => x.id === id); assert.equal(tk.status, 'waiting'); assert.equal(tk.assignee, '');
  });
  await t('нельзя передать диалог заблокированному оператору', () => { const op3 = core.upsertUser(db, { id: 24, first_name: 'Оп3' }, [], ['24']); op3.blocked = true; const c = core.upsertUser(db, { id: 25, first_name: 'К2' }, [], []); const id = H(c, 'POST', 'tickets', { text: 'z' }).j.ticket.id; assert.equal(H(admin, 'POST', 'admin/tickets/' + id, { transfer: '24' }).s, 400); });
  await t('повторное открытие не создаёт второй открытый диалог', () => { const c = core.upsertUser(db, { id: 26, first_name: 'К3' }, [], []); const a = H(c, 'POST', 'tickets', { text: '1' }).j.ticket.id; H(c, 'POST', 'tickets/' + a + '/close'); H(c, 'POST', 'tickets', { text: '2' }); assert.equal(H(admin, 'POST', 'admin/tickets/' + a, { reopen: true }).s, 409); });
  await t('бот: язык только из списка, заблокированный клиент не платит', async () => { const c = core.upsertUser(db, { id: 27, first_name: 'Л' }, [], []); await bot.onUpdate({ update_id: 1, callback_query: { id: 'l', from: { id: 27 }, data: 'lang:xx' } }); assert.notEqual(c.lang, 'xx'); c.blocked = true; const n = calls.length; await bot.onUpdate({ update_id: 2, callback_query: { id: 'p', from: { id: 27 }, data: 'pay:pro' } }); assert.ok(!calls.slice(n).some(x => x.m === 'sendInvoice')); c.blocked = false; });
  await t('бот: названия тарифов на языке клиента', async () => { const c = core.upsertUser(db, { id: 28, first_name: 'E', language_code: 'en' }, [], []); const n = calls.length; await bot.onUpdate({ update_id: 3, callback_query: { id: 'q2', from: { id: 28 }, data: 'pay:pro' } }); const inv = calls.slice(n).find(x => x.m === 'sendInvoice'); assert.ok(inv && /PRO \/ Court/.test(inv.b.title)); });
  await t('рассылка не задерживает ответы клиентам', async () => { const r = H(admin, 'POST', 'admin/broadcast', { text: 'Новости' }); const t0 = Date.now(); await bot.handleFx(r.fx); assert.ok(Date.now() - t0 < 200, 'рассылка блокирует очередь'); });
  await t('итог проверки приходит в бот один раз и с суммой', async () => { const c = core.upsertUser(db, { id: 31, first_name: 'И' }, [], []); const r = H(c, 'POST', 'event', { type: 'audit', data: { n: 4, crit: 3, refund: 9900, cc: 'ru' } }); assert.equal(r.fx[0].t, 'audit_done'); const n = calls.length; await bot.handleFx(r.fx); const m = calls.slice(n).find(x => /send(Rich)?Message/.test(x.m)); assert.ok(m && /9 900|9 900/.test(body(m))); assert.equal(H(c, 'POST', 'event', { type: 'audit', data: { n: 2 } }).fx.length, 0); });
  console.log(process.exitCode ? '\nЕсть ошибки' : `\nВсё в порядке: ${ok} проверок`);
})();
