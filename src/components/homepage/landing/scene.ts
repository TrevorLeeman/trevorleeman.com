import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  FloatType,
  Fog,
  HalfFloatType,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  PointLight,
  RGBADepthPacking,
  RGBAFormat,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import type { IUniform, Material } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { blockCount } from './loadStages';
import type { Stages } from './loadStages';
import { CREW, HOLD, PALETTE_SIZE, STAGE_COUNT, TEXTURE_WIDTH } from './shapes';
import { WAKE } from './story';
import { BLOCK_PARS, FINISH, FLOOR_PARS } from './shaders';

type Uniforms = Record<string, IUniform>;

type SceneOptions = {
  container: HTMLElement;
  /** Where every block goes in every sculpture. */
  stages: Stages;
  /** A phone or tablet, which gets fewer blocks and smaller shadows. */
  compact: boolean;
  /** Where the visitor is in the story: 0 is the landing, 1 the first chapter, and so on. */
  getPosition: () => number;
  /** Cuts between sculptures instead of rebuilding them. */
  still: boolean;
  /** The first frame is on screen. */
  onReady: () => void;
  /** The crew plugged the big battery in, or pulled the plug again. */
  onPower: (on: boolean) => void;
  /** How far into the story the scene has got, and the stop it shows. */
  onPlace: (place: number, stop: number) => void;
  /** The stop a clicked link leads to, until the page gets there or the visitor takes over. */
  getLeap: () => number | null;
  endLeap: () => void;
  onLost: () => void;
};

/** How the camera frames each stage. The angle never changes, so the room never swings. */
type Shot = {
  reach: number;
  lift: number;
  lookY: number;
  lookX: number;
  shift: number;
  /** Where the copy sits underneath: extra distance and height, for sculptures wider than the rest. */
  stacked: number;
  raise: number;
};

const SCULPTURE: Shot = { reach: 1.04, lift: 1.7, lookY: 2.55, lookX: 0, shift: 0.21, stacked: 1, raise: 0 };
const SHOTS: Shot[] = Array.from({ length: STAGE_COUNT }, () => SCULPTURE);
/* The crew, the help desk, the scanner and its gear, the deal, the seesaw, the pitch, the puzzle and the parade. */
SHOTS[0] = { ...SCULPTURE, reach: 1.14, lookX: -0.42, shift: 0.222, stacked: 1.5, raise: 0.075 };
SHOTS[1] = SHOTS[0];
SHOTS[2] = { ...SCULPTURE, stacked: 1.12, raise: 0.03 };
SHOTS[4] = { ...SCULPTURE, stacked: 1.24, raise: 0.07 };
SHOTS[5] = { ...SCULPTURE, stacked: 1.16, raise: 0.05 };
SHOTS[6] = { ...SCULPTURE, stacked: 1.34, raise: 0.06 };
SHOTS[7] = { ...SCULPTURE, stacked: 1.18, raise: 0.05 };
SHOTS[8] = { ...SCULPTURE, stacked: 1.3, raise: 0.08 };
SHOTS[3] = { ...SCULPTURE, stacked: 1.28, raise: 0.08 };

const ORBIT = -0.34;
const FOV = 30;

/** The `wide` screen in tailwind.config.js, where the copy sits beside the sculpture. */
const SIDE_BY_SIDE = '(min-width: 640px) and (min-aspect-ratio: 1/1)';

/** Seconds for the first build, and for a direct rebuild after a jump. */
const INTRO = 2.4;
const JUMP = 2;
/** A link to anywhere farther than this rebuilds straight into the chapter it names. */
const TOO_FAR = 1.4;
/**
 * The most chapters a second. However hard the page is flung, the scene plays
 * through every chapter on the way, in order. It slows down for each finished
 * sculpture and makes up the time in between, so every one of them registers. The
 * difference is slight, or a long fling would surge and brake its way along.
 */
const topSpeed = (place: number) => 3.9 - 0.9 * Math.cos(place * Math.PI * 2);
/** How tightly the scene keeps up with the page. Higher is closer, and lower is softer. */
const GRIP = 12;
/** How much faster the crew plugs in when the page is about to leave it behind. */
const HURRY = 3;

