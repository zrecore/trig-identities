// The hexagon itself: rim edges, spokes, nodes, corner labels, the center "1", traversal arcs, the Pythagorean
// prisms and value-mode columns. Everything is driven by the derived view; clicks on nodes dispatch store actions.

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeElements, type ThreeEvent } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { Shape, TubeGeometry, type Group, type Mesh } from 'three/webgpu';
import { RING, step, TRIANGLES, type NodeId } from '../domain/hexagon.ts';
import { evalNode, formatValue } from '../domain/evaluate.ts';
import { BACKGROUND, DIM_OPACITY, FAINT_OPACITY, INK, PURPLE } from '../config/palette.ts';
import {
  BADGE_LIFT,
  BADGE_OFFSET,
  BADGE_RADIUS,
  CENTER_DISC_RADIUS,
  EDGE_RADIUS,
  EDGE_RADIUS_ACTIVE,
  LABEL_RADIUS,
  NODE_RADIUS,
  PRISM_DEPTH,
  VALUE_COLUMN_MAX,
  VALUE_COLUMN_SCALE,
} from '../config/scene.ts';
import { WORLD_FONT_SIZE } from '../config/typography.ts';
import type { Arc, Edge } from '../story/chapters.ts';
import type { View } from '../story/view.ts';
import { useStore } from '../story/store.ts';
import { nodeColor, nodePosition, rimArc, segmentBetween } from './geometry.ts';
import { Text3D } from './Text3D.tsx';
import { nodeValue } from '../story/values.ts';
import { ease, loopProgress, windowed } from './loop.ts';
import { useTextScale } from './textScale.ts';

/** Rim edges in ring order. */
const RIM: readonly Edge[] = RING.map((c) => [c, step(c, 'cw')] as const);
/** Spokes from the center. */
const SPOKES: readonly Edge[] = RING.map((c) => ['one', c] as const);

/**
 * Whether an edge is in a list, in either direction.
 * @param list - Edges.
 * @param e - Edge.
 * @returns True if present.
 */
function hasEdge(list: readonly Edge[], e: Edge): boolean {
  return list.some(([a, b]) => (a === e[0] && b === e[1]) || (a === e[1] && b === e[0]));
}

/**
 * Shortens a segment that touches the center so it stops at the clear disc around the "1".
 * @param a - Start point.
 * @param b - End point.
 * @returns The (possibly shortened) endpoints.
 */
function clipAtCenter(
  a: [number, number, number],
  b: [number, number, number],
): [[number, number, number], [number, number, number]] {
  const pull = (p: [number, number, number], q: [number, number, number]): [number, number, number] => {
    if (Math.hypot(p[0], p[1]) > 1e-9) return p;
    const len = Math.hypot(q[0], q[1]);
    return [(q[0] / len) * CENTER_DISC_RADIUS, (q[1] / len) * CENTER_DISC_RADIUS, 0];
  };
  return [pull(a, b), pull(b, a)];
}

/**
 * One edge as a thin cylinder.
 * @param props - The edge and whether it is highlighted.
 * @returns A mesh.
 */
