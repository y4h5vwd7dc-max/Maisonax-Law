/* MAISONAX · ИИ-юрист на Claude API (сервер).
   Режимы: консультация, правовая позиция, составление документов, выжимка, вопрос по документу,
   перевод, скан → текст, оценка коммерческих рисков. Ответ идёт потоком; источники из веб-поиска
   собираются в список. Ключ: ANTHROPIC_API_KEY. Без зависимостей (fetch из Node 18+). */
'use strict';
const ENV = process.env;
const API = (ENV.ANTHROPIC_API_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const KEY = () => ENV.ANTHROPIC_API_KEY || '';
const MODEL = () => ENV.AI_MODEL || 'claude-sonnet-5-5';
const MODEL_PRO = () => ENV.AI_MODEL_PRO || ENV.AI_MODEL || 'claude-opus-5-5';
const SEARCH_ON = () => (ENV.AI_WEB_SEARCH || 'on') !== 'off';

// ── режимы: стоимость в «вопросах» лимита, модель, длина ответа, поиск ──
const MODES = {
  consult: { w: 1, max: 4000, search: true },
  position: { w: 2, max: 9000, search: true, pro: true },
  draft: { w: 1, max: 8000, search: false },
  summary: { w: 1, max: 3500, search: false },
  chat: { w: 1, max: 4000, search: true },
  translate: { w: 2, max: 16000, search: false },
  ocr: { w: 2, max: 16000, search: false },
  risks: { w: 1, max: 6000, search: true },
};
const DOC_TYPES = {
  claim: 'досудебная претензия', complaint: 'жалоба в государственный орган или к финансовому уполномоченному', poa: 'доверенность',
  lawsuit: 'исковое заявление', letter: 'деловое письмо', reply: 'ответ на письмо или претензию', statement: 'заявление', contract: 'договор', other: 'юридический документ',
};
const LANGS = { ru: 'русском', en: 'английском', hy: 'армянском' };
const TR_TARGETS = { ru: 'русский', en: 'английский', hy: 'армянский', de: 'немецкий', fr: 'французский', zh: 'китайский (упрощённый)', es: 'испанский', it: 'итальянский', tr: 'турецкий', ar: 'арабский', fa: 'персидский', uk: 'украинский', ka: 'грузинский', kk: 'казахский', uz: 'узбекский' };

// официальные и судебные источники, в которых разрешён веб-поиск
const DOMAINS = {
  ru: ['pravo.gov.ru', 'publication.pravo.gov.ru', 'consultant.ru', 'garant.ru', 'vsrf.ru', 'ksrf.ru', 'sudact.ru', 'kad.arbitr.ru', 'cbr.ru', 'rospotrebnadzor.ru', 'fssp.gov.ru', 'nalog.gov.ru', 'finombudsman.ru', 'sudrf.ru', 'duma.gov.ru', 'government.ru'],
  am: ['arlis.am', 'datalex.am', 'court.am', 'concourt.am', 'cba.am', 'fsm.am', 'parliament.am', 'e-gov.am', 'moj.am', 'gov.am', 'cassationcourt.am'],
};

const AUD = {
  person: 'Собеседник — гражданин без юридического образования. Пиши простыми словами, термины поясняй в скобках, давай пошаговые действия, суммы и сроки.',
  lawyer: 'Собеседник — практикующий юрист. Пиши профессионально: точные реквизиты норм (статья, часть, пункт), процессуальные детали, позиции высших судов, контраргументы. Без упрощений.',
  business: 'Собеседник — руководитель или менеджер компании. Пиши кратко и по делу: вывод и решение сначала, затем риски в деньгах и сроках, затем обоснование.',
};

function todayRu() { const d = new Date(); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Yerevan' }); }

// ── системная инструкция ──
function system(o) {
  const cc = o.cc === 'am' ? 'am' : 'ru';
  const J = cc === 'am'
    ? 'Юрисдикция по умолчанию — Республика Армения: Конституция РА, Гражданский кодекс РА, Гражданский процессуальный кодекс РА, Трудовой кодекс РА, Закон РА «О защите прав потребителей», Закон РА «О потребительском кредитовании», нормативные акты ЦБ РА, практика Кассационного и Конституционного судов РА. Если вопрос явно касается другой страны — отвечай по её праву и прямо это укажи.'
    : 'Юрисдикция по умолчанию — Российская Федерация: Конституция РФ, ГК РФ, ГПК РФ, АПК РФ, КАС РФ, КоАП РФ, ТК РФ, НК РФ, Закон РФ «О защите прав потребителей», 353-ФЗ, 230-ФЗ, 152-ФЗ, акты ЦБ РФ, постановления Пленума и обзоры практики ВС РФ, позиции КС РФ. Если вопрос явно касается другой страны — отвечай по её праву и прямо это укажи.';
  const lang = LANGS[o.lang] || LANGS.ru;
  const base = [
    'Ты — MAISONAX, ИИ-юрист высокой квалификации. Специализация: гражданское, потребительское, договорное, кредитное, жилищное, трудовое, корпоративное право, споры и процесс.',
    `Сегодня ${todayRu()}. ${J}`,
    AUD[o.aud] || AUD.person,
    'ПРАВИЛА ТОЧНОСТИ (обязательны):',
    '1. Каждый правовой вывод опирай на конкретную норму с реквизитами: статья, часть/пункт, название и номер акта. Называй только нормы, в которых уверен; если не уверен в номере статьи — назови акт и предмет регулирования и прямо скажи, что номер нужно уточнить.',
    '2. Судебную практику приводи с реквизитами (постановление Пленума ВС РФ № и дата, обзор практики, определение с номером дела) только если уверен в них или нашёл их поиском. Никогда не придумывай номера дел, даты, цитаты и названия документов. Если подтверждения нет — опиши сложившийся подход без реквизитов и пометь: «реквизиты рекомендуется проверить».',
    '3. Учитывай редакции: если норма менялась или могла измениться после твоих данных, скажи об этом. Если пользовался поиском — опирайся на найденные актуальные тексты.',
    '4. Всегда проверяй и, если относится к делу, называй: срок исковой давности и иные сроки, обязательный досудебный порядок, подсудность, госпошлину или её отсутствие, бремя доказывания и нужные доказательства.',
    '5. Не обещай исход дела. Оценивай перспективы качественно (высокие / средние / низкие) и объясняй почему.',
    '6. Если фактов не хватает — сначала ответь по тому, что известно, затем задай не более трёх конкретных уточняющих вопросов.',
    '7. Не помогай в незаконном: подделка документов, уклонение от законных обязанностей, давление на свидетелей, обман контрагента. Предложи законный путь.',
    '8. Метки вида [ФИО-1], [ПАСПОРТ-2], [АДРЕС-1] — обезличенные данные. Сохраняй их в ответе как есть и не пытайся восстановить.',
    `ФОРМАТ: отвечай на ${lang} языке. Markdown: заголовки ##, списки, **выделение**. Таблицы не используй (кроме режима распознавания скана). Без вступлений вроде «Отличный вопрос» и без общих оговорок о том, что ты не адвокат — оговорка уже есть в интерфейсе.`,
  ];
  const M = {
    consult: 'РЕЖИМ: консультация. Структура: ## Коротко (2–3 предложения: прямой ответ); ## Что говорит закон (нормы с реквизитами); ## Судебная практика (если есть устойчивые позиции); ## Что делать (нумерованные шаги со сроками и адресатами); ## Документы и доказательства; ## Риски. Пропускай разделы, которые не относятся к вопросу.',
    position: 'РЕЖИМ: правовая позиция для юриста. Структура: ## Обстоятельства (как ты их понял); ## Правовой вопрос; ## Применимые нормы (смысл каждой нормы и как она применяется к фактам); ## Судебная практика (позиции ВС РФ / КС РФ или высших судов РА, с реквизитами — проверь поиском); ## Аргументы (пронумерованные, от сильного к слабому); ## Возражения второй стороны и ответы на них; ## Доказательства; ## Процессуальные действия (подсудность, сроки, госпошлина, обеспечительные меры); ## Вывод и оценка перспектив.',
    draft: 'РЕЖИМ: составление документа. Выдай готовый к отправке текст документа с соблюдением формы по праву юрисдикции: адресат и его реквизиты, заявитель, название документа, фактические обстоятельства, правовое обоснование со ссылками на нормы, требования (пронумерованные), сроки ответа, приложения, дата и подпись. Неизвестные данные — в квадратных скобках, например [ФИО], [адрес]. Документ начинай сразу, без предисловия. После документа добавь строку «---» и раздел ## Перед отправкой проверьте (2–4 пункта: способ отправки, срок, что приложить).',
    summary: 'РЕЖИМ: краткая выжимка документа. Структура: ## Суть (3 предложения); ## Вид документа и стороны; ## Ключевые условия (суммы, сроки, обязанности — со ссылкой на пункт документа); ## Риски и подводные камни (скрытые платежи, штрафы, односторонние права, автопролонгация, подсудность — с пунктом и нормой закона, которой условие противоречит, если противоречит); ## Что сделать. Опирайся только на текст документа; если чего-то в нём нет — так и скажи.',
    chat: 'РЕЖИМ: вопросы по загруженному документу. Отвечай по тексту документа и закону. Ссылайся на пункты документа («п. 4.2 договора»). Если ответа в документе нет — скажи об этом и ответь по закону. Не выдумывай условия, которых нет в документе.',
    translate: 'РЕЖИМ: юридический перевод. Переведи весь текст полностью и точно, сохраняя структуру, нумерацию, абзацы и форматирование. Используй официальную терминологию (например, «Гражданский кодекс Российской Федерации» → «Civil Code of the Russian Federation»). Имена и названия передавай принятой транслитерацией. Метки вида [ФИО-1] не переводи. Выдай только перевод — без комментариев, пояснений и заголовков от себя.',
    ocr: 'РЕЖИМ: распознавание скана. Перепиши весь текст документа точно как в оригинале, на языке оригинала, ничего не переводя и не исправляя по смыслу. Сохраняй структуру: заголовки (#), нумерацию пунктов, абзацы, списки; таблицы — в виде Markdown-таблиц. Подписи, печати и штампы помечай [Подпись], [Печать]. Неразборчивое — [неразборчиво]. Выдай только текст документа без комментариев.',
    risks: 'РЕЖИМ: оценка коммерческих и правовых рисков для бизнеса. Структура: ## Вывод (подписывать / подписывать с правками / не подписывать или что делать); ## Риски (для каждого: суть, вероятность — низкая/средняя/высокая, последствия в деньгах или сроках, правовое основание); ## Что изменить (конкретные формулировки пунктов для переговоров); ## Что запросить у контрагента; ## Следующие шаги.',
  };
  let s = base.join('\n') + '\n\n' + (M[o.mode] || M.consult);
  if (o.mode === 'draft') s += `\nВид документа: ${DOC_TYPES[o.docType] || DOC_TYPES.other}.`;
  if (o.mode === 'translate') s = M.translate + `\nЯзык перевода: ${TR_TARGETS[o.to] || TR_TARGETS.en}.` + '\nМетки вида [ФИО-1] сохраняй как есть.';
  if (o.mode === 'ocr') s = M.ocr;
  return s;
}

// ── сообщения: история диалога + документ (текст, PDF или изображение) в первом сообщении пользователя ──
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
function messages(o) {
  const hist = (Array.isArray(o.messages) ? o.messages : []).filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-16).map(m => ({ role: m.role, content: clip(m.content, 60000) }));
  while (hist.length && hist[0].role !== 'user') hist.shift();
  // роли должны чередоваться
  const out = []; for (const m of hist) { if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += '\n\n' + m.content; else out.push(Object.assign({}, m)); }
  if (!out.length || out[out.length - 1].role !== 'user') out.push({ role: 'user', content: o.mode === 'ocr' ? 'Распознай документ.' : o.mode === 'translate' ? 'Переведи документ.' : o.mode === 'summary' ? 'Сделай выжимку документа.' : 'Продолжай.' });
  const d = o.doc;
  if (d && (d.text || d.data)) {
    const first = out[0], blocks = [];
    if (d.data && /^application\/pdf$/.test(d.mime)) blocks.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: d.data }, title: clip(d.name || 'Документ', 200), cache_control: { type: 'ephemeral' } });
    else if (d.data && /^image\/(jpeg|png|webp|gif)$/.test(d.mime)) blocks.push({ type: 'image', source: { type: 'base64', media_type: d.mime, data: d.data }, cache_control: { type: 'ephemeral' } });
    else if (d.text) blocks.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: clip(d.text, 400000) }, title: clip(d.name || 'Документ', 200), cache_control: { type: 'ephemeral' } });
    blocks.push({ type: 'text', text: first.content });
    out[0] = { role: 'user', content: blocks };
  }
  return out;
}

