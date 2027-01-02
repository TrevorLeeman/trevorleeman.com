import { useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { Follow } from './useStory';
import { blockCount, loadStages, whenSettled } from './loadStages';

type StageProps = {
  position: MutableRefObject<number>;
  leap: MutableRefObject<number | null>;
  /** Hears where the scene is. Like `onPower`, it has to stay the same function between renders. */
  onPlace: Follow;
  /** WebGL is unavailable or was lost, so the page should stop leaving room for it. */
  onUnavailable: () => void;
  /** The big battery came on or went off. It has to stay the same function between renders. */
  onPower: (on: boolean) => void;
};

/**
 * Holds the canvas. The 3D code is its own chunk, fetched once the page has
 * settled, so the copy paints first and the scene fades in behind it.
 */
const Stage = ({ position, leap, onPlace, onUnavailable, onPower }: StageProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const unavailable = useRef(onUnavailable);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;

    const compact = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    const cancelStart = whenSettled(() => {
      Promise.all([import('./scene'), loadStages(blockCount(compact))])
        .then(([{ createScene }, stages]) => {
          if (cancelled) return;
          dispose = createScene({
            container,
            stages,
            compact,
            getPosition: () => position.current,
            still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            onReady: () => setReady(true),
            onPower,
            onPlace,
            getLeap: () => leap.current,
            endLeap: () => {
              leap.current = null;
            },
            onLost: () => unavailable.current(),
          });
        })
        .catch(() => {
          if (!cancelled) unavailable.current();
        });
    });

    return () => {
      cancelled = true;
      cancelStart();
      dispose?.();
    };
  }, [position, leap, onPlace, onPower]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`absolute inset-0 transition-opacity duration-1000 ease-out ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  );
};

export default Stage;
