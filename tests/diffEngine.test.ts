import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  extractAndParseJSON,
  findContinuationNodeId,
  formatFlowchartLabel,
  isTerminalLabel,
  parseChunkWithBuiltinEngine,
} from '../src/services/diffEngine.ts';
import type { CompactGraphState } from '../src/types/flowchart.ts';

const empty: CompactGraphState = { nodes: [], edges: [] };
const oneStep: CompactGraphState = {
  nodes: [{ id: 'n1', label: 'Submit Login Form', type: 'process' }],
  edges: [],
};

test('a plain sentence becomes one step linked to the previous one', () => {
  const diff = parseChunkWithBuiltinEngine('Send the invoice', oneStep);
  assert.equal(diff.new_nodes.length, 1);
  assert.equal(diff.new_nodes[0].type, 'process');
  assert.deepEqual(diff.new_edges, [{ source: 'n1', target: diff.new_nodes[0].id }]);
});

test('"A then B" is split into two chained steps', () => {
  const diff = parseChunkWithBuiltinEngine('Pack the items then ship the order', empty);
  assert.equal(diff.new_nodes.length, 2);
  assert.deepEqual(diff.new_edges, [
    { source: diff.new_nodes[0].id, target: diff.new_nodes[1].id },
  ]);
});

test('if / otherwise creates a decision with Yes and No branches', () => {
  const diff = parseChunkWithBuiltinEngine(
    'Check if password is valid, then open dashboard, otherwise show error',
    oneStep
  );
  assert.deepEqual(
    diff.new_nodes.map((n) => n.type),
    ['decision', 'process', 'process']
  );
  assert.ok(diff.new_nodes[0].label.endsWith('?'));
  assert.deepEqual(
    diff.new_edges.map((e) => e.label),
    [undefined, 'Yes', 'No']
  );
});

test('the step after a branch continues from Yes, not from the error path', () => {
  const state: CompactGraphState = {
    nodes: [
      { id: 'd', label: 'Payment OK?', type: 'decision' },
      { id: 'y', label: 'Confirm Order', type: 'process' },
      { id: 'n', label: 'Show Error', type: 'process' },
    ],
    edges: [
      { id: 'e1', source: 'd', target: 'y', label: 'Yes' },
      { id: 'e2', source: 'd', target: 'n', label: 'No' },
    ],
  };
  assert.equal(findContinuationNodeId(state), 'y');
  const diff = parseChunkWithBuiltinEngine('Pack the items', state);
  assert.equal(diff.new_edges[0].source, 'y');
});

test('"rename last step to ..." updates the label instead of adding a node', () => {
  const diff = parseChunkWithBuiltinEngine('rename last step to verify email', oneStep);
  assert.equal(diff.new_nodes.length, 0);
  assert.deepEqual(diff.updates, [{ id: 'n1', label: 'Verify Email' }]);
});

test('model replies wrapped in markdown with trailing commas are repaired', () => {
  const diff = extractAndParseJSON('```json\n{"new_nodes":[{"id":"n2","label":"A","type":"process"},],}\n```');
  assert.equal(diff.new_nodes.length, 1);
  assert.deepEqual(diff.new_edges, []);
});

test('replies that are not JSON raise a clear error', () => {
  assert.throws(() => extractAndParseJSON('sorry, I cannot do that'), /Failed to parse/);
});

test('end words match whole words only', () => {
  assert.equal(isTerminalLabel('Send invoice'), false);
  assert.equal(isTerminalLabel('Recommend a product'), false);
  assert.equal(isTerminalLabel('Order complete'), true);
  assert.equal(isTerminalLabel('End'), true);
});

test('labels drop filler words and are title cased', () => {
  assert.equal(formatFlowchartLabel('then send the email'), 'Send the Email');
});
