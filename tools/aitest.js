// Тесты ИИ-юриста без сети: поддельный Claude API на localhost. Запуск: node tools/aitest.js
'use strict';
const http = require('http'), assert = require('assert');
let ok = 0, bad = 0; const fails = [];
const t = async (name, fn) => { try { await fn(); ok++; } catch (e) { bad++; fails.push(name); console.log('✗', name, '\n   ', e.message); } };

const calls = [];
const sse = (res, evs) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const e of evs) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`); res.end(); };
const mock = http.createServer((req, res) => {
  let b = ''; req.on('data', d => b += d); req.on('end', () => {
    const body = JSON.parse(b || '{}'); calls.push({ body, headers: req.headers });
    const last = JSON.stringify(body.messages[body.messages.length - 1]);
    if (/BUSY/.test(last)) { res.writeHead(529, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })); }
    if (/PAUSE/.test(last) && body.messages[body.messages.length - 1].role === 'user') {
      return sse(res, [{ type: 'message_start', message: { usage: { input_tokens: 10 } } },
        { type: 'content_block_start', index: 0, content_block: { type: 'server_tool_use', id: 'srv1', name: 'web_search', input: {} } },
        { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"query":"ст. 16 ЗоЗПП"}' } },
        { type: 'content_block_stop', index: 0 },
        { type: 'content_block_start', index: 1, content_block: { type: 'web_search_tool_result', tool_use_id: 'srv1', content: [{ type: 'web_search_result', url: 'https://www.consultant.ru/doc1', title: 'ЗоЗПП ст. 16' }] } },
        { type: 'content_block_stop', index: 1 },
        { type: 'message_delta', delta: { stop_reason: 'pause_turn' }, usage: { output_tokens: 5 } }, { type: 'message_stop' }]);
    }
    const txt = ['## Коротко\n', 'Навязанная страховка ', 'возвращается. **Ст. 16** ЗоЗПП.'];
    sse(res, [{ type: 'message_start', message: { usage: { input_tokens: 100, cache_read_input_tokens: 50 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      ...txt.map(x => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: x } })),
      { type: 'content_block_delta', index: 0, delta: { type: 'citations_delta', citation: { type: 'web_search_result_location', url: 'https://www.consultant.ru/doc1', title: 'ЗоЗПП ст. 16', cited_text: '…' } } },
      { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 42 } }, { type: 'message_stop' }]);
  });
});

(async () => {
  await new Promise(r => mock.listen(0, r));
  process.env.ANTHROPIC_API_URL = 'http://127.0.0.1:' + mock.address().port;
  process.env.ANTHROPIC_API_KEY = 'test-key';
  const ai = require('../src/ai.js'), core = require('../src/core.js'), { createJobs } = require('../src/aijob.js');

  await t('sanitize: пустой запрос отклоняется, режимы и поля чистятся', () => {
    assert.equal(ai.sanitize({ mode: 'consult', messages: [] }), null);
    const o = ai.sanitize({ mode: 'hack', cc: 'xx', lang: 'de', aud: 'root', messages: [{ role: 'user', content: 'Вопрос' }, { role: 'system', content: 'x' }] });
    assert.equal(o.mode, 'consult'); assert.equal(o.cc, 'ru'); assert.equal(o.lang, 'ru'); assert.equal(o.aud, 'person');
    assert.equal(ai.sanitize({ mode: 'ocr', messages: [{ role: 'user', content: 'x' }] }), null, 'скан без файла');
    assert.ok(ai.sanitize({ mode: 'summary', doc: { text: 'Договор' } }));
    assert.equal(ai.sanitize({ mode: 'ocr', doc: { mime: 'image/png', data: '<script>' } }), null, 'мусор вместо base64');
  });
  await t('запрос: системная инструкция, право РА, поиск по официальным сайтам', () => {
    const r = ai.request(ai.sanitize({ mode: 'consult', cc: 'am', lang: 'hy', aud: 'lawyer', messages: [{ role: 'user', content: 'Вопрос' }] }));
    const sys = r.system[0].text;
    assert.ok(/Республика Армения/.test(sys) && /Никогда не придумывай номера дел/.test(sys) && /армянском/.test(sys) && /практикующий юрист/.test(sys));
    assert.equal(r.tools[0].type, 'web_search_20250305'); assert.ok(r.tools[0].allowed_domains.includes('arlis.am')); assert.ok(!r.tools[0].allowed_domains.includes('consultant.ru'));
    assert.equal(r.stream, true); assert.equal(r.system[0].cache_control.type, 'ephemeral');
  });
  await t('запрос: позиция — сильная модель; выжимка — без поиска; перевод — только перевод', () => {
    const p = ai.request(ai.sanitize({ mode: 'position', messages: [{ role: 'user', content: 'x' }] }));
    assert.equal(p.model, 'claude-opus-5-5'); assert.ok(/Возражения второй стороны/.test(p.system[0].text));
    const s = ai.request(ai.sanitize({ mode: 'summary', doc: { text: 'Договор займа', name: 'd.txt' } }));
    assert.equal(s.tools, undefined); assert.equal(s.messages[0].content[0].type, 'document'); assert.equal(s.messages[0].content[0].source.type, 'text');
    const tr = ai.request(ai.sanitize({ mode: 'translate', to: 'hy', doc: { text: 'Текст' } }));
    assert.ok(/армянский/.test(tr.system[0].text) && /только перевод/.test(tr.system[0].text));
  });
  await t('запрос: PDF и фото уходят файлом, история чередуется, первая реплика — пользователя', () => {
    const r = ai.request(ai.sanitize({ mode: 'chat', doc: { mime: 'application/pdf', data: 'JVBERi0xLjQK', name: 'a.pdf' }, messages: [{ role: 'assistant', content: 'привет' }, { role: 'user', content: 'Вопрос 1' }, { role: 'user', content: 'ещё' }, { role: 'assistant', content: 'Ответ' }, { role: 'user', content: 'Вопрос 2' }] }));
    assert.equal(r.messages[0].role, 'user'); assert.equal(r.messages[0].content[0].type, 'document'); assert.equal(r.messages[0].content[0].source.media_type, 'application/pdf');
    assert.equal(r.messages[0].content[1].text, 'Вопрос 1\n\nещё'); assert.deepEqual(r.messages.map(m => m.role), ['user', 'assistant', 'user']);
    const im = ai.request(ai.sanitize({ mode: 'ocr', doc: { mime: 'image/jpeg', data: '/9j/4AAQ' } }));
    assert.equal(im.messages[0].content[0].type, 'image'); assert.equal(im.messages[0].content[1].text, 'Распознай документ.');
  });
  await t('поток: текст собирается по частям, источники из цитат', async () => {
    const seen = []; const r = await ai.run(ai.sanitize({ mode: 'consult', messages: [{ role: 'user', content: 'Страховка' }] }), x => seen.push(x));
    assert.equal(r.text, '## Коротко\nНавязанная страховка возвращается. **Ст. 16** ЗоЗПП.'); assert.ok(seen.length >= 3);
    assert.deepEqual(r.sources, [{ url: 'https://www.consultant.ru/doc1', title: 'ЗоЗПП ст. 16' }]);
    assert.equal(calls[calls.length - 1].headers['x-api-key'], 'test-key'); assert.equal(calls[calls.length - 1].headers['anthropic-version'], '2023-06-01');
  });
  await t('pause_turn: ход с поиском продолжается тем же содержимым', async () => {
    const n0 = calls.length; const r = await ai.run(ai.sanitize({ mode: 'consult', messages: [{ role: 'user', content: 'PAUSE вопрос' }] }));
    assert.equal(calls.length - n0, 2); const second = calls[calls.length - 1].body.messages;
    assert.equal(second[second.length - 1].role, 'assistant'); assert.equal(second[second.length - 1].content[0].type, 'server_tool_use'); assert.deepEqual(second[second.length - 1].content[0].input, { query: 'ст. 16 ЗоЗПП' });
    assert.ok(!('_json' in second[second.length - 1].content[0])); assert.ok(r.text.length > 10); assert.equal(r.usage.search, 1);
  });
  await t('перегрузка API — код busy', async () => {
    await assert.rejects(ai.run(ai.sanitize({ mode: 'consult', messages: [{ role: 'user', content: 'BUSY' }] })), e => e.code === 'busy');
  });
  await t('Markdown → HTML Telegram: экранирование, жирный, списки, ссылки', () => {
    const h = ai.tgHtml('## Итог\n- пункт **важно**\n<script>x</script> & [КонсультантПлюс](https://consultant.ru/a)\n[плохо](javascript:alert(1))');
    assert.ok(h.includes('<b>Итог</b>') && h.includes('• пункт <b>важно</b>') && h.includes('&lt;script&gt;') && h.includes('&amp;') && h.includes('<a href="https://consultant.ru/a">КонсультантПлюс</a>'));
    assert.ok(!/href="javascript/.test(h));
  });
  await t('длинный ответ: части ≤ 3800 и все теги закрыты', () => {
    const md = Array.from({ length: 60 }, (_, i) => `## Раздел ${i}\n**Жирный текст ${i}** ` + 'слово '.repeat(40)).join('\n\n');
    const parts = ai.chunks(ai.tgHtml(md)); assert.ok(parts.length > 1);
    parts.forEach(p => { assert.ok(p.length <= 3900); assert.equal((p.match(/<b>/g) || []).length, (p.match(/<\/b>/g) || []).length); });
  });

  // задания: лимит, фон, опрос, возврат при сбое
  const db = core.initDb({}); const u = core.upsertUser(db, { id: 42, first_name: 'Анна' }, [], []);
  const mem = new Map(), sent = [];
  let J;
  const mk = () => createJobs({ core, tg: async (m, b) => { sent.push([m, b]); return { ok: true }; }, store: { get: async k => mem.get(k) || null, set: async (k, v) => mem.set(k, v), del: async k => mem.delete(k) }, mutate: async (uid, fn) => fn(db, db.users[uid]), dispatch: async id => { setImmediate(() => J.process(id)); } });
  J = mk();
  const wait = async id => { for (let i = 0; i < 50; i++) { const r = await J.poll('42', id); if (r.j.done) return r; await new Promise(x => setTimeout(x, 20)); } throw new Error('timeout'); };
  await t('задание: списание, ответ, источники', async () => {
    const r = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'Вопрос' }] }); assert.equal(r.s, 200); assert.equal(r.j.quota.left, 2);
    const d = await wait(r.j.id); assert.ok(d.j.text.includes('Навязанная')); assert.equal(d.j.sources.length, 1); assert.equal(d.j.error, '');
    assert.equal((await J.poll('99', r.j.id)).s, 404, 'чужой ответ не отдаётся');
  });
  await t('задание: сбой ИИ — лимит возвращается', async () => {
    const before = core.aiQuota(db, u).left; const r = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'BUSY' }] });
    const d = await wait(r.j.id); assert.ok(/перегружен/.test(d.j.error)); assert.equal(core.aiQuota(db, u).left, before);
  });
  await t('задание: лимит исчерпан — 429, позиция стоит 2', async () => {
    const r0 = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'x' }] }); assert.equal(r0.s, 200); assert.equal(r0.j.quota.left, 1); await wait(r0.j.id);
    const r1 = await J.start('42', { mode: 'position', messages: [{ role: 'user', content: 'x' }] }); assert.equal(r1.s, 429); assert.equal(r1.j.code, 'limit');
    const r2 = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'x' }] }); assert.equal(r2.s, 200); await wait(r2.j.id);
    const r3 = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'x' }] }); assert.equal(r3.s, 429);
  });
  await t('задание из бота: ответ уходит в чат HTML-сообщением', async () => {
    u.role = 'admin'; sent.length = 0;
    const r = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'Вопрос' }] }, 42); await wait(r.j.id);
    const msg = sent.find(x => x[0] === 'sendMessage'); assert.ok(msg && msg[1].parse_mode === 'HTML' && /<b>Коротко<\/b>/.test(msg[1].text) && /Источники/.test(msg[1].text));
    assert.ok(sent.some(x => x[0] === 'sendChatAction'));
  });
  await t('без ключа — понятная ошибка, лимит не списан', async () => {
    const k = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY; u.role = 'user';
    const before = core.aiQuota(db, u).used; const r = await J.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'x' }] });
    process.env.ANTHROPIC_API_KEY = k; assert.equal(r.s, 503); assert.equal(core.aiQuota(db, u).used, before);
  });
  await t('зависшее задание (фон не стартовал) — сбой и возврат', async () => {
    const J2 = createJobs({ core, tg: async () => ({ ok: true }), store: { get: async k => mem.get(k) || null, set: async (k, v) => mem.set(k, v), del: async k => mem.delete(k) }, mutate: async (uid, fn) => fn(db, db.users[uid]), dispatch: async () => {} });
    u.role = 'admin'; const r = await J2.start('42', { mode: 'consult', messages: [{ role: 'user', content: 'x' }] });
    const o = mem.get('ai-out-' + r.j.id); o.at -= 100e3; mem.set('ai-out-' + r.j.id, o);
    const p = await J2.poll('42', r.j.id); assert.equal(p.j.done, true); assert.ok(p.j.error); u.role = 'user';
  });

  mock.close();
  console.log(bad ? `\nОшибок: ${bad} из ${ok + bad}` : `Всё в порядке: ${ok} проверок ИИ-юриста`);
  process.exit(bad ? 1 : 0);
})();
