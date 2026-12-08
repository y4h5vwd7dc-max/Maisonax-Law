#!/usr/bin/env node
/* MAISONAX · Telegram Mini App — сервер без внешних зависимостей (Node.js 18+).
   • раздаёт мини-приложение (public/index.html)
   • проверяет подпись Telegram initData (HMAC-SHA256)
   • API: профиль, события, живой чат с оператором, панель администратора
   • бот (bot.js): оформленные сообщения, кнопки, карточки операторов, оплата Telegram Stars */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const core = require('./src/core.js');
const createBot = require('./bot.js');
const ai = require('./src/ai.js');
const { createJobs } = require('./src/aijob.js');

try { fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach(l => { const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }); } catch (e) {}
const ENV = process.env;
const PORT = +ENV.PORT || 8080;
const BOT_TOKEN = ENV.BOT_TOKEN || '';
const WEBAPP_URL = (ENV.WEBAPP_URL || '').replace(/\/$/, '');
const TG_API = (ENV.TG_API || 'https://api.telegram.org').replace(/\/$/, ''); // для тестов можно подменить
const DEV = ENV.DEV === '1' || !BOT_TOKEN;
const list = v => String(v || '').split(/[,\s]+/).filter(Boolean);
const ADMIN_IDS = list(ENV.ADMIN_IDS).concat(DEV ? ['1'] : []);
const SUPPORT_IDS = list(ENV.SUPPORT_IDS);
const AUTH_TTL = (+ENV.AUTH_TTL_HOURS || 24) * 3600;
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const USE_WEBHOOK = ENV.USE_WEBHOOK === '1';                       // боевой режим: Telegram сам присылает обновления на /tg/webhook
const WEBHOOK_SECRET = ENV.WEBHOOK_SECRET || crypto.createHash('sha256').update('mx' + BOT_TOKEN).digest('hex').slice(0, 32);
const BACKUP_DIR = path.join(__dirname, 'data', 'backups');
let BOTNAME = '';
const INDEX = path.join(__dirname, 'public', 'index.html');

// ── база (JSON-файл, атомарная запись) ──
let db = core.initDb((() => { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { return {}; } })());
if (ENV.SEED_DEMO === '1') core.seed(db, null);
// администраторы и операторы из .env получают карточки обращений, даже если ещё не открывали бота
ADMIN_IDS.concat(SUPPORT_IDS).forEach(id => { if (!db.users[id] && !(DEV && id === '1')) { const u = core.upsertUser(db, { id }, ADMIN_IDS, SUPPORT_IDS); u.first_name = u.role === 'admin' ? 'Администратор' : 'Оператор'; } });
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 250); }
function flush() { try { fs.mkdirSync(path.dirname(DB_FILE), { recursive: true }); fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db)); fs.renameSync(DB_FILE + '.tmp', DB_FILE); } catch (e) { console.error('save', e.message); } }
save();

