import { useRef, useState } from 'react';
import type { CaptionRequest } from '../../lib/ai/types';
import { api, messageOf } from '../../lib/admin/api';
import { useStore } from './store';
import { useToast } from './ui';

/** Gemini's free tier refuses requests that follow each other too closely. */
const PAUSE = 3000;

/** Asks the AI for a caption. `busy` names the photo it is working on. */
export function useAiCaption() {
  const { ai } = useStore();
  const say = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const free = useRef(0);

  async function write(key: string, request: () => CaptionRequest | Promise<CaptionRequest>): Promise<string | null> {
    if (busy) return null;
    if (ai && !ai.has_api_key) {
      say('AI butuh API key Gemini. Isi dulu di Pengaturan.', { bad: true });
      return null;
    }
    setBusy(key);
    try {
      await new Promise((done) => setTimeout(done, Math.max(0, free.current - Date.now())));
      return (await api.caption(await request())).caption;
    } catch (err) {
      say(`AI gagal: ${messageOf(err)}`, { bad: true });
      return null;
    } finally {
      free.current = Date.now() + PAUSE;
      setBusy(null);
    }
  }
  return { busy, write };
}
