/* Запускается в <head>: язык и страна из профиля Telegram — до инициализации переводов */
(function () {
  document.documentElement.classList.add('tma');
  var W = window.Telegram && Telegram.WebApp, u = W && W.initDataUnsafe && W.initDataUnsafe.user;
  try {
    if (W && W.initData) { W.ready(); W.expand(); }
    var lc = u && String(u.language_code || '').toLowerCase();
    if (lc && !localStorage.getItem('mx_lang')) localStorage.setItem('mx_lang', /^hy/.test(lc) ? 'hy' : /^(ru|uk|be|kk|ky|uz|tg|az|ka)/.test(lc) ? 'ru' : 'en');
    if (!localStorage.getItem('mx_cc') && localStorage.getItem('mx_lang') === 'hy') localStorage.setItem('mx_cc', 'am');
  } catch (e) {}
})();
