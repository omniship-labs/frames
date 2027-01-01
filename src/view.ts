// The 3D stage. It only draws; what to draw comes from the engine.
import { single } from './catalog.ts';
import { outlineOf } from './shapes.ts';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Day } from './day.ts';
import type { Holds, Info, Kind, Measure, Mesh as Solid, P2, P3, Result } from './types.ts';

export type View = 'front' | 'back' | 'apart' | 'print';
export type Stage = ReturnType<typeof createStage>;
type Body = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
type Ends = [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
type Seam = [number, number, number, number]; // a stitch, from one point to another

const TONES: Partial<Record<Kind | 'ghost', number>> = { tray: 1, board: 0.92, clamp: 0.8, back: 0.86, spacer: 0.7, bar: 0.92, foot: 0.92, base: 0.92 };

export function createStage(canvas: HTMLCanvasElement, labels: HTMLElement) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(30, 1, 1, 8000);
  const orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.enablePan = false;
  const sky = new THREE.HemisphereLight(0xffffff, 0x8f847b, 1.15); scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7); scene.add(rim);
  // The shadow on the backdrop: the frame's own outline, blurred once, then slid about as the light moves.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); veil.renderOrder = -1; scene.add(veil);
  const film = [0, 1].map(() => new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false })); veil.material.alphaMap = film[0].texture;
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -4000, 4000); const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false });
  const smear = new THREE.ShaderMaterial({ depthTest: false, uniforms: { tex: { value: null }, by: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D tex; uniform vec2 by; void main(){ float a = 0.0; float n = 0.0; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 24.0); a += w * texture2D(tex, v + by * float(i)).g; n += w; } gl_FragColor = vec4(vec3(a / n), 1.0); }' });
  const sheetOf = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), smear)); sheetOf.children[0].frustumCulled = false;
  const outline = (info: Info) => {
    const R = Math.max(info.outer[0], info.outer[1]) * 0.8; const flat = new THREE.Scene(); const g = new THREE.Group(); g.rotation.y = Math.PI; flat.add(g);
    for (const o of built.children as Body[]) if (['frame', 'back', 'foot', 'base', 'ghost'].includes(o.userData.kind)) g.add(new THREE.Mesh(o.geometry, white));
    eye.left = eye.bottom = -R; eye.right = eye.top = R; eye.updateProjectionMatrix(); const auto = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; gl.setClearColor(0x000000, 1);
    gl.setRenderTarget(film[0]); gl.clear(); gl.render(flat, eye);
    for (const k of [1, 1.9]) for (const [a, b, x, y] of [[0, 1, k, 0], [1, 0, 0, k]] as const) { smear.uniforms.tex.value = film[a].texture; smear.uniforms.by.value.set(x / 256, y / 256); gl.setRenderTarget(film[b]); gl.render(sheetOf, eye); }
    gl.setRenderTarget(null); gl.setClearColor(0x000000, 0); gl.shadowMap.autoUpdate = auto; veil.scale.set(2 * R, 2 * R, 1);
  };
  const built = new THREE.Group(); const beds = new THREE.Group(); scene.add(built, beds);
  let side: View = 'front'; let want = { open: 0, apart: 0 }; let now = { open: 0, apart: 0 }; let model: Result | null = null; let moved = false; let alive = true; let light: Pick<Day, 'side' | 'high' | 'soft'> = { side: -0.8, high: 0.6, soft: 0.3 }; let item: Measure | null = null; let room = 1; let base = 1; let close: boolean | null = null;
  let fly = null as { from: THREE.Vector3; to: THREE.Vector3; t0: number; a: THREE.Vector3; b: THREE.Vector3 } | null;
  // The page's own colours, whichever theme it is in.
  const probe = document.createElement('i'); probe.hidden = true; const around = canvas.parentElement!; around.append(probe);
  const token = (name: string) => { probe.style.color = `var(--${name})`; return new THREE.Color(getComputedStyle(probe).color); };
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // Smooth over gentle bends, so carving looks carved, and keep real edges crisp.
  const geo = ({ pos, idx }: Solid) => {
    const n = idx.length; const p = new Float32Array(n * 3); const out = new Float32Array(n * 3); const face = new Float32Array(n);
    const start = new Uint32Array(pos.length / 3 + 1); for (let i = 0; i < n; i++) start[idx[i] + 1]++; for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
    const at = start.slice(); const list = new Uint32Array(n);
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; const ux = pos[b] - pos[a]; const uy = pos[b + 1] - pos[a + 1]; const uz = pos[b + 2] - pos[a + 2]; const vx = pos[c] - pos[a]; const vy = pos[c + 1] - pos[a + 1]; const vz = pos[c + 2] - pos[a + 2];
      face[i] = uy * vz - uz * vy; face[i + 1] = uz * vx - ux * vz; face[i + 2] = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) { const v = idx[i + k]; list[at[v]++] = i; p.set(pos.subarray(v * 3, v * 3 + 3), (i + k) * 3); }
    }
    for (let i = 0; i < n; i++) {
      const f = i - (i % 3); const [x, y, z] = [face[f], face[f + 1], face[f + 2]]; const l = Math.hypot(x, y, z) || 1; let [sx, sy, sz] = [0, 0, 0]; const v = idx[i];
      for (let k = start[v]; k < start[v + 1]; k++) { const g = list[k]; const [a, b, c] = [face[g], face[g + 1], face[g + 2]]; const m = Math.hypot(a, b, c); if (a * x + b * y + c * z >= 0.8 * l * m) { sx += a; sy += b; sz += c; } }
      const q = Math.hypot(sx, sy, sz) || 1; out[i * 3] = sx / q; out[i * 3 + 1] = sy / q; out[i * 3 + 2] = sz / q;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
  };
  const wipe = (g: THREE.Group) => { for (const c of [...g.children]) { g.remove(c); c.traverse((q) => { const o = q as Partial<Body>; o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); } };
  const paint = (hex: string, k = 1) => new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(k), roughness: 0.62, metalness: 0 });
  const solid = (mesh: Solid, kind: Kind | 'ghost', color: string) => { const o = new THREE.Mesh(geo(mesh), paint(color, TONES[kind] || 1)); if (kind !== 'frame' && kind !== 'mat' && kind !== 'tray') Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: 2 }); /* walls seen edge-on would else glint through what is in front of them */ o.castShadow = o.receiveShadow = true; return o; };
  /** The two sizes, drawn beside the picture, with room for their labels. */
  const dims = new THREE.Group(); scene.add(dims); let marks: THREE.Vector3[] = [];
  const measure = (info: Info) => {
    wipe(dims); const { at } = info.picture; const [w, h] = info.recipe.holds === 'stand' ? info.outer : [info.picture.w, info.picture.h]; const [ox, oy] = [at[0][0], at.at(-1)![1]]; const far = Math.max(info.outer[0], info.outer[1]); const [X, Y] = [info.outer[0] / 2, info.outer[1] / 2]; const gap = far * 0.07; const t = far * 0.022; const k = far * 0.0042; const ink = token('backdrop-ink');
    const y = -Y - gap - (info.recipe.stand === 'hang' ? 0 : info.round ? 30 : 18); const x = X + gap; const bar = (cx: number, cy: number, a: number, b: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(a, b), new THREE.MeshBasicMaterial({ color: ink })); o.position.set(cx, cy, 0); dims.add(o); };
    bar(ox, y, w, k); bar(ox - w / 2, y, k, t * 2); bar(ox + w / 2, y, k, t * 2); marks = [new THREE.Vector3(ox, y - t, 0)];
    if (!single(info.recipe.shape)) { bar(x, oy, k, h); bar(x, oy - h / 2, t * 2, k); bar(x, oy + h / 2, t * 2, k); marks.push(new THREE.Vector3(x + t, oy, 0)); }
    dims.userData.low = -y;
  };
  // One detail's sizes, drawn over the picture: a line for each, with ticks and a thin lead.
  const sheet = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sheet.setAttribute('aria-hidden', 'true'); const tags = document.createElement('div'); sheet.id = 'rule'; tags.id = 'tags'; tags.setAttribute('aria-hidden', 'true'); around.append(sheet, tags);
  const V = (a: P3) => new THREE.Vector3(...a);
  /** The ends of each line in the scene: [from, to, lead from, lead to]. */
  const ends = (): Ends[] => {
    if (!item) return [];
    if (item.view !== 'print') return item.lines.map(({ a, b, off }) => { const s = (q: P3) => V([-q[0], q[1], -q[2]]); const o = V([-off[0], off[1], -off[2]]); return [s(a).add(o), s(b).add(o), s(a), s(b)]; });
    beds.updateMatrixWorld(true); const o = beds.getObjectByProperty('name', item.part) as Body | undefined; if (!o) return [];
    o.geometry.computeBoundingBox(); const { min, max } = o.geometry.boundingBox!; const g = Math.max(max.x - min.x, max.y - min.y) * 0.06; const at = (...q: P3) => o.localToWorld(V(q));
    return [[at(min.x, min.y - g, 0), at(max.x, min.y - g, 0), at(min.x, min.y, 0), at(max.x, min.y, 0)], [at(max.x + g, min.y, 0), at(max.x + g, max.y, 0), at(max.x, min.y, 0), at(max.x, max.y, 0)], [at(min.x - g, min.y, 0), at(min.x - g, min.y, max.z), at(min.x, min.y, 0), at(min.x, min.y, max.z)]];
  };
  const callouts = () => {
    if (!item || !model) return; const { clientWidth: W, clientHeight: H } = canvas; const px = (v: THREE.Vector3): P2 => { const q = v.clone().project(cam); return [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H]; };
    const mid = item.view === 'print' ? [W / 2, H / 2] : px(new THREE.Vector3()); let d = ''; let thin = '';
    ends().forEach((l, i) => {
      const [a, b, c, e] = l.map(px); const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let [ux, uy] = [(b[1] - a[1]) / n, -(b[0] - a[0]) / n]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const lead = Math.hypot(a[0] - c[0], a[1] - c[1]) > 2 ? [a[0] - c[0], a[1] - c[1]] : [m[0] - mid[0], m[1] - mid[1]];
      if (ux * lead[0] + uy * lead[1] < 0) { ux = -ux; uy = -uy; }
      d += `M${a}L${b}`; for (const q of [a, b]) d += `M${[q[0] - ux * 5, q[1] - uy * 5]}L${[q[0] + ux * 5, q[1] + uy * 5]}`;
      for (const [q, w] of [[c, a], [e, b]]) if (Math.hypot(q[0] - w[0], q[1] - w[1]) > 3) thin += `M${q}L${w}`;
      const t = tags.children[i] as HTMLElement; if (!t) return; const [bw, bh] = [t.offsetWidth, t.offsetHeight]; const far = 9 + (Math.abs(ux) * bw + Math.abs(uy) * bh) / 2;
      t.style.transform = `translate(${Math.min(W - bw - 4, Math.max(4, m[0] + ux * far - bw / 2)).toFixed(1)}px,${Math.min(H - bh - 2, Math.max(2, m[1] + uy * far - bh / 2)).toFixed(1)}px)`;
    });
    sheet.innerHTML = `<path class="lead" d="${thin}"/><path class="halo" d="${d}"/><path d="${d}"/>`;
  };
  /** Show one detail's sizes (texts, one for each line), or none. */
  const point = (next: Measure | null, texts: string[] = []) => { item = next; tags.replaceChildren(...texts.map((t) => Object.assign(document.createElement('span'), { textContent: t }))); if (!item) sheet.innerHTML = ''; if (model) look(!item ? side : item.view === 'side' ? 'front' : item.view); };
  const label = () => {
    callouts(); const on = dims.visible && model; labels.style.visibility = on ? '' : 'hidden'; if (!on) return; const { clientWidth: W, clientHeight: H } = canvas;
    marks.forEach((m, i) => { const b = labels.children[i] as HTMLElement; if (!b) return; const q = m.clone().project(cam); const [x, y] = [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H]; const [bw, bh] = [b.offsetWidth, b.offsetHeight]; const left = i ? x + 1 : x - bw / 2; const top = i ? y - bh / 2 : y; b.style.transform = `translate(${Math.min(W - bw - 2, Math.max(2, left)).toFixed(1)}px,${Math.min(H - bh, top).toFixed(1)}px)`; });
  };
  /** A little embroidery on linen, to show what goes in a cloth frame. */
  const stitched = (x: CanvasRenderingContext2D, W: number, H: number, u: number) => {
    x.fillStyle = '#efe5d0'; x.fillRect(0, 0, W, H); x.lineWidth = 1; for (const [c, a] of [['#d9caa9', 0.55], ['#fffaf0', 0.6]] as const) { x.strokeStyle = c; x.globalAlpha = a; const o = a > 0.55 ? 2 : 0; x.beginPath(); for (let i = o; i < W; i += 4) { x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, H); } for (let i = o; i < H; i += 4) { x.moveTo(0, i + 0.5); x.lineTo(W, i + 0.5); } x.stroke(); } x.globalAlpha = 1; x.lineCap = 'round';
    const thread = (c: string, list: Seam[], w = u * 0.011) => { for (const [dy, col] of [[w * 0.45, '#00000038'], [0, c]] as const) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (const [a, b, p, q] of list) { x.moveTo(a, b + dy); x.lineTo(p, q + dy); } x.stroke(); } };
    const [cx, cy] = [W / 2, H / 2]; const R = u * 0.31; const ring: Seam[] = []; const n = 64; for (let i = 0; i < n; i++) { const [a, b] = [(i / n) * 6.283, ((i + 0.72) / n) * 6.283]; ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a), cx + R * Math.cos(b), cy + R * Math.sin(b)]); } thread('#5d7f5b', ring);
    const leaf = (px: number, py: number, t: number, s: number, c: string) => { const l: Seam[] = []; for (let i = 0; i <= 9; i++) { const k = i / 9; const o = Math.sin(k * 3.1416) * s * 0.36; const [ax, ay] = [px + Math.cos(t) * s * k, py + Math.sin(t) * s * k]; l.push([ax, ay, ax - Math.sin(t) * o + Math.cos(t) * o * 0.6, ay + Math.cos(t) * o + Math.sin(t) * o * 0.6], [ax, ay, ax + Math.sin(t) * o + Math.cos(t) * o * 0.6, ay - Math.cos(t) * o + Math.sin(t) * o * 0.6]); } thread(c, l, u * 0.009); };
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283 + 0.12; leaf(cx + R * Math.cos(a), cy + R * Math.sin(a), a + (i % 2 ? 0.9 : 2.5), u * 0.085, i % 3 ? '#6f9a6a' : '#8fb27a'); }
    const bloom = (px: number, py: number, s: number, c: string, k = 8) => { const l: Seam[] = []; for (let i = 0; i < k; i++) for (const o of [-0.2, -0.1, 0, 0.1, 0.2]) { const a = (i / k) * 6.283; const e = s * (1 - Math.abs(o) * 1.6); l.push([px + Math.cos(a + o) * s * 0.26, py + Math.sin(a + o) * s * 0.26, px + Math.cos(a + o) * e, py + Math.sin(a + o) * e]); } thread(c, l, u * 0.01); const d: Seam[] = []; for (let i = 0; i < 7; i++) { const a = i * 0.9; d.push([px + Math.cos(a) * s * 0.12, py + Math.sin(a) * s * 0.12, px + Math.cos(a) * s * 0.13, py + Math.sin(a) * s * 0.13]); } thread('#e8b33c', d, u * 0.02); };
    ([[2.2, 0.13, '#d9566b'], [2.95, 0.085, '#f0a694'], [1.5, 0.09, '#4f7fb5'], [5.4, 0.12, '#4f7fb5'], [6.1, 0.08, '#d9566b'], [4.7, 0.08, '#f0a694']] as const).forEach(([a, s, c]) => bloom(cx + R * Math.cos(a), cy + R * Math.sin(a), u * s, c));
    const s = u * 0.013; const heart: Seam[] = []; for (let i = 0; i < 26; i++) { const k = -1 + (2 * (i + 0.5)) / 26; const f = Math.abs(k); const top = -Math.sqrt(Math.max(0, 0.25 - (f - 0.5) ** 2)) - 0.12; const low = 0.95 * (1 - f) ** 0.85 - 0.02; heart.push([cx + k * s * 8, cy + top * s * 9, cx + k * s * 8, cy + low * s * 9]); } thread('#c83f55', heart, u * 0.0085);
  };
  const HILLS = [['#fdf1cf', '#fdb93c', '#f8a595', '#3f7db0', '#38507f', '#2a3150'], ['#d8ecec', '#fff7df', '#9cc7b4', '#5d9a86', '#38705f', '#234a41'], ['#f9d9c8', '#e8604c', '#e59a86', '#a65f78', '#6b4468', '#3b2c4d'], ['#dfe6f5', '#f7c873', '#a9b9dd', '#7088bd', '#465a92', '#2a3561'], ['#f6ecd9', '#d9774a', '#dcb98a', '#a98a58', '#6f6a42', '#40452f'], ['#1f2a4a', '#f3e7c2', '#3d4f7d', '#2f3e68', '#243054', '#182140']];
  const artwork = (w: number, h: number, kind: Holds, i = 0) => { const screen = kind === 'screen';
    const [air, ball, ...land] = HILLS[i % 6]; const c = document.createElement('canvas'); const s = 640 / Math.max(w, h); c.width = Math.max(2, Math.round(w * s)); c.height = Math.max(2, Math.round(h * s)); const x = c.getContext('2d')!; const W = c.width; const H = c.height; const u = Math.min(W, H);
    if (kind === 'cloth') stitched(x, W, H, u); else if (screen) {
      x.fillStyle = '#e9e8e1'; x.fillRect(0, 0, W, H); x.fillStyle = '#23231f'; x.font = `600 ${u * 0.3}px system-ui, sans-serif`; x.textAlign = 'center'; x.fillText('10:24', W / 2, H * 0.52); x.font = `${u * 0.085}px system-ui, sans-serif`; x.fillText('Partly sunny, 18°', W / 2, H * 0.68);
    } else {
      x.fillStyle = air; x.fillRect(0, 0, W, H); x.fillStyle = ball; x.beginPath(); x.arc(W * [0.62, 0.3, 0.5, 0.72, 0.36, 0.6][i % 6], H * [0.33, 0.26, 0.42, 0.28, 0.36, 0.24][i % 6], u * 0.15, 0, 7); x.fill();
      [[0.58, 0.07, 0.4], [0.69, 0.05, 2.6], [0.8, 0.045, 4.4], [0.91, 0.035, 1.2]].forEach(([y, a, q0], j) => { const q = q0 + i * 1.7; const f = land[j]; x.fillStyle = f; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 60; i++) x.lineTo((W * i) / 60, H * (y - a * Math.sin(q + (i / 60) * 6.5) - a * 0.35 * Math.sin(q * 2 + (i / 60) * 11))); x.lineTo(W, H); x.fill(); });
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };

  /** Something to look at in a shadow box, at a size that fits: medals on pegs, blocks on a shelf, or a shell. */
  const things = (info: Info) => {
    const { w, h, z } = info.picture; const rim = outlineOf(info.recipe.shape, w, h); const back = z + info.deep; const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, depth: number, turn?: (o: THREE.Object3D) => void) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55 })); if (turn) turn(o); o.castShadow = o.receiveShadow = true; o.userData = { kind: 'art', c: new THREE.Vector3(), z: depth, x, y }; built.add(o); };
    const block = (x: number, y: number, s: number, color: string, a: number) => add(new THREE.BoxGeometry(s, s, s), color, x, y + s / 2, back - s * 0.62, (o) => { o.rotation.y = a; });
    if (info.recipe.inside === 'pegs') info.pegs!.forEach(([x, y, top], i) => { const r = Math.min(13, h * 0.12); const drop = Math.min(h * 0.42, 46); add(new THREE.BoxGeometry(r * 1.25, drop, 1), ['#b8323f', '#2f5f9e', '#3e7d5a', '#7a4b94'][i % 4], x, y + 3 - drop / 2, top + 4.6); add(new THREE.CylinderGeometry(r, r, 2.6, 48).rotateX(Math.PI / 2), '#d8ab3f', x, y + 3 - drop - r * 0.8, top + 4.4); add(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 3.4, 48).rotateX(Math.PI / 2), '#c5952c', x, y + 3 - drop - r * 0.8, top + 4.4); });
    else if (info.recipe.inside === 'shelf') { const s = Math.min(info.deep * 0.62, w * 0.16, h * 0.2); const floor = -h / 2; (info.recipe.shape === 'heart' ? [] : [[-0.24, '#d9566b', 0.2], [0.02, '#4f7fb5', -0.25], [0.27, '#e0a63a', 0.1]] as const).forEach(([f, c, a]) => block(f * w, rim ? rim.bot(Math.abs(f * w) + s * 0.7) : floor, s, c, a)); ([[0.14, '#5f9a78', 0.2], [-0.16, '#d9566b', -0.2]] as const).forEach(([f, c, a]) => block(f * w, info.shelf! + 1.2, s, c, a)); }
    else { // a scallop shell: ribs in a fan
      const s = Math.min(w, h) * 0.62; const thick = Math.min(info.deep * 0.4, s * 0.16); const n = 9; const y0 = -s * 0.52;
      for (let i = 0; i < n; i++) { const a = ((i - (n - 1) / 2) / n) * 2.3; const len = s * (0.9 - 0.13 * a * a); const r = len * 0.135; const rib = new THREE.LatheGeometry([[0, 0], [r * 0.12, 0], [r, len], ...[1, 2, 3, 4, 5].map((k) => [r * Math.cos((k * Math.PI) / 10), len + r * Math.sin((k * Math.PI) / 10)])].map(([x, y]) => new THREE.Vector2(x, y)), 24).scale(1, 1, thick / r); add(rib, i % 2 ? '#f0b49a' : '#f8dccb', 0, y0, back - thick * 0.75, (o) => { o.rotation.z = -a; }); }
      add(new THREE.CylinderGeometry(s * 0.1, s * 0.2, s * 0.13, 4, 1).rotateY(Math.PI / 4).scale(1, 1, thick / (s * 0.2)), '#eca98d', 0, y0 + s * 0.03, back - thick * 0.7);
    }
  };

  function show(m: Result) {
    const first = !model; const was = model && [model.info.outer, model.info.recipe.bed].join(); model = m; wipe(built); wipe(beds);
    const { info } = m; const color = info.recipe.frameColor;
    for (const p of m.parts) {
      const o = solid(p.mesh, p.kind, p.kind === 'mat' || p.kind === 'tray' ? info.recipe.matColor : p.kind === 'ghost' ? '#c9c7c0' : color);
      o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox!.getCenter(new THREE.Vector3()); o.userData = { kind: p.kind, c }; built.add(o);
    }
    const { w, h, at } = info.picture; const z = info.picture.z + (info.recipe.mat ? 0.12 : 0); const thick = info.recipe.holds === 'stand' ? 1 : Math.max(0.3, info.recipe.thick - 0.1); const rim = outlineOf(info.recipe.shape, w, h);
    if (info.recipe.holds === 'object') things(info); else at.forEach(([x, y], i) => {
    const cut = rim && new THREE.Shape(rim.poly(0, 160).map(([a, b]) => new THREE.Vector2(a, b))); const flat = cut ? new THREE.ShapeGeometry(cut) : new THREE.PlaneGeometry(w, h); if (cut) { const { position: q, uv } = flat.attributes; for (let k = 0; k < q.count; k++) uv.setXY(k, q.getX(k) / w + 0.5, q.getY(k) / h + 0.5); } const art = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ map: artwork(w, h, info.recipe.holds, i), roughness: 0.8 }));
    art.rotation.y = Math.PI; art.position.z = z; art.userData = { kind: 'art', c: new THREE.Vector3(), z, x: -x, y }; art.receiveShadow = true; built.add(art);
    const block = cut ? new THREE.ExtrudeGeometry(cut, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2) : new THREE.BoxGeometry(w, h, thick);
    const slab = new THREE.Mesh(block, paint(info.recipe.holds === 'screen' ? '#2b2d2c' : '#efeae0')); slab.userData = { kind: 'art', c: new THREE.Vector3(), z: z + 0.25 + thick / 2, x: -x, y }; built.add(slab); });
    built.rotation.y = Math.PI; // the front faces us
    const bed = info.recipe.bed; const cols = Math.max(1, Math.round(Math.sqrt(m.beds.length * Math.min(2, Math.max(0.6, room))))); const rows = Math.ceil(m.beds.length / cols); const pitch = bed + 26;
    m.beds.forEach((b, i) => {
      const g = new THREE.Group(); const plate = new THREE.Mesh(new THREE.BoxGeometry(bed, bed, 3), new THREE.MeshStandardMaterial({ color: token('bed'), roughness: 0.9 })); plate.position.set(bed / 2, bed / 2, -1.6); plate.receiveShadow = true; g.add(plate);
      const grid = new THREE.GridHelper(bed, Math.round(bed / 20), token('bed-line'), token('bed-line')); grid.rotation.x = Math.PI / 2; grid.position.set(bed / 2, bed / 2, 0.02); g.add(grid);
      for (const it of b) { const o = solid(it.mesh, it.kind, it.kind === 'mat' || it.kind === 'tray' ? info.recipe.matColor : color); o.position.set(it.x, it.y, 0.05); o.name = it.name; g.add(o); }
      g.position.set((i % cols) * pitch - (cols * pitch - 26) / 2, 0, 0); g.position.y = (rows - 1 - Math.floor(i / cols)) * pitch - (rows * pitch - 26) / 2; beds.add(g);
    });
    outline(info); measure(info); beds.rotation.x = -Math.PI / 2; beds.userData = { size: Math.max(cols, rows) * pitch, w: cols * pitch, h: rows * pitch };
    look(side, first || !moved || was !== [info.outer, bed].join());
  }

  const pose = () => {
    const { info } = model!; const far = Math.max(info.outer[0], info.outer[1]); const a = now.apart; const D = info.depth;
    for (const o of built.children) {
      const { kind, c, z: base = 0, x: x0 = 0, y: y0 = 0 } = o.userData;
      let x = x0; let y = y0; let z = 0;
      if (kind === 'frame' && info.split) { x = Math.sign(Math.round(c.x / 5)) * a * far * 0.05; y = Math.sign(Math.round(c.y / 5)) * a * far * 0.05; }
      if (kind === 'mat') z = a * far * 0.14; if (kind === 'art') z = a * far * (info.recipe.mat ? 0.24 : info.recipe.holds === 'object' ? 0.3 : info.recipe.holds === 'cloth' ? 0.13 : 0.2); if (kind === 'tray') z = a * far * 0.3; if (kind === 'board') z = a * far * (info.recipe.mat ? 0.34 : 0.26); if (kind === 'clamp') z = a * far * (info.recipe.mat ? 0.44 : 0.38); if (kind === 'spacer') z = a * (far * 0.38); if (kind === 'back') { // tips out around its top edge
        const q = now.open * 0.62; o.rotation.x = -q; z = a * (far * 0.56 + D) + info.zc - (info.zc * Math.cos(q) - info.pivot * Math.sin(q)); y = info.pivot - (info.pivot * Math.cos(q) + info.zc * Math.sin(q)); }
      if (kind === 'bar') z = a * (far * 0.74 + D);
      if (kind === 'foot' || kind === 'base') { y = -a * far * 0.14; o.visible = side !== 'back' || a > 0.01; }
      o.position.set(x, y, base + z);
    }
  };

  function look(mode: View, jump = true) {
    side = mode; if (!model) return; const { info } = model; const [w, h] = info.outer; const print = mode === 'print';
    built.visible = !print; beds.visible = print; for (const o of built.children) if (['back', 'board', 'clamp', 'spacer'].includes(o.userData.kind)) o.castShadow = mode !== 'front'; // seams behind the picture must not show on it
    dims.visible = mode === 'front' && !item; want.apart = mode === 'apart' ? 1 : 0; if (mode !== 'back') want.open = 0;
    const fit = (a: number, b: number) => Math.max(b, a / room) / (2 * Math.tan(Math.PI / 12));
    const dir = ({ front: [-0.1, 0.06, 1], back: [0.42, 0.2, -1], apart: [0.95, 0.42, -0.85], print: [0, 1.5, 0.8] } satisfies Record<View, P3> as Record<View, P3>)[mode];
    const dist = print ? fit(beds.userData.w * 1.16, beds.userData.h * 1.12) : mode === 'front' ? fit(w * 1.12 + Math.max(w, h) * 0.44, h * 1.3 + (dims.userData.low - h / 2) * 1.1) : fit(w * (mode === 'apart' ? 1.8 : 1.4), h * (mode === 'apart' ? 1.7 : 1.42));
    const goal = new THREE.Vector3(mode === 'front' ? Math.max(w, h) * 0.07 : 0, print ? 0 : mode === 'front' ? -(dims.userData.low - h / 2) * 0.55 : -h * 0.05, mode === 'apart' ? -Math.max(w, h) * 0.24 : 0); let target = goal; let away = dist; let from = dir;
    const pts = ends().flat(); // close in on the detail being measured
    if (pts.length) { const b = new THREE.Box3().setFromPoints(pts); const q = b.getSize(new THREE.Vector3()); const m = print ? 60 : Math.max(w, h) * (item!.view === 'side' ? 0.26 : 0.42); target = b.getCenter(new THREE.Vector3()); from = item!.view === 'side' ? [1, 0.12, 0.3] : mode === 'back' ? [0.12, 0.08, -1] : dir; away = fit(Math.max(m, (item!.view === 'side' ? q.z : q.x) * 1.5), Math.max(m, (print ? q.z * 1.1 + q.y : q.y) * 1.4)); }
    const to = new THREE.Vector3(...from).normalize().multiplyScalar(away).add(target);
    const s = print ? beds.userData.size * 0.75 : Math.max(w, h); sun.position.set(-s * 0.7, s * 1.1, s * (mode === 'front' || print ? 1.5 : -1.2)); rim.position.set(s, s * 0.3, mode === 'front' ? -s : s);
    if (mode === 'front') sun.position.set(s * light.side * 0.66, s * (0.28 + 0.62 * light.high), s * 0.9); // side to side and up and down with the hour
    const S = Math.max(w, h); veil.visible = mode === 'front' && item?.view !== 'side'; veil.position.set(-light.side * S * 0.1, -S * (0.025 + 0.075 * light.high), -info.depth - S * 0.1); base = dist;
    const sc = sun.shadow.camera; sc.left = sc.bottom = -s * 1.1; sc.right = sc.top = s * 1.1; sc.near = 1; sc.far = s * 6; sc.updateProjectionMatrix();
    orbit.minDistance = Math.min(dist * 0.25, away * 0.5); orbit.maxDistance = dist * 2.5;
    if (!jump) return; moved = false;
    if (still.matches || !fly && cam.position.lengthSq() === 0) { cam.position.copy(to); orbit.target.copy(target); fly = null; } else fly = { from: cam.position.clone(), to, t0: performance.now(), a: orbit.target.clone(), b: target };
  }
  // Turn and zoom from the keyboard too.
  canvas.addEventListener('keydown', (e) => {
    const turn = ({ ArrowLeft: [-0.18, 0], ArrowRight: [0.18, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14] } as Record<string, P2>)[e.key]; const zoom = ({ '+': 0.88, '=': 0.88, '-': 1.14 } as Record<string, number>)[e.key]; if (!turn && !zoom || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); moved = true; fly = null; const s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target)); if (turn) { s.theta += turn[0]; s.phi = Math.min(Math.PI - 0.1, Math.max(0.1, s.phi + turn[1])); } else s.radius = Math.min(orbit.maxDistance, Math.max(orbit.minDistance, s.radius * zoom)); cam.position.setFromSpherical(s).add(orbit.target);
  });
  orbit.addEventListener('start', () => { moved = true; fly = null; });
  const size = () => { const b = around.getBoundingClientRect(); if (!b.width || !b.height) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(b.width, b.height, false);
    // The canvas fills the backdrop. The frame keeps to the part clear of the buttons above and below it.
    const css = getComputedStyle(around); const [top, low] = [parseFloat(css.getPropertyValue('--top')) || 0, parseFloat(css.getPropertyValue('--low')) || 0]; const clear = Math.max(80, b.height - top - low); room = b.width / clear;
    cam.fov = (Math.atan((Math.tan(Math.PI / 12) * b.height) / clear) * 360) / Math.PI; cam.aspect = b.width / b.height; cam.setViewOffset(b.width, b.height, 0, (low - top) / 2, b.width, b.height); cam.updateProjectionMatrix(); if (!moved) look(side); };
  const watcher = new ResizeObserver(size); watcher.observe(around); size();
  (function frame() {
    if (!alive) return; requestAnimationFrame(frame);
    if (fly) { const t = Math.min(1, (performance.now() - fly.t0) / 650); const e = 1 - (1 - t) ** 3; const r0 = fly.from.clone().sub(fly.a); const r1 = fly.to.clone().sub(fly.b); const len = r0.length() * (1 - e) + r1.length() * e; const s0 = new THREE.Spherical().setFromVector3(r0); const s1 = new THREE.Spherical().setFromVector3(r1); let dt = s1.theta - s0.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); orbit.target.lerpVectors(fly.a, fly.b, e); cam.position.setFromSpherical(new THREE.Spherical(len, s0.phi + (s1.phi - s0.phi) * e, s0.theta + dt * e)).add(orbit.target); if (t === 1) fly = null; }
    if (model) { for (const k of ['open', 'apart'] as const) now[k] = still.matches || Math.abs(want[k] - now[k]) < 0.002 ? want[k] : now[k] + (want[k] - now[k]) * 0.12; pose(); }
    orbit.update();
    const from = cam.position.clone().sub(orbit.target); const near = from.length() < base * 0.93; if (near !== close) { close = near; canvas.closest('main')?.toggleAttribute('data-close', near); }
    veil.material.opacity = (light.soft) * Math.min(1, Math.max(0, (from.z / (from.length() || 1) - 0.35) * 2.2)); // fades as you turn the frame away
    gl.render(scene, cam); label();
  })();
  const again = () => { if (model) show(model); }; const night = matchMedia('(prefers-color-scheme: dark)'); night.addEventListener('change', again); const themes = new MutationObserver(again); themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  /** Follow the backdrop: the sun's colour, strength and side, and ink that reads on it. */
  const day = (d: Day) => {
    light = d; sun.color.set(d.sun); sun.intensity = d.power; sky.intensity = d.fill; rim.intensity = d.rim ? 3.2 : 0.7; sky.color.set('#ffffff').lerp(new THREE.Color(d.wall), 0.25); veil.material.color.set(d.cast);
    for (const o of dims.children as Body[]) o.material.color.set(d.ink); if (model) look(side, false);
  };
  return { show, look, day, point, open: (v: boolean) => { want.open = v ? 1 : 0; }, stop: () => { alive = false; watcher.disconnect(); themes.disconnect(); night.removeEventListener('change', again); for (const f of film) f.dispose(); gl.dispose(); } };
}
