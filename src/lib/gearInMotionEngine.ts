import {
  DELIVERY_MOTION_STAGES,
  GEAR_IN_MOTION_STATUS_MAP,
  type GearInMotionStatusKey,
} from '../data/deliveryMotionStages';

export interface GearInMotionController {
  setOrderStatus: (status: GearInMotionStatusKey) => boolean;
  getOrderStatus: () => string;
  setPaused: (nextPaused: boolean) => void;
  togglePaused: () => boolean;
  isPaused: () => boolean;
  destroy: () => void;
}

export interface GearInMotionOptions {
  initialStatus: GearInMotionStatusKey;
  onPausedChange?: (paused: boolean) => void;
}

type Vec3 = [number, number, number];
type Basis3 = [Vec3, Vec3, Vec3];

interface GlMesh {
  v: WebGLBuffer | null;
  i: WebGLBuffer | null;
  n: number;
}

interface SportFaceInfo {
  points: Vec3[];
  n: Vec3;
}

interface SportModelEntry {
  info: SportFaceInfo[];
}

interface CpuDrawItem {
  depth: number;
  layer: number;
  order: number;
  draw: () => void;
}

interface CameraSpec {
  center: Vec3;
  eye: Vec3;
  height: number;
}

/**
 * Exact WebGL 1 + Canvas 2D fallback 3D engine ported verbatim from the attached
 * "Gallery Sports — Gear in Motion" app.js.
 *
 * Minimal SPA/production adaptations only:
 * 1. Scoped per <canvas> instance (no global DOM ID collisions).
 * 2. Starts with `advance = false` at the real authoritative order status (no demo auto-advance).
 * 3. Stores/cancels requestAnimationFrame and disposes WebGL buffers on unmount.
 * 4. Guards zero-width/zero-height viewport resizes before computing ortho projection.
 * 5. Does not reset scene clock if setOrderStatus is called with the same status key.
 */
