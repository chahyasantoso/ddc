import { useState } from 'react';
import { SCENES, sceneOf } from '../../lib/admin/scenes';
import { SceneTag } from './SceneWord';
import { StopForm } from './StopForm';
import { Strip } from './Strip';
import { bare, type Stop } from './store';
import { Icon } from './ui';

/** The stops in the order of the ride, each with the scenes that its photos are in. */
export function StopList({ stops }: { stops: Stop[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <ol className="stops">
        {stops.map((stop, i) => {
          const missing = stop.photos.filter(bare).length;
          return (
            <li key={stop.id} style={{ '--i': i } as React.CSSProperties}>
              <a className="card" href={`#/henti/${stop.id}`}>
                <h2>{stop.location_name}</h2>
                <p>
                  {stop.photos.length ? `${stop.photos.length} foto` : 'Belum ada foto'}
                  {SCENES.filter((scene) => stop.photos.some((p) => sceneOf(p) === scene)).map((scene) => (
                    <SceneTag key={scene} scene={scene} />
                  ))}
                  {missing > 0 && <mark>{missing} tanpa caption</mark>}
                </p>
                {stop.photos.length > 0 && <Strip photos={stop.photos} />}
              </a>
            </li>
          );
        })}
        <li className="stops-add">
          <button type="button" onClick={() => setAdding(true)}>
            <Icon name="plus" size={20} /> Tambah perhentian
          </button>
        </li>
      </ol>
      {adding && <StopForm onClose={() => setAdding(false)} onSaved={(stop) => (location.hash = `/henti/${stop.id}`)} />}
    </>
  );
}
