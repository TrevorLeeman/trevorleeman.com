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

/** `snug` closes the seams between blocks, for thin pieces that a light behind would shine through. */
type Paint = { color: number; glow?: number; group?: number; snug?: boolean };
type Solid = {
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

/** The quiz's question and its answer, the arrow, and the middle of the target. */
const QUESTION = 19;
const ANSWERED = 20;
const ARROW = 21;
const BULL = 22;
const QUIZ_CARD = 23;
const TARGET = [0.35, 3.2];
const CARD = [-1.95, 1.5];
/** Which way the arrow came from: a unit vector out of the target. */
export const INBOUND = [0.66, 0.36, 0.66];
const ASKED = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
const TICK = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];

/** An arrow into the middle of the target: shaft, then three vanes at the tail. */
const arrow: Voxel[] = (() => {
  const size = 0.1;
  const length = 2.5;
  const at = (along: number, side: number, up: number): [number, number, number] => [
    TARGET[0] + INBOUND[0] * along + side * INBOUND[2],
    TARGET[1] + INBOUND[1] * along + up,
    0.15 + INBOUND[2] * along - side * INBOUND[0],
  ];
  const block = (along: number, side: number, up: number, color: number): Voxel => {
    const [x, y, z] = at(along, side, up);
    return { x, y, z, size, paint: { color, glow: 0.25, group: ARROW } };
  };
  const shaft = Array.from({ length: Math.round(length / 0.07) }, (_, i) => block(i * 0.07, 0, 0, AMBER));
  const vanes = Array.from({ length: 8 }, (_, i) => i).flatMap(i =>
    [1, 2, 3]
      .filter(out => out <= 1 + i / 2)
      .flatMap(out =>
        [90, 210, 330].map(turn => {
          const angle = (turn * Math.PI) / 180;
          const reach = out * 0.095;
          return block(length - 0.6 + i * 0.09, Math.cos(angle) * reach, Math.sin(angle) * reach, SIGNAL);
        }),
      ),
  );
  return [...shaft, ...vanes];
})();

/** A campaign that hit its targets: the quiz card, and an arrow in the middle of a target on its stand. */
const campaign: Solid = {
  min: [-3.1, 0.4, -1.4],
  max: [2.6, 5.4, 1.5],
  at: (x, y, z) => {
    if (z > 0.95 && z < 1.25 && roundedBox(x - CARD[0], y - CARD[1], 0.92, 0.98, 0.2) < 0)
      return { color: ACCENT, glow: 0.05, group: QUIZ_CARD, snug: true };
    const r = Math.hypot(x - TARGET[0], y - TARGET[1]);
    if (r < 2.05 && Math.abs(z) < 0.2) {
      const ring = Math.floor(r / 0.41);
      if (ring === 0) return { color: SIGNAL, glow: 0.3, group: BULL };
      return { color: ring % 2 ? PAPER : ROSE, snug: true };
    }
    const foot = Math.min(
      segment([x, y, z], [TARGET[0] - 1.0, 2.6, -0.3], [TARGET[0] - 1.45, 0.5, 0.25]),
      segment([x, y, z], [TARGET[0] + 1.0, 2.6, -0.3], [TARGET[0] + 1.45, 0.5, 0.25]),
      segment([x, y, z], [TARGET[0], 3.0, -0.35], [TARGET[0], 0.5, -1.25]),
    );
    return foot < 0.13 ? { color: ACCENT + 0.3 } : null;
  },
  loose: face => {
    const card = [CARD[0], CARD[1], face(QUIZ_CARD, CARD[0], CARD[1])];
    const white = (group: number): Paint => ({ color: PAPER, glow: 0.55, group });
    return [...arrow, ...pixels(ASKED, card, 0.17, white(QUESTION)), ...pixels(TICK, card, 0.17, white(ANSWERED))];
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

const SOLIDS = [mark, helpDesk, scanner, deal, letters, campaign, board, pulse];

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
