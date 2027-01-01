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
/** The barcode's label, which stays dark on light in both themes. */
const PAPER = 7;
const PRINT = 8;
const SKIN_LIGHT = 9;
const SKIN_TAN = 10;
const BLONDE = 11;
const BROWN = 12;
const BLACK = 13;
const GRAY = 14;
const NAVY = 15;
const RUST = 16;
const DENIM = 17;
const BURGUNDY = 18;
const KHAKI = 19;
const CHARCOAL = 20;
const SKIN_DEEP = 21;

/** `snug` closes the seams between blocks, for thin pieces that a light behind would shine through. */
type Paint = { color: number; glow?: number; group?: number; snug?: boolean };
type Solid = {
  /** Parts of it turn, so blocks facing away at rest may still come into view. */
  turns?: boolean;
  min: [number, number, number];
  max: [number, number, number];
  at: (x: number, y: number, z: number) => Paint | null;
  /** Blocks too fine for the grid, placed by hand onto the faces the grid ended up with. */
  loose?: (face: Face) => Voxel[];
};
type Voxel = { x: number; y: number; z: number; paint: Paint; size?: number };
/** How far forward the given group reaches at a spot, which moves a little with the size of the blocks. */
type Face = (group: number, x: number, y: number) => number;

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

/** Share of the way to the next stop, on either side, that a sculpture with something to do spends doing it. */
export const HOLD = 0.22;

/** Distance from a point to the edge of a rounded box, negative inside. */
const roundedBox = (x: number, y: number, halfW: number, halfH: number, r: number) => {
  const dx = Math.abs(x) - halfW + r;
  const dy = Math.abs(y) - halfH + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};

/** Small square pixels laid onto a face: `#` is a pixel, and rows read from the top. */
const pixels = (rows: string[], [cx, cy, z]: number[], size: number, paint: Paint): Voxel[] =>
  rows.flatMap((row, j) =>
    row
      .split('')
      .flatMap((cell, i) =>
        cell === '#'
          ? [{ x: cx + (i - (row.length - 1) / 2) * size, y: cy + ((rows.length - 1) / 2 - j) * size, z, size, paint }]
          : [],
      ),
  );

/** One beat, as x and height from the middle of the bar. */
const HEARTBEAT = [
  [-3, 0],
  [-1.6, 0],
  [-1.42, 0.14],
  [-1.22, 0],
  [-1.05, -0.14],
  [-0.78, 0.42],
  [-0.48, -0.36],
  [-0.3, 0],
  [0, 0.16],
  [0.2, 0],
  [2, 0],
];

/** The mark from public/icon.svg: a T with a cursor at its foot, which together also make the L. */
const mark: Solid = {
  min: [-2.8, 0.4, -0.8],
  max: [2.8, 5.3, 0.8],
  at: (x, y, z) => {
    if (Math.abs(z) > 0.62) return null;
    /* Back into the icon's own units, with its foot just off the floor. */
    const u = x / 0.225 + 16;
    const v = 26 - (y - 0.6) / 0.225;
    if (u > 17 && u < 28 && v > 21.7 && v < 26) return { color: SIGNAL, glow: 0.55, group: 1 };
    const bar = u > 4 && u < 21 && v > 6 && v < 11;
    const stem = u > 10 && u < 15 && v > 6 && v < 26;
    if (!bar && !stem) return null;
    return { color: ACCENT + clamp01((u - 4) / 30 + (v - 6) / 55) };
  },
  /* A heartbeat runs across the bar, for the physicians the work is for. */
  loose: face => {
    const size = 0.1;
    const front = face(0, 0, 4.2);
    const height = (x: number) => {
      const at = HEARTBEAT.findIndex(point => point[0] > x);
      const [[ax, ay], [bx, by]] = [HEARTBEAT[at - 1], HEARTBEAT[at]];
      return ay + ((by - ay) * (x - ax)) / (bx - ax);
    };
    return Array.from({ length: 34 }, (_, i) => -2.43 + i * size).flatMap(x => {
      /* Each column reaches to where the next one starts, so the steep parts have no gaps. */
      const [from, to] = [Math.round(height(x) / size), Math.round(height(x + size) / size)];
      const rows = Math.max(1, Math.abs(to - from));
      return Array.from({ length: rows }, (_, j) => ({
        x,
        y: 4.5 + (from + j * Math.sign(to - from)) * size,
        z: front,
        size,
        paint: { color: PAPER, glow: 0.75 },
      }));
    });
  },
};

/** Pixels that say the problem, pixels that say it is solved, and the surfaces that change color between them. */
const PROBLEM = 13;
const SOLVED = 14;
const MOOD = 15;
const PHONE = 18;

const SAD = ['##.....##', '##.....##', '.........', '.........', '..#####..', '.#.....#.', '#.......#'];
const GLAD = ['##.....##', '##.....##', '.........', '.........', '#.......#', '.#.....#.', '..#####..'];
const HELP = ['#.#.###.#...###.#', '#.#.#...#...#.#.#', '###.##..#...###.#', '#.#.#...#...#....', '#.#.###.###.#...#'];
const FIXED = [
  '###.#.#.#.###.##..#',
  '#...#.#.#.#...#.#.#',
  '##..#..#..##..#.#.#',
  '#...#.#.#.#...#.#..',
  '#...#.#.#.###.##..#',
];
const MONITOR = [-0.95, 3.15];
const CALL = [1.72, 4.0];

/** Centers of a grid of keys around a middle. */
const keys = (columns: number, rows: number, pitch: number) =>
  Array.from({ length: columns * rows }, (_, i) => [
    ((i % columns) - (columns - 1) / 2) * pitch,
    (Math.floor(i / columns) - (rows - 1) / 2) * pitch,
  ]);

