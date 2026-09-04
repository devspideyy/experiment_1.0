import React, { useState } from 'react';
import { X, Check, Server, Cloud, Cpu, Sliders, RefreshCw } from 'lucide-react';
import type { ProviderSettings } from '../types/flowchart.ts';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ProviderSettings;
  onSave: (newSettings: ProviderSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
}) => {
  const [form, setForm] = useState<ProviderSettings>({ ...settings });
  const [ollamaStatus, setOllamaStatus] = useState<string | null>(null);
  const [isTestingOllama, setIsTestingOllama] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);

  if (!isOpen) return null;

  const testOllama = async () => {
    setIsTestingOllama(true);
    setOllamaStatus(null);
    try {
      const res = await fetch(`${form.ollamaUrl}/api/tags`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const models = (data.models || []).map((m: { name: string }) => m.name);
      setAvailableModels(models);
      setOllamaStatus(`Connected! Found ${models.length} model(s).`);
      if (models.length > 0 && !models.includes(form.ollamaModel)) {
        setForm((prev) => ({ ...prev, ollamaModel: models[0] }));
      }
    } catch (err: unknown) {
      setOllamaStatus(
        `Unable to reach Ollama at ${form.ollamaUrl}. Make sure Ollama is running (e.g. "ollama serve").`
      );
    } finally {
      setIsTestingOllama(false);
    }
  };

  const handleSave = () => {
    onSave(form);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Sliders className="w-5 h-5 text-indigo-400" />
            <h2>Pipeline & Engine Settings</h2>
          </div>
          <button className="btn btn-ghost btn-icon-only" onClick={onClose}>
            <X className="w-5 h-5 text-slate-400 hover:text-white" />
          </button>
        </div>

        <div className="modal-body">
          {/* Provider Selector Tabs */}
          <div className="settings-section">
            <label className="section-heading">Active Inference Engine</label>
            <div className="provider-tabs">
              <button
                type="button"
                className={`provider-tab ${form.provider === 'offline' ? 'tab-active' : ''}`}
                onClick={() => setForm({ ...form, provider: 'offline' })}
              >
                <Cpu className="w-4 h-4 text-emerald-400" />
                <div className="tab-title">Smart Built-in</div>
                <div className="tab-sub">Zero-setup offline rule parser</div>
              </button>

              <button
                type="button"
                className={`provider-tab ${form.provider === 'ollama' ? 'tab-active' : ''}`}
                onClick={() => setForm({ ...form, provider: 'ollama' })}
              >
                <Server className="w-4 h-4 text-indigo-400" />
                <div className="tab-title">Local Ollama</div>
                <div className="tab-sub">Private local LLM (Qwen / Llama)</div>
              </button>

              <button
                type="button"
                className={`provider-tab ${form.provider === 'cloud' ? 'tab-active' : ''}`}
                onClick={() => setForm({ ...form, provider: 'cloud' })}
              >
                <Cloud className="w-4 h-4 text-cyan-400" />
                <div className="tab-title">Cloud LLM</div>
                <div className="tab-sub">OpenAI / OpenRouter / Groq</div>
              </button>
            </div>
          </div>

          {/* Local Ollama Settings */}
          {form.provider === 'ollama' && (
            <div className="settings-section provider-config-box">
              <div className="config-header">
                <Server className="w-4 h-4 text-indigo-400" />
                <span className="font-medium text-slate-200">Local Ollama Setup</span>
              </div>

              <div className="form-group">
                <label className="form-label">Ollama API URL</label>
                <div className="input-row">
                  <input
                    type="text"
                    className="form-input"
                    value={form.ollamaUrl}
                    onChange={(e) => setForm({ ...form, ollamaUrl: e.target.value })}
                    placeholder="http://localhost:11434"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-test"
                    onClick={testOllama}
                    disabled={isTestingOllama}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isTestingOllama ? 'animate-spin' : ''}`} />
                    Test
                  </button>
                </div>
                {ollamaStatus && (
                  <div
                    className={`status-message ${
                      ollamaStatus.startsWith('Connected') ? 'status-success' : 'status-warning'
                    }`}
                  >
                    {ollamaStatus}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Model Name</label>
                {availableModels.length > 0 ? (
                  <select
                    className="form-select"
                    value={form.ollamaModel}
                    onChange={(e) => setForm({ ...form, ollamaModel: e.target.value })}
                  >
                    {availableModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="form-input"
                    value={form.ollamaModel}
                    onChange={(e) => setForm({ ...form, ollamaModel: e.target.value })}
                    placeholder="qwen2.5:7b or llama3.1:8b"
                  />
                )}
                <span className="form-hint">
                  Recommended: <code>qwen2.5:7b</code> or <code>llama3.1:8b</code> (structured JSON support).
                </span>
              </div>
            </div>
          )}

          {/* Cloud Provider Settings */}
          {form.provider === 'cloud' && (
            <div className="settings-section provider-config-box">
              <div className="config-header">
                <Cloud className="w-4 h-4 text-cyan-400" />
                <span className="font-medium text-slate-200">Cloud LLM Endpoint</span>
              </div>

              <div className="form-group">
                <label className="form-label">API Endpoint</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.cloudEndpoint}
                  onChange={(e) => setForm({ ...form, cloudEndpoint: e.target.value })}
                  placeholder="https://api.openai.com/v1/chat/completions"
                />
                <span className="form-hint">
                  Supports OpenAI, OpenRouter (<code>https://openrouter.ai/api/v1/chat/completions</code>), or Groq.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">API Key</label>
                <input
                  type="password"
                  className="form-input"
                  value={form.cloudApiKey}
                  onChange={(e) => setForm({ ...form, cloudApiKey: e.target.value })}
                  placeholder="sk-..."
                />
              </div>

              <div className="form-group">
                <label className="form-label">Model ID</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.cloudModel}
                  onChange={(e) => setForm({ ...form, cloudModel: e.target.value })}
                  placeholder="gpt-4o-mini or meta-llama/llama-3.1-8b-instruct"
                />
              </div>
            </div>
          )}

          {/* Layout and Pipeline options */}
          <div className="settings-section">
            <label className="section-heading">Diagram & Layout Controls</label>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Flow Direction</label>
                <select
                  className="form-select"
                  value={form.layoutDirection}
                  onChange={(e) =>
                    setForm({ ...form, layoutDirection: e.target.value as 'TB' | 'LR' })
                  }
                >
                  <option value="TB">Top to Bottom (Vertical)</option>
                  <option value="LR">Left to Right (Horizontal)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Speech Pause Debounce (ms)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.debounceMs}
                  onChange={(e) =>
                    setForm({ ...form, debounceMs: Math.max(500, parseInt(e.target.value) || 1200) })
                  }
                  step={200}
                  min={500}
                  max={4000}
                />
                <span className="form-hint">Time of silence before finalizing sentence chunk</span>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            <Check className="w-4 h-4 mr-1" />
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
};
