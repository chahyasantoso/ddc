import type { SectionName } from '../roda/sections';

// Interface definitions for our journal data
export interface Checkpoint {
  id: number;
  location_name: string;
  lat: number;
  lng: number;
  description: string | null;
  /** Kept for backward compat with direct DB column; derive from photos where possible. */
  scene_image: string | null;
  created_at: string;
}

export interface Photo {
  id: number;
  checkpoint_id: number;
  photo_url: string;
  caption: string;
  order: number;
  is_backdrop: number;
  /** Where RODA shows it. None if only on the last wheel and in the gallery. */
  section: SectionName | null;
  created_at: string;
}

export interface CheckpointWithPhotos extends Checkpoint {
  photos: Photo[];
}