/** How long the page has to be still, in milliseconds, before the scene finishes what it started. */
const QUIET = 140;
/** A rebuild that has barely begun goes back. Any other carries on the way it was headed. */
const SLIGHT = 0.12;
/** How gently the scene finishes by itself. */
const FINISH_RATE = 4.5;
/**
 * How fast the page makes up for what the scene did by itself, per chapter scrolled.
 * Any higher than one over the longest finish, and scrolling on would play backward.
 */
const MAKE_UP = 1.4;
/** How far the camera eases in and out between chapters, so even a resting scene answers the scroll. */
const DOLLY = 0.02;
/** Share of the way to the next stop that a sculpture stays built, doing whatever it does. */
const restAt = (stop: number) => (stop === 0 ? WAKE : HOLD);

/**
 * Where a scene left at `place` should come to rest: never halfway through a
 * rebuild, and never halfway through a chapter's own little act.
 */
const restFor = (place: number, heading: number, lastStop: number) => {
  const low = Math.min(Math.floor(place), lastStop - 1);
  const [start, end] = [restAt(low), 1 - restAt(low + 1)];
  const through = place - low;
  if (through <= start) return place;
  if (through >= end) return low + 1;
  const built = (through - start) / (end - start);
  return built > (heading > 0 ? SLIGHT : 1 - SLIGHT) ? low + 1 : low + start;
};

/** The most hops a second, and how many the scroll from one chapter to the next is worth. */
const MAX_CADENCE = 2;
const HOPS_PER_STOP = 12;
/** How much faster everything runs at full scroll. */
const WOUND_UP = 0.8;
/** How long the scenes keep busy with nobody around, in milliseconds. */
const DOZE = 60_000;

/** How far into the story counts as having scrolled: a dozen pixels or so. */
const NUDGE = 0.006;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

const frameShot = (from: number, to: number, t: number): Shot => {
  const [a, b, k] = [SHOTS[from], SHOTS[to], smooth(t)];
  return {
    reach: mix(a.reach, b.reach, k),
    lift: mix(a.lift, b.lift, k),
    lookY: mix(a.lookY, b.lookY, k),
    lookX: mix(a.lookX, b.lookX, k),
    shift: mix(a.shift, b.shift, k),
    stacked: mix(a.stacked, b.stacked, k),
    raise: mix(a.raise, b.raise, k),
  };
};

/** Draws one geometry many times; the vertex shader places each copy. */
const repeat = (source: BufferGeometry, count: number) => {
  const geometry = new InstancedBufferGeometry();
  geometry.index = source.index;
  geometry.setAttribute('position', source.getAttribute('position'));
  geometry.setAttribute('normal', source.getAttribute('normal'));
  geometry.instanceCount = count;
  return geometry;
};

