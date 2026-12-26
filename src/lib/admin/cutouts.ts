/** Which pictures of RODA are cut out of a photo, in words for the admin panel. */
import { CUTS, type Dish, RIDER } from '../../roda/cuts.ts';

const NAMES: Record<Dish, string> = {
  nasgor: 'nasi goreng',
  soto: 'soto',
  baso: 'mie baso',
  tomat: 'tomat',
  cabai: 'cabai',
  rawit: 'rawit',
  kol: 'kol',
};
const list = new Intl.ListFormat('id');

/** Says so for a photo that something is cut out of. */
export function cutFrom(photo: number): string | undefined {
  const names = (Object.keys(CUTS) as Dish[]).filter((dish) => CUTS[dish].photo === photo).map((dish) => NAMES[dish]);
  if (photo === RIDER.photo) names.unshift('kamu di atas Vario');
  return names.length ? `Gambar ${list.format(names)} di RODA dipotong dari foto ini, jadi foto ini tidak bisa dihapus.` : undefined;
}
