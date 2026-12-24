import { useState, type FormEvent } from 'react';
import type { Checkpoint } from '../../lib/db';
import { api, messageOf } from '../../lib/admin/api';
import { onMap, readCoords, showCoords } from '../../lib/admin/coords';
import { RouteMap } from './RouteMap';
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
  const [where, setWhere] = useState(stop ? showCoords(stop) : '');
  const [note, setNote] = useState(stop?.description ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [finding, setFinding] = useState(false);
  const place = readCoords(where);

  function findMe() {
    if (!navigator.geolocation) return setError('Browser ini tidak bisa membaca lokasi.');
    setFinding(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setWhere(`${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`);
        setFinding(false);
      },
      () => {
        setError('Lokasi tidak terbaca. Pastikan izin lokasi menyala, atau tempel koordinat dari Google Maps.');
        setFinding(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!place) return setError('Koordinat belum terbaca. Contoh yang benar: -7.2586, 112.8099');
    setBusy(true);
    setError('');
    const input = { location_name: name.trim(), ...place, description: note.trim() || null };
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
        <button type="submit" form="stop-form" className="btn main" disabled={busy || !name.trim() || !where.trim()}>
          {busy && <Spinner />}
          {stop ? 'Simpan' : 'Tambah'}
        </button>
      }
    >
      <form id="stop-form" onSubmit={submit}>
        <label className="field">
          <span>Nama tempat</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Wonosobo" autoFocus={!stop} />
        </label>
        <div className="field">
          <label htmlFor="stop-where">Koordinat</label>
          <input
            id="stop-where"
            value={where}
            onChange={(e) => setWhere(e.target.value)}
            placeholder="-7.3632, 109.9001"
            aria-describedby="stop-where-hint"
          />
          <small id="stop-where-hint">
            {place && !onMap(place)
              ? 'Titik ini di luar Pulau Jawa, jadi tidak masuk peta di situs. Cek lagi angkanya.'
              : 'Di Google Maps, tekan lama titiknya, salin angkanya, lalu tempel di sini.'}
          </small>
          <button type="button" className="btn quiet small" onClick={findMe} disabled={finding}>
            {finding ? <Spinner /> : <Icon name="pin" size={18} />}
            Pakai lokasi saya
          </button>
        </div>
        {place && onMap(place) && (
          <div className="map-frame">
            <RouteMap stops={[]} pick={place} />
          </div>
        )}
        <label className="field">
          <span>Catatan (boleh kosong)</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {onDelete && (
          <button type="button" className="btn text danger" onClick={onDelete}>
            <Icon name="trash" size={18} />
            Hapus perhentian ini
          </button>
        )}
      </form>
    </Sheet>
  );
}