/** A computer with a problem, and a phone with someone on the other end of it. */
const helpDesk: Solid = {
  min: [-3, 0.4, -1.4],
  max: [3.1, 5.2, 2.1],
  at: (x, y, z) => {
    const call = roundedBox(x - CALL[0], y - CALL[1], 1.22, 0.56, 0.26);
    /* The tail points down at the handset. */
    const tail = y < CALL[1] - 0.5 && y > 2.95 && x > 1.72 && x < 1.72 + (y - 2.95) * 0.85;
    if (z > 0.95 && z < 1.25 && (call < 0 || tail)) return { color: ROSE, glow: 0.12, group: MOOD, snug: true };

    /* The handset lies across its cradle, over a sloped body with a keypad. */
    const px = x - 1.95;
    const pz = z - 0.95;
    const handset = y - 1.78 - 0.1 * Math.cos(px * 2.4);
    if (Math.abs(px) < 0.98 && Math.abs(pz + 0.16) < 0.21 && Math.abs(handset) < 0.15) return { color: INK };
    if (Math.abs(Math.abs(px) - 0.76) < 0.23 && Math.abs(pz + 0.16) < 0.25 && y > 1.42 && y < 1.85)
      return { color: INK };
    if (Math.abs(px) < 0.9 - (y - 0.5) * 0.24 && pz > -0.45 && pz < 0.5 && y > 0.5 && y < 1.5)
      return { color: ACCENT + 0.1, group: PHONE };

    const mx = Math.abs(x - MONITOR[0]);
    const my = y - MONITOR[1];
    /* A deep tube that narrows toward the back. */
    const back = clamp01((-z - 0.1) / 1.2) * 0.6;
    if (z > -1.3 && z < 0.62 && roundedBox(x - MONITOR[0], my, 1.8 - back, 1.52 - back, 0.2) < 0) {
      if (mx < 1.46 && Math.abs(my - 0.08) < 1.13 && z > 0.4)
        return z < 0.54 ? { color: SKY, glow: 0.3, group: MOOD } : null;
      if (Math.hypot(x - MONITOR[0] - 1.4, my + 1.3) < 0.09 && z > 0.45) return { color: SIGNAL, glow: 0.7 };
      return { color: INK };
    }
    if (mx < 0.5 && y > 0.7 && y < 1.7 && z > -0.6 && z < 0.1) return { color: SHADE };
    if (mx < 1.0 && y > 0.5 && y < 0.74 && z > -0.8 && z < 0.4) return { color: INK };
    if (mx < 1.5 && y > 0.5 && y < 0.72 && z > 0.85 && z < 1.75) {
      return { color: SHADE };
    }
    return null;
  },
  loose: face => {
    const screen = [MONITOR[0], MONITOR[1] + 0.08, face(MOOD, MONITOR[0], MONITOR[1])];
    const call = [CALL[0], CALL[1], face(MOOD, CALL[0], CALL[1])];
    const white = (group: number): Paint => ({ color: PAPER, glow: 0.55, group });
    return [
      ...pixels(SAD, screen, 0.19, white(PROBLEM)),
      ...pixels(GLAD, screen, 0.19, white(SOLVED)),
      ...pixels(HELP, call, 0.112, white(PROBLEM)),
      ...pixels(FIXED, call, 0.108, white(SOLVED)),
      ...keys(3, 3, 0.25).map(([kx, ky]) => ({
        x: 1.95 + kx,
        y: 0.98 + ky,
        z: face(PHONE, 1.95, 0.98),
        size: 0.17,
        paint: { color: PAPER, glow: 0.1 },
      })),
      ...keys(12, 3, 0.235).map(([kx, kz]) => ({
        x: MONITOR[0] + kx,
        y: 0.74,
        z: 1.3 + kz,
        size: 0.18,
        paint: { color: INK },
      })),
    ];
  },
};

/**
 * The scanner aims at three pieces of gear in turn: the case, the camera, and
 * the light. The shader turns it and swings its beam as the visitor scrolls, so
 * both sides share these numbers. It rests on the camera.
 */
export const SCAN = {
  pivot: [-1.85, 4.15, 0.95],
  /** How far the scanner dips when it rests on the camera, in radians. It is built level. */
  tilt: 0.42,
  /** From the pivot to the window the beam leaves by. */
  reach: 1.12,
  /** Where the beam lands on each piece, and how far the scanner turns from rest to get there. */
  targets: [
    [-0.7, 0.95, 0.78],
    [0.43, 3.08, 0.36],
    [2.42, 3.79, 0.2],
  ],
  turns: [-0.6, 0, 0.336],
  /** Half of the line the beam draws on each piece: across the case's label, and upright on the others. */
  spans: [
    [0.52, 0, 0],
    [0, 0.28, 0],
    [0, 0.24, 0],
  ],
  /** The radio in the foot of the grip, from the pivot, and the laptop it reports to. */
  radio: [-0.5, -1.72, 0],
  laptop: [-2.51, 1.86, 0.1],
};
/** Groups the shader looks for. The three pieces of gear follow on from GEAR. */
const BEAM = 3;
const GEAR = 4;
const SCANNER = 7;
const SIGNALS = 8;
/** One row of the laptop's list per piece of gear, ticked as each is scanned. */
const ROWS = 9;
const LAPTOP = 12;
/** Slate with some accent in it, so dark parts still show against a dark page. */
const SHADE = 0.45;

const scannerGun = (px: number, py: number, pz: number): Paint | null => {
  const x = px - SCAN.pivot[0];
  const y = py - SCAN.pivot[1];
  const z = Math.abs(pz - SCAN.pivot[2]);
  const group = SCANNER;
  /* The hood flares toward the window. */
  const flare = clamp01((x - 0.35) / 0.5) * 0.12;
  if (x > -0.8 && x < 1.08 && Math.abs(y) < 0.31 + flare && z < 0.32 + flare) {
    if (x > 0.96 && Math.abs(y) < 0.3 && z < 0.32) return { color: ROSE, glow: 0.8, group };
    if (x > 0.8) return { color: SHADE, group };
    if (y > 0.2 && x > -0.5 && x < -0.2 && z < 0.16) return { color: SIGNAL, glow: 0.7, group };
    return { color: INK, group };
  }
  if (x > 0 && x < 0.2 && y < -0.25 && y > -0.68 && z < 0.12) return { color: AMBER, glow: 0.2, group };
  const grip = segment([x, y], [-0.3, -0.2], [-0.5, -1.4]);
  return grip < 0.26 && z < 0.24 ? { color: ACCENT, group } : null;
};

const CASE_X = -0.7;

const gearCase = (x: number, y: number, z: number): Paint | null => {
  const group = GEAR;
  const across = Math.abs(x - CASE_X);
  if (z > 0.22 && z < 0.46 && across < 0.36 && y > 1.4 && y < 1.72 && !(across < 0.22 && y < 1.58))
    return { color: INK, group };
  if (across > 0.88 || y < 0.5 || y > 1.46 || z < -0.05 || z > 0.72) return null;
  if (z > 0.6 && across < 0.62 && Math.abs(y - 0.95) < 0.31) return { color: PAPER, glow: 0.08, group };
  if (across > 0.78) return { color: INK, group };
  return { color: SKY, group };
};

/** Widths of the bars and gaps on the case's label, starting with a bar. */
const BARS = [1, 1, 1, 2, 3, 1, 1, 2, 1, 1, 2, 1, 1, 3, 1, 1, 2, 1, 1, 1, 1];
const BAR = 0.034;

const caseLabel = (face: Face): Voxel[] => {
  const width = BARS.reduce((sum, bar) => sum + bar, 0) * BAR;
  const front = face(GEAR, CASE_X, 0.95);
  let x = CASE_X - width / 2 + BAR / 2;
  return BARS.flatMap((bar, i) => {
    const columns = Array.from({ length: bar }, (_, n) => x + n * BAR);
    x += bar * BAR;
    if (i % 2) return [];
    return columns.flatMap(column =>
      Array.from({ length: 12 }, (_, row) => ({
        x: column,
        y: 0.95 + (row - 5.5) * BAR,
        z: front,
        size: BAR,
        paint: { color: PRINT, group: GEAR },
      })),
    );
  });
};

/** A small asset sticker, turned on its side so the upright scan line crosses every bar. */
const sticker = (face: Face, group: number, [cx, cy]: number[], rows: string): Voxel[] => {
  const size = 0.04;
  const front = face(group, cx, cy);
  return rows.split('').flatMap((row, j) =>
    Array.from({ length: 7 }, (_, i) => ({
      x: cx + (i - 3) * size,
      y: cy + (j - (rows.length - 1) / 2) * size,
      z: front,
      size,
      paint: { color: row === '1' && i > 0 && i < 6 ? PRINT : PAPER, glow: 0.05, group },
    })),
  );
};

