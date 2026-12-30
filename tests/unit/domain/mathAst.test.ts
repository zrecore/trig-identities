// Scenarios for the text and speech renderings of expressions (what tests compare and screen readers say).
import { describe, expect, it } from 'vitest';
import {
  eq,
  equationSpeech,
  equationText,
  fn,
  frac,
  group,
  mul,
  num,
  sum,
  superscript,
} from '../../../src/domain/mathAst.ts';
import { formatValue } from '../../../src/domain/evaluate.ts';

describe('GIVEN expressions', () => {
  it('WHEN a quotient is rendered THEN text and speech match the video wording', () => {
    const q = eq(fn('tan'), frac(fn('sin'), fn('cos')));
    expect(equationText(q)).toBe('tan θ = sin θ / cos θ');
    expect(equationSpeech(q)).toBe('tangent theta equals sine theta over cosine theta');
  });

  it('WHEN squares and the exam variable are rendered THEN superscripts and x appear', () => {
    const q = eq(sum([fn('tan', 2, 'x'), fn('sec', 1, 'x')]), num(1));
    expect(equationText(q)).toBe('tan² x + sec x = 1');
    expect(equationSpeech(q)).toBe('tangent squared x plus secant x equals one');
  });

  it('WHEN a grouped difference is rendered THEN it is parenthesized', () => {
    expect(equationText(eq(sum([group(sum([fn('sec', 2, 'x'), [-1, num(1)]])), fn('sec', 1, 'x')]), num(1)))).toBe(
      '(sec² x − 1) + sec x = 1',
    );
  });

  it('WHEN an explicit product is rendered THEN × separates factors', () => {
    expect(equationText(eq(mul([fn('sin'), fn('cosec')]), num(1)))).toBe('sin θ × cosec θ = 1');
  });

  it('WHEN negative powers are superscripted THEN the minus is a superscript too', () => {
    expect(superscript(-1)).toBe('⁻¹');
  });
});

describe('GIVEN displayed values', () => {
  it('WHEN a value, a pole and negative zero are formatted THEN they read 0.577, undefined and 0.000', () => {
    expect(formatValue(Math.tan(Math.PI / 6))).toBe('0.577');
    expect(formatValue(undefined)).toBe('undefined');
    expect(formatValue(-0.0001)).toBe('0.000');
  });
});
