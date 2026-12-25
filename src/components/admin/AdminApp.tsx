import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/overpass';
import '../../styles/admin/index.css';
import { useCallback, useEffect, useState } from 'react';
import { SIGNED_OUT, api } from '../../lib/admin/api';
import { assertNever } from '../../lib/assertNever';
import { Login } from './Login';
import { Panel } from './Panel';
import { StoreProvider } from './store';
import { ToastProvider, morph } from './ui';

/** Where the panel used to keep its session. What is left there on a device is no longer of use to anyone but a thief. */
const OLD_TOKEN = 'ddc-admin-token';

type Session = 'in' | 'out' | 'expired';

export function AdminApp({ signedIn }: { signedIn: boolean }) {
  const [session, setSession] = useState<Session>(signedIn ? 'in' : 'out');
  useEffect(() => {
    localStorage.removeItem(OLD_TOKEN);
    const expire = () => setSession('expired');
    addEventListener(SIGNED_OUT, expire);
    return () => removeEventListener(SIGNED_OUT, expire);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    location.hash = '';
    setSession('out');
  }, []);

  switch (session) {
    case 'out':
    case 'expired':
      return <Login key={session} expired={session === 'expired'} onLogin={() => void morph(() => setSession('in'))} />;
    case 'in':
      return (
        <ToastProvider>
          <StoreProvider>
            <Panel onLogout={logout} />
          </StoreProvider>
        </ToastProvider>
      );
    default:
      return assertNever(session);
  }
}