function request(o) {
  const M = MODES[o.mode] || MODES.consult, cc = o.cc === 'am' ? 'am' : 'ru';
  const body = {
    model: M.pro ? MODEL_PRO() : MODEL(),
    max_tokens: M.max,
    system: [{ type: 'text', text: system(o), cache_control: { type: 'ephemeral' } }],
    messages: messages(o),
    stream: true,
  };
  if (M.search && SEARCH_ON() && o.search !== false) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: o.mode === 'position' ? 6 : 4, allowed_domains: DOMAINS[cc] }];
  return body;
}

// ── разбор потока SSE ──
async function* sse(res) {
  const dec = new TextDecoder(); let buf = '';
  for await (const ch of res.body) {
    buf += dec.decode(ch, { stream: true });
    let i; while ((i = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, i); buf = buf.slice(i + 2);
      const data = raw.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n');
      if (data) { try { yield JSON.parse(data); } catch (e) {} }
    }
  }
}

// запуск: onText(всё, что написано к этому моменту) вызывается по мере ответа; результат — { text, sources, usage }
async function run(o, onText) {
  if (!KEY()) throw Object.assign(new Error('ИИ не настроен: добавьте ANTHROPIC_API_KEY'), { code: 'nokey' });
  const body = request(o);
  let text = '', sources = new Map(), found = new Map(), usage = { in: 0, out: 0, search: 0 };
  for (let turn = 0; turn < 4; turn++) {
    const res = await fetch(API + '/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': KEY(), 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body) });
    if (!res.ok) {
      const j = await res.json().catch(() => ({})); const m = (j.error && j.error.message) || res.statusText;
      throw Object.assign(new Error(m), { code: res.status === 429 || res.status === 529 ? 'busy' : res.status === 400 ? 'bad' : 'api', status: res.status });
    }
    const blocks = []; let stop = null;
    for await (const ev of sse(res)) {
      if (ev.type === 'content_block_start') {
        const b = Object.assign({}, ev.content_block); if (b.type === 'server_tool_use') b._json = ''; blocks[ev.index] = b;
        if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) b.content.forEach(r => { if (r.url && !found.has(r.url)) found.set(r.url, r.title || r.url); });
        if (b.type === 'server_tool_use') usage.search++;
        if (b.type === 'text' && text && !/\n$/.test(text)) { /* новый текстовый блок после поиска */ }
      } else if (ev.type === 'content_block_delta') {
        const b = blocks[ev.index], d = ev.delta || {}; if (!b) continue;
        if (d.type === 'text_delta') { b.text = (b.text || '') + d.text; text += d.text; onText && onText(text); }
        else if (d.type === 'input_json_delta') b._json += d.partial_json || '';
        else if (d.type === 'citations_delta' && d.citation) { (b.citations = b.citations || []).push(d.citation); if (d.citation.url) sources.set(d.citation.url, d.citation.title || d.citation.url); }
      } else if (ev.type === 'content_block_stop') {
        const b = blocks[ev.index]; if (b && b.type === 'server_tool_use') { try { b.input = JSON.parse(b._json || '{}'); } catch (e) { b.input = {}; } delete b._json; }
      } else if (ev.type === 'message_start') { const u = ev.message && ev.message.usage; if (u) usage.in += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); }
      else if (ev.type === 'message_delta') { stop = ev.delta && ev.delta.stop_reason; if (ev.usage) usage.out += ev.usage.output_tokens || 0; }
      else if (ev.type === 'error') throw Object.assign(new Error((ev.error && ev.error.message) || 'Ошибка ИИ'), { code: ev.error && ev.error.type === 'overloaded_error' ? 'busy' : 'api' });
    }
    // долгий ход с поиском: API просит продолжить тем же содержимым
    if (stop === 'pause_turn') { body.messages = body.messages.concat([{ role: 'assistant', content: blocks.filter(Boolean) }]); continue; }
    if (stop === 'max_tokens') text += '\n\n…';
    break;
  }
  const src = [...sources].map(([url, title]) => ({ url, title }));
  if (!src.length) [...found].slice(0, 5).forEach(([url, title]) => src.push({ url, title, found: true }));
  return { text: text.trim(), sources: src.slice(0, 12), usage };
}

