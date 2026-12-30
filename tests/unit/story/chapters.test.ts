// Scenarios for the lesson content: every equation shown in any lesson step is a true identity, every step has
// narration, and the chapters match the video's seven-part structure.
import { describe, expect, it } from 'vitest';
import { CHAPTERS, narrationText } from '../../../src/story/chapters.ts';
import { eq, equationText, sum } from '../../../src/domain/mathAst.ts';
import { isTrueEquation } from '../../../src/story/view.ts';
import { combine } from '../../../src/domain/combine.ts';

/**
 * Whether an expression tree contains the "?" placeholder.
 * @param e - Any value from the tree.
 * @returns True if a placeholder is present.
 */
function hasUnknown(e: unknown): boolean {
  return JSON.stringify(e).includes('"unknown"');
}

describe('GIVEN the chapters', () => {
  it('WHEN listed THEN they are 00 to 06 with the video’s topics', () => {
    expect(CHAPTERS.map((c) => `${c.number} ${c.title}`)).toEqual([
      '00 Set up',
      '01 Reciprocals',
      '02 Quotients',
      '03 Products',
      '04 Pythagorean',
      '05 In the exam',
      '06 Quick test',
    ]);
  });

  for (const c of CHAPTERS) {
    for (const s of c.steps) {
      it(`WHEN step ${c.number}/${s.id} is shown THEN it has narration and its equations are ${s.solving ? 'equivalent solving lines' : 'true identities'}`, () => {
        expect(narrationText(s).length).toBeGreaterThan(10);
        const qs = (s.equations ?? []).filter((q) => !hasUnknown(q));
        if (s.solving) {
          // Each line's (lhs − rhs) must equal the first line's: the same equation, rewritten.
          const first = qs[0]!;
          for (const q of qs.slice(1)) {
            const same = eq(sum([first.lhs, [-1, first.rhs!]]), sum([q.lhs, [-1, q.rhs!]]));
            expect(isTrueEquation(same), `${equationText(first)} ⇔ ${equationText(q)}`).toBe(true);
          }
        } else {
          for (const q of qs) expect(isTrueEquation(q), equationText(q)).toBe(true);
        }
      });
    }
  }

  it('WHEN the quiz steps are answered by the engine THEN each has a hexagon answer', () => {
    for (const c of CHAPTERS)
      for (const s of c.steps) if (s.quiz) expect(combine(s.quiz.left, s.quiz.op, s.quiz.right).node).not.toBeNull();
  });
});
