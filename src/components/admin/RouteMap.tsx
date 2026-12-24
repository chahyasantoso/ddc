import { useMemo } from 'react';
import { buildRoute, type LatLng } from '../../ride/geo';
import { JAVA } from './java';

/** World units (see geo.ts) to the units of the outline in java.ts. */
const X = (x: number) => (x / 11.04 + 5) * 100;
const Y = (z: number) => (z / 11.06 + 1.6) * 100;
const place = (p: LatLng) => ({ x: (p.lng - 105) * 100, y: (-5.7 - p.lat) * 100 });

interface RouteMapProps {
  stops: readonly (LatLng & { id: number; location_name: string })[];
  /** A place that is being chosen. */
  pick?: LatLng | null;
  onOpen?: (id: number) => void;
}

export function RouteMap({ stops, pick, onOpen }: RouteMapProps) {
  const line = useMemo(() => {
    if (stops.length < 2) return '';
    const { points, count } = buildRoute(stops);
    let d = '';
    for (let i = 0; i < count; i += 4) d += `${d ? 'L' : 'M'}${X(points[i * 2]!).toFixed(1)} ${Y(points[i * 2 + 1]!).toFixed(1)}`;
    const end = place(stops.at(-1)!);
    return `${d}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }, [stops]);

  // Stops that share a spot share a label, and a label that would cover another goes below its dot.
  const marks: { x: number; y: number; id: number; name: string; below: boolean; half: number }[] = [];
  for (const s of stops) {
    const at = place(s);
    if (marks.some((m) => Math.hypot(m.x - at.x, m.y - at.y) < 22)) continue;
    const half = s.location_name.length * 6.5;
    const level = (y: number, below: boolean) => y + (below ? 34 : -20);
    const clear = (below: boolean) =>
      marks.every((m) => Math.abs(m.x - at.x) > m.half + half + 6 || Math.abs(level(m.y, m.below) - level(at.y, below)) > 26);
    marks.push({ ...at, id: s.id, name: s.location_name, half, below: !clear(false) && clear(true) });
  }
  const chosen = pick && place(pick);

  return (
    <svg className="map" viewBox="205 60 645 270" role="img" aria-label="Peta rute di Pulau Jawa">
      <path className="map-land" d={JAVA} />
      {line && <path className="map-road" d={line} pathLength={1} />}
      {marks.map((m, i) => (
        <g
          key={m.id}
          className="map-stop"
          style={{ '--i': i } as React.CSSProperties}
          transform={`translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})`}
          onClick={onOpen && (() => onOpen(m.id))}
        >
          <circle r="34" fill="transparent" />
          <circle className="map-dot" r="8" />
          <text y={m.below ? 34 : -20}>{m.name}</text>
        </g>
      ))}
      {chosen && (
        <g transform={`translate(${chosen.x.toFixed(1)} ${chosen.y.toFixed(1)})`}>
          <circle className="map-ping" r="12" />
          <circle className="map-pick" r="12" />
        </g>
      )}
    </svg>
  );
}
