// Playground overlays on the hexagon plane: the outer lattice as faint ghost points, the chain drawn as tip-to-tail
// vector hops that arc up off the plane, the off-hexagon result as a labelled ghost node, and the Pythagorean tiles
// for the selected triangle.

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { NARROW_CANVAS_PX } from '../config/hud.ts';
import { Billboard } from '@react-three/drei';
import { TubeGeometry, type BufferGeometry } from 'three/webgpu';
import { vectorExpr } from '../domain/combine.ts';
import { evalVec, formatValue } from '../domain/evaluate.ts';
import { ringNumber, type Vec } from '../domain/lattice.ts';
import { fn, num, type Expr } from '../domain/mathAst.ts';
import { FAINT_OPACITY, INK, PURPLE } from '../config/palette.ts';
import {
  ARC_LIFT,
  CENTER_SIGN_POSITION,
  CENTER_DISC_RADIUS,
  TILES_BASE_Y,
  TILES_X,
  LATTICE_RINGS,
  VALUE_COLUMN_MAX,
  VALUE_COLUMN_SCALE,
} from '../config/scene.ts';
import { WORLD_FONT_SIZE } from '../config/typography.ts';
import type { PlaygroundView } from '../story/view.ts';
import { useStore } from '../story/store.ts';
import { hopArc, latticePosition, nodeColor } from './geometry.ts';
import { Text3D } from './Text3D.tsx';
import { ease, loopProgress } from './loop.ts';
import { useTextScale } from './textScale.ts';

/** Every lattice point out to LATTICE_RINGS, excluding the hexagon itself (rings 0 and 1). */
const GHOST_POINTS: readonly Vec[] = (() => {
  const out: Vec[] = [];
  const r = LATTICE_RINGS;
  for (let a = -2 * r; a <= 2 * r; a++)
    for (let b = -2 * r; b <= 2 * r; b++) {
      const n = ringNumber({ a, b });
      if (n >= 2 && n <= r) out.push({ a, b });
    }
  return out;
})();

/**
 * One vector hop, drawn progressively when it is the newest (unless reduced motion).
 * @param props - Endpoints, whether it animates, and its index.
 * @returns The hop meshes.
 */
