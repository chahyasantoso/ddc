/** The stops and photos on screen, and every change to them. A change shows at once and is taken back if the server refuses it. */
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Checkpoint, CheckpointWithPhotos, Photo } from '../../lib/db';
import { api, messageOf, type AiSettings } from '../../lib/admin/api';
import { useToast } from './ui';

export type Stop = CheckpointWithPhotos;

export const bare = (p: Photo): boolean => !p.caption?.trim();

interface Store {
  /** Null until they have been read. */
  stops: Stop[] | null;
  ai: AiSettings | null;
  error: string;
  load: () => Promise<void>;
  loadAi: () => Promise<void>;
  putStop: (stop: Checkpoint) => void;
  removeStop: (id: number) => Promise<boolean>;
  putPhoto: (photo: Photo) => void;
  editPhoto: (photo: Photo, change: { caption?: string; is_backdrop?: number }) => Promise<boolean>;
  removePhoto: (photo: Photo) => Promise<boolean>;
  reorder: (stopId: number, ids: number[]) => Promise<boolean>;
}

const StoreContext = createContext<Store | null>(null);
export const useStore = (): Store => useContext(StoreContext)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const say = useToast();
  const [stops, setStops] = useState<Stop[] | null>(null);
  const [ai, setAi] = useState<AiSettings | null>(null);
  const [error, setError] = useState('');
  const now = useRef(stops);
  now.current = stops;

  const actions = useMemo(() => {
    const photosOf = (stopId: number, change: (photos: Photo[]) => Photo[]) =>
      setStops((all) => all && all.map((s) => (s.id === stopId ? { ...s, photos: change(s.photos) } : s)));
    const swap = (photo: Photo) => photosOf(photo.checkpoint_id, (list) => list.map((p) => (p.id === photo.id ? photo : p)));

    /** Runs a request; on failure says why and gives false. */
    async function attempt(work: () => Promise<unknown>, undo?: () => void): Promise<boolean> {
      try {
        await work();
        return true;
      } catch (err) {
        undo?.();
        say(messageOf(err), { bad: true });
        return false;
      }
    }

    return {
      async load() {
        setError('');
        try {
          setStops(await api.stops());
        } catch (err) {
          setError(messageOf(err));
        }
      },
      async loadAi() {
        await attempt(async () => setAi(await api.aiSettings()));
      },
      putStop: (stop: Checkpoint) =>
        setStops((all) => {
          const list = all ?? [];
          return list.some((s) => s.id === stop.id)
            ? list.map((s) => (s.id === stop.id ? { ...s, ...stop } : s))
            : [...list, { ...stop, photos: [] }];
        }),
      removeStop: (id: number) =>
        attempt(async () => {
          await api.deleteStop(id);
          setStops((all) => all && all.filter((s) => s.id !== id));
        }),
      putPhoto: (photo: Photo) => photosOf(photo.checkpoint_id, (list) => [...list, photo]),
      editPhoto(photo: Photo, change: { caption?: string; is_backdrop?: number }) {
        swap({ ...photo, ...change });
        return attempt(
          () => api.editPhoto(photo.id, change),
          () => swap(photo),
        );
      },
      removePhoto: (photo: Photo) =>
        attempt(async () => {
          await api.deletePhoto(photo.id);
          photosOf(photo.checkpoint_id, (list) => list.filter((p) => p.id !== photo.id));
        }),
      async reorder(stopId: number, ids: number[]) {
        const before = now.current?.find((s) => s.id === stopId)?.photos ?? [];
        const after = ids.flatMap((id, order) => before.filter((p) => p.id === id).map((p) => ({ ...p, order })));
        photosOf(stopId, () => after);
        const moved = after.filter((p) => before.find((b) => b.id === p.id)!.order !== p.order);
        return attempt(
          () => Promise.all(moved.map((p) => api.editPhoto(p.id, { order: p.order }))),
          // Some may have been saved, so ask the server how things stand.
          () => void api.stops().then(setStops, () => photosOf(stopId, () => before)),
        );
      },
    };
  }, [say]);

  const value = useMemo(() => ({ stops, ai, error, ...actions }), [stops, ai, error, actions]);
  return <StoreContext value={value}>{children}</StoreContext>;
}
