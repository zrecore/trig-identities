// Shown when the capability gate or the renderer refuses: says exactly what is missing and keeps the content
// reachable by listing all 27 identities as text.

import { Button, Heading, InlineAlert, Content } from '@react-spectrum/s2';
import { allIdentities } from '../domain/identities.ts';
import { equationSpeech, equationText } from '../domain/mathAst.ts';
import { REPO_URL } from '../config/site.ts';

/**
 * The "WebGPU required" screen.
 * @param props - The reason sentence and a retry callback.
 * @returns The screen.
 */
export function WebGPURequired({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  return (
    <main className="required" id="main" data-testid="webgpu-required">
      <h1>WebGPU required</h1>
      <InlineAlert variant="negative">
        <Heading>This 3D lesson needs WebGPU</Heading>
        <Content>{reason}</Content>
      </InlineAlert>
      <p>
        Use a current version of Chrome, Edge or Safari with hardware acceleration turned on. WebGL is deliberately not
        used.
      </p>
      <Button variant="secondary" onPress={onRetry}>
        Try again
      </Button>
      <p>
        <a className="repo-link" href={REPO_URL} target="_blank" rel="noopener noreferrer">
          Source on GitHub<span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </p>
      <h2>The 27 identities</h2>
      <ul aria-label="All 27 trig identities">
        {allIdentities().map((id) => (
          <li key={id.id} aria-label={equationSpeech(id.equation)}>
            {equationText(id.equation)}
          </li>
        ))}
      </ul>
    </main>
  );
}
