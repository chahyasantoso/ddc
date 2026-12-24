import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Photo } from '../../lib/db';
import { plateAt } from '../../ride/geo';
import { PhotoEditor } from './PhotoEditor';
import { PhotoTile } from './PhotoTile';
import { StopForm } from './StopForm';
import { Uploader } from './Uploader';
import { bare, useStore, type Stop } from './store';
import { Confirm, Icon, Plate, morph, useToast } from './ui';

export function StopPage({ stop }: { stop: Stop }) {
  const { removeStop, reorder } = useStore();
  const say = useToast();
  const [sheet, setSheet] = useState<'edit' | 'delete' | 'upload' | null>(null);
  const [dropped, setDropped] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  /** The order being made, while sorting. */
  const [order, setOrder] = useState<number[] | null>(null);
  const missing = stop.photos.filter(bare).length;

  async function finishSorting() {
    const ids = order!;
    const changed = ids.some((id, i) => stop.photos[i]?.id !== id);
    const saved = changed && reorder(stop.id, ids);
    setOrder(null);
    if (await saved) say('Urutan disimpan');
  }

  function add(files: File[]) {
    setDropped(files.filter((f) => f.type.startsWith('image/')));
    setSheet('upload');
  }

  return (
    <div
      className="stop"
      data-over={over || undefined}
      onDragOver={(e) => {
        if (order || !e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e) => {
        if (order) return;
        e.preventDefault();
        setOver(false);
        add([...e.dataTransfer.files]);
      }}
    >
      <header className="top">
        <a className="round" href="#/" aria-label="Kembali ke Perjalanan">
          <Icon name="back" />
        </a>
        <div className="top-title">
          <h1>{stop.location_name}</h1>
          <Plate>{plateAt(stop)}</Plate>
        </div>
        <button type="button" className="round" onClick={() => setSheet('edit')} aria-label="Ubah perhentian">
          <Icon name="edit" />
        </button>
        {stop.description && <p>{stop.description}</p>}
      </header>

      {stop.photos.length === 0 ? (
        <div className="empty">
          <h2>Belum ada foto di sini</h2>
          <p>Perhentian tampil di situs dengan foto-fotonya. Pilih beberapa sekaligus kalau mau.</p>
        </div>
      ) : (
        <>
          <div className="bar">
            <p>
              {order ? 'Geser foto ke tempatnya' : `${stop.photos.length} foto`}
              {!order && missing > 0 && <mark>{missing} tanpa caption</mark>}
            </p>
            {order ? (
              <button type="button" className="btn main small" onClick={() => void finishSorting()}>
                <Icon name="check" size={18} /> Selesai
              </button>
            ) : (
              stop.photos.length > 1 && (
                <button type="button" className="btn quiet small" onClick={() => setOrder(stop.photos.map((p) => p.id))}>
                  <Icon name="sort" size={18} /> Urutkan
                </button>
              )
            )}
          </div>
          {order ? (
            <SortGrid photos={stop.photos} order={order} onOrder={setOrder} />
          ) : (
            <ul className="grid">
              {stop.photos.map((p, i) => (
                <li key={p.id}>
                  <PhotoTile photo={p} label={`Foto ${i + 1}`} onOpen={() => setViewing(p.id)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {!order && (
        <button type="button" className="btn main float" onClick={() => add([])}>
          <Icon name="plus" /> Tambah foto
        </button>
      )}

      {viewing !== null && <PhotoEditor ids={stop.photos.map((p) => p.id)} start={viewing} onClose={() => setViewing(null)} />}
      {sheet === 'upload' && <Uploader stop={stop} files={dropped} onClose={() => setSheet(null)} />}
      {sheet === 'edit' && <StopForm stop={stop} onClose={() => setSheet(null)} onDelete={() => setSheet('delete')} />}
      {sheet === 'delete' && (
        <Confirm
          title={`Hapus ${stop.location_name}?`}
          text={
            stop.photos.length
              ? `${stop.photos.length} foto di dalamnya ikut hilang dari situs. Ini tidak bisa dibatalkan.`
              : 'Perhentian ini hilang dari situs. Ini tidak bisa dibatalkan.'
          }
          action="Hapus"
          onClose={() => setSheet(null)}
          onConfirm={async () => {
            if (!(await removeStop(stop.id))) return;
            say(`${stop.location_name} dihapus`);
            location.hash = '/';
          }}
        />
      )}
    </div>
  );
}

/**
 * Photos to drag into order with a finger or a mouse, or with the arrow keys.
 * The elements stay where they are and CSS `order` moves them: moving a held element in the page would drop it.
 */
function SortGrid({ photos, order, onOrder }: { photos: Photo[]; order: number[]; onOrder: (ids: number[]) => void }) {
  const grid = useRef<HTMLUListElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const grab = useRef({ x: 0, y: 0 });
  const settling = useRef(false);

  function move(id: number, to: number) {
    const next = order.filter((o) => o !== id);
    next.splice(to, 0, id);
    if (next.every((o, i) => o === order[i])) return;
    settling.current = true;
    void morph(() => onOrder(next)).then(() => (settling.current = false));
  }

  function drag(e: PointerEvent, id: number) {
    if (held !== id) return;
    setAt({ x: e.clientX, y: e.clientY });
    // Near the top or bottom edge, bring the rest of the grid into reach.
    const edge = 90;
    if (e.clientY < edge) scrollBy(0, -12);
    if (e.clientY > innerHeight - edge) scrollBy(0, 12);
    if (settling.current) return;
    const under = [...grid.current!.children].findIndex((c) => {
      const r = c.getBoundingClientRect();
      return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    });
    const other = photos[under]?.id;
    if (other !== undefined && other !== id) move(id, order.indexOf(other));
  }

  function key(e: KeyboardEvent, id: number) {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = order.indexOf(id) + step;
    if (to >= 0 && to < order.length) move(id, to);
  }

  const lifted = held !== null && photos.find((p) => p.id === held);
  return (
    <>
      <ul className="grid sorting" ref={grid}>
        {photos.map((photo) => {
          const { id } = photo;
          const i = order.indexOf(id);
          return (
            <li
              key={id}
              tabIndex={0}
              aria-label={`Foto ${i + 1} dari ${order.length}. Pakai tombol panah untuk memindahkan.`}
              data-held={held === id || undefined}
              style={{ order: i, viewTransitionName: `photo-${id}` }}
              onKeyDown={(e) => key(e, id)}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const r = e.currentTarget.getBoundingClientRect();
                grab.current = { x: e.clientX - r.left, y: e.clientY - r.top };
                e.currentTarget.setPointerCapture(e.pointerId);
                setAt({ x: e.clientX, y: e.clientY });
                setHeld(id);
              }}
              onPointerMove={(e) => drag(e, id)}
              onPointerUp={() => setHeld(null)}
              onPointerCancel={() => setHeld(null)}
            >
              <PhotoTile photo={photo} label="" />
              <b>{i + 1}</b>
            </li>
          );
        })}
      </ul>
      {lifted && (
        <div
          className="lifted"
          style={{
            width: grid.current?.firstElementChild?.clientWidth,
            translate: `${at.x - grab.current.x}px ${at.y - grab.current.y}px`,
          }}
        >
          <PhotoTile photo={lifted} label="" />
        </div>
      )}
    </>
  );
}
