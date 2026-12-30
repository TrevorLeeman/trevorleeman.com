import { useEffect, useRef, useState } from 'react';

/** How close to a stop the visitor must be for its copy to show. */
const IN_VIEW = 0.32;

/**
 * Turns ordinary scrolling into a place in the story. Nothing here moves the
 * page or listens to the wheel: it only reads how far the section has gone by.
 * `position` is 0 on the landing, 1 on the first chapter, and so on, and the
 * scene reads it whenever it draws. `active` is the nearest stop and `shown` is
 * the one whose copy is up, or -1 on the way between two.
 */
export const useStory = (flat: boolean) => {
  const sectionRef = useRef<HTMLElement>(null);
  const position = useRef(0);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || flat) return;
    let frame = 0;

    const measure = () => {
      frame = 0;
      const anchors = section.querySelectorAll<HTMLElement>('[data-stop]');
      if (!anchors.length) return;
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const scrolled = header - section.getBoundingClientRect().top;
      const at = Math.min(anchors.length, Math.max(0, scrolled / anchors[0].offsetTop));
      const nearest = Math.round(at);
      position.current = at;
      section.style.setProperty('--story', String(Math.max(0, (at - 1) / (anchors.length - 1))));
      setActive(nearest);
      setShown(Math.abs(at - nearest) < IN_VIEW ? nearest : -1);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [flat]);

  return { sectionRef, position, active, shown };
};
