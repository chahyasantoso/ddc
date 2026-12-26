/** Reads what a request sends and refuses anything of the wrong kind or size. Unknown fields are left out. */
import { isSectionName, type SectionName } from '../../roda/sections.ts';
import type { CaptionRequest, CaptionTone } from '../ai/types.ts';
import type { AiChange, PhotoChange, StopInput } from '../changes.ts';
import { badRequest } from './errors.ts';

type Fields = Record<string, unknown>;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const TONES: readonly CaptionTone[] = ['descriptive', 'poetic', 'casual', 'storytelling', 'minimal'];

const LIMIT = { name: 120, note: 2000, caption: 2000, context: 4000, key: 200, url: 1000 } as const;

export async function readFields(request: Request): Promise<Fields> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw badRequest('Isi permintaan tidak terbaca.');
  return body as Fields;
}

export function toId(value: string | undefined): number {
  if (!/^[1-9]\d{0,14}$/.test(value ?? '')) throw badRequest('Id tidak valid.');
  return Number(value);
}

function text(value: unknown, label: string, max: number): string {
  if (typeof value !== 'string') throw badRequest(`${label} harus berupa teks.`);
  if (value.length > max) throw badRequest(`${label} terlalu panjang, paling banyak ${max} huruf.`);
  return value;
}

function between(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !(value >= min && value <= max)) throw badRequest(`${label} tidak valid.`);
  return value;
}

function order(value: unknown): number {
  if (!Number.isInteger(value)) throw badRequest('Urutan tidak valid.');
  return between(value, 'Urutan', 0, 10_000);
}

/** Null is a choice too: only on the last wheel. */
function section(value: unknown): SectionName | null {
  if (value === null || isSectionName(value)) return value;
  throw badRequest('Bagian situs tidak dikenal.');
}

/** Checks a field only when it was sent. */
const given = <T>(value: unknown, read: (value: unknown) => T): T | undefined => (value == null ? undefined : read(value));

export function toStop(fields: Fields): StopInput {
  const location_name = text(fields.location_name, 'Nama tempat', LIMIT.name).trim();
  if (!location_name) throw badRequest('Nama tempat wajib diisi.');
  return {
    location_name,
    lat: between(fields.lat, 'Garis lintang', -90, 90),
    lng: between(fields.lng, 'Garis bujur', -180, 180),
    description: given(fields.description, (v) => text(v, 'Catatan', LIMIT.note)) ?? null,
  };
}

export function toPhotoChange(fields: Fields): PhotoChange {
  return {
    caption: given(fields.caption, (v) => text(v, 'Caption', LIMIT.caption)),
    order: given(fields.order, order),
    is_backdrop: given(fields.is_backdrop, (v) => (v ? 1 : 0)),
    section: fields.section === undefined ? undefined : section(fields.section),
  };
}

export interface NewPhoto {
  file: File;
  caption: string;
  order: number;
  is_backdrop: number;
  section: SectionName | null;
}

export function toNewPhoto(form: FormData): NewPhoto {
  const file = form.get('photo');
  if (!(file instanceof File)) throw badRequest('Foto belum dipilih.');
  if (!IMAGE_TYPES.includes(file.type)) throw badRequest('Jenis file ini tidak didukung. Pakai JPG, PNG, atau WebP.');
  if (file.size > MAX_IMAGE_BYTES) throw badRequest('Foto terlalu besar, paling besar 10 MB.');
  return {
    file,
    caption: text(form.get('caption') ?? '', 'Caption', LIMIT.caption),
    order: order(Number(form.get('order') ?? 0)),
    is_backdrop: form.get('is_backdrop') === '1' ? 1 : 0,
    section: section(form.get('section') || null),
  };
}

export function toAiChange(fields: Fields): AiChange {
  return {
    gemini_api_key: given(fields.gemini_api_key, (v) => text(v, 'API key', LIMIT.key).trim()),
    global_context: given(fields.global_context, (v) => text(v, 'Konteks', LIMIT.context)),
    caption_tone: given(fields.caption_tone, (v) => {
      const tone = TONES.find((t) => t === v);
      if (!tone) throw badRequest('Gaya caption tidak dikenal.');
      return tone;
    }),
  };
}

/** A photo that is already on the site comes as its address, a new one as its pixels. */
export function toCaptionRequest(fields: Fields): CaptionRequest {
  const photoUrl = given(fields.photoUrl, (v) => text(v, 'Alamat foto', LIMIT.url));
  const photoBase64 = given(fields.photoBase64, (v) => text(v, 'Foto', MAX_IMAGE_BYTES));
  const photoMimeType = given(fields.photoMimeType, (v) => text(v, 'Jenis foto', 40));
  if (!photoUrl && !photoBase64) throw badRequest('Foto belum dipilih.');
  if (photoBase64 && !IMAGE_TYPES.includes(photoMimeType ?? '')) throw badRequest('Jenis file ini tidak didukung.');
  return {
    photoUrl,
    photoBase64,
    photoMimeType,
    existingCaption: text(fields.existingCaption ?? '', 'Caption', LIMIT.caption),
    locationName: given(fields.locationName, (v) => text(v, 'Nama tempat', LIMIT.name)),
  };
}
