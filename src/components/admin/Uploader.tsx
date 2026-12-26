import { useEffect, useRef, useState } from 'react';
import { roomIn } from '../../lib/admin/places';
import { optimizeForAi } from '../../lib/image-service';
import type { SectionName } from '../../roda/sections';
import { PendingPhoto } from './PendingPhoto';
import { SectionChoice } from './SectionChoice';
import { StopChoice } from './StopChoice';
import { useStore } from './store';
import { Icon, Sheet, Spinner } from './ui';
import { useAiCaption } from './useAiCaption';
import { preparedOf, useUploads, type Item } from './useUploads';

/** Where photos go: the stop where they were taken, and the section that shows them. */
export interface Target {
  stopId: number;
  section: SectionName | null;
}

/** Pick photos, write captions if wanted, send. What fails stays in the list to be sent again. */
export function Uploader({ target: likely, files, onClose }: { target: Target; files: File[]; onClose: () => void }) {
  const { busy, write } = useAiCaption();
  const { items, progress, add, change, remove, send } = useUploads();
  const { stops } = useStore();
  const [{ stopId, section }, setTarget] = useState(likely);
  const stop = stops.find((s) => s.id === stopId)!;
  const input = useRef<HTMLInputElement>(null);
  const begun = useRef(false);

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    if (files.length) void add(files);
    else input.current?.click();
  }, []);

  async function askAi(item: Item, file: File) {
    const caption = await write(item.key, async () => {
      const { base64, mimeType } = await optimizeForAi(file);
      return { photoBase64: base64, photoMimeType: mimeType, existingCaption: item.caption, locationName: stop.location_name };
    });
    if (caption !== null) change(item.key, { caption });
  }

  const ready = items.filter((i) => preparedOf(i.upload)).length;
  const preparing = items.some((i) => i.upload.state === 'preparing');
  const sending = progress !== null;

  return (
    <Sheet
      title="Tambah foto"
      className="uploader"
      onClose={onClose}
      closable={!sending}
      footer={
        items.length > 0 && (
          <>
            <button type="button" className="btn quiet" onClick={() => input.current?.click()} disabled={sending}>
              Pilih lagi
            </button>
            <button
              type="button"
              className="btn main"
              onClick={() => void send(stop, section).then((done) => done && onClose())}
              disabled={!ready || preparing || sending || busy !== null}
            >
              {(sending || preparing) && <Spinner />}
              {sending ? `Mengunggah ${progress.done + 1} dari ${progress.of}` : preparing ? 'Menyiapkan foto' : `Unggah ${ready} foto`}
            </button>
          </>
        )
      }
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void add([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {items.length === 0 ? (
        <button type="button" className="drop" onClick={() => input.current?.click()}>
          <Icon name="photos" size={36} />
          <strong>Pilih foto</strong>
          <span>Bisa beberapa sekaligus. Ukurannya dikecilkan otomatis.</span>
        </button>
      ) : (
        <>
          <div className="targets">
            <SectionChoice
              value={section}
              hint={roomIn(
                stops.flatMap((s) => s.photos),
                section,
              )}
              disabled={sending}
              onChange={(to) => setTarget({ stopId, section: to })}
            />
            <StopChoice value={stopId} stops={stops} disabled={sending} onChange={(to) => setTarget({ stopId: to, section })} />
          </div>
          <ul className="pending">
            {items.map((item) => (
              <PendingPhoto
                key={item.key}
                item={item}
                sending={sending}
                writing={busy}
                onChange={(part) => change(item.key, part)}
                onRemove={() => remove(item.key)}
                onAskAi={(file) => void askAi(item, file)}
              />
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
