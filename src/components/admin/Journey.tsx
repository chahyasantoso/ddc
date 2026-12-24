import { useState } from 'react';
import { plateAt } from '../../ride/geo';
import { sized } from '../../ride/text';
import { RouteMap } from './RouteMap';
import { StopForm } from './StopForm';
import { bare, type Stop } from './store';
import { Icon, Plate } from './ui';

const SHOWN = 4;

export function Journey({ stops }: { stops: Stop[] }) {
  const [adding, setAdding] = useState(false);
  const photos = stops.flatMap((s) => s.photos);
  const todo = photos.filter(bare).length;
  const open = (id: number) => (location.hash = `/henti/${id}`);

  return (
    <div className="journey">
      <header className="top">
        <h1>Perjalanan</h1>
        <p>
          {stops.length} perhentian, {photos.length} foto
        </p>
      </header>

      <div className="journey-map">
        <RouteMap stops={stops} onOpen={open} />
        {todo > 0 && (
          <a className="todo" href="#/foto">
            <strong>{todo}</strong>
            <span>foto belum punya caption</span>
            <Icon name="next" />
          </a>
        )}
      </div>

      <ol className="stops">
        {stops.map((stop, i) => {
          const missing = stop.photos.filter(bare).length;
          return (
            <li key={stop.id} style={{ '--i': i } as React.CSSProperties}>
              <Plate>{plateAt(stop)}</Plate>
              <a href={`#/henti/${stop.id}`}>
                <h2>{stop.location_name}</h2>
                <p>
                  {stop.photos.length ? `${stop.photos.length} foto` : 'Belum ada foto'}
                  {missing > 0 && <mark>{missing} tanpa caption</mark>}
                </p>
                {stop.photos.length > 0 && (
                  <span className="strip">
                    {stop.photos.slice(0, SHOWN).map((p, k) => (
                      <span key={p.id}>
                        <img src={sized(p.photo_url, 240)} alt="" loading="lazy" />
                        {k === SHOWN - 1 && stop.photos.length > SHOWN && <b>+{stop.photos.length - SHOWN + 1}</b>}
                      </span>
                    ))}
                  </span>
                )}
              </a>
            </li>
          );
        })}
        <li className="stops-add">
          <span className="plate" aria-hidden="true">
            <Icon name="plus" size={18} />
          </span>
          <button type="button" onClick={() => setAdding(true)}>
            Tambah perhentian
          </button>
        </li>
      </ol>
      {adding && <StopForm onClose={() => setAdding(false)} onSaved={(stop) => open(stop.id)} />}
    </div>
  );
}
