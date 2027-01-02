import { useCallback, useEffect, useRef, useState } from 'react';

/** Where the scene is in the story, and the stop whose words belong with it. */
export type Follow = (place: number, stop: number) => void;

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
  const [active, setActive] = useState(0);

  const turnTo = useCallback<Follow>((place, stop) => {
    if (progressRef.current) {
      progressRef.current.style.transform = `scaleX(${Math.max(0, (place - 1) / Math.max(1, stops.current - 1))})`;
    }
    setActive(stop);
  }, []);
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
    let frame = 0;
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
    const measure = () => {
      frame = 0;
      position.current = locate(window.scrollY - start);
      if (!staged.current) turnTo(position.current, Math.round(position.current));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    /* A page that has come to rest anywhere but where the link pointed is not going there. */
    const settle = () => {
      if (leap.current !== null && Math.abs(position.current - leap.current) > 0.05) leap.current = null;
      schedule();
    };
    const scroll = () => {
      schedule();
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
      schedule();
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

    survey();
    const sizeObserver = new ResizeObserver(survey);
    sizeObserver.observe(section);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', survey);
    document.addEventListener('click', click);
    takeovers.forEach(type => window.addEventListener(type, release, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(quiet);
      sizeObserver.disconnect();
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', survey);
      document.removeEventListener('click', click);
      takeovers.forEach(type => window.removeEventListener(type, release));
    };
  }, [flat, turnTo]);

  return { sectionRef, progressRef, position, leap, follow, active };
};
