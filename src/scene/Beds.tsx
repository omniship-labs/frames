// The print beds, with every part lying the way it prints.
import type { Result } from '../types.ts';
import { colorOf, Printed } from './Parts.tsx';
import type { Beds as Laid } from './view.ts';

export function Beds({
  result: { beds, info },
  laid: { bed, at },
  night,
}: {
  result: Result;
  laid: Laid;
  night: boolean;
}) {
  const [plate, line] = night ? ['#2b2b2b', '#5a5a5a'] : ['#eef3f8', '#b9c8d6'];
  return (
    <group rotation-x={-Math.PI / 2}>
      {beds.map((items, i) => (
        <group key={i} position={at[i]}>
          <group position={[bed / 2, bed / 2, 0]}>
            <mesh position-z={-1.6} receiveShadow>
              <boxGeometry args={[bed, bed, 3]} />
              <meshStandardMaterial color={plate} roughness={0.9} />
            </mesh>
            <gridHelper
              key={line}
              args={[bed, Math.round(bed / 20), line, line]}
              rotation-x={Math.PI / 2}
              position-z={0.02}
            />
          </group>
          {items.map((o) => (
            <Printed
              key={o.name}
              kind={o.kind}
              mesh={o.mesh}
              color={colorOf(o.kind, info)}
              position={[o.x, o.y, 0.05]}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
