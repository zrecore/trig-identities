// Scenarios for the app reducer: lesson navigation, the playground's pick/op/undo/redo flow and its announcements,
// build-and-check, the quick-test quiz, and URL round-trips.
import { describe, expect, it } from 'vitest';
import { initialState, reduce, type Action, type AppState } from '../../../src/story/reducer.ts';
import { CHAPTERS, TOTAL_STEPS } from '../../../src/story/chapters.ts';
import { chainEquationText, explainChain } from '../../../src/story/explain.ts';
import { equationText } from '../../../src/domain/mathAst.ts';
import { verifyEquation } from '../../../src/domain/verify.ts';
import type { NodeId } from '../../../src/domain/hexagon.ts';
import { fromHash, toHash } from '../../../src/story/urlState.ts';
import { MAX_CHAIN_TERMS } from '../../../src/config/playground.ts';

/**
 * Applies actions in order.
 * @param actions - Actions.
 * @param start - Starting state.
 * @returns Final state.
 */
function run(actions: Action[], start: AppState = initialState(false)): AppState {
  return actions.reduce(reduce, start);
}

describe('GIVEN the lesson', () => {
  it('WHEN next is pressed through every step THEN it visits all steps in order and ends in the playground', () => {
    let s = initialState(false);
    const seen: string[] = [];
    for (let i = 0; i < TOTAL_STEPS; i++) {
      seen.push(CHAPTERS[s.chapter]!.steps[s.step]!.id);
      s = reduce(s, { type: 'next' });
    }
    expect(new Set(seen).size).toBe(TOTAL_STEPS);
    expect(s.mode).toBe('playground');
  });

  it('WHEN prev is pressed at the very start THEN nothing changes', () => {
    const s = initialState(false);
    expect(reduce(s, { type: 'prev' })).toBe(s);
  });

  it('WHEN jumping to chapter 02 THEN the announcement names it and step 1', () => {
    const s = run([{ type: 'goto', chapter: 2 }]);
    expect(s.announcement).toMatch(/^Chapter 02, Quotients, step 1 of \d+\./);
  });

  it('WHEN a quiz answer is given THEN tan is correct for sin × sec and cosec is not', () => {
    const quizChapter = CHAPTERS.findIndex((c) => c.title === 'Quick test');
    const wrong = run([
      { type: 'goto', chapter: quizChapter },
      { type: 'answer', node: 'cosec' },
    ]);
    expect(wrong.quiz['quiz-1']).toEqual({ picked: 'cosec', correct: false });
    const right = reduce(wrong, { type: 'answer', node: 'tan' });
    expect(right.quiz['quiz-1']).toEqual({ picked: 'tan', correct: true });
  });
});

describe('GIVEN the playground', () => {
  const open: Action = { type: 'playground', on: true };

  it('WHEN tan × cos is combined THEN the chain reads tan θ × cos θ = sin θ and is announced with the neighbours rule', () => {
    const s = run([open, { type: 'pick', node: 'tan' }, { type: 'op', op: 'mul' }, { type: 'pick', node: 'cos' }]);
    expect(chainEquationText(s.playground.chain!)).toBe('tan θ × cos θ = sin θ');
    expect(s.announcement).toBe('tangent theta times cosine theta equals sine theta, by the neighbours rule');
  });

  it('WHEN sin × cosec is combined THEN the announcement says it equals one by the reciprocal rule', () => {
    const s = run([open, { type: 'pick', node: 'sin' }, { type: 'op', op: 'mul' }, { type: 'pick', node: 'cosec' }]);
    expect(s.announcement).toBe('sine theta times cosecant theta equals one, by the reciprocal rule');
  });

  it('WHEN sin × sin is combined THEN the result is off the hexagon as sin²θ', () => {
    const s = run([open, { type: 'pick', node: 'sin' }, { type: 'pick', node: 'sin' }]);
    expect(chainEquationText(s.playground.chain!)).toBe('sin θ × sin θ = sin² θ');
  });

  it('WHEN undo then redo follow a combination THEN the chain goes back and forth exactly', () => {
    const combined = run([
      open,
      { type: 'pick', node: 'sin' },
      { type: 'op', op: 'div' },
      { type: 'pick', node: 'cos' },
    ]);
    const undone = reduce(combined, { type: 'undo' });
    expect(undone.playground.chain).toEqual({ first: 'sin', steps: [] });
    expect(reduce(undone, { type: 'redo' }).playground.chain).toEqual(combined.playground.chain);
  });

  it(`WHEN a chain reaches ${MAX_CHAIN_TERMS} terms THEN further picks are refused with a message`, () => {
    let s = run([open, { type: 'pick', node: 'sin' }]);
    for (let i = 1; i < MAX_CHAIN_TERMS; i++)
      s = run(
        [
          { type: 'op', op: 'mul' },
          { type: 'pick', node: 'cos' },
        ],
        s,
      );
    const before = s.playground.chain;
    s = run(
      [
        { type: 'op', op: 'mul' },
        { type: 'pick', node: 'cos' },
      ],
      s,
    );
    expect(s.playground.chain).toEqual(before);
    expect(s.announcement).toMatch(/at most/);
  });

  it('WHEN corners are tapped one after another THEN each multiplies by default, with nothing pressed in between', () => {
    const s = run([open, { type: 'pick', node: 'sin' }, { type: 'pick', node: 'sin' }, { type: 'pick', node: 'sec' }]);
    expect(chainEquationText(s.playground.chain!)).toBe('sin θ × sin θ × sec θ = sin θ tan θ');
  });

  it('WHEN ÷ is chosen THEN it stays chosen for every following tap until × is chosen again', () => {
    const s = run([
      open,
      { type: 'op', op: 'div' },
      { type: 'pick', node: 'sin' },
      { type: 'pick', node: 'cos' },
      { type: 'pick', node: 'tan' },
    ]);
    expect(s.playground.chain?.steps.map((x) => x.op)).toEqual(['div', 'div']);
    expect(s.playground.op).toBe('div');
  });

  it('WHEN sin × cos is checked against tan THEN the verdict is false with a counterexample', () => {
    const s = run([
      open,
      { type: 'pick', node: 'sin' },
      { type: 'op', op: 'mul' },
      { type: 'pick', node: 'cos' },
      { type: 'saveLeft' },
      { type: 'pick', node: 'tan' },
      { type: 'check' },
    ]);
    expect(s.playground.verdict?.verdict).toBe('false');
  });
});

