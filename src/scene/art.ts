// What is drawn by hand for the 3D view: smooth carving, and a picture to put in the frame.
import * as THREE from 'three';
import type { Holds, Mesh } from '../types.ts';

type Seam = [number, number, number, number]; // a stitch, from one point to another

/** Smooth over gentle bends, so carving looks carved, and keep real edges crisp. */
export const smooth = ({ pos, idx }: Mesh) => {
  const n = idx.length;
  const p = new Float32Array(n * 3);
  const out = new Float32Array(n * 3);
  const face = new Float32Array(n);
  const start = new Uint32Array(pos.length / 3 + 1);
  for (let i = 0; i < n; i++) start[idx[i] + 1]++;
  for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
  const at = start.slice();
  const list = new Uint32Array(n);
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const ux = pos[b] - pos[a];
    const uy = pos[b + 1] - pos[a + 1];
    const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a];
    const vy = pos[c + 1] - pos[a + 1];
    const vz = pos[c + 2] - pos[a + 2];
    face[i] = uy * vz - uz * vy;
    face[i + 1] = uz * vx - ux * vz;
    face[i + 2] = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k];
      list[at[v]++] = i;
      p.set(pos.subarray(v * 3, v * 3 + 3), (i + k) * 3);
    }
  }
  for (let i = 0; i < n; i++) {
    const f = i - (i % 3);
    const [x, y, z] = [face[f], face[f + 1], face[f + 2]];
    const l = Math.hypot(x, y, z) || 1;
    let [sx, sy, sz] = [0, 0, 0];
    const v = idx[i];
    for (let k = start[v]; k < start[v + 1]; k++) {
      const g = list[k];
      const [a, b, c] = [face[g], face[g + 1], face[g + 2]];
      const m = Math.hypot(a, b, c);
      if (a * x + b * y + c * z >= 0.8 * l * m) {
        sx += a;
        sy += b;
        sz += c;
      }
    }
    const q = Math.hypot(sx, sy, sz) || 1;
    out[i * 3] = sx / q;
    out[i * 3 + 1] = sy / q;
    out[i * 3 + 2] = sz / q;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
};

