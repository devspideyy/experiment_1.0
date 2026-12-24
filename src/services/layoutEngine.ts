import dagre from 'dagre';
import { Position } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import type { FlowchartNodeData } from '../types/flowchart.ts';

const NODE_DIMENSIONS: Record<string, { width: number; height: number }> = {
  process: { width: 230, height: 88 },
  decision: { width: 210, height: 108 },
  terminal: { width: 200, height: 64 },
};

/**
 * Picks the connection points for every edge.
 *
 * Only decision nodes expose "yes" / "no" source handles. Pointing any other edge at those
 * ids makes React Flow drop it silently, so plain steps use the side that faces the next rank.
 */
export function attachEdgeHandles(
  nodes: Node<FlowchartNodeData>[],
  edges: Edge[],
  direction: 'TB' | 'LR' = 'TB'
): Edge[] {
  const typeById = new Map(nodes.map((n) => [n.id, n.data?.type]));
  const isHorizontal = direction === 'LR';

  return edges.map((edge) => {
    const sourceHandle =
      typeById.get(edge.source) === 'decision'
        ? edge.label === 'No'
          ? 'no'
          : edge.label === 'Yes'
            ? 'yes'
            : (edge.sourceHandle ?? 'yes')
        : isHorizontal
          ? 'right'
          : 'bottom';
    return { ...edge, sourceHandle, targetHandle: isHorizontal ? 'left' : 'top' };
  });
}

type Point = { x: number; y: number };

const dimsOf = (node: Node<FlowchartNodeData>) =>
  NODE_DIMENSIONS[node.data?.type || 'process'] || NODE_DIMENSIONS.process;

/** Runs Dagre once and returns the centre point of every node. */
function runDagre(
  nodes: Node<FlowchartNodeData>[],
  edges: Edge[],
  direction: 'TB' | 'LR'
): Map<string, Point> {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  const isHorizontal = direction === 'LR';
  dagreGraph.setGraph({
    rankdir: direction,
    nodesep: isHorizontal ? 80 : 90,
    ranksep: isHorizontal ? 120 : 100,
    marginx: 60,
    marginy: 60,
  });

  nodes.forEach((node) => dagreGraph.setNode(node.id, { ...dimsOf(node) }));
  edges.forEach((edge) => dagreGraph.setEdge(edge.source, edge.target));
  dagre.layout(dagreGraph);

  return new Map(
    nodes.map((node) => {
      const { x, y } = dagreGraph.node(node.id);
      return [node.id, { x, y }];
    })
  );
}

/** Counts decisions whose "Yes" branch was placed left of "No" (their lines would cross). */
function countCrossedBranches(positions: Map<string, Point>, edges: Edge[]): number {
  return edges.filter((yes) => {
    if (yes.label !== 'Yes') return false;
    const no = edges.find((e) => e.source === yes.source && e.label === 'No');
    return no ? positions.get(yes.target)!.x < positions.get(no.target)!.x : false;
  }).length;
}

/**
 * Computes hierarchical Dagre layout coordinates for React Flow nodes and edges.
 *
 * The "yes" connection point is on the right of a decision, but Dagre does not know that. For
 * vertical charts, try a few equivalent orderings (and their mirror images) and keep the first
 * one with the fewest crossed branches.
 */
export function getLayoutedElements(
  nodes: Node<FlowchartNodeData>[],
  edges: Edge[],
  direction: 'TB' | 'LR' = 'TB'
): { nodes: Node<FlowchartNodeData>[]; edges: Edge[] } {
  if (nodes.length === 0) {
    return { nodes, edges };
  }

  const isHorizontal = direction === 'LR';
  let best = runDagre(nodes, edges, direction);

  if (!isHorizontal) {
    let fewest = countCrossedBranches(best, edges);
    const noFirst = [...edges].sort((a, b) => Number(b.label === 'No') - Number(a.label === 'No'));

    for (const candidateEdges of [edges, noFirst]) {
      if (fewest === 0) break;
      const layout = runDagre(nodes, candidateEdges, direction);
      const width = Math.max(...[...layout.values()].map((p) => p.x)) + 60;
      const mirrored = new Map([...layout].map(([id, p]) => [id, { x: width - p.x, y: p.y }]));

      for (const candidate of [layout, mirrored]) {
        const crossed = countCrossedBranches(candidate, edges);
        if (crossed < fewest) {
          fewest = crossed;
          best = candidate;
        }
      }
    }
  }

  const layoutedNodes = nodes.map((node) => {
    const { x, y } = best.get(node.id)!;
    const dims = dimsOf(node);
    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      position: { x: x - dims.width / 2, y: y - dims.height / 2 },
    };
  });

  return { nodes: layoutedNodes, edges: attachEdgeHandles(nodes, edges, direction) };
}
