// A block of 3D text or math, drawn as merged glyph geometry with an unlit node material. Accepts plain text in a
// font role, an expression, or an equation; the geometry is rebuilt only when the content or size changes.

import { useEffect, useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import type { Equation, Expr } from '../domain/mathAst.ts';
import { anchorOffset, layoutEquation, layoutExpression, textRun, type Anchor, type Box } from '../text/layout.ts';
import { boxGeometry } from '../text/geometry.ts';
import type { FontRole } from '../text/fontData.ts';

/** What to draw: exactly one of text, expr or equation. */
export type TextContent =
  { readonly text: string; readonly font: FontRole } | { readonly expr: Expr } | { readonly equation: Equation };

/** Props of Text3D. */
export type Text3DProps = TextContent & {
  /** World units per em. */
  readonly size: number;
  /** CSS color string or hex number. */
  readonly color: string | number;
  /** Opacity 0–1 (dimmed labels in the video are about 0.35). */
  readonly opacity?: number;
  /** Horizontal anchor (default center). */
  readonly anchor?: Anchor;
  /**
   * Draw on top of other geometry (HUD labels, billboards). On-top text also joins the transparent pass, because
   * three sorts by renderOrder only within a pass and opaque meshes always draw before transparent ones.
   */
  readonly onTop?: boolean;
  /**
   * Face the camera while staying anchored at `position` (default true): labels read like a 2D overlay that follows
   * the 3D thing they label. Pass false inside a group that is already billboarded or camera-attached.
   */
  readonly billboard?: boolean;
} & Omit<ThreeElements['mesh'], 'children'>;

/**
 * Lays out the content into a box.
 * @param c - Content.
 * @returns The box.
 */
function layoutContent(c: TextContent): Box {
  if ('text' in c) return textRun(c.text, c.font);
  if ('expr' in c) return layoutExpression(c.expr);
  return layoutEquation(c.equation);
}

/**
 * Stable key for memoizing a layout (content identity by value).
 * @param c - Content.
 * @returns A string key.
 */
function contentKey(c: TextContent): string {
  if ('text' in c) return `t:${c.font}:${c.text}`;
  return JSON.stringify('expr' in c ? c.expr : c.equation);
}

/**
 * Renders 3D text. Extra props (position, rotation, userData, events) go to the mesh.
 * @param props - Content, size, color and mesh props.
 * @returns A mesh, or nothing for empty content.
 */
export function Text3D(props: Text3DProps) {
  const { size, color, opacity = 1, anchor = 'center', onTop = false, billboard = true, position, ...rest } = props;
  const content = props as TextContent;
  const key = contentKey(content);
  const meshProps = { ...rest } as Record<string, unknown>;
  delete meshProps['text'];
  delete meshProps['font'];
  delete meshProps['expr'];
  delete meshProps['equation'];
  delete meshProps['billboard'];

  const geometry = useMemo(() => {
    const box = layoutContent(content);
    const [dx, dy] = anchorOffset(box, anchor);
    return boxGeometry(box, size, dx, dy);
    // content is captured through its value key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, size, anchor]);

  useEffect(() => () => geometry?.dispose(), [geometry]);

  if (!geometry) return null;
  const mesh = (
    <mesh geometry={geometry} renderOrder={onTop ? 10 : 0} {...meshProps} {...(billboard ? {} : { position })}>
      <meshBasicNodeMaterial
        color={color}
        transparent={onTop || opacity < 1}
        opacity={opacity}
        depthTest={!onTop}
        depthWrite={!onTop}
        toneMapped={false}
      />
    </mesh>
  );
  return billboard ? <Billboard {...(position === undefined ? {} : { position })}>{mesh}</Billboard> : mesh;
}
