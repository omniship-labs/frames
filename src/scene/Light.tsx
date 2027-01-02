// The light of the hour, and the soft shadow it throws on the backdrop.
import type { CameraControlsImpl } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  Color,
  type DirectionalLight,
  DoubleSide,
  type HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Vector3Tuple,
  WebGLRenderTarget,
} from 'three';
import type { Day } from '../day.ts';
import type { Result } from '../types.ts';
import { smooth } from './art.ts';
import type { View } from './view.ts';

type Lit = { current: Day };
/** Sun, sky and a light on the rim. They follow the backdrop, and turn round for the back. */
export function Light({ size, view, lit }: { size: number; view: View; lit: Lit }) {
  const sun = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const sky = useRef<HemisphereLight>(null);
  const front = view === 'front';
  useFrame(() => {
    const d = lit.current;
    const s = size;
    const from: Vector3Tuple = front
      ? [s * d.side * 0.66, s * (0.28 + 0.62 * d.high), s * 0.9]
      : view === 'side'
        ? [s, s * 0.8, s * 0.7]
        : [-s * 0.7, s * 1.1, s * (view === 'print' ? 1.5 : -1.2)]; // side to side and up and down with the hour
    sun.current!.position.set(...from);
    sun.current!.color.set(d.sun);
    sun.current!.intensity = d.power;
    rim.current!.intensity = d.rim ? 3.2 : 0.7;
    sky.current!.intensity = d.fill;
    sky.current!.color.set('#ffffff').lerp(new Color(d.wall), 0.25);
  });
  return (
    <>
      <hemisphereLight ref={sky} groundColor="#8f847b" />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.6}
      >
        <orthographicCamera
          key={size}
          attach="shadow-camera"
          args={[-size * 1.1, size * 1.1, size * 1.1, -size * 1.1, 1, size * 6]}
        />
      </directionalLight>
      <directionalLight ref={rim} position={[size, size * 0.3, front ? -size : size]} />
    </>
  );
}

const BLUR = {
  depthTest: false,
  uniforms: { tex: { value: null }, by: { value: new Vector2() } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
  fragmentShader:
    'varying vec2 v; uniform sampler2D tex; uniform vec2 by; void main(){ float a = 0.0; float n = 0.0; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 24.0); a += w * texture2D(tex, v + by * float(i)).g; n += w; } gl_FragColor = vec4(vec3(a / n), 1.0); }',
};
/** The frame's outline, blurred once, then slid about as the light moves. It fades as you turn the frame away. */
export function Shadow({ result: { info, parts }, lit }: { result: Result; lit: Lit }) {
  const gl = useThree((s) => s.gl);
  const plane = useRef<Mesh<PlaneGeometry, MeshBasicMaterial>>(null);
  const size = Math.max(info.outer[0], info.outer[1]);
  const reach = size * 0.8;
  const film = useMemo(() => [0, 1].map(() => new WebGLRenderTarget(256, 256, { depthBuffer: false })), []);
  useEffect(() => {
    const eye = new OrthographicCamera(-reach, reach, reach, -reach, -4000, 4000);
    const white = new MeshBasicMaterial({ side: DoubleSide, depthTest: false });
    const shapes = new Scene();
    shapes.rotation.y = Math.PI;
    for (const p of parts)
      if (['frame', 'back', 'foot', 'base', 'ghost'].includes(p.kind)) shapes.add(new Mesh(smooth(p.mesh), white));
    const blur = new ShaderMaterial(BLUR);
    const sheet = new Mesh(new PlaneGeometry(1, 1), blur);
    sheet.frustumCulled = false;
    const auto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.setClearColor(0x000000, 1);
    gl.setRenderTarget(film[0]);
    gl.clear();
    gl.render(shapes, eye);
    for (const k of [1, 1.9])
      for (const [a, b, x, y] of [
        [0, 1, k, 0],
        [1, 0, 0, k],
      ]) {
        blur.uniforms.tex.value = film[a].texture;
        blur.uniforms.by.value.set(x / 256, y / 256);
        gl.setRenderTarget(film[b]);
        gl.render(sheet, eye);
      }
    gl.setRenderTarget(null);
    gl.setClearColor(0x000000, 0);
    gl.shadowMap.autoUpdate = auto;
    for (const m of [...shapes.children, sheet] as Mesh[]) m.geometry.dispose();
  }, [parts]);
  useFrame(({ camera, controls }) => {
    const d = lit.current;
    const from = camera.position
      .clone()
      .sub((controls as unknown as CameraControlsImpl)?.getTarget(new Vector3()) || new Vector3());
    plane.current!.position.set(-d.side * size * 0.1, -size * (0.025 + 0.075 * d.high), -info.depth - size * 0.1);
    plane.current!.material.color.set(d.cast);
    plane.current!.material.opacity = d.soft * Math.min(1, Math.max(0, (from.z / (from.length() || 1) - 0.35) * 2.2));
  });
  return (
    <mesh ref={plane} renderOrder={-1}>
      <planeGeometry args={[2 * reach, 2 * reach]} />
      <meshBasicMaterial alphaMap={film[0].texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