function Hop({ from, to, animate }: { from: Vec; to: Vec; animate: boolean }) {
  const { a: fa, b: fb } = from;
  const { a: ta, b: tb } = to;
  const geometry = useMemo<BufferGeometry>(() => {
    const a = latticePosition({ a: fa, b: fb });
    const b = latticePosition({ a: ta, b: tb });
    // A hop leaving the center starts at the edge of the clear disc so it never crosses the "1".
    if (fa === 0 && fb === 0) {
      const len = Math.hypot(b[0], b[1]) || 1;
      a[0] = (b[0] / len) * CENTER_DISC_RADIUS;
      a[1] = (b[1] / len) * CENTER_DISC_RADIUS;
    }
    return new TubeGeometry(hopArc(a, b, ARC_LIFT), 48, 0.014, 8, false);
  }, [fa, fb, ta, tb]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const total = geometry.index ? geometry.index.count : 0;
  // The newest hop replays on the lesson loop (frames are requested by the loop driver, only while it moves).
  useFrame(() => {
    const k = animate ? ease(loopProgress()) : 1;
    geometry.setDrawRange(0, Math.max(6, Math.floor((total * k) / 6) * 6));
  });
  return (
    <mesh geometry={geometry}>
      <meshBasicNodeMaterial color={PURPLE} toneMapped={false} />
    </mesh>
  );
}

/**
 * Bars comparing the selected triangle's squared top corners (stacked) with its squared bottom corner.
 * @param props - The playground view.
 * @returns The tiles group.
 */
function PythagoreanTiles({ pg }: { pg: PlaygroundView }) {
  const scale = useTextScale();
  const t = pg.triangle;
  const tiles = pg.tiles;
  if (!t || !tiles) return null;
  const h = (v: number | undefined) =>
    v === undefined ? VALUE_COLUMN_MAX : Math.min(VALUE_COLUMN_MAX * 3, v * VALUE_COLUMN_SCALE * 2);
  const label = (n: (typeof t.top)[number]): Expr => (n === 'one' ? num(1) : fn(n, 2));
  const [h0, h1, hb] = [h(tiles.top[0]), h(tiles.top[1]), h(tiles.bottom)];
  const x0 = TILES_X;
  const width = 0.22;
  return (
    <group name="pythagorean-tiles" position={[x0, TILES_BASE_Y, 0]}>
      <mesh position={[0, h0 / 2, 0]}>
        <boxGeometry args={[width, h0, width]} />
        <meshStandardNodeMaterial color={nodeColor(t.top[0])} roughness={0.5} />
      </mesh>
      <mesh position={[0, h0 + h1 / 2, 0]}>
        <boxGeometry args={[width, h1, width]} />
        <meshStandardNodeMaterial color={nodeColor(t.top[1])} roughness={0.5} />
      </mesh>
      <mesh position={[width * 1.6, hb / 2, 0]}>
        <boxGeometry args={[width, hb, width]} />
        <meshStandardNodeMaterial color={nodeColor(t.bottom)} roughness={0.5} />
      </mesh>
      <Text3D
        expr={label(t.top[0])}
        size={WORLD_FONT_SIZE.value * scale}
        color={INK}
        anchor="right"
        position={[-width, h0 / 2, 0]}
      />
      <Text3D
        expr={label(t.top[1])}
        size={WORLD_FONT_SIZE.value * scale}
        color={INK}
        anchor="right"
        position={[-width, h0 + h1 / 2, 0]}
      />
      <Text3D
        expr={label(t.bottom)}
        size={WORLD_FONT_SIZE.value * scale}
        color={INK}
        anchor="left"
        position={[width * 2.3, hb / 2, 0]}
      />
      <Text3D
        text={`${formatValue(tiles.top[0])} + ${formatValue(tiles.top[1])} = ${formatValue(tiles.bottom)}`}
        font="ui"
        size={WORLD_FONT_SIZE.value * scale}
        color={INK}
        position={[width * 0.8, -0.18, 0]}
      />
    </group>
  );
}

/**
 * The playground overlays.
 * @param props - The playground view.
 * @returns The layer group.
 */
export function PlaygroundLayer({ pg }: { pg: PlaygroundView }) {
  const scale = useTextScale();
  const narrow = useThree((st) => st.size.width) < NARROW_CANVAS_PX;
  const theta = useStore((s) => s.theta);
  const hops = pg.path.slice(1).map((to, i) => ({ from: pg.path[i]!, to }));
  const ghost = pg.result && pg.resultNode === null ? pg.result : null;
  const ghostValue = ghost ? formatValue(evalVec(ghost, theta)) : null;
  return (
    <group name="playground">
      {GHOST_POINTS.map((v) => (
        <mesh key={`g${v.a},${v.b}`} position={latticePosition(v)}>
          <sphereGeometry args={[0.022, 10, 8]} />
          <meshBasicNodeMaterial color={INK} transparent opacity={FAINT_OPACITY} toneMapped={false} />
        </mesh>
      ))}
      {hops.map((h, i) => (
        <Hop
          key={`${i}-${h.from.a},${h.from.b}-${h.to.a},${h.to.b}`}
          from={h.from}
          to={h.to}
          animate={i === hops.length - 1}
        />
      ))}
      {ghost && (
        <group position={latticePosition(ghost)} userData={{ ghost: `${ghost.a},${ghost.b}` }}>
          <mesh>
            <sphereGeometry args={[0.05, 20, 14]} />
            <meshBasicNodeMaterial color={PURPLE} toneMapped={false} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.11, 0.008, 8, 48]} />
            <meshBasicNodeMaterial color={INK} toneMapped={false} />
          </mesh>
          <Billboard position={[0, 0.24, 0.05]}>
            <Text3D
              billboard={false}
              expr={vectorExpr(ghost)}
              size={WORLD_FONT_SIZE.value * 1.3 * scale}
              color={PURPLE}
              onTop
            />
          </Billboard>
          {ghostValue && (
            <Billboard position={[0, -0.22, 0.05]}>
              <Text3D
                billboard={false}
                text={ghostValue}
                font="ui"
                size={WORLD_FONT_SIZE.value * scale}
                color={INK}
                onTop
              />
            </Billboard>
          )}
        </group>
      )}
      {pg.terms.map((t) => (
        <group
          key={`term-${t.v.a},${t.v.b}`}
          position={latticePosition(t.v)}
          userData={{ term: `${t.k}:${t.v.a},${t.v.b}` }}
        >
          {/* The constant term lives at the center: its sign sits outside the clear disc and no ring crosses the 1. */}
          {!(t.v.a === 0 && t.v.b === 0) && (
            <mesh>
              <torusGeometry args={[0.1, 0.008, 8, 48]} />
              <meshBasicNodeMaterial color={t.k > 0 ? PURPLE : INK} toneMapped={false} />
            </mesh>
          )}
          <Billboard position={t.v.a === 0 && t.v.b === 0 ? CENTER_SIGN_POSITION : [-0.17, 0.17, 0.05]}>
            <Text3D
              billboard={false}
              text={`${t.k > 0 ? '+' : '−'}${Math.abs(t.k) === 1 ? '' : Math.abs(t.k)}`}
              font="ui"
              size={WORLD_FONT_SIZE.value * scale}
              color={t.k > 0 ? PURPLE : INK}
              onTop
            />
          </Billboard>
        </group>
      ))}
      {!narrow && <PythagoreanTiles pg={pg} />}
    </group>
  );
}
