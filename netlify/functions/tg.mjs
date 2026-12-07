// MAISONAX · вебхук Telegram: сюда Telegram присылает сообщения боту
import { useOrigin, BOT_TOKEN, SECRET, withDb, botFor, json } from '../lib/runtime.mjs';
export default async (req) => {
  useOrigin(req);
  if (req.method !== 'POST' || !BOT_TOKEN || req.headers.get('x-telegram-bot-api-secret-token') !== SECRET) return json(403, { ok: false });
  let up = null; try { up = await req.json(); } catch (e) { return json(200, { ok: true }); }
  try {
    await withDb(async db => {
      db.bot = db.bot || {}; db.bot.ups = db.bot.ups || [];
      if (up.update_id && db.bot.ups.includes(up.update_id)) return; // Telegram может прислать одно и то же обновление повторно
      if (up.update_id) { db.bot.ups.push(up.update_id); if (db.bot.ups.length > 200) db.bot.ups = db.bot.ups.slice(-200); }
      await botFor(db).onUpdate(up);
    });
  } catch (e) { console.error('[tg]', e); }
  return json(200, { ok: true });
};
export const config = { path: '/tg/webhook' };