/** A slate with its striped arm open, leaning into the light's corner. */
const clapper = (x: number, y: number, z: number): Paint | null => {
  const group = GEAR + 2;
  const u = x - 2.0;
  const v = y - 1.22;
  if (z < 0.5 || z > 0.68) return null;
  const stripes = (along: number, up: number) => (((along + up) / 0.36) % 1 < 0.5 ? INK : SHADE);
  if (u > 0 && u < 1.02 && y > 0.5 && v < 0) return { color: v > -0.16 ? stripes(u + 1, v) : SHADE, group };
  const lift = 0.3;
  const along = u * Math.cos(lift) + v * Math.sin(lift);
  const up = v * Math.cos(lift) - u * Math.sin(lift);
  return along > 0 && along < 1.04 && up > 0 && up < 0.17 ? { color: stripes(along + 1, -up), group } : null;
};

const cameraOnTripod = (x: number, y: number, z: number): Paint | null => {
  const group = GEAR + 1;
  const u = x - 1.05;
  const lens = Math.hypot(u - 0.08, y - 3.08);
  if (z > 0.2 && z < 0.95 && lens < 0.46) {
    if (lens < 0.3) return z < 0.82 ? { color: SKY, glow: 0.35, group } : null;
    return { color: z > 0.5 && z < 0.64 ? AMBER : ACCENT, group };
  }
  if (Math.abs(u) < 0.82 && Math.abs(y - 3.08) < 0.5 && Math.abs(z) < 0.32)
    return { color: Math.abs(u + 0.64) < 0.24 ? SHADE : INK, group };
  if (Math.abs(u - 0.08) < 0.34 - (y - 3.55) * 0.35 && y > 3.5 && y < 3.88 && Math.abs(z) < 0.3)
    return { color: INK, group };
  if (Math.abs(u + 0.55) < 0.13 && y > 3.5 && y < 3.7 && Math.abs(z) < 0.13) return { color: ROSE, glow: 0.4, group };
  if (Math.abs(u) < 0.3 && y > 2.34 && y <= 2.58 && Math.abs(z) < 0.26) return { color: SHADE, group };
  const feet = [
    [-0.72, 0.35],
    [0.72, 0.35],
    [0, -0.95],
  ];
  const leg = Math.min(...feet.map(([fx, fz]) => segment([u, y, z], [fx * 0.1, 2.4, fz * 0.1], [fx, 0.5, fz])));
  return leg < 0.1 ? { color: ACCENT + clamp01((2.4 - y) / 2), group } : null;
};

const studioLight = (x: number, y: number, z: number): Paint | null => {
  const group = GEAR + 2;
  const u = x - 2.42;
  const v = y - 4.62;
  const r = Math.hypot(u, v);
  if (r < 0.42 && z > -0.55 && z < 0.34)
    return z > 0.12 && r < 0.34 ? { color: AMBER, glow: 0.85, group } : { color: INK, group };
  /* The power box on the stand, which carries the sticker. */
  if (Math.abs(u) < 0.25 && Math.abs(y - 3.79) < 0.3 && z > -0.3 && z < 0.14) return { color: SHADE, group };
  /* Four barn doors, opening outward toward the front. */
  const out = Math.max(Math.abs(u), Math.abs(v));
  const along = Math.min(Math.abs(u), Math.abs(v));
  if (z > 0.2 && z < 0.72 && Math.abs(out - 0.42 - (z - 0.2) * 0.4) < 0.07 && along < 0.36)
    return { color: SHADE, group };
  const feet = [
    [-0.5, 0.3],
    [0.5, 0.3],
    [0, -0.6],
  ];
  const stand = Math.min(
    segment([u, y, z + 0.1], [0, 0.95, 0], [0, 4.3, 0]),
    ...feet.map(([fx, fz]) => segment([u, y, z + 0.1], [0, 1.3, 0], [fx, 0.5, fz])),
  );
  return stand < 0.085 ? { color: ACCENT + clamp01((4 - y) / 3.5), group } : null;
};

/** The beam, as fine rays fanning out from the scanner's window to the resting target. */
const RAYS = [-1, -0.5, 0, 0.5, 1];
const RAY_LENGTH = 36;
const beam: Voxel[] = RAYS.flatMap(ray =>
  Array.from({ length: RAY_LENGTH }, (_, i) => {
    const t = (i + 1) / RAY_LENGTH;
    const [tx, ty, tz] = SCAN.targets[1];
    const nx = SCAN.pivot[0] + Math.cos(SCAN.tilt) * SCAN.reach;
    const ny = SCAN.pivot[1] - Math.sin(SCAN.tilt) * SCAN.reach;
    return {
      x: nx + (tx - nx) * t,
      y: ny + (ty + ray * SCAN.spans[1][1] - ny) * t,
      z: SCAN.pivot[2] + (tz - SCAN.pivot[2]) * t,
      size: 0.032,
      paint: { color: ROSE, glow: 1, group: BEAM },
    };
  }),
);

const laptop = (x: number, y: number, z: number): Paint | null => {
  const group = LAPTOP;
  const across = Math.abs(x - SCAN.laptop[0]);
  if (across > 0.69 || y < 0.5) return null;
  if (y < 0.66 && z > -0.08 && z < 0.9)
    return { color: across < 0.55 && z > 0.18 && z < 0.55 && y > 0.56 ? SHADE : INK, group };
  if (y > 1.74 || Math.abs(z) > 0.08) return null;
  return { color: across < 0.6 && y > 0.74 && y < 1.66 ? PRINT : INK, group };
};

/** The inventory on the laptop's screen: a tick and a name for each piece of gear. */
const inventory = (face: Face): Voxel[] => {
  const front = face(LAPTOP, SCAN.laptop[0], 1.2);
  return [9, 11, 7].flatMap((length, row) => {
    const y = 1.47 - row * 0.26;
    const left = SCAN.laptop[0] - 0.46;
    const group = ROWS + row;
    return [
      { x: left, y, z: front, size: 0.13, paint: { color: SIGNAL, glow: 0.7, group } },
      ...Array.from({ length }, (_, i) => ({
        x: left + 0.18 + i * 0.07,
        y,
        z: front,
        size: 0.06,
        paint: { color: PAPER, glow: 0.35, group },
      })),
    ];
  });
};

/** Three radio arcs on their way from the grip down to the laptop. */
const signals: Voxel[] = [0, 1, 2].flatMap(arc => {
  const [rx, ry] = SCAN.radio;
  const x = SCAN.pivot[0] + rx * Math.cos(SCAN.tilt) + ry * Math.sin(SCAN.tilt);
  const y = SCAN.pivot[1] - rx * Math.sin(SCAN.tilt) + ry * Math.cos(SCAN.tilt);
  const [dx, dy] = [SCAN.laptop[0] - x, SCAN.laptop[1] - y];
  const t = (arc + 0.5) / 3;
  const dots = 26;
  return Array.from({ length: dots }, (_, i) => {
    const fan = (i / (dots - 1) - 0.5) * 1.3;
    return {
      x: x + (dx * Math.cos(fan) - dy * Math.sin(fan)) * t,
      y: y + (dx * Math.sin(fan) + dy * Math.cos(fan)) * t,
      z: SCAN.pivot[2] + (SCAN.laptop[2] - SCAN.pivot[2]) * t,
      size: 0.042,
      paint: { color: SIGNAL, glow: 0.9, group: SIGNALS },
    };
  });
});

