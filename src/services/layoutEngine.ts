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
 * Computes hierarchical Dagre layout coordinates for React Flow nodes and edges
 */
export function getLayoutedElements(
  nodes: Node<FlowchartNodeData>[],
  edges: Edge[],
  direction: 'TB' | 'LR' = 'TB'
): { nodes: Node<FlowchartNodeData>[]; edges: Edge[] } {
  if (nodes.length === 0) {
    return { nodes, edges };
  }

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

  nodes.forEach((node) => {
    const nodeType = node.data?.type || 'process';
    const dims = NODE_DIMENSIONS[nodeType] || NODE_DIMENSIONS.process;
    dagreGraph.setNode(node.id, { width: dims.width, height: dims.height });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    const nodeType = node.data?.type || 'process';
    const dims = NODE_DIMENSIONS[nodeType] || NODE_DIMENSIONS.process;

    if (!nodeWithPosition) {
      return node;
    }

    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      position: {
        x: nodeWithPosition.x - dims.width / 2,
        y: nodeWithPosition.y - dims.height / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}
