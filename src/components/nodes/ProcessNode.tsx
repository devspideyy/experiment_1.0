import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { ArrowRightCircle, Sparkles } from 'lucide-react';
import type { FlowchartNodeData } from '../../types/flowchart.ts';

export const ProcessNode = memo(({ data, selected }: NodeProps) => {
  const nodeData = data as unknown as FlowchartNodeData;
  const isThinking = !!nodeData.isThinking;

  return (
    <div
      className={`pro-node process-card ${selected ? 'node-selected' : ''} ${
        isThinking ? 'thinking-pulse' : ''
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="flow-handle handle-input handle-top"
        title="Input"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="flow-handle handle-input handle-left"
      />

      <div className="process-card-top-bar" />

      <div className="process-card-content">
        <div className="process-meta-row">
          <div className="process-icon-box">
            {isThinking ? (
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
            ) : (
              <ArrowRightCircle className="w-3.5 h-3.5 text-indigo-400" />
            )}
          </div>
          <span className="process-tag">ACTION</span>
          {isThinking && <span className="diff-live-badge">Updating...</span>}
        </div>

        <div className="process-title" title={nodeData.label}>
          {nodeData.label}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="flow-handle handle-output handle-right"
        title="Next step"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="flow-handle handle-output handle-bottom"
        title="Next step"
      />
    </div>
  );
});

ProcessNode.displayName = 'ProcessNode';
