/* MAISONAX · ИИ-юрист в мини-приложении.
   Режимы: консультация, правовая позиция, составление документов, выжимка, чат с документом,
   обезличивание (на устройстве), перевод, скан → Word, риски для бизнеса. Голос: диктовка и озвучивание.
   Ответ идёт с сервера частями (/api/ai/start → /api/ai/job). Персональные данные можно скрыть до отправки:
   они заменяются метками на устройстве и подставляются обратно в ответ здесь же. */
(function () {
  'use strict';
  const Q = s => document.querySelector(s);
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const W = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
  const LS = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const lang = () => (window.mxI18n && mxI18n.lang) || 'ru';
  const T0 = () => window.MXTMA || {};
  const haptic = k => { try { const h = Telegram.WebApp.HapticFeedback; k === 'ok' ? h.notificationOccurred('success') : k === 'bad' ? h.notificationOccurred('error') : k === 'soft' ? h.impactOccurred('soft') : h.selectionChanged(); } catch (e) {} };
  const say = m => { try { toast(m); } catch (e) {} };

  // ── тексты ──
  const TX = {
    ru: {
      hub: { person: ['Для физлиц', 'Доступная юридическая помощь 24/7', ['Консультация в любой ситуации с конкретными шагами', 'Проверка договора на скрытые платежи', 'Заявления, жалобы и письма за минуту', 'На связи круглосуточно'], [['consult', 'Задать вопрос'], ['check', 'Проверить договор'], ['draft:complaint', 'Написать жалобу']]],
        lawyer: ['Для юристов', 'Позиция с анализом практики за минуты', ['Аргументированная позиция со ссылками на законы и практику', 'Краткое резюме объёмных текстов', 'Договоры, заявления и иски по форме', 'Обезличивание для безопасного обмена'], [['position', 'Правовая позиция'], ['summary', 'Выжимка'], ['draft:lawsuit', 'Составить иск'], ['anon', 'Обезличить']]],
        business: ['Для бизнеса', 'Меньше рутины, быстрее решения', ['Консультации по правовым вопросам компании', 'Ключевое из длинных текстов', 'Деловая переписка: письма и ответы', 'Оценка коммерческих рисков и решения'], [['risks', 'Оценить риски'], ['draft:letter', 'Деловое письмо'], ['summary', 'Выжимка']]] },
      hubH: 'Кому поможет ИИ-юрист', waitPrev: 'Дождитесь ответа на предыдущий вопрос', timeout: 'Сервер долго не отвечает. Проверьте связь и повторите.', stopped: 'Ответ остановлен',
      cont: 'Продолжить диалог', more: 'Другие инструменты', seg: { person: 'Гражданам', lawyer: 'Юристам', business: 'Бизнесу' }, working: 'Готовится ответ…',
      title: 'ИИ-юрист', sub: 'Право РФ и РА · ответы со ссылками на закон',
      modes: {
        consult: ['Консультация', 'Ответ на правовой вопрос: нормы, практика, пошаговые действия.', ['Банк навязал страховку при кредите. Как вернуть деньги?', 'Работодатель не выплатил расчёт при увольнении. Что делать?', 'Сосед затопил квартиру и отказывается платить. Как взыскать ущерб?'], 'Опишите ситуацию: что случилось, когда, какие суммы и документы есть', 'Ответ со ссылками на закон'],
        position: ['Правовая позиция', 'Аргументированная позиция со ссылками на законы и судебную практику, контраргументы и процессуальные шаги.', ['Поставщик просрочил поставку на 45 дней, договор B2B. Позиция для взыскания неустойки и убытков', 'Позиция по оспариванию одностороннего повышения ставки банком', 'Арендодатель удерживает обеспечительный платёж без оснований. Позиция для суда'], 'Обстоятельства дела, позиция клиента и что нужно доказать', 'Нормы, практика и аргументы'],
        draft: ['Составить документ', 'Готовый текст письма, претензии, жалобы, доверенности или иска по форме.', ['Претензия магазину: вернуть деньги за телефон с браком, куплен 10 дней назад', 'Доверенность на представление интересов в суде по гражданскому делу', 'Деловое письмо контрагенту о переносе срока оплаты на 30 дней'], 'Кому, от кого и что нужно потребовать или сообщить', 'Претензия, жалоба, иск, доверенность'],
        summary: ['Выжимка', 'Суть объёмного документа: стороны, ключевые условия, риски и что сделать.', [], 'Приложите документ или вставьте текст', 'Суть длинного документа'],
        chat: ['Чат с документом', 'Задавайте вопросы по договору или решению суда — ИИ ответит со ссылками на пункты.', ['Какие штрафы и скрытые платежи есть в договоре?', 'Могу ли я расторгнуть договор досрочно и что потеряю?', 'Какие пункты противоречат закону?'], 'Вопрос по документу', 'Вопросы по вашему документу'],
        anon: ['Обезличить', 'Мгновенно скрывает ФИО, паспорта, адреса, телефоны, счета. Работает на устройстве — ничего не отправляется.', [], 'Вставьте текст или приложите файл', 'Скрыть личные данные · на устройстве'],
        translate: ['Перевод', 'Юридический перевод файлов и текстов с сохранением структуры и терминологии.', [], 'Вставьте текст или приложите файл', 'Юридический перевод файлов'],
        ocr: ['Скан → Word', 'Распознаёт скан или фото документа и собирает файл Word.', [], 'Приложите скан (PDF) или фото', 'Скан или фото → файл Word'],
        risks: ['Риски для бизнеса', 'Оценка коммерческих и правовых рисков договора или сделки и что изменить.', ['Оцени риски договора поставки с отсрочкой платежа 90 дней', 'Контрагент просит 100% предоплату по договору подряда. Риски и как защититься?', 'Риски при найме самозанятого вместо трудового договора'], 'Опишите сделку или приложите договор', 'Риски сделки и что изменить'],
      },
      aud: ['Для кого ответ', { person: 'Гражданин', lawyer: 'Юрист', business: 'Бизнес' }],
      doct: { claim: 'Претензия', complaint: 'Жалоба', lawsuit: 'Иск', poa: 'Доверенность', letter: 'Письмо', reply: 'Ответ на претензию', statement: 'Заявление', contract: 'Договор' },
      to: 'Язык перевода', attach: 'Прикрепить файл', mic: 'Голос', send: 'Отправить', stop: 'Стоп', drop: 'Загрузить документ', dropSub: 'PDF, Word, TXT, фото или скан · до 15 МБ',
      anonT: 'Скрыть личные данные от ИИ', anonS: 'ФИО, паспорт, адреса и телефоны заменяются метками на устройстве и возвращаются в ответ здесь',
      copy: 'Копировать', word: 'Word', speak: 'Озвучить', mute: 'Остановить', copied: 'Скопировано', retry: 'Повторить', clear: 'Новый диалог', keyT: 'Таблица соответствия', txt: 'TXT',
      sources: 'Источники', think: ['Изучаю вопрос…', 'Ищу нормы и практику…', 'Готовлю ответ…'], restored: 'Данные были скрыты от ИИ и подставлены обратно на устройстве',
      quota: (l, n) => `Осталось ${l} из ${n} сегодня`, qs: (l, n) => `${l} из ${n}`, unl: 'Без лимита', demo: 'Демо',
      cost2: 'Списывается 2 вопроса',
      limitH: 'Лимит на сегодня исчерпан', limitP: 'Он обновится завтра. В тарифах больше вопросов в день.', plans: 'Тарифы',
      demoH: 'ИИ-ответы работают в Telegram', demoP: 'Откройте MAISONAX в боте — там ИИ-юрист отвечает. Обезличивание работает и здесь.',
      offH: 'ИИ-юрист скоро заработает', offP: 'Администратор ещё не подключил ИИ. Пока доступно обезличивание и проверка договоров.',
      consentH: 'Запрос обработает ИИ', consentP: 'Вопрос и документ передаются в Anthropic (модель Claude) только для ответа и не используются для обучения. ФИО, паспорт, адреса и телефоны можно скрыть переключателем «Скрыть личные данные от ИИ».', agree: 'Согласен', cancel: 'Отмена',
      needDoc: 'Приложите документ', needText: 'Напишите вопрос', reattach: 'Документ нужно приложить заново — он не хранится после закрытия приложения.',
      tooBig: 'Файл больше 15 МБ — сожмите его или разделите', bad: 'Не удалось прочитать файл', reading: 'Читаю файл…', ocrRun: 'Распознаю текст на устройстве…',
      scanWarn: 'Это скан: скрыть данные до отправки нельзя — ИИ увидит документ целиком. Отправить?', send2: 'Отправить',
      anonDone: n => `Скрыто фрагментов: ${n}`, anonNone: 'Личные данные не найдены. Проверьте текст глазами.', anonFile: 'Обезличенный документ',
      cnt: { name: 'ФИО', passport: 'паспорта', address: 'адреса', phone: 'телефоны', email: 'e-mail', inn: 'ИНН', snils: 'СНИЛС', account: 'счета', card: 'карты', birth: 'даты рождения', plate: 'госномера', vin: 'VIN', social: 'соцкарты', org: 'организации' },
      orgs: 'Скрывать и организации',
      micNo: 'Диктуйте с клавиатуры: нажмите 🎤 на клавиатуре телефона', micOn: 'Говорите… нажмите ещё раз, чтобы закончить', micErr: 'Нет доступа к микрофону', sttRun: 'Распознаю речь…',
      disc: 'Ответы ИИ — справочная информация. Перед подачей в суд и при крупных суммах проверьте выводы с юристом.',
      you: 'Вы', ai: 'MAISONAX', file: 'Файл',
      home: ['ИИ-юрист 24/7', 'Ответ, документ или разбор договора за минуту', 'Задать вопрос', 'Голосом'],
      homeQ: { position: 'Позиция', draft: 'Документ', summary: 'Выжимка', anon: 'Скрыть данные' },
      err: 'Не удалось получить ответ', net: 'Нет связи. Ответ продолжит готовиться — откройте этот экран позже.',
    },
    en: {
      hub: { person: ['For individuals', 'Affordable legal help 24/7', ['A consultation for any situation with concrete steps', 'Contract check for hidden fees', 'Applications, complaints and letters in a minute', 'Available around the clock'], [['consult', 'Ask a question'], ['check', 'Check a contract'], ['draft:complaint', 'Write a complaint']]],
        lawyer: ['For lawyers', 'A position with case-law analysis in minutes', ['A reasoned position with references to statutes and case law', 'Short summaries of long texts', 'Contracts, applications and lawsuits in proper form', 'Anonymisation for safe sharing'], [['position', 'Legal position'], ['summary', 'Summary'], ['draft:lawsuit', 'Draft a lawsuit'], ['anon', 'Anonymise']]],
        business: ['For business', 'Less routine, faster decisions', ['Consultations on company legal issues', 'Key points from long texts', 'Business correspondence: letters and replies', 'Commercial risk assessment and solutions'], [['risks', 'Assess risks'], ['draft:letter', 'Business letter'], ['summary', 'Summary']]] },
      hubH: 'Who the AI lawyer helps', waitPrev: 'Wait for the answer to the previous question', timeout: 'The server is taking too long. Check the connection and try again.', stopped: 'Answer stopped',
      cont: 'Continue the chat', more: 'Other tools', seg: { person: 'Individuals', lawyer: 'Lawyers', business: 'Business' }, working: 'Preparing an answer…',
      title: 'AI lawyer', sub: 'Russian and Armenian law · answers with legal references',
      modes: {
        consult: ['Consultation', 'An answer to a legal question: rules, case law, step-by-step actions.', ['The bank forced insurance on my loan. How do I get the money back?', 'My employer did not pay my final settlement. What should I do?', 'A neighbour flooded my flat and refuses to pay. How do I recover damages?'], 'Describe the situation: what happened, when, amounts and documents', 'An answer with legal references'],
        position: ['Legal position', 'A reasoned position with references to statutes and case law, counter-arguments and procedural steps.', ['The supplier is 45 days late, B2B contract. Position for recovering penalties and damages', 'Position on challenging a unilateral rate increase by the bank', 'The landlord keeps the deposit without grounds. Position for court'], 'Facts of the case, the client’s position and what must be proven', 'Rules, case law and arguments'],
        draft: ['Draft a document', 'A ready text of a letter, claim, complaint, power of attorney or lawsuit.', ['Claim to a shop: refund for a defective phone bought 10 days ago', 'Power of attorney to represent me in a civil court case', 'Business letter asking a counterparty to postpone payment by 30 days'], 'To whom, from whom, and what to demand or say', 'Claim, complaint, lawsuit, power of attorney'],
        summary: ['Summary', 'The essence of a long document: parties, key terms, risks and next steps.', [], 'Attach a document or paste the text', 'The essence of a long document'],
        chat: ['Chat with a document', 'Ask about a contract or court decision — answers cite the clauses.', ['What penalties and hidden fees are in the contract?', 'Can I terminate early and what will I lose?', 'Which clauses contradict the law?'], 'Question about the document', 'Questions about your document'],
        anon: ['Anonymise', 'Instantly hides names, passports, addresses, phones, accounts. Runs on your device — nothing is sent.', [], 'Paste text or attach a file', 'Hide personal data · on device'],
        translate: ['Translate', 'Legal translation of files and texts keeping structure and terminology.', [], 'Paste text or attach a file', 'Legal translation of files'],
        ocr: ['Scan → Word', 'Recognises a scan or photo of a document and builds a Word file.', [], 'Attach a scan (PDF) or a photo', 'Scan or photo → Word file'],
        risks: ['Business risks', 'Commercial and legal risk assessment of a contract or deal and what to change.', ['Assess the risks of a supply contract with 90-day deferred payment', 'The contractor asks for 100% prepayment. Risks and protection?', 'Risks of hiring a self-employed person instead of an employee'], 'Describe the deal or attach the contract', 'Deal risks and what to change'],
      },
      aud: ['Answer for', { person: 'Individual', lawyer: 'Lawyer', business: 'Business' }],
      doct: { claim: 'Claim', complaint: 'Complaint', lawsuit: 'Lawsuit', poa: 'Power of attorney', letter: 'Letter', reply: 'Reply to a claim', statement: 'Application', contract: 'Contract' },
      to: 'Target language', attach: 'Attach a file', mic: 'Voice', send: 'Send', stop: 'Stop', drop: 'Upload a document', dropSub: 'PDF, Word, TXT, photo or scan · up to 15 MB',
      anonT: 'Hide personal data from the AI', anonS: 'Names, passport data, addresses and phones are replaced with tags on your device and restored in the answer here',
      copy: 'Copy', word: 'Word', speak: 'Read aloud', mute: 'Stop', copied: 'Copied', retry: 'Retry', clear: 'New chat', keyT: 'Key table', txt: 'TXT',
      sources: 'Sources', think: ['Studying the question…', 'Searching statutes and case law…', 'Preparing the answer…'], restored: 'Data was hidden from the AI and restored on your device',
      quota: (l, n) => `${l} of ${n} left today`, qs: (l, n) => `${l} of ${n}`, unl: 'Unlimited', demo: 'Demo',
      cost2: 'Counts as 2 questions',
      limitH: 'Today’s limit is used up', limitP: 'It resets tomorrow. Plans include more questions per day.', plans: 'Plans',
      demoH: 'AI answers work in Telegram', demoP: 'Open MAISONAX in the bot to use the AI lawyer. Anonymisation works here too.',
      offH: 'The AI lawyer is coming soon', offP: 'The administrator has not connected the AI yet. Anonymisation and contract checks are available.',
      consentH: 'Your request will be processed by AI', consentP: 'The question and document text will be sent to Anthropic (Claude model) to prepare the answer. Under Anthropic’s terms, API data is not used for training. You can hide personal data with “Hide personal data from the AI”.', agree: 'I agree', cancel: 'Cancel',
      needDoc: 'Attach a document', needText: 'Type a question', reattach: 'Attach the document again — it is not kept after the app is closed.',
      tooBig: 'The file is larger than 15 MB — compress or split it', bad: 'Could not read the file', reading: 'Reading the file…', ocrRun: 'Recognising text on your device…',
      scanWarn: 'This is a scan: data cannot be hidden before sending — the AI will see the whole document. Send?', send2: 'Send',
      anonDone: n => `Fragments hidden: ${n}`, anonNone: 'No personal data found. Please check the text yourself.', anonFile: 'Anonymised document',
      cnt: { name: 'names', passport: 'passports', address: 'addresses', phone: 'phones', email: 'e-mails', inn: 'tax IDs', snils: 'SNILS', account: 'accounts', card: 'cards', birth: 'birth dates', plate: 'plates', vin: 'VIN', social: 'social cards', org: 'companies' },
      orgs: 'Hide companies too',
      micNo: 'Use dictation: tap 🎤 on your phone keyboard', micOn: 'Speak… tap again to finish', micErr: 'No microphone access', sttRun: 'Recognising speech…',
      disc: 'AI answers are for reference. Check conclusions with a lawyer before going to court or for large amounts.',
      you: 'You', ai: 'MAISONAX', file: 'File',
      home: ['AI lawyer 24/7', 'An answer, a document or a contract review in a minute', 'Ask a question', 'By voice'],
      homeQ: { position: 'Position', draft: 'Document', summary: 'Summary', anon: 'Anonymise' },
      err: 'Could not get an answer', net: 'No connection. The answer keeps being prepared — reopen this screen later.',
    },
    hy: {
      hub: { person: ['Քաղաքացիների համար', 'Մատչելի իրավական օգնություն 24/7', ['Խորհրդատվություն ցանկացած իրավիճակում', 'Պայմանագրի ստուգում թաքնված վճարների համար', 'Դիմումներ, բողոքներ և նամակներ մեկ րոպեում', 'Կապի մեջ ենք շուրջօրյա'], [['consult', 'Հարց տալ'], ['check', 'Ստուգել պայմանագիրը'], ['draft:complaint', 'Գրել բողոք']]],
        lawyer: ['Իրավաբանների համար', 'Դիրքորոշում պրակտիկայի վերլուծությամբ', ['Հիմնավորված դիրքորոշում օրենքի և պրակտիկայի հղումներով', 'Ծավալուն տեքստերի համառոտագիր', 'Պայմանագրեր, դիմումներ, հայցեր', 'Անանունացում անվտանգ փոխանակման համար'], [['position', 'Դիրքորոշում'], ['summary', 'Համառոտագիր'], ['draft:lawsuit', 'Կազմել հայց'], ['anon', 'Անանունացում']]],
        business: ['Բիզնեսի համար', 'Քիչ ռուտին, արագ որոշումներ', ['Խորհրդատվություն ընկերության իրավական հարցերով', 'Հիմնականը երկար տեքստերից', 'Գործնական նամակագրություն', 'Առևտրային ռիսկերի գնահատում'], [['risks', 'Գնահատել ռիսկերը'], ['draft:letter', 'Գործնական նամակ'], ['summary', 'Համառոտագիր']]] },
      hubH: 'Ում կօգնի ԻԻ իրավաբանը', waitPrev: 'Սպասեք նախորդ հարցի պատասխանին', timeout: 'Սերվերը երկար չի պատասխանում։ Ստուգեք կապը և կրկնեք։', stopped: 'Պատասխանը կանգնեցված է',
      cont: 'Շարունակել զրույցը', more: 'Այլ գործիքներ', seg: { person: 'Քաղաքացիներին', lawyer: 'Իրավաբաններին', business: 'Բիզնեսին' }, working: 'Պատասխանը պատրաստվում է…',
      title: 'ԻԻ իրավաբան', sub: 'ՌԴ և ՀՀ իրավունք · պատասխաններ օրենքի հղումներով',
      modes: {
        consult: ['Խորհրդատվություն', 'Պատասխան իրավական հարցին՝ նորմեր, պրակտիկա, քայլ առ քայլ գործողություններ։', ['Բանկը վարկի հետ պարտադրել է ապահովագրություն։ Ինչպե՞ս վերադարձնել գումարը', 'Գործատուն աշխատանքից ազատելիս չի վճարել վերջնահաշվարկը։ Ի՞նչ անել', 'Հարևանը ջրով լցրել է բնակարանը և չի վճարում։ Ինչպե՞ս բռնագանձել վնասը'], 'Նկարագրեք իրավիճակը՝ ինչ է եղել, երբ, ինչ գումարներ և փաստաթղթեր կան', 'Պատասխան օրենքի հղումներով'],
        position: ['Իրավական դիրքորոշում', 'Հիմնավորված դիրքորոշում օրենքների և դատական պրակտիկայի հղումներով, հակափաստարկներ և դատավարական քայլեր։', ['Մատակարարն ուշացրել է 45 օր, B2B պայմանագիր։ Դիրքորոշում տուժանքի բռնագանձման համար', 'Բանկի կողմից տոկոսադրույքի միակողմանի բարձրացման վիճարկում', 'Վարձատուն առանց հիմքի պահում է երաշխիքային գումարը'], 'Գործի հանգամանքները և ինչ պետք է ապացուցել', 'Նորմեր, պրակտիկա, փաստարկներ'],
        draft: ['Կազմել փաստաթուղթ', 'Նամակի, պահանջի, բողոքի, լիազորագրի կամ հայցի պատրաստ տեքստ։', ['Պահանջ խանութին՝ վերադարձնել թերի հեռախոսի գումարը', 'Լիազորագիր դատարանում ներկայացնելու համար', 'Գործնական նամակ վճարման ժամկետը 30 օրով հետաձգելու մասին'], 'Ում, ումից և ինչ պահանջել կամ հայտնել', 'Պահանջ, բողոք, հայց, լիազորագիր'],
        summary: ['Համառոտագիր', 'Ծավալուն փաստաթղթի էությունը՝ կողմեր, հիմնական պայմաններ, ռիսկեր։', [], 'Կցեք փաստաթուղթ կամ տեղադրեք տեքստը', 'Երկար փաստաթղթի էությունը'],
        chat: ['Զրույց փաստաթղթի հետ', 'Հարցեր տվեք պայմանագրի կամ դատական ակտի վերաբերյալ՝ կետերի հղումներով։', ['Ի՞նչ տուգանքներ և թաքնված վճարներ կան պայմանագրում', 'Կարո՞ղ եմ վաղաժամկետ լուծել պայմանագիրը', 'Ո՞ր կետերն են հակասում օրենքին'], 'Հարց փաստաթղթի վերաբերյալ', 'Հարցեր ձեր փաստաթղթի մասին'],
        anon: ['Անանունացում', 'Ակնթարթորեն թաքցնում է ԱԱՀ, անձնագրեր, հասցեներ, հեռախոսներ, հաշիվներ։ Աշխատում է սարքում՝ ոչինչ չի ուղարկվում։', [], 'Տեղադրեք տեքստը կամ կցեք ֆայլ', 'Թաքցնել անձնական տվյալները'],
        translate: ['Թարգմանություն', 'Ֆայլերի և տեքստերի իրավաբանական թարգմանություն՝ կառուցվածքի պահպանմամբ։', [], 'Տեղադրեք տեքստը կամ կցեք ֆայլ', 'Ֆայլերի իրավաբանական թարգմանություն'],
        ocr: ['Սկան → Word', 'Ճանաչում է փաստաթղթի սկանը կամ լուսանկարը և կազմում Word ֆայլ։', [], 'Կցեք սկան (PDF) կամ լուսանկար', 'Սկան կամ լուսանկար → Word'],
        risks: ['Բիզնես ռիսկեր', 'Պայմանագրի կամ գործարքի առևտրային և իրավական ռիսկերի գնահատում։', ['Գնահատիր մատակարարման պայմանագրի ռիսկերը 90 օր հետաձգված վճարմամբ', 'Կապալառուն պահանջում է 100% կանխավճար։ Ռիսկեր', 'Ռիսկեր ինքնազբաղվածին աշխատողի փոխարեն ընդունելիս'], 'Նկարագրեք գործարքը կամ կցեք պայմանագիրը', 'Գործարքի ռիսկերը և ինչ փոխել'],
      },
      aud: ['Ում համար', { person: 'Քաղաքացի', lawyer: 'Իրավաբան', business: 'Բիզնես' }],
      doct: { claim: 'Պահանջ', complaint: 'Բողոք', lawsuit: 'Հայց', poa: 'Լիազորագիր', letter: 'Նամակ', reply: 'Պատասխան պահանջին', statement: 'Դիմում', contract: 'Պայմանագիր' },
      to: 'Թարգմանության լեզու', attach: 'Կցել ֆայլ', mic: 'Ձայն', send: 'Ուղարկել', stop: 'Կանգ', drop: 'Բեռնել փաստաթուղթ', dropSub: 'PDF, Word, TXT, լուսանկար կամ սկան · մինչև 15 ՄԲ',
      anonT: 'Թաքցնել անձնական տվյալները ԻԻ-ից', anonS: 'ԱԱՀ, անձնագիր, հասցեներ և հեռախոսներ փոխարինվում են նշիչներով սարքում և վերադարձվում պատասխանում',
      copy: 'Պատճենել', word: 'Word', speak: 'Կարդալ', mute: 'Կանգնեցնել', copied: 'Պատճենված է', retry: 'Կրկնել', clear: 'Նոր զրույց', keyT: 'Համապատասխանության աղյուսակ', txt: 'TXT',
      sources: 'Աղբյուրներ', think: ['Ուսումնասիրում եմ հարցը…', 'Փնտրում եմ նորմեր և պրակտիկա…', 'Պատրաստում եմ պատասխանը…'], restored: 'Տվյալները թաքցված էին ԻԻ-ից և վերադարձվել են սարքում',
      quota: (l, n) => `Այսօր մնաց ${l}՝ ${n}-ից`, qs: (l, n) => `${l}/${n}`, unl: 'Անսահման', demo: 'Դեմո',
      cost2: 'Հաշվվում է որպես 2 հարց',
      limitH: 'Այսօրվա սահմանաչափը սպառված է', limitP: 'Այն կթարմացվի վաղը։ Սակագներում ավելի շատ հարցեր կան։', plans: 'Սակագներ',
      demoH: 'ԻԻ պատասխանները աշխատում են Telegram-ում', demoP: 'Բացեք MAISONAX-ը բոտում։ Անանունացումն աշխատում է նաև այստեղ։',
      offH: 'ԻԻ իրավաբանը շուտով կաշխատի', offP: 'Ադմինիստրատորը դեռ չի միացրել ԻԻ-ն։ Հասանելի են անանունացումը և պայմանագրերի ստուգումը։',
      consentH: 'Հարցումը կմշակի ԻԻ-ն', consentP: 'Հարցի և փաստաթղթի տեքստը կփոխանցվի Anthropic-ին (Claude մոդել)։ Anthropic-ի պայմաններով API տվյալները չեն օգտագործվում ուսուցման համար։ Անձնական տվյալները կարող եք թաքցնել։', agree: 'Համաձայն եմ', cancel: 'Չեղարկել',
      needDoc: 'Կցեք փաստաթուղթ', needText: 'Գրեք հարցը', reattach: 'Կցեք փաստաթուղթը նորից․ այն չի պահվում հավելվածը փակելուց հետո։',
      tooBig: 'Ֆայլը 15 ՄԲ-ից մեծ է', bad: 'Չհաջողվեց կարդալ ֆայլը', reading: 'Կարդում եմ ֆայլը…', ocrRun: 'Ճանաչում եմ տեքստը սարքում…',
      scanWarn: 'Սա սկան է․ տվյալները հնարավոր չէ թաքցնել ուղարկելուց առաջ։ Ուղարկե՞լ', send2: 'Ուղարկել',
      anonDone: n => `Թաքցված հատվածներ՝ ${n}`, anonNone: 'Անձնական տվյալներ չեն գտնվել։ Ստուգեք տեքստը։', anonFile: 'Անանունացված փաստաթուղթ',
      cnt: { name: 'ԱԱՀ', passport: 'անձնագրեր', address: 'հասցեներ', phone: 'հեռախոսներ', email: 'էլ. փոստ', inn: 'ՀՎՀՀ', snils: 'SNILS', account: 'հաշիվներ', card: 'քարտեր', birth: 'ծննդյան ամսաթվեր', plate: 'համարանիշեր', vin: 'VIN', social: 'ՀԾՀ', org: 'կազմակերպություններ' },
      orgs: 'Թաքցնել նաև կազմակերպությունները',
      micNo: 'Օգտվեք ստեղնաշարի 🎤 թելադրությունից', micOn: 'Խոսեք… սեղմեք ևս մեկ անգամ ավարտելու համար', micErr: 'Խոսափողը հասանելի չէ', sttRun: 'Ճանաչում եմ խոսքը…',
      disc: 'ԻԻ պատասխանները տեղեկատվական են։ Դատարան դիմելուց առաջ ստուգեք իրավաբանի հետ։',
      you: 'Դուք', ai: 'MAISONAX', file: 'Ֆայլ',
      home: ['ԻԻ իրավաբան 24/7', 'Պատասխան, փաստաթուղթ կամ պայմանագրի վերլուծություն մեկ րոպեում', 'Հարց տալ', 'Ձայնով'],
      homeQ: { position: 'Դիրքորոշում', draft: 'Փաստաթուղթ', summary: 'Համառոտագիր', anon: 'Անանունացում' },
      err: 'Չհաջողվեց ստանալ պատասխան', net: 'Կապ չկա։ Պատասխանը շարունակում է պատրաստվել։',
    },
  };
  const L = () => TX[lang()] || TX.ru;
  const MODES = ['consult', 'position', 'draft', 'chat', 'summary', 'risks', 'translate', 'ocr', 'anon'];
  const NEED_DOC = { summary: 1, chat: 1, ocr: 1 };
  const DOC_OPT = { consult: 1, position: 1, draft: 1, risks: 1, translate: 1, anon: 1 };
  const AUD_MODES = { consult: 1, position: 1, draft: 1, chat: 1, summary: 1, risks: 1 };
  const COST = { position: 2, translate: 2, ocr: 2 };
  const TARGETS = [['ru', 'Русский'], ['en', 'English'], ['hy', 'Հայերեն'], ['de', 'Deutsch'], ['fr', 'Français'], ['es', 'Español'], ['it', 'Italiano'], ['zh', '中文'], ['tr', 'Türkçe'], ['ar', 'العربية'], ['fa', 'فارسی'], ['uk', 'Українська'], ['ka', 'ქართული'], ['kk', 'Қазақша'], ['uz', 'Oʻzbekcha']];
  const IC = {
    consult: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5A8 8 0 1 1 21 12z"/><path d="M8.5 10.5h7M8.5 13.5h4"/>',
    position: '<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0zM8 21h8"/>',
    draft: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    summary: '<path d="M5 5h14M5 9h14M5 13h9M5 17h6"/>',
    chat: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3v5h5V11"/><path d="M21 17a3.5 3.5 0 0 1-5 3.2L14 21l.7-2A3.5 3.5 0 1 1 21 17z"/>',
    anon: '<path d="M3 11c3-3 6-4 9-4s6 1 9 4"/><path d="M5 11v2a4 4 0 0 0 4 4h1l2-2 2 2h1a4 4 0 0 0 4-4v-2"/><circle cx="9" cy="12.5" r="1"/><circle cx="15" cy="12.5" r="1"/>',
    translate: '<path d="M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 3-2 6-6 8"/><path d="M13 21l4-9 4 9M14.5 18h5"/>',
    ocr: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M8 9h8M8 12h8M8 15h5"/>',
    risks: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 8v5M12 16v.01"/>',
    clip: '<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    send: '<path d="M5 12h14M13 6l6 6-6 6"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    word: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 12l1.5 5 2-4 2 4 1.5-5"/>',
    speak: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    up: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    new: '<path d="M12 5v14M5 12h14"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>', spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18"/>',
  };
  const svg = (k, s) => `<svg viewBox="0 0 24 24" width="${s || 20}" height="${s || 20}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ''}</svg>`;

  // ── состояние ──
  const st = {
    mode: LS.get('mx_ai_mode', 'consult'), aud: LS.get('mx_ai_aud', 'person'), docType: LS.get('mx_ai_doct', 'claim'), to: LS.get('mx_ai_to', lang() === 'en' ? 'ru' : 'en'),
    anon: LS.get('mx_ai_anon', true), orgs: false, threads: LS.get('mx_ai_threads', {}), docs: {}, busy: null, quota: null, voiceAsked: false,
  };
  if (!MODES.includes(st.mode)) st.mode = 'consult';
  const thread = m => (st.threads[m || st.mode] = st.threads[m || st.mode] || []);
  function saveThreads() {
    const out = {}; for (const m of MODES) { const t = (st.threads[m] || []).filter(x => !x.pending).slice(-30).map(x => ({ role: x.role, content: x.content, sent: x.sent, sources: x.sources, err: x.err, kind: x.kind, file: x.file, items: x.kind === 'anon' ? undefined : x.items, mode: x.mode })); if (t.length) out[m] = t; }
    LS.set('mx_ai_threads', out);
  }
  window.addEventListener('mx:wipe', () => { st.threads = {}; st.docs = {}; });

  // ── Markdown → безопасный HTML ──
  function md(s) {
    const inl = x => E(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)"]+)\)/g, (m, t, u) => `<a href="${u}" data-href="${u}" rel="noopener">${t}</a>`)
      .replace(/(\[[А-ЯЁA-ZԱ-Ֆ][А-ЯЁA-ZԱ-Ֆ .]{1,30}-\d{1,3}\])/g, '<mark class="ai-tag">$1</mark>');
    const lines = String(s || '').replace(/\r/g, '').split('\n'); const out = []; let list = null, tbl = null;
    const close = () => { if (list) { out.push(`</${list}>`); list = null; } if (tbl) { out.push('<div class="ai-tw"><table>' + tbl.map((r, i) => '<tr>' + r.map(c => i ? `<td>${inl(c)}</td>` : `<th>${inl(c)}</th>`).join('') + '</tr>').join('') + '</table></div>'); tbl = null; } };
    for (const raw of lines) {
      const l = raw.trimEnd(); let m;
      if (/^\s*\|.*\|\s*$/.test(l)) { if (list) { out.push(`</${list}>`); list = null; } if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue; (tbl = tbl || []).push(l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); continue; }
      if (tbl) close();
      if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { close(); const h = Math.min(4, m[1].length + 1); out.push(`<h${h}>${inl(m[2].replace(/\*\*/g, ''))}</h${h}>`); continue; }
      if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inl(m[1])}</li>`); continue; }
      if ((m = /^\s*(\d+)[.)]\s+(.*)$/.exec(l))) { if (list !== 'ol') { close(); out.push(`<ol start="${+m[1] || 1}">`); list = 'ol'; } out.push(`<li>${inl(m[2])}</li>`); continue; }
      if (/^\s*(-{3,}|_{3,}|\*{3,})\s*$/.test(l)) { close(); out.push('<hr>'); continue; }
      if ((m = /^>\s?(.*)$/.exec(l))) { close(); out.push(`<blockquote>${inl(m[1])}</blockquote>`); continue; }
      if (!l.trim()) { close(); continue; }
      close(); out.push(`<p>${inl(l)}</p>`);
    }
    close(); return out.join('');
  }
  const plain = s => String(s || '').replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');

  // ── .docx без библиотек ──
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (~c) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const nm = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, c = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, data);
      const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint32(16, c, true); e.setUint32(20, data.length, true); e.setUint32(24, data.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
      cen.push(new Uint8Array(e.buffer), nm); off += 30 + nm.length + data.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), en = new DataView(new ArrayBuffer(22)); en.setUint32(0, 0x06054b50, true); en.setUint16(8, files.length, true); en.setUint16(10, files.length, true); en.setUint32(12, cs, true); en.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(en.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function docx(mdText) {
    const X = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const runs = (s, o) => { o = o || {}; const out = []; String(s).split(/(\*\*[^*]+\*\*)/).forEach(p => { if (!p) return; const b = /^\*\*[^*]+\*\*$/.test(p); const t = b ? p.slice(2, -2) : p.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)'); out.push(`<w:r><w:rPr>${b || o.b ? '<w:b/>' : ''}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>`); }); return out.join(''); };
    const para = (s, o) => { o = o || {}; return `<w:p><w:pPr>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}${o.ind ? `<w:ind w:left="${o.ind}" w:hanging="280"/>` : ''}<w:spacing w:after="${o.after == null ? 120 : o.after}" w:line="276" w:lineRule="auto"/></w:pPr>${runs(s, o)}</w:p>`; };
    const body = []; let tbl = null;
    const flush = () => { if (!tbl) return; const cols = Math.max(...tbl.map(r => r.length)); body.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="single" w:sz="4" w:color="999999"/>`).join('')}</w:tblBorders></w:tblPr>${tbl.map((r, i) => `<w:tr>${Array.from({ length: cols }, (_, j) => `<w:tc><w:p><w:pPr><w:spacing w:after="40"/></w:pPr>${runs(r[j] || '', { b: i === 0 })}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`); body.push(para('', { after: 60 })); tbl = null; };
    for (const raw of String(mdText || '').replace(/\r/g, '').split('\n')) {
      const l = raw.trimEnd(); let m;
      if (/^\s*\|.*\|\s*$/.test(l)) { if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue; (tbl = tbl || []).push(l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); continue; }
      flush();
      if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { body.push(para(m[2].replace(/\*\*/g, ''), { b: true, sz: m[1].length === 1 ? 30 : m[1].length === 2 ? 26 : 24, jc: m[1].length === 1 ? 'center' : null, after: 160 })); continue; }
      if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { body.push(para('• ' + m[1], { ind: 560, after: 60 })); continue; }
      if ((m = /^\s*(\d+[.)])\s+(.*)$/.exec(l))) { body.push(para(m[1] + ' ' + m[2], { ind: 560, after: 60 })); continue; }
      if (/^\s*(-{3,}|_{3,})\s*$/.test(l)) { body.push(para('', { after: 120 })); continue; }
      body.push(para(l.replace(/^>\s?/, ''), { after: l.trim() ? 120 : 0 }));
    }
    flush();
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="ru-RU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`;
    return zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'word/document.xml', data: doc }, { name: 'word/styles.xml', data: styles },
    ]);
  }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  const fname = (base, ext) => (String(base || 'MAISONAX').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^\wА-Яа-яЁёԱ-Ֆա-և -]+/g, ' ').trim().replace(/\s+/g, '_').slice(0, 60) || 'MAISONAX') + '.' + ext;

  // ── файлы ──
  const libs = {};
  const load = src => libs[src] || (libs[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; no(new Error('lib')); }; document.head.appendChild(s); }));
  const CDN = { pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js', mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', tess: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js' };
  const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  async function readFile(f) {
    const L0 = L(); if (f.size > 15e6) throw new Error(L0.tooBig);
    const ext = (f.name.split('.').pop() || '').toLowerCase(), mime = f.type || '';
    const d = { name: f.name, size: f.size };
    if (ext === 'pdf' || mime === 'application/pdf') { d.kind = 'pdf'; d.mime = 'application/pdf'; d.buf = await f.arrayBuffer(); if (d.buf.byteLength <= 4.2e6) d.data = b64(d.buf); return d; }
    if (/^(png|jpe?g|webp|heic)$/.test(ext) || /^image\//.test(mime)) {
      d.kind = 'image'; const url = URL.createObjectURL(f);
      try {
        const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
        const k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const du = c.toDataURL('image/jpeg', 0.86); d.mime = 'image/jpeg'; d.data = du.split(',')[1]; d.canvas = c;
      } finally { URL.revokeObjectURL(url); }
      return d;
    }
    if (ext === 'docx') { await load(CDN.mammoth); const r = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() }); d.kind = 'text'; d.text = String(r.value || '').trim(); return d; }
    if (/^(txt|md|csv|rtf|html?|xml|json)$/.test(ext) || /^text\//.test(mime)) { d.kind = 'text'; d.text = (await f.text()).replace(/\r/g, ''); if (ext === 'rtf') d.text = d.text.replace(/\\[a-z]+-?\d* ?|[{}]/g, ''); if (/html?$/.test(ext)) d.text = d.text.replace(/<[^>]+>/g, ' '); return d; }
    throw new Error(L0.bad);
  }
  // текст из PDF (текстовый слой) или распознавание на устройстве — для обезличивания
  async function textOf(d, prog) {
    if (d.text != null) return d.text;
    if (d.kind === 'pdf') {
      await load(CDN.pdf); pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.worker;
      const pdf = await pdfjsLib.getDocument({ data: d.buf.slice(0) }).promise; let t = '';
      for (let i = 1; i <= Math.min(pdf.numPages, 60); i++) { const c = await (await pdf.getPage(i)).getTextContent(); let y = null; t += c.items.map(x => { const ny = x.transform ? Math.round(x.transform[5]) : null; const br = y != null && ny != null && Math.abs(ny - y) > 2 ? '\n' : ''; y = ny; return br + x.str; }).join('') + '\n\n'; }
      if (t.replace(/\s/g, '').length > 60) { d.text = t.trim(); return d.text; }
      d.scan = true; if (!prog) return '';
      const cv = document.createElement('canvas'); let o = ''; await load(CDN.tess);
      for (let i = 1; i <= Math.min(pdf.numPages, 8); i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 2 }); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; o += (await Tesseract.recognize(cv, 'rus+eng+hye', { logger: m => m.status === 'recognizing text' && prog((i - 1 + m.progress) / Math.min(pdf.numPages, 8)) })).data.text + '\n'; }
      d.text = o.trim(); return d.text;
    }
    if (d.kind === 'image') { d.scan = true; if (!prog) return ''; await load(CDN.tess); d.text = (await Tesseract.recognize(d.canvas, 'rus+eng+hye', { logger: m => m.status === 'recognizing text' && prog(m.progress) })).data.text.trim(); return d.text; }
    return '';
  }

  // ── сервер ──
  const api = (m, p, b) => T0().api(m, p, b);
  const mode = () => (T0().S || {}).mode || 'local';
  const health = () => (T0().S || {}).health || {};
  async function loadQuota() {
    const el = Q('#aiQ'); if (!el) return;
    if (mode() !== 'server') { el.hidden = false; el.textContent = L().demo; el.className = 'ai-q demo'; return; }
    try { const j = await api('GET', 'ai/quota'); st.quota = j.quota; paintQuota(); } catch (e) { el.hidden = true; }
  }
  function paintQuota() { const el = Q('#aiQ'), q = st.quota; if (!el || !q) return; el.hidden = false; el.className = 'ai-q' + (q.unlimited ? ' unl' : q.left ? '' : ' out'); el.textContent = q.unlimited ? '∞ ' + L().unl : L().qs(q.left, q.limit); el.title = q.unlimited ? L().unl : L().quota(q.left, q.limit); }

  // ── экран ──
  let B = null, F = null, R0 = null, view = 'root', rec = null;
  const AUD_LIST = { person: ['consult', 'draft', 'chat', 'summary'], lawyer: ['position', 'summary', 'draft', 'anon'], business: ['risks', 'draft', 'summary', 'consult'] };
  const audNow = () => (AUD_LIST[st.aud] ? st.aud : 'person');
  // главный экран ИИ-юриста: для кого → список инструментов; диалог открывается отдельным экраном
  function render(b, f) {
    view = 'root'; R0 = b; b.classList.add('ai-b', 'ai-root'); if (f) { f.innerHTML = ''; f.hidden = true; }
    paintRoot(); loadQuota();
  }
  function paintRoot() {
    if (!R0) return; const l = L(), au = audNow(), list = AUD_LIST[au], rest = MODES.filter(m => !list.includes(m));
    const last = LS.get('mx_ai_last', null), lt = last && (st.threads[last.mode] || []).length ? last.mode : null;
    const row = m => `<button type="button" class="air-row" data-om="${m}"><span class="air-i">${svg(m, 20)}</span><span class="air-t"><b>${E(l.modes[m][0])}</b><small>${E(l.modes[m][4])}</small></span>${svg('chev', 16)}</button>`;
    R0.innerHTML = `<div class="air">
      ${lt ? `<button type="button" class="air-cont" data-om="${lt}"><span class="air-i">${svg(lt, 18)}</span><span class="air-t"><small>${E(st.busy ? l.working : l.cont)}</small><b>${E(l.modes[lt][0])}</b></span>${st.busy ? '<i class="air-dot"></i>' : ''}${svg('chev', 16)}</button>` : ''}
      <div class="air-seg" role="tablist">${['person', 'lawyer', 'business'].map(k => `<button type="button" role="tab" data-raud="${k}" aria-selected="${k === au}">${E(l.seg[k])}</button>`).join('')}</div>
      <p class="air-cap">${E(l.hub[au][1])}</p>
      <div class="air-list">${list.map(row).join('')}</div>
      <div class="air-h">${E(l.more)}</div>
      <div class="air-grid">${rest.map(m => `<button type="button" class="air-tile" data-om="${m}">${svg(m, 18)}<span>${E(l.modes[m][0])}</span></button>`).join('')}</div>
    </div>`;
    R0.onclick = e => {
      const b = e.target.closest('[data-om],[data-raud]'); if (!b) return; haptic();
      if (b.dataset.raud) { st.aud = b.dataset.raud; LS.set('mx_ai_aud', st.aud); paintRoot(); return; }
      openMode(b.dataset.om);
    };
  }
  function chatView(m) {
    return { get title() { return L().modes[m][0]; }, get sub() { return L().modes[m][4]; }, get act() { return '<span id="aiQ" class="ai-q" hidden></span>'; }, foot: true, render(b, f) { return renderChat(b, f, m); } };
  }
  function renderChat(b, f, m) {
    view = 'chat'; setModeQuiet(m); B = b; F = f; b.classList.add('ai-b'); f.classList.add('ai-f'); f.hidden = false;
    paintBody(); paintFoot(); loadQuota();
    if (st.busy && st.busy.mode === st.mode) follow();
    setTimeout(toPlace, 30);
  }
  function openMode(m) { if (!MODES.includes(m)) return; stopMic(); const t = T0(); if (t.push && t.openSheet === 'ai') t.push('ai', chatView(m)); }
  function paintBody() {
    if (!B) return; const l = L(), m = st.mode, M = l.modes[m], t = thread();
    let opts = '';
    if (m === 'draft') opts += `<div class="ai-chips">${Object.keys(l.doct).map(k => `<button type="button" data-dt="${k}" aria-pressed="${st.docType === k}">${E(l.doct[k])}</button>`).join('')}</div>`;
    if (m === 'translate') opts += `<label class="ai-row"><span>${E(l.to)}</span><select data-to>${TARGETS.map(([k, n]) => `<option value="${k}"${st.to === k ? ' selected' : ''}>${E(n)}</option>`).join('')}</select></label>`;
    if (m === 'anon') opts += `<label class="ai-tg"><input type="checkbox" data-orgs${st.orgs ? ' checked' : ''}><i></i><span>${E(l.orgs)}</span></label>`;
    const intro = !t.length ? `<div class="ai-intro"><span class="ai-ii">${svg(m, 26)}</span><p>${E(M[1])}</p>${COST[m] ? `<small class="ai-cost">${E(l.cost2)}</small>` : ''}
      ${(NEED_DOC[m] || m === 'translate' || m === 'anon' || m === 'ocr') && !st.docs[m] ? `<button type="button" class="ai-drop" data-a="attach">${svg('up', 22)}<b>${E(l.drop)}</b><small>${E(l.dropSub)}</small></button>` : ''}
      ${M[2].length ? `<div class="ai-ex">${M[2].map(x => `<button type="button" data-ex="${E(x)}">${E(x)}</button>`).join('')}</div>` : ''}</div>` : '';
    const banner = mode() !== 'server' && m !== 'anon' ? `<div class="ai-ban">${svg('lock', 18)}<span><b>${E(l.demoH)}</b>${E(l.demoP)}</span></div>` : mode() === 'server' && health().ai === false && m !== 'anon' ? `<div class="ai-ban">${svg('spark', 18)}<span><b>${E(l.offH)}</b>${E(l.offP)}</span></div>` : '';
    B.innerHTML = `<div class="ai-opts">${opts}</div>${banner}<div class="ai-thread" aria-live="polite">${intro}${t.map(msgHtml).join('')}</div>${t.length ? `<div class="ai-new"><button type="button" data-a="new">${svg('new', 15)}${E(l.clear)}</button></div><p class="ai-disc">${E(l.disc)}</p>` : ''}`;
    B.onclick = onBody; B.onchange = onChange;
  }
  function msgHtml(x, i) {
    const l = L();
    if (x.role === 'user') return `<div class="ai-m u">${x.file ? `<div class="ai-file">${svg('doc', 16)}<span>${E(x.file)}</span></div>` : ''}${x.content ? `<div class="ai-bub">${E(x.content).replace(/\n/g, '<br>')}</div>` : ''}</div>`;
    if (x.err) return `<div class="ai-m a"><div class="ai-err">${x.code === 'limit' ? `<b>${E(l.limitH)}</b><p>${E(l.limitP)}</p><button type="button" class="ai-btn gold" data-a="plans">${svg('gem', 16)}${E(l.plans)}</button>` : `<b>${E(l.err)}</b><p>${E(x.err)}</p>${x.retry ? `<button type="button" class="ai-btn" data-a="retry">${E(l.retry)}</button>` : ''}`}</div></div>`;
    const think = x.pending && !x.content ? `<div class="ai-think"><i></i><i></i><i></i><span>${E(l.think[Math.min(2, Math.floor(((Date.now() - (x.at || Date.now())) / 6000)))])}</span></div>` : '';
    const body = x.kind === 'anon' ? anonHtml(x) : md(x.content) + (x.pending && x.content ? '<span class="ai-cur"></span>' : '');
    const src = x.sources && x.sources.length ? `<div class="ai-src"><b>${E(l.sources)}</b>${x.sources.slice(0, 8).map(s => { let h = ''; try { h = new URL(s.url).hostname.replace(/^www\./, ''); } catch (e) {} return `<a href="${E(s.url)}" data-href="${E(s.url)}" rel="noopener">${svg('link', 13)}<span>${E(s.title || h)}</span><em>${E(h)}</em></a>`; }).join('')}</div>` : '';
    const acts = x.pending ? '' : `<div class="ai-acts"><button type="button" data-a="copy" data-i="${i}">${svg('copy', 15)}${E(l.copy)}</button><button type="button" data-a="word" data-i="${i}">${svg('word', 15)}${E(l.word)}</button>${x.kind === 'anon' ? `<button type="button" data-a="txt" data-i="${i}">${svg('doc', 15)}${E(l.txt)}</button>${x.items && x.items.length ? `<button type="button" data-a="key" data-i="${i}">${svg('key', 15)}${E(l.keyT)}</button>` : ''}` : (window.speechSynthesis ? `<button type="button" data-a="speak" data-i="${i}">${svg('speak', 15)}<span>${E(speaking === i ? l.mute : l.speak)}</span></button>` : '')}</div>`;
    return `<div class="ai-m a" data-i="${i}"><div class="ai-who">${svg('spark', 14)}<span>${E(l.ai)}</span>${x.restored ? `<em title="${E(l.restored)}">${svg('lock', 12)}</em>` : ''}</div><div class="ai-ans">${think}${body}</div>${src}${acts}</div>`;
  }
  function anonHtml(x) {
    const l = L(), n = (x.items || []).length;
    const chips = Object.entries(x.counts || {}).map(([k, v]) => `<span>${E(l.cnt[k] || k)}: ${v}</span>`).join('');
    const txt = E(x.content).replace(/(\[[^\]\n]{2,40}-\d{1,3}\])/g, '<mark class="ai-tag">$1</mark>').replace(/\n/g, '<br>');
    return `<div class="ai-anon-h">${svg('anon', 18)}<b>${E(n ? l.anonDone(x.total || n) : l.anonNone)}</b></div>${chips ? `<div class="ai-cnt">${chips}</div>` : ''}<div class="ai-anon">${txt}</div>`;
  }
  function paintFoot() {
    if (!F) return; const l = L(), m = st.mode, d = st.docs[m], M = l.modes[m];
    const canDoc = NEED_DOC[m] || DOC_OPT[m];
    const anonSw = m !== 'anon' && m !== 'ocr' ? `<label class="ai-tg sm"><input type="checkbox" data-anon${st.anon ? ' checked' : ''}><i></i><span title="${E(l.anonS)}">${svg('lock', 13)}${E(l.anonT)}</span></label>` : '';
    F.innerHTML = `${d ? `<div class="ai-att">${svg(d.kind === 'image' ? 'ocr' : 'doc', 16)}<span>${E(d.name)}</span><em>${(d.size / 1024 < 1024 ? Math.max(1, Math.round(d.size / 1024)) + ' KB' : (d.size / 1048576).toFixed(1) + ' MB')}</em><button type="button" data-a="detach" aria-label="×">${svg('x', 14)}</button></div>` : ''}
      ${anonSw}
      <div class="ai-comp">${canDoc ? `<button type="button" class="ai-ib" data-a="attach" aria-label="${E(l.attach)}">${svg('clip', 20)}</button>` : ''}
        <textarea rows="1" data-in placeholder="${E(M[3])}" enterkeyhint="send"></textarea>
        <button type="button" class="ai-ib mic${rec ? ' on' : ''}" data-a="mic" aria-label="${E(l.mic)}">${svg('mic', 20)}</button>
        <button type="button" class="ai-send" data-a="${st.busy && st.busy.mode === m ? 'stop' : 'send'}" aria-label="${E(st.busy && st.busy.mode === m ? l.stop : l.send)}">${svg(st.busy && st.busy.mode === m ? 'stop' : 'send', 20)}</button></div>
      <input type="file" hidden data-file accept=".pdf,.docx,.txt,.md,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,image/*,text/plain">`;
    const ta = F.querySelector('[data-in]'); ta.value = st.draft && st.draft[m] || ''; grow(ta);
    ta.oninput = () => { (st.draft = st.draft || {})[m] = ta.value; grow(ta); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } };
    F.onclick = onBody; F.onchange = onChange;
    F.querySelector('[data-file]').onchange = e => { const fl = e.target.files[0]; e.target.value = ''; if (fl) attach(fl); };
  }
  function grow(ta) { if (!ta.value) { ta.style.setProperty('height', '44px', 'important'); return; } ta.style.setProperty('height', 'auto', 'important'); ta.style.setProperty('height', Math.max(44, Math.min(150, ta.scrollHeight + 2)) + 'px', 'important'); }
  const scrollEnd = force => { const sc = B && B.closest('.tsheet') && B; if (!sc) return; const near = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 160; if (force || near) sc.scrollTop = sc.scrollHeight; };

  function onChange(e) {
    const el = e.target;
    if (el.matches('[data-to]')) { st.to = el.value; LS.set('mx_ai_to', st.to); }
    if (el.matches('[data-anon]')) { st.anon = el.checked; LS.set('mx_ai_anon', st.anon); haptic(); }
    if (el.matches('[data-orgs]')) { st.orgs = el.checked; haptic(); }
  }
  function onBody(e) {
    const a = e.target.closest('[data-dt],[data-ex],[data-a],a[data-href]'); if (!a) return;
    if (a.matches('a[data-href]')) { e.preventDefault(); const u = a.dataset.href; try { if (W && W.openLink) W.openLink(u); else window.open(u, '_blank', 'noopener'); } catch (er) {} return; }
    haptic();
    if (a.dataset.dt) { st.docType = a.dataset.dt; LS.set('mx_ai_doct', st.docType); B.querySelectorAll('[data-dt]').forEach(x => x.setAttribute('aria-pressed', x === a)); return; }
    if (a.dataset.ex != null) { const ta = F.querySelector('[data-in]'); ta.value = a.dataset.ex; (st.draft = st.draft || {})[st.mode] = ta.value; grow(ta); ta.focus(); return; }
    const k = a.dataset.a, i = +a.dataset.i, x = thread()[i];
    if (k === 'attach') return F.querySelector('[data-file]').click();
    if (k === 'detach') { delete st.docs[st.mode]; paintFoot(); paintBody(); return; }
    if (k === 'send') return send();
    if (k === 'stop') { const b = st.busy; if (!b) return; b.stop = true; if (!b.id) { b.msg.pending = false; b.msg.err = L().stopped; b.msg.retry = true; st.busy = null; paintBody(); paintFoot(); } return; }
    if (k === 'mic') return mic();
    if (k === 'retry') { const t = thread(); const lastU = [...t].reverse().find(m => m.role === 'user'); t.splice(t.length - 1, 1); if (lastU) { t.splice(t.lastIndexOf(lastU), 1); const ta = F.querySelector('[data-in]'); ta.value = lastU.content || ''; } paintBody(); return send(); }
    if (k === 'plans') { const t = T0(); try { t.hideSheets(); t.setView('pricing'); } catch (er) {} return; }
    if (k === 'new') { st.threads[st.mode] = []; delete st.docs[st.mode]; saveThreads(); paintBody(); paintFoot(); return; }
    if (!x) return;
    if (k === 'copy') { const s = x.kind === 'anon' ? x.content : plain(x.content); (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => say(L().copied)).catch(() => { const t = document.createElement('textarea'); t.value = s; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); say(L().copied); } catch (er) {} t.remove(); }); haptic('ok'); return; }
    if (k === 'word') { download(docx(x.kind === 'anon' ? x.content.replace(/^/gm, '') : x.content), fname(x.file || (L().modes[x.mode || st.mode] || [])[0], 'docx')); return; }
    if (k === 'txt') { download(new Blob(['﻿' + x.content], { type: 'text/plain;charset=utf-8' }), fname(x.file || L().anonFile, 'txt')); return; }
    if (k === 'key') { download(new Blob(['﻿' + x.items.map(r => r.token + '\t' + r.value).join('\n')], { type: 'text/plain;charset=utf-8' }), fname((x.file || 'MAISONAX') + '_key', 'txt')); return; }
    if (k === 'speak') return speak(i, x);
  }
  // пустой диалог — с начала экрана, с сообщениями — к последнему
  function toPlace() { if (!B) return; if (thread().length) scrollEnd(true); else B.scrollTop = 0; }
  function setMode(m) {
    if (!MODES.includes(m)) return; stopMic(); st.mode = m; LS.set('mx_ai_mode', m); paintBody(); paintFoot();
    const hd = B && B.closest('.tsheet') && B.closest('.tsheet').querySelector('.tsht h2'); void hd;
    if (st.busy && st.busy.mode === m) follow(); setTimeout(toPlace, 20);
  }
  async function attach(fl) {
    const l = L(), m = st.mode;
    try { say(l.reading); const d = await readFile(fl); st.docs[m] = d; haptic('ok'); paintFoot(); paintBody(); if (m === 'anon' || m === 'ocr' || m === 'summary') send(); }
    catch (e) { haptic('bad'); say(e.message && e.message !== 'lib' ? e.message : l.bad); }
  }

  // ── отправка ──
  async function consent() {
    if (LS.get('mx_ai_ok', false)) return true;
    const l = L(), t = T0();
    let ok = false; try { ok = t.confirmBox ? await t.confirmBox(l.consentH, l.consentP, l.agree, false, true) : confirm(l.consentP); } catch (e) { ok = false; }
    if (ok) LS.set('mx_ai_ok', true); return ok;
  }
  async function send() {
    const l = L(), m = st.mode, ta = F && F.querySelector('[data-in]'), q = (ta ? ta.value : '').trim(), d = st.docs[m];
    if (st.busy) { say(st.busy.mode === m ? l.think[0] : l.waitPrev); haptic('bad'); return; }
    if (NEED_DOC[m] && !d) { const t = thread(); if (m === 'chat' && t.length) { say(l.reattach); } else say(l.needDoc); F.querySelector('[data-file]').click(); return; }
    if (!q && !d) { say(l.needText); ta && ta.focus(); return; }
    if (m === 'ocr' && d.kind === 'text') { say(l.needDoc); return; }
    stopMic();
    if (m === 'anon') return runAnon(q, d);
    if (mode() !== 'server' || health().ai === false) { paintBody(); haptic('bad'); say(mode() !== 'server' ? l.demoH : l.offH); const bn = B && B.querySelector('.ai-ban'); if (bn) { bn.classList.remove('ping'); void bn.offsetWidth; bn.classList.add('ping'); B.scrollTop = 0; } return; }
    if (!(await consent())) return;
    // что уходит на сервер: с обезличиванием — текст с метками; скан без текстового слоя — только с подтверждением
    let docOut = null, sentQ = q, items = [];
    if (d) {
      if (st.anon && m !== 'ocr') {
        let txt = d.text;
        if (txt == null && (d.kind === 'pdf' || d.kind === 'image')) txt = await textOf(d).catch(() => '');
        if (txt) { const sep = '\n⁣⁣\n', r = MXAnon.anonymize(txt + sep + q, { lang: lang() }), cut = r.text.lastIndexOf(sep.trim()); docOut = { text: r.text.slice(0, cut).trim(), name: d.name }; sentQ = r.text.slice(cut + sep.trim().length).trim(); items = r.items; }
        else { const t = T0(); let ok = false; try { ok = t.confirmBox ? await t.confirmBox(l.consentH, l.scanWarn, l.send2, false, true) : confirm(l.scanWarn); } catch (e) {} if (!ok) return; docOut = { mime: d.mime, data: d.data, name: d.name }; }
      } else docOut = d.data && (m === 'ocr' || d.text == null) ? { mime: d.mime, data: d.data, name: d.name } : { text: d.text, name: d.name };
      if (docOut.data == null && docOut.text == null) { // большой PDF без base64: берём текст
        const txt = await textOf(d).catch(() => ''); if (!txt) { say(l.tooBig); return; } docOut = { text: txt, name: d.name };
      }
    } else if (st.anon && q) { const r = MXAnon.anonymize(q, { lang: lang() }); sentQ = r.text; items = r.items; }
    const t = thread();
    if (items.length) { const prev = [].concat(...t.filter(x => x.items && x.kind !== 'anon').map(x => x.items)); const mg = mergeTok(items, prev, [docOut && docOut.text, sentQ]); items = mg.items; if (docOut && docOut.text != null) docOut.text = mg.texts[0]; sentQ = mg.texts[1]; }
    const hist = t.filter(x => !x.err && !x.pending && x.kind !== 'anon').map(x => ({ role: x.role, content: x.sent || x.content }));
    // ключи прошлых реплик тоже нужны, чтобы вернуть данные в новом ответе
    const allItems = items.concat(...t.filter(x => x.items && x.kind !== 'anon').map(x => x.items));
    const um = { role: 'user', content: q, sent: sentQ !== q ? sentQ : undefined, file: d ? d.name : undefined, items: items.length ? items : undefined, mode: m };
    t.push(um);
    const body = { mode: m, cc: window.MX_CC === 'am' ? 'am' : 'ru', lang: lang(), aud: st.aud, docType: st.docType, to: st.to, messages: hist.concat([{ role: 'user', content: sentQ || '' }]).filter(x => x.content), doc: docOut || undefined };
    if (!body.messages.length && !docOut) { t.pop(); return; }
    const am = { role: 'assistant', content: '', pending: true, at: Date.now(), mode: m }; t.push(am);
    if (ta) { ta.value = ''; (st.draft = st.draft || {})[m] = ''; grow(ta); }
    st.busy = { mode: m, msg: am, items: allItems, voice: st.voiceAsked }; st.voiceAsked = false; LS.set('mx_ai_last', { mode: m });
    paintBody(); paintFoot(); scrollEnd(true);
    let r;
    try { r = await Promise.race([api('POST', 'ai/start', body), sleep(80e3).then(() => { throw Object.assign(new Error(l.timeout), { status: 0 }); })]); if (am.err) return; }
    catch (e) {
      am.pending = false; am.err = e.message || l.err; am.code = e.status === 429 ? 'limit' : ''; am.retry = e.status !== 429 && e.status !== 503; st.busy = null;
      if (e.status === 429) { loadQuota(); }
      haptic('bad'); saveThreads(); paintBody(); paintFoot(); scrollEnd(true); return;
    }
    if (r.quota) { st.quota = r.quota; paintQuota(); }
    st.busy.id = r.id; LS.set('mx_ai_job', { id: r.id, mode: m });
    follow();
  }
  // опрос ответа
  let following = false;
  async function follow() {
    if (following || !st.busy || !st.busy.id) return; following = true;
    const job = st.busy, am = job.msg; let fails = 0; const t0 = Date.now();
    try {
      while (!job.stop && Date.now() - t0 < 16 * 60e3) {
        let j;
        try { j = await api('GET', 'ai/job', { id: job.id }); fails = 0; }
        catch (e) { if (e.status === 404) { am.err = L().err; break; } if (++fails > 8) { am.err = L().net; am.retry = false; break; } await sleep(1500); continue; }
        if (j.error) { am.err = j.error; am.retry = true; break; }
        const txt = restoreTxt(j.text, job.items);
        if (txt !== am.content || j.done) { am.content = txt; am.sources = j.sources; am.restored = !!(job.items && job.items.length); am.sent = j.text !== txt ? j.text : undefined; patchLast(); }
        if (j.done) { am.pending = false; break; }
        await sleep(document.hidden ? 2500 : 900);
      }
    } finally {
      following = false; am.pending = false; if (job.stop && !am.content) { am.err = '—'; am.retry = true; }
      if (st.busy === job) st.busy = null; LS.set('mx_ai_job', null);
      if (am.err) haptic('bad'); else haptic('ok');
      saveThreads(); if (st.mode === job.mode) { paintBody(); paintFoot(); scrollEnd(); }
      if (job.voice && !am.err && window.speechSynthesis) { const i = thread(job.mode).indexOf(am); if (i >= 0) speak(i, am); }
    }
  }
  // метки в одном диалоге согласованы: тот же человек — та же метка, разные люди — разные номера
  function mergeTok(items, prev, texts) {
    const nv = v => String(v).toLowerCase().replace(/[\s.,]+/g, ' ').trim();
    const byVal = new Map(prev.map(i => [i.type + '|' + nv(i.value), i.token])), used = new Set(prev.map(i => i.token)), next = {}, ren = {}, out = [];
    const base = tk => tk.replace(/-\d+\]$/, ''), num = tk => +(/-(\d+)\]$/.exec(tk) || [0, 0])[1];
    prev.forEach(i => { next[base(i.token)] = Math.max(next[base(i.token)] || 0, num(i.token)); });
    items.forEach(i => { if (!byVal.has(i.type + '|' + nv(i.value)) && !used.has(i.token)) { used.add(i.token); byVal.set(i.type + '|' + nv(i.value), i.token); next[base(i.token)] = Math.max(next[base(i.token)] || 0, num(i.token)); ren[i.token] = i.token; } });
    items.forEach(i => { const k = i.type + '|' + nv(i.value); let tk = ren[i.token] && byVal.get(k) === i.token ? i.token : byVal.get(k); if (!tk) { const b = base(i.token); next[b] = (next[b] || 0) + 1; tk = b + '-' + next[b] + ']'; used.add(tk); byVal.set(k, tk); } ren[i.token] = tk; if (!out.some(o => o.token === tk) && !prev.some(o => o.token === tk)) out.push(Object.assign({}, i, { token: tk })); });
    return { items: out, texts: texts.map(t => t == null ? t : String(t).replace(/\[[^\[\]\n]{2,40}-\d{1,3}\]/g, x => ren[x] || x)) };
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function restoreTxt(s, items) { return items && items.length ? MXAnon.restore(s, items) : s; }
  // во время ответа перерисовываем только последнее сообщение
  function patchLast() {
    if (!B || !st.busy || st.mode !== st.busy.mode) return; const t = thread(), i = t.indexOf(st.busy.msg); const el = B.querySelector(`.ai-m.a[data-i="${i}"]`);
    if (!el) { paintBody(); return; }
    const tmp = document.createElement('div'); tmp.innerHTML = msgHtml(t[i], i); el.replaceWith(tmp.firstChild); scrollEnd();
  }
  setInterval(() => { if (st.busy && st.busy.msg && !st.busy.msg.content) patchLast(); }, 3000);

  // ── обезличивание на устройстве ──
  async function runAnon(q, d) {
    const l = L(), t = thread(); let src = q;
    if (d) {
      try { if (d.text == null) { say(l.ocrRun); } src = await textOf(d, p => { const el = Q('#aiProg'); if (el) el.style.width = Math.round(p * 100) + '%'; }); }
      catch (e) { say(l.bad); return; }
      if (q) src = src + '\n\n' + q;
    }
    if (!src.trim()) { say(l.bad); return; }
    const r = MXAnon.anonymize(src, { lang: lang(), orgs: st.orgs, keepOrgs: !st.orgs });
    t.push({ role: 'user', content: d ? '' : (q.length > 400 ? q.slice(0, 400) + '…' : q), file: d ? d.name : undefined });
    LS.set('mx_ai_last', { mode: 'anon' });
    t.push({ role: 'assistant', kind: 'anon', content: r.text, items: r.items, counts: r.counts, total: r.total, file: d ? d.name : l.anonFile, mode: 'anon' });
    delete st.docs.anon; const ta = F && F.querySelector('[data-in]'); if (ta) { ta.value = ''; (st.draft = st.draft || {}).anon = ''; }
    haptic('ok'); saveThreads(); paintBody(); paintFoot(); scrollEnd(true);
  }

  // ── голос: диктовка (Web Speech или запись → сервер) и озвучивание ──
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const LOCALE = { ru: 'ru-RU', en: 'en-US', hy: 'hy-AM' };
  function stopMic() { if (rec) { try { rec.stop(); } catch (e) {} } }
  async function mic() {
    const l = L(), ta = F.querySelector('[data-in]');
    if (rec) return stopMic();
    if (SR) {
      try {
        const r = new SR(); r.lang = LOCALE[lang()] || 'ru-RU'; r.interimResults = true; r.continuous = true; const base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
        r.onresult = ev => { let s = ''; for (let i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript; ta.value = base + s; (st.draft = st.draft || {})[st.mode] = ta.value; grow(ta); };
        r.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') say(l.micErr); };
        r.onend = () => { rec = null; paintMicBtn(); if (ta.value.trim()) st.voiceAsked = true; };
        r.start(); rec = r; paintMicBtn(); say(l.micOn); haptic('soft'); return;
      } catch (e) { rec = null; }
    }
    if (mode() === 'server' && health().stt && navigator.mediaDevices && window.MediaRecorder) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const chunks = []; const mr = new MediaRecorder(stream);
        mr.ondataavailable = ev => ev.data && ev.data.size && chunks.push(ev.data);
        mr.onstop = async () => {
          stream.getTracks().forEach(x => x.stop()); rec = null; paintMicBtn(); clearTimeout(mr._t);
          const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); if (blob.size < 1200) return;
          say(l.sttRun);
          try { const j = await api('POST', 'ai/stt', { data: b64(await blob.arrayBuffer()), mime: blob.type, lang: lang() }); if (j.text) { ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + j.text; (st.draft = st.draft || {})[st.mode] = ta.value; grow(ta); st.voiceAsked = true; } }
          catch (e) { say(e.message); }
        };
        mr.start(); rec = { stop: () => mr.state !== 'inactive' && mr.stop() }; mr._t = setTimeout(() => rec && rec.stop(), 120e3); paintMicBtn(); say(l.micOn); haptic('soft'); return;
      } catch (e) { rec = null; say(l.micErr); return; }
    }
    say(l.micNo); ta.focus();
  }
  function paintMicBtn() { const b = F && F.querySelector('[data-a="mic"]'); if (b) b.classList.toggle('on', !!rec); }
  let speaking = -1;
  function speak(i, x) {
    const sy = window.speechSynthesis; if (!sy) return;
    if (speaking === i) { sy.cancel(); speaking = -1; paintBody(); return; }
    sy.cancel(); const text = plain(x.content).replace(/\[[^\]]+-\d+\]/g, '').slice(0, 12000);
    const parts = text.match(/[^.!?։\n]+[.!?։]?\s*/g) || [text]; const loc = LOCALE[lang()] || 'ru-RU';
    const voice = (sy.getVoices() || []).find(v => v.lang && v.lang.toLowerCase().startsWith(loc.slice(0, 2)));
    speaking = i; parts.forEach((p, k) => { const u = new SpeechSynthesisUtterance(p); u.lang = loc; if (voice) u.voice = voice; u.rate = 1.03; if (k === parts.length - 1) u.onend = () => { if (speaking === i) { speaking = -1; if (B) paintBody(); } }; sy.speak(u); });
    paintBody();
  }

  // ── карточка на главной ──
  function home() {
    const h = Q('#hAI'); if (!h) return; const l = L();
    h.innerHTML = `<div class="hai2"><button type="button" class="hai2-m" data-ai="root"><span class="hai-i">${svg('spark', 20)}</span><span class="hai2-t"><b>${E(l.home[0])}</b><small>${E(l.home[1])}</small></span>${svg('chev', 16)}</button><button type="button" class="hai2-v" data-ai="voice" aria-label="${E(l.home[3])}">${svg('mic', 20)}</button></div>`;
    h.onclick = e => { const b = e.target.closest('[data-ai]'); if (!b) return; e.stopPropagation(); haptic(); if (b.dataset.ai === 'voice') { open('consult'); setTimeout(() => F && F.isConnected && mic(), 450); } else open(); };
  }
  function open(m) { const t = T0(); if (t.openAI) t.openAI(); if (m && MODES.includes(m)) openMode(m); }
  function setModeQuiet(m) { if (MODES.includes(m)) { st.mode = m; LS.set('mx_ai_mode', m); } }

  document.addEventListener('mx:lang', () => {
    home(); if (T0().openSheet !== 'ai') return; const h2 = Q('#shAI .tsht h2');
    if (view === 'chat' && B && B.isConnected) { paintBody(); paintFoot(); if (h2) h2.innerHTML = `${E(L().modes[st.mode][0])}<small>${E(L().modes[st.mode][4])}</small>`; }
    else if (R0 && R0.isConnected) { paintRoot(); if (h2) h2.innerHTML = `${E(L().title)}<small>${E(L().sub)}</small>`; }
    paintQuota();
  });
  // незавершённый ответ после перезапуска приложения — продолжаем ждать
  setTimeout(() => {
    const j = LS.get('mx_ai_job', null); if (!j || !j.id || st.busy) return;
    const t = thread(j.mode), last = t[t.length - 1]; if (!last || last.role !== 'user') { LS.set('mx_ai_job', null); return; }
    const am = { role: 'assistant', content: '', pending: true, at: Date.now(), mode: j.mode }; t.push(am);
    st.busy = { mode: j.mode, msg: am, id: j.id, items: [].concat(...t.filter(x => x.items && x.kind !== 'anon').map(x => x.items)) }; follow();
  }, 2500);

  document.addEventListener('visibilitychange', () => { if (document.hidden && window.speechSynthesis && speaking >= 0) { speechSynthesis.cancel(); speaking = -1; } });
  window.MXAI = { render, home, t: k => L()[k], mode: setModeQuiet, open, openMode, md, docx, mergeTok, _st: st };
  setTimeout(home, 0);
})();
