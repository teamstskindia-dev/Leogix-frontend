'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

// Minimal shape of the browser's Web Speech API (not in TypeScript's DOM types everywhere)
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

const getRecognition = (): RecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const subscribe = () => () => {};

// Stop listening after this long without hearing anything new
const SILENCE_MS = 8000;

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it from the lock icon in the address bar.',
  'service-not-allowed': 'Microphone access is blocked. Allow it from the lock icon in the address bar.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice typing needs an internet connection.',
};

/**
 * Voice typing with the browser's speech recognition (Chrome, Edge, Safari). `onText` receives
 * everything recognised so far in this session: the settled words and the words still being heard.
 */
export function useSpeechToText(onText: (finalText: string, interimText: string) => void) {
  const isSupported = useSyncExternalStore(subscribe, () => !!getRecognition(), () => false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const silenceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  });

  const stop = useCallback(() => {
    clearTimeout(silenceRef.current);
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor || recognitionRef.current) return;
    setError(null);

    const recognition = new Ctor();
    // Indian English also handles Hinglish words, written in English letters
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;

    const armSilenceTimer = () => {
      clearTimeout(silenceRef.current);
      silenceRef.current = setTimeout(() => recognition.stop(), SILENCE_MS);
    };

    recognition.onresult = (e) => {
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interimText += r[0].transcript;
      }
      onTextRef.current(finalText, interimText);
      armSilenceTimer();
    };
    recognition.onerror = (e) => {
      if (ERRORS[e.error]) setError(ERRORS[e.error]);
    };
    recognition.onend = () => {
      clearTimeout(silenceRef.current);
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      armSilenceTimer();
    } catch {
      recognitionRef.current = null;
      setError('Voice typing could not start. Please try again.');
    }
  }, []);

  // Stop the microphone if the input goes away (e.g. switching chats)
  useEffect(
    () => () => {
      clearTimeout(silenceRef.current);
      recognitionRef.current?.abort();
    },
    []
  );

  return { isSupported, isListening, error, start, stop, clearError: () => setError(null) };
}
