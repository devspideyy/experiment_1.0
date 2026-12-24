import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Edge, Node } from '@xyflow/react';
import { getLayoutedElements } from '../src/services/layoutEngine.ts';
import type { FlowchartNodeData, NodeType } from '../src/types/flowchart.ts';

const node = (id: string, type: NodeType): Node<FlowchartNodeData> => ({
  id,
  type,
  position: { x: 0, y: 0 },
  data: { label: id, type },
});
const edge = (source: string, target: string, label?: string): Edge => ({
  id: `${source}-${target}`,
  source,
  target,
  label,
});

const nodes = [node('a', 'process'), node('d', 'decision'), node('y', 'process'), node('n', 'process')];
const edges = [edge('a', 'd'), edge('d', 'y', 'Yes'), edge('d', 'n', 'No')];

test('only decision nodes use the yes/no connection points', () => {
  const out = getLayoutedElements(nodes, edges, 'TB').edges;
  assert.deepEqual(
    out.map((e) => e.sourceHandle),
    ['bottom', 'yes', 'no']
  );
  assert.ok(out.every((e) => e.targetHandle === 'top'));
});

test('switching to a horizontal layout moves the connection points', () => {
  const out = getLayoutedElements(nodes, edges, 'LR').edges;
  assert.equal(out[0].sourceHandle, 'right');
  assert.ok(out.every((e) => e.targetHandle === 'left'));
});

test('each step is placed below the one before it', () => {
  const pos = new Map(getLayoutedElements(nodes, edges, 'TB').nodes.map((n) => [n.id, n.position]));
  assert.ok(pos.get('d')!.y > pos.get('a')!.y);
  assert.ok(pos.get('y')!.y > pos.get('d')!.y);
  assert.ok(pos.get('y')!.x > pos.get('n')!.x, 'Yes branch sits on the right');
});

test('branches stay uncrossed when the Yes path continues and branches again', () => {
  const more = [...nodes, node('d2', 'decision'), node('y2', 'process'), node('n2', 'process')];
  const moreEdges = [
    edge('a', 'd'),
    edge('d', 'y', 'Yes'),
    edge('d', 'n', 'No'),
    edge('y', 'd2'),
    edge('d2', 'y2', 'Yes'),
    edge('d2', 'n2', 'No'),
  ];
  const pos = new Map(getLayoutedElements(more, moreEdges, 'TB').nodes.map((n) => [n.id, n.position]));
  assert.ok(pos.get('y')!.x > pos.get('n')!.x);
  assert.ok(pos.get('y2')!.x > pos.get('n2')!.x);
});
