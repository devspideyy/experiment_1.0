import { useState, useEffect, useRef, useCallback } from 'react';

// Browser Web Speech API type declarations
interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionLike, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionLike, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionLike, ev: { error: string }) => void) | null;
  onend: ((this: SpeechRecognitionLike, ev: Event) => void) | null;
}

interface UseSpeechRecognitionOptions {
  onChunkFinalized: (chunk: string) => void;
  pauseThresholdMs?: number;
  language?: string;
}

export function useSpeechRecognition({
  onChunkFinalized,
  pauseThresholdMs = 1400,
  language = 'en-US',
}: UseSpeechRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [isSupported, setIsSupported] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const bufferRef = useRef<string>('');
  const pauseTimerRef = useRef<number | null>(null);
  const isListeningRef = useRef(false);

  // Synchronize ref
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  const finalizeBuffer = useCallback(() => {
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }

    const chunk = bufferRef.current.trim();
    if (chunk) {
      onChunkFinalized(chunk);
      bufferRef.current = '';
      setInterimText('');
    }
  }, [onChunkFinalized]);

  const restartPauseTimer = useCallback(() => {
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
    }
    pauseTimerRef.current = window.setTimeout(() => {
      finalizeBuffer();
    }, pauseThresholdMs);
  }, [finalizeBuffer, pauseThresholdMs]);

  useEffect(() => {
    // Check browser compatibility
    const SpeechRecognitionAPI =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let currentInterim = '';
      let currentFinal = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        if (result.isFinal) {
          currentFinal += ' ' + transcript;
        } else {
          currentInterim += transcript;
        }
      }

      if (currentFinal.trim()) {
        bufferRef.current = (bufferRef.current + ' ' + currentFinal).trim();
        setInterimText(bufferRef.current);
        restartPauseTimer();
      } else if (currentInterim.trim()) {
        setInterimText((bufferRef.current + ' ' + currentInterim).trim());
        restartPauseTimer();
      }
    };

    recognition.onerror = (event: { error: string }) => {
      console.warn('SpeechRecognition error:', event.error);
      if (event.error === 'not-allowed') {
        setError('Microphone access blocked. Please enable microphone permissions in your browser.');
        setIsListening(false);
      } else if (event.error === 'no-speech') {
        // Just silence, keep running if user wants
      } else {
        setError(`Speech error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      // If user still intended to listen, auto-restart (Chrome stops after silent periods)
      if (isListeningRef.current) {
        try {
          recognition.start();
        } catch {
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (pauseTimerRef.current) {
        window.clearTimeout(pauseTimerRef.current);
      }
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  }, [language, restartPauseTimer, finalizeBuffer]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setError(null);
    bufferRef.current = '';
    setInterimText('');
    isListeningRef.current = true;
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch {
      // might already be active
      setIsListening(true);
    }
  }, []);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    finalizeBuffer();
  }, [finalizeBuffer]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    isListening,
    interimText,
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
    flushBuffer: finalizeBuffer,
  };
}
