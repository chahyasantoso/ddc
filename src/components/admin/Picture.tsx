import { useEffect, useState } from 'react';
import type { Photo } from '../../lib/db';
import { sized } from '../../lib/text';
import { sceneOf } from '../../lib/admin/scenes';
import { THUMB } from './PhotoTile';
import { sceneStyle } from './SceneWord';

export const SHARP = 1600;

/** On the ground of its scene. The small copy, already on screen in the grid, until the sharp one is ready to paint. */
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
    <div className="editor-photo" style={sceneStyle(sceneOf(photo))}>
      <img src={src} alt="" />
    </div>
  );
}
