import { useState } from 'react';
import type { Photo } from '../../lib/db';
import { draftFor } from './drafts';
import { PhotoEditor } from './PhotoEditor';
import { PhotoTile } from './PhotoTile';
import { bare, type Stop } from './store';
import { morph } from './ui';

const FILTERS: { key: string; label: string; keep: (p: Photo) => boolean }[] = [
  { key: 'bare', label: 'Tanpa caption', keep: bare },
  { key: 'all', label: 'Semua', keep: () => true },
  { key: 'wide', label: 'Latar', keep: (p) => p.is_backdrop === 1 },
];

/** Every photo of the ride in one place, starting with the ones that still need a caption. */
export function Library({ stops }: { stops: Stop[] }) {
  const photos = stops.flatMap((s) => s.photos);
  const missing = photos.filter(bare).length;
  const [filter, setFilter] = useState(missing ? 'bare' : 'all');
  const [open, setOpen] = useState<{ ids: number[]; start: number } | null>(null);
  const { keep } = FILTERS.find((f) => f.key === filter)!;
  const shown = stops.map((s) => ({ ...s, photos: s.photos.filter(keep) })).filter((s) => s.photos.length);
  const ids = shown.flatMap((s) => s.photos.map((p) => p.id));
  const done = photos.length - missing;
  const drafts = photos.filter(draftFor).length;
  const todo = photos.filter((p) => bare(p) || draftFor(p)).map((p) => p.id);

  return (
    <div className="library">
      <header className="top">
        <h1>Foto</h1>
      </header>

      {photos.length > 0 && (
        <section className="progress" data-done={!missing || undefined}>
          <p>
            <strong>{done}</strong> dari {photos.length} foto sudah punya caption
          </p>
          <meter min={0} max={photos.length} value={done} aria-label="Foto yang sudah punya caption" />
          {todo.length > 0 && (
            <button
              type="button"
              className="btn main"
              onClick={() => setOpen({ ids: todo, start: todo[0]! })}
            >
              {drafts ? `Periksa ${drafts} draf caption` : 'Tulis satu per satu'}
            </button>
          )}
        </section>
      )}

      <div className="chips" role="group" aria-label="Saring foto">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => void morph(() => setFilter(f.key))}>
            {f.label} <span>{photos.filter(f.keep).length}</span>
          </button>
        ))}
      </div>

      {shown.map((s) => (
        <section key={s.id}>
          <h2>
            <a href={`#/henti/${s.id}`}>{s.location_name}</a>
          </h2>
          <ul className="grid">
            {s.photos.map((p, i) => (
              <li key={p.id}>
                <PhotoTile photo={p} label={`${s.location_name}, foto ${i + 1}`} onOpen={() => setOpen({ ids, start: p.id })} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {ids.length === 0 && (
        <div className="empty">
          <h2>{filter === 'bare' && photos.length ? 'Semua foto sudah punya caption' : 'Belum ada foto'}</h2>
          <p>
            {filter === 'bare' && photos.length
              ? 'Tidak ada yang perlu ditulis lagi.'
              : filter === 'wide'
                ? 'Nyalakan "Latar perhentian" di sebuah foto agar tampil selebar layar.'
                : 'Buka sebuah perhentian untuk menambah foto.'}
          </p>
        </div>
      )}
      {open && <PhotoEditor {...open} onClose={() => setOpen(null)} />}
    </div>
  );
}
