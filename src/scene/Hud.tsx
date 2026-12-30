// The 3D controls: Back/Next, chapter chips, Play, Reset view, Values, and in the playground the ×/÷ operators,
// Undo and Clear, plus the θ dial. They hang off the camera so they stay put while the scene orbits, are sized in CSS
// pixels (44 px targets), and show a focus ring whenever their DOM mirror control has keyboard focus.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal, useThree, type ThreeEvent } from '@react-three/fiber';
import { ShapeGeometry, Vector3, type PerspectiveCamera } from 'three/webgpu';
import {
  CONTROL_GAP_PX,
  CONTROL_HEIGHT_PX,
  CONTROL_RADIUS_PX,
  DIAL_RADIUS_PX,
  EDGE_MARGIN_PX,
  FOCUS_RING_PX,
  HUD_DEPTH,
  PIP_MAX_PX,
  PIP_MIN_PX,
  PIP_SIZE_SHARE,
  PIP_TITLE_PX,
  PIP_PAD_PX,
} from '../config/hud.ts';
import { THETA_MAX_DEG } from '../config/playground.ts';
import { BACKGROUND, INK, PURPLE } from '../config/palette.ts';
import { CHAPTERS } from '../story/chapters.ts';
import { useStore } from '../story/store.ts';
import type { View } from '../story/view.ts';
import { roundedRect } from './geometry.ts';
import { unitsPerPixel } from './cameraFit.ts';
import { Text3D } from './Text3D.tsx';
import { layoutRow } from './hudLayout.ts';
import { TrianglePip } from './TrianglePip.tsx';

/** Raised control fill (slightly lighter than the background). */
const CONTROL_FILL = '#1a2133';
/** Control outline. */
const CONTROL_EDGE = '#3a4560';

/** Render order that keeps the HUD above the scene. */
const HUD_ORDER = 20;

/** Props of a 3D button. */
interface Button3DProps {
  /** Id shared with its DOM mirror control (focus sync and tests). */
  readonly id: string;
  readonly label: string;
  /** Center in px from the HUD center (x right, y up). */
  readonly x: number;
  readonly y: number;
  readonly upp: number;
  /** Width and label font size (px), from the row layout. */
  readonly width: number;
  readonly font: number;
  readonly active?: boolean;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}

/**
 * A rounded 3D button with a text label.
 * @param props - Button props.
 * @returns The button group.
 */
function Button3D({ id, label, x, y, upp, width, font, active = false, disabled = false, onPress }: Button3DProps) {
  const focused = useStore((s) => s.focusId === id);
  const [hover, setHover] = useState(false);
  const w = width;
  const h = CONTROL_HEIGHT_PX;
  const geo = useMemo(() => new ShapeGeometry(roundedRect(w * upp, h * upp, CONTROL_RADIUS_PX * upp), 6), [w, h, upp]);
  const ring = useMemo(
    () =>
      new ShapeGeometry(
        roundedRect(
          (w + 4 * FOCUS_RING_PX) * upp,
          (h + 4 * FOCUS_RING_PX) * upp,
          (CONTROL_RADIUS_PX + 2 * FOCUS_RING_PX) * upp,
        ),
        6,
      ),
    [w, h, upp],
  );
  const border = useMemo(
    () => new ShapeGeometry(roundedRect((w + 2) * upp, (h + 2) * upp, (CONTROL_RADIUS_PX + 1) * upp), 6),
    [w, h, upp],
  );
  useEffect(() => () => [geo, ring, border].forEach((g) => g.dispose()), [geo, ring, border]);
  const press = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!disabled) onPress();
  };
  const fill = active ? PURPLE : hover && !disabled ? '#252e46' : CONTROL_FILL;
  return (
    <group position={[x * upp, y * upp, 0]} userData={{ control: id, label, active, disabled }}>
      {focused && (
        <mesh geometry={ring} renderOrder={HUD_ORDER} position={[0, 0, -0.0003]}>
          <meshBasicNodeMaterial color={PURPLE} depthTest={false} depthWrite={false} transparent toneMapped={false} />
        </mesh>
      )}
      {focused && (
        <mesh geometry={border} renderOrder={HUD_ORDER} position={[0, 0, -0.0002]} scale={[1.01, 1.04, 1]}>
          <meshBasicNodeMaterial
            color={BACKGROUND}
            depthTest={false}
            depthWrite={false}
            transparent
            toneMapped={false}
          />
        </mesh>
      )}
      <mesh geometry={border} renderOrder={HUD_ORDER} position={[0, 0, -0.0001]}>
        <meshBasicNodeMaterial
          color={CONTROL_EDGE}
          depthTest={false}
          depthWrite={false}
          transparent
          toneMapped={false}
        />
      </mesh>
      <mesh
        geometry={geo}
        renderOrder={HUD_ORDER}
        onClick={press}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          if (!disabled) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
      >
        <meshBasicNodeMaterial
          color={fill}
          depthTest={false}
          depthWrite={false}
          transparent
          opacity={disabled ? 0.5 : 1}
          toneMapped={false}
        />
      </mesh>
      <Text3D
        billboard={false}
        text={label}
        font="ui"
        size={font * upp}
        color={active ? BACKGROUND : INK}
        opacity={disabled ? 0.5 : 1}
        onTop
        renderOrder={HUD_ORDER + 1}
        position={[0, 0, 0.0001]}
      />
    </group>
  );
}

