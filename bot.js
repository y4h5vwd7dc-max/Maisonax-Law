/* MAISONAX · бот Telegram: оформленные сообщения (HTML), кнопки внутри сообщений, живой чат с оператором.
   Клиент: /start, /operator, /endchat, /tickets, /help, /lang + быстрое меню.
   Команда: карточки обращений с кнопками «Взять / Передать / Закрыть / Отвечать здесь», ответ reply на карточку,
   /queue (очередь), /stats (сводка), /shift (смена), /leave (выйти из режима ответа). */
'use strict';
module.exports = function createBot(o) {
  const { core, save, WEBAPP_URL } = o;
  const tgRaw = o.tg;

  /* ───────── фирменные эмодзи: набор t.me/addemoji/TgAndroidIcons ─────────
     Обычные эмодзи в текстах и кнопках бота заменяются значками из набора (по полю emoji каждого значка).
     Telegram показывает их, если у владельца бота есть Telegram Premium (Bot API 9.4); иначе остаются обычные эмодзи. */
  const EMO_SET = o.EMOJI_SET || process.env.EMOJI_SET || 'TgAndroidIcons';
  const EMO_ON = (process.env.CUSTOM_EMOJI || 'on') !== 'off';
  const emoS = () => { const D = db(); D.bot = D.bot || {}; return (D.bot.emo = D.bot.emo || {}); };
  const cps = e => Array.from(String(e).replace(/\uFE0F/g, ''));
  let emoRe = null, emoKey = '';
  async function emoLoad(force) {
    const E = emoS();
    if (!force && E.at && Date.now() - E.at < 7 * 864e5) return E;
    const r = await tgRaw('getStickerSet', { name: EMO_SET }).catch(() => null);
    E.at = Date.now();
    if (r && r.ok) { const map = {}; for (const st of (r.result && r.result.stickers) || []) { const k = st.emoji && cps(st.emoji).join(''); if (k && st.custom_emoji_id && !map[k]) map[k] = st.custom_emoji_id; } E.map = map; E.title = r.result.title; E.err = ''; }
    else E.err = (r && r.description) || 'нет ответа';
    save(); return E;
  }
  function emoReady() {
    if (!EMO_ON) return null; const E = emoS(); if (!E.map || !Object.keys(E.map).length) return null;
    if (E.off && Date.now() - E.off < 864e5) return null; // Telegram отказал — сутки шлём обычные эмодзи, потом пробуем снова
    const key = Object.keys(E.map).join('|'); if (key !== emoKey) {
      emoKey = key; const keys = Object.keys(E.map).sort((a, b) => b.length - a.length);
      emoRe = new RegExp(keys.map(k => Array.from(k).map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\uFE0F?') + '\uFE0F?').join('|'), 'gu');
    }
    return E.map;
  }
  const emoId = (map, e) => map[cps(e).join('')];
  // HTML: эмодзи вне тегов и не внутри <code>/<pre>/<a> → <tg-emoji>
  function emoHtml(html, map) {
    let skip = 0;
    return String(html).split(/(<[^>]+>)/).map(part => {
      if (/^</.test(part)) { if (/^<(code|pre|a)\b/i.test(part)) skip++; else if (/^<\/(code|pre|a)>/i.test(part) && skip) skip--; return part; }
      return skip ? part : part.replace(emoRe, e => { const id = emoId(map, e); return id ? `<tg-emoji emoji-id="${id}">${e}</tg-emoji>` : e; });
    }).join('');
  }
  // RichText: строка → массив строк и значков
  function emoRT(v, map) {
    if (typeof v === 'string') { const out = []; let last = 0; v.replace(emoRe, (e, i) => { const id = emoId(map, e); if (!id) return e; if (i > last) out.push(v.slice(last, i)); out.push({ type: 'custom_emoji', custom_emoji_id: id, alternative_text: e }); last = i + e.length; return e; }); if (!out.length) return v; if (last < v.length) out.push(v.slice(last)); return out; }
    if (Array.isArray(v)) return [].concat(...v.map(x => { const y = emoRT(x, map); return Array.isArray(y) && typeof x === 'string' ? y : [y]; }));
    if (v && typeof v === 'object' && v.type !== 'code' && v.type !== 'pre' && v.type !== 'custom_emoji' && 'text' in v) return Object.assign({}, v, { text: emoRT(v.text, map) });
    return v;
  }
  function emoBlocks(x, map) {
    if (Array.isArray(x)) return x.map(y => emoBlocks(y, map));
    if (!x || typeof x !== 'object') return x;
    const o2 = {}; for (const k of Object.keys(x)) o2[k] = k === 'text' ? emoRT(x[k], map) : emoBlocks(x[k], map); return o2;
  }
  // кнопки клавиатур: значок из набора вместо эмодзи в начале подписи
  function emoKb(m, map) {
    const fix = b => { if (!b || typeof b.text !== 'string' || b.icon_custom_emoji_id) return b; emoRe.lastIndex = 0; const mm = emoRe.exec(b.text); emoRe.lastIndex = 0; if (!mm || mm.index !== 0) return b; const id = emoId(map, mm[0]); if (!id) return b; const t = b.text.slice(mm[0].length).trim(); return t ? Object.assign({}, b, { text: t, icon_custom_emoji_id: id }) : b; };
    if (m && m.inline_keyboard) return Object.assign({}, m, { inline_keyboard: m.inline_keyboard.map(r => r.map(fix)) });
    if (m && m.keyboard) return Object.assign({}, m, { keyboard: m.keyboard.map(r => r.map(b => typeof b === 'string' ? b : fix(b))) });
    return m;
  }
  const EMO_METHODS = { sendMessage: 1, editMessageText: 1, sendRichMessage: 1, sendPhoto: 1, sendDocument: 1, editMessageReplyMarkup: 1, editMessageCaption: 1 };
  async function tg(method, body) {
    const map = EMO_METHODS[method] && body ? emoReady() : null;
    if (!map) return tgRaw(method, body);
    const b2 = Object.assign({}, body);
    if (typeof b2.text === 'string' && b2.parse_mode === 'HTML') b2.text = emoHtml(b2.text, map);
    if (typeof b2.caption === 'string' && b2.parse_mode === 'HTML') b2.caption = emoHtml(b2.caption, map);
    if (b2.rich_message) b2.rich_message = emoBlocks(b2.rich_message, map);
    if (b2.reply_markup) b2.reply_markup = emoKb(b2.reply_markup, map);
    const r = await tgRaw(method, b2);
    if (r && r.ok) return r;
    const plain = await tgRaw(method, body); // без значков
    if (plain && plain.ok) { const E = emoS(); E.off = Date.now(); E.offWhy = String((r && r.description) || '').slice(0, 160); save(); console.warn('[emoji] Telegram не принял значки набора:', E.offWhy); }
    return plain;
  }
  const db = () => o.db();
  const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const quote = s => `<blockquote>${esc(String(s).slice(0, 700))}</blockquote>`;
  const fmtN = n => Math.round(n || 0).toLocaleString('ru-RU');
  const LG = u => { const l = String((u && u.lang) || 'ru').toLowerCase(); return /^hy/.test(l) ? 'hy' : /^en/.test(l) ? 'en' : 'ru'; };
  const https = /^https:\/\//.test(WEBAPP_URL || '');

  // ───────── тексты клиента ─────────
  const T = {
    ru: {
      welcome: '⚖️ <b>MAISONAX</b> — проверка договоров\n\nНайду незаконные условия, посчитаю, сколько можно вернуть, и подготовлю документы — по праву 🇷🇺 России и 🇦🇲 Армении.\n\n<b>Что вы получите</b>\n🔍 Аудит договора за минуту — бесплатно\n💰 Сумму к возврату: переплата, неустойка, штраф 50%\n📄 8 готовых документов: претензия, жалобы, иск\n👤 Живого оператора, если нужен человек\n\nНажмите «Проверить договор» 👇',
      help: '❓ <b>Как пользоваться MAISONAX</b>\n\n1️⃣ Откройте приложение и выберите тип договора\n2️⃣ Вставьте текст или загрузите файл — диагноз бесплатный\n3️⃣ Получите отчёт: нарушения со ссылками на закон и сумму к возврату\n4️⃣ Откройте пакет документов: претензия, жалобы, иск\n\n<b>Команды</b>\n/start — главное меню\n/check — проверить договор\n/ask — вопрос ИИ-юристу\n/pricing — тарифы и оплата\n/faq — частые вопросы\n/operator — позвать оператора\n/endchat — завершить диалог\n/tickets — мои обращения\n/invite — пригласить друга\n/lang — язык\n\n<i>Справочный сервис, не заменяет юриста.</i>',
      menu_on: 'Быстрое меню включено 👇', kb_ph: 'Напишите вопрос или выберите действие',
      b_open: '🚀 Открыть MAISONAX', b_check: '🔍 Проверить договор', b_price: '💎 Тарифы', b_op: '👤 Оператор', b_help: '❓ Помощь', b_lang: '🌐 Язык', b_tickets: '🧾 Мои обращения',
      call_ok: '✅ <b>Оператор вызван</b> · #T{num}\n\nПишите прямо сюда — сообщения сразу уйдут оператору, ответ придёт в этот чат.',
      call_hint: '<i>Завершить диалог: /endchat</i>',
      have_open: '💬 Диалог <b>#T{num}</b> уже открыт — просто пишите сюда.\n<i>Завершить: /endchat</i>',
      no_open: 'Открытого диалога нет.\nПозвать оператора: /operator',
      connected: '🎧 <b>Подключился оператор {n}</b>\nТеперь вы общаетесь с живым человеком.',
      switched: '↪ <b>Диалог передан оператору {n}</b>\nОн уже видит всю переписку.',
      op_says: '👤 <b>{n}</b> · поддержка MAISONAX\n\n{text}',
      closed: '✅ <b>Диалог завершён</b> · #T{num}\n\nСпасибо, что обратились в MAISONAX!',
      rate_ask: '⭐ Оцените, пожалуйста, работу поддержки:',
      rate_thanks: '💛 Спасибо за оценку: {stars}', rate_skip: 'Хорошо, без оценки. Хорошего дня!',
      ask_send: '💬 <b>Передать это сообщение оператору?</b>\n{q}\nОператор ответит прямо в этот чат.',
      b_send: '👤 Отправить оператору', b_end: '✖ Завершить диалог', b_inapp: '📱 Открыть в приложении', b_reply_app: '💬 Открыть чат', b_skip: 'Пропустить',
      tickets_h: '🧾 <b>Мои обращения</b>', tickets_none: 'Обращений пока нет.\nПозвать оператора: /operator', tickets_all: '📱 Все обращения',
      st_waiting: '🟡 ждёт оператора', st_active: '🟢 оператор {n}', st_closed: '⚪ закрыто',
      lang_pick: '🌐 <b>Выберите язык</b>', lang_ok: '✅ Язык: Русский',
      text_only: 'Пока доставляется только текст — опишите вопрос сообщением.', too_fast: 'Слишком часто. Подождите немного.',
      blocked: 'Доступ ограничен администратором.',
      pay_ok: '💎 <b>Оплата прошла</b>\n\nТариф: <b>{tier}</b>\nСумма: <b>{sum}</b>\n\nДокументы и расчёты открыты — вернитесь в приложение.',
      grant: '🎁 <b>Вам открыт доступ</b>\n\nТариф «<b>{tier}</b>» на <b>{days} дн.</b>\nВсё уже работает в приложении.',
      refund: '↩️ <b>Возврат платежа #{id}</b>\n\n{sum} возвращены. Доступ по этому платежу отключён.',
      news: '📣 <b>{title}</b>\n\n{text}', news_t: 'Новости MAISONAX', unsub: '🔕 Отписаться от новостей',
      unsub_ok: '🔕 Вы отписались от новостей. Включить снова можно в меню приложения.',
      off_hours: '🌙 <i>{t}</i>'
    },
    en: {
      welcome: '⚖️ <b>MAISONAX</b> — contract review\n\nI find unlawful terms, calculate what you can recover and prepare the documents — under 🇷🇺 Russian and 🇦🇲 Armenian law.\n\n<b>What you get</b>\n🔍 Contract audit in a minute — free\n💰 The amount to recover: overpayment, penalty, 50% fine\n📄 8 ready documents: claim, complaints, lawsuit\n👤 A live operator when you need a person\n\nTap “Check a contract” 👇',
      help: '❓ <b>How to use MAISONAX</b>\n\n1️⃣ Open the app and pick a contract type\n2️⃣ Paste the text or upload a file — the diagnosis is free\n3️⃣ Get a report: violations with legal references and the refund amount\n4️⃣ Unlock the document pack: claim, complaints, lawsuit\n\n<b>Commands</b>\n/start — main menu\n/check — check a contract\n/ask — ask the AI lawyer\n/pricing — plans and payment\n/faq — FAQ\n/operator — call an operator\n/endchat — end the chat\n/tickets — my requests\n/invite — invite a friend\n/lang — language\n\n<i>A reference service; it does not replace a lawyer.</i>',
      menu_on: 'Quick menu is on 👇', kb_ph: 'Type a question or pick an action',
      b_open: '🚀 Open MAISONAX', b_check: '🔍 Check a contract', b_price: '💎 Pricing', b_op: '👤 Operator', b_help: '❓ Help', b_lang: '🌐 Language', b_tickets: '🧾 My requests',
      call_ok: '✅ <b>Operator requested</b> · #T{num}\n\nWrite right here — messages go straight to the operator and the reply arrives in this chat.',
      call_hint: '<i>End the chat: /endchat</i>',
      have_open: '💬 Chat <b>#T{num}</b> is already open — just write here.\n<i>End it: /endchat</i>',
      no_open: 'No open chat.\nCall an operator: /operator',
      connected: '🎧 <b>Operator {n} has joined</b>\nYou are now talking to a real person.',
      switched: '↪ <b>The chat was handed to {n}</b>\nThey can see the whole conversation.',
      op_says: '👤 <b>{n}</b> · MAISONAX support\n\n{text}',
      closed: '✅ <b>Chat finished</b> · #T{num}\n\nThank you for contacting MAISONAX!',
      rate_ask: '⭐ Please rate our support:', rate_thanks: '💛 Thanks for rating: {stars}', rate_skip: 'Alright, no rating. Have a nice day!',
      ask_send: '💬 <b>Send this message to an operator?</b>\n{q}\nThe operator will reply in this chat.',
      b_send: '👤 Send to operator', b_end: '✖ End chat', b_inapp: '📱 Open in the app', b_reply_app: '💬 Open chat', b_skip: 'Skip',
      tickets_h: '🧾 <b>My requests</b>', tickets_none: 'No requests yet.\nCall an operator: /operator', tickets_all: '📱 All requests',
      st_waiting: '🟡 waiting for an operator', st_active: '🟢 operator {n}', st_closed: '⚪ closed',
      lang_pick: '🌐 <b>Choose a language</b>', lang_ok: '✅ Language: English',
      text_only: 'Only text is delivered for now — please describe your question in a message.', too_fast: 'Too fast. Please wait a moment.',
      blocked: 'Access restricted by the administrator.',
      pay_ok: '💎 <b>Payment received</b>\n\nPlan: <b>{tier}</b>\nAmount: <b>{sum}</b>\n\nDocuments and calculations are unlocked — go back to the app.',
      grant: '🎁 <b>Access granted</b>\n\nPlan “<b>{tier}</b>” for <b>{days} days</b>.\nEverything already works in the app.',
      refund: '↩️ <b>Refund for payment #{id}</b>\n\n{sum} refunded. Access from this payment is disabled.',
      news: '📣 <b>{title}</b>\n\n{text}', news_t: 'MAISONAX news', unsub: '🔕 Unsubscribe from news',
      unsub_ok: '🔕 You unsubscribed from news. You can turn it back on in the app menu.',
      off_hours: '🌙 <i>{t}</i>'
    },
    hy: {
      welcome: '⚖️ <b>MAISONAX</b> — պայմանագրերի ստուգում\n\nԿգտնեմ անօրինական պայմանները, կհաշվեմ՝ որքան կարելի է վերադարձնել, և կպատրաստեմ փաստաթղթերը՝ 🇷🇺 Ռուսաստանի և 🇦🇲 Հայաստանի իրավունքով։\n\n<b>Ինչ կստանաք</b>\n🔍 Պայմանագրի աուդիտ մեկ րոպեում՝ անվճար\n💰 Վերադարձվող գումարը՝ գերավճար, տուժանք, 50% տուգանք\n📄 8 պատրաստ փաստաթուղթ՝ պահանջ, բողոքներ, հայց\n👤 Կենդանի օպերատոր, երբ մարդ է պետք\n\nՍեղմեք «Ստուգել պայմանագիրը» 👇',
      help: '❓ <b>Ինչպես օգտվել MAISONAX-ից</b>\n\n1️⃣ Բացեք հավելվածը և ընտրեք պայմանագրի տեսակը\n2️⃣ Տեղադրեք տեքստը կամ ֆայլը՝ ախտորոշումն անվճար է\n3️⃣ Ստացեք հաշվետվություն՝ խախտումներ օրենքի հղումներով\n4️⃣ Բացեք փաստաթղթերի փաթեթը՝ պահանջ, բողոքներ, հայց\n\n<b>Հրամաններ</b>\n/start — գլխավոր ընտրացանկ\n/check — ստուգել պայմանագիրը\n/ask — հարց ԻԻ իրավաբանին\n/pricing — սակագներ\n/faq — հարցեր\n/operator — կանչել օպերատոր\n/endchat — ավարտել զրույցը\n/tickets — իմ դիմումները\n/invite — հրավիրել ընկերոջը\n/lang — լեզու\n\n<i>Տեղեկատվական ծառայություն է, չի փոխարինում իրավաբանին։</i>',
      menu_on: 'Արագ ընտրացանկը միացված է 👇', kb_ph: 'Գրեք հարց կամ ընտրեք գործողություն',
      b_open: '🚀 Բացել MAISONAX', b_check: '🔍 Ստուգել պայմանագիրը', b_price: '💎 Սակագներ', b_op: '👤 Օպերատոր', b_help: '❓ Օգնություն', b_lang: '🌐 Լեզու', b_tickets: '🧾 Իմ դիմումները',
      call_ok: '✅ <b>Օպերատորը կանչված է</b> · #T{num}\n\nԳրեք անմիջապես այստեղ․ հաղորդագրությունները կուղարկվեն օպերատորին, պատասխանը կգա այս չատում։',
      call_hint: '<i>Ավարտել զրույցը՝ /endchat</i>',
      have_open: '💬 <b>#T{num}</b> զրույցն արդեն բաց է․ պարզապես գրեք այստեղ։\n<i>Ավարտել՝ /endchat</i>',
      no_open: 'Բաց զրույց չկա։\nԿանչել օպերատոր՝ /operator',
      connected: '🎧 <b>Միացավ օպերատոր {n}</b>\nԱյժմ դուք շփվում եք կենդանի մարդու հետ։',
      switched: '↪ <b>Զրույցը փոխանցվեց օպերատոր {n}-ին</b>\nՆա տեսնում է ամբողջ նամակագրությունը։',
      op_says: '👤 <b>{n}</b> · MAISONAX աջակցություն\n\n{text}',
      closed: '✅ <b>Զրույցն ավարտված է</b> · #T{num}\n\nՇնորհակալություն MAISONAX դիմելու համար։',
      rate_ask: '⭐ Խնդրում ենք գնահատել աջակցության աշխատանքը․', rate_thanks: '💛 Շնորհակալություն գնահատականի համար՝ {stars}', rate_skip: 'Լավ, առանց գնահատականի։ Բարի օր։',
      ask_send: '💬 <b>Ուղարկե՞լ այս հաղորդագրությունը օպերատորին</b>\n{q}\nՕպերատորը կպատասխանի այս չատում։',
      b_send: '👤 Ուղարկել օպերատորին', b_end: '✖ Ավարտել զրույցը', b_inapp: '📱 Բացել հավելվածում', b_reply_app: '💬 Բացել չատը', b_skip: 'Բաց թողնել',
      tickets_h: '🧾 <b>Իմ դիմումները</b>', tickets_none: 'Դիմումներ դեռ չկան։\nԿանչել օպերատոր՝ /operator', tickets_all: '📱 Բոլոր դիմումները',
      st_waiting: '🟡 սպասում է օպերատորի', st_active: '🟢 օպերատոր {n}', st_closed: '⚪ փակված',
      lang_pick: '🌐 <b>Ընտրեք լեզուն</b>', lang_ok: '✅ Լեզու՝ Հայերեն',
      text_only: 'Առայժմ առաքվում է միայն տեքստ․ նկարագրեք հարցը հաղորդագրությամբ։', too_fast: 'Շատ հաճախ է։ Մի փոքր սպասեք։',
      blocked: 'Հասանելիությունը սահմանափակված է ադմինիստրատորի կողմից։',
      pay_ok: '💎 <b>Վճարումն անցավ</b>\n\nՍակագին՝ <b>{tier}</b>\nԳումար՝ <b>{sum}</b>\n\nՓաստաթղթերը բացված են՝ վերադարձեք հավելված։',
      grant: '🎁 <b>Ձեզ տրամադրվել է հասանելիություն</b>\n\n«<b>{tier}</b>» սակագին՝ <b>{days} օր</b>։',
      refund: '↩️ <b>#{id} վճարման վերադարձ</b>\n\n{sum} վերադարձված է։',
      news: '📣 <b>{title}</b>\n\n{text}', news_t: 'MAISONAX նորություններ', unsub: '🔕 Չեղարկել նորությունները',
      unsub_ok: '🔕 Դուք հրաժարվեցիք նորություններից։',
      off_hours: '🌙 <i>{t}</i>'
    }
  };
  const T2 = {
    ru: {
      pricing: '💎 <b>Тарифы MAISONAX</b>\n\n🆓 <b>Диагноз</b> — бесплатно\n<i>Индекс риска, нарушения со ссылками на закон, сумма к возврату</i>\n\n📄 <b>Базовый</b> — {base} ⭐ за дело\n<i>Досудебная претензия по вашим данным</i>\n\n⚖️ <b>PRO / Суд</b> — {pro} ⭐ за дело\n<i>8 документов: претензия, жалобы в ЦБ, ФССП, Роспотребнадзор, иск; расчёт по дням; маршрут для суда</i>\n\n🏢 <b>Бизнес / ИП</b> — {biz} ⭐ в месяц\n<i>Коммерческие договоры: поставка, аренда, подряд, услуги</i>\n\nОплата — Telegram Stars. Купленный здесь тариф применится к следующей проверке в приложении.',
      b_buy_base: '📄 Базовый · {n} ⭐', b_buy_pro: '⚖️ PRO / Суд · {n} ⭐', b_buy_biz: '🏢 Бизнес · {n} ⭐ / мес',
      inv_title: 'MAISONAX · {t}', inv_desc_base: 'Досудебная претензия по вашему делу', inv_desc_pro: '8 процессуальных документов, расчёты и маршрут для суда', inv_desc_biz: 'Подписка на 30 дней: аудит коммерческих договоров',
      pay_ok_credit: '💎 <b>Оплата прошла</b>\n\nТариф: <b>{tier}</b>\nСумма: <b>{sum}</b>\n\nТариф применится к следующей проверке: откройте приложение, выберите договор и запустите аудит.',
      faq_h: '❓ <b>Частые вопросы</b>\n\nВыберите вопрос 👇', b_back: '← Все вопросы', b_faq: '❓ Частые вопросы',
      faq: [
        ['Это заменяет юриста?', 'Нет. MAISONAX — автоматический помощник: находит типовые нарушения и готовит черновики документов со ссылками на нормы. При крупных суммах и спорных ситуациях обратитесь к адвокату — в приложении есть кнопка «Передать дело партнёру».'],
        ['Сколько это стоит?', 'Диагноз бесплатный. Документы: <b>Базовый</b> — {base} ⭐, <b>PRO / Суд</b> — {pro} ⭐ за дело, <b>Бизнес / ИП</b> — {biz} ⭐ в месяц. Подробно: /pricing'],
        ['Какие договоры можно проверить?', '14 типов: займы и МФО, аренда, купля-продажа, дарение, подряд, услуги, посредничество, перевозка, хранение, страхование; для бизнеса — коммерческая аренда, поставка, B2B-подряд и услуги. Есть отдельная проверка звонков коллекторов.'],
        ['Россия или Армения?', 'Обе страны. Переключите страну в меню приложения: анализ пойдёт по праву выбранной страны, суммы — в рублях или драмах.'],
        ['Где хранятся мои данные?', 'Текст договора анализируется в самом приложении и не пересылается в бот. На сервере хранятся только имя и ID Telegram, обращения в поддержку и факты оплат.'],
        ['Как отправить претензию?', 'Заказным письмом с описью и уведомлением или лично — с отметкой о получении на вашей копии. В приложении: Инструменты → «Как отправить претензию» и напоминание о сроке ответа.']
      ],
      invite: '🎁 <b>Пригласите друга в MAISONAX</b>\n\nПоделитесь ссылкой — другу пригодится бесплатная проверка договора:\n{link}\n\nПриглашено: <b>{n}</b>',
      b_share: '📤 Поделиться ссылкой', share_text: 'Проверь договор бесплатно: MAISONAX найдёт рискованные условия и посчитает переплату',
      ref_joined: '🎉 По вашей ссылке пришёл новый пользователь: <b>{n}</b>.\nВсего приглашено: <b>{c}</b>',
      b_ai: '⚖️ ИИ-юрист 24/7', b_ask: '⚖️ Спросить ИИ-юриста', b_ask_voice: '⚖️ Спросить ИИ-юриста голосом',
      ai_wait: '⏳ <b>ИИ-юрист готовит ответ</b>\nОбычно это занимает до минуты. Ответ придёт сюда.', ai_left: 'Осталось вопросов сегодня: {n}',
      ai_limit: '⛔ <b>Лимит вопросов ИИ-юристу на сегодня исчерпан</b>\nОн обновится завтра. В тарифах — больше вопросов в день.', ai_off: '⚖️ ИИ-юрист скоро заработает. Пока можно проверить договор в приложении или позвать оператора.',
      ai_usage: '⚖️ <b>ИИ-юрист</b>\nНапишите вопрос после команды, например:\n<code>/ask Банк навязал страховку при кредите, как вернуть?</code>\n\nИли просто отправьте вопрос сообщением и нажмите «Спросить ИИ-юриста». Документы, позиции и выжимки — в приложении.',
      ai_heard: '🎤 <i>{q}</i>', ai_noheard: 'Не удалось разобрать голосовое. Попробуйте ещё раз или напишите текстом.',
      media_ask: '📎 <b>Получили вложение.</b>\nЧтобы оператор его увидел, позовите оператора — вложение уйдёт вместе с вызовом.',
      check_go: '🔍 <b>Проверка договора</b>\n\n1️⃣ Выберите тип договора\n2️⃣ Вставьте текст или загрузите файл\n3️⃣ Получите отчёт — бесплатно, около минуты',
      b_invite: '🎁 Пригласить друга',
      audit_done: '📊 <b>Отчёт по договору готов</b>\n\n<b>Нарушений:</b> {n}\n<b>Критичных:</b> {crit}\n<b>Можно вернуть:</b> {sum}\n\nПретензия, жалобы и иск по вашему делу уже собраны — откройте их в приложении.',
      audit_done0: '📊 <b>Отчёт по договору готов</b>\n\n<b>Нарушений:</b> {n}\n<b>Критичных:</b> {crit}\n\nДокументы, чтобы оспорить эти условия, уже собраны — откройте их в приложении.',
      b_report: '📊 Открыть отчёт'
    },
    en: {
      pricing: '💎 <b>MAISONAX plans</b>\n\n🆓 <b>Diagnosis</b> — free\n<i>Risk index, violations with legal references, refund amount</i>\n\n📄 <b>Basic</b> — {base} ⭐ per case\n<i>Pre-trial claim with your details</i>\n\n⚖️ <b>PRO / Court</b> — {pro} ⭐ per case\n<i>8 documents: claim, complaints, lawsuit; day-by-day calculation; court route</i>\n\n🏢 <b>Business</b> — {biz} ⭐ per month\n<i>Commercial contracts: supply, lease, work, services</i>\n\nPaid with Telegram Stars. A plan bought here applies to your next check in the app.',
      b_buy_base: '📄 Basic · {n} ⭐', b_buy_pro: '⚖️ PRO / Court · {n} ⭐', b_buy_biz: '🏢 Business · {n} ⭐ / mo',
      inv_title: 'MAISONAX · {t}', inv_desc_base: 'Pre-trial claim for your case', inv_desc_pro: '8 procedural documents, calculations and court route', inv_desc_biz: '30-day subscription: commercial contract audits',
      pay_ok_credit: '💎 <b>Payment received</b>\n\nPlan: <b>{tier}</b>\nAmount: <b>{sum}</b>\n\nThe plan applies to your next check: open the app, pick a contract and run the audit.',
      faq_h: '❓ <b>FAQ</b>\n\nPick a question 👇', b_back: '← All questions', b_faq: '❓ FAQ',
      faq: [
        ['Does it replace a lawyer?', 'No. MAISONAX is an automated assistant: it finds typical violations and drafts documents with legal references. For large sums or disputes, consult an attorney — the app has a “Hand the case to a partner” button.'],
        ['How much does it cost?', 'The diagnosis is free. Documents: <b>Basic</b> — {base} ⭐, <b>PRO / Court</b> — {pro} ⭐ per case, <b>Business</b> — {biz} ⭐ per month. Details: /pricing'],
        ['Which contracts can I check?', '14 types: loans and MFOs, lease, sale, gift, work, services, agency, carriage, storage, insurance; for business — commercial lease, supply, B2B work and services. Debt-collector calls are checked separately.'],
        ['Russia or Armenia?', 'Both. Switch the country in the app menu: the analysis follows that country’s law, amounts in rubles or drams.'],
        ['Where is my data stored?', 'The contract text is analysed inside the app and is not sent to the bot. The server keeps only your Telegram name and ID, support requests and payment records.'],
        ['How do I send a claim?', 'By registered mail with an inventory and delivery notice, or in person with a receipt mark on your copy. In the app: Tools → “How to send a claim” and a reply-deadline reminder.']
      ],
      invite: '🎁 <b>Invite a friend to MAISONAX</b>\n\nShare the link — a free contract check will come in handy:\n{link}\n\nInvited: <b>{n}</b>',
      b_share: '📤 Share the link', share_text: 'Check your contract for free: MAISONAX finds risky terms and calculates overpayments',
      ref_joined: '🎉 A new user joined via your link: <b>{n}</b>.\nTotal invited: <b>{c}</b>',
      b_ai: '⚖️ AI lawyer 24/7', b_ask: '⚖️ Ask the AI lawyer', b_ask_voice: '⚖️ Ask the AI lawyer by voice',
      ai_wait: '⏳ <b>The AI lawyer is preparing an answer</b>\nUsually within a minute. The answer will arrive here.', ai_left: 'Questions left today: {n}',
      ai_limit: '⛔ <b>Today’s AI question limit is used up</b>\nIt resets tomorrow. Plans include more questions per day.', ai_off: '⚖️ The AI lawyer is coming soon. Meanwhile you can check a contract in the app or call an operator.',
      ai_usage: '⚖️ <b>AI lawyer</b>\nType your question after the command, for example:\n<code>/ask The bank forced insurance on my loan, how do I get it back?</code>\n\nOr just send the question and tap “Ask the AI lawyer”. Documents, positions and summaries are in the app.',
      ai_heard: '🎤 <i>{q}</i>', ai_noheard: 'Could not make out the voice message. Try again or type it.',
      media_ask: '📎 <b>Attachment received.</b>\nCall an operator so they can see it — the attachment goes along with the call.',
      check_go: '🔍 <b>Contract check</b>\n\n1️⃣ Pick a contract type\n2️⃣ Paste the text or upload a file\n3️⃣ Get the report — free, about a minute',
      b_invite: '🎁 Invite a friend',
      audit_done: '📊 <b>Your contract report is ready</b>\n\n<b>Violations:</b> {n}\n<b>Critical:</b> {crit}\n<b>Recoverable:</b> {sum}\n\nThe claim, complaints and lawsuit for your case are already prepared — open them in the app.',
      audit_done0: '📊 <b>Your contract report is ready</b>\n\n<b>Violations:</b> {n}\n<b>Critical:</b> {crit}\n\nThe documents to challenge these terms are already prepared — open them in the app.',
      b_report: '📊 Open the report'
    },
    hy: {
      pricing: '💎 <b>MAISONAX սակագներ</b>\n\n🆓 <b>Ախտորոշում</b>՝ անվճար\n<i>Ռիսկի ինդեքս, խախտումներ օրենքի հղումներով, վերադարձվող գումար</i>\n\n📄 <b>Բազային</b>՝ {base} ⭐ մեկ գործի համար\n<i>Մինչդատական պահանջ ձեր տվյալներով</i>\n\n⚖️ <b>PRO / Դատարան</b>՝ {pro} ⭐ մեկ գործի համար\n<i>8 փաստաթուղթ՝ պահանջ, բողոքներ, հայց, հաշվարկ, դատարանի երթուղի</i>\n\n🏢 <b>Բիզնես</b>՝ {biz} ⭐ ամսական\n<i>Առևտրային պայմանագրեր</i>\n\nՎճարում՝ Telegram Stars։ Այստեղ գնված սակագինը կկիրառվի հավելվածում հաջորդ ստուգման համար։',
      b_buy_base: '📄 Բազային · {n} ⭐', b_buy_pro: '⚖️ PRO · {n} ⭐', b_buy_biz: '🏢 Բիզնես · {n} ⭐ / ամիս',
      inv_title: 'MAISONAX · {t}', inv_desc_base: 'Մինչդատական պահանջ ձեր գործով', inv_desc_pro: '8 դատավարական փաստաթուղթ, հաշվարկներ', inv_desc_biz: '30 օրվա բաժանորդագրություն',
      pay_ok_credit: '💎 <b>Վճարումն անցավ</b>\n\nՍակագին՝ <b>{tier}</b>\nԳումար՝ <b>{sum}</b>\n\nՍակագինը կկիրառվի հաջորդ ստուգման համար՝ բացեք հավելվածը և գործարկեք աուդիտը։',
      faq_h: '❓ <b>Հաճախ տրվող հարցեր</b>\n\nԸնտրեք հարցը 👇', b_back: '← Բոլոր հարցերը', b_faq: '❓ Հարցեր',
      faq: [
        ['Սա փոխարինո՞ւմ է իրավաբանին', 'Ոչ։ MAISONAX-ը ավտոմատ օգնական է՝ գտնում է տիպային խախտումները և պատրաստում փաստաթղթերի սևագրեր։ Մեծ գումարների դեպքում դիմեք փաստաբանին։'],
        ['Որքա՞ն արժե', 'Ախտորոշումն անվճար է։ Փաստաթղթեր՝ <b>Բազային</b>՝ {base} ⭐, <b>PRO</b>՝ {pro} ⭐, <b>Բիզնես</b>՝ {biz} ⭐ ամսական։ Մանրամասն՝ /pricing'],
        ['Ի՞նչ պայմանագրեր կարելի է ստուգել', '14 տեսակ՝ վարկեր, վարձակալություն, առուվաճառք, նվիրատվություն, կապալ, ծառայություններ, փոխադրում, պահպանություն, ապահովագրություն և բիզնեսի պայմանագրեր։'],
        ['Ռուսաստա՞ն, թե՞ Հայաստան', 'Երկուսն էլ։ Փոխեք երկիրը հավելվածի ընտրացանկում՝ վերլուծությունը կլինի ընտրված երկրի իրավունքով։'],
        ['Որտե՞ղ են պահվում իմ տվյալները', 'Պայմանագրի տեքստը վերլուծվում է հավելվածում և չի ուղարկվում բոտին։ Սերվերում պահվում են միայն Telegram-ի անունը և ID-ն, դիմումները և վճարումները։'],
        ['Ինչպե՞ս ուղարկել պահանջը', 'Պատվիրված նամակով՝ ծանուցմամբ, կամ անձամբ՝ ստացման նշումով։ Հավելվածում՝ Գործիքներ → «Ինչպես ուղարկել պահանջը»։']
      ],
      invite: '🎁 <b>Հրավիրեք ընկերոջը MAISONAX</b>\n\nԿիսվեք հղումով՝\n{link}\n\nՀրավիրված է՝ <b>{n}</b>',
      b_share: '📤 Կիսվել հղումով', share_text: 'Ստուգիր պայմանագիրդ անվճար՝ MAISONAX',
      ref_joined: '🎉 Ձեր հղումով միացավ նոր օգտատեր՝ <b>{n}</b>։\nԸնդամենը՝ <b>{c}</b>',
      b_ai: '⚖️ ԻԻ իրավաբան 24/7', b_ask: '⚖️ Հարցնել ԻԻ իրավաբանին', b_ask_voice: '⚖️ Հարցնել ԻԻ իրավաբանին ձայնով',
      ai_wait: '⏳ <b>ԻԻ իրավաբանը պատրաստում է պատասխանը</b>\nՍովորաբար մինչև մեկ րոպե։ Պատասխանը կգա այստեղ։', ai_left: 'Այսօր մնացած հարցեր՝ {n}',
      ai_limit: '⛔ <b>ԻԻ իրավաբանին այսօրվա հարցերի սահմանաչափը սպառված է</b>\nԱյն կթարմացվի վաղը։', ai_off: '⚖️ ԻԻ իրավաբանը շուտով կաշխատի։',
      ai_usage: '⚖️ <b>ԻԻ իրավաբան</b>\nԳրեք հարցը հրամանից հետո, օրինակ՝\n<code>/ask Բանկը պարտադրել է ապահովագրություն, ինչպե՞ս վերադարձնել</code>\n\nԿամ ուղարկեք հարցը և սեղմեք «Հարցնել ԻԻ իրավաբանին»։',
      ai_heard: '🎤 <i>{q}</i>', ai_noheard: 'Չհաջողվեց հասկանալ ձայնային հաղորդագրությունը։',
      media_ask: '📎 <b>Կցորդը ստացվեց։</b>\nԿանչեք օպերատոր, որ նա տեսնի այն։',
      check_go: '🔍 <b>Պայմանագրի ստուգում</b>\n\n1️⃣ Ընտրեք տեսակը\n2️⃣ Տեղադրեք տեքստը կամ ֆայլը\n3️⃣ Ստացեք հաշվետվություն՝ անվճար',
      b_invite: '🎁 Հրավիրել ընկերոջը',
      audit_done: '📊 <b>Պայմանագրի հաշվետվությունը պատրաստ է</b>\n\n<b>Խախտումներ:</b> {n}\n<b>Կրիտիկական:</b> {crit}\n<b>Կարելի է վերադարձնել:</b> {sum}\n\nՊահանջը, բողոքներն ու հայցը ձեր գործով արդեն պատրաստ են՝ բացեք հավելվածում։',
      audit_done0: '📊 <b>Պայմանագրի հաշվետվությունը պատրաստ է</b>\n\n<b>Խախտումներ:</b> {n}\n<b>Կրիտիկական:</b> {crit}\n\nԱյս պայմանները վիճարկելու փաստաթղթերն արդեն պատրաստ են՝ բացեք հավելվածում։',
      b_report: '📊 Բացել հաշվետվությունը'
    }
  };
  Object.keys(T2).forEach(l => Object.assign(T[l], T2[l]));
  const TN = { ru: { base: 'Базовый', pro: 'PRO / Суд', biz: 'Бизнес / ИП' }, en: { base: 'Basic', pro: 'PRO / Court', biz: 'Business' }, hy: { base: 'Բազային', pro: 'PRO / Դատարան', biz: 'Բիզնես' } };
  const tierN = (l, k) => (TN[l] || TN.ru)[k] || (core.TIERS[k] || {}).n || k;
  let BOTNAME = '';
  const tx = (l, k, v) => String((T[l] && T[l][k]) || T.ru[k] || k).replace(/\{(\w+)\}/g, (_, x) => v && v[x] != null ? v[x] : '');
  const BTN_TEXT = {}; ['b_op', 'b_tickets', 'b_help', 'b_lang', 'b_open'].forEach(k => Object.keys(T).forEach(l => { BTN_TEXT[T[l][k]] = k; }));

  // ───────── кнопки ─────────
  const app = (text, hash, style) => https ? Object.assign({ text, web_app: { url: WEBAPP_URL + (hash ? '#' + hash : '') } }, style ? { style } : {}) : null;
  const cb = (text, data, style) => Object.assign({ text, callback_data: data }, style ? { style } : {});
  const url = (text, href) => ({ text, url: href });
  // клавиатура команды: понятные подписи вместо /queue, /stats…
  const STAFF_BTN = { '📥 Очередь обращений': '/queue', '📊 Сводка за сегодня': '/stats', '🟢 Моя смена': '/shift', '↩️ Выйти из ответа': '/leave', '❓ Как отвечать': '/help' };
  const staffKb = () => ({ keyboard: [[{ text: '📥 Очередь обращений' }, { text: '📊 Сводка за сегодня' }], [{ text: '🟢 Моя смена' }, { text: '↩️ Выйти из ответа' }], [o.WEBAPP_URL && /^https:/.test(o.WEBAPP_URL) ? { text: '⚙️ Панель администратора', web_app: { url: o.WEBAPP_URL + '#admin' } } : { text: '❓ Как отвечать' }]], resize_keyboard: true, is_persistent: true, input_field_placeholder: 'Ответ клиенту или выберите действие' });
  const kb = rows => ({ inline_keyboard: rows.filter(Boolean).map(r => r.filter(Boolean)).filter(r => r.length) });
  const replyKb = l => ({ keyboard: [https ? [{ text: tx(l, 'b_ai'), web_app: { url: WEBAPP_URL + '#ai' } }] : null, [{ text: tx(l, 'b_op') }, { text: tx(l, 'b_tickets') }], [{ text: tx(l, 'b_help') }, { text: tx(l, 'b_lang') }]].filter(Boolean), resize_keyboard: true, is_persistent: true, input_field_placeholder: tx(l, 'kb_ph') });
  const stripStyle = m => m && m.inline_keyboard ? { inline_keyboard: m.inline_keyboard.map(r => r.map(b => { const c = Object.assign({}, b); delete c.style; return c; })) } : m;

  /* ───────── Rich Messages (Bot API 10.3): заголовки, таблицы, цитаты и кнопки прямо внутри сообщения ─────────
     Если Telegram не принял rich-сообщение, бот отправляет прежний HTML-вариант — клиенты ничего не теряют.
     Выключить: RICH_MESSAGES=off в .env. Проверить: /richtest у администратора. */
  const RICH_ON = (o.RICH || process.env.RICH_MESSAGES) !== 'off';
  const unesc = x => String(x).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const RTAG = { b: 'bold', strong: 'bold', i: 'italic', em: 'italic', u: 'underline', s: 'strikethrough', code: 'code', a: 'url' };
  function inl(html) { // HTML бота → RichText
    const root = [], st = [{ ch: root }];
    for (const tk of String(html).match(/<\/?[a-z-]+(?:\s[^>]*)?>|[^<]+|</gi) || []) {
      const m = tk.match(/^<(\/?)([a-z-]+)(?:\s+href="([^"]*)")?[^>]*>$/i), tag = m && m[2].toLowerCase();
      if (m && RTAG[tag]) {
        if (!m[1]) st.push({ tag, node: Object.assign({ type: RTAG[tag] }, tag === 'a' ? { url: unesc(m[3] || '') } : {}), ch: [] });
        else if (st.length > 1 && st[st.length - 1].tag === tag) { const f = st.pop(); f.node.text = f.ch.length === 1 ? f.ch[0] : f.ch.length ? f.ch : ''; st[st.length - 1].ch.push(f.node); }
      } else if (!m) st[st.length - 1].ch.push(unesc(tk));
    }
    while (st.length > 1) { const f = st.pop(); f.node.text = f.ch.length === 1 ? f.ch[0] : f.ch; st[st.length - 1].ch.push(f.node); }
    return root.length === 1 ? root[0] : root.length ? root : '';
  }
  const plainLen = h => unesc(String(h).replace(/<[^>]*>/g, '')).length;
  const rb = x => ({ type: 'bold', text: x }), ri = x => ({ type: 'italic', text: x }), rp = x => ({ type: 'paragraph', text: x });
  const H2 = x => ({ type: 'heading', text: typeof x === 'string' ? unesc(x.replace(/<[^>]*>/g, '')) : x, size: 2 });
  const kvB = rows => ({ type: 'table', is_compact: true, cells: rows.filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => [{ text: rb(k), align: 'left', valign: 'top' }, { text: typeof v === 'string' ? v : v, align: 'left', valign: 'top' }]) });
  const quoteB = x => ({ type: 'blockquote', blocks: String(x || '—').split('\n').filter(y => y.trim()).slice(0, 12).map(y => rp(y)) });
  function autoBlocks(text) { // обычный HTML-текст бота → заголовок + абзацы (цитаты сохраняются)
    const out = [];
    String(text).split(/\n{2,}/).map(x => x.trim()).filter(Boolean).forEach((pr, i) => {
      const q = /^<blockquote>([\s\S]*)<\/blockquote>$/.exec(pr); if (q) return out.push(quoteB(unesc(q[1].replace(/<[^>]*>/g, ''))));
      const lines = pr.split('\n');
      if (i === 0 && /<b>/.test(lines[0]) && plainLen(lines[0]) <= 60 && !/[.!?]\s/.test(lines[0].replace(/<[^>]*>/g, ''))) { out.push(H2(inl(lines[0]))); lines.slice(1).forEach(x => out.push(rp(inl(x)))); }
      else {
        // строки вида «<b>Ключ:</b> значение» или «Ключ: <b>значение</b>» подряд → таблица
        const KV = x => { let m = /^<b>([^<]{1,32}):<\/b>\s*(.+)$/.exec(x); if (m) return [unesc(m[1]), inl(m[2])]; m = /^([^<:]{1,28}):\s*<b>(.+)<\/b>$/.exec(x); return m ? [unesc(m[1]), rb(inl(m[2]))] : null; };
        let rows = [];
        const flush = () => { if (rows.length >= 2) out.push({ type: 'table', is_compact: true, cells: rows.map(([k, v]) => [{ text: rb(k), align: 'left', valign: 'top' }, { text: v, align: 'left', valign: 'top' }]) }); else rows.forEach(r => out.push(rp([rb(r[0] + ': '), r[1]]))); rows = []; };
        lines.forEach(x => { const kv = KV(x); if (kv) return rows.push(kv); flush(); const qq = /^<blockquote>([\s\S]*)<\/blockquote>$/.exec(x); out.push(qq ? quoteB(unesc(qq[1].replace(/<[^>]*>/g, ''))) : rp(inl(x))); });
        flush();
      }
    });
    return out.length ? out : [rp('—')];
  }
  const rbtn = b => { if (!b) return null; const c = { text: b.text }; if (b.style) c.style = b.style; if (b.url) c.url = b.url; else if (b.callback_data) c.callback_data = b.callback_data; else if (b.web_app) c.web_app = b.web_app; else return null; return c; };
  function kbBlocks(m) { const out = []; for (const row of (m && m.inline_keyboard) || []) { const bs = row.map(rbtn); if (!bs.length || bs.some(x => !x) || bs.length > 8) return null; out.push({ type: 'buttons', buttons: bs, align: 'left' }); } return out; }
  const GONE = /blocked|chat not found|deactivated|kicked|user is deleted|forbidden/i;
  const RC = new Map(); // кэш rich-сообщений: чтобы убрать кнопки, сообщение правится целиком
  const rcSet = (chat, mid, blocks) => { RC.set(chat + ':' + mid, blocks); if (RC.size > 4000) RC.delete(RC.keys().next().value); };
  async function legacySend(chat, text, markup) {
    const body = { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } };
    if (markup) body.reply_markup = markup;
    let r = await tg('sendMessage', body);
    if (!r.ok && /style|button/i.test(r.description || '') && markup) r = await tg('sendMessage', Object.assign(body, { reply_markup: stripStyle(markup) }));
    if (!r.ok && /parse|entit/i.test(r.description || '')) r = await tg('sendMessage', Object.assign(body, { parse_mode: undefined, text: text.replace(/<[^>]+>/g, '') }));
    return r;
  }
  async function send(chat, text, markup, blocks) {
    if (!chat) return { ok: false };
    blocks = blocks || (text && text.blocks); text = String(text);
    if (!RICH_ON || (markup && !markup.inline_keyboard && !blocks)) return legacySend(chat, text, markup);
    const ik = markup && markup.inline_keyboard ? kbBlocks(markup) : [];
    if (!ik) return legacySend(chat, text, markup);
    const bl = (blocks || autoBlocks(text)).concat(ik);
    const r = await tg('sendRichMessage', Object.assign({ chat_id: chat, rich_message: { blocks: bl } }, markup && !markup.inline_keyboard ? { reply_markup: markup } : {}));
    if (r.ok) { rcSet(chat, r.result && r.result.message_id, (blocks || autoBlocks(text))); return r; }
    if (GONE.test(r.description || '')) { const gu = U(chat); if (gu && !gu.tgGone) { gu.tgGone = true; save(); } return r; }
    return legacySend(chat, text, markup);
  }
  async function edit(chat, mid, text, markup, blocks) {
    blocks = blocks || (text && text.blocks); text = String(text);
    if (RICH_ON) {
      const ik = kbBlocks(markup || { inline_keyboard: [] });
      if (ik) { const base = blocks || autoBlocks(text), r = await tg('editMessageText', { chat_id: chat, message_id: mid, rich_message: { blocks: base.concat(ik) } }); if (r.ok || /not modified/i.test(r.description || '')) { rcSet(chat, mid, base); return r; } }
    }
    const body = { chat_id: chat, message_id: mid, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: markup || { inline_keyboard: [] } };
    let r = await tg('editMessageText', body);
    if (!r.ok && /style|button/i.test(r.description || '')) r = await tg('editMessageText', Object.assign(body, { reply_markup: stripStyle(body.reply_markup) }));
    return r;
  }
  async function stripKb(chat, mid) { // убрать кнопки у прежнего сообщения
    const b = RC.get(chat + ':' + mid);
    if (b) { const r = await tg('editMessageText', { chat_id: chat, message_id: mid, rich_message: { blocks: b } }); if (r.ok) return r; }
    return tg('editMessageReplyMarkup', { chat_id: chat, message_id: mid, reply_markup: { inline_keyboard: [] } });
  }
  const answer = (id, text, alert) => tg('answerCallbackQuery', { callback_query_id: id, text: text || undefined, show_alert: !!alert });

  // ───────── карточки обращений для команды ─────────
  const CH = { app: '📱 Mini App', bot: '🤖 Бот' };
  const ST_EM = { waiting: '🟡', active: '🟢', closed: '⚪' };
  const findT = id => db().tickets.find(t => t.id === +id);
  const U = id => db().users[String(id)];
  function cardText(t, head) {
    const D = db(), u = U(t.uid), op = t.assignee && U(t.assignee);
    const now = Date.now(), lastU = [...t.msgs].reverse().find(m => m.from === 'user');
    const access = u && (u.subUntil > now ? 'Бизнес / ИП' : u.proUntil > now ? 'PRO / Суд' : u.tier ? core.TIERS[u.tier].n : '');
    let st = core.statusText(t, D);
    if (t.status === 'waiting') st += ` · ${Math.max(0, Math.floor((now - t.createdAt) / 6e4))} мин`;
    const L = [
      `${head || headOf(t)} · <b>#T${t.id}</b>`,
      `<i>${CH[t.channel] || '📱 Mini App'} · ${esc(String((u && u.lang) || 'ru').toUpperCase())}${t.priority === 'high' ? ' · 🔥 срочно' : ''}</i>`,
      '',
      `<b>Статус:</b> ${ST_EM[t.status]} ${esc(st)}`,
      `<b>Клиент:</b> ${esc(core.name(u))}${u && u.username ? ' · @' + esc(u.username) : ''}`,
      `<b>Тема:</b> ${esc(core.CATS[t.category] || t.category)}${t.subject && t.subject !== 'Вызов оператора' ? ' — ' + esc(t.subject.slice(0, 80)) : ''}`
    ];
    if (access) L.push(`<b>Доступ:</b> 💎 ${esc(access)}`);
    if (t.handoff && t.status === 'active') L.push(`<b>Передача:</b> ${esc(t.handoff.from)} → ${esc(t.handoff.to)}`);
    if (t.rating) L.push(`<b>Оценка:</b> ${'★'.repeat(t.rating)}${'☆'.repeat(5 - t.rating)}`);
    if (lastU) L.push('', '💬 <b>Сообщение клиента</b>', quote(lastU.text));
    return withBlocks(L.join('\n').slice(0, 4000), cardBlocks(t, head));
  }
  const withBlocks = (text, blocks) => { const x = new String(text); x.blocks = blocks; return x; };
  function cardBlocks(t, head) {
    const D = db(), u = U(t.uid), now = Date.now(), lastU = [...t.msgs].reverse().find(m => m.from === 'user');
    const access = u && (u.subUntil > now ? 'Бизнес / ИП' : u.proUntil > now ? 'PRO / Суд' : u.tier ? core.TIERS[u.tier].n : '');
    let st = core.statusText(t, D); if (t.status === 'waiting') st += ` · ${Math.max(0, Math.floor((now - t.createdAt) / 6e4))} мин`;
    const nm = core.name(u), subj = (core.CATS[t.category] || t.category || '') + (t.subject && t.subject !== 'Вызов оператора' ? ' — ' + t.subject.slice(0, 80) : '');
    const out = [H2(unesc((head || headOf(t)).replace(/<[^>]*>/g, '')) + ' · #T' + t.id), rp(ri(`${CH[t.channel] || '📱 Mini App'} · ${String((u && u.lang) || 'ru').toUpperCase()}${t.priority === 'high' ? ' · 🔥 срочно' : ''}`)),
      kvB([['Статус', `${ST_EM[t.status]} ${st}`], ['Клиент', u && u.username ? [nm, ' · ', { type: 'url', url: 'https://t.me/' + u.username, text: '@' + u.username }] : nm], ['Тема', subj], access ? ['Доступ', '💎 ' + access] : null, t.handoff && t.status === 'active' ? ['Передача', `${t.handoff.from} → ${t.handoff.to}`] : null, t.rating ? ['Оценка', '★'.repeat(t.rating) + '☆'.repeat(5 - t.rating)] : null])];
    if (lastU) out.push(rp(rb('💬 Сообщение клиента')), quoteB(lastU.text));
    return out;
  }
  const headOf = t => t.status === 'closed' ? '✅ <b>Диалог завершён</b>' : t.status === 'active' ? '💬 <b>Диалог с клиентом</b>' : '🆘 <b>Вызов оператора</b>';
  function cardKb(t, op) {
    const u = U(t.uid), chat = app('💬 Открыть чат', 'admin-t=' + t.id, 'primary'), prof = u && u.username ? [url('👤 Профиль клиента', 'https://t.me/' + u.username)] : [];
    if (t.status === 'closed') return kb([[chat], prof]);
    const tr = cb('↪ Передать', `sp:tr:${t.id}`), cl = cb('✖ Закрыть', `sp:cl:${t.id}`, 'danger');
    if (t.status === 'waiting') return kb([[cb('✋ Взять в работу', `sp:tk:${t.id}`, 'primary'), tr], [chat, cl], prof]);
    if (t.assignee === op.id) return kb([[cb('✍️ Отвечать здесь', `sp:wr:${t.id}`, 'success'), cb('⚡ Шаблоны', `sp:qr:${t.id}`)], [chat], [tr, cl], prof]);
    if (core.isAdmin(op)) return kb([[cb('⚡ Перехватить', `sp:tf:${t.id}`, 'danger'), chat], [tr, cl], prof]);
    return kb([[chat], prof]);
  }
  const remember = (chat, mid, tid) => { const m = db().bot.tm; m[chat + ':' + mid] = tid; const k = Object.keys(m); if (k.length > 3000) k.slice(0, k.length - 3000).forEach(x => delete m[x]); };
  async function sendCard(t, op, head) {
    const prev = t.tg && t.tg[op.id];
    if (prev) await stripKb(op.id, prev); // старая карточка без кнопок — актуальна только новая
    const r = await send(op.id, cardText(t, head), cardKb(t, op));
    if (r.ok) { t.tg = t.tg || {}; t.tg[op.id] = r.result.message_id; remember(op.id, r.result.message_id, t.id); save(); }
    return r;
  }
  async function refreshCards(t) {
    for (const [chat, mid] of Object.entries(t.tg || {})) {
      const op = U(chat); if (!op || !core.isStaff(op)) continue;
      await edit(chat, mid, cardText(t), cardKb(t, op));
    }
  }
  const notifyStaff = (t, head, only) => Promise.all((only || core.onShift(db())).map(op => sendCard(t, op, head)));

  // ───────── клиенту ─────────
  const clientKb = (t, l) => kb([[cb(tx(l, 'b_end'), `sp:cc:${t.id}`, 'danger'), app(tx(l, 'b_inapp'), 'support=' + t.id)]]);
  const rateKb = (t, l) => { const s = [1, 2, 3, 4, 5].map(n => cb('★'.repeat(n), `sp:rt:${t.id}:${n}`, n === 5 ? 'success' : undefined)); return kb([s.slice(0, 3), s.slice(3), [cb(tx(l, 'b_skip'), `sp:rs:${t.id}`)]]); };
  const startKb = (l, staff) => kb([
    [app(tx(l, 'b_open'), '', 'primary')],
    [app(tx(l, 'b_ai'), 'ai', 'primary')],
    [app(tx(l, 'b_check'), 'check', 'success'), cb(tx(l, 'b_price'), 'm:price')],
    staff ? [app('📊 Панель администратора', 'admin', 'primary')] : [cb(tx(l, 'b_op'), 'op:call'), cb(tx(l, 'b_faq'), 'faq:open')],
    [cb(tx(l, 'b_invite'), 'm:invite'), cb(tx(l, 'b_lang'), 'm:lang')]
  ]);
  const fill = (l, k, extra) => tx(l, k, Object.assign({}, db().settings.stars, extra || {}));
  const faqList = l => kb((T[l].faq || T.ru.faq).map((q, i) => [cb(q[0], 'faq:' + i)]).concat([[cb(tx(l, 'b_op'), 'op:call'), app(tx(l, 'b_open'), '', 'primary')]]));
  const priceKb = l => { const st = db().settings.stars, on = db().settings.starsEnabled; return kb(on ? [[cb(tx(l, 'b_buy_pro', { n: st.pro }), 'pay:pro', 'success')], [cb(tx(l, 'b_buy_base', { n: st.base }), 'pay:base'), cb(tx(l, 'b_buy_biz', { n: st.biz }), 'pay:biz')], [app(tx(l, 'b_check'), 'check', 'primary')]] : [[app(tx(l, 'b_price'), 'pricing', 'primary')]]); };
  const PL = {
    ru: ['💎 Тарифы MAISONAX', [['🆓 Диагноз', 'бесплатно', 'индекс риска, нарушения, сумма к возврату'], ['📄 Базовый', '{base} ⭐ за дело', 'досудебная претензия'], ['⚖️ PRO / Суд', '{pro} ⭐ за дело', '8 документов, расчёт по дням, маршрут для суда'], ['🏢 Бизнес / ИП', '{biz} ⭐ в месяц', 'коммерческие договоры']], 'Оплата — Telegram Stars. Купленный здесь тариф применится к следующей проверке в приложении.'],
    en: ['💎 MAISONAX plans', [['🆓 Diagnosis', 'free', 'risk index, violations, refund amount'], ['📄 Basic', '{base} ⭐ per case', 'pre-trial claim'], ['⚖️ PRO / Court', '{pro} ⭐ per case', '8 documents, day-by-day calculation, court route'], ['🏢 Business', '{biz} ⭐ per month', 'commercial contracts']], 'Paid with Telegram Stars. A plan bought here applies to your next check in the app.'],
    hy: ['💎 MAISONAX սակագներ', [['🆓 Ախտորոշում', 'անվճար', 'ռիսկի ինդեքս, խախտումներ'], ['📄 Բազային', '{base} ⭐ մեկ գործ', 'մինչդատական պահանջ'], ['⚖️ PRO / Դատարան', '{pro} ⭐ մեկ գործ', '8 փաստաթուղթ, հաշվարկ'], ['🏢 Բիզնես', '{biz} ⭐ ամսական', 'առևտրային պայմանագրեր']], 'Վճարում՝ Telegram Stars։ Գնված սակագինը կկիրառվի հաջորդ ստուգման համար։']
  };
  const sendPricing = (chat, l) => { const P = PL[l] || PL.ru, st = db().settings.stars, f = x => x.replace(/\{(\w+)\}/g, (_, k) => st[k]); return send(chat, fill(l, 'pricing'), priceKb(l), [H2(P[0]), kvB(P[1].map(r => [r[0], [rb(f(r[1])), ' — ', r[2]]])), rp(ri(P[2]))]); };
  const refLink = u => BOTNAME ? `https://t.me/${BOTNAME}?start=ref_${u.id}` : '';
  async function sendInvite(u, l) {
    const link = refLink(u); if (!link) return send(u.id, tx(l, 'help'));
    const share = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(tx(l, 'share_text'));
    return send(u.id, tx(l, 'invite', { link: esc(link), n: u.invited || 0 }), kb([[url(tx(l, 'b_share'), share)]]));
  }
  async function sendInvoice(u, l, tier) {
    const amount = db().settings.stars[tier];
    return tg('sendInvoice', { chat_id: u.id, title: tx(l, 'inv_title', { t: tierN(l, tier) }).slice(0, 32), description: tx(l, 'inv_desc_' + tier), payload: JSON.stringify({ uid: u.id, tier, src: 'bot' }), currency: 'XTR', prices: [{ label: tierN(l, tier), amount }] });
  }
  // вложения: копия сообщения (фото, документ, голосовое) уходит оператору или клиенту
  const mediaKind = m => m.photo ? '🖼 Фото' : m.document ? '📄 ' + (m.document.file_name || 'Документ') : m.voice ? '🎤 Голосовое' : m.video ? '🎬 Видео' : m.audio ? '🎵 Аудио' : m.sticker ? '' : '';
  const copyTo = (to, from, mid) => tg('copyMessage', { chat_id: to, from_chat_id: from, message_id: mid });
  const langKb = () => kb([[cb('🇷🇺 Русский', 'lang:ru'), cb('🇬🇧 English', 'lang:en'), cb('🇦🇲 Հայերեն', 'lang:hy')]]);

  async function callOperator(u, text) {
    const D = db(), l = LG(u);
    const ex = core.openTicketOf(D, u.id);
    if (ex) { if (text) { const fx = core.userMsg(D, u, ex, text, 'bot'); save(); await handleFx(fx); } return send(u.id, tx(l, 'have_open', { num: ex.id }), clientKb(ex, l)); }
    const r = core.newTicket(D, u, { channel: 'bot', text, category: 'bot' }); save();
    await handleFx(r.fx);
  }

  // ───────── статистика и очередь для команды ─────────
  async function sendStats(op) {
    const s = core.handle(db(), op, 'GET', 'admin/stats').j;
    const text = `📊 <b>MAISONAX · сводка</b>\n\n👥 Пользователей: <b>${fmtN(s.users)}</b>${s.newToday ? ` (+${s.newToday} сегодня)` : ''}\n🟢 Активны за 7 дней: <b>${fmtN(s.active7)}</b>\n🔍 Аудитов: <b>${fmtN(s.audits)}</b>\n💎 Выручка: <b>${fmtN(s.revenueStars)} ⭐</b> · платежей ${s.payments}\n\n🎧 <b>Поддержка</b>\nЖдут оператора: <b>${s.waiting}</b>\nВ работе: <b>${s.active}</b>\nМои диалоги: <b>${s.mine}</b>\nНа смене: <b>${s.onShift} из ${s.staff}</b>\nОценка: <b>${s.rating ? s.rating + ' ★' : '—'}</b> · ответ в среднем <b>${s.avgResponseMin || '—'} мин</b>\n\n${s.open ? '🕘 Сейчас рабочее время' : '🌙 Сейчас нерабочее время'}`;
    const blocks = [H2('📊 MAISONAX · сводка'), kvB([['👥 Пользователи', fmtN(s.users) + (s.newToday ? ` (+${s.newToday} сегодня)` : '')], ['🟢 Активны за 7 дней', fmtN(s.active7)], ['🔍 Аудитов', fmtN(s.audits)], ['💎 Выручка', `${fmtN(s.revenueStars)} ⭐ · платежей ${s.payments}`], ['🎁 По приглашениям', String(s.refs || 0)]]),
      rp(rb('🎧 Поддержка')), kvB([['Ждут оператора', String(s.waiting)], ['В работе', String(s.active)], ['Мои диалоги', String(s.mine)], ['На смене', `${s.onShift} из ${s.staff}`], ['Оценка', s.rating ? s.rating + ' ★' : '—'], ['Первый ответ', s.avgResponseMin ? s.avgResponseMin + ' мин' : '—']]), rp(ri(s.open ? '🕘 Сейчас рабочее время' : '🌙 Сейчас нерабочее время'))];
    return send(op.id, text, kb([[app('📊 Панель администратора', 'admin', 'primary')], [cb(`🆘 Очередь (${s.waiting})`, 'q:list'), cb(op.onShift !== false ? '🟢 На смене' : '⚪ Не на смене', 'sh:t')]]), blocks);
  }
  async function sendQueue(op) {
    const D = db(), w = D.tickets.filter(t => t.status === 'waiting').sort((a, b) => a.createdAt - b.createdAt), mine = D.tickets.filter(t => t.status === 'active' && t.assignee === op.id);
    const line = t => `${t.priority === 'high' ? '🔥' : ST_EM[t.status]} <b>#T${t.id}</b> · ${esc(core.short(U(t.uid)))} — ${esc((t.subject || '').slice(0, 40))}`;
    const text = `🎧 <b>Очередь поддержки</b>\n\n<b>Ждут оператора: ${w.length}</b>\n${w.slice(0, 10).map(line).join('\n') || '<i>никого нет</i>'}\n\n<b>Мои диалоги: ${mine.length}</b>\n${mine.slice(0, 10).map(line).join('\n') || '<i>нет</i>'}`;
    return send(op.id, text, kb([...w.slice(0, 6).map(t => [cb(`✋ Взять #T${t.id} · ${core.short(U(t.uid))}`, `sp:tk:${t.id}`, 'primary')]), ...mine.slice(0, 4).map(t => [cb(`✍️ Отвечать в #T${t.id}`, `sp:wr:${t.id}`, 'success')]), [app('💬 Все обращения', 'admin', 'primary')]]));
  }
  const replyOn = (op, t) => send(op.id, `✍️ <b>Режим ответа</b> · #T${t.id}\n\nВсе ваши сообщения уходят клиенту <b>${esc(core.name(U(t.uid)))}</b>.\n<i>Выйти: /leave</i>`, kb([[cb('⏹ Выйти из режима', 'sp:lv'), cb('✖ Закрыть диалог', `sp:cl:${t.id}`, 'danger')]]));

  // ───────── события из ядра ─────────
  async function handleFx(list) {
    const D = db(), s = D.settings;
    for (const f of list || []) {
      try {
        const t = f.tid ? findT(f.tid) : null, cu = t ? U(t.uid) : null, l = LG(cu);
        if (f.t === 'ticket_new' && t) {
          if (f.requeue) { await notifyStaff(t, '↩️ <b>Диалог вернулся в очередь</b>'); continue; }
          if (s.notify.tickets) await notifyStaff(t, '🆘 <b>Вызов оператора</b>');
          if (t.channel === 'bot') await send(t.uid, tx(l, 'call_ok', { num: t.id }) + (f.auto ? '\n\n' + tx(l, 'off_hours', { t: esc(f.auto) }).replace('🌙', core.isOpenNow(s) ? '🕐' : '🌙') : '') + '\n\n' + tx(l, 'call_hint'), clientKb(t, l));
        }
        if (f.t === 'user_msg' && t) {
          if (t.status === 'active' && t.assignee && U(t.assignee)) await sendCard(t, U(t.assignee), '💬 <b>Новое сообщение клиента</b>');
          else await refreshCards(t);
        }
        if (f.t === 'assigned' && t) {
          await refreshCards(t);
          const op = U(f.op);
          await send(t.uid, tx(l, f.prev ? 'switched' : 'connected', { n: esc(core.short(op)) }), clientKb(t, l));
          if (f.by !== f.op && op) await sendCard(t, op, '↪ <b>Вам передан диалог</b>');
        }
        if (f.t === 'staff_msg' && t) {
          const m = t.msgs.find(x => x.id === f.mid);
          if (m) await send(t.uid, tx(l, 'op_says', { n: esc(m.name), text: esc(m.text) }), kb([[app(tx(l, 'b_reply_app'), 'support=' + t.id), cb(tx(l, 'b_end'), `sp:cc:${t.id}`, 'danger')]]));
        }
        if (f.t === 'closed' && t) {
          await refreshCards(t);
          if (!(f.byUser && t.channel === 'app' && !f.fromBot)) await send(t.uid, tx(l, 'closed', { num: t.id }) + (t.rating ? '' : '\n\n' + tx(l, 'rate_ask')), t.rating ? undefined : rateKb(t, l));
          Object.keys(D.bot.cur).forEach(k => { if (D.bot.cur[k] === t.id) delete D.bot.cur[k]; });
        }
        if (f.t === 'rated' && t) {
          await refreshCards(t);
          if (s.notify.ratings && t.assignee) await send(t.assignee, t.rating ? `⭐ <b>Оценка клиента: ${t.rating}/5</b> · #T${t.id}\n${'★'.repeat(t.rating)}${'☆'.repeat(5 - t.rating)} — ${esc(core.name(cu))}` : `⏭ Клиент пропустил оценку · #T${t.id}`);
        }
        if (f.t === 'sla' && t) {
          const head = f.kind === 'w' ? `⏰ <b>Клиент ждёт оператора уже ${f.min} мин</b>` : `⏰ <b>Клиент ждёт ответа уже ${f.min} мин</b>`;
          await notifyStaff(t, head, f.kind === 'r' && t.assignee && U(t.assignee) ? [U(t.assignee)] : null);
        }
        if (f.t === 'refresh' && t) await refreshCards(t);
        if (f.t === 'audit_done') {
          const au = U(f.uid); if (!au) continue; const al = LG(au);
          const sum = `${fmtN(f.refund)} ${f.cc === 'am' ? '֏' : '₽'}`, st = D.settings.stars;
          await send(au.id, tx(al, f.refund > 0 ? 'audit_done' : 'audit_done0', { n: f.n, crit: f.crit, sum }), kb([[app(tx(al, 'b_open'), 'check', 'primary')], D.settings.starsEnabled ? [cb(tx(al, 'b_buy_pro', { n: st.pro }), 'pay:pro', 'success')] : [], [cb(tx(al, 'b_op'), 'op:call')]]));
        }
        if (f.t === 'ref') { const r = U(f.uid), nu = U(f.newId); if (r && nu) await send(r.id, tx(LG(r), 'ref_joined', { n: esc(core.short(nu)), c: r.invited || 1 })); }
        if (f.t === 'newuser' && s.notify.newUsers) { const nu = U(f.uid); if (nu) for (const a of core.staffList(D).filter(core.isAdmin)) await send(a.id, `👋 <b>Новый пользователь</b>\n${esc(core.name(nu))}${nu.username ? ' · @' + esc(nu.username) : ''} · ${esc((nu.lang || 'ru').toUpperCase())}`, kb([[app('👥 Пользователи', 'admin-users', 'primary')]])); }
        if (f.t === 'payment') {
          const p = D.payments.find(x => x.id === f.pid), pu = p && U(p.uid); if (!p) continue;
          const sum = p.currency === 'XTR' ? `${fmtN(p.amount)} ⭐` : `${fmtN(p.amount)} ${p.currency === 'AMD' ? '֏' : '₽'}`;
          if (p.method === 'stars') await send(p.uid, tx(LG(pu), p.via === 'bot' && p.tier !== 'biz' ? 'pay_ok_credit' : 'pay_ok', { tier: esc(tierN(LG(pu), p.tier)), sum }), kb([[app(p.via === 'bot' ? tx(LG(pu), 'b_check') : tx(LG(pu), 'b_open'), p.via === 'bot' ? 'check' : '', 'primary')]]));
          if (s.notify.payments) for (const a of core.staffList(D).filter(core.isAdmin)) await send(a.id, `💳 <b>Новая оплата</b> · #${p.id}\n\n<b>Клиент:</b> ${esc(core.name(pu))}${pu && pu.username ? ' · @' + esc(pu.username) : ''}\n<b>Тариф:</b> ${esc(p.tierName)}\n<b>Сумма:</b> ${sum}\n<b>Способ:</b> ${p.method === 'stars' ? 'Telegram Stars' : 'демо-оплата'}`, kb([[app('💳 Платежи', 'admin-pay', 'primary')]]));
        }
        if (f.t === 'refund') {
          const p = D.payments.find(x => x.id === f.pid); if (!p) continue;
          if (p.method === 'stars' && p.chargeId) await tg('refundStarPayment', { user_id: +p.uid, telegram_payment_charge_id: p.chargeId });
          await send(p.uid, tx(LG(U(p.uid)), 'refund', { id: p.id, sum: p.currency === 'XTR' ? `${fmtN(p.amount)} ⭐` : fmtN(p.amount) + ' ' + p.currency }));
        }
        if (f.t === 'grant') { const gu = U(f.uid); await send(f.uid, tx(LG(gu), 'grant', { tier: tierN(LG(gu), f.kind === 'biz' ? 'biz' : 'pro'), days: f.days }), kb([[app(tx(LG(gu), 'b_open'), '', 'primary')]])); }
        if (f.t === 'role' && f.role === 'user') { await tg('deleteMyCommands', { scope: { type: 'chat', chat_id: +f.uid } }); Object.keys(D.bot.cur).forEach(k => { if (k === String(f.uid)) delete D.bot.cur[k]; }); continue; }
        if (f.t === 'role') await tg('setMyCommands', { scope: { type: 'chat', chat_id: +f.uid }, commands: STAFF_CMDS });
        if (f.t === 'role') await send(f.uid, `🎧 <b>Вы в команде MAISONAX</b>\n\nРоль: <b>${f.role === 'admin' ? 'Администратор' : 'Оператор поддержки'}</b>\nКарточки новых обращений будут приходить сюда — с кнопками «Взять», «Передать», «Закрыть».\n\n<b>Команды</b>\n/queue — очередь обращений\n/stats — сводка\n/shift — на смене / не на смене\n/leave — выйти из режима ответа`, kb([[app('📊 Панель администратора', 'admin', 'primary')]]));
        if (f.t === 'broadcast') {
          const b = D.broadcasts.find(x => x.id === f.bid); if (!b) continue;
          // рассылка идёт отдельно от очереди событий: чаты с клиентами не ждут, пока она закончится
          // на Netlify рассылку выполняет отдельная фоновая функция (обычная живёт секунды)
          if (o.onBroadcast) await o.onBroadcast(b.id, f.ids);
          else runBroadcast(b.id, f.ids).catch(e => console.error('[broadcast]', e.message));
        }
      } catch (e) { console.error('[bot fx]', f.t, e.message); }
    }
    save();
  }

  // ───────── входящие обновления ─────────
  const rl = new Map();
  const tooFast = id => { const n = Date.now(), a = (rl.get(id) || []).filter(x => n - x < 10000); a.push(n); rl.set(id, a); return a.length > 8; };
  async function onUpdate(up) {
    if (EMO_ON) { const E = emoS(); if (!E.at || Date.now() - E.at > 7 * 864e5) await emoLoad().catch(() => {}); }
    const D = db();
    if (up.pre_checkout_query) return o.onPreCheckout(up.pre_checkout_query);
    if (up.callback_query) return onCallback(up.callback_query);
    const m = up.message; if (!m || !m.from || m.from.is_bot || m.chat.type !== 'private') return;
    const u = core.upsertUser(D, m.from, o.ADMIN_IDS, o.SUPPORT_IDS), l = LG(u), staff = core.isStaff(u);
    if (u._fresh) await handleFx([{ t: 'newuser', uid: u.id }]);
    if (u.tgGone) delete u.tgGone;
    save();
    if (m.successful_payment) return o.onPaid(u, m.successful_payment);
    if (u.blocked && !staff) return send(m.chat.id, tx(l, 'blocked'));
    let text = (m.text || '').trim();
    if (!text && m.caption && !m.photo && !m.document && !m.voice && !m.video) text = m.caption.trim();
    const k = BTN_TEXT[text]; const cmd = staff && STAFF_BTN[text] ? STAFF_BTN[text] : k === 'b_op' ? '/operator' : k === 'b_tickets' ? '/tickets' : k === 'b_help' ? '/help' : k === 'b_lang' ? '/lang' : (/^\/\w+/.exec(text) || [''])[0].split('@')[0];
    if (cmd === '/start') {
      const arg = text.split(/\s+/)[1] || '';
      if (/^ref_\d+$/.test(arg)) { const r = core.applyRef(D, u, arg.slice(4)); if (r) { save(); await handleFx([{ t: 'ref', uid: r.id, newId: u.id }]); } }
      if (arg === 'pricing') return sendPricing(u.id, l);
      if (arg === 'faq') return send(u.id, tx(l, 'faq_h'), faqList(l));
      await send(m.chat.id, (D.settings.welcome ? `⚖️ <b>MAISONAX</b>\n\n${esc(D.settings.welcome)}` : tx(l, 'welcome')), startKb(l, staff));
      if (arg === 'operator') return callOperator(u, '');
      return send(m.chat.id, staff ? '🎧 <b>Меню команды внизу</b>\n\n📥 <b>Очередь обращений</b> — кто ждёт ответа\n📊 <b>Сводка за сегодня</b> — обращения, оплаты, новые клиенты\n🟢 <b>Моя смена</b> — получать новые обращения или нет\n↩️ <b>Выйти из ответа</b> — перестать писать клиенту\n⚙️ <b>Панель администратора</b> — всё управление в приложении' : tx(l, 'menu_on'), staff ? staffKb() : replyKb(l));
    }
    if (cmd === '/help') return send(m.chat.id, staff ? `🎧 <b>Как работать в боте</b>\n\n📥 <b>Очередь обращений</b> — список клиентов, которые ждут ответа\n📊 <b>Сводка за сегодня</b> — обращения, оплаты, новые клиенты\n🟢 <b>Моя смена</b> — включить или выключить получение новых обращений\n↩️ <b>Выйти из ответа</b> — перестать писать текущему клиенту\n\n<b>Как ответить клиенту</b>\n• нажмите «✍️ Отвечать здесь» под карточкой обращения — дальше всё, что вы напишете, уйдёт клиенту;\n• или ответьте (reply) прямо на карточку.\n\nВсё остальное — в «⚙️ Панели администратора».` : tx(l, 'help'), kb([[app(staff ? '📊 Панель администратора' : tx(l, 'b_open'), staff ? 'admin' : '', 'primary')], staff ? [] : [cb(tx(l, 'b_op'), 'op:call')]]));
    if (cmd === '/lang') return send(m.chat.id, tx(l, 'lang_pick'), langKb());
    if (cmd === '/pricing') return sendPricing(u.id, l);
    if (cmd === '/faq') return send(u.id, tx(l, 'faq_h'), faqList(l));
    if (cmd === '/check') return send(u.id, tx(l, 'check_go'), kb([[app(tx(l, 'b_check'), 'check', 'success')]]));
    if (cmd === '/invite') return sendInvite(u, l);
    if (staff) {
      if (cmd === '/emoji') {
        const E = await emoLoad(/обнов|refresh/i.test(text) || !emoS().map).catch(() => emoS()); const keys = Object.keys(E.map || {});
        const st = !EMO_ON ? 'выключены (CUSTOM_EMOJI=off)' : E.err ? 'набор не загрузился: ' + esc(E.err) : E.off && Date.now() - E.off < 864e5 ? 'Telegram пока не принимает значки (нужен Telegram Premium у владельца бота). Повторная попытка через сутки.' : 'включены';
        return send(u.id, `🎨 <b>Фирменные эмодзи</b>\nНабор: <b>${esc(E.title || EMO_SET)}</b> · значков: <b>${keys.length}</b>\nСтатус: ${st}${keys.length ? '\n\nЗаменяются эмодзи: ' + keys.slice(0, 80).join(' ') : ''}\n\n<i>Обновить набор: /emoji обновить</i>`);
      }
      if (cmd === '/stats' || cmd === '/admin') return sendStats(u);
      if (cmd === '/queue') return sendQueue(u);
      if (cmd === '/richtest') { const t0 = D.tickets[D.tickets.length - 1]; if (!t0) return send(u.id, 'Нет обращений для примера.'); const r = await tg('sendRichMessage', { chat_id: u.id, rich_message: { blocks: cardBlocks(t0).concat(kbBlocks(cardKb(t0, u)) || []) } }); return legacySend(u.id, r.ok ? '✅ Rich Messages работают: карточка выше отправлена как rich-сообщение.' : '⚠️ Telegram не принял rich-сообщение: ' + esc(r.description || '?') + '\nБот продолжит работать в обычном HTML-режиме.'); }
      if (cmd === '/shift') { u.onShift = u.onShift === false; save(); return send(u.id, u.onShift ? '🟢 <b>Вы на смене</b>\nНовые обращения будут приходить вам.' : '⚪ <b>Вы не на смене</b>\nНовые обращения приходят коллегам на смене.', kb([[cb(u.onShift ? '⚪ Уйти со смены' : '🟢 Выйти на смену', 'sh:t')]])); }
      if (cmd === '/leave') { delete D.bot.cur[u.id]; save(); return send(u.id, '✅ Режим ответа выключен.'); }
      if (cmd) return;
      // ответ клиенту: reply на карточку или режим ответа
      const rt = m.reply_to_message && D.bot.tm[u.id + ':' + m.reply_to_message.message_id];
      const tid = rt || D.bot.cur[u.id];
      if (!text) {
        const kind = mediaKind(m); if (!kind) return;
        const tt = tid && findT(tid); if (!tt) return send(u.id, '💡 Чтобы отправить вложение клиенту, ответьте (reply) на карточку обращения или включите «✍️ Отвечать здесь».'); if (tt.status === 'closed') return send(u.id, '⚠️ Диалог закрыт — вложение не доставлено.');
        await copyTo(tt.uid, u.id, m.message_id);
        const r = core.staffMsg(D, u, tt, kind + (m.caption ? ' · ' + m.caption : ''), { via: 'bot' }); save();
        await handleFx(r.fx.filter(f => f.t !== 'staff_msg'));
        return tg('setMessageReaction', { chat_id: u.id, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👌' }] });
      }
      if (!tid) return send(u.id, '💡 Чтобы ответить клиенту, <b>ответьте (reply) на карточку обращения</b> или нажмите «✍️ Отвечать здесь».\n\nОчередь: /queue', kb([[cb('🆘 Очередь', 'q:list'), app('💬 Обращения', 'admin', 'primary')]]));
      const t = findT(tid); if (!t) return;
      const r = core.staffMsg(D, u, t, text, { via: 'bot' });
      if (r.err) return send(u.id, '⚠️ ' + esc(r.err));
      save(); await handleFx(r.fx);
      return tg('setMessageReaction', { chat_id: u.id, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👌' }] });
    }
    // клиент
    if (cmd === '/ask') { const qq = text.replace(/^\/ask(@\w+)?\s*/i, '').trim(); if (!qq) return send(u.id, tx(l, 'ai_usage')); if (tooFast(u.id)) return send(u.id, tx(l, 'too_fast')); return askAI(u, l, qq); }
    if (cmd === '/operator') return callOperator(u, '');
    if (cmd === '/endchat') { const t = core.openTicketOf(D, u.id); if (!t) return send(u.id, tx(l, 'no_open')); const fx = core.closeTicket(D, t, u, true).map(f => Object.assign(f, { fromBot: true })); save(); return handleFx(fx); }
    if (cmd === '/tickets') {
      const list = D.tickets.filter(t => t.uid === u.id).sort((a, b) => b.updatedAt - a.updatedAt);
      if (!list.length) return send(u.id, tx(l, 'tickets_none'), kb([[cb(tx(l, 'b_op'), 'op:call', 'primary')]]));
      const st = t => t.status === 'active' ? tx(l, 'st_active', { n: esc(core.short(U(t.assignee))) }) : tx(l, 'st_' + t.status);
      return send(u.id, tx(l, 'tickets_h') + '\n\n' + list.slice(0, 8).map(t => `<b>#T${t.id}</b> · ${esc((t.subject || '').slice(0, 40))}\n${st(t)}${t.rating ? ' · ' + '★'.repeat(t.rating) : ''}`).join('\n\n'), kb([...list.filter(t => t.status !== 'closed').slice(0, 2).map(t => [cb(tx(l, 'b_end') + ' #T' + t.id, `sp:cc:${t.id}`, 'danger')]), [app(tx(l, 'tickets_all'), 'support', 'primary')]]));
    }
    if (cmd) return send(u.id, tx(l, 'help'), startKb(l));
    if (tooFast(u.id)) return send(u.id, tx(l, 'too_fast'));
    const open = core.openTicketOf(D, u.id);
    if (!text) {
      const kind = mediaKind(m); if (!kind) return send(u.id, tx(l, 'text_only'));
      if (!open) { const vc = m.voice && o.transcribe ? m.voice.file_id : null; D.bot.pend[u.id] = { media: m.message_id, kind: kind + (m.caption ? ' · ' + m.caption : ''), voice: vc || undefined }; save(); return send(u.id, tx(l, 'media_ask'), kb([vc && o.onAsk ? [cb(tx(l, 'b_ask_voice'), 'ai:voice', 'primary')] : null, [cb(tx(l, 'b_send'), 'op:send', 'success')]])); }
      const fx = core.userMsg(D, u, open, kind + (m.caption ? ' · ' + m.caption : ''), 'bot'); save();
      const to = open.status === 'active' && open.assignee ? [U(open.assignee)] : core.onShift(D);
      for (const op of to) if (op) await copyTo(op.id, u.id, m.message_id);
      await handleFx(fx);
      return tg('setMessageReaction', { chat_id: u.id, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👌' }] });
    }
    if (open) { const fx = core.userMsg(D, u, open, text, 'bot'); save(); await handleFx(fx); return tg('setMessageReaction', { chat_id: u.id, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👌' }] }); }
    D.bot.pend[u.id] = text.slice(0, 4000); save();
    return send(u.id, tx(l, 'ask_send', { q: quote(text) }), kb([o.onAsk ? [cb(tx(l, 'b_ask'), 'ai:ask', 'primary')] : null, [cb(tx(l, 'b_send'), 'op:send', 'success')], [app(tx(l, 'b_open'), '', 'primary')]]));
  }

  // ── вопрос ИИ-юристу из чата: ответ придёт отдельным сообщением из фона ──
  async function askAI(u, l, text) {
    if (!o.onAsk) return send(u.id, tx(l, 'ai_off'));
    const body = { mode: 'consult', lang: l, cc: u.country === 'am' ? 'am' : 'ru', aud: 'person', messages: [{ role: 'user', content: String(text).slice(0, 8000) }] };
    let r; try { r = await o.onAsk(u, body, u.id); } catch (e) { r = { s: 500, j: {} }; }
    if (r.s === 200) { const qd = r.j.quota; return send(u.id, tx(l, 'ai_wait') + (qd && !qd.unlimited ? '\n<i>' + tx(l, 'ai_left', { n: qd.left }) + '</i>' : '')); }
    if (r.s === 429) return send(u.id, tx(l, 'ai_limit'), priceKb(l));
    if (r.s === 503) return send(u.id, tx(l, 'ai_off'));
    return send(u.id, '⚠️ ' + esc((r.j && r.j.error) || 'Ошибка'));
  }
  async function onCallback(q) {
    const D = db(), u = core.upsertUser(D, q.from, o.ADMIN_IDS, o.SUPPORT_IDS), l = LG(u), data = q.data || '';
    const chat = q.message && q.message.chat.id, mid = q.message && q.message.message_id;
    const p = data.split(':');
    if (p[0] === 'lang' && !/^(ru|en|hy)$/.test(p[1] || '')) return answer(q.id);
    if (u.blocked && !core.isStaff(u) && p[0] !== 'lang') return answer(q.id, tx(l, 'blocked'), true);
    if (p[0] === 'lang') { u.lang = p[1]; save(); await answer(q.id, tx(p[1], 'lang_ok')); await edit(chat, mid, tx(p[1], 'lang_ok')); return send(u.id, tx(p[1], 'menu_on'), core.isStaff(u) ? undefined : replyKb(p[1])); }
    if (p[0] === 'm' && p[1] === 'price') { await answer(q.id); return sendPricing(u.id, l); }
    if (p[0] === 'm' && p[1] === 'invite') { await answer(q.id); return sendInvite(u, l); }
    if (p[0] === 'faq') { await answer(q.id); const F = T[l].faq || T.ru.faq; if (p[1] === 'open') return send(u.id, tx(l, 'faq_h'), faqList(l)); if (p[1] === 'l') return chat ? edit(chat, mid, tx(l, 'faq_h'), faqList(l)) : send(u.id, tx(l, 'faq_h'), faqList(l)); const it = F[+p[1]]; if (!it) return; return edit(chat, mid, `❓ <b>${esc(it[0])}</b>\n\n${it[1].replace(/\{(\w+)\}/g, (_, k) => D.settings.stars[k] != null ? D.settings.stars[k] : '')}`, kb([[cb(tx(l, 'b_back'), 'faq:l')], [cb(tx(l, 'b_op'), 'op:call'), app(tx(l, 'b_open'), '', 'primary')]])); }
    if (p[0] === 'pay') { if (!core.TIERS[p[1]] || !D.settings.starsEnabled) return answer(q.id, 'Оплата сейчас недоступна', true); await answer(q.id); return sendInvoice(u, l, p[1]); }
    if (p[0] === 'm') { await answer(q.id); return p[1] === 'help' ? send(u.id, tx(l, 'help'), kb([[app(tx(l, 'b_open'), '', 'primary')], [cb(tx(l, 'b_op'), 'op:call')]])) : send(u.id, tx(l, 'lang_pick'), langKb()); }
    if (p[0] === 'news') { u.botNews = false; save(); await answer(q.id); return send(u.id, tx(l, 'unsub_ok')); }
    if (p[0] === 'ai') {
      await answer(q.id);
      const pend = D.bot.pend[u.id]; delete D.bot.pend[u.id]; save(); if (chat) await stripKb(chat, mid);
      if (p[1] === 'ask' && typeof pend === 'string' && pend.trim()) return askAI(u, l, pend);
      if (p[1] === 'voice' && pend && pend.voice && o.transcribe) {
        let heard = ''; try { heard = await o.transcribe(pend.voice, l); } catch (e) { heard = ''; }
        if (!heard) return send(u.id, tx(l, 'ai_noheard'));
        await send(u.id, tx(l, 'ai_heard', { q: esc(heard.slice(0, 600)) }));
        return askAI(u, l, heard);
      }
      return send(u.id, tx(l, 'ai_usage'));
    }
    if (p[0] === 'op') {
      await answer(q.id);
      if (u.blocked) return send(u.id, tx(l, 'blocked'));
      if (p[1] === 'send') { const pend = D.bot.pend[u.id] || ''; delete D.bot.pend[u.id]; const text = typeof pend === 'string' ? pend : pend.kind; if (chat) await stripKb(chat, mid); await callOperator(u, text); if (pend && pend.media) { const t = core.openTicketOf(D, u.id), to = t && t.status === 'active' && t.assignee && U(t.assignee) ? [U(t.assignee)] : core.onShift(D); for (const op of to) await copyTo(op.id, u.id, pend.media); } return; }
      return callOperator(u, '');
    }
    if (p[0] === 'q') { await answer(q.id); return core.isStaff(u) ? sendQueue(u) : null; }
    if (p[0] === 'sh') { if (!core.isStaff(u)) return answer(q.id); u.onShift = u.onShift === false; save(); await answer(q.id, u.onShift ? '🟢 Вы на смене' : '⚪ Вы не на смене'); return edit(chat, mid, u.onShift ? '🟢 <b>Вы на смене</b>\nНовые обращения будут приходить вам.' : '⚪ <b>Вы не на смене</b>\nНовые обращения приходят коллегам на смене.', kb([[cb(u.onShift ? '⚪ Уйти со смены' : '🟢 Выйти на смену', 'sh:t')]])); }
    if (p[0] !== 'sp') return answer(q.id);
    const act = p[1], t = p[2] ? findT(p[2]) : null;
    if (act === 'lv') { delete D.bot.cur[u.id]; save(); await answer(q.id, 'Режим ответа выключен'); return edit(chat, mid, '✅ Режим ответа выключен.'); }
    if (!t) return answer(q.id, 'Обращение не найдено', true);
    // действия клиента
    if (act === 'cc' || act === 'rt' || act === 'rs') {
      if (t.uid !== u.id) return answer(q.id, 'Нет доступа', true);
      if (act === 'cc') { await answer(q.id); await stripKb(chat, mid); if (t.status === 'closed') return; const fx = core.closeTicket(D, t, u, true).map(f => Object.assign(f, { fromBot: true })); save(); return handleFx(fx); }
      if (t.status !== 'closed') return answer(q.id);
      if (t.rating || t.ratingSkipped) { await answer(q.id); return stripKb(chat, mid); }
      const fx = core.rate(D, t, act === 'rt' ? +p[3] : 0); save();
      await answer(q.id, act === 'rt' ? '★'.repeat(+p[3]) : '');
      await edit(chat, mid, tx(l, 'closed', { num: t.id }) + '\n\n' + (act === 'rt' ? tx(l, 'rate_thanks', { stars: '★'.repeat(t.rating || +p[3]) }) : tx(l, 'rate_skip')));
      return handleFx(fx);
    }
    // действия команды
    if (!core.isStaff(u)) return answer(q.id, 'Нет доступа', true);
    const run = async (path, body, okMsg) => { const r = core.handle(D, u, 'POST', path, body); save(); if (r.s >= 400) { await answer(q.id, r.j.error, true); return null; } await answer(q.id, okMsg); await handleFx(r.fx); return r; };
    if (act === 'tk' || act === 'tf') {
      if (t.status === 'closed') return answer(q.id, 'Диалог уже закрыт', true);
      if (act === 'tk' && t.status === 'active' && t.assignee && t.assignee !== u.id) return answer(q.id, 'Уже ведёт: ' + core.short(U(t.assignee)), true);
      const r = await run(`admin/tickets/${t.id}`, { take: true, force: act === 'tf' }, 'Вы подключены к диалогу');
      if (r) { D.bot.cur[u.id] = t.id; save(); if (!t.tg[u.id]) await sendCard(t, u); return replyOn(u, t); }
      return;
    }
    if (act === 'wr') { if (t.status === 'closed') return answer(q.id, 'Диалог закрыт', true); if (t.assignee !== u.id) return answer(q.id, 'Сначала возьмите диалог', true); D.bot.cur[u.id] = t.id; save(); await answer(q.id, 'Режим ответа включён'); return replyOn(u, t); }
    if (act === 'tr') {
      const ops = core.staffList(D).filter(x => x.id !== (t.assignee || '') );
      if (!ops.length) return answer(q.id, 'Нет других операторов', true);
      await answer(q.id, 'Выберите оператора');
      return edit(chat, mid, cardText(t, '↪ <b>Кому передать диалог?</b>'), kb([...ops.map(x => [cb(`${x.role === 'admin' ? '👑' : '🎧'} ${core.short(x)}${x.onShift === false ? ' · не на смене' : ''}`, `sp:to:${t.id}:${x.id}`, 'primary')]), [cb('← Назад', `sp:bk:${t.id}`)]]));
    }
    if (act === 'to') { const to = U(p[3]); const r = await run(`admin/tickets/${t.id}`, { transfer: p[3] }, 'Передано: ' + core.short(to)); if (r) { if (D.bot.cur[u.id] === t.id) delete D.bot.cur[u.id]; save(); } return edit(chat, mid, cardText(t), cardKb(t, u)); }
    if (act === 'qr') { await answer(q.id); const qr = D.settings.quickReplies || []; if (!qr.length) return send(u.id, 'Шаблонов нет — добавьте их в Настройках панели.'); return edit(chat, mid, cardText(t, '⚡ <b>Выберите шаблон ответа</b>'), kb([...qr.slice(0, 8).map((x, i) => [cb(x.replace('{op}', core.short(u)).slice(0, 60), `sp:qs:${t.id}:${i}`)]), [cb('← Назад', `sp:bk:${t.id}`)]])); }
    if (act === 'qs') { const x = (D.settings.quickReplies || [])[+p[3]]; if (!x) return answer(q.id); const r = core.staffMsg(D, u, t, x.replace('{op}', core.short(u)), { via: 'bot' }); save(); if (r.err) return answer(q.id, r.err, true); await answer(q.id, 'Отправлено клиенту'); await handleFx(r.fx); return edit(chat, mid, cardText(t), cardKb(t, u)); }
    if (act === 'bk') { await answer(q.id); return edit(chat, mid, cardText(t), cardKb(t, u)); }
    if (act === 'cl') { await answer(q.id); return edit(chat, mid, cardText(t, '❓ <b>Закрыть диалог?</b>'), kb([[cb('Да, закрыть', `sp:cy:${t.id}`, 'danger'), cb('Отмена', `sp:bk:${t.id}`)]])); }
    if (act === 'cy') { await run(`admin/tickets/${t.id}`, { close: true }, 'Диалог закрыт'); return edit(chat, mid, cardText(t), cardKb(t, u)); }
    return answer(q.id);
  }

  async function runBroadcast(bid, ids) {
    const D = db(), b = D.broadcasts.find(x => x.id === bid); if (!b) return;
    const f = { ids };
            let okN = 0;
            for (const id of f.ids) { const bu = U(id), bl = LG(bu); if (!bu || bu.blocked || bu.botNews === false) continue; const r = await send(id, tx(bl, 'news', { title: esc(b.title || tx(bl, 'news_t')), text: esc(b.text) }), kb([b.button ? [app(tx(bl, 'b_open'), '', 'primary')] : [], [cb(tx(bl, 'unsub'), 'news:off')]])); if (r && r.ok) okN++; await new Promise(x => setTimeout(x, 45)); }
            b.delivered = okN; b.doneAt = Date.now(); save();
  }
  const STAFF_CMDS = [{ command: 'queue', description: 'Очередь обращений' }, { command: 'emoji', description: 'Фирменные эмодзи' }, { command: 'stats', description: 'Сводка' }, { command: 'shift', description: 'На смене / не на смене' }, { command: 'leave', description: 'Выйти из режима ответа' }, { command: 'help', description: 'Помощь' }];
  async function setup(name) {
    await emoLoad(true).catch(() => {});
    BOTNAME = name || '';
    if (!https) console.warn('[bot] WEBAPP_URL должен начинаться с https:// — иначе кнопки приложения не появятся');
    else await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'MAISONAX', web_app: { url: WEBAPP_URL } } });
    const cm = l => [['start', { ru: 'Главное меню', en: 'Main menu', hy: 'Գլխավոր ընտրացանկ' }], ['operator', { ru: 'Позвать оператора', en: 'Call an operator', hy: 'Կանչել օպերատոր' }], ['endchat', { ru: 'Завершить диалог', en: 'End the chat', hy: 'Ավարտել զրույցը' }], ['check', { ru: 'Проверить договор', en: 'Check a contract', hy: 'Ստուգել պայմանագիրը' }], ['ask', { ru: 'Вопрос ИИ-юристу', en: 'Ask the AI lawyer', hy: 'Հարց ԻԻ իրավաբանին' }], ['pricing', { ru: 'Тарифы и оплата', en: 'Plans and payment', hy: 'Սակագներ' }], ['faq', { ru: 'Частые вопросы', en: 'FAQ', hy: 'Հարցեր' }], ['tickets', { ru: 'Мои обращения', en: 'My requests', hy: 'Իմ դիմումները' }], ['invite', { ru: 'Пригласить друга', en: 'Invite a friend', hy: 'Հրավիրել ընկերոջը' }], ['help', { ru: 'Помощь', en: 'Help', hy: 'Օգնություն' }], ['lang', { ru: 'Язык', en: 'Language', hy: 'Լեզու' }]].map(([c, d]) => ({ command: c, description: d[l] }));
    await tg('setMyCommands', { commands: cm('ru') });
    await tg('setMyCommands', { language_code: 'en', commands: cm('en') });
    await tg('setMyCommands', { language_code: 'hy', commands: cm('hy') });
    for (const op of core.staffList(db())) await tg('setMyCommands', { scope: { type: 'chat', chat_id: +op.id }, commands: STAFF_CMDS });
    await tg('setMyDescription', { description: 'MAISONAX — проверка договоров по праву России и Армении: риски, неустойка, переплата, претензии, жалобы и иски. Живой оператор поддержки.' });
    await tg('setMyShortDescription', { short_description: 'Проверка договоров (РФ/РА) и готовые документы для претензии и суда' });
  }

  const setName = n => { BOTNAME = n || ''; };
  return { emoLoad, emoStatus: () => emoS(), handleFx, onUpdate, setup, setName, runBroadcast, send, cardText, cardKb, cardBlocks, autoBlocks, T, tx };
};
