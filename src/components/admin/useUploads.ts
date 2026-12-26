import { useEffect, useRef, useState } from 'react';
import { api, messageOf } from '../../lib/admin/api';
import { assertNever } from '../../lib/assertNever';
import { optimizeImage } from '../../lib/image-service';
import type { SectionName } from '../../roda/sections';
import { useStore, type Stop } from './store';
import { useToast } from './ui';

interface Prepared {
  file: File;
  /** Address of the made-smaller picture in this browser. */
  preview: string;
}

export type Upload =
  | { state: 'preparing' }
  | { state: 'unreadable'; error: string }
  | ({ state: 'ready' } & Prepared)
  | ({ state: 'sending' } & Prepared)
  | ({ state: 'failed'; error: string } & Prepared);

export interface Item {
  key: string;
  name: string;
  caption: string;
  backdrop: boolean;
  upload: Upload;
}

/** The picture of an upload, once there is one. */
export function preparedOf(upload: Upload): Prepared | null {
  switch (upload.state) {
    case 'preparing':
    case 'unreadable':
      return null;
    case 'ready':
    case 'sending':
    case 'failed':
      return { file: upload.file, preview: upload.preview };
    default:
      return assertNever(upload);
  }
}

let made = 0;
const newItem = (file: File): Item => ({
  key: `new-${++made}`,
  name: file.name,
  caption: '',
  backdrop: false,
  upload: { state: 'preparing' },
});

/** Photos on their way to a stop: made smaller, then sent one by one. What fails stays in the list. */
export function useUploads(stop: Stop) {
  const { putPhoto } = useStore();
  const say = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const change = (key: string, part: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...part } : i)));
  const remove = (key: string) => setItems((list) => list.filter((i) => i.key !== key));

  async function add(files: File[]) {
    const fresh = files.map((file) => ({ file, item: newItem(file) }));
    setItems((list) => [...list, ...fresh.map((f) => f.item)]);
    // One at a time: a dozen phone photos opened at once can run a phone out of memory.
    for (const { file, item } of fresh) {
      try {
        const small = await optimizeImage(file, 'upload');
        const preview = URL.createObjectURL(small);
        previews.current.push(preview);
        change(item.key, { upload: { state: 'ready', file: small, preview } });
      } catch {
        change(item.key, { upload: { state: 'unreadable', error: 'Format ini tidak bisa dibuka di browser. Coba JPG atau PNG.' } });
      }
    }
  }

  /** Sends them all to one section. Gives true when nothing is left in the list. */
  async function send(section: SectionName | null): Promise<boolean> {
    const batch = items.flatMap((item) => {
      const prepared = preparedOf(item.upload);
      return prepared ? [{ item, prepared }] : [];
    });
    let order = Math.max(-1, ...stop.photos.map((p) => p.order)) + 1;
    let sent = 0;
    for (const [n, { item, prepared }] of batch.entries()) {
      setProgress({ done: n, of: batch.length });
      change(item.key, { upload: { state: 'sending', ...prepared } });
      try {
        const about = { caption: item.caption.trim(), order, is_backdrop: item.backdrop ? 1 : 0, section };
        putPhoto(await api.addPhoto(stop.id, prepared.file, about));
        remove(item.key);
        order++;
        sent++;
      } catch (err) {
        change(item.key, { upload: { state: 'failed', error: messageOf(err), ...prepared } });
      }
    }
    setProgress(null);
    if (sent) say(`${sent} foto ditambahkan`);
    return sent === items.length;
  }

  return { items, progress, add, change, remove, send };
}
