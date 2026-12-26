/** Calls to the admin API. Every failure becomes an ApiError with a message to show. The session is a cookie the browser sends along. */
import type { Checkpoint, CheckpointWithPhotos, Photo } from '../db';
import type { CaptionRequest, CaptionResponse, CaptionTone } from '../ai/types';
import type { AiChange, PhotoChange, StopInput } from '../changes';

const LOGIN = '/api/auth/login';
/** Fired on window when the server says that the session has ended. */
export const SIGNED_OUT = 'ddc:signed-out';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function call<T>(url: string, method = 'GET', body?: object | FormData): Promise<T> {
  const sent: RequestInit =
    !body || body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
  let res: Response;
  try {
    res = await fetch(url, { method, ...sent });
  } catch {
    throw new ApiError('Tidak tersambung ke server. Periksa koneksi, lalu coba lagi.');
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.ok) return data;
  if (res.status === 401 && url !== LOGIN) window.dispatchEvent(new Event(SIGNED_OUT));
  throw new ApiError(data.error || `Server menjawab dengan kesalahan ${res.status}.`, res.status);
}

export interface AiSettings {
  /** Masked by the server. */
  gemini_api_key: string;
  global_context: string;
  caption_tone: CaptionTone;
  has_api_key: boolean;
}

export const api = {
  login: (password: string) => call(LOGIN, 'POST', { password }),
  logout: () => call('/api/auth/logout', 'POST'),

  stops: () => call<CheckpointWithPhotos[]>('/api/checkpoints'),
  addStop: (input: StopInput) => call<Checkpoint>('/api/checkpoints', 'POST', input),
  editStop: (id: number, input: StopInput) => call<Checkpoint>(`/api/checkpoints/${id}`, 'PATCH', input),
  deleteStop: (id: number) => call(`/api/checkpoints/${id}`, 'DELETE'),

  addPhoto(stopId: number, file: File, { caption, order, is_backdrop, section }: Required<PhotoChange>) {
    const form = new FormData();
    form.append('photo', file);
    form.append('caption', caption);
    form.append('order', String(order));
    form.append('is_backdrop', String(is_backdrop));
    form.append('section', section ?? '');
    return call<Photo>(`/api/checkpoints/${stopId}/photos`, 'POST', form);
  },
  editPhoto: (id: number, change: PhotoChange) => call<Photo>(`/api/photos/${id}`, 'PATCH', change),
  deletePhoto: (id: number) => call(`/api/photos/${id}`, 'DELETE'),

  caption: (request: CaptionRequest) => call<CaptionResponse>('/api/ai/caption', 'POST', request),
  aiSettings: () => call<AiSettings>('/api/ai/settings'),
  saveAiSettings: (change: AiChange) => call('/api/ai/settings', 'PUT', change),
};

export const messageOf = (err: unknown): string => (err instanceof Error ? err.message : 'Terjadi kesalahan.');
