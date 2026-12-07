// MAISONAX · выдача временного файла для скачивания в Telegram: /f/<id>
import { store, text } from '../lib/runtime.mjs';
export default async (req) => {
  const id = new URL(req.url).pathname.split('/').pop().replace(/[^a-f0-9]/g, '');
  const f = id && await (await store()).get('f-' + id);
  if (!f || f.exp < Date.now()) return text(404, 'Файл устарел — скачайте ещё раз');
  const buf = Buffer.from(f.b64, 'base64');
  return new Response(buf, { status: 200, headers: { 'Content-Type': f.mime, 'Content-Length': String(buf.length), 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
};
export const config = { path: '/f/*' };
