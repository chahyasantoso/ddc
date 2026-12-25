import { useEffect, useRef, useState } from 'react';
import type { Photo } from '../../lib/db';
import { draftFor } from './drafts';
import { useStore } from './store';
import { useToast } from './ui';

interface Typed {
  photo: Photo;
  caption: string;
}

/** The caption being typed. It is saved on `save`, and also when the editor goes away without one, as by Back. */
export function useCaptionDraft() {
  const { editPhoto } = useStore();
  const say = useToast();
  const [typed, setTyped] = useState<Typed | null>(null);
  /** The same, readable at once and while the editor is closing. */
  const unsaved = useRef<Typed | null>(null);

  function keep(next: Typed | null) {
    unsaved.current = next;
    setTyped(next);
  }

  function save() {
    const last = unsaved.current;
    keep(null);
    if (!last) return;
    const { photo } = last;
    const before = photo.caption ?? '';
    const caption = last.caption.trim();
    if (caption === before.trim()) return;
    const undo = () => void editPhoto(photo.id, { caption: before });
    void editPhoto(photo.id, { caption }).then((ok) => ok && say('Caption disimpan', { action: { label: 'Urungkan', run: undo } }));
  }

  const atTheEnd = useRef(save);
  atTheEnd.current = save;
  useEffect(() => () => atTheEnd.current(), []);

  return {
    save,
    drop: () => keep(null),
    type: (photo: Photo, caption: string) => keep({ photo, caption }),
    /** What to show for a photo. `offer` is an approved caption that waits for a yes. */
    of(photo: Photo) {
      const offer = typed ? undefined : draftFor(photo);
      const text = typed?.caption ?? offer ?? photo.caption ?? '';
      return { text, offer, changed: text.trim() !== (photo.caption ?? '').trim() };
    },
  };
}
