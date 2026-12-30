import { useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

type StageProps = {
  position: MutableRefObject<number>;
  /** WebGL is unavailable or was lost, so the page should stop leaving room for it. */
  onUnavailable: () => void;
};

/**
 * Holds the canvas. The 3D code is its own chunk, fetched after the page is
 * interactive, so the copy paints first and the scene fades in behind it.
 */
const Stage = ({ position, onUnavailable }: StageProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const unavailable = useRef(onUnavailable);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;

    import('./scene')
      .then(({ createScene }) => {
        if (cancelled) return;
        dispose = createScene({
          container,
          getPosition: () => position.current,
          still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onReady: () => setReady(true),
          onLost: () => unavailable.current(),
        });
      })
      .catch(() => {
        if (!cancelled) unavailable.current();
      });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [position]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`absolute inset-0 transition-opacity duration-1000 ease-out ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  );
};

export default Stage;
