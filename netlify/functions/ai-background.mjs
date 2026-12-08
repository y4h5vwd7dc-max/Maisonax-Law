// MAISONAX · ИИ-юрист в фоне (до 15 минут): ответ модели пишется в Blobs по частям, приложение опрашивает /api/ai/job
import { SECRET, jobs } from '../lib/runtime.mjs';
export default async (req) => {
  if (req.headers.get('x-mx-key') !== SECRET) return;
  const { id } = await req.json().catch(() => ({}));
  if (!/^[a-f0-9]{24}$/.test(String(id || ''))) return;
  await jobs().process(id);
};
