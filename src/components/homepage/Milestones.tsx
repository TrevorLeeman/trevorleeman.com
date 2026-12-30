import { useEffect, useRef, useState } from 'react';
import PulseChart from './PulseChart';

/** The chart's own intro opens with a pause meant for page load. Skip most of it. */
const HEAD_START_MS = 900;

/**
 * Five years at M3 USA as one EKG trace. The chart draws itself in CSS from the
 * moment it exists, so it is held until the visitor scrolls to it.
 */
const Milestones = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top <= window.innerHeight) return;

    const seek = (ms: number) =>
      el.getAnimations({ subtree: true }).forEach(animation => {
        animation.currentTime = ms;
      });
    seek(0);
    setWaiting(true);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        seek(HEAD_START_MS);
        setWaiting(false);
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className={`mt-12 ${waiting ? 'sc-wait' : ''}`}>
      <div className="mb-1.5 flex items-center gap-3 font-mono text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="sc-heartbeat h-1.5 w-1.5 rounded-full bg-signal" />
          Milestones at M3 USA
        </span>
        <span className="h-px flex-1 bg-line/70" />
      </div>
      <div className="relative h-[clamp(230px,33svh,340px)] sm:h-[clamp(260px,36svh,460px)]">
        <PulseChart variant="desktop" className="absolute inset-0 hidden h-full w-full sm:block" />
        <PulseChart variant="compact" className="absolute inset-0 h-full w-full sm:hidden" />
      </div>
    </div>
  );
};

export default Milestones;