// ── Markdown → HTML для Telegram (b, i, code, a; заголовки — жирным) ──
function tgHtml(md) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => `<a href="${u.replace(/"/g, '&quot;')}">${t}</a>`);
  return String(md || '').split('\n').map(l => {
    let m;
    if ((m = /^#{1,6}\s+(.*)$/.exec(l))) return '<b>' + inl(m[1].replace(/\*\*/g, '')) + '</b>';
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) return '• ' + inl(m[1]);
    if (/^\s*-{3,}\s*$/.test(l)) return '— — —';
    if ((m = /^>\s?(.*)$/.exec(l))) return '<i>' + inl(m[1]) + '</i>';
    return inl(l);
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}
// длинный ответ — на части по абзацам, не разрывая теги
function chunks(html, n) {
  n = n || 3800; const out = []; let cur = '';
  for (const p of html.split('\n\n')) {
    if ((cur + '\n\n' + p).length > n && cur) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
    while (cur.length > n) { const cut = cur.lastIndexOf('\n', n) > n / 2 ? cur.lastIndexOf('\n', n) : n; out.push(cur.slice(0, cut)); cur = cur.slice(cut); }
  }
  if (cur) out.push(cur);
  // незакрытые теги в части — закрываем, чтобы Telegram принял сообщение
  return out.map(c => { const st = []; c.replace(/<(\/?)(b|i|code|a)\b[^>]*>/g, (m, cl, t) => { if (cl) { const k = st.lastIndexOf(t); if (k >= 0) st.splice(k, 1); } else st.push(t); return m; }); return c + st.reverse().map(t => `</${t}>`).join(''); });
}

// ── распознавание речи (необязательно): OPENAI_API_KEY → Whisper ──
const sttOn = () => !!ENV.OPENAI_API_KEY;
async function stt(buf, mime, lang) {
  if (!sttOn()) throw Object.assign(new Error('Распознавание речи не настроено'), { code: 'nostt' });
  const fd = new FormData(); const ext = /ogg/.test(mime) ? 'ogg' : /mp4|m4a|aac/.test(mime) ? 'm4a' : /mpeg|mp3/.test(mime) ? 'mp3' : /wav/.test(mime) ? 'wav' : 'webm';
  fd.append('file', new Blob([buf], { type: mime || 'audio/webm' }), 'voice.' + ext); fd.append('model', ENV.STT_MODEL || 'whisper-1');
  if (/^(ru|en|hy)$/.test(lang || '')) fd.append('language', lang);
  const r = await fetch((ENV.OPENAI_API_URL || 'https://api.openai.com').replace(/\/$/, '') + '/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + ENV.OPENAI_API_KEY }, body: fd });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'Не удалось распознать речь'), { code: 'stt' });
  return String(j.text || '').trim();
}

// проверка входа от клиента
function sanitize(b) {
  const mode = MODES[b.mode] ? b.mode : 'consult';
  const o = { mode, cc: b.cc === 'am' ? 'am' : 'ru', lang: /^(ru|en|hy)$/.test(b.lang) ? b.lang : 'ru', aud: AUD[b.aud] ? b.aud : 'person', docType: DOC_TYPES[b.docType] ? b.docType : 'other', to: TR_TARGETS[b.to] ? b.to : 'en', messages: Array.isArray(b.messages) ? b.messages.slice(-16) : [], search: b.search !== false };
  if (b.doc && typeof b.doc === 'object') {
    const d = b.doc, mime = String(d.mime || '');
    if (d.data && /^(application\/pdf|image\/(jpeg|png|webp|gif))$/.test(mime) && String(d.data).length < 6.5e6 && /^[A-Za-z0-9+/=]+$/.test(String(d.data).slice(0, 200))) o.doc = { mime, data: String(d.data), name: clip(d.name, 200) };
    else if (d.text) o.doc = { text: clip(d.text, 400000), name: clip(d.name, 200) };
  }
  const hasUser = o.messages.some(m => m && m.role === 'user' && String(m.content || '').trim());
  if (!hasUser && !o.doc) return null;
  if ((mode === 'ocr' || mode === 'translate' || mode === 'summary' || mode === 'chat') && !o.doc && !hasUser) return null;
  if (mode === 'ocr' && !(o.doc && o.doc.data)) return null;
  return o;
}

const ERR = { nokey: 'ИИ-юрист пока не подключён администратором.', busy: 'ИИ сейчас перегружен — повторите через минуту. Вопрос не списан.', bad: 'Запрос слишком большой или файл не читается. Попробуйте файл меньше или вставьте текст.', api: 'ИИ временно недоступен — повторите позже. Вопрос не списан.', nostt: 'Распознавание голоса не настроено.', stt: 'Не удалось распознать речь.' };
module.exports = { MODES, DOC_TYPES, TR_TARGETS, DOMAINS, system, messages, request, run, tgHtml, chunks, stt, sttOn, sanitize, ERR, on: () => !!KEY() };
