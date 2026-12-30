// The DOM mirror: every 3D control and every piece of on-canvas information has an accessible Spectrum
// counterpart here (chapter picker, step buttons, narration, equations, quiz answers, playground corners/operators/
// undo/build-and-check, θ slider, value mode, reset view, reduced motion). Focusing a control lights the matching 3D
// control's focus ring.

import { useMemo } from 'react';
import {
  ActionButton,
  ActionButtonGroup,
  Button,
  Content,
  Heading,
  InlineAlert,
  Picker,
  PickerItem,
  SegmentedControl,
  SegmentedControlItem,
  Slider,
  Switch,
  Text,
} from '@react-spectrum/s2';
import { RING, TRIANGLES, type NodeId } from '../domain/hexagon.ts';
import { formatValue } from '../domain/evaluate.ts';
import { describeFocus } from '../domain/rightTriangle.ts';
import { equationText } from '../domain/mathAst.ts';
import { THETA_MAX_DEG, THETA_MIN_DEG, THETA_STEP_DEG } from '../config/playground.ts';
import { CHAPTERS } from '../story/chapters.ts';
import { useStore } from '../story/store.ts';
import { deriveView, equationSpeeches, equationTexts, nodeValues } from '../story/view.ts';
import type { Action } from '../story/reducer.ts';

/** Degrees per radian. */
const DEG = 180 / Math.PI;

/**
 * Focus handlers that mirror DOM focus onto the 3D control with the same id.
 * @param id - Control id shared with the HUD.
 * @param dispatch - Store dispatch.
 * @returns onFocus/onBlur props.
 */
function mirror(id: string, dispatch: (a: Action) => void) {
  return { onFocus: () => dispatch({ type: 'focus', id }), onBlur: () => dispatch({ type: 'focus', id: null }) };
}

/**
 * Display name of a node in buttons.
 * @param n - Node.
 * @returns "1" for the center, else the corner name.
 */
function nodeName(n: NodeId): string {
  return n === 'one' ? '1' : n;
}

/**
 * The control panel.
 * @returns The panel.
 */
