// Text that accompanies the hexagon in 3D: the chapter tag, the equation stack (with the "not in the formula
// booklet" callout and notes), the playground's numeric check and verdict, and the narration caption with its
// emphasized words in the accent color.

import { useMemo } from 'react';
import { Billboard } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { NARROW_CANVAS_PX } from '../config/hud.ts';
import { DIM_OPACITY, GREEN, INK, PURPLE, RED } from '../config/palette.ts';
import {
  CAPTION_GAP,
  CAPTION_Y,
  EQUATION_LINE_GAP,
  EQUATION_STACK_MAX,
  EQUATION_TOP_Y,
  EQUATION_TOP_Y_PLAYGROUND,
  TAG_Y,
} from '../config/scene.ts';
import { CAPTION_WRAP_WORLD, WORLD_FONT_SIZE } from '../config/typography.ts';
import { layoutEquation, textRun } from '../text/layout.ts';
import type { NarrationRun } from '../story/chapters.ts';
import type { View } from '../story/view.ts';
import { Text3D } from './Text3D.tsx';
import { useTextScale } from './textScale.ts';
import { formatValue } from '../domain/evaluate.ts';

/** A caption segment: text in one color at an x offset (em) on a line. */
interface CaptionSegment {
  readonly text: string;
  readonly emphasis: boolean;
  readonly x: number;
}

/**
 * Word-wraps narration runs into lines of colored segments at a maximum width.
 * @param runs - Narration runs.
 * @param maxEm - Line width in em.
 * @returns Lines of segments plus each line's width.
 */
export function wrapCaption(
  runs: readonly NarrationRun[],
  maxEm: number,
): { segments: CaptionSegment[]; width: number }[] {
  // Words keep whether whitespace preceded them, so "rule" + "." stays "rule." across a color change.
  const words: { text: string; emphasis: boolean; spaceBefore: boolean }[] = [];
  let pendingSpace = false;
  for (const r of runs) {
    for (const part of r.text.split(/(\s+)/)) {
      if (part.length === 0) continue;
      if (/^\s+$/.test(part)) {
        pendingSpace = true;
        continue;
      }
      words.push({ text: part, emphasis: r.emphasis ?? false, spaceBefore: pendingSpace });
      pendingSpace = false;
    }
  }
  const space = textRun(' ', 'ui').width;
  const lines: { segments: CaptionSegment[]; width: number }[] = [];
  let line: CaptionSegment[] = [];
  let x = 0;
  for (const w of words) {
    const width = textRun(w.text, 'ui').width;
    const gap = x > 0 && w.spaceBefore ? space : 0;
    if (x > 0 && x + gap + width > maxEm) {
      lines.push({ segments: line, width: x });
      line = [];
      x = 0;
    }
    const lead = x > 0 && w.spaceBefore ? space : 0;
    const last = line[line.length - 1];
    if (last && last.emphasis === w.emphasis) {
      line[line.length - 1] = { ...last, text: last.text + (lead > 0 ? ' ' : '') + w.text };
    } else {
      line.push({ text: w.text, emphasis: w.emphasis, x: x + lead });
    }
    x += lead + width;
  }
  if (line.length) lines.push({ segments: line, width: x });
  return lines;
}

/**
 * The narration caption, centered, wrapped, emphasis in the accent color.
 * @param props - Runs.
 * @returns Caption meshes.
 */
function Caption({ runs, y, scale }: { runs: readonly NarrationRun[]; y: number; scale: number }) {
  const size = WORLD_FONT_SIZE.caption * scale;
  // The wrap width is fixed in world units, so text grown for legibility wraps sooner instead of overflowing.
  const lines = useMemo(() => wrapCaption(runs, CAPTION_WRAP_WORLD / size), [runs, size]);
  const lineGap = size * 1.45;
  // One billboard for the whole caption so its colored segments stay on their lines while it faces the camera.
  return (
    <Billboard position={[0, y, 0]} name="caption">
      {lines.map((l, li) =>
        l.segments.map((s, si) => (
          <Text3D
            billboard={false}
            key={`${li}-${si}`}
            text={s.text}
            font="ui"
            size={size}
            anchor="left"
            color={s.emphasis ? PURPLE : INK}
            position={[(s.x - l.width / 2) * size, -li * lineGap, 0]}
          />
        )),
      )}
    </Billboard>
  );
}

