import React, { useState } from 'react';
import { Mic, MicOff, Send, Sparkles, Volume2, CornerDownLeft, AlertCircle } from 'lucide-react';

interface SpeechConsoleProps {
  isListening: boolean;
  onToggleListening: () => void;
  interimTranscript: string;
  onSendChunk: (text: string) => void;
  isProcessing: boolean;
  isSpeechSupported: boolean;
  speechError: string | null;
}

export const SpeechConsole: React.FC<SpeechConsoleProps> = ({
  isListening,
  onToggleListening,
  interimTranscript,
  onSendChunk,
  isProcessing,
  isSpeechSupported,
  speechError,
}) => {
  const [typedInput, setTypedInput] = useState('');

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = typedInput.trim();
    if (!text || isProcessing) return;
    onSendChunk(text);
    setTypedInput('');
  };

  const handleQuickChip = (phrase: string) => {
    onSendChunk(phrase);
  };

  return (
    <div className="speech-console-container">
      {/* Quick Suggestion Chips */}
      <div className="quick-chips-bar">
        <span className="chips-label">
          <Sparkles className="w-3 h-3 text-indigo-400" /> Try a chunk:
        </span>
        <button
          type="button"
          className="quick-chip"
          onClick={() => handleQuickChip('Start by user submitting login credentials')}
          disabled={isProcessing}
        >
          "Start by user submitting login"
        </button>
        <button
          type="button"
          className="quick-chip"
          onClick={() =>
            handleQuickChip(
              'Check if password is correct, then redirect to dashboard, otherwise show error alert'
            )
          }
          disabled={isProcessing}
        >
          "Check if password correct, then redirect, otherwise alert"
        </button>
        <button
          type="button"
          className="quick-chip"
          onClick={() =>
            handleQuickChip('After reaching dashboard, trigger onboarding guide and mark complete')
          }
          disabled={isProcessing}
        >
          "Trigger onboarding guide and complete"
        </button>
      </div>

      <div className="speech-console-main">
        {/* Mic Toggle Button */}
        <div className="mic-button-wrapper">
          <button
            type="button"
            className={`mic-button ${isListening ? 'mic-listening' : ''} ${
              !isSpeechSupported ? 'mic-disabled' : ''
            }`}
            onClick={onToggleListening}
            disabled={!isSpeechSupported || isProcessing}
            title={
              !isSpeechSupported
                ? 'Web Speech API is not supported in this browser. Use typed mode below.'
                : isListening
                ? 'Stop listening'
                : 'Click to start speaking your workflow'
            }
          >
            {isListening ? (
              <Mic className="w-5 h-5 text-white animate-bounce" />
            ) : (
              <MicOff className="w-5 h-5 text-slate-300" />
            )}
            <div className="mic-wave-ring ring-1"></div>
            <div className="mic-wave-ring ring-2"></div>
          </button>
          <span className="mic-hint">
            {isListening ? 'Speaking...' : isSpeechSupported ? 'Voice' : 'No Mic'}
          </span>
        </div>

        {/* Typed Fallback & Live Buffer Input Form */}
        <form onSubmit={handleSubmit} className="console-input-form">
          <div className="input-field-wrapper">
            <input
              type="text"
              className="console-text-input"
              placeholder={
                isListening
                  ? interimTranscript
                    ? `Listening: "${interimTranscript}"...`
                    : 'Listening... talk naturally about your workflow'
                  : 'Type a process step or condition (e.g. "if user is logged in, then send OTP, else redirect")...'
              }
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              disabled={isProcessing}
            />

            {/* If speech is currently transcribing, display live bubble */}
            {isListening && interimTranscript && (
              <div className="live-transcript-bubble">
                <Volume2 className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                <span className="transcript-preview">{interimTranscript}</span>
                <button
                  type="button"
                  className="btn-flush-buffer"
                  onClick={() => {
                    onSendChunk(interimTranscript);
                  }}
                  title="Send transcript immediately without waiting for silence"
                >
                  Send Now
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-submit-chunk"
            disabled={(!typedInput.trim() && !interimTranscript.trim()) || isProcessing}
            title="Send chunk to Diff LLM"
          >
            {isProcessing ? (
              <div className="spinner-small" />
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span className="submit-text">Send</span>
                <CornerDownLeft className="w-3 h-3 opacity-60 ml-1" />
              </>
            )}
          </button>
        </form>
      </div>

      {speechError && (
        <div className="speech-error-banner">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
          <span>{speechError} (You can use the typed box above seamlessly!)</span>
        </div>
      )}
    </div>
  );
};