// ── Telegram Bot API ──
async function tg(method, body) {
  if (!BOT_TOKEN) return { ok: false, description: 'no token' };
  try {
    const r = await fetch(`${TG_API}/bot${BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, body || {}, { __retry: undefined })) });
    const j = await r.json();
    // Telegram просит подождать (лимит сообщений) — ждём и повторяем один раз
    if (!j.ok && j.error_code === 429 && !(body && body.__retry)) { const w = Math.min(30, (j.parameters && j.parameters.retry_after) || 1); await new Promise(x => setTimeout(x, w * 1000)); return tg(method, Object.assign({}, body, { __retry: 1 })); }
    if (!j.ok && !/not modified|REACTION/i.test(j.description || '')) console.warn('[bot]', method, j.description);
    return j;
  } catch (e) { console.warn('[bot]', method, e.message); return { ok: false, description: e.message }; }
}
// задания ИИ-юриста: в памяти процесса, ответ пишется по частям для опроса из приложения
const aiStore = new Map();
const jobs = createJobs({
  core, tg,
  store: { get: async k => aiStore.get(k) || null, set: async (k, v) => { aiStore.set(k, v); if (aiStore.size > 4000) aiStore.delete(aiStore.keys().next().value); }, del: async k => { aiStore.delete(k); } },
  mutate: async (uid, fn) => { const u = db.users[String(uid)]; if (!u) return null; const r = fn(db, u); save(); return r; },
  dispatch: async id => { setImmediate(() => jobs.process(id).catch(e => console.error('[ai]', e))); },
  followKb: () => /^https:/.test(WEBAPP_URL) ? { inline_keyboard: [[{ text: '⚖️ Продолжить в приложении', web_app: { url: WEBAPP_URL + '#ai' } }]] } : undefined,
});
const bot = createBot({
  db: () => db, core, tg, save, WEBAPP_URL, ADMIN_IDS, SUPPORT_IDS,
  onAsk: (u, body, chat) => jobs.start(u.id, body, chat),
  transcribe: ai.sttOn() ? async (fileId, lang) => { const f = await tg('getFile', { file_id: fileId }); if (!f.ok) throw new Error('file'); const r = await fetch(`${TG_API}/file/bot${BOT_TOKEN}/${f.result.file_path}`); return ai.stt(Buffer.from(await r.arrayBuffer()), 'audio/ogg', lang); } : null,
  onPreCheckout: q => {
    let okp = false;
    try { const pl = JSON.parse(q.invoice_payload); okp = core.TIERS[pl.tier] && String(pl.uid) === String(q.from.id) && q.total_amount === db.settings.stars[pl.tier]; } catch (e) {}
    return tg('answerPreCheckoutQuery', okp ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: 'Цена изменилась — откройте оплату заново.' });
  },
  onPaid: (u, sp) => {
    let pl = {}; try { pl = JSON.parse(sp.invoice_payload); } catch (e) {}
    if (db.payments.some(p => p.chargeId === sp.telegram_payment_charge_id)) return;
    const p = core.addPayment(db, u, pl.tier || 'pro', 'stars', sp.total_amount, 'XTR', sp.telegram_payment_charge_id, pl.src === 'bot'); save();
    return bot.handleFx([{ t: 'payment', pid: p.id }]); // уже внутри очереди обновлений — без runFx, иначе очередь ждёт сама себя
  }
});
// события ядра выполняются по очереди, чтобы карточки и сообщения не перемешивались
let chain = Promise.resolve();
function runFx(fx) { if (!fx || !fx.length || !BOT_TOKEN) return chain; chain = chain.then(() => bot.handleFx(fx)).catch(e => console.error('[fx]', e)); return chain; }

// ── проверка initData по документации Telegram ──
function verifyInitData(initData) {
  if (!initData || !BOT_TOKEN) return null;
  const p = new URLSearchParams(initData), hash = p.get('hash'); if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => k + '=' + v).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  if (Math.floor(Date.now() / 1000) - (+p.get('auth_date') || 0) > AUTH_TTL) return null;
  try { return JSON.parse(p.get('user')); } catch (e) { return null; }
}
const sessions = new Map();
function auth(req) {
  const h = req.headers.authorization || '';
  const init = h.startsWith('tma ') ? h.slice(4) : '';
  if (init && sessions.has(init)) { const ss = sessions.get(init), u = ss.exp > Date.now() && db.users[ss.id]; if (u) { u.lastSeen = Date.now(); return u; } sessions.delete(init); }
  let tgu = verifyInitData(init);
  if (!tgu && DEV) { const id = String(req.headers['x-dev-user'] || '1').replace(/\D/g, '').slice(0, 15) || '1'; tgu = db.users[id] ? { id, first_name: db.users[id].first_name, last_name: db.users[id].last_name, username: db.users[id].username } : { id, first_name: 'Разработчик', username: 'dev', language_code: 'ru' }; }
  if (!tgu || !tgu.id) return null;
  const u = core.upsertUser(db, tgu, ADMIN_IDS, SUPPORT_IDS);
  if (u._fresh) runFx([{ t: 'newuser', uid: u.id }]);
  if (init) { sessions.set(init, { id: u.id, exp: Date.now() + 10 * 60e3 }); if (sessions.size > 5000) sessions.delete(sessions.keys().next().value); }
  save(); return u;
}

// ── защита от лишней нагрузки: не больше 90 запросов за 10 секунд с одного пользователя ──
const hits = new Map();
function limited(id) { const n = Date.now(), a = (hits.get(id) || []).filter(x => n - x < 10000); a.push(n); hits.set(id, a); if (hits.size > 20000) hits.clear(); return a.length > 90; }
// ── ежедневная резервная копия базы, хранится 14 последних ──
function backup() {
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const f = path.join(BACKUP_DIR, 'db-' + new Date().toISOString().slice(0, 10) + '.json');
    if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(db));
    fs.readdirSync(BACKUP_DIR).filter(x => /^db-.*\.json$/.test(x)).sort().slice(0, -14).forEach(x => fs.unlinkSync(path.join(BACKUP_DIR, x)));
  } catch (e) { console.error('backup', e.message); }
}
setInterval(backup, 3600e3); setTimeout(backup, 5000);

// ── HTTP ──
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-store' };
function send(res, s, obj, type) { const b = type ? obj : JSON.stringify(obj); res.writeHead(s, Object.assign({ 'Content-Type': type || 'application/json; charset=utf-8' }, SEC)); res.end(b); }
function readBody(req, max) { return new Promise((ok, no) => { let n = 0; const c = []; req.on('data', d => { n += d.length; if (n > (max || 65536)) { no(new Error('too big')); req.destroy(); } else c.push(d); }); req.on('end', () => { try { ok(c.length ? JSON.parse(Buffer.concat(c).toString('utf8')) : {}); } catch (e) { ok({}); } }); req.on('error', no); }); }
let indexCache = null;
const files = new Map(); // временные файлы для скачивания в Telegram
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/health') return send(res, 200, { ok: true, mode: DEV ? 'dev' : 'prod', bot: !!BOT_TOKEN, botName: BOTNAME, stars: !!BOT_TOKEN && db.settings.starsEnabled, ai: ai.on(), stt: ai.sttOn() });
    if (url.pathname === '/tg/webhook' && req.method === 'POST') {
      if (!USE_WEBHOOK || req.headers['x-telegram-bot-api-secret-token'] !== WEBHOOK_SECRET) return send(res, 403, { ok: false });
      const up = await readBody(req); send(res, 200, { ok: true });
      chain = chain.then(() => bot.onUpdate(up)).catch(e => console.error('[bot]', e)); return;
    }
    if (url.pathname.startsWith('/api/')) {
      const u = auth(req); if (!u) return send(res, 401, { error: 'Откройте приложение из Telegram' });
      if (limited(u.id)) return send(res, 429, { error: 'Слишком много запросов. Подождите несколько секунд.' });
      const p = url.pathname.slice(5);
      const body = req.method === 'POST' ? await readBody(req, p === 'file' || p === 'ai/start' || p === 'ai/stt' ? 9e6 : 65536) : Object.fromEntries(url.searchParams);
      if (p === 'file' && req.method === 'POST') { // временный файл для WebApp.downloadFile
        const buf = Buffer.from(String(body.data || ''), 'base64'); if (!buf.length || buf.length > 6e6) return send(res, 400, { error: 'Файл слишком большой' });
        const id = crypto.randomBytes(12).toString('hex'), name = String(body.name || 'maisonax.txt').replace(/[\\/:*?"<>|\r\n]/g, '_').slice(0, 120);
        files.set(id, { buf, name, mime: /^[\w.+-]+\/[\w.+-]+$/.test(body.mime || '') ? body.mime : 'application/octet-stream', exp: Date.now() + 15 * 60e3, uid: u.id });
        for (const [k, f] of files) if (f.exp < Date.now()) files.delete(k);
        return send(res, 200, { url: '/f/' + id, name });
      }
      if (p === 'ai/start' && req.method === 'POST') { if (u.blocked && !core.isStaff(u)) return send(res, 403, { error: 'blocked' }); const r = await jobs.start(u.id, body); return send(res, r.s, r.j); }
      if (p === 'ai/job' && req.method === 'GET') { const r = await jobs.poll(u.id, body.id); return send(res, r.s, r.j); }
      if (p === 'ai/stt' && req.method === 'POST') {
        const b64 = String(body.data || ''); if (!b64 || b64.length > 8e6) return send(res, 400, { error: 'Запись слишком длинная' });
        try { return send(res, 200, { text: await ai.stt(Buffer.from(b64, 'base64'), String(body.mime || ''), body.lang) }); } catch (e) { return send(res, e.code === 'nostt' ? 501 : 502, { error: ai.ERR[e.code] || ai.ERR.stt }); }
      }
      if (p === 'pay/invoice' && req.method === 'POST') {
        const tier = body.tier; if (!core.TIERS[tier]) return send(res, 400, { error: 'bad tier' });
        if (!BOT_TOKEN || !db.settings.starsEnabled) return send(res, 409, { error: 'stars off' });
        const T = core.TIERS[tier], amount = db.settings.stars[tier];
        const r = await tg('createInvoiceLink', { title: `MAISONAX · ${T.n}`, description: T.sub ? 'Подписка на 30 дней: аудит коммерческих договоров и документы по АПК' : 'Пакет документов и расчёты по вашему делу', payload: JSON.stringify({ uid: u.id, tier, src: 'app', n: crypto.randomBytes(4).toString('hex') }), currency: 'XTR', prices: [{ label: T.n, amount }] });
        return r.ok ? send(res, 200, { link: r.result, amount }) : send(res, 502, { error: 'Не удалось создать счёт' });
      }
      if (p === 'pay/demo' && !DEV) return send(res, 403, { error: 'Оплата проходит через Telegram Stars' }); // демо-оплата — только в режиме разработки
      const r = core.handle(db, u, req.method, p, body);
      if (req.method === 'POST' || p === 'me' || /^tickets\/\d+$/.test(p)) save();
      runFx(r.fx); return send(res, r.s, r.j);
    }
    if (url.pathname.startsWith('/f/')) {
      const f = files.get(url.pathname.slice(3)); if (!f || f.exp < Date.now()) return send(res, 404, 'Файл устарел — скачайте ещё раз', 'text/plain; charset=utf-8');
      res.writeHead(200, Object.assign({ 'Content-Type': f.mime, 'Content-Length': f.buf.length, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}` }, SEC)); return res.end(f.buf);
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!indexCache || DEV) indexCache = fs.readFileSync(INDEX);
      return send(res, 200, indexCache, 'text/html; charset=utf-8');
    }
    send(res, 404, 'Not found', 'text/plain; charset=utf-8');
  } catch (e) { console.error(e); send(res, 500, { error: 'Ошибка сервера' }); }
});