export function mountGearInMotion(
  canvas: HTMLCanvasElement,
  options: GearInMotionOptions
): GearInMotionController {
  const stages = DELIVERY_MOTION_STAGES;
  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  const initialStatusKey: GearInMotionStatusKey =
    options.initialStatus in GEAR_IN_MOTION_STATUS_MAP ? options.initialStatus : 'preparing';
  let stage = GEAR_IN_MOTION_STATUS_MAP[initialStatusKey];
  let paused = Boolean(reducedMotionQuery?.matches);
  // If reduced motion starts paused on the Delivered stage, show the final handed-over pose with checkmark.
  let t = stage === 5 && paused ? 4000 : 0;
  const advance = false;
  let last = performance.now();
  let rafId = 0;
  let destroyed = false;

  const notifyPaused = () => {
    options.onPausedChange?.(paused);
  };

  const select = (nextIndex: number) => {
    const previous = stage;
    stage = Math.min(5, Math.max(0, nextIndex));
    t = stage === 5 && paused ? 4000 : 0;
    if (
      previous !== stage &&
      !(previous === 0 && stage === 1) &&
      !reducedMotionQuery?.matches &&
      typeof canvas.animate === 'function'
    ) {
      canvas.animate([{ opacity: 0.45 }, { opacity: 1 }], {
        duration: 210,
        easing: 'ease-out',
      });
    }
  };

  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    });
  } catch {
    gl = null;
  }
  const ctx: CanvasRenderingContext2D | null = gl ? null : canvas.getContext('2d');

  const vsrc = `attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uVP,uModel;uniform mat3 uNormal;varying vec3 vNormal,vWorld,vLocal;void main(){vec4 world=uModel*vec4(aPosition,1.0);vWorld=world.xyz;vNormal=normalize(uNormal*aNormal);vLocal=aPosition;gl_Position=uVP*world;}`;
  const fsrc = `precision mediump float;uniform vec3 uColor,uEye;uniform float uShadow,uAlpha;varying vec3 vNormal,vWorld,vLocal;void main(){if(uShadow>0.5){float d=length(vLocal.xz)*2.0;float a=pow(max(0.0,1.0-d),2.0)*uAlpha;gl_FragColor=vec4(0.23,0.25,0.27,a);return;}vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-0.65,1.0,0.72));float diff=max(dot(n,l),0.0);float fill=max(dot(n,normalize(vec3(0.8,0.35,-0.4))),0.0)*0.14;float hemi=0.61+0.13*max(n.y,0.0);vec3 eye=normalize(uEye-vWorld);vec3 halfv=normalize(eye+l);float spec=pow(max(dot(n,halfv),0.0),35.0)*0.19;vec3 c=uColor*(hemi+diff*0.35+fill)+vec3(spec);gl_FragColor=vec4(clamp(c,0.0,1.0),uAlpha);}`;

  const shader = (glCtx: WebGLRenderingContext, type: number, src: string): WebGLShader => {
    const s = glCtx.createShader(type);
    if (!s) throw Error('Failed to create shader');
    glCtx.shaderSource(s, src);
    glCtx.compileShader(s);
    if (!glCtx.getShaderParameter(s, glCtx.COMPILE_STATUS)) {
      throw Error(glCtx.getShaderInfoLog(s) || 'Shader compile failed');
    }
    return s;
  };

  let prog: WebGLProgram | null = null;
  let attr = { pos: -1, norm: -1 };
  const un: Record<string, WebGLUniformLocation | null> = {};

  if (gl) {
    const vertexShader = shader(gl, gl.VERTEX_SHADER, vsrc);
    const fragmentShader = shader(gl, gl.FRAGMENT_SHADER, fsrc);
    prog = gl.createProgram();
    if (!prog) throw Error('Failed to create WebGL program');
    gl.attachShader(prog, vertexShader);
    gl.attachShader(prog, fragmentShader);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw Error(gl.getProgramInfoLog(prog) || 'Program link failed');
    }
    gl.useProgram(prog);
    attr = {
      pos: gl.getAttribLocation(prog, 'aPosition'),
      norm: gl.getAttribLocation(prog, 'aNormal'),
    };
    for (const x of ['uVP', 'uModel', 'uNormal', 'uColor', 'uEye', 'uShadow', 'uAlpha']) {
      un[x] = gl.getUniformLocation(prog, x);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
  const norm = (a: Vec3): Vec3 => mul(a, 1 / (len(a) || 1));
  const mix = (a: Vec3, b: Vec3, k: number): Vec3 => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
  const clamp = (x: number): number => Math.max(0, Math.min(1, x));
  const ease = (a: number, b: number, x: number): number => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };

  function matmul(a: Float32Array, b: Float32Array): Float32Array {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        for (let q = 0; q < 4; q++) {
          o[c * 4 + r] += a[q * 4 + r] * b[c * 4 + q];
        }
      }
    }
    return o;
  }

  function lookAt(eye: Vec3, center: Vec3): Float32Array {
    const z = norm(sub(eye, center));
    const x = norm(cross([0, 1, 0], z));
    const y = cross(z, x);
    return new Float32Array([
      x[0],
      y[0],
      z[0],
      0,
      x[1],
      y[1],
      z[1],
      0,
      x[2],
      y[2],
      z[2],
      0,
      -dot(x, eye),
      -dot(y, eye),
      -dot(z, eye),
      1,
    ]);
  }

  function ortho(w: number, h: number): Float32Array {
    return new Float32Array([
      1 / w,
      0,
      0,
      0,
      0,
      1 / h,
      0,
      0,
      0,
      0,
      -2 / 80,
      0,
      0,
      0,
      -(80 + 0.1) / (80 - 0.1),
      1,
    ]);
  }

  function build(vertices: number[], indices: number[]): GlMesh {
    if (!gl) return { v: null, i: null, n: 0 };
    const v = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, v);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    const i = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return { v, i, n: indices.length };
  }

  function roundedBox(r = 0.075): GlMesh {
    const vs: number[] = [];
    const is: number[] = [];
    const grid = [-0.5, -0.48, -0.44, -0.4, 0, 0.4, 0.44, 0.48, 0.5];
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1, 1]) {
        const offset = vs.length / 6;
        for (const a of grid) {
          for (const b of grid) {
            const p: Vec3 = [0, 0, 0];
            p[axis] = sign * 0.5;
            p[(axis + 1) % 3] = a;
            p[(axis + 2) % 3] = b;
            const inner: Vec3 = [
              Math.max(-0.5 + r, Math.min(0.5 - r, p[0])),
              Math.max(-0.5 + r, Math.min(0.5 - r, p[1])),
              Math.max(-0.5 + r, Math.min(0.5 - r, p[2])),
            ];
            const n = norm(sub(p, inner));
            const q = add(inner, mul(n, r));
            vs.push(...q, ...n);
          }
        }
        const k = grid.length;
        for (let u = 0; u < k - 1; u++) {
          for (let v = 0; v < k - 1; v++) {
            const i = offset + u * k + v;
            is.push(i, i + k, i + 1, i + 1, i + k, i + k + 1);
          }
        }
      }
    }
    return build(vs, is);
  }

  function sphere(n = 24, m = 16): GlMesh {
    const v: number[] = [];
    const i: number[] = [];
    for (let a = 0; a <= m; a++) {
      const phi = (Math.PI * a) / m;
      for (let b = 0; b <= n; b++) {
        const th = (2 * Math.PI * b) / n;
        const p: Vec3 = [
          Math.sin(phi) * Math.cos(th),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(th),
        ];
        v.push(...mul(p, 0.5), ...p);
      }
    }
    for (let a = 0; a < m; a++) {
      for (let b = 0; b < n; b++) {
        const k = a * (n + 1) + b;
        i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
      }
    }
    return build(v, i);
  }

  function cylinder(n = 28): GlMesh {
    const v: number[] = [];
    const i: number[] = [];
    for (let j = 0; j <= n; j++) {
      const a = (j / n) * Math.PI * 2;
      const x = Math.cos(a);
      const z = Math.sin(a);
      v.push(x * 0.5, -0.5, z * 0.5, x, 0, z, x * 0.5, 0.5, z * 0.5, x, 0, z);
    }
    for (let j = 0; j < n; j++) {
      const k = j * 2;
      i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    for (const s of [-1, 1]) {
      const base = v.length / 6;
      v.push(0, s * 0.5, 0, 0, s, 0);
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * Math.PI * 2;
        v.push(0.5 * Math.cos(a), s * 0.5, 0.5 * Math.sin(a), 0, s, 0);
      }
      for (let j = 1; j <= n; j++) {
        i.push(base, base + j, base + j + 1);
      }
    }
    return build(v, i);
  }

  function torus(): GlMesh {
    const v: number[] = [];
    const i: number[] = [];
    const N = 44;
    const M = 14;
    for (let a = 0; a <= N; a++) {
      const p = (2 * Math.PI * a) / N;
      for (let b = 0; b <= M; b++) {
        const q = (2 * Math.PI * b) / M;
        const n: Vec3 = [Math.cos(p) * Math.cos(q), Math.sin(q), Math.sin(p) * Math.cos(q)];
        const r = 0.39;
        v.push(
          (r + 0.11 * Math.cos(q)) * Math.cos(p),
          0.11 * Math.sin(q),
          (r + 0.11 * Math.cos(q)) * Math.sin(p),
          ...n
        );
      }
    }
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < M; b++) {
        const k = a * (M + 1) + b;
        i.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2);
      }
    }
    return build(v, i);
  }

  const meshes: Record<string, GlMesh> = gl
    ? {
        box: roundedBox(0.052),
        round: roundedBox(0.13),
        sphere: sphere(),
        cyl: cylinder(),
        torus: torus(),
        shadow: build(
          [-0.5, 0, -0.5, 0, 1, 0, 0.5, 0, -0.5, 0, 1, 0, 0.5, 0, 0.5, 0, 1, 0, -0.5, 0, 0.5, 0, 1, 0],
          [0, 1, 2, 0, 2, 3]
        ),
      }
    : {};

  const C = {
    white: '#fafafa',
    soft: '#e6e7e7',
    edge: '#bdc2c4',
    silver: '#b1b6b8',
    gray: '#858b8e',
    lightGray: '#d4d7d7',
    char: '#353b3f',
    black: '#23282b',
    yellow: '#fffe54',
    yellowDark: '#c4bc28',
    skin: '#c9ab91',
    hair: '#554c43',
    glass: '#899ba3',
    road: '#d0d3d4',
    ink: '#50595b',
  };

  const colors: Record<string, Vec3> = {};
  function rgb(hex: string): Vec3 {
    if (!colors[hex]) {
      const n = parseInt(hex.replace('#', ''), 16);
      colors[hex] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    return colors[hex];
  }

  const I: Basis3 = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  let lastMesh: GlMesh | null = null;

  function drawMesh(
    key: string,
    p: Vec3,
    s: Vec3,
    color: string,
    basis: Basis3 = I,
    alpha = 1,
    shadow = 0
  ) {
    if (!gl) {
      cpuMesh(key, p, s, color, basis, alpha, shadow);
      return;
    }
    const m = meshes[key];
    if (!m) return;
    if (lastMesh !== m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
      gl.enableVertexAttribArray(attr.pos);
      gl.vertexAttribPointer(attr.pos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(attr.norm);
      gl.vertexAttribPointer(attr.norm, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      lastMesh = m;
    }
    const a = mul(basis[0], s[0]);
    const b = mul(basis[1], s[1]);
    const c = mul(basis[2], s[2]);
    gl.uniformMatrix4fv(un.uModel, false, new Float32Array([...a, 0, ...b, 0, ...c, 0, ...p, 1]));
    gl.uniformMatrix3fv(
      un.uNormal,
      false,
      new Float32Array([
        ...mul(basis[0], 1 / (s[0] || 1)),
        ...mul(basis[1], 1 / (s[1] || 1)),
        ...mul(basis[2], 1 / (s[2] || 1)),
      ])
    );
    gl.uniform3fv(un.uColor, rgb(color));
    gl.uniform1f(un.uAlpha, alpha);
    gl.uniform1f(un.uShadow, shadow);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  }

  const box = (p: Vec3, s: Vec3, c = C.white, b: Basis3 = I) => drawMesh('box', p, s, c, b);
  const round = (p: Vec3, s: Vec3, c = C.white, b: Basis3 = I) => drawMesh('round', p, s, c, b);
  const ball = (p: Vec3, s: number | Vec3, c: string) =>
    drawMesh('sphere', p, typeof s === 'number' ? [s, s, s] : s, c);

  function basisY(y: Vec3): Basis3 {
    const n = norm(y);
    const ref: Vec3 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const x = norm(cross(n, ref));
    const z = cross(x, n);
    return [x, n, z];
  }

  function cylinderBetween(a: Vec3, b: Vec3, r: number, c: string) {
    const d = sub(b, a);
    drawMesh('cyl', mix(a, b, 0.5), [2 * r, len(d), 2 * r], c, basisY(d));
  }

  function limb(a: Vec3, b: Vec3, r: number, c: string) {
    cylinderBetween(a, b, r, c);
    ball(a, r * 2, c);
    ball(b, r * 2, c);
  }

  function shad(p: Vec3, w: number, d: number, a = 0.32) {
    if (gl) gl.depthMask(false);
    drawMesh('shadow', p, [w, 1, d], C.gray, I, a, 1);
    if (gl) gl.depthMask(true);
  }

  function floorShadow(x: number, z: number, w: number, d: number) {
    shad([x, 0.011, z], w, d, 0.3);
  }

  function slab(x: number, z: number, w: number, d: number) {
    box([x, -0.052, z], [w, 0.1, d], C.soft);
    shad([x, 0.002, z], w * 0.94, d * 0.85, 0.11);
  }

  function stripeParcel(x: number, y: number, z: number, w = 0.73, h = 0.67, d = 0.65) {
    box([x, y + h / 2, z], [w, h, d], C.white);
    box([x, y + h + 0.009, z], [w * 0.205, 0.017, d * 0.994], C.yellow);
    box([x, y + h / 2, z + d / 2 + 0.007], [w * 0.205, h * 0.995, 0.014], C.yellow);
    box([x - w * 0.29, y + h * 0.46, z + d / 2 + 0.009], [w * 0.19, h * 0.2, 0.018], C.soft);
    for (let i = 0; i < 4; i++) {
      box(
        [x - w * 0.35 + i * w * 0.04, y + h * 0.46, z + d / 2 + 0.02],
        [0.012, h * 0.12, 0.009],
        C.gray
      );
    }
  }

  function packageWalls(x: number, y: number, z: number, w = 0.9, h = 0.58, d = 0.76) {
    const th = 0.043;
    box([x, y + th / 2, z], [w, th, d], C.soft);
    box([x - w / 2 + th / 2, y + h / 2, z], [th, h, d], C.white);
    box([x + w / 2 - th / 2, y + h / 2, z], [th, h, d], C.white);
    box([x, y + h / 2, z + d / 2 - th / 2], [w, h, th], C.white);
    box([x, y + h / 2, z - d / 2 + th / 2], [w, h, th], C.white);
  }

  function flaps(
    x: number,
    y: number,
    z: number,
    w = 0.9,
    h = 0.58,
    d = 0.76,
    tX = 0,
    tZ = 0
  ) {
    const Y = y + h;
    for (const s of [-1, 1]) {
      const a = Math.PI * tX;
      const dir: Vec3 = [s * Math.cos(a), Math.sin(a), 0];
      const normal: Vec3 = [-s * Math.sin(a), Math.cos(a), 0];
      box(
        add([x + (s * w) / 2, Y, z], mul(dir, w * 0.245)),
        [w * 0.49, 0.038, d * 0.95],
        C.white,
        [dir, normal, [0, 0, s]]
      );
    }
    for (const s of [-1, 1]) {
      const a = Math.PI * tZ;
      const dir: Vec3 = [0, Math.sin(a), s * Math.cos(a)];
      const normal: Vec3 = [0, Math.cos(a), -s * Math.sin(a)];
      box(
        add([x, Y + 0.04, z + (s * d) / 2], mul(dir, d * 0.245)),
        [w, 0.037, d * 0.49],
        C.white,
        [[s, 0, 0], normal, dir]
      );
    }
  }

  function folded(x: number, y: number, z: number) {
    round([x, y + 0.06, z], [0.67, 0.13, 0.53], C.char);
    round([x, y + 0.13, z], [0.64, 0.065, 0.5], C.black);
    box([x, y + 0.167, z + 0.105], [0.63, 0.011, 0.06], C.yellow);
    round([x - 0.18, y + 0.163, z - 0.08], [0.23, 0.026, 0.24], C.gray);
    round([x + 0.18, y + 0.163, z - 0.08], [0.23, 0.026, 0.24], C.gray);
    round([x, y + 0.173, z - 0.1], [0.12, 0.012, 0.13], C.char);
  }

  function table(x = 0, w = 2.15, d = 1.18) {
    floorShadow(x, 0, w * 0.96, d * 0.8);
    for (const a of [-1, 1]) {
      for (const q of [-1, 1]) {
        round([x + a * (w / 2 - 0.11), 0.37, q * (d / 2 - 0.1)], [0.08, 0.74, 0.08], C.silver);
      }
    }
    round([x, 0.785, 0], [w, 0.095, d], C.white);
    round([x, 0.2, 0], [w - 0.16, 0.055, d - 0.16], C.soft);
  }

  function conveyor(x = 0, w = 3.75, top = 0.81) {
    floorShadow(x, 0, w, 0.8);
    for (const a of [-1, 1]) {
      for (const z of [-1, 1]) {
        round([x + a * (w / 2 - 0.16), top * 0.42, z * 0.43], [0.07, top * 0.85, 0.07], C.silver);
      }
    }
    round([x, top - 0.13, 0], [w, 0.15, 0.95], C.lightGray);
    for (let i = 0; i < Math.floor(w / 0.17); i++) {
      const xx = x - w / 2 + 0.09 + i * 0.17;
      cylinderBetween([xx, top, -0.435], [xx, top, 0.435], 0.075, C.white);
    }
    for (const z of [-1, 1]) {
      round([x, top - 0.015, z * 0.465], [w + 0.04, 0.125, 0.055], C.white);
    }
    for (const a of [-1, 1]) {
      ball([x + a * (w / 2 - 0.055), top - 0.025, 0.495], 0.05, C.gray);
    }
  }

  function tickMark(x: number, y: number, z: number, amount = 1) {
    if (amount < 0.02) return;
    ball([x, y, z], [0.3 * amount, 0.3 * amount, 0.12], C.yellow);
    limb(
      [x - 0.07 * amount, y + 0.003, z + 0.067],
      [x - 0.024 * amount, y - 0.049 * amount, z + 0.067],
      0.012,
      C.char
    );
    limb(
      [x - 0.024 * amount, y - 0.049 * amount, z + 0.067],
      [x + 0.075 * amount, y + 0.06 * amount, z + 0.067],
      0.012,
      C.char
    );
  }

  // Human characters use anatomical, smoothly shaded meshes rather than
  // block-built robot limbs. The animation rigs retain their original poses.
  function ell(p: Vec3, s: Vec3, c: string, b: Basis3 = I) {
    drawMesh('sphere', p, s, c, b);
  }

  function gentleLimb(a: Vec3, b: Vec3, width: number, depth: number, color: string) {
    const d = sub(b, a);
    const length = len(d);
    if (length < 0.001) return;
    ell(mix(a, b, 0.5), [width, length + width * 0.77, depth], color, basisY(d));
  }

  function handModel(wrist: Vec3, elbow: Vec3, color: string) {
    const f = norm(sub(wrist, elbow));
    const b = basisY(f);
    const p = add(wrist, mul(f, 0.018));
    ell(p, [0.092, 0.133, 0.064], color, b);
    ell(add(p, mul(f, 0.045)), [0.08, 0.064, 0.055], color, b);
    // Thumb is visibly attached to the palm rather than a robotic ball joint.
    const thumb = add(add(p, mul(b[0], 0.033)), mul(f, -0.01));
    ell(thumb, [0.04, 0.07, 0.041], color, b);
  }

  function shoes(foot: Vec3, forward: Vec3, b: Basis3, color: string, sole = '#c8cacc') {
    const top = add(foot, add(mul(forward, 0.045), [0, -0.015, 0]));
    ell(top, [0.235, 0.113, 0.145], color, b);
    const base = add(foot, add(mul(forward, 0.052), [0, -0.058, 0]));
    round(base, [0.238, 0.036, 0.148], sole, b);
  }

  function naturalHead(center: Vec3, b: Basis3, kind: string, skin: string) {
    const H = (p: Vec3): Vec3 =>
      add(center, add(add(mul(b[0], p[0]), mul(b[1], p[1])), mul(b[2], p[2])));
    const E = (p: Vec3, s: Vec3, c: string) => ell(H(p), s, c, b);
    const helmet = kind === 'rider';
    const hair = kind === 'customer' ? '#382f2c' : '#473b34';
    // Human head and jaw, neck, ears, eyes, nose and lips.
    E([-0.018, -0.012, 0], [0.237, 0.294, 0.228], skin);
    E([0.026, -0.073, 0], [0.205, 0.172, 0.192], skin);
    E([0.004, -0.166, 0], [0.11, 0.152, 0.108], skin);
    if (helmet) {
      // Open-face helmet with a natural face visible; no square opaque robot visor.
      E([-0.047, 0.055, 0], [0.281, 0.276, 0.296], C.white);
      E([0.028, -0.019, 0], [0.212, 0.245, 0.215], skin);
      E([-0.036, 0.178, 0], [0.222, 0.043, 0.066], C.yellow);
      E([-0.075, -0.045, 0], [0.191, 0.19, 0.268], C.soft);
      for (const q of [-1, 1]) {
        E([-0.037, -0.015, q * 0.121], [0.087, 0.136, 0.055], C.white);
        gentleLimb(H([-0.009, -0.05, q * 0.111]), H([0.044, -0.121, q * 0.07]), 0.024, 0.022, C.char);
      }
    } else {
      E([-0.041, 0.082, 0], [0.248, 0.171, 0.247], hair);
      E([-0.068, 0.026, 0], [0.188, 0.197, 0.242], hair);
      // Hairline and a softly swept fringe.
      E([0.045, 0.105, -0.033], [0.148, 0.083, 0.177], hair);
      E([-0.028, 0.135, 0.032], [0.188, 0.066, 0.158], hair);
      for (const q of [-1, 1]) {
        E([-0.011, -0.014, q * 0.112], [0.062, 0.093, 0.046], skin);
      }
    }
    // Small sculpted facial details remain visible in profile and three quarter views.
    E([0.115, -0.012, 0], [0.067, 0.071, 0.057], skin);
    E([0.123, -0.039, 0], [0.05, 0.043, 0.061], skin);
    for (const q of [-1, 1]) {
      E([0.097, 0.031, q * 0.051], [0.031, 0.024, 0.043], '#f1e9df');
      E([0.112, 0.031, q * 0.052], [0.017, 0.019, 0.019], '#3f3330');
      E([0.094, 0.054, q * 0.051], [0.02, 0.012, 0.041], hair);
    }
    E([0.111, -0.074, 0], [0.022, 0.014, 0.056], '#94685a');
    // A slightly lighter lower lip catches the studio lighting.
    E([0.112, -0.083, 0], [0.014, 0.009, 0.037], '#b48670');
  }

  function human(
    root: Vec3,
    dir: number,
    kind: string,
    arms: [Vec3, Vec3] | null,
    walk = 0,
    angle: number | null = null
  ) {
    const rider = kind === 'rider';
    const packer = kind === 'packer';
    const skin = rider ? '#bd9373' : packer ? '#c7a180' : '#b98c71';
    const shirt = rider ? '#3a4144' : packer ? '#f0efec' : '#dfdfdf';
    const pants = rider ? '#30373b' : packer ? '#656b70' : '#73777b';
    const shoe = rider ? '#303638' : '#55595c';
    const a = angle ?? (dir === -1 ? Math.PI : 0);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const b: Basis3 = [
      [ca, 0, sa],
      [0, 1, 0],
      [-sa, 0, ca],
    ];
    const M = (p: Vec3): Vec3 => [
      root[0] + ca * p[0] - sa * p[2],
      root[1] + p[1],
      root[2] + sa * p[0] + ca * p[2],
    ];
    const E = (p: Vec3, s: Vec3, c: string) => ell(M(p), s, c, b);
    const S = (u: Vec3, v: Vec3, w: number, d: number, c: string) =>
      gentleLimb(M(u), M(v), w, d, c);
    // Fitted shirt and rounded shoulders, waist and hips.
    E([-0.01, 1.115, 0], [0.275, 0.51, 0.401], shirt);
    E([-0.004, 0.951, 0], [0.251, 0.281, 0.342], shirt);
    E([-0.007, 0.848, 0], [0.265, 0.197, 0.342], pants);
    E([0.004, 1.352, 0], [0.126, 0.161, 0.132], skin);
    if (rider) {
      for (const q of [-1, 1]) E([-0.008, 1.251, q * 0.182], [0.211, 0.073, 0.038], C.yellow);
    } else if (packer) {
      // Subtle small yellow accent on the Gallery Sports staff polo.
      E([0.126, 1.217, 0.075], [0.018, 0.067, 0.071], C.yellow);
    }
    naturalHead(M([0.002, 1.53, 0]), b, kind, skin);
    for (const i of [-1, 1]) {
      const phase = walk * 2 * Math.PI + (i === 1 ? 0 : Math.PI);
      const dx = walk ? Math.sin(phase) * 0.132 : 0;
      const dy = walk ? Math.max(0, Math.sin(phase)) * 0.081 : 0;
      const hip: Vec3 = [-0.006, 0.842, i * 0.11];
      const knee: Vec3 = [dx * 0.57, 0.465, i * 0.111];
      const foot: Vec3 = [dx, 0.125 + dy, i * 0.112];
      S(hip, knee, 0.183, 0.171, pants);
      S(knee, foot, 0.135, 0.124, pants);
      E(knee, [0.138, 0.143, 0.133], pants);
      shoes(M(foot), b[0], b, shoe, rider ? '#4a5053' : '#dfdfdd');
      const shoulder: Vec3 = [0.002, 1.256, i * 0.184];
      const wrist: Vec3 = arms ? arms[i === -1 ? 0 : 1] : [0.018, 0.849, i * 0.206];
      const elbow: Vec3 = [
        (shoulder[0] + wrist[0]) * 0.5 - 0.071,
        (shoulder[1] + wrist[1]) * 0.5 - 0.08,
        i * 0.223,
      ];
      E(shoulder, [0.173, 0.207, 0.181], shirt);
      if (rider) {
        S(shoulder, elbow, 0.147, 0.14, shirt);
        S(elbow, wrist, 0.119, 0.112, shirt);
        E(elbow, [0.125, 0.126, 0.118], shirt);
      } else {
        const sleeveEnd = mix(shoulder, elbow, 0.51);
        S(shoulder, sleeveEnd, 0.149, 0.144, shirt);
        S(sleeveEnd, elbow, 0.113, 0.109, skin);
        S(elbow, wrist, 0.104, 0.1, skin);
        E(elbow, [0.109, 0.108, 0.108], skin);
      }
      handModel(M(wrist), M(elbow), skin);
    }
  }

  // Original low-poly sportbike geometry: R15 V3-inspired full fairing, tank,
  // twin-light nose, smoked screen, sharp tail and alloy wheels.
  const sportModels: Record<string, SportModelEntry> = {};

  function sportShape(
    key: string,
    origin: Vec3,
    vertices: Vec3[],
    faces: number[][],
    color: string
  ) {
    let model = sportModels[key];
    if (!model) {
      const center = mul(
        vertices.reduce<Vec3>((a, b) => add(a, b), [0, 0, 0]),
        1 / vertices.length
      );
      const info: SportFaceInfo[] = [];
      const verts: number[] = [];
      const indices: number[] = [];
      for (const f of faces) {
        const points = f.map((i) => vertices[i]);
        let fn = norm(cross(sub(points[1], points[0]), sub(points[2], points[0])));
        const fc = mul(
          points.reduce<Vec3>((a, b) => add(a, b), [0, 0, 0]),
          1 / points.length
        );
        if (dot(fn, sub(fc, center)) < 0) fn = mul(fn, -1);
        info.push({ points, n: fn });
        const base = verts.length / 6;
        for (const v of points) verts.push(...v, ...fn);
        for (let i = 1; i < points.length - 1; i++) indices.push(base, base + i, base + i + 1);
      }
      model = sportModels[key] = { info };
      if (gl) meshes[key] = build(verts, indices);
    }
    if (gl) {
      drawMesh(key, origin, [1, 1, 1], color);
      return;
    }
    for (const f of model.info) {
      if (dot(f.n, CF) < 0.012) continue;
      const ps = f.points.map((v) => add(v, origin));
      const d = ps.map(project).reduce((a, b) => a + b.d, 0) / ps.length;
      poly(ps, bright(color, f.n), d, 0, rgbShade(color, 0.84), 0.45);
    }
  }

  function loft(key: string, origin: Vec3, sections: [number, number, number, number][], color: string) {
    const vertices: Vec3[] = [];
    const faces: number[][] = [];
    for (const [x, lo, hi, w] of sections) {
      const h = hi - lo;
      const mid = lo + h * 0.5;
      vertices.push(
        [x, hi, 0],
        [x, hi - h * 0.12, w * 0.68],
        [x, mid + h * 0.15, w],
        [x, lo + h * 0.14, w * 0.68],
        [x, lo, 0],
        [x, lo + h * 0.14, -w * 0.68],
        [x, mid + h * 0.15, -w],
        [x, hi - h * 0.12, -w * 0.68]
      );
    }
    for (let j = 0; j < sections.length - 1; j++) {
      for (let k = 0; k < 8; k++) {
        const a = j * 8 + k;
        const b = j * 8 + ((k + 1) % 8);
        faces.push([a, b, b + 8, a + 8]);
      }
    }
    faces.push([0, 7, 6, 5, 4, 3, 2, 1]);
    const a = (sections.length - 1) * 8;
    faces.push([a, a + 1, a + 2, a + 3, a + 4, a + 5, a + 6, a + 7]);
    sportShape(key, origin, vertices, faces, color);
  }

  function sportSurface(points: Vec3[], color: string, normal: Vec3, depthBias = 0.035) {
    if (gl) {
      const a = points[0];
      const xs = points.map((x) => sub(x, a));
      const key =
        'decal_' +
        color +
        '_' +
        points.length +
        '_' +
        xs.map((v) => v.map((n) => n.toFixed(3)).join(',')).join(':');
      const cached = sportModels[key];
      if (!cached) {
        const v: number[] = [];
        const ix: number[] = [];
        for (const p of xs) v.push(...p, ...normal);
        for (let i = 1; i < xs.length - 1; i++) ix.push(0, i, i + 1);
        meshes[key] = build(v, ix);
        sportModels[key] = { info: [] };
      }
      drawMesh(key, a, [1, 1, 1], color);
      return;
    }
    if (dot(normal, CF) > 0.008) {
      const d = points.map(project).reduce((a, b) => a + b.d, 0) / points.length;
      poly(points, bright(color, normal), d + depthBias, 0, null, 0.3);
    }
  }

  function sportWheel(x: number, y: number, z: number, spin: number, rear = false) {
    const D = rear ? 0.73 : 0.7;
    const b: Basis3 = [
      [1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
    ];
    const W = rear ? 0.94 : 0.68;
    drawMesh('torus', [x, y, z], [D, W, D], C.black, b);
    drawMesh('torus', [x, y, z], [D * 0.77, 0.45, D * 0.77], C.char, b);
    // Five sculpted alloy spokes with silver brake rotors, rotating along the road.
    for (let j = 0; j < 5; j++) {
      const a = spin + (j * Math.PI * 2) / 5;
      const a2 = a + 0.32;
      for (const side of [-1, 1]) {
        const zz = z + side * 0.045;
        const p: Vec3 = [x + Math.cos(a) * 0.055, y + Math.sin(a) * 0.055, zz];
        const q: Vec3 = [x + Math.cos(a2) * 0.248, y + Math.sin(a2) * 0.248, zz];
        cylinderBetween(p, q, 0.026, C.gray);
      }
    }
    cylinderBetween([x, y, z - 0.075], [x, y, z + 0.075], 0.068, C.silver);
    const rotorR = rear ? 0.136 : 0.202;
    const zz = z + 0.087;
    drawMesh('torus', [x, y, zz], [rotorR * 2, 0.035, rotorR * 2], C.silver, b);
    for (let i = 0; i < 8; i++) {
      const a = spin + (i * Math.PI) / 4;
      cylinderBetween(
        [x + 0.07 * Math.cos(a), y + 0.07 * Math.sin(a), zz],
        [x + rotorR * 0.78 * Math.cos(a + 0.12), y + rotorR * 0.78 * Math.sin(a + 0.12), zz],
        0.01,
        C.silver
      );
    }
    if (!rear) round([x - 0.13, y + 0.11, z + 0.11], [0.11, 0.135, 0.07], C.gray);
  }

  function bike(x: number, z: number, tm: number) {
    const y = Math.sin(tm * 8) * 0.012;
    const spin = tm * 7.5;
    const p = (a: number, b: number, c: number): Vec3 => [x + a, b + y, z + c];
    const o = p(0, 0, 0);
    const pearl = '#f5f6f5';
    const dark = '#343b3f';
    const smoke = '#75858a';
    const metal = '#afb6b7';
    const trim = '#cdd1d2';
    const yellow = C.yellow;
    floorShadow(x, z, 2.5, 1.22);
    sportWheel(x - 0.89, 0.37 + y, z, spin, true);
    sportWheel(x + 0.88, 0.36 + y, z, spin, false);
    // Sportbike diamond frame, monoshock, rear swingarm and inverted front forks.
    for (const q of [-1, 1]) {
      cylinderBetween(p(-0.89, 0.37, q * 0.105), p(-0.26, 0.7, q * 0.15), 0.044, metal);
      cylinderBetween(p(-0.3, 0.73, q * 0.12), p(0.44, 1.01, q * 0.12), 0.037, dark);
      cylinderBetween(p(0.88, 0.36, q * 0.12), p(0.63, 1.15, q * 0.12), 0.041, metal);
      cylinderBetween(p(0.78, 0.64, q * 0.12), p(0.63, 1.15, q * 0.12), 0.051, C.gray);
    }
    cylinderBetween(p(-0.58, 0.57, 0), p(-0.29, 0.91, 0), 0.064, metal);
    round(p(-0.12, 0.66, 0), [0.51, 0.32, 0.42], C.char);
    // Upswept exhaust and compact rear wheel hugger.
    cylinderBetween(p(-0.49, 0.41, 0.26), p(-0.91, 0.65, 0.26), 0.085, metal);
    cylinderBetween(p(-0.91, 0.65, 0.26), p(-1.03, 0.71, 0.26), 0.071, dark);
    loft(
      'r15_fender',
      o,
      [
        [0.49, 0.66, 0.7, 0.13],
        [0.67, 0.7, 0.77, 0.15],
        [0.86, 0.75, 0.82, 0.16],
        [1.03, 0.7, 0.77, 0.15],
        [1.14, 0.63, 0.68, 0.11],
      ],
      pearl
    );
    loft(
      'r15_rear_hugger',
      o,
      [
        [-1.04, 0.68, 0.72, 0.13],
        [-0.89, 0.73, 0.77, 0.16],
        [-0.64, 0.65, 0.71, 0.13],
      ],
      dark
    );
    // Main sculpted tank with pronounced shoulder and compact stepped rider seat.
    loft(
      'r15_tank',
      o,
      [
        [-0.34, 0.88, 1.07, 0.15],
        [-0.15, 0.88, 1.25, 0.23],
        [0.12, 0.91, 1.31, 0.275],
        [0.32, 0.94, 1.24, 0.24],
        [0.48, 0.97, 1.13, 0.15],
      ],
      pearl
    );
    loft(
      'r15_tank_top',
      o,
      [
        [-0.25, 1.07, 1.085, 0.11],
        [-0.1, 1.235, 1.255, 0.155],
        [0.12, 1.29, 1.31, 0.17],
        [0.32, 1.225, 1.246, 0.14],
      ],
      dark
    );
    loft(
      'r15_central_dark',
      o,
      [
        [-0.52, 0.61, 0.98, 0.15],
        [-0.31, 0.55, 1.04, 0.21],
        [0.1, 0.48, 0.96, 0.23],
        [0.45, 0.58, 0.95, 0.2],
      ],
      dark
    );
    loft(
      'r15_lower_fairing',
      o,
      [
        [-0.35, 0.45, 0.75, 0.13],
        [-0.1, 0.43, 0.91, 0.22],
        [0.21, 0.45, 1.0, 0.29],
        [0.46, 0.57, 1.06, 0.27],
        [0.67, 0.79, 1.08, 0.18],
      ],
      pearl
    );
    // Distinct angular body panels and vent-like graphic sweep (small Gallery Sports yellow accent).
    for (const q of [-1, 1]) {
      sportSurface(
        [
          p(-0.29, 0.7, q * 0.177),
          p(-0.05, 0.92, q * 0.255),
          p(0.35, 1.025, q * 0.27),
          p(0.52, 0.91, q * 0.25),
          p(0.1, 0.72, q * 0.297),
        ],
        dark,
        [0, 0, q],
        0.045
      );
      sportSurface(
        [
          p(-0.15, 0.7, q * 0.21),
          p(0.12, 0.79, q * 0.287),
          p(0.48, 0.93, q * 0.264),
          p(0.37, 0.866, q * 0.28),
          p(0, 0.7, q * 0.26),
        ],
        yellow,
        [0, 0, q],
        0.065
      );
      sportSurface(
        [
          p(0.3, 0.62, q * 0.286),
          p(0.46, 0.77, q * 0.271),
          p(0.28, 0.71, q * 0.292),
          p(0.06, 0.53, q * 0.23),
        ],
        trim,
        [0, 0, q],
        0.06
      );
    }
    // Angular twin-headlight front face, long clear windscreen and dark central intake.
    loft(
      'r15_nose',
      o,
      [
        [0.46, 0.91, 1.21, 0.245],
        [0.69, 0.95, 1.2, 0.25],
        [0.89, 0.97, 1.15, 0.19],
        [1.08, 0.96, 1.04, 0.065],
      ],
      pearl
    );
    loft(
      'r15_screen',
      o,
      [
        [0.49, 1.15, 1.41, 0.15],
        [0.66, 1.14, 1.34, 0.2],
        [0.83, 1.12, 1.23, 0.18],
        [0.96, 1.075, 1.12, 0.065],
      ],
      smoke
    );
    for (const q of [-1, 1]) {
      // The narrow, slanted lights on either side of the nose.
      sportSurface(
        [
          p(0.84, 1.112, q * 0.208),
          p(1.022, 1.057, q * 0.116),
          p(1.056, 1.018, q * 0.094),
          p(0.89, 1.035, q * 0.183),
        ],
        dark,
        [0.6, 0, q * 0.8],
        0.078
      );
      sportSurface(
        [
          p(0.88, 1.088, q * 0.205),
          p(1.02, 1.053, q * 0.121),
          p(1.03, 1.033, q * 0.111),
          p(0.91, 1.052, q * 0.186),
        ],
        '#f7fcf5',
        [0.6, 0, q * 0.8],
        0.092
      );
      cylinderBetween(p(0.61, 1.25, q * 0.17), p(0.58, 1.37, q * 0.36), 0.017, dark);
      round(p(0.56, 1.38, q * 0.39), [0.16, 0.075, 0.11], dark);
    }
    sportSurface(
      [
        p(1.083, 1.035, -0.05),
        p(1.092, 0.982, -0.035),
        p(1.092, 0.982, 0.035),
        p(1.083, 1.035, 0.05),
      ],
      dark,
      [1, 0, 0],
      0.025
    );
    // Raised tail and pillion. Parcel is secured above the rear seat, not a truck-style box.
    loft(
      'r15_tail',
      o,
      [
        [-1.17, 1.03, 1.18, 0.08],
        [-0.99, 0.98, 1.19, 0.2],
        [-0.75, 0.91, 1.16, 0.245],
        [-0.44, 0.87, 1.05, 0.19],
      ],
      pearl
    );
    loft(
      'r15_split_seat',
      o,
      [
        [-0.88, 1.14, 1.192, 0.155],
        [-0.67, 1.11, 1.164, 0.19],
        [-0.49, 0.975, 1.04, 0.2],
        [-0.3, 0.98, 1.048, 0.18],
      ],
      dark
    );
    round(p(-1.15, 1.125, 0), [0.075, 0.055, 0.17], C.gray);
    round(p(-0.93, 1.19, 0), [0.5, 0.044, 0.46], dark);
    stripeParcel(x - 0.93, 1.215 + y, z, 0.48, 0.44, 0.47);
    // Tether strap and clip-on bars.
    for (const q of [-1, 1]) {
      cylinderBetween(p(-1.12, 1.2, q * 0.18), p(-0.74, 1.2, q * 0.18), 0.014, C.gray);
    }
    cylinderBetween(p(0.5, 1.13, -0.29), p(0.5, 1.13, 0.29), 0.024, dark);

    // Human sport rider, same character as pickup and final handover.
    const hip = p(-0.35, 1.08, 0);
    const torso = p(0.01, 1.36, 0);
    const shoulderCenter = p(0.09, 1.47, 0);
    const headCenter = p(0.27, 1.71, 0);
    const shirt = '#3a4144';
    const pants = '#30373b';
    const skin = '#bd9373';
    const spine = norm(sub(shoulderCenter, hip));
    const torsoBasis: Basis3 = [[spine[1], -spine[0], 0], spine, [0, 0, 1]];
    ell(mix(hip, torso, 0.62), [0.276, 0.497, 0.385], shirt, torsoBasis);
    ell(hip, [0.27, 0.251, 0.338], pants, torsoBasis);
    gentleLimb(p(0.14, 1.51, 0), p(0.23, 1.61, 0), 0.121, 0.118, skin);
    naturalHead(headCenter, I, 'rider', skin);
    for (const q of [-1, 1]) {
      const knee = p(0.14, 0.83, q * 0.26);
      const foot = p(-0.24, 0.53, q * 0.25);
      const shoulder = p(0.09, 1.455, q * 0.19);
      const elbow = p(0.31, 1.27, q * 0.3);
      const hand = p(0.5, 1.13, q * 0.28);
      ell(shoulder, [0.172, 0.193, 0.178], shirt, torsoBasis);
      ell(add(shoulder, [0, 0.018, q * 0.077]), [0.19, 0.06, 0.035], C.yellow, torsoBasis);
      gentleLimb(add(hip, [0, 0, q * 0.115]), knee, 0.195, 0.179, pants);
      gentleLimb(knee, foot, 0.138, 0.127, pants);
      ell(knee, [0.155, 0.16, 0.141], pants);
      shoes(foot, [1, 0, 0], I, '#32383a', '#575d60');
      gentleLimb(shoulder, elbow, 0.142, 0.136, shirt);
      gentleLimb(elbow, hand, 0.117, 0.109, shirt);
      ell(elbow, [0.12, 0.125, 0.115], shirt);
      handModel(hand, elbow, '#42474a');
    }
  }

  function tree(x: number, z: number) {
    cylinderBetween([x, 0, z], [x, 0.58, z], 0.037, C.silver);
    ball([x, 0.71, z], [0.48, 0.52, 0.43], C.lightGray);
    ball([x + 0.13, 0.63, z], [0.36, 0.4, 0.34], C.soft);
  }

  function streetLamp(x: number, z: number) {
    cylinderBetween([x, 0, z], [x, 1.56, z], 0.025, C.silver);
    cylinderBetween([x, 1.56, z], [x, 1.56, z - 0.32], 0.025, C.silver);
    round([x, 1.52, z - 0.32], [0.24, 0.08, 0.18], C.white);
  }

  function house(x: number, z: number) {
    round([x, 0.75, z], [1.32, 1.5, 0.07], C.white);
    round([x, 1.55, z], [1.5, 0.1, 0.14], C.lightGray);
    round([x, 0.64, z + 0.055], [0.55, 1.22, 0.04], C.soft);
    round([x, 0.65, z + 0.08], [0.47, 1.11, 0.024], C.white);
    ball([x + 0.16, 0.58, z + 0.11], 0.055, C.gray);
    round([x, 0.035, z + 0.23], [0.76, 0.07, 0.5], C.lightGray);
  }

  // Canvas fallback: the same model-space animation, projected onto a lightweight
  // painter renderer. This also runs in browsers where WebGL is disabled.
  let cp: CpuDrawItem[] = [];
  let CW = 0;
  let CH = 0;
  let CS = 1;
  let CE: Vec3 = [0, 0, 0];
  let CR: Vec3 = [1, 0, 0];
  let CU: Vec3 = [0, 1, 0];
  let CF: Vec3 = [0, 0, 1];
  let seq = 0;

  function cpuViewport(cam: CameraSpec): boolean {
    if (!ctx) return false;
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    CW = r.width;
    CH = r.height;
    const w = Math.round(CW * d);
    const h = Math.round(CH * d);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    cp = [];
    seq = 0;
    CE = cam.center;
    CF = norm(cam.eye);
    CR = norm(cross([0, 1, 0], CF));
    CU = cross(CF, CR);
    CS = CH / (cam.height * 2);
    return true;
  }

  function project(p: Vec3) {
    const q = sub(p, CE);
    return { x: CW * 0.5 + dot(q, CR) * CS, y: CH * 0.5 - dot(q, CU) * CS, d: dot(p, CF) };
  }

  function rgbShade(c: string, f: number): string {
    return (
      'rgb(' +
      rgb(c)
        .map((v) => Math.round(Math.min(255, Math.max(0, v * 255 * f))))
        .join(',') +
      ')'
    );
  }

  function bright(c: string, n: Vec3): string {
    const L = norm([-0.65, 1, 0.72]);
    const D = Math.max(0, dot(n, L));
    const hemi = 0.65 + 0.12 * Math.max(n[1], 0) + 0.1 * Math.max(0, dot(n, norm([0.8, 0.35, -0.4])));
    return rgbShade(c, hemi + D * 0.37);
  }

  function push(depth: number, layer: number, draw: () => void) {
    cp.push({ depth, layer, order: seq++, draw });
  }

  function ellipseData(vectors: Vec3[]): [number, number, number] {
    let xx = 0;
    let xy = 0;
    let yy = 0;
    for (const a of vectors) {
      const vx = dot(a, CR) * CS;
      const vy = -dot(a, CU) * CS;
      xx += vx * vx;
      xy += vx * vy;
      yy += vy * vy;
    }
    const D = Math.sqrt((xx - yy) ** 2 + 4 * xy * xy);
    const r1 = Math.sqrt(Math.max(0.02, (xx + yy + D) / 2));
    const r2 = Math.sqrt(Math.max(0.02, (xx + yy - D) / 2));
    const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
    return [r1, r2, angle];
  }

  function drawElliptic(p: Vec3, v: Vec3[], c: string, layer = 0, shade = true, depthBias = 0) {
    if (!ctx) return;
    const q = project(p);
    const [rx, ry, a] = ellipseData(v);
    push(q.d + depthBias, layer, () => {
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(a);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(-0.35, -0.4, 0.04, 0, 0, 1.03);
      g.addColorStop(0, rgbShade(c, 1.13));
      g.addColorStop(0.62, rgbShade(c, 0.97));
      g.addColorStop(1, rgbShade(c, 0.73));
      ctx.fillStyle = shade ? g : c;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function poly(
    points: Vec3[],
    fill: string,
    depth: number | undefined,
    layer: number,
    stroke: string | null = null,
    rounded = 0
  ) {
    if (!ctx) return;
    const pp = points.map(project);
    push(depth ?? pp.reduce((a, b) => a + b.d, 0) / pp.length, layer, () => {
      ctx.beginPath();
      if (rounded && pp.length === 4) {
        for (let i = 0; i < pp.length; i++) {
          const p = pp[i];
          const prev = pp[(i + pp.length - 1) % pp.length];
          const next = pp[(i + 1) % pp.length];
          const d1 = Math.hypot(prev.x - p.x, prev.y - p.y);
          const d2 = Math.hypot(next.x - p.x, next.y - p.y);
          const r = Math.min(rounded, d1 * 0.15, d2 * 0.15);
          const a = {
            x: p.x + ((prev.x - p.x) * r) / (d1 || 1),
            y: p.y + ((prev.y - p.y) * r) / (d1 || 1),
          };
          const b = {
            x: p.x + ((next.x - p.x) * r) / (d2 || 1),
            y: p.y + ((next.y - p.y) * r) / (d2 || 1),
          };
          if (i) ctx.lineTo(a.x, a.y);
          else ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(p.x, p.y, b.x, b.y);
        }
      } else {
        pp.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.42;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    });
  }

  function cpuMesh(
    key: string,
    p: Vec3,
    s: Vec3,
    c: string,
    b: Basis3,
    alpha: number,
    shadow: number
  ) {
    if (!ctx) return;
    const axes: Vec3[] = [mul(b[0], s[0] / 2), mul(b[1], s[1] / 2), mul(b[2], s[2] / 2)];
    const layer = p[1] < 0.13 && s[1] < 0.17 && s[0] > 0.18 ? -3 : 0;
    const q = project(p);
    if (shadow) {
      const e = ellipseData([axes[0], axes[2]]);
      push(q.d, -1, () => {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(e[2]);
        ctx.scale(e[0], e[1]);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(37,40,43,' + alpha + ')');
        g.addColorStop(0.55, 'rgba(37,40,43,' + alpha * 0.48 + ')');
        g.addColorStop(1, 'rgba(37,40,43,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      return;
    }
    if (key === 'box' || key === 'round') {
      for (let a = 0; a < 3; a++) {
        for (const sign of [-1, 1]) {
          const n = mul(b[a], sign);
          if (dot(n, CF) < 0.005) continue;
          const u = (a + 1) % 3;
          const v = (a + 2) % 3;
          const f = add(p, mul(axes[a], sign));
          const points: Vec3[] = [
            add(add(f, axes[u]), axes[v]),
            add(sub(f, axes[u]), axes[v]),
            sub(sub(f, axes[u]), axes[v]),
            add(sub(f, axes[v]), axes[u]),
          ];
          const dep = project(f).d;
          const st = rgbShade(c, 0.78);
          if (layer === -3) {
            const special = p[1] > 0.015 ? -0.8 : p[1] > -0.01 ? -2 : -4;
            poly(points, bright(c, n), dep, special, st, key === 'round' ? 1.45 : 0.65);
          } else {
            poly(points, bright(c, n), dep, 0, st, key === 'round' ? 1.7 : 0.65);
          }
        }
      }
    } else if (key === 'sphere') {
      drawElliptic(p, axes, c, layer, true);
    } else if (key === 'cyl') {
      const a = sub(p, axes[1]);
      const z = add(p, axes[1]);
      const pa = project(a);
      const pz = project(z);
      const dx = pz.x - pa.x;
      const dy = pz.y - pa.y;
      const L = Math.hypot(dx, dy);
      const radius = Math.max(0.12, (len(axes[0]) + len(axes[2])) * 0.5 * CS);
      const n = [-dy / (L || 1), dx / (L || 1)];
      if (L > 0.4) {
        push(q.d, 0, () => {
          ctx.beginPath();
          ctx.moveTo(pa.x + n[0] * radius, pa.y + n[1] * radius);
          ctx.lineTo(pz.x + n[0] * radius, pz.y + n[1] * radius);
          ctx.lineTo(pz.x - n[0] * radius, pz.y - n[1] * radius);
          ctx.lineTo(pa.x - n[0] * radius, pa.y - n[1] * radius);
          ctx.closePath();
          const g = ctx.createLinearGradient(
            q.x + n[0] * radius,
            q.y + n[1] * radius,
            q.x - n[0] * radius,
            q.y - n[1] * radius
          );
          g.addColorStop(0, rgbShade(c, 0.73));
          g.addColorStop(0.5, rgbShade(c, 1.07));
          g.addColorStop(1, rgbShade(c, 0.83));
          ctx.fillStyle = g;
          ctx.fill();
        });
      }
      const end = dot(b[1], CF) > 0 ? z : a;
      drawElliptic(end, [axes[0], axes[2]], c, 0, true, 0.002);
    } else if (key === 'torus') {
      const a = ellipseData([axes[0], axes[2]]);
      push(q.d, 0, () => {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(a[2]);
        ctx.scale(a[0], a[1]);
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.arc(0, 0, 0.61, 0, Math.PI * 2, true);
        const g = ctx.createLinearGradient(-0.5, -1, 0.5, 1);
        g.addColorStop(0, rgbShade(c, 1.25));
        g.addColorStop(1, rgbShade(c, 0.75));
        ctx.fillStyle = g;
        ctx.fill('evenodd');
        ctx.restore();
      });
    }
  }

  function cpuFlush() {
    cp.sort((a, b) => a.layer - b.layer || (a.layer < 0 ? a.order - b.order : a.depth - b.depth));
    for (const i of cp) i.draw();
    cp = [];
  }

  function viewport(cam: CameraSpec): boolean {
    if (!gl) return cpuViewport(cam);
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const d = Math.min(window.devicePixelRatio || 1, 1.8);
    const w = Math.round(rect.width * d);
    const h = Math.round(rect.height * d);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    lastMesh = null;
    const center = cam.center;
    const eye = add(center, cam.eye);
    const vp = matmul(ortho((cam.height * w) / h, cam.height), lookAt(eye, center));
    gl.uniformMatrix4fv(un.uVP, false, vp);
    gl.uniform3fv(un.uEye, eye);
    return true;
  }

  const camera: CameraSpec[] = [
    { center: [0, 0.87, 0], eye: [4.5, 3.05, 6.9], height: 1.38 },
    { center: [0, 0.87, 0], eye: [4.5, 3.05, 6.9], height: 1.38 },
    { center: [0, 0.8, 0], eye: [4.0, 2.8, 7.3], height: 1.43 },
    { center: [0.08, 0.79, 0], eye: [3.8, 2.6, 7.5], height: 1.48 },
    { center: [0, 0.84, 0], eye: [3.5, 2.45, 8.0], height: 1.52 },
    { center: [0.04, 0.85, 0], eye: [3.2, 2.25, 7.5], height: 1.39 },
  ];

  function render(tm: number) {
    if (!viewport(camera[stage])) return;
    // Each animated state is a view of the same parcel. Stages 0 and 1 share the same scene.
    if (stage === 0) {
      table(0.35, 1.65, 1.18);
      packageWalls(0.35, 0.835, 0);
      flaps(0.35, 0.835, 0, 0.9, 0.58, 0.76, 0, 0);
      const drop = ease(0.25, 2.95, tm);
      const py = 0.88 + 0.81 * (1 - drop);
      const rel = ease(2.96, 3.65, tm);
      human([-0.8, 0, 0], 1, 'packer', [
        [0.88 - 0.37 * rel, Math.max(1.03, py + 0.08) + 0.16 * rel, -0.26],
        [0.88 - 0.37 * rel, Math.max(1.03, py + 0.08) + 0.16 * rel, 0.26],
      ]);
      folded(0.35, py, 0);
    } else if (stage === 1) {
      table(0.35, 1.65, 1.18);
      packageWalls(0.35, 0.835, 0);
      folded(0.35, 0.88, 0);
      const x = ease(0.15, 1.6, tm);
      const z = ease(1.1, 2.65, tm);
      human([-0.8, 0, 0], 1, 'packer', [
        [0.68 + 0.12 * z, 1.43 + 0.18 * Math.sin(Math.PI * z), -0.28],
        [0.68 + 0.12 * z, 1.43 + 0.18 * Math.sin(Math.PI * z), 0.28],
      ]);
      flaps(0.35, 0.835, 0, 0.9, 0.58, 0.76, x, z);
      const p = ease(2.45, 3.55, tm);
      if (p > 0.002) {
        box([0.35, 1.478, -0.38 + 0.38 * p], [0.185, 0.019, 0.76 * p], C.yellow);
        box([0.35, 1.415 - 0.29 * p, 0.39], [0.185, 0.58 * p, 0.014], C.yellow);
      }
    } else if (stage === 2) {
      conveyor();
      const u = ease(0, 4.35, tm);
      stripeParcel(-1.41 + 2.79 * u, 0.89, 0, 0.72, 0.65, 0.6);
    } else if (stage === 3) {
      conveyor(-1.23, 2.52, 0.81);
      const walkIn = ease(0.1, 1.4, tm);
      const grab = ease(1.3, 2.35, tm);
      const lift = ease(2.24, 3.1, tm);
      const out = ease(3.2, 5.65, tm);
      const rx = 1.57 - 0.72 * walkIn + 0.81 * out;
      const rz = 0;
      const handA: Vec3 = [0.16 + grab * 0.33, 0.97 + lift * 0.14, -0.24];
      const handB: Vec3 = [0.16 + grab * 0.33, 0.97 + lift * 0.14, 0.24];
      const turn = ease(3.05, 3.85, tm);
      const angle = Math.PI * (1 - turn);
      floorShadow(rx, rz, 0.67, 0.51);
      human([rx, 0, rz], -1, 'rider', [handA, handB], tm < 1.4 || tm > 3.65 ? tm * 0.82 : 0, angle);
      const cx = (rx + 0.49 * Math.cos(angle)) * lift;
      const cz = 0.49 * Math.sin(angle) * lift;
      const by = 0.89 + 0.03 * lift;
      stripeParcel(cx, by, cz, 0.63, 0.56, 0.58);
    } else if (stage === 4) {
      // Infinite road loop. Only an explicit delivered status can advance to handover.
      slab(0, 0, 5.2, 2.15);
      box([0, 0.002, 0], [5.15, 0.035, 1.54], C.road);
      box([0, 0.026, 0.82], [5.15, 0.038, 0.12], C.white);
      box([0, 0.026, -0.82], [5.15, 0.038, 0.12], C.white);
      for (let i = 0; i < 8; i++) {
        const x = -2.52 + (((i * 0.75 - tm * 1.05) % 5.25) + 5.25) % 5.25;
        if (x < 2.48) box([x, 0.024, 0.02], [0.29, 0.012, 0.032], C.white);
      }
      for (let i = 0; i < 4; i++) {
        const x = -2.3 + (((i * 1.6 - tm * 0.53) % 5.5) + 5.5) % 5.5;
        if (x < 2.3) tree(x, -1.01);
      }
      for (let i = 0; i < 3; i++) {
        const x = -2.4 + (((i * 2 - tm * 0.63) % 6) + 6) % 6;
        if (x < 2.3) streetLamp(x, -1.05);
      }
      bike(-0.1, 0.26, tm);
    } else {
      slab(0, 0, 3.1, 1.65);
      house(0.66, -0.62);
      const exchange = ease(0.7, 2.15, tm);
      const release = ease(2.16, 3.15, tm);
      floorShadow(-0.74, 0.15, 0.81, 0.65);
      floorShadow(0.8, 0.15, 0.81, 0.65);
      const rh: Vec3 = [0.36 + 0.26 * exchange - 0.24 * release, 1.1 - 0.21 * release, -0.235];
      const rh2: Vec3 = [rh[0], rh[1], 0.235];
      const ch: Vec3 = [0.18 + 0.43 * exchange - 0.16 * release, 1.01 + 0.1 * exchange, -0.235];
      const ch2: Vec3 = [ch[0], ch[1], 0.235];
      human([-0.82, 0, 0.16], 1, 'rider', [rh, rh2]);
      human([0.82, 0, 0.16], -1, 'customer', [ch, ch2]);
      const px = -0.29 + 0.59 * exchange + 0.07 * release;
      stripeParcel(px, 0.95 + 0.06 * exchange, 0.16, 0.59, 0.5, 0.54);
      tickMark(0.36, 1.82, 0.35, ease(2.5, 3.4, tm));
    }
    if (!gl) cpuFlush();
  }

  function animate(now: number) {
    if (destroyed) return;
    const delta = Math.min(600, Math.max(0, now - last));
    last = now;
    if (!paused) {
      t += delta;
      if (!advance && stage < 4 && t >= stages[stage].ms + 700) t = 0;
    }
    const tm = stage === 5 ? Math.min(t / 1000, 4) : t / 1000;
    render(tm);
    rafId = requestAnimationFrame(animate);
  }

  notifyPaused();
  rafId = requestAnimationFrame(animate);

  return {
    setOrderStatus(status: GearInMotionStatusKey) {
      if (!(status in GEAR_IN_MOTION_STATUS_MAP)) return false;
      const nextStage = GEAR_IN_MOTION_STATUS_MAP[status];
      if (nextStage !== stage) {
        select(nextStage);
      }
      return true;
    },
    getOrderStatus() {
      return stages[stage].title;
    },
    setPaused(nextPaused: boolean) {
      paused = nextPaused;
      if (stage === 5 && paused && t < 4000) {
        t = 4000;
      }
      notifyPaused();
    },
    togglePaused() {
      paused = !paused;
      if (stage === 5 && paused && t < 4000) {
        t = 4000;
      }
      notifyPaused();
      return paused;
    },
    isPaused() {
      return paused;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      if (gl) {
        for (const m of Object.values(meshes)) {
          if (m.v) gl.deleteBuffer(m.v);
          if (m.i) gl.deleteBuffer(m.i);
        }
        if (prog) gl.deleteProgram(prog);
      }
    },
  };
}
