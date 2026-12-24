import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/overpass';
import '../../styles/admin.css';
import { useCallback, useEffect, useState } from 'react';
import { SIGNED_OUT, token } from '../../lib/admin/api';
import { Journey } from './Journey';
import { Library } from './Library';
import { Login } from './Login';
import { Settings } from './Settings';
import { StopPage } from './StopPage';
import { StoreProvider, bare, useStore } from './store';
import { Icon, ToastProvider, morph, type IconName } from './ui';

/** Pages live in the address, after the #, so that Back works: `#/`, `#/henti/5`, `#/foto`, `#/atur`. */
function usePage(): string {
  const read = () => location.hash.replace(/^#/, '') || '/';
  const [page, setPage] = useState(read);
  useEffect(() => {
    const turn = () =>
      void morph(() => {
        setPage(read());
        scrollTo(0, 0);
      });
    addEventListener('hashchange', turn);
    return () => removeEventListener('hashchange', turn);
  }, []);
  return page;
}

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Perjalanan', icon: 'route' },
  { href: '/foto', label: 'Foto', icon: 'photos' },
  { href: '/atur', label: 'Pengaturan', icon: 'settings' },
];

function Panel({ onLogout }: { onLogout: () => void }) {
  const page = usePage();
  const { stops, error, load, loadAi } = useStore();
  useEffect(() => {
    void load();
    void loadAi();
  }, [load, loadAi]);

  const stopId = Number(/^\/henti\/(\d+)$/.exec(page)?.[1]);
  const stop = stops?.find((s) => s.id === stopId);
  const tab = stopId ? '/' : page;
  const todo = stops?.flatMap((s) => s.photos).filter(bare).length ?? 0;

  return (
    <div className="panel">
      <nav className="tabs" aria-label="Utama">
        <a className="brand" href="#/">
          DDC <b>Admin</b>
        </a>
        {TABS.map((t) => (
          <a key={t.href} href={`#${t.href}`} aria-current={tab === t.href ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
            {t.href === '/foto' && todo > 0 && <i aria-label={`${todo} tanpa caption`}>{todo}</i>}
          </a>
        ))}
        <a className="visit" href="/" target="_blank" rel="noopener">
          <Icon name="open" />
          <span>Lihat situs</span>
        </a>
      </nav>
      <main className="page">
        {page === '/atur' ? (
          <Settings onLogout={onLogout} />
        ) : error && !stops ? (
          <div className="empty" role="alert">
            <h1>Data belum bisa dibuka</h1>
            <p>{error}</p>
            <button type="button" className="btn main" onClick={() => void load()}>
              <Icon name="retry" /> Coba lagi
            </button>
          </div>
        ) : !stops ? (
          <div className="loading" aria-label="Memuat">
            <span />
            <span />
            <span />
          </div>
        ) : page === '/foto' ? (
          <Library stops={stops} />
        ) : stop ? (
          <StopPage key={stop.id} stop={stop} />
        ) : (
          <Journey stops={stops} />
        )}
      </main>
    </div>
  );
}

export function AdminApp() {
  // The server can't know about the token, so nothing is drawn until the browser has looked.
  const [state, setState] = useState<'unknown' | 'out' | 'expired' | 'in'>('unknown');
  useEffect(() => {
    setState(token.get() ? 'in' : 'out');
    const expire = () => {
      token.clear();
      setState('expired');
    };
    addEventListener(SIGNED_OUT, expire);
    return () => removeEventListener(SIGNED_OUT, expire);
  }, []);

  const logout = useCallback(() => {
    token.clear();
    location.hash = '';
    setState('out');
  }, []);

  if (state === 'unknown') return null;
  if (state !== 'in')
    return (
      <Login
        key={state}
        expired={state === 'expired'}
        onLogin={(value) => {
          token.set(value);
          void morph(() => setState('in'));
        }}
      />
    );
  return (
    <ToastProvider>
      <StoreProvider>
        <Panel onLogout={logout} />
      </StoreProvider>
    </ToastProvider>
  );
}
