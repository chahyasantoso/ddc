import { adminRoute, json } from '../../../lib/server/http';
import { readFields, toAiChange } from '../../../lib/server/input';
import { editAiSettings, getAiSettings } from '../../../lib/server/journal';

const mask = (key: string) => `${key.slice(0, 4)}••••••${key.slice(-4)}`;

/** The key itself never leaves the server. */
export const GET = adminRoute(async () => {
  const settings = await getAiSettings();
  const key = settings?.gemini_api_key;
  return json({
    gemini_api_key: key ? mask(key) : '',
    has_api_key: !!key,
    global_context: settings?.global_context ?? '',
    caption_tone: settings?.caption_tone ?? 'descriptive',
  });
});

export const PUT = adminRoute(async ({ request }) => {
  await editAiSettings(toAiChange(await readFields(request)));
  return json({ success: true });
});
