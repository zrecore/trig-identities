// Picture-in-picture: the right triangles behind the hexagon, drawn at the current angle, with the sides and
// corners of the identity on screen highlighted in the hexagon's colors. It lives on the HUD (camera-attached),
// sized in CSS pixels; tapping it collapses or expands it.

import { useEffect, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { Shape, ShapeGeometry } from 'three/webgpu';
import { drawingAngle, rightTriangles, type Pt, type TriangleFocus } from '../domain/rightTriangle.ts';
import { FAINT_OPACITY, INK, PURPLE } from '../config/palette.ts';
import { CONTROL_RADIUS_PX, PIP_LABEL_PX, PIP_PAD_PX, PIP_TITLE_PX } from '../config/hud.ts';
import { useStore } from '../story/store.ts';
import { nodeColor, roundedRect } from './geometry.ts';
import { Text3D } from './Text3D.tsx';

/** Render order above the HUD buttons' backgrounds. */
const ORDER = 21;
/** Panel fill and edge (same family as the HUD controls). */
const FILL = '#121a2b';
const EDGE = '#3a4560';

/** Material props every inset mesh shares: drawn on top, in the transparent pass, ordered by renderOrder. */
const ON_TOP = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false } as const;

/**
 * A straight bar between two points (px), drawn as a thin plane.
 * @param props - Endpoints, thickness, color, opacity.
 * @returns The bar mesh.
 */
function Bar({
  a,
  b,
  px,
  color,
  opacity = 1,
  order = ORDER,
}: {
  a: Pt;
  b: Pt;
  px: number;
  color: string;
  opacity?: number;
  order?: number;
}) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return (
    <mesh
      position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]}
      rotation={[0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]}
      renderOrder={order}
    >
      <planeGeometry args={[length + px, px]} />
      <meshBasicNodeMaterial color={color} opacity={opacity} {...ON_TOP} />
    </mesh>
  );
}

/**
 * The triangle inset.
 * @param props - Center and size in px, units per pixel, and what to emphasize.
 * @returns The inset group (or a collapsed tab).
 */
