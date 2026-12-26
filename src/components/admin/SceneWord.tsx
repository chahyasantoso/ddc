import { useMemo } from 'react';
import { colorsOf, lookOf, type SceneId, wordOfScene } from '../../lib/admin/scenes';
import { createCutter } from '../../roda/plain/chapters';
import type { Look } from '../../roda/sections';
import { useStore } from './store';

/** What `style` takes for a scene's colours. */
export const sceneStyle = (scene: SceneId) => colorsOf(scene) as React.CSSProperties;

/** A word in RODA's letters, with a picture of its round thing in each O. */
export function Word({ look, round }: { look: Look; round: (kind: Look['rounds'][number]) => string }) {
  let o = 0;
  return (
    <span className="word" aria-hidden="true">
      {look.rows
        .join('')
        .split(/(O)/)
        .map((text, i) => (text === 'O' ? <img key={i} src={round(look.rounds[o++]!)} alt="" width="96" height="96" /> : text))}
    </span>
  );
}

/** The word of a scene as the site shows it: its dishes come out of the ride's photos. */
export function SceneWord({ scene }: { scene: SceneId }) {
  const { stops } = useStore();
  const cutter = useMemo(() => createCutter(stops.flatMap((s) => s.photos.map((p) => ({ id: p.id, url: p.photo_url })))), [stops]);
  return (
    <>
      <span className="spoken">{wordOfScene(scene)}</span>
      <Word look={lookOf(scene)} round={cutter.round} />
    </>
  );
}

/** The scene's name in small, in its colours. */
export const SceneTag = ({ scene }: { scene: SceneId }) => (
  <span className="tag" style={sceneStyle(scene)}>
    {wordOfScene(scene)}
  </span>
);