/** A little embroidery on linen, to show what goes in a cloth frame. */
const stitched = (x: CanvasRenderingContext2D, W: number, H: number, u: number) => {
  x.fillStyle = '#efe5d0';
  x.fillRect(0, 0, W, H);
  x.lineWidth = 1;
  for (const [c, a] of [
    ['#d9caa9', 0.55],
    ['#fffaf0', 0.6],
  ] as const) {
    x.strokeStyle = c;
    x.globalAlpha = a;
    const o = a > 0.55 ? 2 : 0;
    x.beginPath();
    for (let i = o; i < W; i += 4) {
      x.moveTo(i + 0.5, 0);
      x.lineTo(i + 0.5, H);
    }
    for (let i = o; i < H; i += 4) {
      x.moveTo(0, i + 0.5);
      x.lineTo(W, i + 0.5);
    }
    x.stroke();
  }
  x.globalAlpha = 1;
  x.lineCap = 'round';
  const thread = (c: string, list: Seam[], w = u * 0.011) => {
    for (const [dy, col] of [
      [w * 0.45, '#00000038'],
      [0, c],
    ] as const) {
      x.strokeStyle = col;
      x.lineWidth = w;
      x.beginPath();
      for (const [a, b, p, q] of list) {
        x.moveTo(a, b + dy);
        x.lineTo(p, q + dy);
      }
      x.stroke();
    }
  };
  const [cx, cy] = [W / 2, H / 2];
  const R = u * 0.31;
  const ring: Seam[] = [];
  const n = 64;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * 6.283, ((i + 0.72) / n) * 6.283];
    ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a), cx + R * Math.cos(b), cy + R * Math.sin(b)]);
  }
  thread('#5d7f5b', ring);
  const leaf = (px: number, py: number, t: number, s: number, c: string) => {
    const l: Seam[] = [];
    for (let i = 0; i <= 9; i++) {
      const k = i / 9;
      const o = Math.sin(k * 3.1416) * s * 0.36;
      const [ax, ay] = [px + Math.cos(t) * s * k, py + Math.sin(t) * s * k];
      l.push(
        [ax, ay, ax - Math.sin(t) * o + Math.cos(t) * o * 0.6, ay + Math.cos(t) * o + Math.sin(t) * o * 0.6],
        [ax, ay, ax + Math.sin(t) * o + Math.cos(t) * o * 0.6, ay - Math.cos(t) * o + Math.sin(t) * o * 0.6],
      );
    }
    thread(c, l, u * 0.009);
  };
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 6.283 + 0.12;
    leaf(cx + R * Math.cos(a), cy + R * Math.sin(a), a + (i % 2 ? 0.9 : 2.5), u * 0.085, i % 3 ? '#6f9a6a' : '#8fb27a');
  }
  const bloom = (px: number, py: number, s: number, c: string, k = 8) => {
    const l: Seam[] = [];
    for (let i = 0; i < k; i++)
      for (const o of [-0.2, -0.1, 0, 0.1, 0.2]) {
        const a = (i / k) * 6.283;
        const e = s * (1 - Math.abs(o) * 1.6);
        l.push([
          px + Math.cos(a + o) * s * 0.26,
          py + Math.sin(a + o) * s * 0.26,
          px + Math.cos(a + o) * e,
          py + Math.sin(a + o) * e,
        ]);
      }
    thread(c, l, u * 0.01);
    const d: Seam[] = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      d.push([
        px + Math.cos(a) * s * 0.12,
        py + Math.sin(a) * s * 0.12,
        px + Math.cos(a) * s * 0.13,
        py + Math.sin(a) * s * 0.13,
      ]);
    }
    thread('#e8b33c', d, u * 0.02);
  };
  (
    [
      [2.2, 0.13, '#d9566b'],
      [2.95, 0.085, '#f0a694'],
      [1.5, 0.09, '#4f7fb5'],
      [5.4, 0.12, '#4f7fb5'],
      [6.1, 0.08, '#d9566b'],
      [4.7, 0.08, '#f0a694'],
    ] as const
  ).forEach(([a, s, c]) => bloom(cx + R * Math.cos(a), cy + R * Math.sin(a), u * s, c));
  const s = u * 0.013;
  const heart: Seam[] = [];
  for (let i = 0; i < 26; i++) {
    const k = -1 + (2 * (i + 0.5)) / 26;
    const f = Math.abs(k);
    const top = -Math.sqrt(Math.max(0, 0.25 - (f - 0.5) ** 2)) - 0.12;
    const low = 0.95 * (1 - f) ** 0.85 - 0.02;
    heart.push([cx + k * s * 8, cy + top * s * 9, cx + k * s * 8, cy + low * s * 9]);
  }
  thread('#c83f55', heart, u * 0.0085);
};
const HILLS = [
  ['#fdf1cf', '#fdb93c', '#f8a595', '#3f7db0', '#38507f', '#2a3150'],
  ['#d8ecec', '#fff7df', '#9cc7b4', '#5d9a86', '#38705f', '#234a41'],
  ['#f9d9c8', '#e8604c', '#e59a86', '#a65f78', '#6b4468', '#3b2c4d'],
  ['#dfe6f5', '#f7c873', '#a9b9dd', '#7088bd', '#465a92', '#2a3561'],
  ['#f6ecd9', '#d9774a', '#dcb98a', '#a98a58', '#6f6a42', '#40452f'],
  ['#1f2a4a', '#f3e7c2', '#3d4f7d', '#2f3e68', '#243054', '#182140'],
];
/** A landscape, a screen or some embroidery, as a texture. */
export const artwork = (w: number, h: number, kind: Holds, i = 0) => {
  const screen = kind === 'screen';
  const [air, ball, ...land] = HILLS[i % 6];
  const c = document.createElement('canvas');
  const s = 640 / Math.max(w, h);
  c.width = Math.max(2, Math.round(w * s));
  c.height = Math.max(2, Math.round(h * s));
  const x = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  const u = Math.min(W, H);
  if (kind === 'cloth') stitched(x, W, H, u);
  else if (screen) {
    x.fillStyle = '#e9e8e1';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#23231f';
    x.font = `600 ${u * 0.3}px system-ui, sans-serif`;
    x.textAlign = 'center';
    x.fillText('10:24', W / 2, H * 0.52);
    x.font = `${u * 0.085}px system-ui, sans-serif`;
    x.fillText('Partly sunny, 18°', W / 2, H * 0.68);
  } else {
    x.fillStyle = air;
    x.fillRect(0, 0, W, H);
    x.fillStyle = ball;
    x.beginPath();
    x.arc(
      W * [0.62, 0.3, 0.5, 0.72, 0.36, 0.6][i % 6],
      H * [0.33, 0.26, 0.42, 0.28, 0.36, 0.24][i % 6],
      u * 0.15,
      0,
      7,
    );
    x.fill();
    [
      [0.58, 0.07, 0.4],
      [0.69, 0.05, 2.6],
      [0.8, 0.045, 4.4],
      [0.91, 0.035, 1.2],
    ].forEach(([y, a, q0], j) => {
      const q = q0 + i * 1.7;
      const f = land[j];
      x.fillStyle = f;
      x.beginPath();
      x.moveTo(0, H);
      for (let i = 0; i <= 60; i++)
        x.lineTo((W * i) / 60, H * (y - a * Math.sin(q + (i / 60) * 6.5) - a * 0.35 * Math.sin(q * 2 + (i / 60) * 11)));
      x.lineTo(W, H);
      x.fill();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