/** A row of buttons, centered at y, shrunk (down to a minimum) to fit the available width. */
interface RowItem {
  readonly id: string;
  readonly label: string;
  readonly onPress: () => void;
  readonly active?: boolean;
  readonly disabled?: boolean;
}

/**
 * Lays out a centered row of buttons.
 * @param props - Items, vertical position, available width, units per pixel.
 * @returns Buttons.
 */
function Row({
  items,
  y,
  widthPx,
  upp,
  align = 'center',
}: {
  items: readonly RowItem[];
  y: number;
  widthPx: number;
  upp: number;
  align?: 'center' | 'right';
}) {
  const row = layoutRow(
    items.map((it) => it.label),
    widthPx - 2 * EDGE_MARGIN_PX,
  );
  const start = align === 'center' ? -row.total / 2 : widthPx / 2 - EDGE_MARGIN_PX - row.total;
  return (
    <>
      {items.map((it, i) => (
        <Button3D
          key={it.id}
          {...it}
          x={start + row.centers[i]!}
          y={y}
          upp={upp}
          width={row.widths[i]!}
          font={row.font}
        />
      ))}
    </>
  );
}

/**
 * The θ dial: a ring with a knob; dragging around it sets θ. Shows "θ = 30°" in the middle.
 * @param props - Position (px) and units per pixel.
 * @returns The dial group.
 */
function ThetaDial({ x, y, upp }: { x: number; y: number; upp: number }) {
  const theta = useStore((s) => s.theta);
  const dispatch = useStore((s) => s.dispatch);
  const focused = useStore((s) => s.focusId === 'theta');
  const camera = useThree((s) => s.camera);
  const dragging = useRef(false);
  const r = DIAL_RADIUS_PX * upp;
  const deg = Math.round((theta * 180) / Math.PI) % THETA_MAX_DEG;
  const setFromEvent = (e: ThreeEvent<PointerEvent>) => {
    const local = camera.worldToLocal(new Vector3().copy(e.point));
    const a = Math.atan2(local.y - y * upp, local.x - x * upp);
    dispatch({ type: 'theta', value: (a + 2 * Math.PI) % (2 * Math.PI) });
  };
  return (
    <group position={[x * upp, y * upp, 0]} userData={{ control: 'theta', degrees: deg }}>
      <mesh
        renderOrder={HUD_ORDER}
        onPointerDown={(e) => {
          e.stopPropagation();
          dragging.current = true;
          (e.target as Element | null)?.setPointerCapture(e.pointerId);
          setFromEvent(e);
        }}
        onPointerMove={(e) => {
          if (dragging.current) setFromEvent(e);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
      >
        <ringGeometry args={[r * 0.62, r, 64]} />
        <meshBasicNodeMaterial
          color={CONTROL_FILL}
          depthTest={false}
          depthWrite={false}
          transparent
          toneMapped={false}
        />
      </mesh>
      <mesh renderOrder={HUD_ORDER} position={[0, 0, 0.0001]}>
        <ringGeometry args={[r * 0.97, r * (focused ? 1.12 : 1.02), 64]} />
        <meshBasicNodeMaterial
          color={focused ? PURPLE : '#3a4560'}
          depthTest={false}
          depthWrite={false}
          transparent
          toneMapped={false}
        />
      </mesh>
      <mesh renderOrder={HUD_ORDER + 1} position={[Math.cos(theta) * r * 0.81, Math.sin(theta) * r * 0.81, 0.0002]}>
        <circleGeometry args={[r * 0.15, 24]} />
        <meshBasicNodeMaterial color={PURPLE} depthTest={false} depthWrite={false} transparent toneMapped={false} />
      </mesh>
      <Text3D
        billboard={false}
        text={`θ = ${deg}°`}
        font="ui"
        size={12 * upp}
        color={INK}
        onTop
        renderOrder={HUD_ORDER + 1}
        position={[0, 0, 0.0002]}
      />
    </group>
  );
}

/**
 * Children placed on the HUD plane in front of the camera.
 * @param props - Children.
 * @returns A portal into the camera.
 */
function CameraAttached({ children }: { children: ReactNode }) {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.add(camera);
    return () => {
      scene.remove(camera);
    };
  }, [scene, camera]);
  return createPortal(<group position={[0, 0, -HUD_DEPTH]}>{children}</group>, camera);
}

