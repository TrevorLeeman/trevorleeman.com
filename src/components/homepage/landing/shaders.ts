/**
 * GLSL shared by the lit materials and their shadow passes. There is no clock
 * in here on purpose: every position is a function of where the visitor has
 * scrolled, where they are pointing, or a click that is still fading.
 */
const SHARED = /* glsl */ `
  uniform float uMix;       /* 0 to 1 between two sculptures */
  uniform vec3 uShock;      /* x, z, seconds since the click */
  uniform vec3 uPalette[7];
  varying vec3 vTint;
  varying float vGlow;

  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  vec3 paint(float index) {
    int low = int(floor(index));
    return mix(uPalette[low], uPalette[min(low + 1, 6)], fract(index));
  }
  float ring(float dist) {
    float edge = (dist - uShock.z * 4.2) * 0.8;
    return exp(-edge * edge) * exp(-uShock.z * 1.4) * step(0.0, uShock.z);
  }
`;

export const BLOCK_PARS = /* glsl */ `
  precision highp sampler2D;
  ${SHARED}
  uniform sampler2D uTargets;
  uniform sampler2D uTraits;
  uniform int uRows;
  uniform int uFrom;
  uniform int uTo;
  uniform float uLocal;     /* -0.5 to 0.5 across a stop, 0 when settled on it */
  uniform vec4 uPointer;    /* world position, strength */

  mat3 gSpin;
  vec3 gPlace;
  float gSize;

  /* How much of the given sculpture is on stage. */
  float near(int stage) {
    return (uFrom == stage ? 1.0 - uMix : 0.0) + (uTo == stage ? uMix : 0.0);
  }

  void placeBlock() {
    ivec2 cell = ivec2(gl_InstanceID % TEX_W, gl_InstanceID / TEX_W);
    vec4 a = texelFetch(uTargets, cell + ivec2(0, uFrom * uRows), 0);
    vec4 b = texelFetch(uTargets, cell + ivec2(0, uTo * uRows), 0);
    vec4 ta = texelFetch(uTraits, cell + ivec2(0, uFrom * uRows), 0);
    vec4 tb = texelFetch(uTraits, cell + ivec2(0, uTo * uRows), 0);

    float t = clamp(uMix * 1.55 - tb.z * 0.55, 0.0, 1.0);
    t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    float flight = 4.0 * t * (1.0 - t);

    /* The blocks ease apart a little, drift on one shared current, and close up again. */
    vec3 pos = mix(a.xyz, b.xyz, t);
    vec3 current = vec3(sin(pos.y * 0.9 + 0.6), 0.55 * sin(pos.x * 0.8 + pos.z), cos(pos.x * 0.7 + pos.y * 0.5));
    pos += vec3(pos.x * 0.1, 0.12, pos.z * 0.5) * flight + current * flight * 0.34;

    gSize = mix(a.w, b.w, t) * (1.0 - 0.12 * flight);
    vec4 trait = mix(ta, tb, t);
    float group = t < 0.5 ? ta.w : tb.w;
    vTint = mix(paint(ta.x), paint(tb.x), t);
    vGlow = trait.y;

    /* Headset microphone and the live end of the pulse. */
    if (group == 1.0) vGlow += (near(2) + near(8)) * 0.3;
    /* Barcode: the scan line follows the scroll and rests across the middle. */
    float w = near(3);
    if (w > 0.0) {
      float line = exp(-pow((pos.y - 2.9 + uLocal * 5.0) * 5.5, 2.0)) * w;
      vTint = mix(vTint, uPalette[4], min(line * 1.4, 1.0));
      vGlow += line * 0.9;
    }
    /* A/B: the winner stands a little taller. */
    if (group == 2.0) pos.y += near(5) * 0.3;
    /* Puzzle: one group of four stands solved, and the scroll moves through them. */
    w = near(7);
    if (w > 0.0 && group > 0.0) {
      float lit = 1.0 - smoothstep(0.35, 0.65, abs(clamp(uLocal * 4.0 + 2.0, 1.0, 4.0) - group));
      pos.z += lit * 0.42 * w;
      vGlow += lit * 0.28 * w;
      vTint *= mix(1.0, 0.8 + 0.2 * lit, w);
    }

    /* The surface gives slightly under the pointer, and a click passes through once. */
    vec3 away = pos - uPointer.xyz;
    float push = exp(-dot(away, away) * 0.9) * uPointer.w;
    pos += normalize(away + vec3(0.0, 0.0, 0.35)) * push * 0.26;
    vec3 blast = pos - vec3(uShock.x, 1.4, uShock.y);
    float band = ring(length(blast));
    pos += normalize(blast + 0.001) * band * 0.24;
    vGlow += band * 0.16 + push * 0.06;

    float angle = flight * 0.5;
    float s = sin(angle), c = cos(angle);
    gSpin = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    gPlace = pos;
  }
`;

export const FLOOR_PARS = /* glsl */ `
  ${SHARED}
  uniform vec3 uGrid;       /* columns, rows, pitch */
  uniform vec3 uTouch;      /* pointer on the floor: x, z, strength */

  vec3 gPlace;

  void placeTile() {
    float col = mod(float(gl_InstanceID), uGrid.x);
    float row = floor(float(gl_InstanceID) / uGrid.x);
    vec2 at = vec2(col - uGrid.x * 0.5 + 0.5, 9.0 / uGrid.z - row) * uGrid.z;
    float r = length(at);

    /* Each rebuild sends one low swell outward, at the pace of the scroll. */
    float edge = (r - uMix * 11.0) * 0.5;
    float swell = exp(-edge * edge) * 4.0 * uMix * (1.0 - uMix);
    vec2 d = at - uTouch.xy;
    float touch = exp(-dot(d, d) * 0.3) * uTouch.z;
    float band = ring(length(at - uShock.xy));

    float y = swell * 0.2 + touch * 0.16 + band * 0.26 + (hash(float(gl_InstanceID)) - 0.5) * 0.05;
    gPlace = vec3(at.x, y - 0.75, at.y);

    float crest = clamp(swell * 0.4 + touch * 0.28 + band * 0.45, 0.0, 1.0);
    vec3 lit = mix(uPalette[1], uPalette[2], clamp(0.5 + at.x * 0.09, 0.0, 1.0));
    vTint = mix(uPalette[0], lit, crest * 0.75);
    vGlow = crest * 0.3;
  }
`;

/** Final pass: compress only the highlights, so the backdrop stays the exact page color. */
export const FINISH = {
  uniforms: { tDiffuse: { value: null }, uKnee: { value: 0.7 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uKnee;
    varying vec2 vUv;
    void main() {
      vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0);
      vec3 over = max(c - uKnee, 0.0);
      float room = 1.0 - uKnee;
      c = min(c, uKnee) + room * over / (over + room);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(c + grain / 255.0, 1.0);
    }
  `,
};
