// Seeded quiz questions for the quick test and the playground: "a × b = ?", "a ÷ b = ?" and "which two corners
// make X?". The same seed always yields the same questions, so tests are deterministic and a shared link replays.

import { combine, waysToMake, type Combination, type Op } from './combine.ts';
import { RING, type NodeId } from './hexagon.ts';

/**
 * A small fast PRNG (mulberry32). Deterministic for a given 32-bit seed.
 * @param seed - Any integer seed.
 * @returns A function returning floats in [0, 1).
 */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A question asking for the result of one combination. */
export interface ResultQuestion {
  readonly kind: 'result';
  /** The combination being asked about; its `node` is the answer. */
  readonly combination: Combination;
}

/** A question asking which pairs make a target. */
export interface MakeQuestion {
  readonly kind: 'make';
  /** The target node. */
  readonly target: NodeId;
  /** Every valid single-step way to make it. */
  readonly answers: readonly Combination[];
}

/** Any challenge question. */
export type Question = ResultQuestion | MakeQuestion;

/**
 * Picks an element uniformly.
 * @param items - Non-empty list.
 * @param random - PRNG.
 * @returns One element.
 * @throws {Error} If the list is empty.
 */
function pick<T>(items: readonly T[], random: () => number): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('pick from an empty list');
  return item;
}

/**
 * Every single-step combination of two corners that lands on the hexagon by a named rule (product, quotient or
 * reciprocal), i.e. the questions the hexagon answers.
 * @returns Candidate combinations.
 */
export function answerableCombinations(): readonly Combination[] {
  const out: Combination[] = [];
  for (const a of RING) {
    for (const b of RING) {
      for (const op of ['mul', 'div'] as Op[]) {
        const c = combine(a, op, b);
        if (c.rule === 'product' || c.rule === 'quotient' || c.rule === 'reciprocal') out.push(c);
      }
    }
  }
  return out;
}

/**
 * Generates `count` questions from a seed, alternating mostly result questions with occasional "make" questions.
 * @param seed - Integer seed.
 * @param count - Number of questions.
 * @returns The questions.
 */
export function generateQuestions(seed: number, count: number): readonly Question[] {
  const random = seededRandom(seed);
  const pool = answerableCombinations();
  const corners = RING;
  const out: Question[] = [];
  for (let i = 0; i < count; i++) {
    // One in four questions asks the reverse ("which two make X?"); the ratio is a teaching choice.
    if (random() < 0.25) {
      const target = pick(corners, random);
      out.push({ kind: 'make', target, answers: waysToMake(target, corners) });
    } else {
      out.push({ kind: 'result', combination: pick(pool, random) });
    }
  }
  return out;
}
