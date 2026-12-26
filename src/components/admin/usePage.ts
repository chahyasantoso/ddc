import { useEffect, useState } from 'react';
import { morph } from './ui';

export type Page = { name: 'journey' } | { name: 'stop'; id: number } | { name: 'library' } | { name: 'settings' };

/** Pages live in the address, after the #, so that Back works: `#/`, `#/henti/5`, `#/foto`, `#/atur`. */
function readPage(): Page {
  const path = location.hash.replace(/^#/, '');
  if (path === '/foto') return { name: 'library' };
  if (path === '/atur') return { name: 'settings' };
  const id = /^\/henti\/(\d+)$/.exec(path)?.[1];
  return id ? { name: 'stop', id: Number(id) } : { name: 'journey' };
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