export function TrianglePip({
  x,
  y,
  size,
  upp,
  focus,
}: {
  x: number;
  y: number;
  size: number;
  upp: number;
  focus: TriangleFocus;
}) {
  const theta = useStore((s) => s.theta);
  const open = useStore((s) => s.pipOpen);
  const dispatch = useStore((s) => s.dispatch);
  const focused = useStore((s) => s.focusId === 'pip');
  const drawAt = drawingAngle(theta);
  const tris = useMemo(() => rightTriangles(drawAt), [drawAt]);

  const titleH = PIP_TITLE_PX + PIP_PAD_PX;
  const w = size;
  const h = open ? size + titleH : titleH + PIP_PAD_PX;
  const panel = useMemo(
    () => new ShapeGeometry(roundedRect(w * upp, h * upp, CONTROL_RADIUS_PX * upp), 6),
    [w, h, upp],
  );
  const border = useMemo(
    () => new ShapeGeometry(roundedRect((w + 2) * upp, (h + 2) * upp, (CONTROL_RADIUS_PX + 1) * upp), 6),
    [w, h, upp],
  );
  useEffect(() => () => [panel, border].forEach((g) => g.dispose()), [panel, border]);

  // Picture bounds (unit-circle units) and the scale that fits them in the inner square.
  const maxX = Math.max(1, ...tris.flatMap((t) => t.vertices.map((v) => v[0])));
  const maxY = Math.max(1, ...tris.flatMap((t) => t.vertices.map((v) => v[1])));
  const inner = size - 2 * PIP_PAD_PX - PIP_LABEL_PX;
  const k = inner / Math.max(maxX, maxY);
  // Map a picture point to px relative to the panel center (origin at the inner square's bottom-left).
  // Centered in the area under the title, leaving room for side labels.
  const left = -w / 2 + PIP_PAD_PX + PIP_LABEL_PX * 0.8 + (inner - k * maxX) / 2;
  const bottom = -h / 2 + PIP_PAD_PX + PIP_LABEL_PX * 0.6 + (inner - k * maxY) / 2;
  const map = (p: Pt): Pt => [left + p[0] * k, bottom + p[1] * k];

  const fills = useMemo(
    () =>
      tris
        .filter((t) => focus.triangles.includes(t.id))
        .map((t) => {
          const s = new Shape();
          const pts = t.vertices.map((v) => [left + v[0] * k, bottom + v[1] * k] as const);
          s.moveTo(pts[0]![0] * upp, pts[0]![1] * upp);
          s.lineTo(pts[1]![0] * upp, pts[1]![1] * upp);
          s.lineTo(pts[2]![0] * upp, pts[2]![1] * upp);
          s.closePath();
          return { id: t.id, geometry: new ShapeGeometry(s) };
        }),
    [tris, focus.triangles, left, bottom, k, upp],
  );
  useEffect(() => () => fills.forEach((f) => f.geometry.dispose()), [fills]);

  const toggle = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    dispatch({ type: 'pip', open: !open });
  };
  const s = (p: Pt): Pt => [p[0] * upp, p[1] * upp];
  const deg = Math.round((drawAt * 180) / Math.PI);
  const focusTris = tris.filter((t) => focus.triangles.includes(t.id));

  return (
    <group position={[x * upp, y * upp, 0]} userData={{ control: 'pip', open }}>
      <mesh geometry={border} renderOrder={ORDER - 1} position={[0, 0, -0.0002]}>
        <meshBasicNodeMaterial color={focused ? PURPLE : EDGE} {...ON_TOP} />
      </mesh>
      <mesh
        geometry={panel}
        renderOrder={ORDER - 1}
        onClick={toggle}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <meshBasicNodeMaterial color={FILL} opacity={0.94} {...ON_TOP} />
      </mesh>
      <Text3D
        billboard={false}
        text={open ? `Triangle view · drawn at ${deg}°` : 'Triangle view'}
        font="ui"
        size={PIP_TITLE_PX * upp * 0.8}
        color={INK}
        anchor="left"
        onTop
        renderOrder={ORDER + 3}
        position={[(-w / 2 + PIP_PAD_PX) * upp, (h / 2 - PIP_PAD_PX / 2 - PIP_TITLE_PX / 2) * upp, 0]}
      />
      {open && (
        <group>
          {/* Quarter unit circle. */}
          <mesh position={[...s(map([0, 0])), 0] as [number, number, number]} renderOrder={ORDER}>
            <ringGeometry args={[k * upp - 0.5 * upp, k * upp + 0.5 * upp, 48, 1, 0, Math.PI / 2]} />
            <meshBasicNodeMaterial color={INK} opacity={FAINT_OPACITY} {...ON_TOP} />
          </mesh>
          {fills.map((f) => (
            <mesh key={f.id} geometry={f.geometry} renderOrder={ORDER} userData={{ pipTriangle: f.id }}>
              <meshBasicNodeMaterial color={PURPLE} opacity={0.28} {...ON_TOP} />
            </mesh>
          ))}
          {tris.flatMap((t) =>
            t.sides.map((side) => {
              const hot = focus.triangles.includes(t.id) && focus.fns.includes(side.fn);
              return (
                <Bar
                  key={`${t.id}-${side.fn}-${side.role}`}
                  a={s(map(side.from))}
                  b={s(map(side.to))}
                  px={(hot ? 3 : 1) * upp}
                  color={hot ? nodeColor(side.fn) : INK}
                  opacity={hot ? 1 : FAINT_OPACITY}
                  order={hot ? ORDER + 2 : ORDER + 1}
                />
              );
            }),
          )}
          {focusTris.flatMap((t) => {
            const cx = (t.vertices[0][0] + t.vertices[1][0] + t.vertices[2][0]) / 3;
            const cy = (t.vertices[0][1] + t.vertices[1][1] + t.vertices[2][1]) / 3;
            return t.sides
              .filter((side) => focus.fns.includes(side.fn))
              .map((side) => {
                // Label just outside the side's midpoint, away from the triangle's centroid.
                const mx = (side.from[0] + side.to[0]) / 2;
                const my = (side.from[1] + side.to[1]) / 2;
                const dx = mx - cx;
                const dy = my - cy;
                const n = Math.hypot(dx, dy) || 1;
                const off = (PIP_LABEL_PX * 0.75) / k;
                const at = map([mx + (dx / n) * off, my + (dy / n) * off]);
                return (
                  <Text3D
                    key={`label-${t.id}-${side.fn}-${side.role}`}
                    billboard={false}
                    text={side.fn === 'one' ? '1' : side.fn}
                    font="math"
                    size={PIP_LABEL_PX * upp}
                    color={nodeColor(side.fn)}
                    onTop
                    renderOrder={ORDER + 4}
                    position={[at[0] * upp, at[1] * upp, 0]}
                  />
                );
              });
          })}
          {focusTris.map((t) => {
            const v = focus.corner === 'right' ? t.right : t.angle;
            const p = map(v);
            const others = t.vertices.filter((q) => q !== v);
            if (focus.corner === 'right') {
              // A small square marking the right angle, along both legs.
              const m = 7;
              const u = others.map((q) => {
                const d = Math.hypot(q[0] - v[0], q[1] - v[1]) || 1;
                return [((q[0] - v[0]) / d) * m, ((q[1] - v[1]) / d) * m] as const;
              });
              const a: Pt = [p[0] + u[0]![0], p[1] + u[0]![1]];
              const b: Pt = [p[0] + u[1]![0], p[1] + u[1]![1]];
              const c: Pt = [a[0] + u[1]![0], a[1] + u[1]![1]];
              return (
                <group key={`corner-${t.id}`} userData={{ pipCorner: `${t.id}:right` }}>
                  <Bar a={s(a)} b={s(c)} px={2 * upp} color={PURPLE} order={ORDER + 3} />
                  <Bar a={s(b)} b={s(c)} px={2 * upp} color={PURPLE} order={ORDER + 3} />
                </group>
              );
            }
            if (focus.corner === 'angle') {
              const a0 = Math.atan2(others[0]![1] - v[1], others[0]![0] - v[0]);
              const a1 = Math.atan2(others[1]![1] - v[1], others[1]![0] - v[0]);
              const start = Math.min(a0, a1);
              const sweep = Math.abs(a1 - a0) > Math.PI ? 2 * Math.PI - Math.abs(a1 - a0) : Math.abs(a1 - a0);
              const r = 14;
              const mid = start + sweep / 2;
              return (
                <group key={`corner-${t.id}`} userData={{ pipCorner: `${t.id}:angle` }}>
                  <mesh position={[...s(p), 0] as [number, number, number]} renderOrder={ORDER + 3}>
                    <ringGeometry args={[(r - 1) * upp, (r + 1) * upp, 24, 1, start, sweep]} />
                    <meshBasicNodeMaterial color={PURPLE} {...ON_TOP} />
                  </mesh>
                  <Text3D
                    billboard={false}
                    text="θ"
                    font="mathItalic"
                    size={PIP_LABEL_PX * 0.9 * upp}
                    color={PURPLE}
                    onTop
                    renderOrder={ORDER + 4}
                    position={[(p[0] + Math.cos(mid) * (r + 9)) * upp, (p[1] + Math.sin(mid) * (r + 9)) * upp, 0]}
                  />
                </group>
              );
            }
            return null;
          })}
          {focusTris.flatMap((t) =>
            t.vertices.map((q, i) => (
              <mesh
                key={`dot-${t.id}-${i}`}
                position={[...s(map(q)), 0] as [number, number, number]}
                renderOrder={ORDER + 3}
              >
                <circleGeometry args={[3 * upp, 16]} />
                <meshBasicNodeMaterial color={INK} {...ON_TOP} />
              </mesh>
            )),
          )}
        </group>
      )}
    </group>
  );
}