describe('GIVEN shareable links', () => {
  it('WHEN a playground state is encoded and decoded THEN chain, mode and θ survive', () => {
    const s = run([
      { type: 'playground', on: true },
      { type: 'pick', node: 'sin' },
      { type: 'op', op: 'mul' },
      { type: 'pick', node: 'sec' },
    ]);
    const hash = toHash(s);
    expect(hash).toBe('v1/p/sin*sec/t30');
    const parsed = fromHash(`#${hash}`);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.mode).toBe('playground');
      expect(parsed.state.playground?.chain).toEqual(s.playground.chain);
      expect(parsed.state.theta).toBeCloseTo(s.theta, 12);
    }
  });

  it('WHEN a lesson position is encoded THEN it decodes to the same chapter and step', () => {
    const s = run([{ type: 'goto', chapter: 4, step: 2 }]);
    const parsed = fromHash(toHash(s));
    expect(parsed).toMatchObject({ ok: true, state: { mode: 'lesson', chapter: 4, step: 2 } });
  });

  it('WHEN the version or content is unknown THEN parsing fails with a clear message', () => {
    expect(fromHash('#v9/p/sin')).toEqual({ ok: false, error: 'Unsupported link version "v9".' });
    expect(fromHash('#v1/p/sin*bogus')).toMatchObject({ ok: false });
    expect(fromHash('#v1/l/99.0')).toMatchObject({ ok: false });
  });
});

