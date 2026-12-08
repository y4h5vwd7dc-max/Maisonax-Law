/* MAISONAX · задания ИИ-юриста: списание лимита, запуск в фоне, частичный ответ для опроса, возврат лимита при сбое.
   Работает и на Netlify (фоновая функция + Blobs), и на своём сервере (в памяти процесса). */
'use strict';
const ai = require('./ai.js');
const crypto = require('crypto');

function createJobs(o) {
  // o: { store: {get,set,del}, mutate(uid, fn(db,u)) → результат fn, core, tg, dispatch(id) }
  const rid = () => crypto.randomBytes(12).toString('hex');
  const K = { in: id => 'ai-in-' + id, out: id => 'ai-out-' + id };

  // запуск из приложения или из бота: { uid, body, chat? }
  async function start(uid, body, chat) {
    const q = ai.sanitize(body || {});
    if (!q) return { s: 400, j: { error: 'Напишите вопрос или приложите документ.' } };
    if (!ai.on()) return { s: 503, j: { error: ai.ERR.nokey, code: 'nokey' } };
    const w = ai.MODES[q.mode].w;
    const r = await o.mutate(uid, (db, u) => { const qq = o.core.aiSpend(db, u, w); return qq ? { quota: qq } : { quota: o.core.aiQuota(db, u), limit: true }; });
    if (!r) return { s: 401, j: { error: 'Нет пользователя' } };
    if (r.limit) return { s: 429, j: { error: 'Лимит вопросов на сегодня исчерпан. Он обновится завтра — или расширьте тариф.', code: 'limit', quota: r.quota } };
    const id = rid(), at = Date.now();
    await o.store.set(K.in(id), { uid: String(uid), q, w, chat: chat || null, at });
    await o.store.set(K.out(id), { uid: String(uid), mode: q.mode, text: '', done: false, at });
    try { await o.dispatch(id); } catch (e) { await fail(id, String(uid), w, 'api'); }
    return { s: 200, j: { id, quota: r.quota, w } };
  }

  async function fail(id, uid, w, code) {
    await o.store.set(K.out(id), { uid, text: '', done: true, error: ai.ERR[code] || ai.ERR.api, code, at: Date.now() });
    await o.mutate(uid, (db, u) => { o.core.aiRefund(db, u, w); return 1; }).catch(() => {});
  }

  // фоновая часть: модель пишет ответ, промежуточный текст сохраняется для опроса
  async function process(id) {
    const job = await o.store.get(K.in(id)); if (!job) return;
    await o.store.del(K.in(id));
    await o.store.set(K.out(id), { uid: job.uid, mode: job.q.mode, text: '', done: false, started: Date.now(), at: job.at });
    let last = 0, pending = null, text = '';
    const flush = async () => { last = Date.now(); await o.store.set(K.out(id), { uid: job.uid, mode: job.q.mode, text, done: false, started: 1, at: job.at }); pending = null; };
    try {
      if (job.chat) o.tg('sendChatAction', { chat_id: job.chat, action: 'typing' }).catch(() => {});
      const typing = job.chat ? setInterval(() => o.tg('sendChatAction', { chat_id: job.chat, action: 'typing' }).catch(() => {}), 4500) : null;
      let res;
      try {
        res = await ai.run(job.q, t => { text = t; if (!pending && Date.now() - last > 700) pending = flush(); });
      } finally { if (typing) clearInterval(typing); }
      if (pending) await pending;
      if (!res.text) throw Object.assign(new Error('empty'), { code: 'api' });
      await o.store.set(K.out(id), { uid: job.uid, mode: job.q.mode, text: res.text, sources: res.sources, done: true, at: job.at, usage: res.usage });
      if (job.chat) await toChat(job, res);
    } catch (e) {
      console.error('[ai]', e.code || '', e.message);
      await fail(id, job.uid, job.w, e.code || 'api');
      if (job.chat) await o.tg('sendMessage', { chat_id: job.chat, text: '⚠️ ' + (ai.ERR[e.code] || ai.ERR.api), parse_mode: 'HTML' }).catch(() => {});
    }
  }

  async function toChat(job, res) {
    const src = (res.sources || []).slice(0, 6).map((s, i) => `${i + 1}. <a href="${String(s.url).replace(/"/g, '&quot;')}">${String(s.title || s.url).replace(/[<>&]/g, '').slice(0, 90)}</a>`).join('\n');
    const html = ai.tgHtml(res.text) + (src ? '\n\n<b>Источники</b>\n' + src : '') + '\n\n<i>Справочная информация на основе ИИ. Для суда и крупных сумм — проверьте с юристом.</i>';
    const parts = ai.chunks(html);
    for (let i = 0; i < parts.length; i++) {
      const r = await o.tg('sendMessage', { chat_id: job.chat, text: parts[i], parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: i === parts.length - 1 && o.followKb ? o.followKb(job) : undefined });
      if (!r || !r.ok) await o.tg('sendMessage', { chat_id: job.chat, text: parts[i].replace(/<[^>]+>/g, ''), link_preview_options: { is_disabled: true } });
    }
  }

  async function poll(uid, id) {
    if (!/^[a-f0-9]{24}$/.test(String(id || ''))) return { s: 400, j: { error: 'bad id' } };
    const out = await o.store.get(K.out(id));
    if (!out || out.uid !== String(uid)) return { s: 404, j: { error: 'Ответ не найден' } };
    // фон не стартовал за полторы минуты или завис дольше 16 минут — сбой, лимит возвращается
    const age = Date.now() - (out.at || 0);
    if (!out.done && ((!out.started && age > 90e3) || age > 16 * 60e3)) { await o.store.del(K.in(id)); await fail(id, out.uid, (ai.MODES[out.mode] || {}).w || 1, 'api'); return poll(uid, id); }
    return { s: 200, j: { text: out.text || '', done: !!out.done, sources: out.sources || [], error: out.error || '', code: out.code || '' } };
  }

  return { start, process, poll };
}
module.exports = { createJobs };
