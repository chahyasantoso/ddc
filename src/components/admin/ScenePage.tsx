import { howFull, likelyStop, placeOf } from '../../lib/admin/places';
import { placeNameOf, type SceneId, sceneOf, sectionOf } from '../../lib/admin/scenes';
import { PhotoBoard } from './PhotoBoard';
import { SceneWord, sceneStyle } from './SceneWord';
import type { Stop } from './store';
import { Icon } from './ui';

const ORDER = 'Foto paling depan dapat tempat lebih dulu.';
const MIXED = `${ORDER} Foto dari perhentian yang lebih awal selalu di depan.`;

/** The photos of one scene, in the order that the site shows them. */
export function ScenePage({ scene, stops }: { scene: SceneId; stops: Stop[] }) {
  const all = stops.flatMap((s) => s.photos);
  const photos = all.filter((p) => sceneOf(p) === scene);
  const from = likelyStop(stops, scene);
  const mixed = new Set(photos.map((p) => p.checkpoint_id)).size > 1;
  const waits = (photo: (typeof photos)[number]) => {
    const place = placeOf(all, photo);
    return place.state === 'waiting' ? place : undefined;
  };
  return (
    <PhotoBoard
      photos={photos}
      placeOf={waits}
      note={scene === 'roda' ? 'Roda terakhir memuat semua foto. Yang di sini tidak ikut scene mana pun.' : undefined}
      sortNote={scene === 'roda' ? undefined : mixed ? MIXED : ORDER}
      empty={from ? 'Tambah foto baru, atau buka foto lain dan ubah "Tampil di".' : 'Tambah perhentian dulu, lalu fotonya.'}
      target={from && { stopId: from.id, section: sectionOf(scene) }}
    >
      <header className="scene-head" style={sceneStyle(scene)}>
        <a className="round" href="#/" aria-label="Kembali ke Perjalanan">
          <Icon name="back" />
        </a>
        <h1>
          <SceneWord scene={scene} />
        </h1>
        <p>
          <b>{placeNameOf(scene)}</b> <span>{howFull(all, scene)}</span>
        </p>
        <a className="btn" href={`/#${scene}`} target="_blank" rel="noopener">
          Lihat di RODA <Icon name="open" size={18} />
        </a>
      </header>
    </PhotoBoard>
  );
}