const scanner: Solid = {
  turns: true,
  min: [-3.25, 0.4, -1.2],
  max: [3.1, 5.4, 1.45],
  at: (x, y, z) =>
    scannerGun(x, y, z) ??
    cameraOnTripod(x, y, z) ??
    studioLight(x, y, z) ??
    gearCase(x, y, z) ??
    clapper(x, y, z) ??
    laptop(x, y, z),
  loose: face => [
    ...beam,
    ...signals,
    ...caseLabel(face),
    ...sticker(face, GEAR + 1, SCAN.targets[1], '0101101001010'),
    ...sticker(face, GEAR + 2, SCAN.targets[2], '01011010010'),
    ...inventory(face),
  ],
};

/** The reply, which arrives after the question, and the coins that arrive after the reply. */
const REPLY = 16;
const COINS = 17;
const ASK = [-1.05, 4.35];
const ANSWER = [1.2, 2.92];
const DOLLAR = ['...#...', '.#####.', '#..#..#', '#..#...', '.#####.', '...#..#', '#..#..#', '.#####.', '...#...'];

/** A conversation that ends in a deal. Six stacks of coins, for the six figures. */
const deal: Solid = {
  min: [-3.1, 0.4, -0.9],
  max: [3.1, 5.4, 1.5],
  at: (x, y, z) => {
    if (Math.abs(z) < 0.24) {
      const tail = y > 3.0 && y < 3.6 && x > -2.6 && x < -2.6 + (y - 3.0) * 1.1;
      if (roundedBox(x - ASK[0], y - ASK[1], 1.85, 0.85, 0.34) < 0 || tail) return { color: ACCENT };
    }
    if (z > 0.3 && z < 0.72) {
      const tail = y > 1.55 && y < 2.3 && x < 2.7 && x > 2.7 - (y - 1.55) * 0.95;
      if (roundedBox(x - ANSWER[0], y - ANSWER[1], 1.6, 0.86, 0.34) < 0 || tail)
        return { color: SIGNAL, glow: 0.12, group: REPLY, snug: true };
    }
    const stack = Math.floor((x + 2.94) / 0.9);
    if (stack < 0 || stack > 5) return null;
    const coin = Math.floor((y - 0.5) / 0.21);
    if (coin < 0 || coin > stack) return null;
    const r = Math.hypot(x + 2.94 - 0.45 - stack * 0.9, z - 1.12);
    return r < 0.4 ? { color: AMBER + (coin % 2 ? 0.34 : 0), glow: 0.1, group: COINS } : null;
  },
  loose: face => {
    const ask = face(0, ASK[0], ASK[1]);
    return [
      ...[26, 30, 17].flatMap((length, row) =>
        Array.from({ length }, (_, i) => ({
          x: ASK[0] - 1.42 + i * 0.098,
          y: ASK[1] + 0.42 - row * 0.42,
          z: ask,
          size: 0.1,
          paint: { color: PAPER, glow: 0.4 },
        })),
      ),
      ...pixels(DOLLAR, [...ANSWER, face(REPLY, ANSWER[0], ANSWER[1])], 0.145, {
        color: PAPER,
        glow: 0.6,
        group: REPLY,
      }),
    ];
  },
};

/** Coral, for robots: halfway from amber to rose. */
const CORAL = AMBER + 0.55;

type Point = [number, number, number];
type Hair = 'swept' | 'short' | 'long' | 'curly' | 'scarf' | 'cap' | 'bald';
type Character = { x: number; y?: number; z: number; s: number; color: number; group: number };
type Person = Character & {
  skin: number;
  hair: number;
  style: Hair;
  brows?: number;
  beard?: number;
  legs: number;
  /** Half the width and half the height of the head. */
  head?: [number, number];
  /** What shows at the front of an open jacket. */
  front?: [rows: string[], color: number][];
  plaid?: boolean;
  /** Frame and lens colours. Clear lenses show the eyes. */
  glasses?: [frame: number, lens?: number];
  /** Shoulder, elbow and hand of each arm, in units of the person's own height. */
  arms: Point[][];
  armsGroup?: number;
  /** A second pose, for the shader to swap in. */
  raised?: Point[][];
  raisedGroup?: number;
  /** Carries a mug in the last arm of each pose. */
  mug?: boolean;
};

const HEAD = 1.8;
const headOf = (c: Person) => c.head ?? [0.42, 0.49];
/** Less than 1 inside a soft box, which is rounder than a cube and squarer than a ball. */
const soft = (u: number, h: number, w: number, [a, b, c]: number[]) =>
  Math.abs(u / a) ** 2.6 + Math.abs(h / b) ** 2.6 + Math.abs(w / c) ** 2.6;

/** The colour of the hair or hat at a spot measured from the middle of the head, if any is there. */
const hairAt = (c: Person, u: number, h: number, w: number): number | null => {
  const side = Math.abs(u);
  const [a, b] = headOf(c);
  const near = (by: number) => soft(u, h, w, [a + by, b + by, 0.4 + by]) < 1;
  if (c.beard !== undefined && near(0.03) && w > -0.04 && (h < -0.21 || (side > 0.3 && h < 0.02))) return c.beard;
  switch (c.style) {
    case 'swept': {
      /* Cropped at the sides, and combed up and over from a part on the left. */
      const top = soft(u - 0.02, h - b + 0.06, w + 0.03, [a + 0.01, 0.17 + u * 0.12, 0.42]) < 1;
      if (top && h > b - 0.11 - u * 0.18) return c.hair;
      return near(0.03) && (w < 0.02 ? h > -0.2 : side > a - 0.05 && w < 0.18 && h > 0) ? c.hair + 0.35 : null;
    }
    case 'short': {
      const top = soft(u, h - 0.43, w - 0.02, [0.44, 0.2, 0.43]) < 1;
      if (top && h > 0.33 - side * 0.12) return c.hair;
      return near(0.035) && (w < 0.02 ? h > -0.2 : side > 0.36 && w < 0.2 && h > 0) ? c.hair : null;
    }
    case 'long': {
      const around = h > 0 ? near(0.085) : side < 0.5 && w > -0.45 && w < (h < -0.45 ? 0.36 : 0.28) && h > -0.9;
      if (!around) return null;
      /* A part in the middle that falls to the sides. */
      const falls = side > (h < -0.45 ? 0.22 : 0.34);
      if (!(h > 0.42 - side * 0.6 || falls || w < -0.04)) return null;
      return h < 0.3 && Math.sin(u * 40) > 0.2 ? c.hair + 0.3 : c.hair;
    }
    case 'curly': {
      const curl = 0.045 * Math.sin(u * 17) * Math.sin(h * 17) * Math.cos(w * 15);
      const open = w > 0.08 && h < 0.25 - side * 0.25 && side < 0.38;
      return !open && h < 0.72 && Math.hypot(u, (h - 0.16) * 1.05, w + 0.1) < 0.64 + curl ? c.hair : null;
    }
    case 'scarf': {
      const open = w > 0.08 && (u / 0.32) ** 2 + ((h + 0.03) / 0.37) ** 2 < 1;
      const drape = h < -0.3 && h > -0.72 && Math.hypot(u, w * 1.25) < 0.3 + (-0.3 - h) * 0.3;
      return (!open && near(0.075)) || drape ? c.hair : null;
    }
    case 'cap':
      if (h > 0.15 && soft(u, h - 0.14, w, [0.47, 0.46, 0.46]) < 1) return KHAKI;
      return near(0.03) && w < 0.04 && h > -0.2 ? c.hair : null;
    default:
      return null;
  }
};

