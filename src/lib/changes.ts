/** What the admin panel sends to change something. The server checks it in server/input.ts. */
import type { SectionName } from '../roda/sections.ts';
import type { CaptionTone } from './ai/types.ts';

export interface StopInput {
  location_name: string;
  lat: number;
  lng: number;
  description: string | null;
}

export interface PhotoChange {
  caption?: string;
  order?: number;
  is_backdrop?: number;
  section?: SectionName | null;
}

export interface AiChange {
  gemini_api_key?: string;
  global_context?: string;
  caption_tone?: CaptionTone;
}
