import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  MarkerType,
} from '@xyflow/react';
import type { Connection, Edge, Node, NodeTypes, ReactFlowInstance } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import type {
  FlowchartNodeData,
  ProviderSettings,
  DiffLogEntry,
  CompactGraphState,
} from './types/flowchart.ts';
import { ProcessNode } from './components/nodes/ProcessNode.tsx';
import { DecisionNode } from './components/nodes/DecisionNode.tsx';
import { TerminalNode } from './components/nodes/TerminalNode.tsx';
import { Header, PRESET_WORKFLOWS } from './components/Header.tsx';
import { SpeechConsole } from './components/SpeechConsole.tsx';
import { DiffInspector } from './components/DiffInspector.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { NodeEditorModal } from './components/NodeEditorModal.tsx';
import { useSpeechRecognition } from './hooks/useSpeechRecognition.ts';
import { extractGraphDiff } from './services/diffEngine.ts';
import { attachEdgeHandles, getLayoutedElements } from './services/layoutEngine.ts';

// Leaves room for the input console that floats over the bottom of the canvas
const FIT_PADDING = { top: '40px', right: 0.1, bottom: '190px', left: 0.1 } as const;

const DEFAULT_SETTINGS: ProviderSettings = {
  provider: 'offline', // Default to instant offline engine so it works immediately with zero setup!
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
  cloudEndpoint: 'https://api.openai.com/v1/chat/completions',
  cloudApiKey: '',
  cloudModel: 'gpt-4o-mini',
  autoLayout: true,
  layoutDirection: 'TB',
  debounceMs: 1400,
};

const INITIAL_NODES: Node<FlowchartNodeData>[] = [
  {
    id: 'start',
    type: 'terminal',
    position: { x: 250, y: 50 },
    data: { label: 'Start Process', type: 'terminal' },
  },
];