/** Teaches a stock material to place blocks, for both the lit and the shadow pass. */
const placeWith = (
  material: Material,
  uniforms: Uniforms,
  glsl: { pars: string; place: string; normal: string; position: string },
  lit: boolean,
) => {
  material.defines = { ...material.defines, STAGES: STAGE_COUNT, TEX_W: TEXTURE_WIDTH };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${glsl.pars}`);
    if (lit) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <beginnormal_vertex>', `${glsl.place}\nvec3 objectNormal = ${glsl.normal};`)
        .replace('#include <begin_vertex>', `vec3 transformed = ${glsl.position};`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying float vGlow;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vTint * vGlow * emissive;');
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `${glsl.place}\nvec3 transformed = ${glsl.position};`,
      );
    }
  };
  material.customProgramCacheKey = () => `${glsl.place}${lit}`;
  return material;
};

const dataTexture = (data: Float32Array, rows: number) => {
  const texture = new DataTexture(data, TEXTURE_WIDTH, rows * STAGE_COUNT, RGBAFormat, FloatType);
  texture.needsUpdate = true;
  return texture;
};

/** A dark room with a few colored softboxes, so the blocks have something to reflect. */
const buildRoom = (dark: boolean) => {
  const room = new Scene();
  room.background = new Color(dark ? 0x070b16 : 0xc9d3e2);
  const box = new BoxGeometry();
  const add = (color: number, power: number, position: [number, number, number], scale: [number, number, number]) => {
    const panel = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    panel.position.set(...position);
    panel.scale.set(...scale);
    room.add(panel);
  };
  if (dark) {
    add(0xffffff, 7, [-3, 9, 4], [6, 0.2, 4]);
    add(0x818cf8, 9, [-10, 3, 1], [0.2, 6, 7]);
    add(0x34d399, 8, [10, 2, -2], [0.2, 5, 6]);
    add(0x93c5fd, 2.5, [0, 3, 11], [9, 3, 0.2]);
  } else {
    add(0xffffff, 5, [-3, 9, 4], [9, 0.2, 7]);
    add(0xc7d2fe, 3, [-10, 3, 1], [0.2, 6, 7]);
    add(0xa7f3d0, 2.4, [10, 2, -2], [0.2, 5, 6]);
    add(0xffffff, 2, [0, 3, 11], [9, 4, 0.2]);
  }
  return {
    room,
    dispose: () => {
      box.dispose();
      room.children.forEach(child => ((child as Mesh).material as Material).dispose());
    },
  };
};

/** Theme tokens live in CSS as `R G B`; the scene reads them so both always agree. */
const readToken = (name: string) => {
  const [r, g, b] = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
  return new Color().setRGB(r / 255, g / 255, b / 255, 'srgb');
};

export const createScene = ({
  container,
  stages,
  compact,
  getPosition,
  still,
  onReady,
  onPower,
  onPlace,
  getLeap,
  endLeap,
  onLost,
}: SceneOptions) => {
  const count = blockCount(compact);
  const sideBySide = window.matchMedia(SIDE_BY_SIDE);

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  container.appendChild(canvas);

  const scene = new Scene();
  const backdrop = new Color();
  scene.background = backdrop;
  const fog = new Fog(0x000000, 10, 40);
  scene.fog = fog;
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 120);

  const targets = dataTexture(stages.targets, stages.rows);
  const traits = dataTexture(stages.traits, stages.rows);
  const palette = Array.from({ length: PALETTE_SIZE }, () => new Color());

  const grid = compact ? new Vector3(44, 76, 0.6) : new Vector3(100, 70, 0.5);
  const uniforms = {
    uFrom: { value: 0 },
    uTo: { value: 1 },
    uMix: { value: 0 },
    uLocal: { value: 0 },
    uHop: { value: new Vector2(0, 0) },
    uWake: { value: new Vector3(0, 0, 99) },
    uIdle: { value: new Vector2(0, 0) },
    uShock: { value: new Vector3(0, 0, -1) },
    uPalette: { value: palette },
    uTargets: { value: targets },
    uTraits: { value: traits },
    uRows: { value: stages.rows },
    uPointer: { value: new Vector4(0, -50, 0, 0) },
    uGrid: { value: grid },
    uTouch: { value: new Vector3(0, 0, 0) },
  };

  const cube = new RoundedBoxGeometry(1, 1, 1, 1, 0.12);
  const blockGlsl = {
    pars: BLOCK_PARS,
    place: 'placeBlock();',
    normal: 'gSpin * normal',
    position: 'gSpin * (position * gSize) + gPlace',
  };
  const blockMaterial = new MeshStandardMaterial({ roughness: 0.32, metalness: 0.15, emissive: 0xffffff });
  const blocks = new Mesh(repeat(cube, count), placeWith(blockMaterial, uniforms, blockGlsl, true));
  blocks.customDepthMaterial = placeWith(
    new MeshDepthMaterial({ depthPacking: RGBADepthPacking }),
    uniforms,
    blockGlsl,
    false,
  );
  blocks.castShadow = true;
  blocks.receiveShadow = true;
  blocks.frustumCulled = false;
  scene.add(blocks);

  const slab = new BoxGeometry(grid.z * 0.94, 1.5, grid.z * 0.94);
  const floorMaterial = new MeshStandardMaterial({ roughness: 0.38, metalness: 0.3, emissive: 0xffffff });
  const floor = new Mesh(
    repeat(slab, grid.x * grid.y),
    placeWith(
      floorMaterial,
      uniforms,
      { pars: FLOOR_PARS, place: 'placeTile();', normal: 'normal', position: 'position + gPlace' },
      true,
    ),
  );
  floor.receiveShadow = true;
  floor.frustumCulled = false;
  scene.add(floor);

  const key = new DirectionalLight(0xffffff, 1);
  key.position.set(-5, 11, 7);
  key.target.position.set(0, 2, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 8, bottom: -7, near: 1, far: 30 });
  key.shadow.normalBias = 0.04;
  key.shadow.radius = 5;
  const accentLight = new PointLight(0xffffff, 0, 24, 1.6);
  accentLight.position.set(-8.5, 6, -6);
  const signalLight = new PointLight(0xffffff, 0, 24, 1.6);
  signalLight.position.set(5.5, 5.5, -4);
  scene.add(key, key.target, accentLight, signalLight);

  const composer = new EffectComposer(
    renderer,
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: compact ? 2 : 4 }),
  );
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.28, 0.6, 0.8);
  const finish = new ShaderPass(FINISH);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(finish);

  const pmrem = new PMREMGenerator(renderer);
  let environment: WebGLRenderTarget | null = null;

  const applyTheme = () => {
    const dark = document.documentElement.classList.contains('dark');
    backdrop.copy(readToken('--color-canvas'));
    fog.color.copy(backdrop);
    const accent = readToken('--color-accent');
    const signal = readToken('--color-signal');
    palette[0].set(dark ? 0x1b2745 : 0xdbe3ee);
    palette[1].copy(accent);
    palette[2].copy(signal);
    if (!dark) palette[2].set(0x10b981);
    palette[3].set(dark ? 0xfbbf24 : 0xf59e0b);
    palette[4].set(dark ? 0xfb7185 : 0xf43f5e);
    palette[5].set(dark ? 0xdbe4f3 : 0x1e293b);
    palette[6].set(dark ? 0x38bdf8 : 0x0ea5e9);
    palette[7].set(dark ? 0xdbe4f3 : 0xf8fafc);
    palette[8].set(0x0b1120);
    /* Skin, hair and clothes, which are the same in both themes but for the darkest. */
    const ink = dark ? [0x2a2230, 0x2f4280, 0x454d60] : [0x1d1820, 0x22305c, 0x343b4a];
    [0xe3a684, 0xc08a62, 0x7a482f, 0x5b3520, ink[0], 0xb4b8c2, ink[1], 0xc4c8d0, 0x4a6bb5, ink[2]].forEach((color, i) =>
      palette[9 + i].set(color),
    );
    /* Blond, chestnut, camel, ivory, teal, onyx, orange, crimson, plum, marigold and olive. */
    [
      0xd9b067,
      0x6f4023,
      0xb98657,
      dark ? 0xe9dfcf : 0xe2d3bb,
      0x1f8f88,
      dark ? 0x2b3144 : 0x191c26,
      0xe0662b,
      0xb4243c,
      0x6f3fa8,
      0xe5a82e,
      0x76803a,
    ].forEach((color, i) => palette[19 + i].set(color));

    environment?.dispose();
    const { room, dispose } = buildRoom(dark);
    environment = pmrem.fromScene(room, 0.03);
    dispose();
    scene.environment = environment.texture;
    scene.environmentIntensity = dark ? 0.6 : 0.85;

    key.intensity = dark ? 1.9 : 1.7;
    accentLight.color.copy(accent);
    accentLight.intensity = dark ? 100 : 14;
    signalLight.color.copy(signal);
    signalLight.intensity = dark ? 60 : 8;
    blockMaterial.emissive.setScalar(dark ? 1 : 0.35);
    floorMaterial.emissive.setScalar(dark ? 1 : 0.3);
    bloom.enabled = dark;
    (finish.uniforms.uKnee as IUniform).value = dark ? 0.6 : 0.95;
  };

  let width = 1;
  let height = 1;
  let ratio = Math.min(window.devicePixelRatio, compact ? 1.5 : 1.75);
  const resize = () => {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    camera.aspect = width / height;
  };

  const placeCamera = () => {
    const [from, to, t] = [uniforms.uFrom.value, uniforms.uTo.value, uniforms.uMix.value];
    const shot = frameShot(from, to, t);
    const tall = !sideBySide.matches;
    /* Stacked layouts fit the sculpture to the width, or to just under half the
       height when that is tighter, and lift it above the copy. */
    const short = height < 640;
    const view = 2 * Math.tan((FOV * Math.PI) / 360);
    const base = tall ? Math.max(5.7 / (view * camera.aspect), 5 / (view * (short ? 0.33 : 0.46))) : 13.4;
    /* A short screen is already zoomed out and lifted, so it needs less of each shot's own. */
    const stacked = short ? 1 + (shot.stacked - 1) * 0.5 : shot.stacked;
    const raise = short ? shot.raise * 0.2 : shot.raise;
    const ease = 1 - DOLLY * Math.sin(at * Math.PI * 2);
    const reach = base * ease * (tall ? stacked : shot.reach * Math.max(1, 1.72 / camera.aspect));
    camera.position.set(shot.lookX + Math.sin(ORBIT) * reach, shot.lookY + shot.lift, Math.cos(ORBIT) * reach);
    camera.lookAt(shot.lookX, shot.lookY, 0);
    const offsetX = tall ? 0 : -shot.shift * width;
    const offsetY = tall ? height * ((short ? 0.28 : 0.2) + raise) : 0;
    camera.setViewOffset(width, height, offsetX, offsetY, width, height);
    camera.updateMatrixWorld();
    fog.near = reach * 1.02;
    fog.far = reach + 21;
  };

  /* Pointer: the spot on the sculpture and on the floor that it is over. */
  const pointer = { x: 0, y: 0, inside: false };
  const raycaster = new Raycaster();
  const facing = new Plane();
  const ground = new Plane(new Vector3(0, 1, 0), 0);
  const center = new Vector3(0, 2.8, 0);
  const normal = new Vector3();
  const face = new Vector3();
  const hit = new Vector3();
  const track = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = 1 - ((event.clientY - rect.top) / rect.height) * 2;
    wake();
    pointer.inside = event.pointerType === 'mouse' && Math.abs(pointer.x) <= 1 && Math.abs(pointer.y) <= 1;
  };
  const leave = () => {
    wake();
    pointer.inside = false;
  };
  const strike = (event: PointerEvent) => {
    if ((event.target as Element).closest('a, button, p, h1, h2')) return;
    track(event);
    raycaster.setFromCamera(new Vector2(pointer.x, pointer.y), camera);
    if (raycaster.ray.intersectPlane(ground, hit) && hit.length() < 14) uniforms.uShock.value.set(hit.x, hit.z, 0);
    else uniforms.uShock.value.set(0, 0, 0);
  };
  /** Eases toward the pointer and says whether it still has somewhere to go. */
  const followPointer = (dt: number) => {
    const spot = uniforms.uPointer.value;
    const touch = uniforms.uTouch.value;
    const wantedStrength = pointer.inside ? 1 : 0;
    const strength = 1 - Math.exp(-dt * 3.5);
    const travel = spot.w < 0.01 ? 1 : 1 - Math.exp(-dt * 7);
    let left = Math.abs(wantedStrength - spot.w);
    spot.w += (wantedStrength - spot.w) * strength;
    touch.z = spot.w;
    if (!pointer.inside) return left > 0.004;

    raycaster.setFromCamera(new Vector2(pointer.x, pointer.y), camera);
    /* Just in front of the center, where the visible face of a sculpture is. */
    normal.copy(camera.position).sub(center).normalize();
    facing.setFromNormalAndCoplanarPoint(normal, face.copy(center).addScaledVector(normal, 0.9));
    if (raycaster.ray.intersectPlane(facing, hit)) {
      left = Math.max(left, Math.hypot(hit.x - spot.x, hit.y - spot.y, hit.z - spot.z));
      spot.x += (hit.x - spot.x) * travel;
      spot.y += (hit.y - spot.y) * travel;
      spot.z += (hit.z - spot.z) * travel;
    }
    if (raycaster.ray.intersectPlane(ground, hit)) {
      touch.x += (hit.x - touch.x) * travel;
      touch.y += (hit.z - touch.y) * travel;
    }
    return left > 0.004;
  };

  let frame = 0;
  let awakeUntil = 0;
  let last = 0;
  let ready = false;
  let visible = true;
  let slow = 0;
  let sampled = 0;
  let lively = true;
  let touched = performance.now();
  /* When the page last moved. */
  let rolled = 0;

  /* If the machine cannot keep up, trade resolution first and then the bloom. That
     costs a frame of its own, so it waits for the page to be still. */
  const watchPace = (now: number, dt: number) => {
    sampled += 1;
    if (sampled < 30) return;
    slow = mix(slow, dt, 0.06);
    if (slow < 1 / 38 || sampled < 90 || now - rolled < QUIET * 2) return;
    if (ratio > 0.8) {
      ratio = Math.max(0.75, ratio * 0.78);
      resize();
    } else {
      bloom.enabled = false;
      lively = false;
    }
    sampled = 0;
    slow = 0;
  };

  const draw = () => {
    placeCamera();
    composer.render();
    if (ready) return;
    ready = true;
    onReady();
  };

  /* `at` is where the scene is in the story. It follows the scroll on a
     critically damped spring, which has no jolt at either end, so a notchy
     mouse wheel and a trackpad feel the same. */
  const lastStop = STAGE_COUNT - 2;
  let at = Math.min(lastStop, getPosition());
  /* The scene may run ahead of the page, or hang back, to finish a rebuild the page
     stopped in the middle of. The page itself never moves for it. */
  let page = at;
  let heading = 1;
  let lead = 0;
  let leadTo = 0;
  let before = at;
  let speed = 0;
  /* The page went past the scene since it last drew. */
  let unseen = false;
  let intro = still || at > 0.02 ? 1 : 0;
  let jump: { from: number; to: number; age: number } | null = null;

  const show = (from: number, to: number, t: number, local: number) => {
    uniforms.uFrom.value = from;
    uniforms.uTo.value = to;
    uniforms.uMix.value = t;
    uniforms.uLocal.value = local;
  };

  const spring = (goal: number, dt: number) => {
    const omega = GRIP;
    const from = at;
    const gap = at - goal;
    const pull = (speed + omega * gap) * dt;
    const decay = Math.exp(-omega * dt);
    speed = (speed - omega * pull) * decay;
    at = goal + (gap + pull) * decay;
    const most = topSpeed(from);
    if (Math.abs(at - from) > most * dt) {
      speed = Math.sign(at - from) * most;
      at = from + speed * dt;
    }
    if (Math.abs(at - goal) > 0.0004 || Math.abs(speed) > 0.002) return true;
    at = goal;
    speed = 0;
    return false;
  };

  const showPosition = () => {
    const low = Math.min(Math.floor(at), lastStop - 1);
    const through = at - low;
    show(low + 1, low + 2, clamp01((through - restAt(low)) / (1 - restAt(low) - restAt(low + 1))), at - Math.round(at));
    onPlace(at, Math.round(at));
  };

  /* The first touch of the scroll plugs the big one in, and going back to the top
     pulls the plug again. Both run on their own clock, so one flick of the wheel is enough. */
  let powered = false;
  let told = false;
  const tell = (on: boolean) => {
    if (on !== told) onPower(on);
    told = on;
  };
  const power = (dt: number) => {
    const wakeful = uniforms.uWake.value;
    const { plugged, awake } = CREW.beats;
    const place = getPosition();
    if (powered && place < NUDGE / 2) {
      powered = false;
      /* Everything is in place by now, so there is no more than this to undo. */
      wakeful.x = Math.min(wakeful.x, awake + 0.2);
    } else if (!powered) powered = intro >= 1 && !jump && at < 0.6 && place > NUDGE;

    const before = wakeful.x;
    const hurry = 1 + HURRY * smooth(clamp01(place / WAKE));
    wakeful.x = powered ? Math.min(10, before + dt * hurry) : Math.max(0, before - dt);
    wakeful.y = smooth(clamp01((wakeful.x - awake + 0.1) / 0.2));
    wakeful.z = Math.min(99, wakeful.z + dt);
    tell(wakeful.y > 0.5);
    if (before < plugged && wakeful.x >= plugged) {
      wakeful.z = 0;
      uniforms.uShock.value.set(0.66, 0.42, 0);
    }
    return wakeful.x !== before;
  };

  /** Works out where the scene belongs for where the page is, and how long ago it stopped. */
  const follow = (now: number, dt: number) => {
    const place = Math.min(lastStop, getPosition());
    const moved = place - page;
    page = place;
    if (getLeap() !== null || jump || unseen || place < NUDGE) lead = leadTo = 0;
    else if (moved) {
      heading = Math.sign(moved);
      lead *= Math.exp(-Math.abs(moved) * MAKE_UP);
      leadTo = lead;
    } else if (now - rolled > QUIET) leadTo = restFor(place + lead, heading, lastStop) - place;
    lead += (leadTo - lead) * (1 - Math.exp(-dt * FINISH_RATE));
    if (Math.abs(leadTo - lead) < 0.0005) lead = leadTo;
    return Math.min(lastStop, Math.max(0, place + lead));
  };

  /** Moves the story along by one frame and says whether it is still moving. */
  const advance = (now: number, dt: number) => {
    let goal = follow(now, dt);

    if (intro < 1) {
      if (goal < 0.02) {
        intro = Math.min(1, intro + dt / INTRO);
        show(0, 1, 1 - (1 - intro) ** 1.7, 0);
        return true;
      }
      intro = Math.min(1, intro + (dt / INTRO) * 4);
      show(0, 1, 1 - (1 - intro) ** 1.7, 0);
      return true;
    }
    if (jump) {
      jump.age += dt / JUMP;
      const age = clamp01(jump.age);
      show(jump.from + 1, jump.to + 1, age, 0);
      onPlace(mix(jump.from, jump.to, smooth(age)), age > 0.25 ? jump.to : jump.from);
      if (age < 1) return true;
      at = jump.to;
      before = at;
      speed = 0;
      jump = null;
      return true;
    }
    /* Nobody saw the scene while the page was past it, so there is nothing to play through. */
    if (unseen) {
      if (getLeap() === null) at = goal;
      before = at;
      speed = 0;
      unseen = false;
    }
    /* A link can cross the whole story in a moment. Finish this sculpture, then
       rebuild straight into the one the link names, and stay there until the page
       arrives. Scrolling never does this. */
    const leap = getLeap();
    if (leap !== null && Math.abs(leap - at) > TOO_FAR) {
      if (!spring(Math.round(at), dt)) jump = { from: Math.round(at), to: Math.min(lastStop, leap), age: 0 };
      showPosition();
      return true;
    }
    if (leap !== null) {
      if (Math.abs(goal - leap) < 0.02) endLeap();
      goal = Math.min(lastStop, leap);
    }
    /* A hard flick holds here until the big one wakes, which by then is a moment away. */
    if (powered && at <= WAKE && uniforms.uWake.value.x < CREW.beats.done) goal = Math.min(goal, WAKE);
    const moving = spring(goal, dt);
    showPosition();
    return moving || lead !== leadTo;
  };

  /* Hops follow the scroll up to a comfortable pace and never beyond it, however
     fast it goes. They settle when it stops, so nobody is left in mid-air. */
  const keepBeat = (dt: number) => {
    const hop = uniforms.uHop.value;
    const pace = Math.min(MAX_CADENCE, (Math.abs(at - before) * HOPS_PER_STOP) / dt);
    before = at;
    hop.x = (hop.x + pace * dt) % 1;
    hop.y += (Math.min(1, (pace / MAX_CADENCE) * 1.5) - hop.y) * (1 - Math.exp(-dt * 7));
    if (hop.y > 0.004) return true;
    hop.y = 0;
    return false;
  };

  /* Every scene keeps busy while it is up, and the scroll winds it up: the clock runs
     faster for as long as the page is moving. It all dozes off when nobody has scrolled
     or moved the mouse for a while, so a forgotten tab costs nothing. */
  const passTime = (now: number, dt: number) => {
    const idle = uniforms.uIdle.value;
    const wantedStrength = lively && intro >= 1 && !jump && now - touched < DOZE ? 1 : 0;
    idle.y += (wantedStrength - idle.y) * (1 - Math.exp(-dt * 1.8));
    if (!wantedStrength && idle.y < 0.004) {
      idle.y = 0;
      return false;
    }
    idle.x += dt * (1 + uniforms.uHop.value.y * WOUND_UP);
    return true;
  };

  /* Frames are drawn while something is moving and not otherwise. */
  const tick = (now: number) => {
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(raw, 0.05);

    if (still) {
      const stop = Math.round(Math.min(lastStop, getPosition())) + 1;
      if (getPosition() > NUDGE) uniforms.uWake.value.set(10, 1, 99);
      else uniforms.uWake.value.set(0, 0, 99);
      tell(uniforms.uWake.value.y > 0.5);
      show(stop, stop, 0, 0);
      onPlace(getPosition(), stop - 1);
      draw();
      frame = 0;
      return;
    }

    if (raw < 0.25) watchPace(now, raw);
    let busy = advance(now, dt);
    if (power(dt)) busy = true;
    if (keepBeat(dt)) busy = true;
    if (followPointer(dt)) busy = true;
    if (passTime(now, dt)) busy = true;
    const shock = uniforms.uShock.value;
    if (shock.z >= 0) {
      shock.z += dt;
      if (shock.z > 4.5) shock.z = -1;
      busy = true;
    }
    draw();
    frame = busy || now < awakeUntil ? requestAnimationFrame(tick) : 0;
  };

  /* Stays up briefly after each nudge, so the last scroll position is never missed. */
  function wake() {
    touched = performance.now();
    awakeUntil = touched + 200;
    if (frame || !visible || document.hidden) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }
  const roll = () => {
    rolled = performance.now();
    wake();
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const onVisibility = () => (document.hidden ? pause() : wake());

  const sizeObserver = new ResizeObserver(() => {
    resize();
    draw();
  });
  const viewObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else {
      unseen = true;
      pause();
    }
  });
  const themeObserver = new MutationObserver(() => {
    applyTheme();
    draw();
  });
  const onContextLost = (event: Event) => {
    event.preventDefault();
    pause();
    onLost();
  };

  applyTheme();
  resize();
  sizeObserver.observe(container);
  viewObserver.observe(container);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('scroll', roll, { passive: true });
  canvas.addEventListener('webglcontextlost', onContextLost);
  const surface = container.closest('section') ?? container;
  if (!still) {
    window.addEventListener('pointermove', track, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    surface.addEventListener('pointerdown', strike as EventListener);
  }

  return () => {
    pause();
    sizeObserver.disconnect();
    viewObserver.disconnect();
    themeObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('scroll', roll);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    window.removeEventListener('pointermove', track);
    document.documentElement.removeEventListener('pointerleave', leave);
    surface.removeEventListener('pointerdown', strike as EventListener);
    [cube, slab, blocks.geometry, floor.geometry].forEach(geometry => geometry.dispose());
    [blockMaterial, floorMaterial, blocks.customDepthMaterial as Material].forEach(material => material.dispose());
    targets.dispose();
    traits.dispose();
    environment?.dispose();
    pmrem.dispose();
    bloom.dispose();
    finish.dispose();
    composer.dispose();
    renderer.dispose();
    canvas.remove();
  };
};