async function botLoop() {
  if (!BOT_TOKEN) return;
  const me = await tg('getMe'); if (!me.ok) { console.error('[bot] BOT_TOKEN не подошёл или нет связи с Telegram'); return; }
  BOTNAME = me.result.username; console.log(`[bot] @${BOTNAME} подключён`);
  await bot.setup(BOTNAME);
  if (USE_WEBHOOK) {
    if (!/^https:\/\//.test(WEBAPP_URL)) { console.error('[bot] для USE_WEBHOOK=1 нужен WEBAPP_URL c https://'); return; }
    const r = await tg('setWebhook', { url: WEBAPP_URL + '/tg/webhook', secret_token: WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query', 'pre_checkout_query'], drop_pending_updates: false });
    console.log(r.ok ? '[bot] webhook установлен: ' + WEBAPP_URL + '/tg/webhook' : '[bot] webhook не установлен: ' + r.description);
    return;
  }
  await tg('deleteWebhook', {});
  let offset = 0;
  for (;;) {
    const r = await tg('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query', 'pre_checkout_query'] });
    if (!r.ok) { await new Promise(x => setTimeout(x, 3000)); continue; }
    for (const up of r.result) { offset = up.update_id + 1; chain = chain.then(() => bot.onUpdate(up)).catch(e => console.error('[bot]', e)); }
    await chain;
  }
}
// напоминания SLA раз в минуту
setInterval(() => { const fx = core.slaTick(db); if (fx.length) { save(); runFx(fx); } }, 60000);

server.listen(PORT, () => {
  console.log(`MAISONAX TMA: http://localhost:${PORT}  (${DEV ? 'режим разработки: вход без Telegram, пользователь 1 — администратор' : 'боевой режим'})`);
  botLoop();
});
process.on('SIGINT', () => { flush(); process.exit(0); });
process.on('SIGTERM', () => { flush(); process.exit(0); });
