/** Calls to the admin API: adds the saved token, and turns every failure into an ApiError with a message to show. */
import type { Checkpoint, CheckpointWithPhotos, Photo } from '../db';
import type { CaptionRequest, CaptionResponse, CaptionTone } from '../ai/types';

const TOKEN = 'ddc-admin-token';
/** Fired on window when the server no longer accepts the token. */
export const SIGNED_OUT = 'ddc:signed-out';

export const token = {
  get: () => localStorage.getItem(TOKEN),
  set: (value: string) => localStorage.setItem(TOKEN, value),
  clear: () => localStorage.removeItem(TOKEN),
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function call<T>(url: string, method = 'GET', body?: object | FormData): Promise<T> {
  const headers: Record<string, string> = {};
  const saved = token.get();
  if (saved) headers.Authorization = `Bearer ${saved}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) });
  } catch {
    throw new ApiError('Tidak tersambung ke server. Periksa koneksi, lalu coba lagi.');
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.ok) return data;
  if (res.status === 401 && saved) window.dispatchEvent(new Event(SIGNED_OUT));
  throw new ApiError(data.error || `Server menjawab dengan kesalahan ${res.status}.`, res.status);
}

export interface StopInput {
  location_name: string;
  lat: number;
  lng: number;
  description: string | null;
}

export interface AiSettings {
  /** Masked by the server. */
  gemini_api_key: string;
  global_context: string;
  caption_tone: CaptionTone;
  has_api_key: boolean;
}

export const api = {
  login: (password: string) => call<{ token: string }>('/api/auth/login', 'POST', { password }),

  stops: () => call<CheckpointWithPhotos[]>('/api/checkpoints'),
  addStop: (input: StopInput) => call<Checkpoint>('/api/checkpoints', 'POST', input),
  editStop: (id: number, input: StopInput) => call<Checkpoint>(`/api/checkpoints/${id}`, 'PATCH', input),
  deleteStop: (id: number) => call(`/api/checkpoints/${id}`, 'DELETE'),

  addPhoto(stopId: number, file: File, caption: string, order: number, backdrop: boolean) {
    const form = new FormData();
    form.append('photo', file);
    form.append('caption', caption);
    form.append('order', String(order));
    form.append('is_backdrop', backdrop ? '1' : '0');
    return call<Photo>(`/api/checkpoints/${stopId}/photos`, 'POST', form);
  },
  editPhoto: (id: number, change: { caption?: string; order?: number; is_backdrop?: number }) =>
    call<Photo>(`/api/photos/${id}`, 'PATCH', change),
  deletePhoto: (id: number) => call(`/api/photos/${id}`, 'DELETE'),

  caption: (request: CaptionRequest) => call<CaptionResponse>('/api/ai/caption', 'POST', request),
  aiSettings: () => call<AiSettings>('/api/ai/settings'),
  saveAiSettings: (change: Partial<Pick<AiSettings, 'gemini_api_key' | 'global_context' | 'caption_tone'>>) =>
    call('/api/ai/settings', 'PUT', change),
};

export const messageOf = (err: unknown): string => (err instanceof Error ? err.message : 'Terjadi kesalahan.');
