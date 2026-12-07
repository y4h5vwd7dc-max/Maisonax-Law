// MAISONAX · рассылка в фоне (до 15 минут): база читается снимком, итог записывается отдельно
import { SECRET, readDb, withDb, botFor } from '../lib/runtime.mjs';
export default async (req) => {
  if (req.headers.get('x-mx-key') !== SECRET) return;
  const { bid, ids } = await req.json().catch(() => ({}));
  if (!bid || !Array.isArray(ids)) return;
  const snap = await readDb(), bot = botFor(snap);
  await bot.runBroadcast(bid, ids);
  const sb = snap.broadcasts.find(x => x.id === bid), gone = Object.values(snap.users).filter(u => u.tgGone).map(u => u.id);
  await withDb(async db => {
    const b = db.broadcasts.find(x => x.id === bid); if (b && sb) { b.delivered = sb.delivered; b.doneAt = sb.doneAt; }
    gone.forEach(id => { if (db.users[id]) db.users[id].tgGone = true; });
  });
};
