import React, { useState, useEffect } from 'react';
import { X, Trash2, Check, Edit3 } from 'lucide-react';
import type { FlowchartNodeData, NodeType } from '../types/flowchart.ts';

interface NodeEditorModalProps {
  nodeId: string | null;
  nodeData: FlowchartNodeData | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (nodeId: string, updatedData: Partial<FlowchartNodeData>) => void;
  onDelete: (nodeId: string) => void;
}

export const NodeEditorModal: React.FC<NodeEditorModalProps> = ({
  nodeId,
  nodeData,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const [label, setLabel] = useState('');
  const [type, setType] = useState<NodeType>('process');

  useEffect(() => {
    if (nodeData) {
      setLabel(nodeData.label || '');
      setType(nodeData.type || 'process');
    }
  }, [nodeData]);

  if (!isOpen || !nodeId || !nodeData) return null;

  const handleSave = () => {
    onSave(nodeId, { label, type });
    onClose();
  };

  const handleDelete = () => {
    onDelete(nodeId);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container node-editor-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Edit3 className="w-5 h-5 text-indigo-400" />
            <h2>Edit Flowchart Node</h2>
          </div>
          <button className="btn btn-ghost btn-icon-only" onClick={onClose}>
            <X className="w-5 h-5 text-slate-400 hover:text-white" />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Node Label</label>
            <textarea
              className="form-textarea"
              rows={3}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Verify User Credentials"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label">Node Type</label>
            <div className="node-type-selector">
              <label
                className={`type-radio-card ${type === 'process' ? 'type-selected' : ''}`}
                onClick={() => setType('process')}
              >
                <input
                  type="radio"
                  name="nodeType"
                  value="process"
                  checked={type === 'process'}
                  onChange={() => setType('process')}
                />
                <div className="type-title">Process Step</div>
                <div className="type-desc">Action, calculation, or procedure</div>
              </label>

              <label
                className={`type-radio-card ${type === 'decision' ? 'type-selected' : ''}`}
                onClick={() => setType('decision')}
              >
                <input
                  type="radio"
                  name="nodeType"
                  value="decision"
                  checked={type === 'decision'}
                  onChange={() => setType('decision')}
                />
                <div className="type-title">Decision Diamond</div>
                <div className="type-desc">Condition check with Yes/No branches</div>
              </label>

              <label
                className={`type-radio-card ${type === 'terminal' ? 'type-selected' : ''}`}
                onClick={() => setType('terminal')}
              >
                <input
                  type="radio"
                  name="nodeType"
                  value="terminal"
                  checked={type === 'terminal'}
                  onChange={() => setType('terminal')}
                />
                <div className="type-title">Terminal State</div>
                <div className="type-desc">Start, Stop, or Final Exit state</div>
              </label>
            </div>
          </div>
        </div>

        <div className="modal-footer space-between">
          <button type="button" className="btn btn-danger" onClick={handleDelete}>
            <Trash2 className="w-4 h-4 mr-1" />
            Delete Node
          </button>

          <div className="footer-right-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>
              <Check className="w-4 h-4 mr-1" />
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
