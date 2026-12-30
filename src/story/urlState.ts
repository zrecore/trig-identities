// Encodes the shareable part of the state in the URL hash, e.g. "#v1/p/sin*sec/t30" (playground, chain, θ = 30°)
// or "#v1/l/2.1/t30" (lesson chapter 2 step 1). Versioned: an unknown version is reported, never guessed at.

import type { Chain, ChainStep } from '../domain/combine.ts';
import { isCorner, type NodeId } from '../domain/hexagon.ts';
import { CHAPTERS } from './chapters.ts';
import type { AppState } from './reducer.ts';

/** Current schema version. */
export const URL_STATE_VERSION = 'v1';

/** Degrees per radian. */
const DEG = 180 / Math.PI;

/**
 * Node token in the hash ("1" for the center).
 * @param n - Node.
 * @returns Token.
 */
function nodeToken(n: NodeId): string {
  return n === 'one' ? '1' : n;
}

/**
 * Parses a node token.
 * @param t - Token.
 * @returns Node, or null if unknown.
 */
function parseNode(t: string): NodeId | null {
  if (t === '1') return 'one';
  return isCorner(t) ? t : null;
}

/** Operator characters in links (* × / ÷ + −). */
const OP_TOKEN = { mul: '*', div: '/', add: '+', sub: '-' } as const;
const TOKEN_OP: Readonly<Record<string, keyof typeof OP_TOKEN>> = { '*': 'mul', '/': 'div', '+': 'add', '-': 'sub' };

/**
 * Serializes a chain as "1-sin*sin" (* multiply, / divide, + add, - subtract).
 * @param c - Chain.
 * @returns Token string.
 */
export function chainToken(c: Chain): string {
  return nodeToken(c.first) + c.steps.map((s) => OP_TOKEN[s.op] + nodeToken(s.node)).join('');
}

/**
 * Parses a chain token.
 * @param t - Token string.
 * @returns The chain, or null if malformed.
 */
export function parseChain(t: string): Chain | null {
  const parts = t.split(/([*/+-])/);
  const first = parseNode(parts[0] ?? '');
  if (!first) return null;
  const steps: ChainStep[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const node = parseNode(parts[i + 1] ?? '');
    if (!node) return null;
    const op = TOKEN_OP[parts[i] ?? ''];
    if (!op) return null;
    steps.push({ op, node });
  }
  return { first, steps };
}

/**
 * The hash for a state.
 * @param s - State.
 * @returns Hash without the leading '#'.
 */
export function toHash(s: AppState): string {
  const theta = `t${Math.round(s.theta * DEG)}`;
  if (s.mode === 'playground') {
    const chain = s.playground.chain ? chainToken(s.playground.chain) : '-';
    return [URL_STATE_VERSION, 'p', chain, theta].join('/');
  }
  return [URL_STATE_VERSION, 'l', `${s.chapter}.${s.step}`, theta].join('/');
}

/** Result of parsing a hash. */
export type ParsedHash =
  { readonly ok: true; readonly state: Partial<AppState> } | { readonly ok: false; readonly error: string };

/**
 * Parses a hash into a partial state to restore.
 * @param hash - Hash with or without '#'.
 * @returns The partial state, or an error naming what is wrong (empty hashes are ok and restore nothing).
 */
export function fromHash(hash: string): ParsedHash {
  const h = hash.replace(/^#/, '');
  if (h === '') return { ok: true, state: {} };
  const [version, mode, body, thetaPart] = h.split('/');
  if (version !== URL_STATE_VERSION) return { ok: false, error: `Unsupported link version "${version ?? ''}".` };
  const theta = thetaPart && /^t-?\d+$/.test(thetaPart) ? Number(thetaPart.slice(1)) / DEG : undefined;
  const withTheta = theta === undefined ? {} : { theta };
  if (mode === 'p') {
    if (body === undefined || body === '-') return { ok: true, state: { mode: 'playground', ...withTheta } };
    const chain = parseChain(body);
    if (!chain) return { ok: false, error: `Could not read the playground chain "${body}".` };
    return {
      ok: true,
      state: {
        mode: 'playground',
        ...withTheta,
        playground: { chain, op: 'mul', past: [], future: [], triangle: null, buildLeft: null, verdict: null },
      },
    };
  }
  if (mode === 'l') {
    const m = /^(\d+)\.(\d+)$/.exec(body ?? '');
    const chapter = m ? Number(m[1]) : NaN;
    const step = m ? Number(m[2]) : NaN;
    const c = CHAPTERS[chapter];
    if (!c || !(step >= 0 && step < c.steps.length)) return { ok: false, error: `No lesson step "${body ?? ''}".` };
    return { ok: true, state: { mode: 'lesson', chapter, step, ...withTheta } };
  }
  return { ok: false, error: `Unknown mode "${mode ?? ''}".` };
}