/**
 * A thin rectangular outline (four bars) used for the booklet callout.
 * @param props - Center, size, color.
 * @returns The outline group.
 */
function Outline({ x, y, w, h, color }: { x: number; y: number; w: number; h: number; color: string }) {
  const t = 0.008;
  const bars: [number, number, number, number][] = [
    [x, y + h / 2, w, t],
    [x, y - h / 2, w, t],
    [x - w / 2, y, t, h],
    [x + w / 2, y, t, h],
  ];
  return (
    <group>
      {bars.map(([bx, by, bw, bh], i) => (
        <mesh key={i} position={[bx, by, 0]}>
          <planeGeometry args={[bw, bh]} />
          <meshBasicNodeMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Tag, equations, callouts and caption for the current view.
 * @param props - The view.
 * @returns The overlay group.
 */
export function Overlay({ view }: { view: View }) {
  const top = view.playground ? EQUATION_TOP_Y_PLAYGROUND : EQUATION_TOP_Y;
  // The playground's first lines matter most (the result, then its proof); a lesson's newest lines do.
  const eqs = view.playground ? view.equations.slice(0, EQUATION_STACK_MAX) : view.equations.slice(-EQUATION_STACK_MAX);
  const offset = view.playground ? 0 : view.equations.length - eqs.length;
  const scale = useTextScale();
  const narrow = useThree((st) => st.size.width) < NARROW_CANVAS_PX;
  const size = WORLD_FONT_SIZE.equation * scale;
  const lineGap = EQUATION_LINE_GAP * scale;
  const callout = view.bookletCallout.map((i) => i - offset).filter((i) => i >= 0 && i < eqs.length);
  const widest = eqs.reduce((w, q) => Math.max(w, layoutEquation(q).width), 0) * size;
  const pg = view.playground;
  return (
    <group name="overlay">
      {!narrow && (
        <Text3D
          text={view.tag}
          font="mono"
          size={WORLD_FONT_SIZE.tag * scale}
          color={PURPLE}
          anchor="left"
          position={[-1.9, TAG_Y, 0]}
          userData={{ tag: view.tag }}
        />
      )}
      {/* The equation block (lines, callout, note, verdict) faces the camera as one unit, anchored under the hexagon. */}
      <Billboard position={[0, top, 0]} name="equations">
        {eqs.map((q, i) => (
          <Text3D
            billboard={false}
            key={`eq-${i}-${JSON.stringify(q).length}`}
            equation={q}
            size={size}
            color={INK}
            opacity={i === eqs.length - 1 || callout.includes(i) ? 1 : DIM_OPACITY}
            position={[0, -i * lineGap, 0]}
          />
        ))}
        {callout.length > 0 && (
          <group>
            <Outline
              x={0}
              y={-((Math.min(...callout) + Math.max(...callout)) / 2) * lineGap}
              w={widest + 0.3}
              h={(Math.max(...callout) - Math.min(...callout) + 1) * lineGap}
              color={RED}
            />
            <Text3D
              billboard={false}
              text="NOT IN THE FORMULA BOOKLET"
              font="mono"
              size={WORLD_FONT_SIZE.tag * scale}
              color={RED}
              anchor="left"
              position={[-(widest + 0.3) / 2 + 0.04, -Math.min(...callout) * lineGap + lineGap / 2 + 0.05, 0]}
            />
          </group>
        )}
        {view.note && (
          <Text3D
            billboard={false}
            text={view.note}
            font="ui"
            size={WORLD_FONT_SIZE.caption * scale}
            color={PURPLE}
            position={[0, -eqs.length * lineGap, 0]}
          />
        )}
        {pg?.verdict && (
          <Text3D
            billboard={false}
            text={
              pg.verdict.verdict === 'true'
                ? 'True'
                : `False: at θ = ${formatValue((pg.verdict.theta * 180) / Math.PI)}°, left ${formatValue(pg.verdict.lhsValue)}, right ${formatValue(pg.verdict.rhsValue)}`
            }
            font="ui"
            size={WORLD_FONT_SIZE.caption * scale}
            color={pg.verdict.verdict === 'true' ? GREEN : RED}
            position={[0, -eqs.length * lineGap, 0]}
          />
        )}
      </Billboard>
      {!narrow && (
        <Caption
          runs={view.caption}
          scale={scale}
          y={Math.min(CAPTION_Y, top - Math.max(1, eqs.length) * lineGap - CAPTION_GAP)}
        />
      )}
    </group>
  );
}
