import { assertNever } from '../../lib/assertNever';
import { GroupChoice } from './GroupChoice';
import { SceneList } from './SceneList';
import { StopList } from './StopList';
import { bare, type Stop } from './store';
import { Icon } from './ui';
import type { Grouping } from './usePage';

/** The whole ride, by scene or by stop. */
export function Journey({ stops, by }: { stops: Stop[]; by: Grouping }) {
  const photos = stops.flatMap((s) => s.photos);
  const todo = photos.filter(bare).length;
  return (
    <div className="journey">
      <header className="top">
        <h1>Perjalanan</h1>
        <GroupChoice by={by} hrefs={{ scene: '#/', stop: '#/henti' }} />
      </header>
      {todo > 0 && (
        <a className="todo" href="#/foto">
          <strong>{todo}</strong>
          <span>foto belum punya caption</span>
          <Icon name="next" />
        </a>
      )}
      <Groups stops={stops} by={by} />
    </div>
  );
}

function Groups({ stops, by }: { stops: Stop[]; by: Grouping }) {
  switch (by) {
    case 'scene':
      return <SceneList photos={stops.flatMap((s) => s.photos)} />;
    case 'stop':
      return <StopList stops={stops} />;
    default:
      return assertNever(by);
  }
}
