import React from 'react';
import {
  Workflow,
  Sparkles,
  Settings,
  Download,
  Trash2,
  FileCode,
  Layers,
  ChevronDown,
  ArrowDownUp,
  ArrowLeftRight,
  Maximize,
  Plus,
} from 'lucide-react';
import type { InferenceProvider, ProviderSettings } from '../types/flowchart.ts';

interface HeaderProps {
  settings: ProviderSettings;
  onUpdateSettings: (newSettings: Partial<ProviderSettings>) => void;
  onOpenSettings: () => void;
  onToggleInspector: () => void;
  isInspectorOpen: boolean;
  onReLayout: () => void;
  onClear: () => void;
  onExport: () => void;
  onLoadPreset: (presetKey: string) => void;
  onAddManualNode: () => void;
  onFitView: () => void;
  isListening: boolean;
  isProcessing: boolean;
  nodeCount: number;
  edgeCount: number;
}

export const PRESET_WORKFLOWS = [
  {
    key: 'auth',
    title: 'User Authentication & 2FA',
    description: 'User login ➔ Credential verify ➔ Email 2FA OTP ➔ Dashboard',
    chunks: [
      'User submits login credentials',
      'Check if credentials match database records, then send 2FA OTP to email, otherwise show invalid password alert and lock attempt',
      'Verify entered OTP is correct, then redirect to user dashboard, otherwise prompt user to resend code',
      'Load user preferences and complete login process',
    ],
  },
  {
    key: 'checkout',
    title: 'E-Commerce Order & Fraud Guard',
    description: 'Cart checkout ➔ Inventory hold ➔ Fraud assessment ➔ Gateway payment',
    chunks: [
      'Customer clicks checkout order button',
      'Verify inventory in stock, then reserve stock items, otherwise alert user out of stock',
      'Check if fraud risk score is below 30, then proceed to charge payment gateway, otherwise flag for manual security review',
      'Generate tax invoice, send shipping notification, and complete checkout',
    ],
  },
  {
    key: 'incident',
    title: 'Incident Response & Canary Rollback',
    description: '500 error spike ➔ Threshold check ➔ On-call paging ➔ Rollback',
    chunks: [
      'Monitoring service detects 500 error spike',
      'Check if error rate exceeds 5 percent threshold, then page on-call lead engineer, otherwise log to daily triage queue',
      'Deploy canary rollback to previous stable build',
      'Verify system health indicators and complete incident triage',
    ],
  },
];

