import { useState, type FormEvent } from 'react';
import type { Checkpoint } from '../../lib/db';
import { api, messageOf } from '../../lib/admin/api';
import { CUT_PHOTOS } from '../../roda/cuts';
import { useStore, type Stop } from './store';
import { Icon, Sheet, Spinner, useToast } from './ui';

interface StopFormProps {
  /** Left out for a new stop. */
  stop?: Stop;
  onClose: () => void;
  onSaved?: (stop: Checkpoint) => void;
  onDelete?: () => void;
}

export function StopForm({ stop, onClose, onSaved, onDelete }: StopFormProps) {
  const { putStop } = useStore();
  const say = useToast();
  const [name, setName] = useState(stop?.location_name ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const needed = stop?.photos.some((p) => CUT_PHOTOS.has(p.id));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const input = { location_name: name.trim() };
    try {
      const saved = stop ? await api.editStop(stop.id, input) : await api.addStop(input);
      putStop(saved);
      say(stop ? 'Perhentian disimpan' : `${saved.location_name} ditambahkan`);
      onClose();
      onSaved?.(saved);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={stop ? 'Ubah perhentian' : 'Tambah perhentian'}
      onClose={onClose}
      closable={!busy}
      footer={
        <button type="submit" form="stop-form" className="btn main" disabled={busy || !name.trim()}>
          {busy && <Spinner />}
          {stop ? 'Simpan' : 'Tambah'}
        </button>
      }
    >
      <form id="stop-form" onSubmit={submit}>
        <label className="field">
          <span>Nama tempat</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Wonosobo" maxLength={120} autoFocus={!stop} />
          <small>{stop ? 'Nama ini tampil di samping fotonya.' : 'Masuk di akhir perjalanan. Nama ini tampil di samping fotonya.'}</small>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {onDelete &&
          (needed ? (
            <p className="kept">
              <Icon name="cut" size={18} /> Perhentian ini tidak bisa dihapus, karena ada gambar di RODA yang dipotong dari fotonya.
            </p>
          ) : (
            <button type="button" className="btn text danger" onClick={onDelete}>
              <Icon name="trash" size={18} />
              Hapus perhentian ini
            </button>
          ))}
      </form>
    </Sheet>
  );
}