/**
 * The HUD for a view.
 * @param props - The view.
 * @returns The HUD.
 */
export function Hud({ view }: { view: View }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const dispatch = useStore((s) => s.dispatch);
  const valueMode = useStore((s) => s.valueMode);
  const upp = unitsPerPixel(camera.fov, HUD_DEPTH, size.height);
  const halfW = size.width / 2;
  const halfH = size.height / 2;
  const rowY = (fromTop: boolean, index = 0) =>
    (fromTop ? halfH : -halfH) +
    (fromTop ? -1 : 1) * (EDGE_MARGIN_PX + CONTROL_HEIGHT_PX / 2 + index * (CONTROL_HEIGHT_PX + CONTROL_GAP_PX));

  const chips: RowItem[] = [
    ...CHAPTERS.map((c, i) => ({
      id: `chip-${c.number}`,
      label: c.number,
      active: view.mode === 'lesson' && view.position.chapter === i,
      onPress: () => dispatch({ type: 'goto', chapter: i }),
    })),
    {
      id: 'chip-play',
      label: 'Play',
      active: view.mode === 'playground',
      onPress: () => dispatch({ type: 'playground', on: true }),
    },
  ];
  const animating = useStore((s) => s.animating);
  const tools: RowItem[] = [
    {
      id: 'animate',
      label: animating ? 'Pause' : 'Play',
      active: false,
      onPress: () => dispatch({ type: 'animate', on: !animating }),
    },
    {
      id: 'values',
      label: 'Values',
      active: valueMode,
      onPress: () => dispatch({ type: 'valueMode', on: !valueMode }),
    },
    { id: 'reset-view', label: 'Reset view', onPress: () => dispatch({ type: 'camera', pose: 'reset' }) },
  ];
  const lessonBar: RowItem[] = [
    {
      id: 'back',
      label: 'Back',
      disabled: view.position.chapter === 0 && view.position.step === 0,
      onPress: () => dispatch({ type: 'prev' }),
    },
    {
      id: 'step',
      label: `${view.position.step + 1} / ${view.position.steps}`,
      disabled: true,
      onPress: () => undefined,
    },
    { id: 'next', label: 'Next', onPress: () => dispatch({ type: 'next' }) },
  ];
  const pg = view.playground;
  const playBar: RowItem[] = pg
    ? [
        { id: 'op-mul', label: '×', active: pg.op === 'mul', onPress: () => dispatch({ type: 'op', op: 'mul' }) },
        { id: 'op-div', label: '÷', active: pg.op === 'div', onPress: () => dispatch({ type: 'op', op: 'div' }) },
        { id: 'op-add', label: '+', active: pg.op === 'add', onPress: () => dispatch({ type: 'op', op: 'add' }) },
        { id: 'op-sub', label: '−', active: pg.op === 'sub', onPress: () => dispatch({ type: 'op', op: 'sub' }) },
        { id: 'undo', label: 'Undo', onPress: () => dispatch({ type: 'undo' }) },
        { id: 'clear', label: 'Clear', onPress: () => dispatch({ type: 'clear' }) },
        { id: 'lesson', label: 'Lesson', onPress: () => dispatch({ type: 'prev' }) },
      ]
    : [];
  const showDial = valueMode || view.mode === 'playground';
  const pipOpen = useStore((s) => s.pipOpen);
  const pipSize = Math.round(
    Math.min(PIP_MAX_PX, Math.max(PIP_MIN_PX, Math.min(size.width, size.height) * PIP_SIZE_SHARE)),
  );
  const pipHeight = pipOpen ? pipSize + PIP_TITLE_PX + PIP_PAD_PX : PIP_TITLE_PX + 2 * PIP_PAD_PX;
  const pipX = halfW - EDGE_MARGIN_PX - pipSize / 2;
  // Top-right, under the tool row: the bottom-right stays free for the playground's Pythagorean tiles.
  const pipY = halfH - EDGE_MARGIN_PX - 2 * CONTROL_HEIGHT_PX - 2 * CONTROL_GAP_PX - pipHeight / 2;

  return (
    <CameraAttached>
      <Row items={chips} y={rowY(true)} widthPx={size.width} upp={upp} />
      <Row items={tools} y={rowY(true, 1)} widthPx={size.width} upp={upp} align="right" />
      <Row items={view.mode === 'playground' ? playBar : lessonBar} y={rowY(false)} widthPx={size.width} upp={upp} />
      <TrianglePip x={pipX} y={pipY} size={pipSize} upp={upp} focus={view.focus} />
      {showDial && (
        <ThetaDial x={-halfW + EDGE_MARGIN_PX + DIAL_RADIUS_PX} y={rowY(false, 1) + CONTROL_HEIGHT_PX / 2} upp={upp} />
      )}
    </CameraAttached>
  );
}
