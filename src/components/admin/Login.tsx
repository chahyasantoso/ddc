import { useState, type FormEvent } from 'react';
import { api, messageOf } from '../../lib/admin/api';
import { Icon, Spinner } from './ui';
import { JAVA } from './java';

export function Login({ expired, onLogin }: { expired: boolean; onLogin: (token: string) => void }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState(expired ? 'Sesi berakhir. Masuk lagi untuk melanjutkan.' : '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin((await api.login(password)).token);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <svg className="login-map" viewBox="20 40 950 290" aria-hidden="true">
        <path d={JAVA} />
      </svg>
      <form onSubmit={submit}>
        <h1>
          DDC <b>Admin</b>
        </h1>
        <p>Tempat mengatur cerita, foto, dan perhentian di situs DDC.</p>
        <label className="field">
          <span>Password</span>
          <span className="with-button">
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              aria-invalid={!!error}
              required
              autoFocus
            />
            <button type="button" className="round" aria-label="Tampilkan password" aria-pressed={show} onClick={() => setShow(!show)}>
              <Icon name="eye" />
            </button>
          </span>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn main" disabled={busy || !password}>
          {busy && <Spinner />}
          Masuk
        </button>
      </form>
    </main>
  );
}
