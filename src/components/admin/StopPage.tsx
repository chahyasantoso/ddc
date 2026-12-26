import { useState } from 'react';
import { filling, placeOf } from '../../lib/admin/places';
import { assertNever } from '../../lib/assertNever';
import { plateAt } from '../../ride/geo';
import { PhotoEditor } from './PhotoEditor';
import { PhotoTile } from './PhotoTile';
import { SortGrid } from './SortGrid';
import { StopForm } from './StopForm';
import { Uploader } from './Uploader';
import { bare, useStore, type Stop } from './store';
import { Confirm, Icon, Plate, useToast } from './ui';

/** What is open on top of the page. */
type Open = { kind: 'photo'; id: number } | { kind: 'upload'; files: File[] } | { kind: 'edit' } | { kind: 'delete' };

export function StopPage({ stop }: { stop: Stop }) {
  const { stops, reorder } = useStore();
  const say = useToast();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const [over, setOver] = useState(false);
  /** The order being made, while sorting. */
  const [order, setOrder] = useState<number[] | null>(null);
  const all = stops.flatMap((s) => s.photos);
  const places = filling(all, stop);
  const missing = stop.photos.filter(bare).length;

  async function finishSorting() {
    const ids = order!;
    const changed = ids.some((id, i) => stop.photos[i]?.id !== id);
    const saved = changed && reorder(stop.id, ids);
    setOrder(null);
    if (await saved) say('Urutan disimpan');
  }

  const add = (files: File[]) => setOpen({ kind: 'upload', files: files.filter((f) => f.type.startsWith('image/')) });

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
        <button type="button" className="round" onClick={() => setOpen({ kind: 'edit' })} aria-label="Ubah perhentian">
          <Icon name="edit" />
        </button>
        {stop.description && <p>{stop.description}</p>}
      </header>

      {stop.photos.length === 0 ? (
        <div className="empty">
          <h2>Belum ada foto di sini</h2>
          <p>Pilih beberapa sekaligus kalau mau. Kamu bisa tentukan bagian situs tempat fotonya tampil.</p>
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
          <p className="places">{order ? 'Foto paling depan dapat tempat lebih dulu.' : places && `Terisi di situs: ${places}`}</p>
          {order ? (
            <SortGrid photos={stop.photos} order={order} onOrder={setOrder} />
          ) : (
            <ul className="grid">
              {stop.photos.map((p, i) => (
                <li key={p.id}>
                  <PhotoTile photo={p} label={`Foto ${i + 1}`} place={placeOf(all, p)} onOpen={() => setOpen({ kind: 'photo', id: p.id })} />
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

      {open && <OnTop open={open} stop={stop} onClose={close} onDelete={() => setOpen({ kind: 'delete' })} />}
    </div>
  );
}

function OnTop({ open, stop, onClose, onDelete }: { open: Open; stop: Stop; onClose: () => void; onDelete: () => void }) {
  switch (open.kind) {
    case 'photo':
      return <PhotoEditor ids={stop.photos.map((p) => p.id)} start={open.id} onClose={onClose} />;
    case 'upload':
      return <Uploader stop={stop} files={open.files} onClose={onClose} />;
    case 'edit':
      return <StopForm stop={stop} onClose={onClose} onDelete={onDelete} />;
    case 'delete':
      return <DeleteStop stop={stop} onClose={onClose} />;
    default:
      return assertNever(open);
  }
}

function DeleteStop({ stop, onClose }: { stop: Stop; onClose: () => void }) {
  const { removeStop } = useStore();
  const say = useToast();
  const photos = stop.photos.length;
  return (
    <Confirm
      title={`Hapus ${stop.location_name}?`}
      text={`${photos ? `${photos} foto di dalamnya ikut hilang` : 'Perhentian ini hilang'} dari situs. Ini tidak bisa dibatalkan.`}
      action="Hapus"
      onClose={onClose}
      onConfirm={async () => {
        if (!(await removeStop(stop.id))) return;
        say(`${stop.location_name} dihapus`);
        location.hash = '/';
      }}
    />
  );
}
