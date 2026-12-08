/* MAISONAX — Политика конфиденциальности (RU / EN / HY).
   Тексты описывают то, как сервис действительно работает: проверка договора идёт на устройстве,
   вход — через Telegram, оплата — Telegram Stars, обращения хранятся на сервере.
   ВЛАДЕЛЬЦУ: заполните реквизиты в OPERATOR — пока поле пустое, в тексте видна пометка в квадратных скобках. */
(function () {
  const OPERATOR = {
    name: '',      // например: ООО «Мэзонакс» / ИП Иванов И. И.
    id: '',        // ИНН (РФ) или ՀՎՀՀ (РА)
    address: '',   // юридический адрес
    email: '',     // e-mail для запросов о персональных данных
    hosting: '',   // где расположен сервер, например: «Германия (Hetzner)»
  };
  const EDITION = { ru: '8 декабря 2026', en: '8 December 2026', hy: '2026 թ. դեկտեմբերի 8' };

  const T = {
    ru: {
      title: 'Политика конфиденциальности', sub: 'Редакция от {d} · право РФ и РА',
      sumH: 'Главное за 30 секунд',
      sum: [
        ['lock', 'Проверка — на устройстве', 'Аудит договора и обезличивание идут прямо в приложении. ИИ-юрист получает только то, что вы отправили сами, — личные данные можно скрыть до отправки.'],
        ['id', 'Без паролей и регистрации', 'Вход — через Telegram. Мы получаем только имя, @username, ID и язык.'],
        ['card', 'Оплата внутри Telegram', 'Платёж в Stars проводит Telegram. Данные карт мы не видим и не храним.'],
        ['trash', 'Данные можно удалить', 'С устройства — в один шаг. С сервера — по запросу в поддержку.'],
      ],
      secH: 'Подробно',
      sec: [
        ['Кто обрабатывает данные', '<p>Оператор персональных данных — <b>{name}</b>, {idl} <b>{id}</b>, адрес: {address}. Связь по вопросам данных: <b>{email}</b> или чат поддержки в приложении.</p><p>Политика действует для мини-приложения MAISONAX в Telegram, бота MAISONAX и их веб-версии.</p>'],
        ['Какие данные мы получаем', '<ul><li><b>Из Telegram при входе:</b> ID, имя и фамилия, @username, язык интерфейса. Телефон и контакты мы не запрашиваем.</li><li><b>Итоги проверок:</b> тип договора, страна права, число нарушений, ориентировочная сумма к возврату. Сам текст договора на сервер не передаётся.</li><li><b>Обращения в поддержку:</b> ваши сообщения, файлы и фото, которые вы отправили, ответы операторов, оценка.</li><li><b>Платежи:</b> тариф, сумма в Stars, дата, идентификатор платежа Telegram.</li><li><b>Технические данные:</b> дата первого и последнего входа, число визитов, выбранные настройки (язык, страна, уведомления).</li></ul>'],
        ['Что хранится только на вашем устройстве', '<ul><li>Текст договора и черновик, загруженные файлы.</li><li>Данные для документов, которые вы подтвердили: ФИО, паспорт, адрес, телефон, реквизиты договора. Они нужны только для подстановки в документы и на сервер не отправляются.</li><li>Раздел «Мои дела»: суммы, сроки претензий, статусы.</li><li>Готовые документы — до момента скачивания. Чтобы Telegram мог сохранить файл, документ на 15 минут размещается на сервере по одноразовой ссылке и затем удаляется.</li></ul><p>Эти данные хранятся в памяти приложения (localStorage) и удаляются кнопкой «Удалить мои данные».</p>'],
        ['Зачем мы их используем', '<ul><li>Узнать вас при входе без пароля и показать ваши обращения и оплаты.</li><li>Ответить в поддержке и сохранить историю диалога.</li><li>Открыть доступ к оплаченному тарифу и при необходимости вернуть платёж.</li><li>Присылать в бот итог проверки и уведомления — только если сообщения не отключены.</li><li>Считать общую статистику (сколько проверок, какие типы договоров) для улучшения сервиса.</li></ul><p>Мы <b>не продаём</b> данные, не показываем рекламу и не используем сторонние трекеры.</p>'],
        ['Правовые основания', '<p><b>Россия:</b> Федеральный закон № 152-ФЗ «О персональных данных» — согласие пользователя и исполнение договора (оказание услуги), ст. 6.</p><p><b>Армения:</b> Закон РА «О защите персональных данных» — согласие субъекта данных и необходимость для оказания услуги.</p><p>Нажимая «Принять» или продолжая пользоваться сервисом, вы даёте согласие на обработку данных на условиях этой политики. Согласие можно отозвать — см. раздел «Ваши права».</p>'],
        ['ИИ-юрист', '<ul><li><b>Что передаётся.</b> Только то, что вы сами отправили ИИ-юристу: текст вопроса и приложенный документ. Переключатель «Скрыть личные данные от ИИ» заменяет ФИО, паспортные данные, адреса, телефоны и счета метками ещё на устройстве; в ответе они подставляются обратно здесь же.</li><li><b>Кто обрабатывает.</b> Anthropic PBC (США), модель Claude, — для подготовки ответа. Это трансграничная передача; отправляя запрос, вы на неё соглашаетесь. По условиям Anthropic данные из API не используются для обучения моделей и хранятся ограниченный срок.</li><li><b>Наш сервер.</b> Хранит готовый ответ до суток, чтобы доставить его вам, и счётчик вопросов за день для лимита тарифа.</li><li><b>История диалогов</b> хранится только на вашем устройстве; кнопка «Новый диалог» её очищает.</li><li><b>Голос.</b> Диктовка в приложении работает через распознавание речи вашего устройства или браузера. Если включено распознавание голосовых в боте, запись передаётся сервису распознавания и не хранится у нас.</li><li>Ответы ИИ — справочная информация и не заменяют адвоката.</li></ul>'],
        ['Кому мы передаём данные', '<ul><li><b>Telegram</b> — вход, сообщения бота и платежи проходят через его инфраструктуру по правилам Telegram.</li><li><b>Операторы поддержки MAISONAX</b> — видят ваше имя, @username и переписку только в рамках обращения.</li><li><b>Юрист-партнёр</b> — только если вы сами отправили заявку и отдельно согласились на передачу.</li><li><b>Госорганы</b> — только по законному требованию.</li></ul>'],
        ['Где и сколько хранятся данные', '<p>Сервер: <b>{hosting}</b>. Telegram хранит данные на своих серверах в разных странах — это трансграничная передача, на которую вы соглашаетесь, используя Telegram.</p><ul><li>Профиль и оплаты — пока вы пользуетесь сервисом, и далее в сроки, которые требует налоговое и бухгалтерское законодательство.</li><li>Обращения в поддержку — до удаления по вашему запросу.</li><li>Резервные копии — 14 дней, затем перезаписываются.</li><li>Файлы для скачивания — 15 минут.</li></ul>'],
        ['Как мы защищаем данные', '<ul><li>Каждый запрос приложения подписан Telegram и проверяется на сервере — подменить пользователя нельзя.</li><li>Соединение только по HTTPS, доступ к панели администратора — только у назначенных сотрудников.</li><li>Ограничение частоты запросов, журнал действий администраторов.</li></ul>'],
        ['Ваши права', '<ul><li>Узнать, какие данные о вас хранятся, и получить их копию.</li><li>Исправить неточные данные.</li><li>Удалить данные и отозвать согласие.</li><li>Отключить сообщения бота — кнопкой «Не присылать новости» или в меню приложения.</li><li>Пожаловаться в надзорный орган: в РФ — Роскомнадзор, в РА — Агентство по защите персональных данных при Министерстве юстиции.</li></ul><p>Напишите в поддержку или на <b>{email}</b> — ответим в сроки, установленные законом.</p>'],
        ['Возраст и изменения', '<p>Сервис предназначен для лиц старше 18 лет. Об изменениях политики сообщим в приложении; новая редакция действует с даты, указанной вверху.</p>'],
      ],
      wipe: 'Удалить данные с устройства', ok: 'Понятно', toc: 'Содержание', idl: 'ИНН / ՀՎՀՀ',
      ph: { name: '[наименование оператора]', id: '[ИНН]', address: '[адрес]', email: '[e-mail]', hosting: '[страна и хостинг]' },
    },
    en: {
      title: 'Privacy Policy', sub: 'Version of {d} · Russian and Armenian law',
      sumH: 'The essentials in 30 seconds',
      sum: [
        ['lock', 'Checks run on your device', 'Contract audit and anonymisation run inside the app. The AI lawyer receives only what you send — personal data can be hidden before sending.'],
        ['id', 'No passwords, no sign-up', 'You sign in with Telegram. We receive only your name, @username, ID and language.'],
        ['card', 'Payment inside Telegram', 'Stars payments are processed by Telegram. We never see or store card details.'],
        ['trash', 'You can delete your data', 'From the device — in one tap. From the server — on request to support.'],
      ],
      secH: 'In detail',
      sec: [
        ['Who processes the data', '<p>The data controller is <b>{name}</b>, {idl} <b>{id}</b>, address: {address}. Data questions: <b>{email}</b> or the support chat in the app.</p><p>This policy covers the MAISONAX mini app in Telegram, the MAISONAX bot and their web version.</p>'],
        ['What we receive', '<ul><li><b>From Telegram at sign-in:</b> ID, first and last name, @username, interface language. We do not request your phone number or contacts.</li><li><b>Check results:</b> contract type, governing law, number of violations, estimated recoverable amount. The contract text itself is not sent to the server.</li><li><b>Support requests:</b> your messages, files and photos, operators’ replies, your rating.</li><li><b>Payments:</b> plan, amount in Stars, date, Telegram payment ID.</li><li><b>Technical data:</b> first and last visit, number of visits, chosen settings (language, country, notifications).</li></ul>'],
        ['What stays only on your device', '<ul><li>The contract text, draft and uploaded files.</li><li>The details you confirmed for documents: name, passport, address, phone, contract details. They are used only to fill in documents and are never sent to the server.</li><li>“My cases”: amounts, claim deadlines, statuses.</li><li>Generated documents until you download them. So that Telegram can save a file, it is placed on the server for 15 minutes behind a one-time link and then deleted.</li></ul><p>This data lives in the app’s storage (localStorage) and is erased with “Delete my data”.</p>'],
        ['Why we use it', '<ul><li>To recognise you without a password and show your requests and payments.</li><li>To answer you in support and keep the conversation history.</li><li>To unlock a paid plan and refund it if needed.</li><li>To send the check summary and notifications to the bot — only if messages are on.</li><li>To count overall statistics (number of checks, contract types) to improve the service.</li></ul><p>We <b>do not sell</b> data, show ads or use third-party trackers.</p>'],
        ['Legal grounds', '<p><b>Russia:</b> Federal Law No. 152-FZ “On Personal Data” — user consent and performance of the service, Art. 6.</p><p><b>Armenia:</b> RA Law “On Protection of Personal Data” — consent of the data subject and necessity for providing the service.</p><p>By tapping “Accept” or continuing to use the service you consent to processing under this policy. You may withdraw consent — see “Your rights”.</p>'],
        ['AI lawyer', '<ul><li><b>What is sent.</b> Only what you send to the AI lawyer yourself: the question and the attached document. The “Hide personal data from the AI” switch replaces names, passport data, addresses, phones and accounts with tags on your device; they are restored in the answer right here.</li><li><b>Who processes it.</b> Anthropic PBC (USA), the Claude model, to prepare the answer. This is a cross-border transfer; by sending a request you agree to it. Under Anthropic’s terms, API data is not used to train models and is kept for a limited period.</li><li><b>Our server</b> keeps the finished answer for up to a day to deliver it to you, and a daily question counter for your plan’s limit.</li><li><b>Chat history</b> is stored only on your device; “New chat” clears it.</li><li><b>Voice.</b> In-app dictation uses your device’s or browser’s speech recognition. If voice-message recognition is enabled in the bot, the recording is sent to the recognition service and not stored by us.</li><li>AI answers are for reference and do not replace an attorney.</li></ul>'],
        ['Who we share data with', '<ul><li><b>Telegram</b> — sign-in, bot messages and payments run on its infrastructure under Telegram’s rules.</li><li><b>MAISONAX support operators</b> — see your name, @username and the conversation only within your request.</li><li><b>Partner lawyer</b> — only if you sent a request yourself and separately agreed to the transfer.</li><li><b>Authorities</b> — only upon a lawful demand.</li></ul>'],
        ['Where and how long we keep it', '<p>Server: <b>{hosting}</b>. Telegram stores data on its servers in several countries — a cross-border transfer you accept by using Telegram.</p><ul><li>Profile and payments — while you use the service, then for the periods required by tax and accounting law.</li><li>Support requests — until deleted at your request.</li><li>Backups — 14 days, then overwritten.</li><li>Download files — 15 minutes.</li></ul>'],
        ['How we protect it', '<ul><li>Every app request is signed by Telegram and verified on the server — a user cannot be impersonated.</li><li>HTTPS only; the admin panel is available to designated staff only.</li><li>Rate limiting and an audit log of admin actions.</li></ul>'],
        ['Your rights', '<ul><li>Find out what data we hold and get a copy.</li><li>Correct inaccurate data.</li><li>Delete data and withdraw consent.</li><li>Turn off bot messages — with “Stop news” or in the app menu.</li><li>Complain to the regulator: in Russia — Roskomnadzor, in Armenia — the Personal Data Protection Agency of the Ministry of Justice.</li></ul><p>Write to support or <b>{email}</b> — we will reply within the time limits set by law.</p>'],
        ['Age and changes', '<p>The service is intended for persons over 18. We will announce changes in the app; a new version applies from the date shown at the top.</p>'],
      ],
      wipe: 'Delete data from this device', ok: 'Got it', toc: 'Contents', idl: 'Tax ID',
      ph: { name: '[controller name]', id: '[tax ID]', address: '[address]', email: '[e-mail]', hosting: '[country and hosting]' },
    },
    hy: {
      title: 'Գաղտնիության քաղաքականություն', sub: 'Խմբագրություն՝ {d} · ՌԴ և ՀՀ իրավունք',
      sumH: 'Գլխավորը՝ 30 վայրկյանում',
      sum: [
        ['lock', 'Ստուգումը՝ սարքում', 'Պայմանագրի աուդիտը և անանունացումը կատարվում են հավելվածում։ ԻԻ իրավաբանը ստանում է միայն այն, ինչ ուղարկել եք, անձնական տվյալները կարելի է թաքցնել։'],
        ['id', 'Առանց գաղտնաբառի և գրանցման', 'Մուտքը՝ Telegram-ով։ Ստանում ենք միայն անունը, @username-ը, ID-ն և լեզուն։'],
        ['card', 'Վճարում Telegram-ի ներսում', 'Stars-ով վճարումն իրականացնում է Telegram-ը։ Քարտի տվյալները մենք չենք տեսնում և չենք պահում։'],
        ['trash', 'Տվյալները կարելի է ջնջել', 'Սարքից՝ մեկ քայլով։ Սերվերից՝ աջակցությանը դիմելով։'],
      ],
      secH: 'Մանրամասն',
      sec: [
        ['Ով է մշակում տվյալները', '<p>Անձնական տվյալների օպերատորը՝ <b>{name}</b>, {idl} <b>{id}</b>, հասցե՝ {address}։ Տվյալների հարցերով՝ <b>{email}</b> կամ հավելվածի աջակցության չատը։</p><p>Քաղաքականությունը գործում է Telegram-ի MAISONAX մինի-հավելվածի, MAISONAX բոտի և դրանց վեբ տարբերակի համար։</p>'],
        ['Ինչ տվյալներ ենք ստանում', '<ul><li><b>Telegram-ից մուտքի ժամանակ՝</b> ID, անուն և ազգանուն, @username, ինտերֆեյսի լեզու։ Հեռախոսահամար և կոնտակտներ չենք պահանջում։</li><li><b>Ստուգումների արդյունքներ՝</b> պայմանագրի տեսակ, կիրառելի իրավունք, խախտումների թիվ, վերադարձվող մոտավոր գումար։ Պայմանագրի տեքստը սերվեր չի ուղարկվում։</li><li><b>Դիմումներ աջակցությանը՝</b> ձեր հաղորդագրությունները, ֆայլերն ու լուսանկարները, օպերատորների պատասխանները, գնահատականը։</li><li><b>Վճարումներ՝</b> սակագին, գումար Stars-ով, ամսաթիվ, Telegram-ի վճարման նույնացուցիչ։</li><li><b>Տեխնիկական տվյալներ՝</b> առաջին և վերջին մուտքի ամսաթիվ, այցերի թիվ, ընտրված կարգավորումներ։</li></ul>'],
        ['Ինչն է պահվում միայն ձեր սարքում', '<ul><li>Պայմանագրի տեքստը, սևագիրը և վերբեռնված ֆայլերը։</li><li>Փաստաթղթերի համար ձեր հաստատած տվյալները՝ ԱԱՀ, անձնագիր, հասցե, հեռախոս, պայմանագրի վավերապայմաններ։ Դրանք օգտագործվում են միայն փաստաթղթերը լրացնելու համար և սերվեր չեն ուղարկվում։</li><li>«Իմ գործերը»՝ գումարներ, պահանջների ժամկետներ, կարգավիճակներ։</li><li>Պատրաստի փաստաթղթերը՝ մինչև ներբեռնումը։ Որպեսզի Telegram-ը կարողանա պահպանել ֆայլը, այն 15 րոպեով տեղադրվում է սերվերում միանգամյա հղումով, ապա ջնջվում։</li></ul><p>Այս տվյալները պահվում են հավելվածի հիշողությունում (localStorage) և ջնջվում են «Ջնջել իմ տվյալները» կոճակով։</p>'],
        ['Ինչի համար ենք օգտագործում', '<ul><li>Ճանաչել ձեզ առանց գաղտնաբառի և ցույց տալ ձեր դիմումներն ու վճարումները։</li><li>Պատասխանել աջակցությունում և պահպանել զրույցի պատմությունը։</li><li>Բացել վճարված սակագինը և անհրաժեշտության դեպքում վերադարձնել վճարումը։</li><li>Բոտին ուղարկել ստուգման արդյունքն ու ծանուցումները՝ միայն եթե հաղորդագրություններն անջատված չեն։</li><li>Հաշվել ընդհանուր վիճակագրություն՝ ծառայությունը բարելավելու համար։</li></ul><p>Մենք <b>չենք վաճառում</b> տվյալներ, գովազդ չենք ցուցադրում և երրորդ կողմի հետագծիչներ չենք օգտագործում։</p>'],
        ['Իրավական հիմքեր', '<p><b>Ռուսաստան՝</b> «Անձնական տվյալների մասին» թիվ 152-ФЗ դաշնային օրենք՝ օգտատիրոջ համաձայնություն և ծառայության մատուցում, հոդ. 6։</p><p><b>Հայաստան՝</b> ՀՀ «Անձնական տվյալների պաշտպանության մասին» օրենք՝ տվյալների սուբյեկտի համաձայնություն և ծառայության մատուցման անհրաժեշտություն։</p><p>Սեղմելով «Ընդունել» կամ շարունակելով օգտվել ծառայությունից՝ դուք համաձայնում եք տվյալների մշակմանը այս քաղաքականության պայմաններով։ Համաձայնությունը կարելի է հետ վերցնել։</p>'],
        ['ԻԻ իրավաբան', '<ul><li><b>Ինչ է փոխանցվում։</b> Միայն այն, ինչ ինքներդ եք ուղարկում ԻԻ իրավաբանին՝ հարցի տեքստը և կցված փաստաթուղթը։ «Թաքցնել անձնական տվյալները» անջատիչը սարքում փոխարինում է ԱԱՀ-ն, անձնագրային տվյալները, հասցեները, հեռախոսները և հաշիվները նշիչներով։</li><li><b>Ով է մշակում։</b> Anthropic PBC (ԱՄՆ), Claude մոդելը՝ պատասխանը պատրաստելու համար։ Սա անդրսահմանային փոխանցում է։ Anthropic-ի պայմաններով API տվյալները չեն օգտագործվում ուսուցման համար։</li><li><b>Մեր սերվերը</b> պահում է պատրաստ պատասխանը մինչև մեկ օր և օրական հարցերի հաշվիչը։</li><li><b>Զրույցների պատմությունը</b> պահվում է միայն ձեր սարքում։</li><li>ԻԻ պատասխանները տեղեկատվական են և չեն փոխարինում փաստաբանին։</li></ul>'],
        ['Ում ենք փոխանցում տվյալները', '<ul><li><b>Telegram</b>՝ մուտքը, բոտի հաղորդագրություններն ու վճարումներն անցնում են նրա ենթակառուցվածքով։</li><li><b>MAISONAX-ի աջակցության օպերատորներ</b>՝ տեսնում են ձեր անունը, @username-ը և նամակագրությունը միայն դիմումի շրջանակում։</li><li><b>Գործընկեր իրավաբան</b>՝ միայն եթե դուք ինքներդ եք հայտ ուղարկել և առանձին համաձայնել։</li><li><b>Պետական մարմիններ</b>՝ միայն օրինական պահանջով։</li></ul>'],
        ['Որտեղ և որքան են պահվում', '<p>Սերվեր՝ <b>{hosting}</b>։ Telegram-ը տվյալները պահում է տարբեր երկրներում գտնվող սերվերներում՝ սա անդրսահմանային փոխանցում է, որին համաձայնում եք Telegram-ից օգտվելով։</p><ul><li>Պրոֆիլ և վճարումներ՝ քանի դեռ օգտվում եք ծառայությունից, այնուհետև հարկային և հաշվապահական օրենսդրությամբ պահանջվող ժամկետներում։</li><li>Դիմումներ՝ մինչև ձեր պահանջով ջնջելը։</li><li>Պահուստային պատճեններ՝ 14 օր։</li><li>Ներբեռնման ֆայլեր՝ 15 րոպե։</li></ul>'],
        ['Ինչպես ենք պաշտպանում', '<ul><li>Հավելվածի յուրաքանչյուր հարցում ստորագրված է Telegram-ի կողմից և ստուգվում է սերվերում։</li><li>Միայն HTTPS կապ, ադմինիստրատորի վահանակը՝ միայն նշանակված աշխատակիցների համար։</li><li>Հարցումների հաճախականության սահմանափակում և ադմինիստրատորների գործողությունների մատյան։</li></ul>'],
        ['Ձեր իրավունքները', '<ul><li>Իմանալ, թե ինչ տվյալներ են պահվում ձեր մասին, և ստանալ դրանց պատճենը։</li><li>Ուղղել անճշտությունները։</li><li>Ջնջել տվյալները և հետ վերցնել համաձայնությունը։</li><li>Անջատել բոտի հաղորդագրությունները։</li><li>Բողոքել վերահսկող մարմնին՝ ՌԴ-ում՝ Ռոսկոմնաձոր, ՀՀ-ում՝ Արդարադատության նախարարության անձնական տվյալների պաշտպանության գործակալություն։</li></ul><p>Գրեք աջակցությանը կամ <b>{email}</b> հասցեին՝ կպատասխանենք օրենքով սահմանված ժամկետներում։</p>'],
        ['Տարիք և փոփոխություններ', '<p>Ծառայությունը նախատեսված է 18 տարեկանից բարձր անձանց համար։ Փոփոխությունների մասին կտեղեկացնենք հավելվածում. նոր խմբագրությունը գործում է վերևում նշված ամսաթվից։</p>'],
      ],
      wipe: 'Ջնջել տվյալները սարքից', ok: 'Հասկանալի է', toc: 'Բովանդակություն', idl: 'ՀՎՀՀ',
      ph: { name: '[օպերատորի անվանում]', id: '[ՀՎՀՀ]', address: '[հասցե]', email: '[e-mail]', hosting: '[երկիր և հոսթինգ]' },
    },
  };

  const ICO = {
    lock: '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M12 15v2"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M6 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14.5 10h3.5M14.5 13.5h2.5"/>',
    card: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  };
  const svg = (k, s) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function build() {
    const lang = (window.mxI18n && mxI18n.lang) || 'ru', L = T[lang] || T.ru;
    const fill = h => h.replace(/\{(name|id|address|email|hosting|idl)\}/g, (_, k) => k === 'idl' ? L.idl : esc(OPERATOR[k] || L.ph[k]));
    let d = document.getElementById('tmaPriv');
    if (!d) { d = document.createElement('dialog'); d.id = 'tmaPriv'; d.setAttribute('data-noi18n', ''); d.setAttribute('aria-labelledby', 'tpvH'); document.body.appendChild(d); }
    d.innerHTML = `<div class="tpv">
      <header class="tpv-h"><span class="tpv-i">${svg('shield', 24)}</span><div><h2 id="tpvH">${esc(L.title)}</h2><small>${esc(L.sub.replace('{d}', EDITION[lang] || EDITION.ru))}</small></div>
        <button type="button" class="tpv-x" data-pv="close" aria-label="${esc(L.ok)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="tpv-b">
        <div class="tpv-k">${esc(L.sumH)}</div>
        <div class="tpv-sum">${L.sum.map(x => `<div><span>${svg(x[0], 18)}</span><b>${esc(x[1])}</b><p>${esc(x[2])}</p></div>`).join('')}</div>
        <div class="tpv-k">${esc(L.secH)}</div>
        <div class="tpv-sec">${L.sec.map((x, i) => `<details${i === 0 ? ' open' : ''}><summary><i>${String(i + 1).padStart(2, '0')}</i><span>${esc(x[0])}</span><em aria-hidden="true"></em></summary><div class="tpv-c">${fill(x[1])}</div></details>`).join('')}</div>
      </div>
      <footer class="tpv-f"><button type="button" class="tpv-w" data-pv="wipe">${svg('trash', 16)}<span>${esc(L.wipe)}</span></button><button type="button" class="tpv-ok" data-pv="close">${esc(L.ok)}</button></footer>
    </div>`;
    d.onclick = e => {
      const b = e.target.closest('[data-pv]');
      if (e.target === d || (b && b.dataset.pv === 'close')) return d.close();
      if (b && b.dataset.pv === 'wipe') { d.close(); window.dispatchEvent(new CustomEvent('mx:wipe')); }
    };
    return d;
  }
  window.mxPrivacy = () => { const d = build(); if (!d.open) d.showModal(); d.querySelector('.tpv-b').scrollTop = 0; };
  // перехватываем все ссылки «Политика» (в согласии, в меню, в профиле, в инструментах)
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-t="privacy"]');
    if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation(); window.mxPrivacy();
  }, true);
})();
