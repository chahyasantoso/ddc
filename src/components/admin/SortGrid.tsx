import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Photo } from '../../lib/db';
import { PhotoTile } from './PhotoTile';
import { morph } from './ui';

/**
 * Photos to drag into order with a finger or a mouse, or with the arrow keys.
 * The elements stay where they are and CSS `order` moves them: moving a held element in the page would drop it.
 */
export function SortGrid({ photos, order, onOrder }: { photos: Photo[]; order: number[]; onOrder: (ids: number[]) => void }) {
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
