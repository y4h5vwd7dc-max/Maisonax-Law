// Тест фирменных эмодзи бота на поддельном Telegram: node tools/emojitest.js
const assert = require('assert'); const core = require('../src/core.js'), createBot = require('../bot.js');
const run = async (opts) => {
  const db = core.initDb({}); const sent = [];
  const tg = async (m, b) => {
    sent.push([m, JSON.parse(JSON.stringify(b || {}))]);
    if (m === 'getStickerSet') return { ok: true, result: { title: 'Telegram Android Icons', stickers: [{ emoji: '⚖️', custom_emoji_id: '111' }, { emoji: '✅', custom_emoji_id: '222' }, { emoji: '👤', custom_emoji_id: '333' }, { emoji: '1️⃣', custom_emoji_id: '444' }] } };
    if (opts.reject && /tg-emoji|custom_emoji|icon_custom/.test(JSON.stringify(b))) return { ok: false, description: 'Bad Request: custom emoji are not allowed' };
    if (m === 'sendRichMessage' && opts.noRich) return { ok: false, description: 'method not found' };
    return { ok: true, result: { message_id: sent.length } };
  };
  const bot = createBot({ db: () => db, core, tg, save: () => {}, WEBAPP_URL: 'https://x.app', ADMIN_IDS: [], SUPPORT_IDS: [] });
  await bot.onUpdate({ update_id: 1, message: { message_id: 1, from: { id: 5, first_name: 'A', language_code: 'ru' }, chat: { id: 5, type: 'private' }, date: 1, text: '/start' } });
  return { sent, db };
};
(async () => {
  let r = await run({});
  const rich = r.sent.find(x => x[0] === 'sendRichMessage'); const js = JSON.stringify(rich ? rich[1] : r.sent);
  assert.ok(r.sent[0][0] === 'getStickerSet', 'набор загружается');
  assert.ok(/"type":"custom_emoji","custom_emoji_id":"111","alternative_text":"⚖️"/.test(js), 'значок в rich-тексте');
  const kbMsg = r.sent.find(x => x[1].reply_markup && x[1].reply_markup.keyboard); 
  if (kbMsg) assert.ok(JSON.stringify(kbMsg[1].reply_markup).includes('icon_custom_emoji_id'), 'значок на кнопке');
  r = await run({ noRich: true });
  const leg = r.sent.filter(x => x[0] === 'sendMessage' && /tg-emoji/.test(x[1].text || '')); assert.ok(leg.length, 'значок в HTML');
  assert.ok(/<tg-emoji emoji-id="111">⚖️<\/tg-emoji>/.test(leg[0][1].text), 'формат tg-emoji');
  r = await run({ reject: true, noRich: true });
  const okPlain = r.sent.filter(x => x[0] === 'sendMessage' && !/tg-emoji/.test(x[1].text || '')); assert.ok(okPlain.length, 'при отказе уходит обычный текст');
  assert.ok(r.db.bot.emo.off, 'значки выключаются на сутки');
  console.log('Всё в порядке: фирменные эмодзи бота');
})().catch(e => { console.error('✗', e.message); process.exit(1); });
