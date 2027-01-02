import { useCallback, useEffect, useRef, useState } from 'react';
import { WAKE } from './story';

/** Where the scene is in the story, and the stop whose words belong with it. */
export type Follow = (place: number, stop: number) => void;

const smooth = (from: number, to: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How far the words ride with the scroll as they come and go, in pixels. */
const DRIFT = 28;
/** Words stay down while the chapters fly past faster than this many a second, and are back up below the first. */
const RUSH: [number, number] = [2.2, 3.4];

/**
 * How much of a panel's words show, and how far off their spot they are. They come
 * in from below as their sculpture comes together, and leave upward as it comes apart.
 */
const pose = (index: number, last: number, place: number) => {
  const past = place - index;
  const arrived = index === 0 ? 1 : smooth(-0.48, -0.32, past);
  const left = index === last ? 0 : index === 0 ? smooth(WAKE, WAKE + 0.08, past) : smooth(0.24, 0.42, past);
  return { shown: arrived * (1 - left), drift: (1 - arrived - left) * DRIFT };
};

/**
 * Turns ordinary scrolling into a place in the story. Nothing here moves the
 * page or listens to the wheel: it only reads how far the section has gone by.
 * `position` is 0 on the landing, 1 on the first chapter, and so on, and the
 * scene heads for it whenever it draws. The scene then reports where it has got
 * to through `follow`, and the copy, the years and the bar all go by that, so
 * the words on screen are always the ones for the sculpture beside them. Until
 * there is a scene, they go by the page.
 */
export const useStory = (flat: boolean) => {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const position = useRef(0);
  /** The stop a clicked link leads to. The scene may rebuild straight into it. */
  const leap = useRef<number | null>(null);
  const stops = useRef(0);
  const staged = useRef(false);
  const still = useRef(false);
  const [active, setActive] = useState(0);

  const panels = useRef<HTMLElement[]>([]);
  const pace = useRef({ place: 0, time: 0, speed: 0 });

  /* The words go by the same number as the sculptures, so the two move as one. */
  const turnWords = useCallback((place: number) => {
    const now = performance.now();
    const was = pace.current;
    const speed = Math.abs(place - was.place) / Math.max(0.004, (now - was.time) / 1000);
    const eased = speed < 0.05 ? 0 : was.speed + (speed - was.speed) * 0.3;
    pace.current = { place, time: now, speed: eased };
    const calm = 1 - smooth(...RUSH, eased);
    panels.current.forEach((panel, index) => {
      const { shown, drift } = pose(index, panels.current.length - 1, place);
      const opacity = (shown * calm).toFixed(3);
      const transform = `translate3d(0, ${drift.toFixed(1)}px, 0)`;
      if (panel.style.opacity !== String(Number(opacity))) panel.style.opacity = opacity;
      if (panel.style.transform !== transform) panel.style.transform = transform;
    });
  }, []);

  const turnTo = useCallback<Follow>(
    (place, stop) => {
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.max(0, (place - 1) / Math.max(1, stops.current - 1))})`;
      }
      turnWords(still.current ? stop : place);
      setActive(stop);
    },
    [turnWords],
  );
  const follow = useCallback<Follow>(
    (place, stop) => {
      staged.current = true;
      turnTo(place, stop);
    },
    [turnTo],
  );

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || flat) return;
    let start = 0;
    let quiet = 0;
    /** How far down the section each stop is, starting with the landing. */
    let tops = [0, 1];

    /** The place in the story for a distance down the section. */
    const locate = (scrolled: number) => {
      if (scrolled <= 0) return 0;
      const next = tops.findIndex(top => top > scrolled);
      return next < 0 ? stops.current : next - 1 + (scrolled - tops[next - 1]) / (tops[next] - tops[next - 1]);
    };
    /* The scene draws later in the same frame as the scroll it hears about, so this can't wait for the next. */
    const measure = () => {
      position.current = locate(window.scrollY - start);
      if (!staged.current) turnTo(position.current, Math.round(position.current));
    };
    /* A page that has come to rest anywhere but where the link pointed is not going there. */
    const settle = () => {
      if (leap.current !== null && Math.abs(position.current - leap.current) > 0.05) leap.current = null;
      measure();
    };
    const scroll = () => {
      measure();
      window.clearTimeout(quiet);
      if (leap.current !== null) quiet = window.setTimeout(settle, 300);
    };
    /* Layout is read here and never while scrolling. */
    const survey = () => {
      const anchors = section.querySelectorAll<HTMLElement>('[data-stop]');
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      stops.current = anchors.length;
      tops = [0, ...Array.from(anchors, anchor => anchor.offsetTop)];
      start = section.getBoundingClientRect().top + window.scrollY - header;
      measure();
    };
    const click = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
      const target = link && link.pathname === window.location.pathname && document.getElementById(link.hash.slice(1));
      if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const top = target.getBoundingClientRect().top + window.scrollY;
      const landing = section.getBoundingClientRect().top + window.scrollY;
      leap.current = Math.round(locate(top - landing));
      window.clearTimeout(quiet);
      quiet = window.setTimeout(settle, 300);
    };
    /* The visitor took over, so the scene goes back to following the scroll. */
    const release = () => {
      leap.current = null;
    };
    const takeovers = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

    still.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const words = Array.from(section.querySelectorAll<HTMLElement>('[data-panel]'));
    panels.current = words;
    survey();
    const sizeObserver = new ResizeObserver(survey);
    sizeObserver.observe(section);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', survey);
    document.addEventListener('click', click);
    takeovers.forEach(type => window.addEventListener(type, release, { passive: true }));
    return () => {
      window.clearTimeout(quiet);
      panels.current = [];
      words.forEach(panel => panel.removeAttribute('style'));
      sizeObserver.disconnect();
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', survey);
      document.removeEventListener('click', click);
      takeovers.forEach(type => window.removeEventListener(type, release));
    };
  }, [flat, turnTo]);

  return { sectionRef, progressRef, position, leap, follow, active };
};
