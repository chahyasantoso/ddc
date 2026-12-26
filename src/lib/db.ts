import type { SectionName } from '../roda/sections';

/** The rows of the database. */
export interface Checkpoint {
  id: number;
  location_name: string;
}

export interface Photo {
  id: number;
  checkpoint_id: number;
  photo_url: string;
  caption: string;
  /** Within its stop. */
  order: number;
  /** Where RODA shows it. None if only on the last wheel and in the gallery. */
  section: SectionName | null;
}

export interface CheckpointWithPhotos extends Checkpoint {
  photos: Photo[];
}
