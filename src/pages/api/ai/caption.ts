import { GeminiService, GeminiServiceError } from '../../../lib/ai/gemini-service';
import { HttpError, badRequest, notFound } from '../../../lib/server/errors';
import { adminRoute, json } from '../../../lib/server/http';
import { readFields, toCaptionRequest } from '../../../lib/server/input';
import { getAiSettings, hasPhotoAt } from '../../../lib/server/journal';

/** Writes a caption for a photo, or improves the one it has. Nothing is saved. */
export const POST = adminRoute(async ({ request }) => {
  const wanted = toCaptionRequest(await readFields(request));
  // The server fetches this address itself, so it has to be one of our own photos.
  if (wanted.photoUrl && !(await hasPhotoAt(wanted.photoUrl))) throw notFound('Foto');

  const settings = await getAiSettings();
  if (!settings?.gemini_api_key) throw badRequest('API key Gemini belum diisi. Isi dulu di Pengaturan.');
  try {
    return json(await new GeminiService(settings.gemini_api_key).generateCaption(wanted, settings));
  } catch (err) {
    if (!(err instanceof GeminiServiceError)) throw err;
    console.error('[Gemini]', err.code, err.status, err.message);
    // Not Gemini's own status: its 401 would read as our session having ended.
    throw new HttpError(502, err.message);
  }
});