describe('GIVEN sums in the playground', () => {
  const open: Action = { type: 'playground', on: true };

  it('WHEN 1 − sin is built THEN it shows its conjugate form and is announced with it', () => {
    const s = run([open, { type: 'pick', node: 'one' }, { type: 'op', op: 'sub' }, { type: 'pick', node: 'sin' }]);
    expect(chainEquationText(s.playground.chain!)).toBe('1 − sin θ = cos² θ / (1 + sin θ)');
    expect(s.announcement).toBe(
      'one minus sine theta equals cosine squared theta over one plus sine theta, which equals its conjugate form',
    );
  });

  it('WHEN sin + cos is built THEN no form is claimed: it stays as typed, with no equals sign', () => {
    const s = run([open, { type: 'op', op: 'add' }, { type: 'pick', node: 'sin' }, { type: 'pick', node: 'cos' }]);
    expect(chainEquationText(s.playground.chain!)).toBe('sin θ + cos θ');
    expect(s.announcement).toBe('sine theta plus cosine theta, a sum');
  });

  it('WHEN a sum collapses or uses a conjugate THEN the triangle behind it is reported for filling', () => {
    const collapse = run([
      open,
      { type: 'pick', node: 'one' },
      { type: 'op', op: 'sub' },
      { type: 'pick', node: 'sin' },
      { type: 'op', op: 'mul' },
      { type: 'pick', node: 'sin' },
    ]);
    expect(explainChain(collapse.playground.chain!, 0.5).triangle).toBe('sin-cos');
    const conj = run([open, { type: 'op', op: 'add' }, { type: 'pick', node: 'sec' }, { type: 'pick', node: 'tan' }]);
    expect(explainChain(conj.playground.chain!, 0.5).triangle).toBe('tan-one');
  });

  it('WHEN 1 − sin × sin is built THEN × binds first and it collapses to cos² θ by a Pythagorean triangle', () => {
    const s = run([
      open,
      { type: 'pick', node: 'one' },
      { type: 'op', op: 'sub' },
      { type: 'pick', node: 'sin' },
      { type: 'op', op: 'mul' },
      { type: 'pick', node: 'sin' },
    ]);
    expect(chainEquationText(s.playground.chain!)).toBe('1 − sin θ × sin θ = cos² θ');
    expect(s.announcement).toMatch(/by a Pythagorean triangle$/);
  });

  it('WHEN 1 + tan × tan is built THEN it equals sec² θ', () => {
    const s = run([
      open,
      { type: 'pick', node: 'one' },
      { type: 'op', op: 'add' },
      { type: 'pick', node: 'tan' },
      { type: 'op', op: 'mul' },
      { type: 'pick', node: 'tan' },
    ]);
    expect(chainEquationText(s.playground.chain!)).toBe('1 + tan θ × tan θ = sec² θ');
  });

  it('WHEN sin + sin is built THEN like terms combine to 2 sin θ', () => {
    const s = run([open, { type: 'op', op: 'add' }, { type: 'pick', node: 'sin' }, { type: 'pick', node: 'sin' }]);
    expect(chainEquationText(s.playground.chain!)).toBe('sin θ + sin θ = 2 sin θ');
  });

  it('WHEN 1 − sin × sin is checked against cos × cos THEN it is true (numerically, the Pythagorean identity)', () => {
    const s = run([
      open,
      { type: 'pick', node: 'one' },
      { type: 'op', op: 'sub' },
      { type: 'pick', node: 'sin' },
      { type: 'op', op: 'mul' },
      { type: 'pick', node: 'sin' },
      { type: 'saveLeft' },
      { type: 'pick', node: 'cos' },
      { type: 'pick', node: 'cos' },
      { type: 'check' },
    ]);
    expect(s.playground.verdict).toEqual({ verdict: 'true', basis: 'numeric' });
  });

  it('WHEN a sum is shared as a link THEN it round-trips', () => {
    const s = run([open, { type: 'pick', node: 'one' }, { type: 'op', op: 'sub' }, { type: 'pick', node: 'sin' }]);
    expect(toHash(s)).toBe('v1/p/1-sin/t30');
    expect(fromHash('#v1/p/1-sin/t30')).toMatchObject({
      ok: true,
      state: { playground: { chain: s.playground.chain } },
    });
  });
});

describe('GIVEN sums that do not collapse', () => {
  const open: Action = { type: 'playground', on: true };
  const build = (a: NodeId, op: 'add' | 'sub', b: NodeId) =>
    run([open, { type: 'op', op }, { type: 'pick', node: a }, { type: 'pick', node: b }]);

  it('WHEN 1 + sin is built THEN its conjugate form cos² θ / (1 − sin θ) is shown, with the product that proves it', () => {
    const s = build('one', 'add', 'sin');
    const e = explainChain(s.playground.chain!, 0.5);
    expect(equationText(e.equation)).toBe('1 + sin θ = cos² θ / (1 − sin θ)');
    expect(e.equivalents.map(equationText)).toEqual(['(1 + sin θ)(1 − sin θ) = cos² θ']);
    expect(e.rule).toBe('conjugate');
  });

  it('WHEN sec + tan and cosec − cot are built THEN they equal 1 over their conjugates', () => {
    expect(equationText(explainChain(build('sec', 'add', 'tan').playground.chain!, 0.5).equation)).toBe(
      'sec θ + tan θ = 1 / (sec θ − tan θ)',
    );
    expect(equationText(explainChain(build('cosec', 'sub', 'cot').playground.chain!, 0.5).equation)).toBe(
      'cosec θ − cot θ = 1 / (cosec θ + cot θ)',
    );
  });

  it('WHEN every two-corner sum and difference is built THEN any conjugate form shown is numerically true', () => {
    const nodes: NodeId[] = ['one', 'sin', 'cos', 'tan', 'cot', 'sec', 'cosec'];
    for (const a of nodes)
      for (const b of nodes)
        for (const op of ['add', 'sub'] as const) {
          if (a === b) continue;
          const e = explainChain(build(a, op, b).playground.chain!, 0.5);
          if (e.rule !== 'conjugate' || e.equation.rhs === null) continue;
          expect(verifyEquation(e.equation).verdict, equationText(e.equation)).toBe('true');
          for (const q of e.equivalents) expect(verifyEquation(q).verdict, equationText(q)).toBe('true');
        }
  });
});
