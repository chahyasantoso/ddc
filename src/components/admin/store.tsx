/** The stops and photos on screen, and every change to them. A change shows at once and is taken back if the server refuses it. */
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { approvedCaption } from '../../lib/approvedCaptions';
import type { PhotoChange } from '../../lib/changes';
import type { Checkpoint, CheckpointWithPhotos, Photo } from '../../lib/db';
import { api, messageOf, type AiSettings } from '../../lib/admin/api';
import { useToast } from './ui';

export type Stop = CheckpointWithPhotos;

export const bare = (p: Photo): boolean => !p.caption?.trim();
/** A caption that chahya approved and that still has to be saved here. */
export const draftFor = (p: Photo): string | undefined => approvedCaption(p.id, p.caption);

/** The ride as far as it has been read. */
export type Ride = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; stops: Stop[] };

interface Store {
  ride: Ride;
  /** Empty until the ride is ready. */
  stops: Stop[];
  ai: AiSettings | null;
  load: () => Promise<void>;
  loadAi: () => Promise<void>;
  putStop: (stop: Checkpoint) => void;
  removeStop: (id: number) => Promise<boolean>;
  putPhoto: (photo: Photo) => void;
  editPhoto: (id: number, change: Omit<PhotoChange, 'order'>) => Promise<boolean>;
  removePhoto: (photo: Photo) => Promise<boolean>;
  reorder: (stopId: number, ids: number[]) => Promise<boolean>;
}

const StoreContext = createContext<Store | null>(null);
export const useStore = (): Store => useContext(StoreContext)!;

const NONE: Stop[] = [];

export function StoreProvider({ children }: { children: ReactNode }) {
  const say = useToast();
  const [ride, setRide] = useState<Ride>({ status: 'loading' });
  const [ai, setAi] = useState<AiSettings | null>(null);
  const stops = ride.status === 'ready' ? ride.stops : NONE;
  const now = useRef(stops);
  now.current = stops;

  const actions = useMemo(() => {
    const setStops = (change: (stops: Stop[]) => Stop[]) =>
      setRide((was) => (was.status === 'ready' ? { ...was, stops: change(was.stops) } : was));
    const photosOf = (stopId: number, change: (photos: Photo[]) => Photo[]) =>
      setStops((all) => all.map((s) => (s.id === stopId ? { ...s, photos: change(s.photos) } : s)));
    const patch = (id: number, change: Partial<Photo>) =>
      setStops((all) => all.map((s) => ({ ...s, photos: s.photos.map((p) => (p.id === id ? { ...p, ...change } : p)) })));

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
        setRide({ status: 'loading' });
        try {
          setRide({ status: 'ready', stops: await api.stops() });
        } catch (err) {
          setRide({ status: 'failed', message: messageOf(err) });
        }
      },
      async loadAi() {
        await attempt(async () => setAi(await api.aiSettings()));
      },
      putStop: (stop: Checkpoint) =>
        setStops((all) =>
          all.some((s) => s.id === stop.id)
            ? all.map((s) => (s.id === stop.id ? { ...s, ...stop } : s))
            : [...all, { ...stop, photos: [] }],
        ),
      removeStop: (id: number) =>
        attempt(async () => {
          await api.deleteStop(id);
          setStops((all) => all.filter((s) => s.id !== id));
        }),
      putPhoto: (photo: Photo) => photosOf(photo.checkpoint_id, (list) => [...list, photo]),
      editPhoto(id: number, change: Omit<PhotoChange, 'order'>) {
        const before = now.current.flatMap((s) => s.photos).find((p) => p.id === id);
        patch(id, change);
        return attempt(
          () => api.editPhoto(id, change),
          () => {
            if (!before) return;
            const { caption, is_backdrop, section } = before;
            const old = { caption, is_backdrop, section };
            patch(id, Object.fromEntries(Object.entries(old).filter(([field]) => field in change)));
          },
        );
      },
      removePhoto: (photo: Photo) =>
        attempt(async () => {
          await api.deletePhoto(photo.id);
          photosOf(photo.checkpoint_id, (list) => list.filter((p) => p.id !== photo.id));
        }),
      async reorder(stopId: number, ids: number[]) {
        const before = now.current.find((s) => s.id === stopId)?.photos ?? [];
        const after = ids.flatMap((id, order) => before.filter((p) => p.id === id).map((p) => ({ ...p, order })));
        photosOf(stopId, () => after);
        const moved = after.filter((p) => before.find((b) => b.id === p.id)!.order !== p.order);
        return attempt(
          () => Promise.all(moved.map((p) => api.editPhoto(p.id, { order: p.order }))),
          // Some may have been saved, so ask the server how things stand.
          () => void api.stops().then(
              (stops) => setRide({ status: 'ready', stops }),
              () => photosOf(stopId, () => before),
            ),
        );
      },
    };
  }, [say]);

  const value = useMemo(() => ({ ride, stops, ai, ...actions }), [ride, stops, ai, actions]);
  return <StoreContext value={value}>{children}</StoreContext>;
}
