import { useState, type ReactNode } from 'react';
import type { Place } from '../../lib/admin/places';
import { inRideOrder, ordersAfter } from '../../lib/admin/order';
import { assertNever } from '../../lib/assertNever';
import type { Photo } from '../../lib/db';
import { PhotoEditor } from './PhotoEditor';
import { PhotoTile } from './PhotoTile';
import { SortGrid } from './SortGrid';
import { Uploader, type Target } from './Uploader';
import { bare, useStore } from './store';
import { Icon, useToast } from './ui';

type Mode =
  | { kind: 'looking' }
  | { kind: 'editing'; id: number }
  | { kind: 'uploading'; files: File[] }
  | { kind: 'sorting'; order: number[] };
const LOOKING: Mode = { kind: 'looking' };

interface PhotoBoardProps {
  photos: Photo[];
  /** Where a photo shows, for the ones that have to say it. */
  placeOf: (photo: Photo) => Place | undefined;
  /** About these photos together. */
  note?: string;
  /** What the order does. Left out where it does nothing: then there is no sorting. */
  sortNote?: string;
  empty: string;
  /** Where new photos most likely go. Nowhere while the ride has no stops. */
  target?: Target;
  /** The page's head. */
  children: ReactNode;
}

/** Photos that belong together, to open, sort and add to. Files can be dropped anywhere on it. */
export function PhotoBoard({ photos, placeOf, note, sortNote, empty, target, children }: PhotoBoardProps) {
  const { stops, reorder } = useStore();
  const say = useToast();
  const [mode, setMode] = useState<Mode>(LOOKING);
  const [over, setOver] = useState(false);
  const sorting = mode.kind === 'sorting';
  const takesFiles = target !== undefined && !sorting;
  const missing = photos.filter(bare).length;

  async function finishSorting(order: number[]) {
    const saving = ordersAfter(stops, order).map(({ stopId, ids }) => reorder(stopId, ids));
    setMode(LOOKING);
    const saved = await Promise.all(saving);
    if (saved.length && saved.every(Boolean)) say('Urutan disimpan');
  }

  const add = (files: File[]) => setMode({ kind: 'uploading', files: files.filter((f) => f.type.startsWith('image/')) });

  function body(): ReactNode {
    if (!photos.length)
      return (
        <div className="empty">
          <h2>Belum ada foto di sini</h2>
          <p>{empty}</p>
        </div>
      );
    if (mode.kind === 'sorting')
      return (
        <>
          <div className="bar">
            <p>Geser foto ke tempatnya</p>
            <button type="button" className="btn main small" onClick={() => void finishSorting(mode.order)}>
              <Icon name="check" size={18} /> Selesai
            </button>
          </div>
          <p className="places">{sortNote}</p>
          <SortGrid photos={photos} order={mode.order} onOrder={(ids) => setMode({ kind: 'sorting', order: inRideOrder(stops, ids) })} />
        </>
      );
    return (
      <>
        <div className="bar">
          <p>
            {photos.length} foto
            {missing > 0 && <mark>{missing} tanpa caption</mark>}
          </p>
          {sortNote && photos.length > 1 && (
            <button type="button" className="btn quiet small" onClick={() => setMode({ kind: 'sorting', order: photos.map((p) => p.id) })}>
              <Icon name="sort" size={18} /> Urutkan
            </button>
          )}
        </div>
        {note && <p className="places">{note}</p>}
        <ul className="grid">
          {photos.map((p, i) => (
            <li key={p.id}>
              <PhotoTile photo={p} label={`Foto ${i + 1}`} place={placeOf(p)} onOpen={() => setMode({ kind: 'editing', id: p.id })} />
            </li>
          ))}
        </ul>
      </>
    );
  }

  function onTop(): ReactNode {
    switch (mode.kind) {
      case 'looking':
      case 'sorting':
        return null;
      case 'editing':
        return <PhotoEditor ids={photos.map((p) => p.id)} start={mode.id} onClose={() => setMode(LOOKING)} />;
      case 'uploading':
        return target && <Uploader target={target} files={mode.files} onClose={() => setMode(LOOKING)} />;
      default:
        return assertNever(mode);
    }
  }

  return (
    <div
      className="board"
      data-over={over || undefined}
      onDragOver={(e) => {
        if (!takesFiles || !e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e) => {
        if (!takesFiles) return;
        e.preventDefault();
        setOver(false);
        add([...e.dataTransfer.files]);
      }}
    >
      {children}
      {body()}
      {takesFiles && (
        <button type="button" className="btn main float" onClick={() => add([])}>
          <Icon name="plus" /> Tambah foto
        </button>
      )}
      {onTop()}
    </div>
  );
}
