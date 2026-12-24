import { useEffect, useRef, useState } from 'react';
import type { Photo } from '../../lib/db';
import { sized } from '../../ride/text';
import { draftFor } from './drafts';
import { THUMB } from './PhotoTile';
import { bare, useStore } from './store';
import { Confirm, Icon, Spinner, Switch, useToast } from './ui';
import { useCaption } from './useCaption';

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
  const { busy, write } = useCaption();
  // Kept as it was on opening: a photo stays in the round after it gets its caption.
  const [ids, setIds] = useState(given);
  const [id, setId] = useState(start);
  const [draft, setDraft] = useState<string | null>(null);
  /** What still has to be sent to the server, for the moment the editor goes away. */
  const unsaved = useRef<{ photo: Photo; caption: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef(id);
  current.current = id;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const save = () => {
    const was = unsaved.current;
    unsaved.current = null;
    if (!was || was.caption === (was.photo.caption ?? '').trim()) return;
    void editPhoto(was.photo, { caption: was.caption }).then((ok) => {
      const undo = () => void editPhoto({ ...was.photo, caption: was.caption }, { caption: was.photo.caption ?? '' });
      if (ok) say('Caption disimpan', { action: { label: 'Urungkan', run: undo } });
    });
  };
  // The page can also change under the editor, by Back.
  const leave = useRef(save);
  leave.current = save;
  useEffect(() => () => leave.current(), []);

  const all = stops!.flatMap((s) => s.photos.map((photo) => ({ photo, stop: s.location_name })));
  const found = all.find((p) => p.photo.id === id);
  const at = ids.indexOf(id);
  const next = all.find((p) => p.photo.id === ids[at + 1])?.photo;

  const ahead = next && sized(next.photo_url, 1600);
  useEffect(() => {
    if (ahead) new Image().src = ahead;
  }, [ahead]);

  // A deleted photo leaves the list a moment before the next one is chosen.
  const shown = useRef(found);
  if (found) shown.current = found;
  if (!shown.current) return null;
  const { photo, stop } = shown.current;
  /** An approved caption, shown until something else is typed. Only the main button saves it. */
  const offer = draft === null ? draftFor(photo) : undefined;
  const text = draft ?? offer ?? photo.caption ?? '';
  const changed = text.trim() !== (photo.caption ?? '').trim();

  function go(to: number | undefined) {
    save();
    setDraft(null);
    if (to === undefined) onClose();
    else setId(to);
  }

  function type(caption: string) {
    setDraft(caption);
    unsaved.current = { photo, caption: caption.trim() };
  }

  function confirm() {
    if (offer) unsaved.current = { photo, caption: offer };
    go(ids[at + 1]);
  }

  async function askAi() {
    const caption = await write(String(id), () => ({ photoUrl: photo.photo_url, existingCaption: text, locationName: stop }));
    if (caption !== null && current.current === id) type(caption);
  }

  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-label={`Foto ${at + 1} dari ${ids.length}, ${stop}`}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        go(undefined);
      }}
      onClose={(e) => e.target === e.currentTarget && go(undefined)}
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
            onChange={(e) => type(e.target.value)}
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
          <Switch
            label="Latar perhentian"
            hint="Tampil selebar layar di situs"
            on={photo.is_backdrop === 1}
            onChange={(on) => {
              const is_backdrop = on ? 1 : 0;
              if (unsaved.current) unsaved.current.photo = { ...photo, is_backdrop };
              void editPhoto(photo, { is_backdrop });
            }}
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
            unsaved.current = null;
            say('Foto dihapus');
            setDraft(null);
            setDeleting(false);
            setIds(ids.filter((i) => i !== id));
            if (beside === undefined) onClose();
            else setId(beside);
          }}
        />
      )}
    </dialog>
  );
}

/** The small copy, already on screen in the grid, until the sharp one is ready to paint. */
function Picture({ photo }: { photo: Photo }) {
  const [src, setSrc] = useState(sized(photo.photo_url, THUMB));
  useEffect(() => {
    const sharp = new Image();
    sharp.src = sized(photo.photo_url, 1600);
    let on = true;
    sharp.decode().then(
      () => on && setSrc(sharp.src),
      () => undefined,
    );
    return () => void (on = false);
  }, [photo.photo_url]);
  return (
    <div className="editor-photo">
      <img src={src} alt="" />
    </div>
  );
}
