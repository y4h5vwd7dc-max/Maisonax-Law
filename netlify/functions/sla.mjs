// MAISONAX · каждые 5 минут: напоминания команде о долгом ожидании, резервная копия, уборка временных файлов
import { BOT_TOKEN, core, withDb, botFor, store } from '../lib/runtime.mjs';
export default async () => {
  if (!BOT_TOKEN) return;
  await withDb(async db => { const fx = core.slaTick(db); if (fx.length) await botFor(db).handleFx(fx); });
  const st = await store(), day = new Date().toISOString().slice(0, 10);
  if (!(await st.get('backup-' + day))) { const db = await st.get('db'); if (db) await st.set('backup-' + day, db); }
  const backups = (await st.list('backup-')).sort(); for (const k of backups.slice(0, -14)) await st.del(k);
  // ответы ИИ храним сутки
  for (const k of (await st.list('ai-out-')).slice(0, 200)) { const j = await st.get(k); if (!j || Date.now() - (j.at || 0) > 24 * 3600e3) await st.del(k); }
  for (const k of await st.list('f-')) { const f = await st.get(k); if (!f || f.exp < Date.now()) await st.del(k); }
};
export const config = { schedule: '*/5 * * * *' };
