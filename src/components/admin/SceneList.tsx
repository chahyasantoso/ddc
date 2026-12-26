import { howFull } from '../../lib/admin/places';
import { placeNameOf, sceneOf, SCENES } from '../../lib/admin/scenes';
import type { Photo } from '../../lib/db';
import { SceneWord, sceneStyle } from './SceneWord';
import { Strip } from './Strip';
import { bare } from './store';

/** The scenes in the order of the ride, each in its own colours. */
export function SceneList({ photos }: { photos: Photo[] }) {
  return (
    <ol className="scenes">
      {SCENES.map((scene, i) => {
        const own = photos.filter((p) => sceneOf(p) === scene);
        const missing = own.filter(bare).length;
        return (
          <li key={scene} style={{ '--i': i } as React.CSSProperties}>
            <a className="scene" href={`#/scene/${scene}`} style={sceneStyle(scene)}>
              <h2>
                <SceneWord scene={scene} />
              </h2>
              <p>
                <b>{placeNameOf(scene)}</b>
                <span>{howFull(photos, scene)}</span>
                {missing > 0 && <mark>{missing} tanpa caption</mark>}
              </p>
              {own.length > 0 && <Strip photos={own} />}
            </a>
          </li>
        );
      })}
    </ol>
  );
}
