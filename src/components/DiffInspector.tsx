import React, { useState } from 'react';
import { X, Clock, Zap, Cpu, AlertTriangle, ChevronRight, ChevronDown, Trash2 } from 'lucide-react';
import type { DiffLogEntry } from '../types/flowchart.ts';

interface DiffInspectorProps {
  isOpen: boolean;
  onClose: () => void;
  logs: DiffLogEntry[];
  onClearLogs: () => void;
}

export const DiffInspector: React.FC<DiffInspectorProps> = ({
  isOpen,
  onClose,
  logs,
  onClearLogs,
}) => {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  if (!isOpen) return null;

  return (
    <aside className="diff-inspector-drawer">
      <div className="inspector-header">
        <div className="inspector-title-group">
          <Zap className="w-4 h-4 text-cyan-400" />
          <h3>Diff Pipeline Inspector</h3>
          <span className="logs-count-badge">{logs.length}</span>
        </div>
        <div className="inspector-actions">
          {logs.length > 0 && (
            <button
              className="btn btn-ghost btn-icon-only"
              onClick={onClearLogs}
              title="Clear Diff History"
            >
              <Trash2 className="w-4 h-4 text-slate-400 hover:text-rose-400" />
            </button>
          )}
          <button className="btn btn-ghost btn-icon-only" onClick={onClose} title="Close Inspector">
            <X className="w-4 h-4 text-slate-400 hover:text-white" />
          </button>
        </div>
      </div>

      <div className="inspector-content">
        {logs.length === 0 ? (
          <div className="empty-inspector-state">
            <div className="empty-icon-circle">
              <Cpu className="w-6 h-6 text-slate-500" />
            </div>
            <p className="empty-title">No diffs generated yet</p>
            <p className="empty-desc">
              Speak or type a workflow step to watch real-time JSON patches appear here.
            </p>
          </div>
        ) : (
          <div className="diff-log-list">
            {logs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              const hasChanges =
                (log.diff.new_nodes && log.diff.new_nodes.length > 0) ||
                (log.diff.new_edges && log.diff.new_edges.length > 0) ||
                (log.diff.updates && log.diff.updates.length > 0);

              return (
                <div
                  key={log.id}
                  className={`diff-log-item ${!log.success ? 'log-error' : ''} ${
                    isExpanded ? 'log-expanded' : ''
                  }`}
                >
                  <div
                    className="log-header"
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                  >
                    <div className="log-summary-row">
                      <span className="log-chevron">
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </span>

                      <span className={`provider-badge badge-${log.provider}`}>
                        {log.provider === 'offline'
                          ? 'Offline'
                          : log.provider === 'ollama'
                          ? 'Ollama'
                          : 'Cloud'}
                      </span>

                      <span className="log-summary-text">
                        {log.diff.summary || log.sourceText.slice(0, 40)}
                      </span>

                      <span className="log-duration">
                        <Clock className="w-3 h-3 inline mr-1" />
                        {log.durationMs}ms
                      </span>
                    </div>

                    <div className="log-source-chunk">
                      &quot;{log.sourceText}&quot;
                    </div>

                    <div className="diff-badge-chips">
                      {log.diff.new_nodes?.length > 0 && (
                        <span className="diff-chip chip-nodes">
                          +{log.diff.new_nodes.length} node
                          {log.diff.new_nodes.length > 1 ? 's' : ''}
                        </span>
                      )}
                      {log.diff.new_edges?.length > 0 && (
                        <span className="diff-chip chip-edges">
                          +{log.diff.new_edges.length} edge
                          {log.diff.new_edges.length > 1 ? 's' : ''}
                        </span>
                      )}
                      {log.diff.updates?.length ? (
                        <span className="diff-chip chip-updates">
                          ~{log.diff.updates.length} update
                        </span>
                      ) : null}
                      {!hasChanges && <span className="diff-chip chip-none">no changes</span>}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="log-details-body">
                      {log.error && (
                        <div className="log-error-box">
                          <AlertTriangle className="w-4 h-4 text-rose-400" />
                          <span>{log.error}</span>
                        </div>
                      )}

                      <div className="json-diff-viewer">
                        <div className="json-viewer-title">JSON Patch Payload:</div>
                        <pre className="json-code-block">
                          <code>{JSON.stringify(log.diff, null, 2)}</code>
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
