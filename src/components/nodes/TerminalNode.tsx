import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { Play, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import type { FlowchartNodeData } from '../../types/flowchart.ts';

export const TerminalNode = memo(({ data, selected }: NodeProps) => {
  const nodeData = data as unknown as FlowchartNodeData;
  const isThinking = !!nodeData.isThinking;
  const labelLower = (nodeData.label || '').toLowerCase();

  const isStart =
    labelLower.includes('start') ||
    labelLower.includes('begin') ||
    labelLower.includes('trigger') ||
    labelLower.includes('incoming');

  const isFail =
    labelLower.includes('fail') ||
    labelLower.includes('error') ||
    labelLower.includes('abort') ||
    labelLower.includes('cancel') ||
    labelLower.includes('stop');

  const variantClass = isStart ? 'terminal-variant-start' : isFail ? 'terminal-variant-fail' : 'terminal-variant-success';

  return (
    <div
      className={`pro-node terminal-capsule ${variantClass} ${
        selected ? 'node-selected' : ''
      } ${isThinking ? 'thinking-pulse' : ''}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="flow-handle handle-input handle-top"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="flow-handle handle-input handle-left"
      />

      <div className="terminal-inner">
        <div className="terminal-icon-badge">
          {isThinking ? (
            <Sparkles className="w-3.5 h-3.5 animate-spin text-white" />
          ) : isStart ? (
            <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
          ) : isFail ? (
            <XCircle className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
          )}
        </div>

        <div className="terminal-details">
          <div className="terminal-meta-tag">
            {isStart ? 'START POINT' : isFail ? 'TERMINATED' : 'END POINT'}
          </div>
          <div className="terminal-label-text" title={nodeData.label}>
            {nodeData.label}
          </div>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="flow-handle handle-output handle-right"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="flow-handle handle-output handle-bottom"
      />
    </div>
  );
});

TerminalNode.displayName = 'TerminalNode';
