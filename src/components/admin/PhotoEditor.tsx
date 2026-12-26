import { useEffect, useRef, useState } from 'react';
import { explain, placeOf } from '../../lib/admin/places';
import { sized } from '../../ride/text';
import { Picture, SHARP } from './Picture';
import { SectionChoice } from './SectionChoice';
import { bare, useStore } from './store';
import { Confirm, Icon, Modal, Spinner, Switch, useToast } from './ui';
import { useAiCaption } from './useAiCaption';
import { useCaptionDraft } from './useCaptionDraft';

interface PhotoEditorProps {
  /** The photos to step through, in order. */
  ids: number[];
  start: number;
  onClose: () => void;
}

/** One photo with its caption and settings. Leaving a photo saves its caption, so nothing typed is lost. */
export function PhotoEditor({ ids: given, start, onClose }: PhotoEditorProps) {
  const { stops, editPhoto, removePhoto } = useStore();
  const say = useToast();
  const { busy, write } = useAiCaption();
  const caption = useCaptionDraft();
  // Kept as it was on opening: a photo stays in the round after it gets its caption.
  const [ids, setIds] = useState(given);
  const [id, setId] = useState(start);
  const [deleting, setDeleting] = useState(false);
  const current = useRef(id);
  current.current = id;

  const all = stops.flatMap((s) => s.photos.map((photo) => ({ photo, stop: s.location_name })));
  const found = all.find((p) => p.photo.id === id);
  const at = ids.indexOf(id);
  const next = all.find((p) => p.photo.id === ids[at + 1])?.photo;

  const ahead = next && sized(next.photo_url, SHARP);
  useEffect(() => {
    if (ahead) new Image().src = ahead;
  }, [ahead]);

  // A deleted photo leaves the list a moment before the next one is chosen.
  const shown = useRef(found);
  if (found) shown.current = found;
  if (!shown.current) return null;
  const { photo, stop } = shown.current;
  const { text, offer, changed } = caption.of(photo);

  function go(to: number | undefined) {
    caption.save();
    if (to === undefined) onClose();
    else setId(to);
  }

  function confirm() {
    if (offer) caption.type(photo, offer);
    go(ids[at + 1]);
  }

  async function askAi() {
    const written = await write(String(id), () => ({ photoUrl: photo.photo_url, existingCaption: text, locationName: stop }));
    if (written !== null && current.current === id) caption.type(photo, written);
  }

  return (
    <Modal
      className="editor"
      label={`Foto ${at + 1} dari ${ids.length}, ${stop}`}
      onClose={() => go(undefined)}
      onKeyDown={(e) => {
        if (deleting || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
        if (e.key === 'ArrowRight' && at < ids.length - 1) go(ids[at + 1]);
        if (e.key === 'ArrowLeft' && at > 0) go(ids[at - 1]);
      }}
    >
      <header>
        <button type="button" className="round" onClick={() => go(undefined)} aria-label="Tutup">
          <Icon name="close" />
        </button>
        <p>
          {stop}
          <small>
            {at + 1} / {ids.length}
          </small>
        </p>
        <button type="button" className="round" onClick={() => go(ids[at - 1])} disabled={at === 0} aria-label="Foto sebelumnya">
          <Icon name="prev" />
        </button>
        <button type="button" className="round" onClick={() => go(ids[at + 1])} disabled={at === ids.length - 1} aria-label="Foto berikutnya">
          <Icon name="next" />
        </button>
      </header>

      <Picture key={photo.id} photo={photo} />

      <div className="editor-side">
        <label className="field">
          <span>Caption</span>
          <textarea
            value={text}
            onChange={(e) => caption.type(photo, e.target.value)}
            placeholder="Apa ceritanya?"
            rows={4}
            disabled={busy !== null}
          />
        </label>
        {offer && (
          <p className="editor-draft">
            <mark>Draf</mark> Belum tersimpan. {photo.caption ? 'Menggantikan caption yang sekarang.' : 'Ubah kalau perlu.'}
          </p>
        )}
        <div className="editor-tools">
          <button type="button" className="btn quiet small" onClick={() => void askAi()} disabled={busy !== null}>
            {busy ? <Spinner /> : <Icon name="spark" size={18} />}
            {busy ? 'Menulis' : bare(photo) && !text.trim() ? 'Tulis dengan AI' : 'Rapikan dengan AI'}
          </button>
          <small>*kata* jadi miring</small>
        </div>
        <div className="editor-more">
          <SectionChoice
            value={photo.section}
            hint={explain(
              placeOf(
                all.map((p) => p.photo),
                photo,
              ),
            )}
            onChange={(section) => void editPhoto(photo.id, { section })}
          />
          <Switch
            label="Latar perhentian"
            hint="Hanya dipakai di versi pertama situs"
            on={photo.is_backdrop === 1}
            onChange={(on) => void editPhoto(photo.id, { is_backdrop: on ? 1 : 0 })}
          />
          <button type="button" className="btn text danger" onClick={() => setDeleting(true)}>
            <Icon name="trash" size={18} /> Hapus foto
          </button>
        </div>
        <button type="button" className="btn main" onClick={confirm} disabled={busy !== null}>
          {next ? (changed ? 'Simpan dan lanjut' : 'Lanjut') : changed ? 'Simpan' : 'Selesai'}
        </button>
      </div>

      {deleting && (
        <Confirm
          title="Hapus foto ini?"
          text="Foto dan captionnya hilang dari situs dan dari penyimpanan. Ini tidak bisa dibatalkan."
          action="Hapus"
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            const beside = ids[at + 1] ?? ids[at - 1];
            if (!(await removePhoto(photo))) return;
            caption.drop();
            say('Foto dihapus');
            setDeleting(false);
            setIds(ids.filter((i) => i !== id));
            if (beside === undefined) onClose();
            else setId(beside);
          }}
        />
      )}
    </Modal>
  );
}
