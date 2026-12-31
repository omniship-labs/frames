// The 3D stage. It only draws; what to draw comes from the engine.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';

const TONES = { back: 0.86, spacer: 0.7, foot: 0.92 };

export function createStage(canvas, labels) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(30, 1, 1, 8000);
  const orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.enablePan = false;
  const sky = new THREE.HemisphereLight(0xffffff, 0x8f847b, 1.15); scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7); scene.add(rim);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.16 })); wall.receiveShadow = true; scene.add(wall);
  const built = new THREE.Group(); const beds = new THREE.Group(); scene.add(built, beds);
  let state = { mode: 'front', open: 0 }; let want = { open: 0, apart: 0 }; let now = { open: 0, apart: 0 }; let model = null; let moved = false; let fly = null; let alive = true;
  let tone = 'drawing';
  // The page's own colours, whichever theme it is in.
  const probe = document.createElement('i'); probe.hidden = true; canvas.parentElement.append(probe);
  const ink = (name) => { probe.style.color = `var(--${name})`; return new THREE.Color(getComputedStyle(probe).color); };
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // Smooth over gentle bends, so carving looks carved, and keep real edges crisp.
  const geo = ({ pos, idx }) => {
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
  const wipe = (g) => { for (const c of [...g.children]) { g.remove(c); c.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); } };
  const paint = (hex, k = 1) => new THREE.MeshStandardMaterial({ color: (hex.isColor ? hex.clone() : new THREE.Color(hex)).multiplyScalar(k), roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  // Ink lines wherever two faces meet at a clear angle.
  const creases = new WeakMap();
  const lines = (mesh) => {
    if (!creases.has(mesh)) {
      const { pos, idx } = mesh; const nv = pos.length / 3; const seen = new Map(); const nor = new Float32Array(idx.length); const out = [];
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; const u = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]]; const v = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); for (let k = 0; k < 3; k++) nor[i + k] = l > 1e-4 ? n[k] / l : 0;
        for (let k = 0; k < 3; k++) {
          const p = idx[i + k]; const q = idx[i + ((k + 1) % 3)]; const key = p < q ? p * nv + q : q * nv + p; const j = seen.get(key); if (j === undefined) { seen.set(key, i); continue; }
          seen.delete(key); const dot = nor[i] * nor[j] + nor[i + 1] * nor[j + 1] + nor[i + 2] * nor[j + 2]; const flat = !(nor[i] || nor[i + 1] || nor[i + 2]) || !(nor[j] || nor[j + 1] || nor[j + 2]);
          if (dot < 0.8 && !flat && Math.hypot(pos[p * 3] - pos[q * 3], pos[p * 3 + 1] - pos[q * 3 + 1], pos[p * 3 + 2] - pos[q * 3 + 2]) > 0.12) out.push(...pos.subarray(p * 3, p * 3 + 3), ...pos.subarray(q * 3, q * 3 + 3));
        }
      }
      creases.set(mesh, new Float32Array(out));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(creases.get(mesh), 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: ink('edge'), transparent: true, opacity: 0.62 }));
  };
  const drawn = () => tone === 'drawing';
  /** One part: shaded paper with ink lines, or the chosen colour. */
  const solid = (mesh, kind, color) => { const o = new THREE.Mesh(geo(mesh), paint(drawn() ? ink('paper') : color, drawn() ? 1 : TONES[kind] || 1)); o.castShadow = o.receiveShadow = true; if (drawn()) o.add(lines(mesh)); return o; };
  /** The two sizes, drawn beside the picture, with room for their labels. */
  const dims = new THREE.Group(); scene.add(dims); let marks = [];
  const measure = (info) => {
    wipe(dims); const { w, h } = info.picture; const far = Math.max(info.outer[0], info.outer[1]); const [X, Y] = [info.outer[0] / 2, info.outer[1] / 2]; const gap = far * 0.07; const t = far * 0.018; const p = [];
    const y = -Y - gap - (info.recipe.stand === 'hang' ? 0 : info.round ? 30 : 18); const x = X + gap; const seg = (...q) => p.push(q[0], q[1], 0, q[2], q[3], 0); const tip = (a, b, dx, dy) => { seg(a, b, a + dx * t * 1.6 + dy * t * 0.6, b + dy * t * 1.6 + dx * t * 0.6); seg(a, b, a + dx * t * 1.6 - dy * t * 0.6, b + dy * t * 1.6 - dx * t * 0.6); };
    seg(-w / 2, y, w / 2, y); seg(-w / 2, y - t, -w / 2, y + t); seg(w / 2, y - t, w / 2, y + t); tip(-w / 2, y, 1, 0); tip(w / 2, y, -1, 0); marks = [new THREE.Vector3(0, y, 0)];
    if (info.recipe.shape !== 'circle') { seg(x, -h / 2, x, h / 2); seg(x - t, -h / 2, x + t, -h / 2); seg(x - t, h / 2, x + t, h / 2); tip(x, -h / 2, 0, 1); tip(x, h / 2, 0, -1); marks.push(new THREE.Vector3(x, 0, 0)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); dims.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: ink('edge') })));
    dims.userData.low = -y;
  };
  const label = () => {
    const on = dims.visible && model; labels.style.visibility = on ? '' : 'hidden'; if (!on) return; const { clientWidth: W, clientHeight: H } = canvas;
    marks.forEach((m, i) => { const b = labels.children[i]; if (!b) return; const q = m.clone().project(cam); const x = Math.min(W - b.offsetWidth - 4, Math.max(4, ((q.x + 1) / 2) * W - b.offsetWidth / 2)); b.style.transform = `translate(${x.toFixed(1)}px,${(((1 - q.y) / 2) * H - b.offsetHeight / 2).toFixed(1)}px)`; });
  };
  const artwork = (w, h, screen) => {
    const c = document.createElement('canvas'); const s = 640 / Math.max(w, h); c.width = Math.max(2, Math.round(w * s)); c.height = Math.max(2, Math.round(h * s)); const x = c.getContext('2d'); const W = c.width; const H = c.height; const u = Math.min(W, H);
    if (drawn()) { // the same scene in ink
      const css = (n) => ink(n).getStyle(); x.fillStyle = css('paper'); x.fillRect(0, 0, W, H); x.strokeStyle = css('edge'); x.fillStyle = css('edge'); x.lineWidth = u * 0.006;
      if (screen) { x.font = `600 ${u * 0.3}px "IBM Plex Mono", monospace`; x.textAlign = 'center'; x.fillText('10:24', W / 2, H * 0.54); x.font = `${u * 0.075}px "IBM Plex Mono", monospace`; x.fillText('Partly sunny', W / 2, H * 0.7); } else {
        x.beginPath(); x.arc(W * 0.66, H * 0.36, u * 0.12, 0, 7); x.stroke(); [[0.56, 0.1, 1.3, 0.05], [0.68, 0.08, 4, 0.1], [0.82, 0.06, 2.4, 0.18]].forEach(([y, a, q, f]) => { x.beginPath(); x.moveTo(-9, H + 9); for (let i = 0; i <= 60; i++) x.lineTo((W * i) / 60, H * (y - a * Math.sin(q + (i / 60) * 5) - a * 0.4 * Math.sin(q * 3 + (i / 60) * 11))); x.lineTo(W + 9, H + 9); x.closePath(); x.fillStyle = css('paper'); x.fill(); x.globalAlpha = f; x.fillStyle = css('edge'); x.fill(); x.globalAlpha = 1; x.stroke(); });
      }
    } else if (screen) {
      x.fillStyle = '#e9e8e1'; x.fillRect(0, 0, W, H); x.fillStyle = '#23231f'; x.font = `600 ${u * 0.3}px system-ui, sans-serif`; x.textAlign = 'center'; x.fillText('10:24', W / 2, H * 0.52); x.font = `${u * 0.085}px system-ui, sans-serif`; x.fillText('Partly sunny, 18°', W / 2, H * 0.68);
    } else {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7fb4c9'); g.addColorStop(0.6, '#f3d9b0'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#f7f0dc'; x.beginPath(); x.arc(W * 0.66, H * 0.38, u * 0.12, 0, 7); x.fill();
      [['#8ea6a0', 0.56, 0.1, 1.3], ['#54807a', 0.68, 0.08, 4], ['#2c5552', 0.82, 0.06, 2.4]].forEach(([f, y, a, q]) => { x.fillStyle = f; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 60; i++) x.lineTo((W * i) / 60, H * (y - a * Math.sin(q + (i / 60) * 5) - a * 0.4 * Math.sin(q * 3 + (i / 60) * 11))); x.lineTo(W, H); x.fill(); });
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };

  function show(m) {
    const first = !model; const was = model && [model.info.outer, model.info.recipe.bed].join(); model = m; wipe(built); wipe(beds);
    const { info } = m; const color = info.recipe.frameColor; sky.groundColor.copy(drawn() ? ink('shade') : new THREE.Color(0x8f847b)); wall.material.color.copy(ink('shade')).multiplyScalar(0.45);
    for (const p of m.parts) {
      const o = solid(p.mesh, p.kind, color);
      o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(new THREE.Vector3()); o.userData = { kind: p.kind, c }; built.add(o);
    }
    const { w, h, z } = info.picture; const thick = Math.max(0.3, info.recipe.thick - 0.1); const disc = info.round;
    const flat = disc ? new THREE.CircleGeometry(0.5, 96).scale(w, h, 1) : new THREE.PlaneGeometry(w, h); const art = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ map: artwork(w, h, info.recipe.holds === 'screen'), roughness: 0.8 }));
    art.rotation.y = Math.PI; art.position.z = z; art.userData = { kind: 'art', c: new THREE.Vector3(), z }; art.receiveShadow = true; built.add(art);
    const block = disc ? new THREE.CylinderGeometry(0.5, 0.5, thick, 96).rotateX(Math.PI / 2).scale(w, h, 1) : new THREE.BoxGeometry(w, h, thick);
    const slab = new THREE.Mesh(block, paint(drawn() ? ink('paper') : info.recipe.holds === 'screen' ? '#2b2d2c' : '#efeae0')); slab.userData = { kind: 'art', c: new THREE.Vector3(), z: z + 0.25 + thick / 2 }; built.add(slab);
    built.rotation.y = Math.PI; // the front faces us
    const bed = info.recipe.bed; const cols = Math.max(1, Math.round(Math.sqrt(m.beds.length * Math.min(2, Math.max(0.6, cam.aspect))))); const rows = Math.ceil(m.beds.length / cols); const pitch = bed + 26;
    m.beds.forEach((b, i) => {
      const g = new THREE.Group(); const plate = new THREE.Mesh(new THREE.BoxGeometry(bed, bed, 3), new THREE.MeshStandardMaterial({ color: ink('bed'), roughness: 0.9 })); plate.position.set(bed / 2, bed / 2, -1.6); plate.receiveShadow = true; g.add(plate);
      const grid = new THREE.GridHelper(bed, Math.round(bed / 20), ink('edge'), ink('shade')); grid.rotation.x = Math.PI / 2; grid.position.set(bed / 2, bed / 2, 0.02); g.add(grid);
      for (const it of b) { const o = solid(it.mesh, it.kind, color); o.position.set(it.x, it.y, 0.05); g.add(o); }
      g.position.set((i % cols) * pitch - (cols * pitch - 26) / 2, 0, 0); g.position.y = (rows - 1 - Math.floor(i / cols)) * pitch - (rows * pitch - 26) / 2; beds.add(g);
    });
    measure(info); beds.rotation.x = -Math.PI / 2; beds.userData = { size: Math.max(cols, rows) * pitch, w: cols * pitch, h: rows * pitch };
    look(state.mode, first || !moved || was !== [info.outer, bed].join());
  }

  const pose = () => {
    const { info } = model; const far = Math.max(info.outer[0], info.outer[1]); const a = now.apart; const D = info.depth;
    for (const o of built.children) {
      const { kind, c, z: base = 0 } = o.userData;
      let x = 0; let y = 0; let z = 0;
      if (kind === 'frame' && info.split) { x = Math.sign(Math.round(c.x / 5)) * a * far * 0.05; y = Math.sign(Math.round(c.y / 5)) * a * far * 0.05; }
      if (kind === 'art') z = a * far * 0.2; if (kind === 'spacer') z = a * (far * 0.38); if (kind === 'back') { // tips out around its top edge
        const q = now.open * 0.62; o.rotation.x = -q; z = a * (far * 0.56 + D) + info.zc - (info.zc * Math.cos(q) - info.pivot * Math.sin(q)); y = info.pivot - (info.pivot * Math.cos(q) + info.zc * Math.sin(q)); }
      if (kind === 'foot') { y = -a * far * 0.14; o.visible = state.mode !== 'back' || a > 0.01; }
      o.position.set(x, y, base + z);
    }
  };

  function look(mode, jump) {
    state.mode = mode; if (!model) return; const { info } = model; const [w, h] = info.outer; const print = mode === 'print';
    built.visible = !print; beds.visible = print; dims.visible = mode === 'front'; want.apart = mode === 'apart' ? 1 : 0; if (mode !== 'back') want.open = 0;
    const ask = cam.aspect; const fit = (a, b) => Math.max(b, a / ask) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    const dir = { front: [-0.2, 0.1, 1], back: [0.42, 0.2, -1], apart: [0.95, 0.42, -0.85], print: [0, 1.5, 0.8] }[mode];
    const dist = print ? fit(beds.userData.w * 1.16, beds.userData.h * 1.12) : mode === 'front' ? fit(w * 1.12 + Math.max(w, h) * 0.34, h * 1.36 + (dims.userData.low - h / 2) * 1.1) : fit(w * (mode === 'apart' ? 1.8 : 1.4), h * (mode === 'apart' ? 1.7 : 1.42));
    const target = new THREE.Vector3(mode === 'front' ? Math.max(w, h) * 0.04 : 0, print ? 0 : mode === 'front' ? -(dims.userData.low - h / 2) * 0.55 : -h * 0.05, mode === 'apart' ? -Math.max(w, h) * 0.24 : 0); const to = new THREE.Vector3(...dir).normalize().multiplyScalar(dist).add(target);
    wall.visible = !print && mode === 'front'; wall.scale.set(5000, 5000, 1); wall.position.z = -info.depth - 0.5;
    const s = print ? beds.userData.size * 0.75 : Math.max(w, h); sun.position.set(-s * 0.7, s * 1.1, s * (mode === 'front' || print ? 1.5 : -1.2)); rim.position.set(s, s * 0.3, mode === 'front' ? -s : s);
    if (mode === 'front') sun.position.set(-s * 0.95, s * 1.15, s * 0.95);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -s * 1.1; sc.right = sc.top = s * 1.1; sc.near = 1; sc.far = s * 6; sc.updateProjectionMatrix();
    orbit.minDistance = dist * 0.25; orbit.maxDistance = dist * 2.5;
    if (jump === false) return; moved = false;
    if (still.matches || !fly && cam.position.lengthSq() === 0) { cam.position.copy(to); orbit.target.copy(target); fly = null; } else fly = { from: cam.position.clone(), to, t0: performance.now(), a: orbit.target.clone(), b: target };
  }
  orbit.addEventListener('start', () => { moved = true; fly = null; });
  const size = () => { const b = canvas.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); if (!moved) look(state.mode); };
  const watcher = new ResizeObserver(size); watcher.observe(canvas.parentElement); size();
  (function frame() {
    if (!alive) return; requestAnimationFrame(frame);
    if (fly) { const t = Math.min(1, (performance.now() - fly.t0) / 650); const e = 1 - (1 - t) ** 3; const r0 = fly.from.clone().sub(fly.a); const r1 = fly.to.clone().sub(fly.b); const len = r0.length() * (1 - e) + r1.length() * e; const s0 = new THREE.Spherical().setFromVector3(r0); const s1 = new THREE.Spherical().setFromVector3(r1); let dt = s1.theta - s0.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); orbit.target.lerpVectors(fly.a, fly.b, e); cam.position.setFromSpherical(new THREE.Spherical(len, s0.phi + (s1.phi - s0.phi) * e, s0.theta + dt * e)).add(orbit.target); if (t === 1) fly = null; }
    if (model) { for (const k of ['open', 'apart']) now[k] = still.matches || Math.abs(want[k] - now[k]) < 0.002 ? want[k] : now[k] + (want[k] - now[k]) * 0.12; pose(); }
    orbit.update(); gl.render(scene, cam); label();
  })();
  const again = () => { if (model) show(model); }; const night = matchMedia('(prefers-color-scheme: dark)'); night.addEventListener('change', again); const themes = new MutationObserver(again); themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return { show, look, tone: (t) => { if (t !== tone) { tone = t; again(); } }, open: (v) => { want.open = v ? 1 : 0; }, stop: () => { alive = false; watcher.disconnect(); themes.disconnect(); night.removeEventListener('change', again); gl.dispose(); } };
}