export function ControlPanel() {
  const state = useStore();
  const { dispatch } = state;
  const view = useMemo(() => deriveView(state), [state]);
  const texts = equationTexts(view);
  const speeches = equationSpeeches(view);
  const values = nodeValues(state.theta);
  const pg = view.playground;
  const degrees = Math.round(state.theta * DEG) % THETA_MAX_DEG;

  return (
    <div className="panel" id="controls" aria-label="Lesson controls">
      <section aria-labelledby="lesson-heading">
        <h2 id="lesson-heading" className="visually-hidden">
          Lesson
        </h2>
        <div className="row">
          <Picker
            label="Chapter"
            value={view.mode === 'lesson' ? String(view.position.chapter) : 'play'}
            onChange={(key) => {
              if (key === 'play') dispatch({ type: 'playground', on: true });
              else if (key !== null) dispatch({ type: 'goto', chapter: Number(key) });
            }}
            {...mirror(`chip-${CHAPTERS[view.position.chapter]?.number ?? 'play'}`, dispatch)}
          >
            {[
              ...CHAPTERS.map((c, i) => (
                <PickerItem key={c.number} id={String(i)}>
                  {`${c.number} ${c.title}`}
                </PickerItem>
              )),
              <PickerItem key="play" id="play">
                Playground
              </PickerItem>,
            ]}
          </Picker>
        </div>
        <div className="row">
          <Button
            variant="secondary"
            onPress={() => dispatch({ type: 'prev' })}
            isDisabled={view.mode === 'lesson' && view.position.chapter === 0 && view.position.step === 0}
            {...mirror('back', dispatch)}
          >
            Back
          </Button>
          {view.mode === 'lesson' && <Text>{`Step ${view.position.step + 1} of ${view.position.steps}`}</Text>}
          {view.mode === 'lesson' && (
            <Button variant="accent" onPress={() => dispatch({ type: 'next' })} {...mirror('next', dispatch)}>
              Next
            </Button>
          )}
        </div>
        <p className="narration" data-testid="narration">
          {view.caption.map((r, i) => (r.emphasis ? <em key={i}>{r.text}</em> : <span key={i}>{r.text}</span>))}
        </p>
        {texts.length > 0 && (
          <ol className="equations" aria-label="Equations on screen" data-testid="equations">
            {texts.map((t, i) => (
              <li key={`${i}-${t}`} aria-label={speeches[i]}>
                {t}
              </li>
            ))}
          </ol>
        )}
        {view.quiz && (
          <div role="group" aria-label="Answer: pick a corner">
            <ActionButtonGroup aria-label="Answer choices">
              {RING.map((c) => (
                <ActionButton
                  key={c}
                  onPress={() => dispatch({ type: 'answer', node: c })}
                  aria-pressed={view.quiz?.picked === c}
                >
                  {c}
                </ActionButton>
              ))}
            </ActionButtonGroup>
            {view.quiz.correct !== null && (
              <InlineAlert variant={view.quiz.correct ? 'positive' : 'notice'}>
                <Heading>{view.quiz.correct ? 'Correct' : 'Not quite'}</Heading>
                <Content>
                  {view.quiz.correct
                    ? 'That is what the hexagon says.'
                    : 'Look at where the two corners sit on the hexagon and try again.'}
                </Content>
              </InlineAlert>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="play-heading">
        <h2 id="play-heading" style={{ font: 'inherit', fontWeight: 700, margin: 0, color: 'var(--ink)' }}>
          Playground
        </h2>
        {view.mode !== 'playground' ? (
          <Button
            variant="secondary"
            onPress={() => dispatch({ type: 'playground', on: true })}
            {...mirror('chip-play', dispatch)}
          >
            Open the playground
          </Button>
        ) : (
          <>
            <div role="group" aria-label="Corners: each one you press is combined with the current operator">
              <ActionButtonGroup aria-label="Corners">
                {[...RING, 'one' as const].map((n) => (
                  <ActionButton
                    key={n}
                    onPress={() => dispatch({ type: 'pick', node: n })}
                    aria-pressed={pg?.selected === n}
                    aria-label={`${nodeName(n)}, value ${values[n].speech}`}
                  >
                    {nodeName(n)}
                  </ActionButton>
                ))}
              </ActionButtonGroup>
            </div>
            <SegmentedControl
              aria-label="Operator"
              selectedKey={pg?.op ?? 'mul'}
              onSelectionChange={(key) =>
                dispatch({ type: 'op', op: key === 'div' || key === 'add' || key === 'sub' ? key : 'mul' })
              }
            >
              <SegmentedControlItem id="mul" aria-label="× times" {...mirror('op-mul', dispatch)}>
                ×
              </SegmentedControlItem>
              <SegmentedControlItem id="div" aria-label="÷ divide" {...mirror('op-div', dispatch)}>
                ÷
              </SegmentedControlItem>
              <SegmentedControlItem id="add" aria-label="+ plus" {...mirror('op-add', dispatch)}>
                +
              </SegmentedControlItem>
              <SegmentedControlItem id="sub" aria-label="− minus" {...mirror('op-sub', dispatch)}>
                −
              </SegmentedControlItem>
            </SegmentedControl>
            <div className="row">
              <ActionButton onPress={() => dispatch({ type: 'undo' })} {...mirror('undo', dispatch)}>
                Undo
              </ActionButton>
              <ActionButton onPress={() => dispatch({ type: 'redo' })}>Redo</ActionButton>
              <ActionButton onPress={() => dispatch({ type: 'clear' })} {...mirror('clear', dispatch)}>
                Clear
              </ActionButton>
            </div>
            {pg?.explanation && (
              <p className="narration" data-testid="numeric-check">
                {`Check at θ = ${degrees}°: ${pg.explanation.exactCheck ? `${equationText(pg.explanation.exactCheck)}, ` : ''}${pg.explanation.numericCheck}`}
              </p>
            )}
            <Picker
              label="Pythagorean triangle"
              value={pg?.triangle?.id ?? 'none'}
              onChange={(key) =>
                dispatch({
                  type: 'triangle',
                  id: key === 'none' || key === null ? null : (String(key) as (typeof TRIANGLES)[number]['id']),
                })
              }
            >
              {[
                <PickerItem key="none" id="none">
                  None
                </PickerItem>,
                ...TRIANGLES.map((t) => (
                  <PickerItem key={t.id} id={t.id}>
                    {`${nodeName(t.top[0])}² + ${nodeName(t.top[1])}² = ${nodeName(t.bottom)}²`}
                  </PickerItem>
                )),
              ]}
            </Picker>
            <div role="group" aria-label="Build and check an identity" className="row">
              <Button
                variant="secondary"
                onPress={() => dispatch({ type: 'saveLeft' })}
                isDisabled={!state.playground.chain}
              >
                Use as left side
              </Button>
              <Button
                variant="accent"
                onPress={() => dispatch({ type: 'check' })}
                isDisabled={!state.playground.buildLeft || !state.playground.chain}
              >
                Check
              </Button>
            </div>
            {pg?.verdict && (
              <InlineAlert variant={pg.verdict.verdict === 'true' ? 'positive' : 'negative'} data-testid="verdict">
                <Heading>{pg.verdict.verdict === 'true' ? 'True' : 'False'}</Heading>
                <Content>
                  {pg.verdict.verdict === 'true'
                    ? 'Both sides are the same function.'
                    : `At θ = ${formatValue(pg.verdict.theta * DEG)}°, the left side is ${formatValue(pg.verdict.lhsValue)} and the right side is ${formatValue(pg.verdict.rhsValue)}.`}
                </Content>
              </InlineAlert>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="triangle-heading">
        <h2 id="triangle-heading" style={{ font: 'inherit', fontWeight: 700, margin: 0, color: 'var(--ink)' }}>
          Triangle view
        </h2>
        <p className="narration" data-testid="triangle-description">
          {describeFocus(view.focus) || 'Nothing is highlighted on this step.'}
        </p>
        <ActionButton onPress={() => dispatch({ type: 'pip', open: !state.pipOpen })} {...mirror('pip', dispatch)}>
          {state.pipOpen ? 'Hide triangle view' : 'Show triangle view'}
        </ActionButton>
      </section>

      <section aria-labelledby="values-heading">
        <h2 id="values-heading" className="visually-hidden">
          Values and view
        </h2>
        <Switch
          isSelected={state.valueMode}
          onChange={(on) => dispatch({ type: 'valueMode', on })}
          {...mirror('values', dispatch)}
        >
          Value mode
        </Switch>
        <Slider
          label="Angle θ (degrees)"
          minValue={THETA_MIN_DEG}
          maxValue={THETA_MAX_DEG}
          step={THETA_STEP_DEG}
          value={degrees}
          onChange={(v) => dispatch({ type: 'theta', value: v / DEG })}
          {...mirror('theta', dispatch)}
        />
        <ul
          className="narration"
          aria-label={`Corner values at θ = ${degrees}° on the unit circle`}
          data-testid="corner-values"
          style={{ listStyle: 'none', padding: 0, margin: 0 }}
        >
          {RING.map((c) => (
            <li key={c} aria-label={`${c}: ${values[c].speech}`}>{`${c} = ${values[c].text}`}</li>
          ))}
        </ul>
        <div className="row">
          <ActionButton onPress={() => dispatch({ type: 'camera', pose: 'reset' })} {...mirror('reset-view', dispatch)}>
            Reset view
          </ActionButton>
          <Switch
            isSelected={state.animating}
            onChange={(on) => dispatch({ type: 'animate', on })}
            {...mirror('animate', dispatch)}
          >
            Animate
          </Switch>
          <Switch isSelected={state.reducedMotion} onChange={(on) => dispatch({ type: 'reducedMotion', on })}>
            Reduce motion
          </Switch>
        </div>
      </section>
    </div>
  );
}
