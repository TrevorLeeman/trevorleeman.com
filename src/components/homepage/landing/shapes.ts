/**
 * The sculptures. Every one is a small solid described as "is this point
 * inside, and what color is it", then filled with cubes on a grid whose pitch
 * is chosen so the whole budget of blocks gets spent. The same blocks build
 * every sculpture, which is what lets the scene rebuild one into the next.
 * The floor is y = 0 and the sculptures stand between roughly 0.5 and 5.3.
 */

/** Indexes into the palette the scene uploads. Fractions blend neighbours. */
const SLATE = 0;
const ACCENT = 1;
const SIGNAL = 2;
const AMBER = 3;
const ROSE = 4;
const INK = 5;
const SKY = 6;

type Paint = { color: number; glow?: number; group?: number };
type Solid = {
  min: [number, number, number];
  max: [number, number, number];
  at: (x: number, y: number, z: number) => Paint | null;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Distance from a point to a segment, for tubes and letter strokes. */
const segment = (p: number[], a: number[], b: number[]) => {
  let dot = 0;
  let len = 0;
  for (let i = 0; i < p.length; i += 1) {
    dot += (p[i] - a[i]) * (b[i] - a[i]);
    len += (b[i] - a[i]) ** 2;
  }
  const t = clamp01(dot / len);
  let d = 0;
  for (let i = 0; i < p.length; i += 1) d += (p[i] - a[i] - (b[i] - a[i]) * t) ** 2;
  return Math.sqrt(d);
};

const polyline = (p: number[], points: number[][]) => {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i += 1) best = Math.min(best, segment(p, points[i], points[i + 1]));
  return best;
};

const heart: Solid = {
  min: [-2.6, 0.4, -1.6],
  max: [2.6, 5.4, 1.6],
  at: (x, y, z) => {
    const s = 2.02;
    const u = x / s;
    const v = (y - 2.72) / s;
    const w = z / s;
    const body = u * u + 2.25 * w * w + v * v - 1;
    if (body ** 3 - u * u * v ** 3 - 0.1125 * w * w * v ** 3 > 0) return null;
    return { color: ACCENT + clamp01(0.5 + u * 0.42 - v * 0.38) };
  },
};

const headset: Solid = {
  min: [-2.8, 0.4, -1.2],
  max: [2.8, 5.5, 2.2],
  at: (x, y, z) => {
    const cy = 3.15;
    const side = Math.abs(x);
    const mic = segment([x, y, z], [-0.75, cy - 2.05, 1.6], [-0.35, cy - 2.05, 1.75]);
    if (mic < 0.2) return { color: SIGNAL, glow: 0.25, group: 1 };
    const boom = polyline(
      [x, y, z],
      [
        [-2.15, cy - 1.2, 0.2],
        [-1.9, cy - 1.85, 0.8],
        [-1.35, cy - 2.05, 1.3],
        [-0.75, cy - 2.05, 1.6],
      ],
    );
    if (boom < 0.12) return { color: INK };
    const cup = ((y - (cy - 0.65)) / 1.02) ** 2 + (z / 0.88) ** 2;
    if (side > 1.92 && side < 2.5 && cup < (side > 2.34 ? 0.72 : 1))
      return { color: ACCENT + clamp01(x > 0 ? 0.75 : 0.1) };
    if (side > 1.5 && side <= 1.92 && cup < 0.74) return { color: INK };
    const band = y > cy ? Math.abs(Math.hypot(x, y - cy) - 1.98) : Math.abs(side - 1.98);
    if (y > cy - 0.2 && band < 0.19 && Math.abs(z) < 0.36) return { color: ACCENT + clamp01((x + 2) / 4) };
    return null;
  },
};

/* Bars and gaps, one character per module, guard bars at both ends and center. */
const BARS = '101001101000110010101101001000110101';