/** A block person, about 2.4 units tall before scaling, facing the front. */
const person = (c: Person, px: number, py: number, pz: number): Paint | null => {
  const u = (px - c.x) / c.s;
  const v = (py - (c.y ?? 0.5)) / c.s;
  const w = (pz - c.z) / c.s;
  const side = Math.abs(u);
  if (v < 0 || v > 2.9 || side > 1.15 || w < -0.8 || w > 0.85) return null;
  const { group, skin } = c;
  const [headWidth, headHeight] = headOf(c);
  const h = v - HEAD;
  const every = (at: number, gap: number) => at - Math.floor(at / gap) * gap < 0.066;
  const cloth = !c.plaid ? c.color : every(v, 0.27) ? GRAY - 0.1 : every(u + 0.03, 0.24) ? DENIM : c.color;

  const pose = (arms: Point[][], armsGroup: number): Paint | null => {
    for (let i = 0; i < arms.length; i += 1) {
      const hand = arms[i][arms[i].length - 1];
      if (c.mug && i === arms.length - 1) {
        const [mu, mv, mw] = [u - hand[0], v - hand[1] - 0.08, w - hand[2] - 0.13];
        if (Math.hypot(mu, mw) < 0.13 && Math.abs(mv) < 0.15) return { color: PAPER, glow: 0.1, group: armsGroup };
      }
      if (Math.hypot(u - hand[0], v - hand[1], w - hand[2]) < 0.125) return { color: skin, group: armsGroup };
      if (polyline([u, v, w], arms[i]) < 0.105) return { color: cloth, group: armsGroup };
    }
    return null;
  };
  const arm = pose(c.arms, c.armsGroup ?? group) ?? (c.raised ? pose(c.raised, c.raisedGroup ?? group) : null);
  if (arm) return arm;

  /* The brim is a part of its own, so that faces are not drawn on the front of it. */
  if (c.style === 'cap' && h > 0.15 && h < 0.24 && w > 0.3 && (side / 0.4) ** 2.5 + ((w - 0.3) / 0.46) ** 2.5 < 1)
    return { color: KHAKI, group: group + 0.25 };
  const hair = hairAt(c, u, h, w);
  if (hair !== null) return { color: hair, group, snug: true };
  if (soft(u, h, w, [headWidth, headHeight, 0.4]) < 1) return { color: skin, group, snug: true };
  const ears = c.style !== 'scarf' && c.style !== 'long';
  if (ears && Math.hypot(side - headWidth - 0.03, h + 0.02, w) < 0.11) return { color: skin, group, snug: true };
  if (v > 1.2 && v < 1.45 && Math.hypot(u, w) < 0.16) return { color: skin, group };
  if (v > 0.46 && v < 1.38) {
    const shoulder = v > 1.2 ? Math.sqrt(Math.max(0, 1 - ((v - 1.2) / 0.2) ** 2)) : 1;
    const half = (0.31 + 0.13 * clamp01((v - 0.5) / 0.6)) * (0.45 + 0.55 * shoulder);
    if ((side / half) ** 2.5 + Math.abs(w / 0.25) ** 2.5 < 1) return { color: cloth, group };
  }
  if (v < 0.12 && Math.hypot(side - 0.17, (w - 0.07) * 0.65) < 0.15) return { color: PRINT, group };
  return v < 0.5 && Math.hypot(side - 0.17, w) < 0.135 ? { color: c.legs, group } : null;
};

/** A robot of the same height: a screen for a face, and an antenna. */
const robot = (c: Character, px: number, py: number, pz: number): Paint | null => {
  const u = Math.abs(px - c.x) / c.s;
  const v = (py - 0.5) / c.s;
  const w = (pz - c.z) / c.s;
  const group = c.group;
  if (v < 0 || v > 2.6 || u > 0.75 || Math.abs(w) > 0.42) return null;
  if (Math.hypot(u, v - 2.45, w) < 0.13) return { color: SIGNAL, glow: 0.7, group };
  if (u < 0.06 && Math.abs(w) < 0.06 && v > 2.05) return { color: INK, group };
  if (Math.abs(w) < 0.36 && roundedBox(u, v - 1.68, 0.56, 0.4, 0.1) < 0)
    return { color: w > 0.22 && u < 0.43 && Math.abs(v - 1.68) < 0.27 ? PRINT : c.color, group };
  if (v > 0.36 && v < 1.22 && u < 0.42 && Math.abs(w) < 0.28) return { color: c.color, group };
  if (v <= 0.36 && u > 0.08 && u < 0.4 && Math.abs(w) < 0.24) return { color: INK, group };
  return v > 0.55 && v < 1.12 && u >= 0.42 && u < 0.62 && Math.abs(w) < 0.16 ? { color: INK, group } : null;
};

/** Fine pixels laid on a character, at a height measured in its own units. */
const draw = (
  c: Character,
  face: Face,
  rows: string[],
  [dx, v]: number[],
  size: number,
  color: number,
  group = c.group,
) => {
  const [x, y] = [c.x + dx * c.s, (c.y ?? 0.5) + v * c.s];
  return pixels(rows, [x, y, face(c.group, x, y)], size * c.s, { color, group });
};
const screenFace = (c: Character, face: Face) =>
  [
    ...draw(c, face, ['#..#', '#..#'], [0, 1.76], 0.12, SIGNAL),
    ...draw(c, face, ['#..#', '.##.'], [0, 1.53], 0.075, SIGNAL),
  ].map(pixel => ({ ...pixel, paint: { ...pixel.paint, glow: 0.8 } }));

const FRAMES = ['####.####', '#..###..#', '#..#.#..#', '####.####'];
const features = (c: Person, face: Face) => {
  const at = [0, HEAD + 0.05];
  const [frame, lens] = c.glasses ?? [];
  const eyes =
    frame === undefined
      ? draw(c, face, ['#...#', '#...#'], at, 0.082, PRINT)
      : [
          ...draw(c, face, FRAMES, at, 0.072, frame),
          ...(lens === undefined
            ? [
                ...draw(c, face, ['#....#...', '#....#...'], [0.072, at[1]], 0.072, PAPER),
                ...draw(c, face, ['#....#...', '#....#...'], [0.144, at[1]], 0.072, PRINT),
              ]
            : draw(c, face, ['##...##', '##...##'], at, 0.072, lens)),
        ];
  return [
    ...eyes,
    ...draw(c, face, ['#'], [0, HEAD - 0.08], 0.11, c.skin),
    ...(c.front ?? []).flatMap(([rows, color]) => draw(c, face, rows, [0, 1.3 - rows.length * 0.033], 0.066, color)),
  ];
};
const browsOf = (c: Person, face: Face, rows: string[], group: number) =>
  c.brows === undefined ? [] : draw(c, face, rows, [0, HEAD + 0.22], 0.066, c.brows, group);
