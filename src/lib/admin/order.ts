/** Sorting photos that need not come from one stop. The database keeps an order inside each stop only, and the stops follow the ride. */

interface Sorted {
  readonly id: number;
  readonly photos: readonly { readonly id: number }[];
}

/** The same photos, with those of an earlier stop first. Inside a stop they stay as given. */
export function inRideOrder(stops: readonly Sorted[], ids: readonly number[]): number[] {
  return stops.flatMap(({ photos }) => ids.filter((id) => photos.some((p) => p.id === id)));
}

/** What to save once `ids` are sorted: the whole order of every stop that changes. Photos that weren't sorted keep their seats. */
export function ordersAfter(stops: readonly Sorted[], ids: readonly number[]): { stopId: number; ids: number[] }[] {
  return stops.flatMap(({ id: stopId, photos }) => {
    const before = photos.map((p) => p.id);
    const queue = ids.filter((id) => before.includes(id));
    const seats = new Set(queue);
    const after = before.map((id) => (seats.has(id) ? queue.shift()! : id));
    return after.some((id, i) => id !== before[i]) ? [{ stopId, ids: after }] : [];
  });
}
