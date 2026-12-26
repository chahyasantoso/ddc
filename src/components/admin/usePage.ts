import { useEffect, useState } from 'react';
import { isScene, type SceneId } from '../../lib/admin/scenes';
import { morph } from './ui';

/** What photos are put together by. */
export type Grouping = 'scene' | 'stop';
export type Page =
  | { name: 'journey'; by: Grouping }
  | { name: 'scene'; scene: SceneId }
  | { name: 'stop'; id: number }
  | { name: 'library'; by: Grouping }
  | { name: 'settings' };

/** Pages live in the address, after the #, so that Back works: `#/`, `#/scene/nganjuk`, `#/henti`, `#/henti/5`, `#/foto`, `#/foto/henti`, `#/atur`. */
function readPage(): Page {
  const [name, detail] = location.hash.replace(/^#?\//, '').split('/');
  switch (name) {
    case 'scene':
      return isScene(detail) ? { name: 'scene', scene: detail } : { name: 'journey', by: 'scene' };
    case 'henti':
      return /^\d+$/.test(detail ?? '') ? { name: 'stop', id: Number(detail) } : { name: 'journey', by: 'stop' };
    case 'foto':
      return { name: 'library', by: detail === 'henti' ? 'stop' : 'scene' };
    case 'atur':
      return { name: 'settings' };
    default:
      return { name: 'journey', by: 'scene' };
  }
}

export function usePage(): Page {
  const [page, setPage] = useState(readPage);
  useEffect(() => {
    const turn = () =>
      void morph(() => {
        setPage(readPage());
        scrollTo(0, 0);
      });
    addEventListener('hashchange', turn);
    return () => removeEventListener('hashchange', turn);
  }, []);
  return page;
}