/** One brow up and a flat mouth, until they are won over. */
const unsure = (c: Person, face: Face, group: number) => [
  ...browsOf(c, face, ['###....', '.......', '....###'], group),
  ...draw(c, face, ['####'], [0, HEAD - 0.25], 0.062, c.beard === undefined ? PRINT : ROSE, group),
];
const pleased = (c: Person, face: Face, group: number) => [
  ...browsOf(c, face, ['.##.##.', '#.....#'], group),
  ...draw(c, face, ['#######', '.#####.'], [0, HEAD - 0.24], 0.06, PAPER, group),
  ...draw(c, face, ['.###.'], [0, HEAD - 0.35], 0.06, ROSE, group),
];

/** Me: the hair, the brows, the mustache, and the plaid jacket over a navy shirt. */
const ME_LOOK = {
  color: CHARCOAL,
  plaid: true,
  skin: SKIN_LIGHT,
  hair: BROWN,
  style: 'swept' as const,
  legs: DENIM,
  head: [0.37, 0.55] as [number, number],
};
const trevor = (c: Person, face: Face) => [
  ...features(c, face),
  ...draw(c, face, ['..##...##..', '####...####'], [0, HEAD + 0.215], 0.054, BROWN),
  /* Thick, squared off above the lip, and no wider than the smile under it. */
  ...draw(c, face, ['.#######.', '#########', '#########'], [0, HEAD - 0.2], 0.053, BROWN - 0.07),
  ...draw(c, face, ['#######'], [0, HEAD - 0.305], 0.05, PAPER),
  ...draw(c, face, ['.###.'], [0, HEAD - 0.355], 0.05, ROSE),
  /* The shirt, its collar and its buttons. */
  ...draw(
    c,
    face,
    ['###.###', '#######', '.#####.', '.##.##.', '.#####.', '.##.##.', '.#####.', '.##.##.'],
    [0, 1.0],
    0.066,
    NAVY,
  ),
  ...draw(c, face, ['#', '.', '#', '.', '#'], [0, 0.967], 0.066, GRAY),
];

/** The people in the room. */
const CURLY = {
  color: RUST,
  skin: SKIN_DEEP,
  hair: BLACK,
  style: 'curly' as const,
  brows: BLACK,
  legs: NAVY,
  glasses: [AMBER] as [number],
  front: [[['#####', '#####', '.###.', '.###.', '.###.', '.###.'], GRAY]] as [string[], number][],
};
const SCARF = {
  color: DENIM,
  skin: SKIN_TAN,
  hair: SIGNAL,
  style: 'scarf' as const,
  brows: BROWN,
  legs: NAVY,
};
const WAVES = {
  color: CHARCOAL,
  skin: SKIN_LIGHT,
  hair: BLONDE,
  style: 'long' as const,
  brows: BLONDE + 0.4,
  legs: NAVY,
  front: [[['#####', '#####', '.###.', '.###.', '.###.', '.###.'], GRAY]] as [string[], number][],
};
const POINTER = {
  color: BURGUNDY,
  skin: SKIN_LIGHT,
  hair: BROWN,
  style: 'bald' as const,
  legs: NAVY,
  glasses: [CHARCOAL] as [number],
  front: [
    [['###', '###', '###', '###', '###', '###', '###'], CHARCOAL],
    [['#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#'], PRINT],
  ] as [string[], number][],
};
const BEARD = {
  color: NAVY,
  skin: SKIN_LIGHT + 0.25,
  hair: BLACK,
  style: 'short' as const,
  beard: BLACK,
  legs: CHARCOAL,
  glasses: [CHARCOAL] as [number],
  mug: true,
};
const CAP = {
  color: CHARCOAL,
  skin: SKIN_TAN,
  hair: BLACK,
  style: 'cap' as const,
  legs: DENIM,
  glasses: [AMBER, BURGUNDY + 0.15] as [number, number],
  front: [[['#####', '.###.', '.###.', '.###.', '.###.', '.###.'], PAPER]] as [string[], number][],
};
const LEFT: Point = [-0.42, 1.2, 0];
const RIGHT: Point = [0.42, 1.2, 0];
/** Arms in mid-step. */
const STRIDE: Point[][] = [
  [LEFT, [-0.54, 0.88, 0.1], [-0.5, 0.72, 0.36]],
  [RIGHT, [0.56, 0.9, -0.08], [0.56, 0.62, -0.1]],
];

/**
 * The seesaw. A and B sit at either end until readers pile up on B's side. The
 * shader tips everything that rides on the plank, and leaves A in the air.
 */
export const SEESAW = { pivot: [0, 1.5, 0], tilt: 0.26 };
const A_BODY = 31;
const A_CALM = 32;
const A_SHOCK = 33;
const PLANK = 34;
const B_CALM = 35;
const B_HAPPY = 36;
const READER = 37;
const B_BODY = 38;
const A_AT = [-1.55, 1.62];
const B_AT = [1.2, 1.62];
const READER_SIZE = 0.36;
/** Where each reader lands: two for A, and the rest for B. */
const READERS = [
  [-2.62, 0],
  [-2.62, 1],
  ...Array.from({ length: 5 }, (_, row) => [
    [2.26, row],
    [2.66, row],
  ]).flat(),
];

const seesaw: Solid = {
  turns: true,
  min: [-3, 0.4, -0.8],
  max: [3, 5.4, 0.8],
  at: (x, y, z) => {
    if (y < 1.4 && Math.abs(z) < 0.42 && Math.abs(x) < 0.16 + (1.4 - y) * 0.75) return { color: AMBER };
    if (Math.abs(x) < 2.92 && y >= 1.4 && y < 1.62 && Math.abs(z) < 0.5) return { color: INK, group: PLANK };
    if (Math.abs(z) > 0.34) return null;
    /* Both letters are solid, so there is room for a face. */
    const u = x - A_AT[0];
    const v = y - A_AT[1];
    if (v > 0 && v < 2.35) {
      const half = 0.24 + (2.35 - v) * 0.31;
      const notch = v < 0.5 && Math.abs(u) < 0.34 - v * 0.2;
      if (Math.abs(u) < half && !notch) return { color: ACCENT, group: A_BODY };
    }
    const m = x - B_AT[0];
    const n = y - B_AT[1];
    if (m > -0.75 && n > 0 && n < 2.35) {
      const bowl = (cy: number, r: number, reach: number) => Math.hypot(Math.max(m - reach, 0), n - cy) < r;
      if (bowl(1.74, 0.61, -0.02) || bowl(0.65, 0.65, 0.08)) return { color: SIGNAL, group: B_BODY };
    }
    return null;
  },
  loose: face => {
    const look = ([cx, cy]: number[], group: number) => {
      const front = face(group, cx, cy);
      return [-0.21, 0.21].flatMap(dx => [
        { x: cx + dx, y: cy, z: front, size: 0.32, paint: { color: PAPER, glow: 0.3, group } },
        { x: cx + dx + 0.03, y: cy - 0.02, z: front + 0.12, size: 0.15, paint: { color: PRINT, group } },
      ]);
    };
    const mouth = (rows: string[], [cx, cy]: number[], body: number, group: number) =>
      pixels(rows, [cx, cy, face(body, cx, cy)], 0.1, { color: PRINT, group });
    const aEyes = [A_AT[0], A_AT[1] + 1.42];
    const aMouth = [A_AT[0], A_AT[1] + 0.92];
    const bEyes = [B_AT[0] - 0.1, B_AT[1] + 1.72];
    const bMouth = [B_AT[0] - 0.05, B_AT[1] + 0.84];
    return [
      ...look(aEyes, A_BODY),
      ...look(bEyes, B_BODY),
      ...mouth(['####'], aMouth, A_BODY, A_CALM),
      ...mouth(['.##.', '####', '####', '.##.'], aMouth, A_BODY, A_SHOCK),
      ...mouth(['####'], bMouth, B_BODY, B_CALM),
      ...mouth(['#######', '.#####.', '..###..'], bMouth, B_BODY, B_HAPPY),
      ...READERS.flatMap(([x, row], i) => {
        const y = 1.62 + READER_SIZE * (row + 0.5);
        const color = [SKY, ROSE, AMBER, PAPER][i % 4];
        return [
          { x, y, z: 0.1, size: READER_SIZE * 0.96, paint: { color, group: READER } },
          ...[-0.07, 0.07].map(dx => ({
            x: x + dx,
            y: y + 0.03,
            z: 0.1 + READER_SIZE / 2,
            size: 0.07,
            paint: { color: PRINT, group: READER },
          })),
        ];
      }),
    ];
  },
};