export function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<FlowchartNodeData>>(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance<Node<FlowchartNodeData>, Edge> | null>(null);

  const [settings, setSettings] = useState<ProviderSettings>(() => {
    try {
      const saved = localStorage.getItem('liveflow_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [diffLogs, setDiffLogs] = useState<DiffLogEntry[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);

  const nodeTypes: NodeTypes = useMemo(
    () => ({
      process: ProcessNode,
      decision: DecisionNode,
      terminal: TerminalNode,
    }),
    []
  );

  // Sync settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('liveflow_settings', JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Keep references for async processing
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  useEffect(() => {
    nodesRef.current = nodes;
    edgesRef.current = edges;
  }, [nodes, edges]);

  /**
   * Helper to serialize current graph state for Diff LLM
   */
  const getCompactGraphState = useCallback((): CompactGraphState => {
    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;

    return {
      nodes: currentNodes.map((n) => ({
        id: n.id,
        label: (n.data?.label as string) || n.id,
        type: (n.data?.type as FlowchartNodeData['type']) || 'process',
      })),
      edges: currentEdges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: typeof e.label === 'string' ? e.label : undefined,
      })),
      lastNodeId: currentNodes[currentNodes.length - 1]?.id,
    };
  }, []);

  /**
   * Master Diff Processor: Takes text chunk, computes diff, patches graph, recalculates layout
   */
  const processChunk = useCallback(
    async (chunkText: string) => {
      const text = chunkText.trim();
      if (!text || isProcessing) return;

      setIsProcessing(true);
      const startTime = performance.now();

      // Pulse thinking aura on the most recent node
      const prevNodes = nodesRef.current;
      const prevEdges = edgesRef.current;
      const lastNodeId = prevNodes[prevNodes.length - 1]?.id;

      if (lastNodeId) {
        setNodes((nds) =>
          nds.map((n) =>
            n.id === lastNodeId ? { ...n, data: { ...n.data, isThinking: true } } : n
          )
        );
      }

      const currentState = getCompactGraphState();

      try {
        const diff = await extractGraphDiff(text, currentState, settings);
        const duration = Math.round(performance.now() - startTime);

        // Apply Diff to Nodes
        let updatedNodes: Node<FlowchartNodeData>[] = prevNodes.map((n) => ({
          ...n,
          data: { ...n.data, isThinking: false },
        }));

        // Handle updates to existing nodes
        if (diff.updates && diff.updates.length > 0) {
          updatedNodes = updatedNodes.map((n) => {
            const updateMatch = diff.updates?.find((u) => u.id === n.id);
            if (updateMatch) {
              return {
                ...n,
                type: updateMatch.type || n.type,
                data: {
                  ...n.data,
                  label: updateMatch.label || n.data.label,
                  type: updateMatch.type || n.data.type,
                },
              };
            }
            return n;
          });
        }

        // Handle node deletions
        if (diff.deleted_node_ids && diff.deleted_node_ids.length > 0) {
          updatedNodes = updatedNodes.filter((n) => !diff.deleted_node_ids?.includes(n.id));
        }

        // Handle new nodes
        const newlyCreatedNodes: Node<FlowchartNodeData>[] = (diff.new_nodes || []).map((nn) => ({
          id: nn.id,
          type: nn.type,
          position: { x: 250, y: updatedNodes.length * 120 + 80 },
          data: {
            label: nn.label,
            type: nn.type,
            isNew: true,
          },
        }));

        const mergedNodes = [...updatedNodes, ...newlyCreatedNodes];

        // Apply Diff to Edges with sleek orthogonal smoothstep styling
        let updatedEdges: Edge[] = [...prevEdges];

        if (diff.deleted_edge_ids && diff.deleted_edge_ids.length > 0) {
          updatedEdges = updatedEdges.filter((e) => !diff.deleted_edge_ids?.includes(e.id));
        }

        const newlyCreatedEdges: Edge[] = (diff.new_edges || []).map((ne, idx) => {
          const edgeId = `e-${ne.source}-${ne.target}-${idx}`;
          const isNo = ne.label === 'No' || ne.condition === 'No';
          const isYes = ne.label === 'Yes' || ne.condition === 'Yes';
          return {
            id: edgeId,
            source: ne.source,
            target: ne.target,
            label: ne.label || ne.condition,
            type: 'smoothstep',
            animated: true,
            style: {
              stroke: isNo ? '#f43f5e' : isYes ? '#10b981' : '#6366f1',
              strokeWidth: 2.2,
            },
            labelStyle: {
              fill: isNo ? '#fecdd3' : isYes ? '#a7f3d0' : '#e2e8f0',
              fontWeight: 700,
              fontSize: 11,
              fontFamily: 'var(--font-mono)',
            },
            labelBgStyle: {
              fill: isNo ? '#4c0519' : isYes ? '#064e3b' : '#0f172a',
              fillOpacity: 0.95,
              stroke: isNo ? '#f43f5e' : isYes ? '#10b981' : '#475569',
              strokeWidth: 1.2,
              rx: 5,
              ry: 5,
            },
            labelBgPadding: [7, 4] as [number, number],
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: isNo ? '#f43f5e' : isYes ? '#10b981' : '#6366f1',
              width: 16,
              height: 16,
            },
          };
        });

        const mergedEdges = attachEdgeHandles(
          mergedNodes,
          [...updatedEdges, ...newlyCreatedEdges],
          settings.layoutDirection
        );

        // Run Dagre Layout engine
        let finalNodes = mergedNodes;
        let finalEdges = mergedEdges;

        if (settings.autoLayout) {
          const layouted = getLayoutedElements(mergedNodes, mergedEdges, settings.layoutDirection);
          finalNodes = layouted.nodes;
          finalEdges = layouted.edges;
        }

        setNodes(finalNodes);
        setEdges(finalEdges);

        // Auto-center view smoothly
        setTimeout(() => {
          if (rfInstance) {
            rfInstance.fitView({ padding: FIT_PADDING, duration: 400 });
          }
        }, 50);

        // Record Diff Log Entry
        const logEntry: DiffLogEntry = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          sourceText: text,
          provider: settings.provider,
          diff,
          durationMs: duration,
          success: true,
        };

        setDiffLogs((prev) => [logEntry, ...prev]);
      } catch (err: unknown) {
        console.error('Diff processing error:', err);
        const duration = Math.round(performance.now() - startTime);

        setNodes((nds) =>
          nds.map((n) => ({ ...n, data: { ...n.data, isThinking: false } }))
        );

        const errorMsg = err instanceof Error ? err.message : String(err);
        const logEntry: DiffLogEntry = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          sourceText: text,
          provider: settings.provider,
          diff: { summary: 'Diff Error', new_nodes: [], new_edges: [] },
          durationMs: duration,
          success: false,
          error: errorMsg,
        };
        setDiffLogs((prev) => [logEntry, ...prev]);
      } finally {
        setIsProcessing(false);
      }
    },
    [isProcessing, getCompactGraphState, settings, setNodes, setEdges, rfInstance]
  );

  // Hook up Web Speech API
  const {
    isListening,
    interimText,
    isSupported: isSpeechSupported,
    error: speechError,
    toggleListening,
  } = useSpeechRecognition({
    onChunkFinalized: (chunk) => {
      processChunk(chunk);
    },
    pauseThresholdMs: settings.debounceMs,
  });

  // Manual edge connection handler
  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            type: 'smoothstep',
            animated: true,
            style: { stroke: '#6366f1', strokeWidth: 2.2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1', width: 16, height: 16 },
          },
          eds
        )
      );
    },
    [setEdges]
  );

  // Manual re-layout trigger
  const handleReLayout = useCallback(
    (directionOverride?: 'TB' | 'LR') => {
      const dir = directionOverride || settings.layoutDirection;
      const layouted = getLayoutedElements(nodes, edges, dir);
      setNodes([...layouted.nodes]);
      setEdges([...layouted.edges]);
      setTimeout(() => {
        if (rfInstance) {
          rfInstance.fitView({ padding: FIT_PADDING, duration: 400 });
        }
      }, 40);
    },
    [nodes, edges, settings.layoutDirection, setNodes, setEdges, rfInstance]
  );

  // Update settings with automatic layout re-direction
  const handleUpdateSettings = useCallback(
    (newVals: Partial<ProviderSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...newVals };
        if (newVals.layoutDirection && newVals.layoutDirection !== prev.layoutDirection) {
          handleReLayout(newVals.layoutDirection);
        }
        return next;
      });
    },
    [handleReLayout]
  );

  // Clear canvas
  const handleClear = useCallback(() => {
    setNodes(INITIAL_NODES);
    setEdges([]);
  }, [setNodes, setEdges]);

  // Fit View
  const handleFitView = useCallback(() => {
    if (rfInstance) {
      rfInstance.fitView({ padding: FIT_PADDING, duration: 400 });
    }
  }, [rfInstance]);

  // Quick Add Manual Node
  const handleAddManualNode = useCallback(() => {
    const currentNodes = nodesRef.current;
    const newId = `n${Date.now() % 10000}`;
    const lastNode = currentNodes[currentNodes.length - 1];

    const newNode: Node<FlowchartNodeData> = {
      id: newId,
      type: 'process',
      position: { x: 250, y: (currentNodes.length + 1) * 110 },
      data: { label: 'New Action Step', type: 'process' },
    };

    const newEdge: Edge | null = lastNode
      ? {
          id: `e-${lastNode.id}-${newId}`,
          source: lastNode.id,
          target: newId,
          type: 'smoothstep',
          animated: true,
          style: { stroke: '#6366f1', strokeWidth: 2.2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1', width: 16, height: 16 },
        }
      : null;

    const nextNodes = [...currentNodes, newNode];
    const nextEdges = newEdge ? [...edgesRef.current, newEdge] : edgesRef.current;

    const layouted = getLayoutedElements(nextNodes, nextEdges, settings.layoutDirection);
    setNodes(layouted.nodes);
    setEdges(layouted.edges);
  }, [settings.layoutDirection, setNodes, setEdges]);

  // Export graph as JSON
  const handleExport = useCallback(() => {
    const data = {
      timestamp: new Date().toISOString(),
      nodes,
      edges,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `liveflow-export-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [nodes, edges]);

  // Preset workflow streamer
  const handleLoadPreset = useCallback(
    async (presetKey: string) => {
      const preset = PRESET_WORKFLOWS.find((p) => p.key === presetKey);
      if (!preset) return;

      handleClear();

      for (let i = 0; i < preset.chunks.length; i++) {
        const chunk = preset.chunks[i];
        await processChunk(chunk);
        if (i < preset.chunks.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
    },
    [handleClear, processChunk]
  );

  // Node double click handler to edit
  const onNodeDoubleClick = useCallback((_: React.MouseEvent, node: Node) => {
    setEditingNodeId(node.id);
  }, []);

  const editingNode = useMemo(
    () => nodes.find((n) => n.id === editingNodeId),
    [nodes, editingNodeId]
  );

  const handleSaveNodeData = useCallback(
    (id: string, updatedData: Partial<FlowchartNodeData>) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === id) {
            return {
              ...n,
              type: updatedData.type || n.type,
              data: {
                ...n.data,
                ...updatedData,
              },
            };
          }
          return n;
        })
      );
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    },
    [setNodes, setEdges]
  );

  return (
    <div className="app-layout">
      {/* Top Header */}
      <Header
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onToggleInspector={() => setIsInspectorOpen(!isInspectorOpen)}
        isInspectorOpen={isInspectorOpen}
        onReLayout={() => handleReLayout()}
        onClear={handleClear}
        onExport={handleExport}
        onLoadPreset={handleLoadPreset}
        onAddManualNode={handleAddManualNode}
        onFitView={handleFitView}
        isListening={isListening}
        isProcessing={isProcessing}
        nodeCount={nodes.length}
        edgeCount={edges.length}
      />

      {/* Main Flow Canvas Area */}
      <main className="canvas-container">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          onNodeDoubleClick={onNodeDoubleClick}
          onInit={(instance) => setRfInstance(instance)}
          fitView
          fitViewOptions={{ padding: FIT_PADDING }}
          minZoom={0.15}
          maxZoom={2.5}
          className="react-flow-canvas"
        >
          <Background color="#1e293b" gap={22} size={1.2} />
          <Controls className="react-flow-controls-custom" showInteractive={false} />
          <MiniMap
            className="react-flow-minimap-custom"
            nodeColor={(n) => {
              if (n.type === 'terminal') return '#10b981';
              if (n.type === 'decision') return '#f59e0b';
              return '#6366f1';
            }}
            maskColor="rgba(8, 12, 20, 0.85)"
          />
        </ReactFlow>

        {/* Diff Inspector Drawer */}
        <DiffInspector
          isOpen={isInspectorOpen}
          onClose={() => setIsInspectorOpen(false)}
          logs={diffLogs}
          onClearLogs={() => setDiffLogs([])}
        />
      </main>

      {/* Floating Bottom Console */}
      <SpeechConsole
        isListening={isListening}
        onToggleListening={toggleListening}
        interimTranscript={interimText}
        onSendChunk={processChunk}
        isProcessing={isProcessing}
        isSpeechSupported={isSpeechSupported}
        speechError={speechError}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSave={(newSettings) => setSettings(newSettings)}
      />

      {/* Manual Node Editor Modal */}
      <NodeEditorModal
        isOpen={!!editingNodeId}
        nodeId={editingNodeId}
        nodeData={editingNode?.data || null}
        onClose={() => setEditingNodeId(null)}
        onSave={handleSaveNodeData}
        onDelete={handleDeleteNode}
      />
    </div>
  );
}

export default App;
