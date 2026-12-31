import { useEffect, useRef, useState } from 'react';

/**
 * Chapters per second. Past `RUSH` the copy would go by too fast to read, so it
 * holds where it is until the scroll has slowed to `SETTLE`.
 */
const RUSH = 6;
const SETTLE = 2.5;

/**
 * Turns ordinary scrolling into a place in the story. Nothing here moves the
 * page or listens to the wheel: it only reads how far the section has gone by.
 * `position` is 0 on the landing, 1 on the first chapter, and so on, and the
 * scene reads it whenever it draws. `active` is the nearest stop. `shown` is the
 * one whose copy is up: the same stop, except during a jump across the story,
 * when it waits for the landing instead of flashing every headline on the way.
 */
export const useStory = (flat: boolean) => {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const position = useRef(0);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || flat) return;
    let frame = 0;
    let start = 0;
    /** How far down the section each stop is, starting with the landing. */
    let tops = [0, 1];
    let stops = 0;
    let before = 0;
    let pace = 0;
    let rushing = false;
    /** The stop a clicked link is on its way to, which may be several chapters off. */
    let bound: number | null = null;

    /** The place in the story for a distance down the section. */
    const locate = (scrolled: number) => {
      if (scrolled <= 0) return 0;
      const next = tops.findIndex(top => top > scrolled);
      return next < 0 ? stops : next - 1 + (scrolled - tops[next - 1]) / (tops[next] - tops[next - 1]);
    };
    const measure = (now: number) => {
      const at = locate(window.scrollY - start);
      const nearest = Math.round(at);
      const elapsed = Math.max(1, now - before);
      const current = (Math.abs(at - position.current) / elapsed) * 1000;
      /* Smoothed over a few frames, since scroll updates do not land evenly. */
      pace = elapsed > 100 ? current : pace + (current - pace) * (1 - Math.exp(-elapsed / 35));
      rushing = pace > (rushing ? SETTLE : RUSH);
      before = now;
      position.current = at;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.max(0, (at - 1) / Math.max(1, stops - 1))})`;
      }
      setActive(nearest);
      if (nearest === bound) bound = null;
      else if (bound !== null || rushing) {
        /* The last scroll event of a jump can still be a fast one, so keep looking until it settles. */
        frame = rushing ? requestAnimationFrame(measure) : 0;
        return;
      }
      setShown(nearest);
      frame = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    /* Layout is read here and never while scrolling. */
    const survey = () => {
      const anchors = section.querySelectorAll<HTMLElement>('[data-stop]');
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      stops = anchors.length;
      tops = [0, ...Array.from(anchors, anchor => anchor.offsetTop)];
      start = section.getBoundingClientRect().top + window.scrollY - header;
      schedule();
    };
    const follow = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
      const target = link && link.pathname === window.location.pathname && document.getElementById(link.hash.slice(1));
      if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const top = target.getBoundingClientRect().top + window.scrollY;
      const landing = section.getBoundingClientRect().top + window.scrollY;
      bound = Math.round(locate(top - landing));
    };
    /* The visitor took over mid-jump. */
    const release = () => {
      if (bound === null) return;
      bound = null;
      schedule();
    };
    const takeovers = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

    survey();
    const sizeObserver = new ResizeObserver(survey);
    sizeObserver.observe(section);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', survey);
    document.addEventListener('click', follow);
    takeovers.forEach(type => window.addEventListener(type, release, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', survey);
      document.removeEventListener('click', follow);
      takeovers.forEach(type => window.removeEventListener(type, release));
    };
  }, [flat]);

  return { sectionRef, progressRef, position, active, shown };
};