/**
 * The pitch. Tens say what a block belongs to (a body, arms down, arms up, a flat
 * mouth, a smile) and ones say whose it is, so the shader can win them over in turn.
 */
const ME = 90;
const TYPED = 80;
const PRESENTER: Person = {
  ...ME_LOOK,
  x: -2.28,
  z: 0.9,
  s: 1.27,
  group: ME,
  arms: [
    [LEFT, [-0.64, 0.92, 0], [-0.38, 0.72, 0.2]],
    [RIGHT, [0.66, 1.42, 0.05], [0.74, 1.95, 0.05]],
  ],
};
const HIPS: Point[][] = [
  [LEFT, [-0.68, 0.94, 0], [-0.4, 0.7, 0.1]],
  [RIGHT, [0.68, 0.94, 0], [0.4, 0.7, 0.1]],
];
const CROSSED: Point[][] = [
  [LEFT, [-0.5, 0.86, 0.16], [0.2, 0.98, 0.38]],
  [RIGHT, [0.5, 0.82, 0.16], [-0.2, 0.84, 0.4]],
];
const FRONT_ROW = { z: 1.3, s: 0.86 };
const RISER = { x: [-0.5, 3.2], y: 1.42, z: [-0.4, 0.62] };
const BACK_ROW = { y: RISER.y, z: 0.1, s: 0.86 };
/** Each takes some convincing, and each shows it in their own way. */
const SEATS: Omit<Person, 'group'>[] = [
  {
    ...SCARF,
    ...FRONT_ROW,
    x: -0.66,
    /* Chin in hand, then a round of applause. */
    arms: [
      [LEFT, [-0.5, 0.84, 0.16], [0.1, 0.84, 0.36]],
      [RIGHT, [0.5, 0.84, 0.3], [0.2, 1.36, 0.46]],
    ],
    raised: [
      [LEFT, [-0.46, 0.9, 0.24], [-0.1, 1.08, 0.46]],
      [RIGHT, [0.46, 0.9, 0.24], [0.1, 1.08, 0.46]],
    ],
  },
  {
    ...CURLY,
    ...BACK_ROW,
    x: 0.04,
    arms: CROSSED,
    raised: [
      [LEFT, [-0.66, 1.5, 0], [-0.7, 2.1, 0]],
      [RIGHT, [0.66, 1.5, 0], [0.7, 2.1, 0]],
    ],
  },
  {
    ...WAVES,
    ...FRONT_ROW,
    x: 0.72,
    arms: HIPS,
    raised: [HIPS[0], [RIGHT, [0.66, 1.3, 0.2], [0.62, 1.9, 0.3]]],
  },
  {
    ...POINTER,
    ...BACK_ROW,
    x: 1.42,
    /* Thinking it over, then pointing at the sky. */
    arms: [
      [LEFT, [-0.5, 0.84, 0.16], [0.1, 0.84, 0.36]],
      [RIGHT, [0.5, 0.84, 0.3], [0.2, 1.3, 0.46]],
    ],
    raised: [[LEFT, [-0.62, 1.55, 0], [-0.56, 2.45, 0]], HIPS[1]],
  },
  {
    ...CAP,
    ...FRONT_ROW,
    x: 2.1,
    arms: CROSSED,
    raised: [HIPS[0], [RIGHT, [0.7, 1.36, 0.1], [0.7, 1.96, 0.2]]],
  },
  {
    ...BEARD,
    ...BACK_ROW,
    x: 2.78,
    /* A coffee that has gone cold, until there is something to toast. */
    arms: [HIPS[0], [RIGHT, [0.52, 0.84, 0.14], [0.26, 1.0, 0.36]]],
    raised: [HIPS[0], [RIGHT, [0.68, 1.46, 0.05], [0.66, 2.0, 0.1]]],
  },
];
const ROOM: Person[] = SEATS.map((member, i) => ({
  ...member,
  group: 31 + i,
  armsGroup: 41 + i,
  raisedGroup: 51 + i,
}));
const SHIP_IT = [
  '#......###.#.#.#.###...#.###',
  '.#.....#...#.#.#.#.#...#..#.',
  '..#....###.###.#.###...#..#.',
  '.#.......#.#.#.#.#.....#..#.',
  '#......###.#.#.#.#.....#..#.',
];

