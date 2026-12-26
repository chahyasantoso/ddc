/** The scenes of RODA as the admin panel groups photos by them: the sections, and the last wheel for photos that are in none. */
import { type Look, type SectionName, SECTIONS, TITLE, wordOf } from '../../roda/sections.ts';
import { cssColor } from '../../roda/theme.ts';

export type SceneId = SectionName | 'roda';
/** In the order of the ride. */
export const SCENES: readonly SceneId[] = [...(Object.keys(SECTIONS) as SectionName[]), 'roda'];

export const isScene = (name: unknown): name is SceneId => SCENES.some((scene) => scene === name);
export const sceneOf = ({ section }: { section: SectionName | null }): SceneId => section ?? 'roda';
export const sectionOf = (scene: SceneId): SectionName | null => (scene === 'roda' ? null : scene);

export const lookOf = (scene: SceneId): Look => (scene === 'roda' ? TITLE : SECTIONS[scene]);
export const wordOfScene = (scene: SceneId): string => wordOf(lookOf(scene));
export const placeNameOf = (scene: SceneId): string => (scene === 'roda' ? 'Roda terakhir' : SECTIONS[scene].place);

/** The scene's colours as CSS variables: what is under it, its word, and text on it. */
export function colorsOf(scene: SceneId): Record<'--ground' | '--word' | '--text', string> {
  const { ground, wordColor, textColor } = lookOf(scene);
  return { '--ground': cssColor(ground.color), '--word': cssColor(wordColor), '--text': cssColor(textColor) };
}
