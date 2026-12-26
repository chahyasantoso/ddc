import { useEffect, useState } from 'react';
import type { Photo } from '../../lib/db';
import { sized } from '../../ride/text';
import { THUMB } from './PhotoTile';

export const SHARP = 1600;

/** The small copy, already on screen in the grid, until the sharp one is ready to paint. */
export function Picture({ photo }: { photo: Photo }) {
  const [src, setSrc] = useState(sized(photo.photo_url, THUMB));
  useEffect(() => {
    const sharp = new Image();
    sharp.src = sized(photo.photo_url, SHARP);
    let on = true;
    sharp.decode().then(
      () => on && setSrc(sharp.src),
      () => undefined,
    );
    return () => void (on = false);
  }, [photo.photo_url]);
  return (
    <div className="editor-photo">
      <img src={src} alt="" />
    </div>
  );
}
