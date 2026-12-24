import { EXTENT, type LatLng } from '../../ride/geo';

const NUMBER = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
/** Tried in order: a place's own pin in a Google Maps address, the centre of its map, then two plain numbers. */
const SHAPES = [`!3d${NUMBER}!4d${NUMBER}`, `@${NUMBER},${NUMBER}`, `${NUMBER}\\s*[,;\\s]\\s*${NUMBER}`].map((s) => new RegExp(s));

/** Reads "-7.2586, 112.8099" or a full Google Maps address. Null when no place on earth is in it. */
export function readCoords(text: string): LatLng | null {
  for (const shape of SHAPES) {
    const found = shape.exec(text);
    if (!found) continue;
    const lat = Number(found[1]);
    const lng = Number(found[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

export const showCoords = ({ lat, lng }: LatLng): string => `${lat}, ${lng}`;

/** Whether the site's 3D map of Java reaches this place. */
export const onMap = ({ lat, lng }: LatLng): boolean =>
  lat > EXTENT.lat0 && lat < EXTENT.lat1 && lng > EXTENT.lon0 && lng < EXTENT.lon1;
