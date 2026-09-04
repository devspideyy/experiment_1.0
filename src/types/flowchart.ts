export type NodeType = 'process' | 'decision' | 'terminal';

export interface FlowchartNodeData extends Record<string, unknown> {
  label: string;
  type: NodeType;
  subtext?: string;
  isThinking?: boolean;
  isNew?: boolean;
  status?: 'pending' | 'active' | 'completed' | 'error';
  conditionYes?: string;
  conditionNo?: string;
  [key: string]: unknown;
}

export interface GraphNode {
  id: string;
  label: string;
  type: NodeType;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  condition?: string;
}

export interface CompactGraphState {
  nodes: GraphNode[];
  edges: GraphEdge[];
  lastNodeId?: string;
}

export interface DiffNode {
  id: string;
  label: string;
  type: NodeType;
}

export interface DiffEdge {
  source: string;
  target: string;
  label?: string;
  condition?: string;
}

export interface DiffUpdate {
  id: string;
  label?: string;
  type?: NodeType;
}

export interface GraphDiff {
  summary?: string;
  new_nodes: DiffNode[];
  new_edges: DiffEdge[];
  updates?: DiffUpdate[];
  deleted_node_ids?: string[];
  deleted_edge_ids?: string[];
}

export type InferenceProvider = 'offline' | 'ollama' | 'cloud';

export interface ProviderSettings {
  provider: InferenceProvider;
  ollamaUrl: string;
  ollamaModel: string;
  cloudEndpoint: string;
  cloudApiKey: string;
  cloudModel: string;
  autoLayout: boolean;
  layoutDirection: 'TB' | 'LR';
  debounceMs: number;
}

export interface DiffLogEntry {
  id: string;
  timestamp: string;
  sourceText: string;
  provider: InferenceProvider;
  diff: GraphDiff;
  rawResponse?: string;
  durationMs: number;
  success: boolean;
  error?: string;
}
