import type { buildStages } from './shapes';

/** Blocks in every sculpture. */
export const blockCount = (compact: boolean) => (compact ? 3000 : 6200);

export type Stages = ReturnType<typeof buildStages>;

/**
 * Builds the sculptures in a worker, since filling them takes long enough to
 * hold up a phone. Falls back to this thread where a worker cannot start.
 */
export const loadStages = (count: number): Promise<Stages> =>
  new Promise<Stages>((resolve, reject) => {
    const worker = new Worker(new URL('./stages.worker.ts', import.meta.url));
    worker.onmessage = ({ data }: MessageEvent<Stages>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('The sculpture worker failed'));
    };
    worker.postMessage(count);
  }).catch(() => import('./shapes').then(shapes => shapes.buildStages(count)));

/** Runs once the page has loaded and has a moment to spare. Returns a cancel. */
export const whenSettled = (run: () => void) => {
  let idle = 0;
  let timer = 0;
  const queue = () => {
    if ('requestIdleCallback' in window) idle = window.requestIdleCallback(run, { timeout: 1200 });
    else timer = setTimeout(run, 150) as unknown as number;
  };
  if (document.readyState === 'complete') queue();
  else window.addEventListener('load', queue, { once: true });
  return () => {
    window.removeEventListener('load', queue);
    if (idle) window.cancelIdleCallback(idle);
    clearTimeout(timer);
  };
};