export const Header: React.FC<HeaderProps> = ({
  settings,
  onUpdateSettings,
  onOpenSettings,
  onToggleInspector,
  isInspectorOpen,
  onReLayout,
  onClear,
  onExport,
  onLoadPreset,
  onAddManualNode,
  onFitView,
  isListening,
  isProcessing,
  nodeCount,
  edgeCount,
}) => {
  const [showPresets, setShowPresets] = React.useState(false);

  const toggleDirection = () => {
    const nextDir = settings.layoutDirection === 'TB' ? 'LR' : 'TB';
    onUpdateSettings({ layoutDirection: nextDir });
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="brand-badge">
          <div className="brand-logo">
            <Workflow className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="brand-title">
              LiveFlow <span className="brand-version">PRO</span>
            </div>
            <div className="brand-subtitle">Live AI-Powered Flowchart Generator</div>
          </div>
        </div>

        {/* Live Status indicator */}
        <div className="status-pill">
          {isProcessing ? (
            <>
              <span className="pulse-dot dot-processing"></span>
              <span className="status-text font-semibold">Diff Engine Running...</span>
            </>
          ) : isListening ? (
            <>
              <span className="pulse-dot dot-listening"></span>
              <span className="status-text font-semibold">Listening to voice...</span>
            </>
          ) : (
            <>
              <span className="pulse-dot dot-ready"></span>
              <span className="status-text">Ready</span>
            </>
          )}
        </div>

        <div className="graph-stats-badge">
          <span>{nodeCount} steps</span>
          <span className="stat-separator">•</span>
          <span>{edgeCount} connections</span>
        </div>
      </div>

      <div className="header-right">
        {/* Inference Engine Selector with Crystal Clear Labels */}
        <div className="provider-selector-container">
          <label className="provider-label">Engine:</label>
          <select
            className="provider-select"
            value={settings.provider}
            onChange={(e) =>
              onUpdateSettings({ provider: e.target.value as InferenceProvider })
            }
          >
            <option value="offline">⚡ Smart Offline (Instant • Zero GPU • No Setup)</option>
            <option value="ollama">🦙 Local Ollama ({settings.ollamaModel || 'qwen2.5:7b'})</option>
            <option value="cloud">☁️ Cloud LLM ({settings.cloudModel || 'gpt-4o-mini'})</option>
          </select>
        </div>

        {/* Flow Direction Toggle (TB / LR) */}
        <button
          className="btn btn-secondary"
          onClick={toggleDirection}
          title={`Switch orientation (Current: ${settings.layoutDirection === 'TB' ? 'Vertical' : 'Horizontal'})`}
        >
          {settings.layoutDirection === 'TB' ? (
            <>
              <ArrowDownUp className="w-3.5 h-3.5 text-indigo-400" />
              <span>Vertical</span>
            </>
          ) : (
            <>
              <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-400" />
              <span>Horizontal</span>
            </>
          )}
        </button>

        {/* Preset Workflow Demos dropdown */}
        <div className="presets-dropdown-wrapper">
          <button
            className="btn btn-secondary btn-dropdown"
            onClick={() => setShowPresets(!showPresets)}
            title="Load ready-made demo workflows"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Demos</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-70" />
          </button>

          {showPresets && (
            <div className="presets-menu">
              <div className="presets-menu-header">Select demo workflow to stream:</div>
              {PRESET_WORKFLOWS.map((preset) => (
                <button
                  key={preset.key}
                  className="preset-menu-item"
                  onClick={() => {
                    onLoadPreset(preset.key);
                    setShowPresets(false);
                  }}
                >
                  <div className="preset-item-title">{preset.title}</div>
                  <div className="preset-item-desc">{preset.description}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Add Step */}
        <button
          className="btn btn-secondary"
          onClick={onAddManualNode}
          title="Add a manual process step to canvas"
        >
          <Plus className="w-4 h-4 text-emerald-400" />
          <span>Add Step</span>
        </button>

        {/* Re-Layout */}
        <button
          className="btn btn-secondary"
          onClick={onReLayout}
          title="Auto-arrange flowchart with Dagre"
        >
          <Layers className="w-4 h-4 text-indigo-400" />
          <span>Layout</span>
        </button>

        {/* Fit View */}
        <button
          className="btn btn-secondary btn-icon-only"
          onClick={onFitView}
          title="Center and fit diagram on screen"
        >
          <Maximize className="w-4 h-4 text-slate-300" />
        </button>

        {/* Diff Inspector toggle */}
        <button
          className={`btn ${isInspectorOpen ? 'btn-active' : 'btn-secondary'}`}
          onClick={onToggleInspector}
          title="Toggle Chronological Diff Inspector"
        >
          <FileCode className="w-4 h-4 text-cyan-400" />
          <span>Diff Log</span>
        </button>

        {/* Export button */}
        <button className="btn btn-secondary" onClick={onExport} title="Export graph as JSON">
          <Download className="w-4 h-4 text-emerald-400" />
          <span>Export</span>
        </button>

        {/* Clear canvas */}
        <button className="btn btn-secondary btn-icon-only" onClick={onClear} title="Clear Flowchart">
          <Trash2 className="w-4 h-4 text-rose-400" />
        </button>

        {/* Settings button */}
        <button
          className="btn btn-secondary btn-icon-only"
          onClick={onOpenSettings}
          title="Configure Engine Settings"
        >
          <Settings className="w-4 h-4 text-slate-300" />
        </button>
      </div>
    </header>
  );
};