const pitch: Solid = {
  min: [-3.1, 0.4, -1],
  max: [3.5, 5.4, 2.0],
  at: (x, y, z) => {
    const u = x - 0.62;
    const v = y - 4.06;
    if (z > -0.7 && z < -0.45 && roundedBox(u, v, 2.44, 1.22, 0.16) < 0) {
      const glass = Math.abs(u) < 2.3 && v < 0.8 && v > -1.08;
      return { color: glass ? PRINT : INK, group: glass ? TYPED + 1 : 0, snug: glass };
    }
    if (x > RISER.x[0] && x < RISER.x[1] && y > 0.5 && y < RISER.y && z > RISER.z[0] && z < RISER.z[1])
      return { color: INK, group: 0 };
    const me = person(PRESENTER, x, y, z);
    if (me) return me;
    for (const member of ROOM) {
      const paint = person(member, x, y, z);
      if (paint) return paint;
    }
    return null;
  },
  loose: face => {
    const glass = face(TYPED + 1, 0.62, 3.9);
    return [
      ...trevor(PRESENTER, face),
      ...[ROSE, AMBER, SIGNAL].map((color, i) => ({
        x: -1.5 + i * 0.3,
        y: 5.07,
        z: face(0, -1.5, 5.07),
        size: 0.18,
        paint: { color, glow: 0.4 },
      })),
      ...ROOM.flatMap(member => [
        ...features(member, face),
        ...unsure(member, face, member.group + 30),
        ...pleased(member, face, member.group + 40),
      ]),
      ...pixels(SHIP_IT, [0.62, 4.3, glass], 0.145, { color: PAPER, glow: 0.7, group: TYPED }).map(pixel =>
        pixel.x < -0.95 ? { ...pixel, paint: { color: CORAL, glow: 0.8 } } : pixel,
      ),
    ];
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
const ICONS = [
  ['.#.#.', '#####', '#####', '.###.', '..#..'],
  ['..#..', '..#..', '#####', '..#..', '..#..'],
  ['...##', '..###', '.###.', '###..', '##...'],
  ['..#..', '.###.', '#####', '#####', '.###.'],
];
const TILE = 41;
const PUZZLE_ROBOT = 60;
const TILE_PITCH = 1.1;
const tileAt = (row: number, col: number) => [-0.55 + (col - 1.5) * TILE_PITCH, 3.05 + (row - 1.5) * TILE_PITCH];

/** How far each tile slides to join its group, which ends up as a row of its own. */
export const TILE_MOVES = BOARD.flatMap((tiles, row) =>
  tiles.map((group, col) => {
    const before = BOARD.slice(0, row)
      .flat()
      .filter(other => other === group).length;
    const [x, y] = tileAt(row, col);
    const [toX, toY] = tileAt(4 - group, before);
    return [toX - x, toY - y, group - 1];
  }),
);
const SUPERVISOR: Character = { x: 2.3, z: 1.1, s: 1.05, color: CORAL, group: PUZZLE_ROBOT };

const board: Solid = {
  min: [-3, 0.4, -0.4],
  max: [3.1, 5.4, 1.6],
  at: (x, y, z) => {
    const helper = robot(SUPERVISOR, x, y, z);
    if (helper) return helper;
    if (Math.abs(z) > 0.24) return null;
    const col = Math.floor((x + 0.55) / TILE_PITCH + 2);
    const row = Math.floor((y - 3.05) / TILE_PITCH + 2);
    if (col < 0 || col > 3 || row < 0 || row > 3) return null;
    const [cx, cy] = tileAt(row, col);
    if (roundedBox(x - cx, y - cy, 0.49, 0.49, 0.1) > 0) return null;
    return { color: GROUP_COLOR[BOARD[row][col]], group: TILE + row * 4 + col };
  },
  loose: face => [
    ...screenFace(SUPERVISOR, face),
    ...BOARD.flatMap((tiles, row) =>
      tiles.flatMap((group, col) => {
        const [x, y] = tileAt(row, col);
        const tile = TILE + row * 4 + col;
        return pixels(ICONS[group - 1], [x, y, face(tile, x, y)], 0.125, { color: PAPER, glow: 0.45, group: tile });
      }),
    ),
  ],
};

/** The parade that ends the story: me with the flag, then people and agents in turn. */
const FLAG = 31.25;
/** The mark again, on the flag. */
const FLAG_T = ['#######', '#######', '..##...', '..##...', '..##...', '..##...'];
const LEADER: Person = {
  ...ME_LOOK,
  x: 1.45,
  z: 1.1,
  s: 1.38,
  group: 31,
  arms: [
    [LEFT, [-0.72, 1.36, 0.05], [-0.8, 1.86, 0.1]],
    [RIGHT, [0.66, 0.96, 0.08], [0.83, 1.4, 0]],
  ],
};
const AGENTS: Character[] = [
  { x: 0.1, z: 0.1, s: 1.0, color: CORAL, group: 32 },
  { x: -1.75, z: -1.3, s: 0.96, color: CORAL, group: 34 },
];
const PEOPLE: Person[] = [
  { ...WAVES, x: -0.85, z: -0.6, s: 0.98, group: 33, arms: STRIDE },
  { ...CURLY, x: -2.6, z: -2.0, s: 0.95, group: 35, arms: STRIDE },
];

const parade: Solid = {
  min: [-3.8, 0.4, -2.8],
  max: [3.4, 5.5, 1.8],
  at: (x, y, z) => {
    const group = LEADER.group;
    /* The flag, on a pole in the leader's raised hand. */
    if (Math.hypot(x - 2.62, z - 1.1) < 0.09 && y > 1.6 && y < 5.3) return { color: INK, group };
    if (x < 2.56 && x > 0.95 && y > 4.1 && y < 5.3 && Math.abs(z - 1.1) < 0.1)
      return { color: ACCENT + 0.15, glow: 0.1, group: FLAG, snug: true };
    for (const walker of [LEADER, ...PEOPLE]) {
      const paint = person(walker, x, y, z);
      if (paint) return paint;
    }
    for (const agent of AGENTS) {
      const paint = robot(agent, x, y, z);
      if (paint) return paint;
    }
    return null;
  },
  loose: face => [
    ...trevor(LEADER, face),
    ...pixels(FLAG_T, [1.66, 4.7, face(FLAG, 1.7, 4.7)], 0.13, { color: PAPER, glow: 0.4, group: FLAG }),
    ...pixels(['###', '###'], [2.05, 4.44, face(FLAG, 1.7, 4.7)], 0.13, { color: SIGNAL, glow: 0.8, group: FLAG }),
    ...AGENTS.flatMap(agent => screenFace(agent, face)),
    ...PEOPLE.flatMap(walker => [...features(walker, face), ...pleased(walker, face, walker.group)]),
  ],
};

const SOLIDS = [mark, helpDesk, scanner, deal, seesaw, pitch, board, parade];

/** Stage 0 is the blocks waiting under the floor, before anything is built. */
export const STAGE_COUNT = SOLIDS.length + 1;

/* A seeded generator, so every visit builds the same sculptures. */
const createRandom = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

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
        /* A part may move off and leave its neighbour showing, so only its own group hides a block. */
        const open = (di: number, dj: number, dk: number) => {
          const beside = cells[at(i + di, j + dj, k + dk)];
          return !beside || beside.group !== paint.group;
        };
        /* The camera stays in front, to the left and a little above, and never sees the other faces. */
        const seen = open(0, 0, 1) || open(-1, 0, 0) || open(0, 1, 0) || (coord(1, j) > 3.7 && open(0, -1, 0));
        const hidden = solid.turns && (open(1, 0, 0) || open(0, -1, 0) || open(0, 0, -1));
        if (seen || hidden) voxels.push({ x: coord(0, i), y: coord(1, j), z: coord(2, k), paint });
      }
  return voxels;
};

const faceOf =
  (voxels: Voxel[], pitch: number): Face =>
  (group, x, y) =>
    voxels.reduce(
      (front, voxel) =>
        (voxel.paint.group ?? 0) === group && Math.abs(voxel.x - x) < pitch && Math.abs(voxel.y - y) < pitch
          ? Math.max(front, voxel.z + pitch / 2)
          : front,
      -Infinity,
    );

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
    const place = solid.loose ?? (() => []);
    const { pitch, voxels } = fit(solid, count - place(() => 0).length);
    voxels.push(...place(faceOf(voxels, pitch)));
    const blocks: Block[] = Array.from({ length: count }, (_, i) => {
      /* Leftover blocks hide at zero size inside a visible one until they are needed. */
      const spare = i >= voxels.length;
      const voxel = spare ? voxels[Math.floor(random() * voxels.length)] : voxels[i];
      const { x, y, z, paint, size = pitch * (paint.snug ? 1.05 : 0.96) } = voxel;
      return {
        x,
        y,
        z,
        size: spare ? 0 : size,
        color: paint.color,
        glow: paint.glow ?? 0,
        group: paint.group ?? 0,
      };
    });
    pack(index + 1, blocks);
  });

  return { rows, targets, traits };
};