const barcode: Solid = {
  min: [-2.6, 0.6, -0.3],
  max: [2.6, 5.1, 0.3],
  at: (x, y, z) => {
    const width = 4.9 / BARS.length;
    const index = Math.floor((x + 2.45) / width);
    if (Math.abs(z) > 0.2 || BARS[index] !== '1') return null;
    const guard = index < 3 || index > BARS.length - 4 || Math.abs(index - BARS.length / 2) < 2;
    return y > (guard ? 0.75 : 1.3) && y < 4.95 ? { color: INK } : null;
  },
};

const browser: Solid = {
  min: [-2.95, 0.8, -0.16],
  max: [2.95, 5.0, 0.6],
  at: (x, y, z) => {
    const inBox = (x0: number, x1: number, y0: number, y1: number, depth: number) =>
      x > x0 && x < x1 && y > y0 && y < y1 && z > -0.1 && z < depth;
    const dot = [ROSE, AMBER, SIGNAL].findIndex((_, i) => Math.hypot(x + 2.48 - i * 0.46, y - 4.68) < 0.15);
    if (dot >= 0 && z > 0 && z < 0.42) return { color: [ROSE, AMBER, SIGNAL][dot], glow: 0.35 };
    if (inBox(-2.85, 2.85, 4.42, 4.94, 0.26)) return { color: SLATE };
    if (inBox(-2.55, 0.25, 2.55, 4.15, 0.48)) return { color: ACCENT + clamp01((x + 2.5) / 2.8) };
    if (inBox(0.6, 2.55, 3.83, 4.12, 0.4)) return { color: INK };
    if (inBox(0.6, 2.2, 3.35, 3.64, 0.4)) return { color: INK };
    if (inBox(0.6, 1.6, 2.6, 2.98, 0.48)) return { color: SIGNAL, glow: 0.35 };
    for (let card = 0; card < 3; card += 1) {
      const left = -2.55 + card * 1.77;
      if (inBox(left, left + 1.56, 1.2, 2.2, 0.36)) return { color: [SKY, ACCENT, SIGNAL][card] };
    }
    return inBox(-2.85, 2.85, 0.9, 4.94, 0.08) ? { color: SLATE } : null;
  },
};

const letters: Solid = {
  min: [-3, 0.7, -0.5],
  max: [3, 5.1, 0.5],
  at: (x, y, z) => {
    if (Math.abs(z) > 0.42) return null;
    const stroke = 0.33;
    const a = Math.min(
      segment([x, y], [-2.6, 1.2], [-1.55, 4.55]),
      segment([x, y], [-0.5, 1.2], [-1.55, 4.55]),
      segment([x, y], [-2.2, 2.25], [-0.9, 2.25]),
    );
    if (a < stroke) return { color: ACCENT };
    const bowl = (cy: number, r: number, reach: number) =>
      x > reach ? Math.abs(Math.hypot(x - reach, y - cy) - r) : x > 0.8 ? Math.abs(Math.abs(y - cy) - r) : 9;
    const b = Math.min(segment([x, y], [0.8, 1.2], [0.8, 4.55]), bowl(3.76, 0.79, 1.4), bowl(2.08, 0.89, 1.6));
    return b < stroke ? { color: SIGNAL, glow: 0.12, group: 2 } : null;
  },
};

const BOLT = [
  [0.45, 5.4],
  [-1.95, 2.55],
  [-0.2, 2.55],
  [-0.95, 0.5],
  [1.95, 3.5],
  [0.3, 3.5],
  [1.6, 5.4],
];

