import { buildStages } from './shapes';

/** Works out where every block goes, away from the thread that draws the page. */
self.onmessage = ({ data: count }: MessageEvent<number>) => {
  self.postMessage(buildStages(count));
};

export {};
