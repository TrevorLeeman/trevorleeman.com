import { CREW, DEAL, FOREARM, HOLD, LIFT, PALETTE_SIZE, SCAN, SEESAW, TILE_MOVES } from './shapes';

const vec3 = (v: number[]) => `vec3(${v.map(n => n.toFixed(4)).join(', ')})`;

/**
 * GLSL shared by the lit materials and their shadow passes. Every position is a
 * function of where the visitor has scrolled, where they are pointing, or a
 * click that is still fading. The clocks are `uIdle`, for what each
 * scene does over and over while it is up, and `uWake`, for the moment the crew plugs in.
 * The scroll decides what a scene is doing. The clock only keeps it doing it.
 */
const SHARED = /* glsl */ `
  uniform float uMix;       /* 0 to 1 between two sculptures */
  uniform vec3 uShock;      /* x, z, seconds since the click */
  uniform vec3 uPalette[${PALETTE_SIZE}];
  varying vec3 vTint;
  varying float vGlow;

  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  vec3 paint(float index) {
    int low = int(floor(index));
    return mix(uPalette[low], uPalette[min(low + 1, ${PALETTE_SIZE - 1})], fract(index));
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
  uniform vec2 uHop;        /* the beat everyone hops to, in hops, and how high */
  uniform vec4 uPointer;    /* world position, strength */
  uniform vec3 uWake;       /* seconds into plugging in, how awake the big one is, and seconds since the plug went in */
  uniform vec2 uIdle;       /* seconds, which the scroll hurries along, and how much of the idling shows */

  mat3 gSpin;
  vec3 gPlace;
  float gSize;

  /* Where the scanner aims: the case, the camera, then the light. */
  const vec3 AIM[3] = vec3[3](${SCAN.targets.map(vec3).join(', ')});
  const float TURN[3] = float[3](${SCAN.turns.map(turn => turn.toFixed(4)).join(', ')});
  const vec3 SPAN[3] = vec3[3](${SCAN.spans.map(vec3).join(', ')});
  const vec3 PIVOT = ${vec3(SCAN.pivot)};

  /* Where each puzzle tile slides to, and when its group goes. */
  const vec3 MOVES[16] = vec3[16](${TILE_MOVES.map(vec3).join(', ')});

  /* The middle of each message in the chat. */
  const vec3 SAID[4] = vec3[4](${DEAL.messages.map(vec3).join(', ')});

  const vec3 RADIO = ${vec3(SCAN.radio)};
  const vec3 LAPTOP = ${vec3(SCAN.laptop)};

  mat3 roll(float angle) {
    float s = sin(angle), c = cos(angle);
    return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  }
  vec3 window(float turn) {
    return PIVOT + roll(turn - ${SCAN.tilt.toFixed(4)}) * vec3(${SCAN.reach.toFixed(4)}, 0.0, 0.0);
  }

  /* A hop that trails the beat by a part of a hop. */
  float hop(float behind) {
    return abs(sin((uHop.x + behind) * 3.14159)) * uHop.y;
  }

  /* The height each member's eyes close to. */
  const float EYE_LINE[3] = float[3](${CREW.eyes.map(y => y.toFixed(4)).join(', ')});

  const float STEPS[4] = float[4](${CREW.steps.map(step => step.toFixed(4)).join(', ')});
  const float SPOTS[4] = float[4](${CREW.spots.map(x => x.toFixed(4)).join(', ')});

  /* One of the crew at rest: sways from the feet up, and now and then gives a small
     hop. Once the power is on they jump for joy, and keep hopping more than before. */
  vec2 fidget(float who, float y) {
    float high = max(y - 0.62, 0.0);
    float beat = uIdle.x * (1.0 + who * 0.17) + who * 2.1;
    float turn = fract(uIdle.x / 8.0 + who * 0.37) * 8.0;
    float up = turn < 0.9 ? abs(sin(turn / 0.9 * 6.2832)) * (1.0 - turn * 0.5) : 0.0;
    float again = fract(uIdle.x / 2.6 + who * 0.43) * 2.6;
    up = max(up, again < 0.9 ? abs(sin(again / 0.9 * 6.2832)) * (1.0 - again * 0.5) * 1.3 * uWake.y : 0.0);
    float since = uWake.z;
    float joy = abs(sin((since * 1.7 + who * 0.3) * 3.14159)) * smoothstep(0.0, 0.25, since) * exp(-since * 0.75) * 0.34;
    return vec2(sin(beat) * 0.035 * high, sin(beat * 2.0) * 0.01 * high + up * 0.12) * uIdle.y + vec2(0.0, joy);
  }
  /* 1 where a member has the cable in hand, and 0 before the next one's hands. */
  float grip(int who, float x) { return 1.0 - smoothstep(0.38, 0.56, abs(x - SPOTS[who])); }

    /* Seconds into something that happens every so often. */
  float every(float period, float offset) { return fract(uIdle.x / period + offset) * period; }
  /* A few quick hops, and then a rest. */
  float skip(float period, float offset, float hops) {
    float since = every(period, offset) * 2.2;
    return since < hops ? abs(sin(since * 3.14159)) : 0.0;
  }
  /* A swell that runs along a row and leaves the rest alone. */
  float crest(float at) { float up = max(0.0, sin(at)); return up * up * up; }

  /* How much of the given sculpture is on stage. */
  float near(int stage) {
    return (uFrom == stage ? 1.0 - uMix : 0.0) + (uTo == stage ? uMix : 0.0);
  }

  /* How far through its own business a stop is: 0 as it is built, 1 at rest, 2 as it leaves. */
  float through(bool leaving) {
    float since = leaving ? uLocal + step(uLocal, -0.0001) : uLocal - step(0.0001, uLocal);
    return clamp(1.0 + since * ${(1 / HOLD).toFixed(4)}, 0.0, 2.0);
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
    if (fract(group) > 0.4) {
      /* Everyone with eyes blinks, each in their own time. */
      float who = fract(floor(group) * 0.37);
      float since = every(3.1 + who * 2.6, who);
      gSize *= 1.0 - smoothstep(0.0, 0.05, since) * (1.0 - smoothstep(0.1, 0.16, since)) * uIdle.y * 0.98;
    }
    vTint = mix(paint(ta.x), paint(tb.x), t);
    vGlow = trait.y;

    /* The mark's cursor. */
    if (group == 1.0) vGlow += near(1) * 0.3;
    /* Crew: the scroll pushes the plug home, the charge runs down the cable, and the big one wakes. */
    float w = near(1);
    if (w > 0.0) {
      bool leaving = uFrom == 1;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      vec3 home = leaving ? a.xyz : b.xyz;
      float pushed = smoothstep(0.0, ${CREW.beats.plugged.toFixed(2)}, uWake.x) * ${CREW.gap.toFixed(4)};
      float awake = uWake.y;
      /* Still short of the socket, the one with the plug keeps reaching for it. */
      float reach = (0.5 + 0.5 * sin(uIdle.x * 1.5)) * 0.06 * uIdle.y * (1.0 - smoothstep(0.0, 0.2, uWake.x));
      if (kind == 29.0) {
        float along = clamp((home.x - (${CREW.run[0].toFixed(4)})) / ${(CREW.run[1] - CREW.run[0]).toFixed(
  4,
)}, 0.0, 1.0);
        float sent = mix(0.12, 1.25, smoothstep(${(CREW.beats.plugged - 0.05).toFixed(2)}, ${CREW.beats.awake.toFixed(
  2,
)}, uWake.x));
        float lit = 1.0 - smoothstep(sent - 0.16, sent, along);
        vTint = mix(vTint, uPalette[2], lit * 0.85 * here);
        vGlow += lit * 0.5 * here;
        /* It goes wherever the hands that hold it overhead do. */
        float held = smoothstep(1.2, 2.2, home.y);
        float step3 = smoothstep(-3.4, -3.0, home.x), step2 = smoothstep(-2.3, -1.9, home.x), step1 = smoothstep(-1.15, -0.72, home.x);
        float along3 = mix(mix(STEPS[3] * step3, STEPS[2], step2), STEPS[1], step1);
        pos.x += (pushed * along3 + reach * step1) * held * here;
        pos.xy += (fidget(2.0, home.y) * grip(2, home.x) + fidget(3.0, home.y) * grip(3, home.x)) * held * here;
        pos.y += (hop(0.0) * grip(2, home.x) + hop(0.4) * grip(3, home.x)) * 0.2 * awake * held * here;
      } else if (kind > 30.0) {
        float who = mod(kind, 10.0);
        vec2 move = vec2(pushed + reach, 0.0);
        if (who > 1.5) move = fidget(who, home.y) + vec2(pushed * STEPS[int(who)], hop((who - 2.0) * 0.4) * 0.2 * awake);
        pos.xy += move * here;
        if (kind > 70.0) gSize *= mix(1.0, awake, here);
        else if (kind > 60.0) gSize *= mix(1.0, 1.0 - awake, here);
        else if (kind > 40.0) {
          /* A blink, each in their own time, and the odd glance over at the big one. */
          float since = fract(uIdle.x / (3.7 + who * 0.9) + who * 0.31) * (3.7 + who * 0.9);
          float blink = smoothstep(0.0, 0.07, since) * (1.0 - smoothstep(0.1, 0.2, since)) * uIdle.y;
          pos.y += (EYE_LINE[int(who) - 1] - home.y) * 0.85 * blink * here;
          float glance = fract(uIdle.x / 7.3 + who * 0.43);
          pos.x += smoothstep(0.55, 0.59, glance) * (1.0 - smoothstep(0.78, 0.82, glance)) * 0.045 * uIdle.y * here;
        }
      } else if (kind == 23.0) {
        /* Each Z drifts up from the big one, growing as it goes, and the next follows. */
        float nth = floor((${CREW.snore.from[0].toFixed(4)} - home.x) / ${CREW.snore.step[0].toFixed(4)} + 0.5);
        float path = fract((nth + 0.4) / 3.0 + uIdle.x / 7.5) * 3.0 - 0.4;
        vec2 from = vec2(${CREW.snore.from.map(n => n.toFixed(4)).join(', ')});
        vec2 drift = vec2(-${CREW.snore.step[0].toFixed(4)}, ${CREW.snore.step[1].toFixed(4)});
        float grown = (${CREW.snore.size[0].toFixed(4)} + path * ${CREW.snore.size[1].toFixed(
  4,
)}) / (${CREW.snore.size[0].toFixed(4)} + nth * ${CREW.snore.size[1].toFixed(4)});
        vec2 to = from + drift * path + (home.xy - from - drift * nth) * grown;
        pos.xy += (to - home.xy) * here;
        float seen = smoothstep(-0.4, -0.05, path) * (1.0 - smoothstep(2.2, 2.6, path));
        gSize *= mix(1.0, grown * seen * (1.0 - awake), here);
      } else if (kind >= 20.0 && kind <= 26.0) {
        /* Slow breaths while it sleeps. It fills up green from the bottom, then bounces and waves both arms. */
        float breath = sin(uIdle.x * 1.25) * uIdle.y;
        float since = max(uWake.z - ${(CREW.beats.awake - CREW.beats.plugged - 0.15).toFixed(2)}, 0.0);
        float bounce = sin(since * 8.5) * exp(-since * 1.7) * 5.0;
        float high = max(home.y - 1.02, 0.0);
        if (home.y > 1.0) {
          vec2 off = vec2(home.x - ${CREW.sleeper.toFixed(4)}, home.z + 0.1);
          pos += vec3(off.x * 0.012, high * 0.012, off.y * 0.012) * breath * here;
          pos += vec3(-off.x * 0.006, high * 0.012, -off.y * 0.006) * bounce * here;
          gSize *= 1.0 + max(bounce, 0.0) * 0.012 * here;
        }
        float jacket = leaving ? ta.x : tb.x;
        if (kind == 20.0 && abs(jacket - 15.0) < 0.01) {
          float level = mix(${CREW.fill[0].toFixed(2)}, ${CREW.fill[1].toFixed(
  2,
)}, smoothstep(${CREW.beats.plugged.toFixed(2)}, ${(CREW.beats.awake + 0.15).toFixed(2)}, uWake.x)) + 0.1;
          float full = (1.0 - smoothstep(level - 0.12, level, home.y)) * step(${CREW.beats.plugged.toFixed(
            2,
          )}, uWake.x) * here;
          vTint = mix(vTint, uPalette[2], full * 0.9);
          vGlow += full * 0.16;
        }
        if (kind >= 25.0) {
          bool right = kind == 25.0;
          vec2 shoulder = right ? vec2(${CREW.shoulders[0]
            .map(n => n.toFixed(2))
            .join(', ')}) : vec2(${CREW.shoulders[1].map(n => n.toFixed(2)).join(', ')});
          vec2 arm = home.xy - shoulder;
          float wave = sin(uIdle.x * 5.2 + (right ? 0.0 : 1.2)) * 0.15 * uIdle.y;
          pos.xy += ((roll(wave) * vec3(arm, 0.0)).xy - arm) * here;
        }
        if (kind == 21.0 || kind == 24.0) gSize *= mix(1.0, 1.0 - awake, here);
        else if (kind == 22.0 || kind >= 25.0) gSize *= mix(1.0, awake, here);
      }
    }
    /* Help desk: scrolling on from the call solves it, left to right. */
    w = near(2);
    if (w > 0.0) {
      bool leaving = uFrom == 2;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      float along = (leaving ? a.x : b.x) * 0.05;
      float solved = smoothstep(1.3 + along, 1.5 + along, through(leaving));
      if (kind == 13.0) gSize *= mix(1.0, 1.0 - solved, here);
      else if (kind == 14.0) gSize *= mix(1.0, solved, here);
      else if (kind == 15.0) vTint = mix(vTint, uPalette[2] * 0.8, solved * here);
      /* Until it is solved the phone keeps ringing. Afterwards the computer is the one that can't sit still. */
      vec3 home = leaving ? a.xyz : b.xyz;
      float live = uIdle.y * here;
      float ring = every(2.8, 0.0);
      float ringing = smoothstep(0.0, 0.06, ring) * (1.0 - smoothstep(0.85, 1.0, ring)) * (1.0 - solved) * live;
      float rattle = sin(uIdle.x * 36.0) * ringing;
      if (kind == 18.0) pos.x += rattle * 0.018;
      else if (kind == 19.0) pos += vec3(rattle * 0.03, (0.09 + (home.x - 1.95) * rattle * 0.12) * ringing, 0.0);
      else if (kind == 20.0) {
        /* Somebody is typing. */
        float tap = fract(sin(dot(floor(home.xz * 9.0), vec2(12.9898, 78.233))) * 43758.5453);
        pos.y -= crest(uIdle.x * 2.3 + tap * 60.0) * 0.06 * live;
      } else if (home.z > 0.9 && home.y > 2.9) {
        pos += vec3(rattle * 0.025, sin(uIdle.x * 1.7) * 0.05 * live + 0.05 * ringing, 0.0);
      } else if (home.y > 1.62 && home.x < 0.95) {
        float glad = smoothstep(1.35, 1.5, through(leaving));
        float lean = mix(sin(uIdle.x * 0.9) * 0.016, sin(uIdle.x * 4.4) * 0.03, glad) * live;
        vec2 off = home.xy - vec2(-0.95, 1.5);
        pos.xy += (roll(lean) * vec3(off, 0.0)).xy - off;
        pos.y += abs(sin(uIdle.x * 4.4)) * 0.07 * glad * live;
        /* The face is the only thing on the glass, and its eyes are the top of it. */
        float shut = every(3.7, 0.4);
        if (kind < 14.5 && kind > 12.5 && home.y > 3.5)
          gSize *= 1.0 - smoothstep(0.0, 0.05, shut) * (1.0 - smoothstep(0.1, 0.16, shut)) * live;
      }
    }
    /* Deal: the chat makes an offer, the client says yes, they shake, and the coins drop in. */
    w = near(4);
    if (w > 0.0) {
      bool leaving = uFrom == 4;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      vec3 home = leaving ? a.xyz : b.xyz;
      vec3 to = home;
      float told = through(leaving);
      float agreed = smoothstep(0.43, 0.5, told);
      float shake = smoothstep(0.5, 0.62, told);
      float live = uIdle.y;
      /* They go on shaking, in bursts. */
      float grip = every(3.4, 0.0);
      float pump = (hop(0.0) * 0.14 + sin(grip * 13.0) * 0.07 * smoothstep(0.0, 0.2, grip) * (1.0 - smoothstep(1.3, 1.7, grip)) * live) * shake;
      float size = 1.0;
      if (kind == 32.0) {
        to += vec3((shake - 1.0) * ${DEAL.arm.toFixed(2)}, pump, 0.0);
        size = smoothstep(0.0, 0.1, shake);
      } else if (kind > 32.5 && kind < 36.5) {
        int i = int(kind) - 33;
        float due = i == 0 ? 0.04 : i == 1 ? 0.16 : i == 2 ? 0.27 : 0.42;
        size = smoothstep(due, due + 0.06, told);
        if (i == 2) size *= 1.0 - smoothstep(0.38, 0.42, told);
        to = mix(SAID[i], home, size);
        /* Each dot of the typing bubble bounces in turn, and the messages sit lightly. */
        if (i == 2) to.y += crest(uIdle.x * 5.0 - home.x * 5.0) * 0.07 * live;
        else to.y += sin(uIdle.x * 1.5 + float(i) * 1.1) * 0.02 * live;
      }
      else if (kind == 41.0) size = 1.0 - smoothstep(0.5, 0.54, told);
      else if (kind == 42.0) {
        size = smoothstep(0.5, 0.54, told);
        /* The hand goes all the way, and the elbow stays on the arm. */
        to.y += pump * clamp((home.x - (${FOREARM[0].toFixed(4)})) / ${(FOREARM[1] - FOREARM[0]).toFixed(4)}, 0.0, 1.0);
      }
      else if (kind == 43.0) size = 1.0 - agreed;
      else if (kind == 44.0) size = agreed;
      else if (kind == 50.0) {
        float stack = floor((home.x - (${DEAL.stacks[0].toFixed(4)})) / ${DEAL.stacks[1].toFixed(4)});
        float coin = floor((home.y - 0.5) / ${DEAL.coin.toFixed(4)});
        float before = stack * (stack - 1.0) * 0.5 + stack * ${DEAL.fewest.toFixed(1)};
        float landed = clamp((told - 0.62 - (before + coin) * 0.0085) / 0.07, 0.0, 1.0);
        to.y += (1.0 - landed * landed) * 1.1;
        size = smoothstep(0.0, 0.3, landed);
        /* A wave runs along the stacks and lifts the coins apart. */
        float lifted = crest(uIdle.x * 2.1 - stack * 0.55) * landed * live;
        to.y += coin * 0.05 * lifted;
        vGlow += lifted * 0.12 * here;
      }
      if (kind == 40.0 || kind == 41.0 || kind > 42.5 && kind < 44.5) {
        /* He weighs it up, and then nods along. */
        float head = smoothstep(2.62, 2.8, home.y) * step(0.9, home.x);
        to.x += sin(uIdle.x * 0.9) * 0.05 * head * (1.0 - agreed) * live;
        to.y -= (0.5 - 0.5 * cos(uIdle.x * 5.0)) * 0.06 * head * smoothstep(0.0, 0.2, grip) * (1.0 - smoothstep(1.5, 1.9, grip)) * agreed * live;
      }
      gSize *= mix(1.0, size, here);
      pos += (to - home) * here;
    }
    /* Scanner: the scroll turns it from one piece of gear to the next, and the beam follows. */
    mat3 turned = mat3(1.0);
    /* Seesaw: readers land, their side goes down, and A goes up. */
    w = near(5);
    if (w > 0.0) {
      bool leaving = uFrom == 5;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      vec3 home = leaving ? a.xyz : b.xyz;
      float told = through(leaving);
      if (kind > 30.0) {
        float tipped = smoothstep(0.4, 0.85, told);
        float launched = smoothstep(0.6, 0.95, told);
        vec3 pivot = ${vec3(SEESAW.pivot)};
        float live = uIdle.y;
        /* The plank never quite settles. */
        float angle = -${SEESAW.tilt.toFixed(4)} * tipped + sin(uIdle.x * 1.5) * mix(0.05, 0.025, tipped) * live;
        mat3 tip = roll(angle);
        vec3 ride = tip * (home - pivot) + pivot;
        if (kind < 33.5) ride += vec3(-0.1, 0.42 + sin(uIdle.x * 2.3) * 0.1 * live, 0.0) * launched;
        if (kind == 37.0) {
          float due = 0.05 + (home.y - 1.6) * 0.22 + (home.x > 2.45 ? 0.05 : 0.0);
          float landed = clamp((told - due) / 0.16, 0.0, 1.0);
          ride.y += (1.0 - landed * landed) * 1.8;
          /* Readers jump about in their stacks, the top ones highest. */
          ride.y += skip(2.4, floor(home.x * 3.0) * 0.21, 2.0) * (0.03 + (home.y - 1.6) * 0.09) * landed * live;
          gSize *= mix(1.0, smoothstep(0.0, 0.3, landed), here);
        }
        if (kind == 35.0 || kind == 36.0 || kind == 38.0) ride.y += skip(2.4, 0.5, 2.0) * 0.16 * launched * live;
        if (kind == 32.0 || kind == 35.0) gSize *= mix(1.0, 1.0 - launched, here);
        if (kind == 33.0 || kind == 36.0) gSize *= mix(1.0, launched, here);
        turned = roll(angle * here);
        pos += (ride - home) * here;
      }
    }
    /* Pitch: the line types itself, and the room comes round one at a time. */
    w = near(6);
    if (w > 0.0) {
      bool leaving = uFrom == 6;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      float told = through(leaving);
      if (kind == 80.0) {
        float due = 0.05 + ((leaving ? a.x : b.x) + 1.3) * 0.09;
        gSize *= mix(1.0, smoothstep(due, due + 0.02, told), here);
      } else if (kind == 90.0) {
        /* Once they are all won over, up I go. */
        float up = smoothstep(0.68, 0.97, told);
        pos.y += ((up - 1.0) * ${LIFT.toFixed(
          2,
        )} + (hop(0.0) * 0.2 + abs(sin(uIdle.x * 2.6)) * 0.2 * uIdle.y) * up) * here;
      } else if (kind > 30.0 && kind < 77.0) {
        float who = floor(mod(kind, 10.0)) - 1.0;
        float part = floor(kind / 10.0);
        float due = 0.38 + who * 0.08 + (who > 4.5 ? 0.1 : 0.0);
        float won = smoothstep(due, due + 0.08, told);
        if (part == 4.0 || part == 6.0) gSize *= mix(1.0, 1.0 - won, here);
        if (part == 5.0 || part == 7.0) gSize *= mix(1.0, won, here);
        /* Hops for joy, for as long as the scroll goes on. */
        pos.y += hop(who * 0.37) * 0.2 * won * here;
        /* Shifting from foot to foot until then, and jumping ever since. */
        float high = max((leaving ? a.y : b.y) - 0.6, 0.0);
        pos.x += sin(uIdle.x * mix(0.9, 2.6, won) + who * 1.9) * 0.022 * high * uIdle.y * here;
        pos.y += skip(1.9, who * 0.29, 2.0) * 0.17 * won * uIdle.y * here;
      }
    }
    w = near(3);
    if (w > 0.0) {
      bool leaving = uFrom == 3;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      vec3 home = leaving ? a.xyz : b.xyz;
      float stop = through(leaving);
      int from = stop < 1.0 ? 0 : 1;
      float k = smoothstep(0.15, 0.85, stop - float(from));
      vec3 aim = mix(AIM[from], AIM[from + 1], k);
      vec3 span = mix(SPAN[from], SPAN[from + 1], k);
      float turn = mix(TURN[from], TURN[from + 1], k);
      /* While it rests it keeps working: the line sweeps over the label and back, and
         every pass reads it, with a kick from the scanner and a hop from the gear. */
      float live = uIdle.y;
      float sweep = sin(uIdle.x * 2.4) * live;
      vec3 over = span.y > span.x ? vec3(0.13, 0.0, 0.0) : vec3(0.0, 0.17, 0.0);
      aim += over * sweep;
      turn += (span.y > span.x ? 0.02 : 0.05) * sweep;
      float since = every(2.618, 0.0);
      float beep = exp(-since * 4.0) * live * smoothstep(0.3, 0.0, abs(k - 0.5) < 0.5 ? min(k, 1.0 - k) : 0.0);
      vec3 float0 = vec3(-beep * 0.07, sin(uIdle.x * 1.3) * 0.06 * live, 0.0);

      if (kind == 7.0) {
        float angle = turn - ${SCAN.tilt.toFixed(4)};
        turned = roll(angle * here);
        pos += (roll(angle) * (home - PIVOT) + PIVOT + float0 - home) * here;
        if (home.y > PIVOT.y + 0.2) vGlow += beep * 0.8 * here;
      } else if (kind == 3.0) {
        vec3 rest = window(0.0);
        float along = (home.x - rest.x) / (AIM[1].x - rest.x);
        float ray = (home.y - mix(rest.y, AIM[1].y, along)) / SPAN[1].y;
        pos += (mix(window(turn) + float0, aim, along) + span * ray - home) * here;
      } else if (kind == 8.0) {
        /* Radio arcs: each scan sends them on from the grip to the laptop. */
        vec3 sent = PIVOT + roll(-${SCAN.tilt.toFixed(4)}) * RADIO;
        vec2 way = LAPTOP.xy - sent.xy;
        vec2 dot0 = home.xy - sent.xy;
        float fan = atan(way.x * dot0.y - way.y * dot0.x, dot(way, dot0));
        float along = fract(length(dot0) / length(way) + stop - 1.0 + uIdle.x * 0.382);
        vec3 source = PIVOT + roll(turn - ${SCAN.tilt.toFixed(4)}) * RADIO;
        /* A longer trip gets a narrower fan, so the arcs never spread across the copy. */
        fan *= min(1.0, length(way) / length(LAPTOP.xy - source.xy));
        vec3 arc = source + roll(fan) * vec3(LAPTOP.xy - source.xy, 0.0) * along;
        arc.z = mix(source.z, LAPTOP.z, along);
        pos += (arc - home) * here;
        gSize *= mix(1.0, smoothstep(0.0, 0.14, along) * (1.0 - smoothstep(0.86, 1.0, along)), here);
      } else if (kind >= 9.0 && kind <= 11.0) {
        /* The laptop's list: a row lights once its piece of gear has been scanned. */
        float row = kind - 9.0;
        float known = smoothstep(row - 0.35, row - 0.05, stop);
        vTint *= mix(1.0, 0.3 + 0.7 * known, here);
        vGlow *= mix(1.0, 0.1 + 0.9 * known, here);
        /* The row that was just read lights up when the news arrives. */
        float heard = every(2.618, -0.3);
        vGlow += exp(-heard * 3.0) * live * (1.0 - smoothstep(0.3, 0.6, abs(float(from) + k - row))) * 0.7 * here;
      } else if (kind >= 4.0 && kind <= 6.0) {
        /* The piece being scanned lights up, with a bright line where the beam lands. */
        float lit = 1.0 - smoothstep(0.25, 0.75, abs(float(from) + k - (kind - 4.0)));
        pos.y += sin(min(since / 0.3, 1.0) * 3.14159) * 0.07 * live * lit * step(0.0001, beep) * here;
        vec3 off = home - aim;
        float reach = dot(off.xy, normalize(span.xy));
        float beside = dot(off.xy, off.xy) - reach * reach;
        float line = exp(-beside * 260.0) * step(abs(reach), length(span.xy)) * step(-0.35, off.z) * lit * here;
        vTint = mix(vTint * mix(1.0, 0.62 + 0.38 * lit, here), uPalette[4], line);
        vGlow = vGlow * mix(1.0, 0.4 + 0.6 * lit, here) + (lit * (0.06 + beep * 0.22) + line) * here;
      }
    }
    /* Puzzle: one group after another slides into a row, and the agent is pleased. */
    w = near(7);
    if (w > 0.0) {
      bool leaving = uFrom == 7;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      float told = through(leaving);
      if (kind > 40.0 && kind < 57.0) {
        int tile = int(kind) - 41;
        vec3 move = MOVES[tile];
        float k = smoothstep(0.0, 0.55, told - 0.1 - move.z * 0.1);
        /* Each tile crosses at a depth of its own, so none pass through another. */
        pos += vec3(move.xy * k, sin(k * 3.1416) * (0.55 + float(tile % 4) * 0.5) * step(0.01, length(move.xy))) * here;
        vGlow += smoothstep(0.9, 1.0, k) * 0.12 * here;
        /* A ripple crosses the board, corner to corner while it is scrambled and row by row once it is solved. */
        vec2 spot = vec2(float(tile % 4), float(tile / 4)) + move.xy * k / 1.1;
        float ripple = crest(uIdle.x * 1.9 - mix(spot.x + spot.y, spot.x * 0.6 - spot.y * 1.57, k) * 0.8) * uIdle.y * here;
        pos.z += ripple * 0.22;
        vGlow += ripple * 0.14;
      } else if (kind == 60.0) {
        float done = smoothstep(0.8, 0.95, told);
        float high = max((leaving ? a.y : b.y) - 0.7, 0.0);
        pos.y += (hop(0.0) * 0.22 * done + skip(mix(5.0, 2.2, done), 0.0, 2.0) * 0.2 * uIdle.y) * here;
        pos.x += sin(uIdle.x * 1.3) * 0.03 * high * uIdle.y * here;
      }
    }
    /* Parade: everyone marches in step with the scroll, each a beat behind the last. */
    w = near(8);
    if (w > 0.0) {
      bool leaving = uFrom == 8;
      float here = leaving ? 1.0 - t : t;
      float kind = floor(leaving ? ta.w : tb.w);
      if (kind > 30.0) {
        float place = (kind - 31.0) * 0.38;
        vec3 home = leaving ? a.xyz : b.xyz;
        pos.y += hop(place) * 0.24 * here;
        /* Marching on the spot, leaning into each step. */
        float stride = (uIdle.x * 1.15 + place) * 3.14159;
        pos.y += abs(sin(stride)) * 0.12 * uIdle.y * here;
        pos.x += cos(stride) * 0.016 * max(home.y - 0.6, 0.0) * uIdle.y * here;
        /* The flag flies from its pole. */
        if (abs(fract(leaving ? ta.w : tb.w) - 0.25) < 0.01) {
          float out0 = clamp((2.56 - home.x) / 1.6, 0.0, 1.0);
          float wave = uIdle.x * 4.2 - out0 * 5.0;
          pos += vec3(0.0, sin(wave) * 0.07, cos(wave) * 0.2) * out0 * uIdle.y * here;
        }
      }
    }

    /* The surface gives slightly under the pointer, and a click passes through once. */
    vec3 away = pos - uPointer.xyz;
    /* The crew is left alone: a dent in a face is no way to say hello. */
    float push = exp(-dot(away, away) * 0.9) * uPointer.w * (1.0 - near(1));
    pos += normalize(away + vec3(0.0, 0.0, 0.35)) * push * 0.26;
    vec3 blast = pos - vec3(uShock.x, 1.4, uShock.y);
    float band = ring(length(blast));
    /* The crew only takes a nudge, or the jolt of plugging in would pull a battery apart. */
    pos += normalize(blast + 0.001) * band * (0.24 - near(1) * 0.21);
    vGlow += band * 0.16 + push * 0.06;

    float angle = flight * 0.5;
    float s = sin(angle), c = cos(angle);
    gSpin = turned * mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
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
    /* Always as deep behind the sculpture; any rows beyond that come toward the camera. */
    float front = uGrid.y * uGrid.z - 21.0;
    vec2 at = vec2((col - uGrid.x * 0.5 + 0.5) * uGrid.z, front - row * uGrid.z);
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
