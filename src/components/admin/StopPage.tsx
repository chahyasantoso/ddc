import { useState } from 'react';
import { filling, likelySection, placeOf } from '../../lib/admin/places';
import { assertNever } from '../../lib/assertNever';
import { PhotoBoard } from './PhotoBoard';
import { StopForm } from './StopForm';
import { useStore, type Stop } from './store';
import { Confirm, Icon, useToast } from './ui';

/** What is being done to the stop itself. */
type Doing = 'nothing' | 'edit' | 'delete';

export function StopPage({ stop }: { stop: Stop }) {
  const { stops } = useStore();
  const [doing, setDoing] = useState<Doing>('nothing');
  const all = stops.flatMap((s) => s.photos);
  const places = filling(all, stop);
  return (
    <>
      <PhotoBoard
        photos={stop.photos}
        placeOf={(photo) => placeOf(all, photo)}
        note={places && `Terisi di situs: ${places}`}
        sortNote="Foto paling depan dapat tempat lebih dulu."
        empty="Pilih beberapa sekaligus kalau mau. Kamu bisa tentukan di scene mana fotonya tampil."
        target={{ stopId: stop.id, section: likelySection(stop) }}
      >
        <header className="top">
          <a className="round" href="#/henti" aria-label="Kembali ke Perjalanan">
            <Icon name="back" />
          </a>
          <h1>{stop.location_name}</h1>
          <button type="button" className="round" onClick={() => setDoing('edit')} aria-label="Ubah perhentian">
            <Icon name="edit" />
          </button>
        </header>
      </PhotoBoard>
      <OnTop doing={doing} stop={stop} onDo={setDoing} />
    </>
  );
}

function OnTop({ doing, stop, onDo }: { doing: Doing; stop: Stop; onDo: (doing: Doing) => void }) {
  switch (doing) {
    case 'nothing':
      return null;
    case 'edit':
      return <StopForm stop={stop} onClose={() => onDo('nothing')} onDelete={() => onDo('delete')} />;
    case 'delete':
      return <DeleteStop stop={stop} onClose={() => onDo('nothing')} />;
    default:
      return assertNever(doing);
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
        location.hash = '/henti';
      }}
    />
  );
}
