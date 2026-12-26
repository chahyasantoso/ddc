import { useEffect } from 'react';
import { assertNever } from '../../lib/assertNever';
import { Journey } from './Journey';
import { Library } from './Library';
import { ScenePage } from './ScenePage';
import { Settings } from './Settings';
import { StopPage } from './StopPage';
import { bare, useStore, type Stop } from './store';
import { Icon, type IconName } from './ui';
import { usePage, type Page } from './usePage';

type Tab = 'journey' | 'library' | 'settings';
type RidePageOf = Exclude<Page, { name: 'settings' }>;

const TABS: { name: Tab; href: string; label: string; icon: IconName }[] = [
  { name: 'journey', href: '/', label: 'Perjalanan', icon: 'route' },
  { name: 'library', href: '/foto', label: 'Foto', icon: 'photos' },
  { name: 'settings', href: '/atur', label: 'Pengaturan', icon: 'settings' },
];

/** The tab that a page is under. */
function tabOf(page: Page): Tab {
  switch (page.name) {
    case 'journey':
    case 'scene':
    case 'stop':
      return 'journey';
    case 'library':
    case 'settings':
      return page.name;
    default:
      return assertNever(page);
  }
}

export function Panel({ onLogout }: { onLogout: () => Promise<void> }) {
  const page = usePage();
  const { stops, load, loadAi } = useStore();
  useEffect(() => {
    void load();
    void loadAi();
  }, [load, loadAi]);

  const tab = tabOf(page);
  const todo = stops.flatMap((s) => s.photos).filter(bare).length;

  return (
    <div className="panel">
      <nav className="tabs" aria-label="Utama">
        <a className="brand" href="#/">
          DDC <b>Admin</b>
        </a>
        {TABS.map((t) => (
          <a key={t.href} href={`#${t.href}`} aria-current={tab === t.name ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
            {t.name === 'library' && todo > 0 && <i aria-label={`${todo} tanpa caption`}>{todo}</i>}
          </a>
        ))}
        <a className="visit" href="/" target="_blank" rel="noopener">
          <Icon name="open" />
          <span>Lihat situs</span>
        </a>
      </nav>
      <main className="page">{page.name === 'settings' ? <Settings onLogout={onLogout} /> : <RidePage page={page} />}</main>
    </div>
  );
}

/** A page that shows the ride, or how far reading it has come. */
function RidePage({ page }: { page: RidePageOf }) {
  const { ride, load } = useStore();
  switch (ride.status) {
    case 'loading':
      return (
        <div className="loading" aria-label="Memuat">
          <span />
          <span />
          <span />
        </div>
      );
    case 'failed':
      return (
        <div className="empty" role="alert">
          <h1>Data belum bisa dibuka</h1>
          <p>{ride.message}</p>
          <button type="button" className="btn main" onClick={() => void load()}>
            <Icon name="retry" /> Coba lagi
          </button>
        </div>
      );
    case 'ready':
      return <ReadyPage page={page} stops={ride.stops} />;
    default:
      return assertNever(ride);
  }
}

function ReadyPage({ page, stops }: { page: RidePageOf; stops: Stop[] }) {
  switch (page.name) {
    case 'journey':
      return <Journey stops={stops} by={page.by} />;
    case 'library':
      return <Library stops={stops} by={page.by} />;
    case 'scene':
      return <ScenePage key={page.scene} scene={page.scene} stops={stops} />;
    case 'stop': {
      const stop = stops.find((s) => s.id === page.id);
      return stop ? <StopPage key={stop.id} stop={stop} /> : <Journey stops={stops} by="stop" />;
    }
    default:
      return assertNever(page);
  }
}
