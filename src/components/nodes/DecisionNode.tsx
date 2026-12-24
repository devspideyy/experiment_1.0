import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { HelpCircle, Sparkles } from 'lucide-react';
import type { FlowchartNodeData } from '../../types/flowchart.ts';

export const DecisionNode = memo(({ data, selected }: NodeProps) => {
  const nodeData = data as unknown as FlowchartNodeData;
  const isThinking = !!nodeData.isThinking;

  return (
    <div
      className={`pro-node decision-node-card ${selected ? 'node-selected' : ''} ${
        isThinking ? 'thinking-pulse' : ''
      }`}
    >
      {/* Input handles */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="flow-handle handle-input handle-top"
        title="Input trigger"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="flow-handle handle-input handle-left"
      />

      {/* Decision Card Body */}
      <div className="decision-card-inner">
        <div className="decision-pill-header">
          <div className="decision-icon-circle">
            {isThinking ? (
              <Sparkles className="w-3 h-3 text-amber-300 animate-spin" />
            ) : (
              <HelpCircle className="w-3 h-3 text-amber-300" />
            )}
          </div>
          <span className="decision-meta-text">CONDITION</span>
        </div>

        <div className="decision-question-text" title={nodeData.label}>
          {nodeData.label}
        </div>
      </div>

      {/* Output Handles with Crisp Badges */}
      <div className="branch-handle-wrapper branch-right">
        <Handle
          type="source"
          position={Position.Right}
          id="yes"
          className="flow-handle handle-yes"
          title="Condition Met (Yes)"
        />
        <span className="branch-tag tag-yes">YES</span>
      </div>

      <div className="branch-handle-wrapper branch-bottom">
        <Handle
          type="source"
          position={Position.Bottom}
          id="no"
          className="flow-handle handle-no"
          title="Condition Failed (No)"
        />
        <span className="branch-tag tag-no">NO</span>
      </div>
    </div>
  );
});

DecisionNode.displayName = 'DecisionNode';
