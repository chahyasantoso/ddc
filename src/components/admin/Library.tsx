import { useState, type ReactNode } from 'react';
import { type Place, placeOf } from '../../lib/admin/places';
import { placeNameOf, SCENES, sceneOf } from '../../lib/admin/scenes';
import { assertNever } from '../../lib/assertNever';
import type { Photo } from '../../lib/db';
import { GroupChoice } from './GroupChoice';
import { PhotoEditor } from './PhotoEditor';
import { PhotoTile } from './PhotoTile';
import { SceneTag } from './SceneWord';
import { bare, type Stop } from './store';
import { morph } from './ui';
import type { Grouping } from './usePage';

interface Group {
  key: string | number;
  name: string;
  title: ReactNode;
  href: string;
  photos: Photo[];
  /** Whether a photo's mark says where it shows. */
  tells: (place: Place) => boolean;
}

function groupsOf(stops: Stop[], by: Grouping): Group[] {
  switch (by) {
    case 'scene': {
      const photos = stops.flatMap((s) => s.photos);
      return SCENES.map((scene) => ({
        key: scene,
        name: placeNameOf(scene),
        title: (
          <>
            <SceneTag scene={scene} /> {placeNameOf(scene)}
          </>
        ),
        href: `#/scene/${scene}`,
        photos: photos.filter((p) => sceneOf(p) === scene),
        tells: (place) => place.state === 'waiting',
      }));
    }
    case 'stop':
      return stops.map((s) => ({
        key: s.id,
        name: s.location_name,
        title: s.location_name,
        href: `#/henti/${s.id}`,
        photos: s.photos,
        tells: () => true,
      }));
    default:
      return assertNever(by);
  }
}

type Filter = 'bare' | 'all';

/** Every photo of the ride in one place, starting with the ones that still need a caption. */
export function Library({ stops, by }: { stops: Stop[]; by: Grouping }) {
  const photos = stops.flatMap((s) => s.photos);
  const todo = photos.filter(bare).map((p) => p.id);
  const [chosen, setFilter] = useState<Filter>('bare');
  const [open, setOpen] = useState<{ ids: number[]; start: number } | null>(null);
  const filter = todo.length ? chosen : 'all';
  const shown = groupsOf(stops, by)
    .map((g) => ({ ...g, photos: filter === 'all' ? g.photos : g.photos.filter(bare) }))
    .filter((g) => g.photos.length);
  const ids = shown.flatMap((g) => g.photos.map((p) => p.id));
  const filters: { key: Filter; label: string; count: number }[] = [
    { key: 'bare', label: 'Tanpa caption', count: todo.length },
    { key: 'all', label: 'Semua', count: photos.length },
  ];

  return (
    <div className="library">
      <header className="top">
        <h1>Foto</h1>
        <GroupChoice by={by} hrefs={{ scene: '#/foto', stop: '#/foto/henti' }} />
      </header>

      {todo.length > 0 && (
        <>
          <section className="progress">
            <p>
              <strong>{photos.length - todo.length}</strong> dari {photos.length} foto sudah punya caption
            </p>
            <meter min={0} max={photos.length} value={photos.length - todo.length} aria-label="Foto yang sudah punya caption" />
            <button type="button" className="btn main" onClick={() => setOpen({ ids: todo, start: todo[0]! })}>
              Tulis satu per satu
            </button>
          </section>
          <div className="chips" role="group" aria-label="Saring foto">
            {filters.map((f) => (
              <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => void morph(() => setFilter(f.key))}>
                {f.label} <span>{f.count}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {shown.map((g) => (
        <section key={g.key}>
          <h2>
            <a href={g.href}>{g.title}</a>
          </h2>
          <ul className="grid">
            {g.photos.map((p, i) => {
              const place = placeOf(photos, p);
              return (
                <li key={p.id}>
                  <PhotoTile
                    photo={p}
                    label={`${g.name}, foto ${i + 1}`}
                    place={g.tells(place) ? place : undefined}
                    onOpen={() => setOpen({ ids, start: p.id })}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {photos.length === 0 && (
        <div className="empty">
          <h2>Belum ada foto</h2>
          <p>Buka sebuah scene untuk menambah foto.</p>
        </div>
      )}
      {open && <PhotoEditor {...open} onClose={() => setOpen(null)} />}
    </div>
  );
}