const bolt: Solid = {
  min: [-2.1, 0.4, -0.6],
  max: [2.1, 5.5, 0.6],
  at: (x, y, z) => {
    if (Math.abs(z) > 0.5) return null;
    let inside = false;
    for (let i = 0, j = BOLT.length - 1; i < BOLT.length; j = i, i += 1) {
      const [ax, ay] = BOLT[i];
      const [bx, by] = BOLT[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside ? { color: AMBER, glow: 0.1 } : null;
  },
};

/* Four hidden groups of four, scattered the way the real puzzles scatter them. */
const BOARD = [
  [1, 3, 2, 4],
  [2, 1, 4, 3],
  [4, 2, 3, 1],
  [3, 4, 1, 2],
];
const GROUP_COLOR = [SLATE, ACCENT, SIGNAL, AMBER, SKY];

const board: Solid = {
  min: [-2.5, 0.5, -0.3],
  max: [2.5, 5.4, 0.3],
  at: (x, y, z) => {
    const pitch = 1.2;
    const col = Math.floor(x / pitch + 2);
    const row = Math.floor((y - 2.9) / pitch + 2);
    if (col < 0 || col > 3 || row < 0 || row > 3 || Math.abs(z) > 0.24) return null;
    const dx = Math.abs(x - (col - 1.5) * pitch);
    const dy = Math.abs(y - 2.9 - (row - 1.5) * pitch);
    if (dx > 0.53 || dy > 0.53 || dx + dy > 0.96) return null;
    const group = BOARD[row][col];
    return { color: GROUP_COLOR[group], group };
  },
};

/** The trace that ends the story: five beats, each taller than the last. */
const TRACE = (() => {
  const base = 1.05;
  const points = [[-13, base]];
  [0.2, 0.36, 0.52, 0.74, 1].forEach((amp, i) => {
    const x = -5.7 + i * 2.85;
    const h = amp * 4.1;
    points.push([x - 0.85, base], [x - 0.62, base + 0.25], [x - 0.4, base], [x - 0.24, base - 0.2], [x, base + h]);
    if (i < 4) points.push([x + 0.26, base - 0.38], [x + 0.44, base], [x + 0.72, base + 0.3], [x + 1, base]);
  });
  return points;
})();

const pulse: Solid = {
  min: [-13, 0.3, -0.5],
  max: [6.2, 5.7, 0.5],
  at: (x, y, z) => {
    const end = TRACE[TRACE.length - 1];
    if (Math.hypot(x - end[0], y - end[1], z) < 0.4) return { color: SIGNAL, glow: 0.9, group: 1 };
    if (Math.abs(z) > 0.34 || polyline([x, y], TRACE) > 0.13) return null;
    return { color: ACCENT + clamp01((x + 6) / 11), glow: 0.12 };
  },
};

const SOLIDS = [heart, headset, barcode, browser, letters, bolt, board, pulse];

/** Stage 0 is the blocks waiting under the floor, before anything is built. */
export const STAGE_COUNT = SOLIDS.length + 1;

/* A seeded generator, so every visit builds the same sculptures. */
const createRandom = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

type Voxel = { x: number; y: number; z: number; paint: Paint };

/** Cubes on the surface of the solid. Buried ones would never be seen. */
const fill = (solid: Solid, pitch: number) => {
  const size = [0, 1, 2].map(i => Math.ceil((solid.max[i] - solid.min[i]) / pitch) + 2);
  const at = (i: number, j: number, k: number) => (i * size[1] + j) * size[2] + k;
  const coord = (axis: number, i: number) =>
    (solid.min[axis] + solid.max[axis]) / 2 + (i - (size[axis] - 1) / 2) * pitch;
  const cells: (Paint | null)[] = new Array(size[0] * size[1] * size[2]).fill(null);
  for (let i = 1; i < size[0] - 1; i += 1)
    for (let j = 1; j < size[1] - 1; j += 1)
      for (let k = 1; k < size[2] - 1; k += 1) cells[at(i, j, k)] = solid.at(coord(0, i), coord(1, j), coord(2, k));

  const voxels: Voxel[] = [];
  for (let i = 1; i < size[0] - 1; i += 1)
    for (let j = 1; j < size[1] - 1; j += 1)
      for (let k = 1; k < size[2] - 1; k += 1) {
        const paint = cells[at(i, j, k)];
        if (!paint) continue;
        const buried =
          cells[at(i - 1, j, k)] &&
          cells[at(i + 1, j, k)] &&
          cells[at(i, j - 1, k)] &&
          cells[at(i, j + 1, k)] &&
          cells[at(i, j, k - 1)] &&
          cells[at(i, j, k + 1)];
        if (!buried) voxels.push({ x: coord(0, i), y: coord(1, j), z: coord(2, k), paint });
      }
  return voxels;
};

/** Finds the finest grid that still fits the budget. */
const fit = (solid: Solid, budget: number) => {
  let pitch = 0.2;
  let voxels = fill(solid, pitch);
  for (let pass = 0; pass < 5; pass += 1) {
    const ratio = voxels.length / budget;
    if (ratio <= 1 && ratio > 0.92) break;
    pitch *= Math.sqrt(ratio) * (ratio > 1 ? 1.015 : 1.005);
    voxels = fill(solid, pitch);
  }
  while (voxels.length > budget) {
    pitch *= 1.03;
    voxels = fill(solid, pitch);
  }
  return { pitch, voxels };
};

export const TEXTURE_WIDTH = 128;

/** The axis each split runs along. Mostly across and up, since that is what the camera sees. */
const SPLITS = ['x', 'y', 'x', 'y', 'z'] as const;

/**
 * Orders points so that the same index lands in the same region of every
 * sculpture: left stays left and high stays high. Neighbours then travel
 * together, and a rebuild reads as one smooth sweep instead of a swarm.
 */
const settle = <T extends { x: number; y: number; z: number }>(points: T[], depth = 0): T[] => {
  if (points.length < 2) return points;
  const axis = SPLITS[depth % SPLITS.length];
  const sorted = [...points].sort((a, b) => a[axis] - b[axis]);
  const half = sorted.length >> 1;
  return [...settle(sorted.slice(0, half), depth + 1), ...settle(sorted.slice(half), depth + 1)];
};

type Block = { x: number; y: number; z: number; size: number; color: number; glow: number; group: number };

/**
 * Packs every stage into two float textures, one texel per block per stage:
 * `targets` holds x, y, z, size and `traits` holds color, glow, delay, group.
 */
export const buildStages = (count: number) => {
  const rows = Math.ceil(count / TEXTURE_WIDTH);
  const stride = TEXTURE_WIDTH * rows * 4;
  const targets = new Float32Array(stride * STAGE_COUNT);
  const traits = new Float32Array(stride * STAGE_COUNT);
  const random = createRandom(7);

  const pack = (stage: number, blocks: Block[]) => {
    settle(blocks).forEach((block, i) => {
      const o = stage * stride + i * 4;
      /* The sweep runs left to right and from the floor up, with a little grain. */
      const sweep = Math.min(1, Math.max(0, (block.x + 3) / 6)) * 0.5 + (block.y / 5.5) * 0.4 + random() * 0.1;
      targets.set([block.x, block.y, block.z, block.size], o);
      traits.set([block.color, block.glow, Math.min(1, Math.max(0, sweep)), block.group], o);
    });
  };

  /* Stage 0 is a tidy sheet of blocks just under the floor, tilted a hair so
     its back edge becomes the top of the first sculpture. */
  const side = Math.ceil(Math.sqrt(count));
  pack(
    0,
    Array.from({ length: count }, (_, i) => {
      const x = ((i % side) / side - 0.5) * 4.6;
      const z = (Math.floor(i / side) / side - 0.5) * 3;
      return { x, y: -0.6 - z * 0.02, z, size: 0.04, color: ACCENT + (x + 2.3) / 4.6, glow: 0, group: 0 };
    }),
  );

  SOLIDS.forEach((solid, index) => {
    const { pitch, voxels } = fit(solid, count);
    const blocks: Block[] = Array.from({ length: count }, (_, i) => {
      /* Leftover blocks hide at zero size inside a visible one until they are needed. */
      const spare = i >= voxels.length;
      const { x, y, z, paint } = spare ? voxels[Math.floor(random() * voxels.length)] : voxels[i];
      return {
        x,
        y,
        z,
        size: spare ? 0 : pitch * 0.96,
        color: paint.color,
        glow: paint.glow ?? 0,
        group: paint.group ?? 0,
      };
    });
    pack(index + 1, blocks);
  });

  return { rows, targets, traits };
};
