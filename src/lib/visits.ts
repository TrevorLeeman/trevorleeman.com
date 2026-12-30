import { useEffect } from 'react';

type VisitEvent = { name: string; data: Record<string, string> };

/**
 * Counts a visit, or something done during one, in my own Umami, through my own server (`/api` in the Caddyfile).
 * No cookies and nothing stored. Skipped in development and for anyone whose browser asks not to be
 * tracked. To leave your own visits out: localStorage['umami.disabled'] = 1.
 */
const count = (event?: VisitEvent) => {
  try {
    if (localStorage.getItem('umami.disabled')) return;
  } catch {
    // No storage: count as usual.
  }
  const { globalPrivacyControl } = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (process.env.NODE_ENV !== 'production' || globalPrivacyControl || navigator.doNotTrack === '1') return;
  const visit = {
    url: window.location.pathname + window.location.search,
    referrer: document.referrer,
    title: document.title,
    language: navigator.language,
    screen: `${window.screen.width}x${window.screen.height}`,
    ...event,
  };
  navigator.sendBeacon('/api/visit', JSON.stringify(visit));
};

/** One count for the page, and one for each click that leaves for another site. */
export const useVisitCounts = () => {
  useEffect(() => {
    count();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="http"]');
      if (link && link.host !== window.location.host) count({ name: 'left-for', data: { site: link.host } });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
};