function EdgeTube({ edge, active, grow }: { edge: Edge; active: boolean; grow?: readonly [number, number] }) {
  const ends = useMemo(() => clipAtCenter(nodePosition(edge[0]), nodePosition(edge[1])), [edge]);
  const seg = useMemo(() => segmentBetween(...ends), [ends]);
  const r = active ? EDGE_RADIUS_ACTIVE : EDGE_RADIUS;
  const tube = useRef<Mesh>(null);
  const dot = useRef<Mesh>(null);
  // Loop animation, applied through refs (no React re-render): set-up edges draw on in sequence; active edges pulse
  // once per loop while a dot travels along them.
  useFrame(() => {
    const k = loopProgress();
    const m = tube.current;
    if (m) {
      const g = grow ? windowed(k, grow[0], grow[1]) : 1;
      m.scale.set(1, Math.max(1e-4, g), 1);
      // Grow from the first endpoint toward the second.
      m.position.set(
        ends[0][0] + (seg.position[0] - ends[0][0]) * g,
        ends[0][1] + (seg.position[1] - ends[0][1]) * g,
        0,
      );
      if (active) m.scale.x = m.scale.z = 1 + 0.6 * Math.sin(Math.PI * k);
    }
    const d = dot.current;
    if (d) {
      d.visible = k < 1;
      d.position.set(
        ends[0][0] + (ends[1][0] - ends[0][0]) * ease(k),
        ends[0][1] + (ends[1][1] - ends[0][1]) * ease(k),
        0.01,
      );
    }
  });
  return (
    <group>
      <mesh
        ref={tube}
        position={seg.position}
        quaternion={seg.quaternion}
        userData={{ edge: `${edge[0]}-${edge[1]}`, active }}
      >
        <cylinderGeometry args={[r, r, seg.length, 8, 1]} />
        <meshBasicNodeMaterial
          color={active ? PURPLE : INK}
          transparent
          opacity={active ? 1 : FAINT_OPACITY * 2}
          toneMapped={false}
        />
      </mesh>
      {active && (
        <mesh ref={dot}>
          <sphereGeometry args={[EDGE_RADIUS_ACTIVE * 2.6, 12, 8]} />
          <meshBasicNodeMaterial color={INK} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/**
 * A traversal arc around the rim with an arrowhead.
 * @param props - The arc.
 * @returns The arc meshes.
 */
function RimArc({ arc }: { arc: Arc }) {
  const { geometry, tip, tipAngle } = useMemo(() => {
    const [x, y] = nodePosition(arc.from);
    const start = Math.atan2(y, x);
    const sweep = (arc.direction === 'cw' ? -1 : 1) * arc.steps * (Math.PI / 3);
    const radius = 1.2;
    const curve = rimArc(start, sweep, radius, 0.12);
    const end = curve.getPoint(1);
    const tangent = curve.getTangent(1);
    return {
      geometry: new TubeGeometry(curve, 64, 0.012, 8, false),
      tip: end,
      tipAngle: Math.atan2(tangent.y, tangent.x),
    };
  }, [arc]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const cone = useRef<Mesh>(null);
  const total = geometry.index ? geometry.index.count : 0;
  // The arrow draws around the rim each loop, its head appearing when it arrives.
  useFrame(() => {
    const k = ease(loopProgress());
    geometry.setDrawRange(0, Math.max(6, Math.floor((total * k) / 6) * 6));
    if (cone.current) cone.current.visible = k > 0.97;
  });
  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicNodeMaterial color={PURPLE} toneMapped={false} />
      </mesh>
      <mesh ref={cone} position={[tip.x, tip.y, tip.z]} rotation={[0, 0, tipAngle - Math.PI / 2]}>
        <coneGeometry args={[0.045, 0.11, 12]} />
        <meshBasicNodeMaterial color={PURPLE} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * The extruded prism for one Pythagorean triangle.
 * @param props - Triangle id and whether it is active.
 * @returns The prism.
 */
function TrianglePrism({ id }: { id: (typeof TRIANGLES)[number]['id'] }) {
  const t = TRIANGLES.find((x) => x.id === id)!;
  const shape = useMemo(() => {
    const pts = [t.top[0], t.top[1], t.bottom].map(nodePosition);
    const s = new Shape();
    s.moveTo(pts[0]![0], pts[0]![1]);
    s.lineTo(pts[1]![0], pts[1]![1]);
    s.lineTo(pts[2]![0], pts[2]![1]);
    s.closePath();
    return s;
  }, [t]);
  const prism = useRef<Mesh>(null);
  // Each loop the prism rises out of the plane.
  useFrame(() => {
    if (prism.current) prism.current.scale.z = Math.max(1e-3, ease(loopProgress()));
  });
  return (
    <mesh ref={prism} userData={{ triangle: id }}>
      <extrudeGeometry args={[shape, { depth: PRISM_DEPTH, bevelEnabled: false }]} />
      <meshStandardNodeMaterial
        color={PURPLE}
        transparent
        opacity={0.38}
        roughness={0.6}
        metalness={0}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Badge mesh resolution, digit size relative to the badge, and draw order above the prisms. */
const BADGE_SEGMENTS = 24;
const BADGE_TEXT_SCALE = 1.5;
const BADGE_ORDER = 4;

/**
 * The "squared" badge the video puts on each corner of a filled Pythagorean triangle: a small accent disc with a 2,
 * facing the camera, just above and right of the node (outside the clear disc for the center).
 * @param props - The node it marks.
 * @returns The badge.
 */
function SquareBadge({ node }: { node: NodeId }) {
  const [x, y] = nodePosition(node);
  const offset = node === 'one' ? CENTER_DISC_RADIUS + BADGE_RADIUS : BADGE_OFFSET;
  return (
    <Billboard
      position={[x + offset * Math.SQRT1_2, y + offset * Math.SQRT1_2, BADGE_LIFT]}
      userData={{ squared: node }}
    >
      <mesh renderOrder={BADGE_ORDER}>
        <circleGeometry args={[BADGE_RADIUS, BADGE_SEGMENTS]} />
        <meshBasicNodeMaterial color={PURPLE} toneMapped={false} />
      </mesh>
      <Text3D
        billboard={false}
        text="2"
        font="math"
        size={BADGE_RADIUS * BADGE_TEXT_SCALE}
        color={BACKGROUND}
        onTop
        renderOrder={BADGE_ORDER + 1}
      />
    </Billboard>
  );
}

/**
 * A value-mode column rising from a corner: height proportional to the value, clamped, with its value label.
 * @param props - Corner and angle.
 * @returns The column.
 */
function ValueColumn({ node, theta }: { node: NodeId; theta: number }) {
  const v = evalNode(node, theta);
  const shown = nodeValue(node, theta);
  const scale = useTextScale();
  const h =
    v === undefined
      ? VALUE_COLUMN_MAX
      : Math.max(-VALUE_COLUMN_MAX, Math.min(VALUE_COLUMN_MAX, v * VALUE_COLUMN_SCALE));
  const [x, y] = nodePosition(node);
  const height = Math.max(0.002, Math.abs(h));
  return (
    <group position={[x, y, 0]}>
      <mesh position={[0, 0, h / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, height, 16]} />
        <meshStandardNodeMaterial
          color={nodeColor(node)}
          transparent
          opacity={v === undefined ? 0.25 : 0.85}
          roughness={0.5}
        />
      </mesh>
      <Billboard position={[0, 0, h + Math.sign(h || 1) * 0.14]}>
        {shown.exact && !shown.integer ? (
          <>
            <Text3D
              billboard={false}
              expr={shown.exact}
              size={WORLD_FONT_SIZE.value * scale}
              color={INK}
              onTop
              position={[0, 0.07, 0]}
            />
            <Text3D
              billboard={false}
              text={shown.decimal}
              font="ui"
              size={WORLD_FONT_SIZE.value * scale}
              color={INK}
              opacity={0.8}
              onTop
              position={[0, -0.1, 0]}
            />
          </>
        ) : (
          <Text3D
            billboard={false}
            {...(shown.exact ? { expr: shown.exact } : { text: shown.decimal, font: 'ui' as const })}
            size={WORLD_FONT_SIZE.value * scale}
            color={INK}
            onTop
          />
        )}
      </Billboard>
    </group>
  );
}

/**
 * A group that swells once per loop when `pulse` is set (emphasized corners), otherwise stays still.
 * @param props - Group props plus the pulse flag.
 * @returns The group.
 */
function PulseGroup({ pulse, children, ...rest }: { pulse: boolean; children: ReactNode } & ThreeElements['group']) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (g) g.scale.setScalar(pulse ? 1 + 0.35 * Math.sin(Math.PI * loopProgress()) : 1);
  });
  return (
    <group ref={ref} {...rest}>
      {children}
    </group>
  );
}

/**
 * The nodes of the given triangles, each once (the center is shared by all three).
 * @param ids - Triangle ids.
 * @returns Distinct nodes.
 */
function squaredNodes(ids: readonly (typeof TRIANGLES)[number]['id'][]): NodeId[] {
  const nodes = TRIANGLES.filter((t) => ids.includes(t.id)).flatMap((t) => [t.top[0], t.top[1], t.bottom]);
  return [...new Set(nodes)];
}

/**
 * Handles a click on a node: pick in the playground, answer in a quiz step, otherwise announce its value.
 * @param node - Clicked node.
 * @param view - Current view.
 */
function onNodePress(node: NodeId, view: View): void {
  const { dispatch, theta } = useStore.getState();
  if (view.mode === 'playground') dispatch({ type: 'pick', node });
  else if (view.quiz) dispatch({ type: 'answer', node });
  else
    dispatch({
      type: 'restore',
      state: {
        announcement: `${node === 'one' ? 'one' : node}: ${formatValue(evalNode(node, theta))} at the current angle.`,
      },
    });
}

/**
 * The hexagon for a view.
 * @param props - The derived view, angle and value mode.
 * @returns The hexagon group.
 */
export function Hexagon({ view, theta, valueMode }: { view: View; theta: number; valueMode: boolean }) {
  const emphasized = new Set<NodeId>(view.nodes);
  const isDim = (n: NodeId) => emphasized.size > 0 && !emphasized.has(n);
  const showRim = view.build >= 1;
  const showSpokes = view.build >= 2;
  const showCenter = view.build >= 3;
  const nodes: NodeId[] = showCenter ? [...RING, 'one'] : showRim ? [...RING] : [];
  const pickable = view.mode === 'playground' || view.quiz !== null;
  // The set-up chapter draws the hexagon on, edge by edge, each loop.
  const building = view.mode === 'lesson' && view.position.chapter === 0;

  return (
    <group name="hexagon">
      {showRim &&
        RIM.map((e, i) => (
          <EdgeTube
            key={`rim-${e[0]}`}
            edge={e}
            active={hasEdge(view.edges, e)}
            {...(building ? { grow: [(i / RIM.length) * 0.6, ((i + 1) / RIM.length) * 0.6] as const } : {})}
          />
        ))}
      {showSpokes &&
        SPOKES.map((e) => (
          <EdgeTube
            key={`spoke-${e[1]}`}
            edge={e}
            active={hasEdge(view.edges, e)}
            {...(building ? { grow: [0.6, 1] as const } : {})}
          />
        ))}
      {nodes.map((n) => {
        const press = (ev: ThreeEvent<MouseEvent>) => {
          ev.stopPropagation();
          onNodePress(n, view);
        };
        const selected = view.playground?.selected === n || view.quiz?.picked === n;
        const result = view.playground?.resultNode === n && (view.playground.explanation?.rule ?? null) !== null;
        return (
          <PulseGroup
            key={n}
            position={nodePosition(n)}
            userData={{ node: n }}
            pulse={emphasized.has(n) && n !== 'one'}
          >
            <mesh
              onClick={press}
              onPointerOver={(e) => {
                e.stopPropagation();
                if (pickable) document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = '';
              }}
            >
              {/* The center has no sphere (it would sit on the "1"); its disc below is the tap target. */}
              <sphereGeometry
                args={[n === 'one' ? CENTER_DISC_RADIUS : NODE_RADIUS * (isDim(n) ? 0.8 : 1.15), 20, 14]}
              />
              <meshBasicNodeMaterial
                color={nodeColor(n)}
                transparent
                opacity={n === 'one' ? 0 : isDim(n) ? DIM_OPACITY : 1}
                depthWrite={n !== 'one'}
                toneMapped={false}
              />
            </mesh>
            {/* A larger invisible hit target: at least the 44 px touch size at the default framing. */}
            {pickable && (
              <mesh onClick={press} visible={false}>
                <sphereGeometry args={[0.2, 8, 6]} />
                <meshBasicNodeMaterial />
              </mesh>
            )}
            {(selected || result) && (
              <mesh>
                <torusGeometry args={[n === 'one' ? CENTER_DISC_RADIUS + 0.04 : 0.11, 0.008, 8, 48]} />
                <meshBasicNodeMaterial color={result ? INK : PURPLE} toneMapped={false} />
              </mesh>
            )}
          </PulseGroup>
        );
      })}
      {showCenter && (
        <group name="center">
          {/* The 1 and a background-colored disc behind it turn to face the camera together, so lines and arcs
              never cross the 1 from any viewing angle. */}
          <Billboard>
            <mesh position={[0, 0, 0.004]} renderOrder={2}>
              <circleGeometry args={[CENTER_DISC_RADIUS, 48]} />
              <meshBasicNodeMaterial color={BACKGROUND} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, 0.005]}>
              <torusGeometry args={[CENTER_DISC_RADIUS, 0.007, 8, 64]} />
              <meshBasicNodeMaterial
                color={INK}
                transparent
                opacity={isDim('one') ? DIM_OPACITY : 0.9}
                toneMapped={false}
              />
            </mesh>
            <Text3D
              billboard={false}
              text="1"
              font="math"
              size={WORLD_FONT_SIZE.centerLabel}
              color={INK}
              opacity={isDim('one') ? DIM_OPACITY : 1}
              position={[0, 0, 0.012]}
              renderOrder={3}
              userData={{ label: 'one' }}
            />
          </Billboard>
        </group>
      )}
      {RING.map((c) => {
        const visible =
          view.labels === 'all' || (view.labels === 'left' && (c === 'sin' || c === 'tan' || c === 'sec'));
        if (!visible) return null;
        const [x, y] = nodePosition(c);
        return (
          <Text3D
            key={`label-${c}`}
            text={c}
            font="math"
            size={WORLD_FONT_SIZE.cornerLabel}
            color={nodeColor(c)}
            opacity={isDim(c) ? DIM_OPACITY : 1}
            position={[x * LABEL_RADIUS, y * LABEL_RADIUS, 0.01]}
            userData={{ label: c }}
          />
        );
      })}
      {view.arcs.map((a, i) => (
        <RimArc key={`arc-${i}-${a.from}-${a.direction}`} arc={a} />
      ))}
      {view.triangles.map((id) => (
        <TrianglePrism key={id} id={id} />
      ))}
      {squaredNodes(view.triangles).map((n) => (
        <SquareBadge key={`sq-${n}`} node={n} />
      ))}
      {valueMode && RING.map((c) => <ValueColumn key={`col-${c}`} node={c} theta={theta} />)}
    </group>
  );
}
