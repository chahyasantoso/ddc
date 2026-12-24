import { useEffect, useRef, useState } from 'react';
import { api, messageOf } from '../../lib/admin/api';
import { optimizeForAi, optimizeImage } from '../../lib/image-service';
import { useStore, type Stop } from './store';
import { Icon, Sheet, Spinner, useToast } from './ui';
import { useCaption } from './useCaption';

interface Item {
  key: string;
  name: string;
  /** Null while it is being made smaller. */
  file: File | null;
  preview: string;
  caption: string;
  backdrop: boolean;
  state: 'preparing' | 'ready' | 'sending' | 'failed' | 'unreadable';
  error?: string;
}

let made = 0;

/** Pick photos, write captions if wanted, send. What fails stays in the list to be sent again. */
export function Uploader({ stop, files, onClose }: { stop: Stop; files: File[]; onClose: () => void }) {
  const { putPhoto } = useStore();
  const say = useToast();
  const { busy, write } = useCaption();
  const [items, setItems] = useState<Item[]>([]);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const begun = useRef(false);

  const change = (key: string, part: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...part } : i)));

  async function add(picked: File[]) {
    const fresh = picked.map((file) => ({ key: `new-${++made}`, file }));
    setItems((list) => [
      ...list,
      ...fresh.map(({ key, file }): Item => ({ key, name: file.name, file: null, preview: '', caption: '', backdrop: false, state: 'preparing' })),
    ]);
    // One at a time: a dozen phone photos opened at once can run a phone out of memory.
    for (const { key, file } of fresh) {
      try {
        const small = await optimizeImage(file, 'upload');
        const preview = URL.createObjectURL(small);
        urls.current.push(preview);
        change(key, { file: small, preview, state: 'ready' });
      } catch {
        change(key, { state: 'unreadable', error: 'Format ini tidak bisa dibuka di browser. Coba JPG atau PNG.' });
      }
    }
  }

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    if (files.length) void add(files);
    else input.current?.click();
  }, []);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function send() {
    const batch = items.filter((i) => i.file && i.state !== 'unreadable');
    let order = Math.max(-1, ...stop.photos.map((p) => p.order)) + 1;
    let failed = 0;
    for (const [n, item] of batch.entries()) {
      setProgress({ done: n, of: batch.length });
      change(item.key, { state: 'sending', error: undefined });
      try {
        putPhoto(await api.addPhoto(stop.id, item.file!, item.caption.trim(), order, item.backdrop));
        order++;
        setItems((list) => list.filter((i) => i.key !== item.key));
      } catch (err) {
        failed++;
        change(item.key, { state: 'failed', error: messageOf(err) });
      }
    }
    setProgress(null);
    const sent = batch.length - failed;
    if (sent) say(`${sent} foto ditambahkan`);
    if (!failed && items.every((i) => i.state !== 'unreadable')) onClose();
  }

  async function askAi(item: Item) {
    const caption = await write(item.key, async () => {
      const { base64, mimeType } = await optimizeForAi(item.file!);
      return { photoBase64: base64, photoMimeType: mimeType, existingCaption: item.caption, locationName: stop.location_name };
    });
    if (caption !== null) change(item.key, { caption });
  }

  const ready = items.filter((i) => i.file).length;
  const preparing = items.some((i) => i.state === 'preparing');
  const sending = progress !== null;

  return (
    <Sheet
      title={`Tambah foto ke ${stop.location_name}`}
      className="uploader"
      onClose={onClose}
      closable={!sending}
      footer={
        items.length > 0 && (
          <>
            <button type="button" className="btn quiet" onClick={() => input.current?.click()} disabled={sending}>
              Pilih lagi
            </button>
            <button type="button" className="btn main" onClick={() => void send()} disabled={!ready || preparing || sending || busy !== null}>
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
        <ul className="pending">
          {items.map((item) => (
            <li key={item.key} data-state={item.state}>
              <span className="pending-photo">
                {item.preview ? <img src={item.preview} alt="" /> : item.state === 'preparing' && <Spinner />}
                {item.state === 'sending' && <Spinner />}
              </span>
              <div>
                {item.state === 'unreadable' ? (
                  <p>{item.name}</p>
                ) : (
                  <textarea
                    value={item.caption}
                    onChange={(e) => change(item.key, { caption: e.target.value })}
                    placeholder="Caption (bisa diisi nanti)"
                    aria-label={`Caption untuk ${item.name}`}
                    rows={2}
                    disabled={sending || busy === item.key}
                  />
                )}
                {item.error && <p className="error">{item.error}</p>}
                <div className="pending-tools">
                  {item.state !== 'unreadable' && (
                    <>
                      <button
                        type="button"
                        className="btn quiet small"
                        onClick={() => void askAi(item)}
                        disabled={!item.file || sending || busy !== null}
                      >
                        {busy === item.key ? <Spinner /> : <Icon name="spark" size={18} />} AI
                      </button>
                      <button
                        type="button"
                        className="btn quiet small"
                        aria-pressed={item.backdrop}
                        onClick={() => change(item.key, { backdrop: !item.backdrop })}
                        disabled={sending}
                      >
                        <Icon name="wide" size={18} /> Latar
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="round"
                    aria-label={`Keluarkan ${item.name}`}
                    onClick={() => setItems((list) => list.filter((i) => i.key !== item.key))}
                    disabled={sending || busy === item.key}
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
