/* MAISONAX на Netlify: общая часть всех функций.
   • база — один JSON в Netlify Blobs (магазин «maisonax», строгая согласованность);
   • запросы, меняющие базу, идут по очереди через блокировку в том же магазине;
   • локально (без Netlify) база пишется в папку data/netlify-local — для проверки. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import core from '../../src/core.js';
import createBot from '../../bot.js';
import aiMod from '../../src/ai.js';
import aiJobs from '../../src/aijob.js';

const ENV = process.env;
export const BOT_TOKEN = ENV.BOT_TOKEN || '';
export let SITE = (ENV.WEBAPP_URL || ENV.URL || '').replace(/\/$/, '');
// адрес сайта, если Netlify не передал его в переменных: берём из входящего запроса
export function useOrigin(req) { if (!SITE && req && req.url) { try { const o = new URL(req.url).origin; if (/^https:\/\//.test(o)) SITE = o; } catch (e) {} } }
const TG_API = (ENV.TG_API || 'https://api.telegram.org').replace(/\/$/, '');
const list = v => String(v || '').split(/[,\s]+/).filter(Boolean);
export const ADMIN_IDS = list(ENV.ADMIN_IDS);
export const SUPPORT_IDS = list(ENV.SUPPORT_IDS);
const AUTH_TTL = (+ENV.AUTH_TTL_HOURS || 24) * 3600;
export const SECRET = ENV.WEBHOOK_SECRET || crypto.createHash('sha256').update('mx' + BOT_TOKEN).digest('hex').slice(0, 32);
export { core };
export const ai = aiMod;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── хранилище ──
let ST = null;
export async function store() {
  if (ST) return ST;
  let m = null;
  if (ENV.NETLIFY || ENV.NETLIFY_BLOBS_CONTEXT || globalThis.Netlify) { try { m = await import('@netlify/blobs'); } catch (e) { console.error('[blobs]', e.message); } }
  if (m) {
    const s = m.getStore({ name: 'maisonax', consistency: 'strong' });
    ST = {
      get: k => s.get(k, { type: 'json' }),
      set: (k, v) => s.setJSON(k, v),
      del: k => s.delete(k),
      list: async prefix => ((await s.list({ prefix })).blobs || []).map(b => b.key),
      tryLock: async v => { const r = await s.setJSON('lock', v, { onlyIfNew: true }); return !r || r.modified !== false; },
    };
  } else {
    const dir = path.resolve(ENV.MX_LOCAL_DIR || 'data/netlify-local'); fs.mkdirSync(dir, { recursive: true });
    const f = k => path.join(dir, encodeURIComponent(k) + '.json');
    ST = {
      get: async k => { try { return JSON.parse(fs.readFileSync(f(k), 'utf8')); } catch (e) { return null; } },
      set: async (k, v) => fs.writeFileSync(f(k), JSON.stringify(v)),
      del: async k => { try { fs.unlinkSync(f(k)); } catch (e) {} },
      list: async prefix => fs.readdirSync(dir).map(x => decodeURIComponent(x.replace(/\.json$/, ''))).filter(k => k.startsWith(prefix)),
      tryLock: async v => { try { fs.writeFileSync(f('lock'), JSON.stringify(v), { flag: 'wx' }); return true; } catch (e) { return false; } },
    };
  }
  return ST;
}

// ── база ──
function prepare(raw) {
  const db = core.initDb(raw || {});
  ADMIN_IDS.concat(SUPPORT_IDS).forEach(id => { if (!db.users[id]) { const u = core.upsertUser(db, { id }, ADMIN_IDS, SUPPORT_IDS); u.first_name = u.role === 'admin' ? 'Администратор' : 'Оператор'; } });
  return db;
}
export async function readDb() { return prepare(await (await store()).get('db')); }

// всё, что меняет базу, выполняется по одному: блокировка живёт максимум 20 секунд
export async function withDb(fn) {
  const st = await store(), me = crypto.randomBytes(6).toString('hex'), until = Date.now() + 9000;
  let got = false;
  while (Date.now() < until) {
    got = await st.tryLock({ t: Date.now(), me });
    if (got) break;
    const l = await st.get('lock');
    if (l && Date.now() - (l.t || 0) > 20000) { await st.del('lock'); continue; }
    await sleep(80 + Math.random() * 120);
  }
  if (!got) console.warn('[lock] не дождались очереди — выполняем без блокировки');
  try {
    const db = prepare(await st.get('db'));
    const out = await fn(db);
    await st.set('db', db);
    return out;
  } finally { if (got) await st.del('lock'); }
}

// ── Telegram Bot API ──
export async function tg(method, body) {
  if (!BOT_TOKEN) return { ok: false, description: 'no token' };
  try {
    const r = await fetch(`${TG_API}/bot${BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, body || {}, { __retry: undefined })) });
    const j = await r.json();
    if (!j.ok && j.error_code === 429 && !(body && body.__retry)) { const w = Math.min(5, (j.parameters && j.parameters.retry_after) || 1); await sleep(w * 1000); return tg(method, Object.assign({}, body, { __retry: 1 })); }
    if (!j.ok && !/not modified|REACTION/i.test(j.description || '')) console.warn('[bot]', method, j.description);
    return j;
  } catch (e) { console.warn('[bot]', method, e.message); return { ok: false, description: e.message }; }
}

// бот поверх конкретной загруженной базы
export function botFor(db) {
  const bot = createBot({
    db: () => db, core, tg, save: () => {}, WEBAPP_URL: SITE || (db.bot && db.bot.site) || '', ADMIN_IDS, SUPPORT_IDS,
    onPreCheckout: q => {
      let okp = false;
      try { const pl = JSON.parse(q.invoice_payload); okp = core.TIERS[pl.tier] && String(pl.uid) === String(q.from.id) && q.total_amount === db.settings.stars[pl.tier]; } catch (e) {}
      return tg('answerPreCheckoutQuery', okp ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: 'Цена изменилась — откройте оплату заново.' });
    },
    onPaid: (u, sp) => {
      let pl = {}; try { pl = JSON.parse(sp.invoice_payload); } catch (e) {}
      if (db.payments.some(p => p.chargeId === sp.telegram_payment_charge_id)) return;
      const p = core.addPayment(db, u, pl.tier || 'pro', 'stars', sp.total_amount, 'XTR', sp.telegram_payment_charge_id, pl.src === 'bot');
      return bot.handleFx([{ t: 'payment', pid: p.id }]);
    },
    // рассылка — в фоновой функции: обычная функция Netlify живёт секунды
    // вопрос из бота: обработчик уже держит базу под блокировкой — лимит списываем в ней же
    onAsk: (u, body, chat) => jobsWith(db).start(u.id, body, chat),
    transcribe: aiMod.sttOn() ? async (fileId, lang) => { const f = await tg('getFile', { file_id: fileId }); if (!f.ok) throw new Error('file'); const r = await fetch(`${TG_API}/file/bot${BOT_TOKEN}/${f.result.file_path}`); return aiMod.stt(Buffer.from(await r.arrayBuffer()), 'audio/ogg', lang); } : null,
    onBroadcast: (bid, ids) => (SITE || (db.bot && db.bot.site)) ? fetch((SITE || db.bot.site) + '/.netlify/functions/broadcast-background', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-mx-key': SECRET }, body: JSON.stringify({ bid, ids }) }).catch(e => console.error('[broadcast]', e.message)) : null,
  });
  if (db.bot && db.bot.name) bot.setName(db.bot.name);
  return bot;
}

// ── проверка подписи Telegram initData ──
export function verifyInitData(initData) {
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

const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-store' };
export const json = (s, obj) => new Response(JSON.stringify(obj), { status: s, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, SEC) });
export const text = (s, t, type) => new Response(t, { status: s, headers: Object.assign({ 'Content-Type': type || 'text/plain; charset=utf-8' }, SEC) });
export const rid = () => crypto.randomBytes(12).toString('hex');

// ── ИИ-юрист: задания в Blobs, ответ пишет фоновая функция ai-background ──
let JOBS = null;
const jobOpts = mutate => ({
    core, tg,
    store: { get: async k => (await store()).get(k), set: async (k, v) => (await store()).set(k, v), del: async k => (await store()).del(k) },
    mutate,
    dispatch: async id => {
      const site = SITE || ((await readDb()).bot || {}).site || '';
      if (!site) throw new Error('no site');
      const r = await fetch(site + '/.netlify/functions/ai-background', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-mx-key': SECRET }, body: JSON.stringify({ id }) });
      // фоновые функции недоступны (старый тариф Netlify) — отвечаем в этом же запросе, без показа по частям
      if (r.status >= 400) { console.warn('[ai] фоновая функция недоступна:', r.status, '— выполняю в запросе'); await jobs().process(id); }
    },
    followKb: () => SITE ? { inline_keyboard: [[{ text: '⚖️ Продолжить в приложении', web_app: { url: SITE + '#ai' } }]] } : undefined,
});
export function jobs() { return JOBS || (JOBS = aiJobs.createJobs(jobOpts((uid, fn) => withDb(async db => { const u = db.users[String(uid)]; return u ? fn(db, u) : null; })))); }
const jobsWith = db => aiJobs.createJobs(jobOpts(async (uid, fn) => { const u = db.users[String(uid)]; return u ? fn(db, u) : null; }));
