#!/usr/bin/env node
// Прогоняет настоящий bot.js на поддельном Telegram API и рисует переписку: docs/bot-preview.html
'use strict';
const fs = require('fs'), path = require('path');
const core = require('../src/core.js'), createBot = require('../bot.js');
let db = core.initDb({}); core.seed(db, null);
const admin = core.upsertUser(db, { id: 1, first_name: 'Давид', username: 'david_admin', language_code: 'ru' }, ['1'], []);
const anna = core.upsertUser(db, { id: 777010, first_name: 'Карина', last_name: 'Аветисян', username: 'karina_av', language_code: 'ru' }, [], []), op = db.users['777008'];
anna.proUntil = 0;
const chats = {}; let mid = 100;
const push = (chat, m) => (chats[chat] = chats[chat] || []).push(m);
const find = (chat, id) => (chats[chat] || []).find(m => m.id === id);
async function tg(method, b) {
  if (method === 'sendRichMessage') { const m = { id: ++mid, from: 'bot', rich: b.rich_message.blocks, kb: b.reply_markup, at: Date.now() }; push(String(b.chat_id), m); return { ok: true, result: { message_id: m.id } }; }
  if (method === 'sendMessage') { const m = { id: ++mid, from: 'bot', text: b.text, kb: b.reply_markup, at: Date.now() }; push(String(b.chat_id), m); return { ok: true, result: { message_id: m.id } }; }
  if (method === 'editMessageText') { const m = find(String(b.chat_id), b.message_id); if (m) { if (b.rich_message) { m.rich = b.rich_message.blocks; m.kb = null; } else { m.text = b.text; m.kb = b.reply_markup; m.rich = null; } m.edited = 1; } return { ok: true, result: {} }; }
  if (method === 'editMessageReplyMarkup') { const m = find(String(b.chat_id), b.message_id); if (m) m.kb = b.reply_markup; return { ok: true }; }
  if (method === 'sendInvoice') { const m = { id: ++mid, from: 'bot', invoice: { title: b.title, desc: b.description, amount: b.prices[0].amount } }; push(String(b.chat_id), m); return { ok: true, result: { message_id: m.id } }; }
  if (method === 'setMessageReaction') { const m = find(String(b.chat_id), b.message_id); if (m) m.react = b.reaction[0].emoji; return { ok: true }; }
  return { ok: true, result: true };
}
const bot = createBot({ db: () => db, core, tg, save: () => {}, WEBAPP_URL: 'https://maisonax.example', ADMIN_IDS: ['1'], SUPPORT_IDS: [] });
const from = u => ({ id: +u.id, first_name: u.first_name, last_name: u.last_name, username: u.username, language_code: u.lang || 'ru' });
let uid = 1;
async function say(u, text, reply) { const m = { id: ++mid, from: 'user', text, at: Date.now() }; push(u.id, m); await bot.onUpdate({ update_id: uid++, message: { message_id: m.id, from: from(u), chat: { id: +u.id, type: 'private' }, text, reply_to_message: reply ? { message_id: reply } : undefined } }); return m; }
async function press(u, data) {
  const ms = chats[u.id] || []; const has = x => JSON.stringify(x.rich || x.kb || '').includes('"callback_data":"' + data + '"'); const m = [...ms].reverse().find(has);
  if (m) { m.pressed = data; }
  await bot.onUpdate({ update_id: uid++, callback_query: { id: 'q' + uid, from: from(u), data, message: m ? { message_id: m.id, chat: { id: +u.id } } : undefined } });
}
const cardOf = (u, tid) => [...(chats[u.id] || [])].reverse().find(m => m.kb && JSON.stringify(m.kb).includes(':' + tid));
(async () => {
  await say(anna, '/start');
  await press(anna, 'faq:open'); await press(anna, 'faq:0');
  await say(anna, '/pricing'); await press(anna, 'pay:pro');
  await say(anna, 'После оплаты PRO не открываются документы, кнопка с замком');
  await press(anna, 'op:send');
  const t = core.openTicketOf(db, anna.id);
  await press(op, `sp:tk:${t.id}`);
  await say(op, 'Карина, здравствуйте! Вижу платёж 750 ⭐ — доступ уже открыт. Нажмите «Сформировать пакет документов» ещё раз.');
  await say(anna, 'Спасибо, всё открылось!');
  await press(op, `sp:cl:${t.id}`);
  await press(op, `sp:cy:${t.id}`);
  await press(anna, `sp:rt:${t.id}:5`);
  const p = core.addPayment(db, anna, 'pro', 'stars', 750, 'XTR', 'ch_1'); await bot.handleFx([{ t: 'payment', pid: p.id }]);
  await say(admin, '/stats');
  await say(op, '/queue');
  const order = { [anna.id]: 'Клиент · Карина Аветисян', [op.id]: 'Оператор · Мариам Саргсян', [admin.id]: 'Администратор · Давид' };
  const sty = { primary: 'pri', success: 'suc', danger: 'dan' };
  const kbHtml = kb => kb && kb.inline_keyboard ? '<div class="kb">' + kb.inline_keyboard.map(r => '<div class="r">' + r.map(b => `<span class="b ${sty[b.style] || ''}">${b.web_app ? '<i>↗</i>' : b.url ? '<i>↗</i>' : ''}${b.text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span>`).join('') + '</div>').join('') + '</div>' : kb && kb.keyboard ? '<div class="rk">' + kb.keyboard.map(r => '<div class="r">' + r.map(b => `<span>${b.text}</span>`).join('') + '</div>').join('') + '</div>' : '';
  const he = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const rt = n => n == null ? '' : typeof n === 'string' ? he(n).replace(/\n/g, '<br>') : Array.isArray(n) ? n.map(rt).join('') : n.type === 'bold' ? `<b>${rt(n.text)}</b>` : n.type === 'italic' ? `<i>${rt(n.text)}</i>` : n.type === 'url' ? `<a>${rt(n.text)}</a>` : n.type === 'code' ? `<code>${rt(n.text)}</code>` : rt(n.text);
  const btn = b => `<span class="b ${sty[b.style] || ''}">${b.web_app || b.url ? '<i>↗</i>' : ''}${he(b.text)}</span>`;
  const richHtml = bl => bl.map(x => x.type === 'heading' ? `<div class="rh">${rt(x.text)}</div>` : x.type === 'paragraph' ? `<p>${rt(x.text) || '&nbsp;'}</p>` : x.type === 'table' ? `<table>${x.cells.map(r => '<tr>' + r.map(c => `<td>${rt(c.text)}</td>`).join('') + '</tr>').join('')}</table>` : x.type === 'blockquote' ? `<blockquote>${x.blocks.map(y => rt(y.text)).join('<br>')}</blockquote>` : x.type === 'buttons' ? `<div class="rb">${x.buttons.map(btn).join('')}</div>` : '').join('');
  const col = id => `<section class="chat"><header><b>MAISONAX</b><small>${order[id]}</small></header><div class="msgs">${(chats[id] || []).map(m => m.invoice ? `<div class="bm"><div class="t inv"><b>${m.invoice.title}</b><br><span>${m.invoice.desc}</span><div class="amt">${m.invoice.amount} ⭐</div></div><div class="kb"><div class="r"><span class="b pri">Оплатить ${m.invoice.amount} ⭐</span></div></div></div>` : m.rich ? `<div class="bm"><div class="t rich">${richHtml(m.rich)}${m.edited ? '<small>изменено</small>' : ''}</div>${kbHtml(m.kb)}</div>` : m.from === 'user' ? `<div class="u">${m.text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}${m.react ? `<em>${m.react}</em>` : ''}</div>` : `<div class="bm"><div class="t">${m.text.replace(/\n/g, '<br>')}${m.edited ? '<small>изменено</small>' : ''}</div>${kbHtml(m.kb)}</div>`).join('')}</div></section>`;
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MAISONAX · бот: предпросмотр</title>
<style>
/* VOICE: деловой, спокойный. IDEA: три телефона рядом — клиент, оператор, админ. PICTURE: настоящие сообщения бота. COLOUR: фон MAISONAX #070913 и золото, пузыри в цветах Telegram. TYPE: Inter. LAYOUT: колонки, на телефоне друг под другом. */
:root{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(1200px 600px at 80% -100px,rgba(212,175,55,.12),transparent),#070913;color:#F1F5F9;font:15px/1.45 Inter,system-ui,sans-serif}
.top{padding:28px max(4vw,16px) 8px;max-width:1360px;margin:0 auto}
.top h1{margin:0;font-size:clamp(24px,3.4vw,36px);line-height:1.1;letter-spacing:-.01em}
.top h1 b{color:#D4AF37}
.top p{color:#94A3B8;max-width:70ch;margin:.6rem 0 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:18px;padding:18px max(4vw,16px) 40px;max-width:1360px;margin:0 auto;align-items:start}
.chat{border:1px solid rgba(212,175,55,.25);border-radius:22px;overflow:hidden;background:#0e1621;box-shadow:0 30px 70px -30px #000}
.chat header{display:flex;flex-direction:column;padding:12px 16px;background:#17212b;border-bottom:1px solid #0b1118}
.chat header b{font-size:15px}.chat header small{color:#7f91a4;font-size:12px}
.msgs{display:flex;flex-direction:column;gap:8px;padding:14px 10px;max-height:80vh;overflow:auto;background:#0e1621}
.u{align-self:flex-end;max-width:82%;background:#2b5278;color:#fff;padding:7px 11px;border-radius:14px 14px 4px 14px;font-size:14px;white-space:pre-wrap;position:relative}
.u em{position:absolute;left:-14px;bottom:-6px;font-style:normal;font-size:14px;background:#17212b;border-radius:99px;padding:0 3px}
.bm{align-self:flex-start;max-width:90%}
.t{background:#182533;color:#e9edf1;padding:8px 11px;border-radius:14px 14px 14px 4px;font-size:14px}
.t small{display:block;text-align:right;color:#6d8196;font-size:11px}
.t blockquote{margin:6px 0;padding:4px 8px;border-left:3px solid #D4AF37;background:rgba(212,175,55,.08);border-radius:4px;color:#dfe5ea}
.kb{display:grid;gap:4px;margin-top:4px}.kb .r{display:flex;gap:4px}
.kb .b{flex:1;display:flex;align-items:center;justify-content:center;gap:4px;text-align:center;padding:8px 6px;border-radius:10px;background:rgba(32,47,63,.9);color:#e9edf1;font-size:13px;font-weight:600}
.kb .b i{font-style:normal;font-size:10px;opacity:.7}
.kb .b.pri{background:#3a6ea5}.kb .b.suc{background:#3b8a55}.kb .b.dan{background:#a3433f}
.rk{margin-top:6px;padding:6px;border-radius:12px;background:#17212b;display:grid;gap:5px}.rk .r{display:flex;gap:5px}.rk span{flex:1;text-align:center;padding:8px;border-radius:8px;background:#232e3c;font-size:13px}
.t.inv{border-left:3px solid #D4AF37}.t.inv span{color:#9fb0c0;font-size:13px}.amt{margin-top:6px;font-size:20px;font-weight:800;color:#D4AF37}
.t.rich{padding:10px 12px}.t.rich .rh{font-size:17px;font-weight:800;line-height:1.25;margin:2px 0 6px;color:#fff}.t.rich p{margin:0 0 4px}.t.rich table{border-collapse:collapse;width:100%;margin:6px 0;font-size:13.5px}.t.rich td{padding:5px 8px;border:1px solid #26384a;vertical-align:top}.t.rich td:first-child{white-space:nowrap;color:#cfd8e1;background:rgba(255,255,255,.03)}.t.rich a{color:#6ab3f3}.t.rich .rb{display:flex;gap:4px;margin-top:5px}.t.rich .rb .b{flex:1;display:flex;align-items:center;justify-content:center;gap:4px;text-align:center;padding:8px 6px;border-radius:9px;background:#243546;color:#e9edf1;font-size:13px;font-weight:600}.t.rich .rb .b i{font-style:normal;font-size:10px;opacity:.7}.t.rich .rb .b.pri{background:#3a6ea5}.t.rich .rb .b.suc{background:#3b8a55}.t.rich .rb .b.dan{background:#a3433f}
.note{max-width:1360px;margin:0 auto;padding:0 max(4vw,16px) 30px;color:#94A3B8;font-size:13px}
</style></head><body><div class="top"><h1>Бот <b>MAISONAX</b>: как выглядят сообщения</h1><p>Настоящий код бота прогнан на тестовом Telegram API: клиент открывает частые вопросы и тарифы, оплачивает Stars прямо в чате, зовёт оператора; оператор берёт диалог кнопкой и отвечает; клиент оценивает; админ смотрит сводку. Сообщения отправлены как Rich Messages (Bot API 10.3): заголовки, таблицы, цитаты и кнопки — внутри самого сообщения. Если Telegram у собеседника не поддерживает rich, бот сам отправит прежний HTML-вариант.</p></div>
<div class="grid">${[anna.id, op.id, admin.id].map(col).join('')}</div><p class="note">Пример на демо-данных. Карточка обращения у оператора обновляется на месте: «Ждёт оператора» → «Ведёт: Мариам» → «Диалог завершён ★★★★★».</p></body></html>`;
  fs.mkdirSync(path.join(__dirname, '..', 'docs'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'bot-preview.html'), html);
  console.log('docs/bot-preview.html: сообщений', Object.values(chats).reduce((a, c) => a + c.length, 0), '· статус', t.status, '· оценка', t.rating);
})().catch(e => { console.error(e); process.exit(1); });
