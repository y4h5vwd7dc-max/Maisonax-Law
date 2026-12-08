#!/usr/bin/env node
// Сборка: исходный MAISONAX (src/original.html) + слой Telegram → public/index.html
'use strict';
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
let h = R('original.html');
const once = (needle, fn, where) => { const i = where === 'last' ? h.lastIndexOf(needle) : h.indexOf(needle); if (i < 0 || (!where && h.indexOf(needle, i + 1) >= 0)) throw new Error('Метка не найдена однозначно: ' + needle); h = fn(i); };
const ins = (needle, add, before, where) => once(needle, i => before ? h.slice(0, i) + add + h.slice(i) : h.slice(0, i + needle.length) + add + h.slice(i + needle.length), where);
const safe = s => s.replace(/<\/script/gi, '<\\/script');
ins('</head>', '\n<script src="https://telegram.org/js/telegram-web-app.js?59"></script>\n<script id="tma-head">' + safe(R('tma-head.js')) + '</script>\n<style id="tma-css">' + R('tma.css') + '</style>\n', true, 'first');
ins('<script id="mx-i18n">', '<script id="tma-dict">' + safe(R('tma-dict.js')) + '</script>\n', true);
ins('</body>', '\n<script id="tma-core">' + safe(R('core.js')) + '</script>\n<script id="tma-app">' + safe(R('tma.js')) + '</script>\n<script id="tma-privacy">' + safe(R('tma-privacy.js')) + '</script>\n<script id="tma-fill">' + safe(R('tma-fill.js')) + '</script>\n<script id="tma-fill-ui">' + safe(R('tma-fill-ui.js')) + '</script>\n<script id="tma-anon">' + safe(R('tma-anon.js')) + '</script>\n<script id="tma-ai">' + safe(R('tma-ai.js')) + '</script>\n', true, 'last');
h = h.replace('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">', '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">');
fs.mkdirSync(path.join(__dirname, 'public'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'public', 'index.html'), h);
console.log('public/index.html собран:', (h.length / 1024).toFixed(0), 'КБ');
