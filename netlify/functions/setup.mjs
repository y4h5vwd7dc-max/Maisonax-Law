// MAISONAX · подключение бота: откройте https://ваш-сайт/setup один раз после настройки переменных
import * as RT from '../lib/runtime.mjs';
import { BOT_TOKEN, SECRET, ADMIN_IDS, tg, withDb, botFor, text } from '../lib/runtime.mjs';
const page = (ok, title, lines) => text(200, `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MAISONAX · подключение</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#080C17;color:#EDE7D9;font:15px/1.55 -apple-system,system-ui,sans-serif}main{width:min(92vw,460px);padding:28px 24px;border-radius:22px;background:#111725;border:1px solid #ffffff14}
h1{margin:0 0 6px;font-size:21px}.s{display:inline-block;margin-bottom:14px;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:600;background:${ok ? '#4CC38A22;color:#4CC38A' : '#F26D6D22;color:#F26D6D'}}li{margin:6px 0;color:#B9B2A3}b{color:#EDE7D9}code{color:#D4AF37}</style></head>
<body><main><span class="s">${ok ? 'Готово' : 'Нужно действие'}</span><h1>${title}</h1><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul></main></body></html>`, 'text/html; charset=utf-8');
export default async (req) => {
  RT.useOrigin(req); const SITE = RT.SITE;
  if (!BOT_TOKEN) return page(false, 'Не задан BOT_TOKEN', ['Netlify → Site configuration → Environment variables → добавьте <code>BOT_TOKEN</code> (токен от @BotFather).', 'Затем Deploys → Trigger deploy → Deploy site и снова откройте эту страницу.']);
  if (!/^https:\/\//.test(SITE)) return page(false, 'Не определён адрес сайта', ['Добавьте переменную <code>WEBAPP_URL</code> — адрес сайта вида https://имя.netlify.app.']);
  const me = await tg('getMe');
  if (!me.ok) return page(false, 'Токен не подошёл', ['Проверьте <code>BOT_TOKEN</code>: скопируйте его заново из @BotFather без пробелов.', 'Ответ Telegram: ' + String(me.description || '').replace(/[<>&]/g, '')]);
  const name = me.result.username;
  await withDb(async db => { db.bot = db.bot || {}; db.bot.name = name; db.bot.site = SITE; await botFor(db).setup(name); });
  const wh = await tg('setWebhook', { url: SITE + '/tg/webhook', secret_token: SECRET, allowed_updates: ['message', 'callback_query', 'pre_checkout_query'], drop_pending_updates: false });
  return page(wh.ok, wh.ok ? `Бот @${name} подключён` : 'Вебхук не установлен', wh.ok ? [
    `Мини-приложение: <b>${SITE}</b> — кнопка «MAISONAX» уже добавлена в меню бота.`,
    ADMIN_IDS.length ? `Администраторы: <b>${ADMIN_IDS.join(', ')}</b> — откройте бота и нажмите /start.` : 'Добавьте переменную <code>ADMIN_IDS</code> с вашим Telegram ID (узнать — у @userinfobot) и откройте /setup ещё раз.',
    `Откройте <a style="color:#D4AF37" href="https://t.me/${name}">t.me/${name}</a> и нажмите «Старт».`,
  ] : ['Ответ Telegram: ' + String(wh.description || '').replace(/[<>&]/g, '')]);
};
export const config = { path: '/setup' };
