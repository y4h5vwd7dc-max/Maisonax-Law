// MAISONAX · API мини-приложения на Netlify: /api/*
import { useOrigin, BOT_TOKEN, ADMIN_IDS, SUPPORT_IDS, core, tg, botFor, withDb, readDb, verifyInitData, json, store, rid, ai, jobs } from '../lib/runtime.mjs';

export default async (req) => {
  useOrigin(req);
  const url = new URL(req.url), p = url.pathname.replace(/^\/api\//, '');
  try {
    // без токена бота приложение работает в демо-режиме на устройстве
    if (p === 'health') {
      if (!BOT_TOKEN) return json(503, { ok: false, error: 'BOT_TOKEN не задан' });
      const db = await readDb();
      return json(200, { ok: true, mode: 'prod', bot: true, botName: (db.bot && db.bot.name) || '', stars: !!db.settings.starsEnabled, ai: ai.on(), stt: ai.sttOn() });
    }
    if (!BOT_TOKEN) return json(503, { error: 'Сервер не настроен' });
    const h = req.headers.get('authorization') || '', init = h.startsWith('tma ') ? h.slice(4) : '';
    const tgu = verifyInitData(init);
    if (!tgu || !tgu.id) return json(401, { error: 'Откройте приложение из Telegram' });
    let body = {};
    if (req.method === 'POST') { const t = await req.text(); if (t.length > (p === 'file' || p === 'ai/start' || p === 'ai/stt' ? 9e6 : 65536)) return json(413, { error: 'Слишком большой запрос' }); try { body = t ? JSON.parse(t) : {}; } catch (e) { body = {}; } }
    else body = Object.fromEntries(url.searchParams);

    // временный файл для WebApp.downloadFile — отдельно от базы
    if (p === 'file' && req.method === 'POST') {
      const b64 = String(body.data || ''), size = Math.floor(b64.length * 3 / 4);
      if (!size || size > 6e6) return json(400, { error: 'Файл слишком большой' });
      const id = rid(), name = String(body.name || 'maisonax.txt').replace(/[\\/:*?"<>|\r\n]/g, '_').slice(0, 120);
      await (await store()).set('f-' + id, { b64, name, mime: /^[\w.+-]+\/[\w.+-]+$/.test(body.mime || '') ? body.mime : 'application/octet-stream', exp: Date.now() + 15 * 60e3, uid: String(tgu.id) });
      return json(200, { url: '/f/' + id, name });
    }

    // ── ИИ-юрист ──
    if (p === 'ai/start' && req.method === 'POST') {
      const db0 = await readDb(); const u0 = db0.users[String(tgu.id)];
      if (u0 && u0.blocked && !core.isStaff(u0)) return json(403, { error: 'blocked' });
      if (!u0) await withDb(async db => { core.upsertUser(db, tgu, ADMIN_IDS, SUPPORT_IDS); });
      const r = await jobs().start(tgu.id, body); return json(r.s, r.j);
    }
    if (p === 'ai/job' && req.method === 'GET') { const r = await jobs().poll(tgu.id, body.id); return json(r.s, r.j); }
    if (p === 'ai/stt' && req.method === 'POST') {
      const b64 = String(body.data || ''); if (!b64 || b64.length > 8e6) return json(400, { error: 'Запись слишком длинная' });
      try { return json(200, { text: await ai.stt(Buffer.from(b64, 'base64'), String(body.mime || ''), body.lang) }); }
      catch (e) { return json(e.code === 'nostt' ? 501 : 502, { error: ai.ERR[e.code] || ai.ERR.stt }); }
    }

    return await withDb(async db => {
      const u = core.upsertUser(db, tgu, ADMIN_IDS, SUPPORT_IDS), bot = botFor(db);
      if (u._fresh) await bot.handleFx([{ t: 'newuser', uid: u.id }]);
      if (p === 'pay/invoice' && req.method === 'POST') {
        const tier = body.tier; if (!core.TIERS[tier]) return json(400, { error: 'bad tier' });
        if (!db.settings.starsEnabled) return json(409, { error: 'stars off' });
        const T = core.TIERS[tier], amount = db.settings.stars[tier];
        const r = await tg('createInvoiceLink', { title: `MAISONAX · ${T.n}`, description: T.sub ? 'Подписка на 30 дней: аудит коммерческих договоров и документы по АПК' : 'Пакет документов и расчёты по вашему делу', payload: JSON.stringify({ uid: u.id, tier, src: 'app', n: rid().slice(0, 8) }), currency: 'XTR', prices: [{ label: T.n, amount }] });
        return r.ok ? json(200, { link: r.result, amount }) : json(502, { error: 'Не удалось создать счёт' });
      }
      if (p === 'pay/demo') return json(403, { error: 'Оплата проходит через Telegram Stars' });
      const r = core.handle(db, u, req.method, p, body);
      if (r.fx && r.fx.length) await bot.handleFx(r.fx);
      return json(r.s, r.j);
    });
  } catch (e) { console.error('[api]', e); return json(500, { error: 'Ошибка сервера' }); }
};
export const config = { path: '/api/*' };
