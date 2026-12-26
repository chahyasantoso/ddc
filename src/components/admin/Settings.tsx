import { useEffect, useState, type FormEvent } from 'react';
import type { CaptionTone } from '../../lib/ai/types';
import { api, messageOf } from '../../lib/admin/api';
import { useStore } from './store';
import { Confirm, Spinner, useToast } from './ui';

const TONES: { value: CaptionTone; label: string; hint: string }[] = [
  { value: 'descriptive', label: 'Deskriptif', hint: 'Faktual dan jelas' },
  { value: 'casual', label: 'Santai', hint: 'Seperti cerita ke teman' },
  { value: 'storytelling', label: 'Bercerita', hint: 'Orang pertama, gaya jurnal' },
  { value: 'poetic', label: 'Puitis', hint: 'Banyak gambaran dan suasana' },
  { value: 'minimal', label: 'Singkat', hint: 'Paling banyak 10 kata' },
];

export function Settings({ onLogout }: { onLogout: () => Promise<void> }) {
  const { ai, loadAi } = useStore();
  const say = useToast();
  const [key, setKey] = useState('');
  const [context, setContext] = useState('');
  const [tone, setTone] = useState<CaptionTone>('descriptive');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!ai) return;
    setContext(ai.global_context ?? '');
    setTone(ai.caption_tone ?? 'descriptive');
  }, [ai]);

  const change = {
    ...(key.trim() && { gemini_api_key: key.trim() }),
    ...(ai && context !== (ai.global_context ?? '') && { global_context: context }),
    ...(ai && tone !== ai.caption_tone && { caption_tone: tone }),
  };
  const changed = Object.keys(change).length > 0;

  async function store(what: typeof change, done: string) {
    setBusy(true);
    try {
      await api.saveAiSettings(what);
      setKey('');
      await loadAi();
      say(done);
    } catch (err) {
      say(messageOf(err), { bad: true });
    }
    setBusy(false);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (changed) void store(change, 'Pengaturan disimpan');
  }

  return (
    <div className="settings">
      <header className="top">
        <h1>Pengaturan</h1>
      </header>
      <form onSubmit={submit}>
        <h2>Bantuan caption dari AI</h2>
        <p>Gemini melihat fotonya, lalu menulis caption yang bisa kamu ubah sebelum disimpan.</p>

        <div className="field">
          <label htmlFor="ai-key">API key Gemini</label>
          {ai?.has_api_key && (
            <p className="key">
              <code>{ai.gemini_api_key}</code>
              <button type="button" className="btn text danger" onClick={() => setRemoving(true)}>
                Hapus
              </button>
            </p>
          )}
          <input
            id="ai-key"
            type="password"
            autoComplete="off"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={ai?.has_api_key ? 'Tempel key baru untuk mengganti' : 'Tempel key di sini'}
          />
          <small>
            Buat key gratis di{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">
              Google AI Studio
            </a>
            .
          </small>
        </div>

        <fieldset className="field">
          <legend>Gaya caption</legend>
          <div className="tones">
            {TONES.map((t) => (
              <label key={t.value}>
                <input type="radio" name="tone" value={t.value} checked={tone === t.value} onChange={() => setTone(t.value)} />
                <span>
                  {t.label}
                  <small>{t.hint}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>Yang perlu AI tahu tentang perjalanan ini</span>
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            rows={4}
            placeholder="Naik motor Vario dari Surabaya ke Bandung untuk ikut DDC."
          />
        </label>

        <button className="btn main" disabled={!changed || busy || !ai}>
          {busy && <Spinner />}
          Simpan
        </button>
      </form>

      <section className="leave">
        <a className="btn quiet" href="/" target="_blank" rel="noopener">
          Lihat situs
        </a>
        <button type="button" className="btn quiet" onClick={() => void onLogout().catch((err) => say(messageOf(err), { bad: true }))}>
          Keluar
        </button>
      </section>

      {removing && (
        <Confirm
          title="Hapus API key?"
          text="Tombol AI berhenti bekerja sampai ada key baru."
          action="Hapus"
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            await store({ gemini_api_key: '' }, 'API key dihapus');
            setRemoving(false);
          }}
        />
      )}
    </div>
  );
}
